#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""P6 · 意图代理 —— 3D 垂直切片的 XingIntent 接入口。

协议（HANDOFF §3 数据契约 / §11 线协议）：
  POST /intent    { input, allowed, schema_version } -> { category, args, confidence }
  POST /validate  { category, args, state }          -> { ok, reason }   服务端校验桩

三模式（复用根目录 eval.py 的请求构造与 key 读取习惯）：
  --backend mock    零依赖关键词合成（默认，离线可跑）
  --backend teleai  天翼 Xing4.0-29B-Intent（key 走环境变量或仓库根 key.txt）
  --backend local   本地 OpenAI 兼容端点（--base-url，默认 http://localhost:8000/v1）

用法：
  py -3 server/intent-proxy.py --mock
  py -3 server/intent-proxy.py --teleai
  py -3 server/intent-proxy.py --local --base-url http://localhost:1234/v1
"""
import argparse
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

SCHEMA_VERSION = "1"
DEFAULT_PORT = 8731

# ---------------------------------------------------------------- 3D 切片迷你词表
# 垂直切片只放行 4 类意图（§11 首批意图）；词表描述对齐根 schema.json 的中文边界句风格。
MINI_SCHEMA = [
    {
        "category": "talk_to",
        "category_description": (
            "玩家想与岛上的人物交谈：埃阿亚岛的女巫喀耳刻（买药/问路/听预言/讨活儿），"
            "或冥界的盲眼先知特瑞西阿斯（献祭后听预言）。"
            "包含'喀耳刻''女巫''跟你说话''问路''听预言''有什么活儿'"
            "'冥界''冥河''特瑞西阿斯''亡魂''预言'等表达。"
            "注意：只是采集玛草或买药不属于本类。"
        ),
        "args": [],
    },
    {
        "category": "gather",
        "category_description": (
            "玩家要采集岛上的玛草（药草）。包含'采''摘''割''拔''弄点草'等采集语义。"
            "注意：采集对象是玛草这座岛上的药草；询问玛草长在哪里、玛草是什么不属于本类。"
        ),
        "args": [
            {"name": "物品", "description": "采集的物品名称，固定填「玛草」。"},
            {"name": "数量", "description": "采集数量，输出阿拉伯数字；玩家未提及数量时不填写。"},
        ],
    },
    {
        "category": "buy_item",
        "category_description": (
            "玩家向喀耳刻买药膏（两德拉克马一份）。包含'买''买药''要药''药膏''给我一瓶药'等购买语义。"
            "注意：只问价格或说太贵了不属于本类，归 other。"
        ),
        "args": [
            {"name": "物品", "description": "购买的物品名称，固定填「药膏」。"},
            {"name": "数量", "description": "购买数量，输出阿拉伯数字；玩家未提及数量时不填写。"},
        ],
    },
    {
        "category": "other",
        "category_description": (
            "玩家输入不属于以上任何类别：界面指令（打开背包/地图）、系统要求（把体力补满）、"
            "无意义字符、乱码。必须诚实归入本类，不要强行匹配。"
        ),
        "args": [],
    },
]

TASK_INSTRUCTION = """### 任务说明
根据【字段说明】判断【输入内容】所属类别,并抽取该类别对应的参数。
category 和参数名必须来自字段说明,不得自行新增。
只填写输入中明确表达的参数;没有可填写参数时 args 为 []。
如果输入涉及多个类别,只取与当前对话最相关的一个类别。
只输出有效 JSON 数组,不包含 Markdown 标记或额外说明。
输出结构:`[{"category":"xxx","args":[{"参数名":"参数值"}]}]`

### 字段说明
{schema}

### 输入内容
{user_input}"""

# ---------------------------------------------------------------- 工具（与 eval.py 同规则）
def parse_model_json(content):
    if content is None:
        raise ValueError("empty content")
    text = content.strip()
    fence = re.search(r"```(?:json)?\s*(.*?)```", text, re.S)
    if fence:
        text = fence.group(1).strip()
    try:
        data = json.loads(text)
        if isinstance(data, list):
            return data
        if isinstance(data, dict):
            return [data]
    except json.JSONDecodeError:
        pass
    start, end = text.find("["), text.rfind("]")
    if start != -1 and end > start:
        try:
            data = json.loads(text[start:end + 1])
            if isinstance(data, list):
                return data
        except json.JSONDecodeError:
            pass
    raise ValueError(f"cannot parse JSON from output: {content[:200]!r}")


def normalize_args(raw):
    if raw is None:
        return []
    if isinstance(raw, dict):
        return [raw] if raw else []
    if isinstance(raw, list):
        items = [x for x in raw if isinstance(x, dict)]
        if not items:
            return []
        has_name = any("name" in x and "category" not in x for x in items)
        if has_name:
            folded = {}
            for x in items:
                if "name" in x and "category" not in x:
                    v = x.get("value", x.get("val"))
                    if v is not None and str(v).strip() != "":
                        folded[str(x["name"])] = v
                else:
                    for k, v in x.items():
                        if v is not None and str(v).strip() != "":
                            folded[k] = v
            return [folded]
        return list(items)
    return []


def build_prompt(user_input):
    schema_text = json.dumps(MINI_SCHEMA, ensure_ascii=False)
    return TASK_INSTRUCTION.replace("{schema}", schema_text).replace("{user_input}", user_input)


# ---------------------------------------------------------------- 后端
class Backends:
    def __init__(self, args):
        self.backend = args.backend
        self.base_url = args.base_url
        self.timeout = args.timeout
        self.latency = args.latency
        self.model = os.environ.get("INTENT_MODEL", "Xing4.0-29B-Intent")
        self.api_key = self._find_key()

    @staticmethod
    def _find_key():
        key = os.environ.get("TELEAI_API_KEY", "").strip()
        if key:
            return key
        # 仓库根 key.txt（server/ -> app -> 3d -> odyssey-witch -> 仓库根）
        # 解析规则与根目录 eval.py read_api_key 一致：逐行取首个 sk- token，
        # 跳过空行/# 注释/模板占位符——key.txt 常带中文备注头，整文件当 key 会炸 header 编码
        key_re = re.compile(r"sk-[A-Za-z0-9_\-]{16,}")
        here = Path(__file__).resolve()
        for parent in here.parents:
            candidate = parent / "key.txt"
            if candidate.is_file():
                try:
                    for line in candidate.read_text(encoding="utf-8-sig").splitlines():
                        line = line.strip()
                        if not line or line.startswith("#"):
                            continue
                        m = key_re.search(line)
                        if m:
                            return m.group(0)
                except OSError:
                    continue
        return ""

    # ---- teleai（与 eval.py call_teleai 同一请求形状） ----
    def call_teleai(self, prompt):
        payload = {
            "model": self.model,
            "messages": [{"role": "user", "content": prompt}],
            "temperature": 0,
            "max_tokens": 128,
            "chat_template_kwargs": {"enable_thinking": False},
        }
        req = urllib.request.Request(
            "https://api-maas.teleai.com.cn/v1/chat/completions",
            data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
            headers={"Content-Type": "application/json", "Authorization": f"Bearer {self.api_key}"},
            method="POST",
        )
        start = time.perf_counter()
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                body = json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            detail = ""
            try:
                err_body = json.loads(exc.read().decode("utf-8", errors="replace"))
                detail = err_body.get("message", "") or json.dumps(err_body, ensure_ascii=False)
            except Exception:
                detail = exc.reason or ""
            raise RuntimeError(f"HTTP {exc.code} {exc.reason}｜{detail}") from None
        content = body["choices"][0]["message"]["content"]
        return parse_model_json(content), {"latency_ms": (time.perf_counter() - start) * 1000}

    # ---- local（OpenAI 兼容，与 eval.py call_local 同一形状） ----
    def call_local(self, prompt):
        payload = {
            "model": self.model,
            "messages": [{"role": "user", "content": prompt}],
            "temperature": 0,
            "max_tokens": 128,
        }
        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        req = urllib.request.Request(
            f"{self.base_url.rstrip('/')}/chat/completions",
            data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
            headers=headers,
            method="POST",
        )
        start = time.perf_counter()
        with urllib.request.urlopen(req, timeout=self.timeout) as resp:
            body = json.loads(resp.read().decode("utf-8"))
        content = body["choices"][0]["message"]["content"]
        return parse_model_json(content), {"latency_ms": (time.perf_counter() - start) * 1000}

    # ---- mock（确定性关键词合成，与前端离线兜底同语义） ----
    def call_mock(self, user_input):
        text = user_input.strip()
        count = 0
        m = re.search(r"([一二两三四五六七八九十\d]+)\s*(?:株|棵|份|个|把)?", text)
        if m:
            tok = m.group(1)
            if tok.isdigit():
                count = int(tok)
            else:
                count = {"一": 1, "两": 2, "二": 2, "三": 3, "四": 4, "五": 5,
                         "六": 6, "七": 7, "八": 8, "九": 9, "十": 10}.get(tok, 0)
        if re.search(r"采|摘|割|拔|弄[点些]|挖", text) and re.search(r"草|玛草|药草", text):
            args = [{"物品": "玛草"}] if not count else [{"物品": "玛草", "数量": count}]
            return [{"category": "gather", "args": args}], {}
        if re.search(r"买|药膏|要药|来[一份瓶]|给我[一瓶]", text):
            args = [{"物品": "药膏"}] if not count else [{"物品": "药膏", "数量": count}]
            return [{"category": "buy_item", "args": args}], {}
        if re.search(r"喀耳刻|女巫|说话|交谈|聊天|问路|听预言|讨活|活儿|冥界|冥河|特瑞西阿斯|亡魂|预言|河|圣牛|赫利俄斯|太阳岛|佩涅洛佩|伊萨卡|归乡", text):
            return [{"category": "talk_to", "args": []}], {}
        return [{"category": "other", "args": []}], {}

    def call(self, user_input):
        if self.backend in ("teleai", "local"):
            prompt = build_prompt(user_input)
            if self.backend == "teleai":
                return self.call_teleai(prompt)
            return self.call_local(prompt)
        if self.latency > 0:
            time.sleep(self.latency / 1000.0)
        return self.call_mock(user_input)


# ---------------------------------------------------------------- 服务端校验桩（§4-P6 任务3）
def validate_action(payload):
    """动作落地前对照本地状态：德拉克马余额 / 背包 / 任务旗标。
    对齐根 README「参数落地前必须过一次服务端校验」。"""
    category = payload.get("category")
    args = payload.get("args") or {}
    state = payload.get("state") or {}
    if category == "buy_item":
        price = args.get("价格") or args.get("price") or 2
        if (state.get("drachma") or 0) < price:
            return {"ok": False, "reason": f"钱袋不足：药膏要 {price} 德拉克马"}
        return {"ok": True, "reason": ""}
    if category == "gather":
        if len(state.get("herbsGathered") or []) >= 3:
            return {"ok": False, "reason": "三丛玛草都采光了"}
        return {"ok": True, "reason": ""}
    if category == "talk_to":
        return {"ok": True, "reason": ""}
    return {"ok": True, "reason": ""}  # other：反问不结算，恒通过


# ---------------------------------------------------------------- HTTP
class Handler(BaseHTTPRequestHandler):
    backend = None  # type: Backends

    def log_message(self, fmt, *args):
        sys.stderr.write("[intent-proxy] %s\n" % (fmt % args))

    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    @staticmethod
    def _decode(raw):
        """UTF-8 优先；Windows 本地工具（curl/PowerShell 默认 GBK）回退 GBK。"""
        try:
            return raw.decode("utf-8")
        except UnicodeDecodeError:
            return raw.decode("gbk", errors="replace")

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_POST(self):
        length = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(length) if length else b""
        try:
            payload = json.loads(self._decode(raw))
        except Exception:
            self._json(400, {"error": "请求体不是合法 JSON"})
            return

        if self.path == "/intent":
            user_input = str(payload.get("input") or "").strip()
            allowed = payload.get("allowed") or [c["category"] for c in MINI_SCHEMA]
            if not user_input:
                self._json(400, {"error": "input 为空"})
                return
            try:
                preds, meta = self.backend.call(user_input)
            except Exception as exc:  # 上游抖动 → 诚实报错，客户端落兜底
                self._json(502, {"error": f"上游不可用：{exc}"})
                return
            pred = next((p for p in preds if p.get("category") in allowed), None)
            if pred is None:
                pred = {"category": "other", "args": []}
            args_list = normalize_args(pred.get("args"))
            args = args_list[0] if args_list else {}
            confidence = 0.92 if self.backend.backend == "mock" else 0.88
            self._json(200, {
                "category": pred.get("category"),
                "args": args,
                "confidence": confidence,
                "meta": {"backend": self.backend.backend, **meta},
            })
            return

        if self.path == "/validate":
            self._json(200, validate_action(payload))
            return

        self._json(404, {"error": f"未知端点 {self.path}"})

    def _json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self._cors()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def main():
    parser = argparse.ArgumentParser(description="3D 切片意图代理（P6）")
    parser.add_argument("--backend", choices=["mock", "teleai", "local"], default="mock")
    parser.add_argument("--base-url", default="http://localhost:8000/v1")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT)
    parser.add_argument("--timeout", type=float, default=30.0)
    parser.add_argument("--latency", type=float, default=150.0,
                        help="mock 模式模拟延迟 ms（验证「正在思索」占位的手段）")
    args = parser.parse_args()

    Handler.backend = Backends(args)
    if Handler.backend.backend == "teleai" and not Handler.backend.api_key:
        print("警告：未找到 TELEAI_API_KEY / key.txt，teleai 模式将 401", file=sys.stderr)

    server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    print(f"intent-proxy listening on :{args.port} backend={args.backend}", file=sys.stderr)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
