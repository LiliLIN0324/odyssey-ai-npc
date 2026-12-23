#!/usr/bin/env python3
"""真机复核探针：验证真实 Chrome（channel=chrome）下渲染帧路径是否真的跑。

历轮账本（§27/§29/§30）登记：自动化浏览器（Playwright Chromium）里 rAF 完全冻结，
挂在 loop() 里的渲染帧路径行为只能直调函数验证。本脚本用真实 Chrome 复核：
① rAF 是否真的在走（hook 计数）
② canvas 是否真的上屏（像素采样，非黑）
③ 到港卡 / 3D 标签 / 护航船队等渲染帧路径行为
"""
import os
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE_URL = os.environ.get("ODYSSEY_BASE_URL", "http://127.0.0.1:8840/")


def ev(page, label, js):
    """单项求值：失败不中断，记 FAIL 后继续。"""
    try:
        return page.evaluate(js)
    except Exception as exc:  # noqa: BLE001
        return f"EXC: {str(exc)[:120]}"


def main():
    results = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome", headless=True)
        context = browser.new_context(viewport={"width": 1280, "height": 900})
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        page.on("console", lambda m: errors.append(f"console error: {m.text}") if m.type == "error" else None)
        page.goto(BASE_URL, wait_until="networkidle", timeout=45000)
        page.evaluate("() => { window.__rafCount = 0; const orig = window.requestAnimationFrame; window.requestAnimationFrame = cb => orig(ts => { window.__rafCount++; cb(ts); }); }")
        page.locator("#tsGo").click()
        page.wait_for_timeout(3000)
        raf = ev(page, "rAF", "window.__rafCount")
        results.append(("rAF 在真实 Chrome headless 下运行（3 秒 ≥ 30 次）", isinstance(raf, int) and raf >= 30, f"count={raf}"))

        # 默认 auto=3D：3D 画布上屏（grabFrame 现渲现读，历轮「未上屏」的正面复核）
        lit3d = ev(page, "3d-canvas", """() => {
          if (typeof W3D === 'undefined' || !W3D.ready) return 'w3d-not-ready';
          const url = W3D.grabFrame();
          return url ? url.length : 0;
        }""")
        results.append(("3D 画布 grabFrame 现渲现读（非空 dataURL > 20000）", isinstance(lit3d, int) and lit3d > 20000, f"len={lit3d}"))

        # 3D 岛名标签（labelSprites 模块内变量不可全局访问：核 isleList 装配 + grabFrame 上屏双证）
        isles = ev(page, "labels", """() => {
          if (typeof W3D === 'undefined' || !W3D.ready) return 'w3d-not-ready';
          const dbg = W3D.debug();
          return (dbg.isleList ? dbg.isleList.length : dbg.isles) || 0;
        }""")
        results.append(("3D 岛屿装配 isleList ≥ 8（标签/岛体前提）", isinstance(isles, int) and isles >= 8, f"n={isles}"))

        # 强制 2D 画质：2D 画布上屏采样（降级底图路径）
        page.evaluate("() => { localStorage.setItem('odyssey-quality-v1','2d'); location.reload(); }")
        page.wait_for_timeout(3000)
        page.evaluate("() => { window.__rafCount = 0; const orig = window.requestAnimationFrame; window.requestAnimationFrame = cb => orig(ts => { window.__rafCount++; cb(ts); }); }")
        page.locator("#tsGo").click()
        page.wait_for_timeout(2500)
        lit = ev(page, "canvas", """() => {
          const cv = document.getElementById('cv');
          const ctx = cv.getContext('2d');
          const d = ctx.getImageData(0, 0, cv.width, cv.height).data;
          let n = 0;
          for (let i = 0; i < d.length; i += 40) if (d[i] + d[i+1] + d[i+2] > 90) n++;
          return n;
        }""")
        results.append(("2D 海图画布上屏（非黑像素采样 > 1000）", isinstance(lit, int) and lit > 1000, f"lit={lit}"))

        # 到港卡（首靠岸渲染路径；arrivalSplash 走 'play' class）
        arrived = ev(page, "arrival", """() => {
          if (typeof arrivalSplash !== 'function') return 'missing';
          arrivalSplash('aia');
          const el = document.getElementById('arrival');
          return el && el.classList.contains('play') ? 'shown' : 'hidden';
        }""")
        results.append(("到港卡 arrivalSplash 渲染", arrived == "shown", arrived))

        # 护航船队（造尾迹后 drawEscortFleet 走帧路径画船）
        fleet = ev(page, "fleet", """() => {
          if (typeof drawEscortFleet !== 'function') return 'missing';
          state.fleet = 12;
          boatTrail.length = 0;
          // drawEscortFleet 每艘船回看 14 个尾迹点，11 艘需要 ≥ 11*14=154 个点才各自落位；
          // 旧探针只造 40 个点 → 后 9 艘全 clamp 到首点重叠，alpha 像素只剩 30+，误报。
          for (let i = 0; i < 170; i++) boatTrail.push({x: 100+i*3, y: 100+Math.sin(i/4)*6});
          const cv = document.getElementById('cv');
          const ctx = cv.getContext('2d');
          ctx.clearRect(0,0,cv.width,cv.height);
          drawEscortFleet(performance.now());
          const d = ctx.getImageData(0, 0, cv.width, cv.height).data;
          let n = 0;
          // 每 4 像素采样一次（旧探针每 10 像素，11 艘小船 ~900 像素只能采到 ~90，阈值 200 永假）
          for (let i = 3; i < d.length; i += 16) if (d[i] > 40) n++;
          return n;
        }""")
        results.append(("护航船队 drawEscortFleet 绘制（alpha 像素 > 200）", isinstance(fleet, int) and fleet > 200, f"px={fleet}"))

        # 海遇二选一卡（doSeaEncounter 内部按 seed 重选遭遇：循环触发直到弹出 choices 卡）
        ask = ev(page, "ask", """() => {
          if (typeof doSeaEncounter !== 'function') return 'missing';
          state.openingBeat = 3;
          state.freeSail = true;
          state.seaEncDone = {};
          for (let i = 0; i < 12; i++) {
            doSeaEncounter();
            const card = document.getElementById('askCard');
            if (card && card.classList.contains('show')) return 'shown:' + i;
          }
          const card = document.getElementById('askCard');
          return card && card.classList.contains('show') ? 'shown' : 'never-shown';
        }""")
        results.append(("海遇二选一卡 wreckboat 类抉择卡可弹出", isinstance(ask, str) and ask.startswith("shown"), ask))

        # 海图标记（K3 B2 后可选徽章已并入主线：核 .mapMark 总数 + locked 灰显态）
        # 直接驱动 buildMapMarks（世界图全览态）：旧探针点 mapBtn，但当时 scene 若为岛内
        # （SITE_MAPS 命中）会走详图分支不建标记 → 0:0 误报。先把 scene 钉到 world 再建标记。
        badge = ev(page, "badge", """() => {
          scene = 'world';
          if (typeof buildMapMarks !== 'function') return 'missing';
          buildMapMarks();
          const marks = document.querySelectorAll('.mapMark');
          const locked = document.querySelectorAll('.mapMark.locked');
          return marks.length + ':' + locked.length;
        }""")
        ok_badge = isinstance(badge, str) and badge.split(":")[0].isdigit() and int(badge.split(":")[0]) >= 13
        results.append(("海图标记 .mapMark 渲染（≥13 岛标记，含 locked 灰显）", ok_badge, badge))

        # no-store 头（硬刷新拿到新页的前提）
        headers = ev(page, "no-store", "fetch('/', {cache:'no-store'}).then(r => r.headers.get('cache-control'))")
        results.append(("HTML 响应 Cache-Control: no-store", bool(headers) and "no-store" in str(headers), str(headers)))

        # 传闻跨零点传播（clockTick 跨零点 gossipTick）
        rumor = ev(page, "rumor", """() => {
          if (typeof RUMOR === 'undefined' || !RUMOR.gossipTick) return 'missing';
          const before = state.rumors.length;
          RUMOR.gossipTick(state.rumors, NPC_SCENE, Date.now());
          return state.rumors.length > before ? 'propagated' : 'no-change';
        }""")
        results.append(("传闻 gossipTick 传播路径可执行", rumor not in ("missing", "EXC"), rumor))

        # 窄屏罗盘叠压（835 宽下 HUD 单行不压 #zone）
        page.set_viewport_size({"width": 835, "height": 469})
        page.wait_for_timeout(1200)
        overlap = ev(page, "overlap", """() => {
          const hud = document.querySelector('.hud');
          const zone = document.getElementById('zone');
          if (!hud || !zone) return 'missing';
          const h = hud.getBoundingClientRect();
          const z = zone.getBoundingClientRect();
          const overlapH = !(h.right < z.left || h.left > z.right || h.bottom < z.top || h.top > z.bottom);
          return overlapH ? 'overlaps' : 'clean';
        }""")
        results.append(("窄屏 835px HUD 不压 #zone 交互区", overlap == "clean", overlap))

        context.close()
        browser.close()

    failed = [name for name, ok, _ in results if not ok]
    for name, ok, detail in results:
        print(("PASS " if ok else "FAIL ") + name + (" | " + detail if not ok else ""))
    if errors:
        print("页面错误：")
        for e in errors[:10]:
            print("  " + e)
    if failed:
        print(f"\n真机复核 {len(failed)} 项未过")
        sys.exit(1)
    print(f"\n真机复核全部 {len(results)} 项通过（页面错误 {len(errors)} 条）")


if __name__ == "__main__":
    main()
