// P6 · intent.js —— 意图客户端：输入框 → 意图端点 → {category,args} → 动作映射；离线兜底。
// 协议（HANDOFF §3/§11）：POST /intent { input, allowed, schema_version } → { category, args, confidence }
// 铁律：category=other 或 confidence<0.6 → 喀耳刻反问，绝不猜。
// 配置：URL 参数 ?intent=mock|teleai|local > localStorage > 默认 mock。
import { PALETTE } from './palette.js';

const ALLOWED = ['talk_to', 'gather', 'buy_item', 'other'];
const LS_KEY = 'aeaea-intent-mode';
const CONFIDENCE_FLOOR = 0.6;      // 低于此值不硬猜（§11 体验）
const REQUEST_TIMEOUT = 8000;     // 与线上 functions 口径一致：客户端 8s 起

function resolveMode() {
  try {
    const q = new URLSearchParams(location.search).get('intent');
    if (q && ALLOWED.includes(q)) return q;
    const saved = localStorage.getItem(LS_KEY);
    if (saved && ALLOWED.includes(saved)) return saved;
  } catch (err) { /* 隐私模式等 localStorage 不可用 → 默认 mock */ }
  return 'mock';
}

/* 离线兜底关键词匹配（§11：代理不可用时前端关键词匹配；语义与 proxy mock 同源）。
 * 兜底是确定性匹配 → confidence 1.0：置信底线只拦模型的不确定，不拦关键词的确定。 */
function fallbackParse(text) {
  const t = (text || '').trim();
  let count = 0;
  const m = t.match(/([一二两三四五六七八九十\d]+)\s*(?:株|棵|份|个|把)?/);
  if (m) {
    const tok = m[1];
    count = tok.isdigit ? parseInt(tok, 10)
      : ({ 一: 1, 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 })[tok] || 0;
  }
  if (/采|摘|割|拔|弄[点些]|挖/.test(t) && /草|玛草|药草/.test(t)) {
    return { category: 'gather', args: count ? { 物品: '玛草', 数量: count } : { 物品: '玛草' }, confidence: 1.0, offline: true };
  }
  if (/买|药膏|要药|来[一份瓶]|给我[一瓶]/.test(t)) {
    return { category: 'buy_item', args: count ? { 物品: '药膏', 数量: count } : { 物品: '药膏' }, confidence: 1.0, offline: true };
  }
  if (/喀耳刻|女巫|说话|交谈|聊天|问路|听预言|讨活|活儿|冥界|冥河|特瑞西阿斯|亡魂|预言|河|圣牛|赫利俄斯|太阳岛|佩涅洛佩|伊萨卡|归乡/.test(t)) {
    return { category: 'talk_to', args: {}, confidence: 1.0, offline: true };
  }
  return { category: 'other', args: {}, confidence: 1.0, offline: true };
}

export function createIntentClient({ state, getInteractions, hooks }) {
  const mode = resolveMode();
  let dialogue = null;
  const interactions = () => getInteractions();   // 场景切换后动态取当前交互点

  async function callProxy(text) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT);
    try {
      const resp = await fetch('/intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: text, allowed: ALLOWED, schema_version: '1' }),
        signal: ctrl.signal,
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      return await resp.json();
    } finally {
      clearTimeout(timer);
    }
  }

  /* 服务端校验桩（§4-P6 任务3）：动作落地前对照本地状态 */
  async function validate(category, args) {
    const snap = { drachma: state.drachma, herbsGathered: state.herbsGathered || [] };
    try {
      const resp = await fetch('/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, args, state: snap }),
      });
      if (resp.ok) return await resp.json();
    } catch (err) { /* 校验桩不可达 → 本地兜底判定 */ }
    // 本地兜底（与 proxy validate_action 同规则）
    if (category === 'buy_item' && (state.drachma || 0) < (args.价格 || args.price || 2)) {
      return { ok: false, reason: '钱袋不足' };
    }
    return { ok: true, reason: '' };
  }

  /* ---------- 动作映射 ---------- */
  function applyTalkTo() {
    if (dialogue && dialogue.isOpen()) {
      hooks.toast('你正与她说话。');
      return;
    }
    // 转向最近的可交谈点（喀耳刻 / 特瑞西阿斯，按当前场景），再开对话
    const talkPoints = interactions().points.filter((x) => x.type === 'talk');
    if (!talkPoints.length) { hooks.toast('这里没有能说话的人。'); return; }
    const s = hooks.playerState();
    let target = talkPoints[0], bd = Infinity;
    for (const p of talkPoints) {
      const d = Math.hypot(s.x - p.pos.x, s.z - p.pos.z);
      if (d < bd) { bd = d; target = p; }
    }
    hooks.faceNpc();
    const node = typeof target.nodeWhen === 'function' ? target.nodeWhen(state) : target.node;
    if (bd <= target.r) dialogue.open(node || 'circe_root');
    else hooks.toast('先走近些。');
  }

  async function applyGather(args) {
    const count = Number(args['数量'] || args.count || 1) || 1;
    const res = interactions().gatherAction(count);
    if (res.gathered > 0) hooks.toast(`采了 ${res.gathered} 株玛草。（背包：${state.herbs} 株）`);
    else if (res.highlighted > 0) hooks.toast(`玛草在金光圈处——走过去按 E 采。（想采 ${count} 株）`);
    else hooks.toast('三丛玛草都采光了。');
  }

  async function applyBuyItem(args) {
    const price = args.价格 || args.price || 2;
    const v = await validate('buy_item', { 价格: price });
    if (!v.ok) { hooks.toast(v.reason || '这买卖做不成。'); return; }
    if (!dialogue.isOpen()) dialogue.open('circe_root');
    dialogue.open('circe_buy');
  }

  /* ---------- 入口 ---------- */
  async function send(text) {
    const input = String(text || '').trim();
    if (!input) return { category: 'other', args: {}, offline: false };
    let result;
    try {
      result = await callProxy(input);
      result.offline = false;
    } catch (err) {
      result = fallbackParse(input);   // 断网/代理挂掉 → 关键词兜底全流程可玩
    }
    const category = result.category;
    const confidence = result.confidence == null ? 0.5 : result.confidence;
    const args = result.args || {};

    if (category === 'other' || confidence < CONFIDENCE_FLOOR) {
      // 绝不猜：喀耳刻反问（数据在 dialogue.js 的 circe_clarify 节点）
      if (dialogue && dialogue.isOpen()) dialogue.open('circe_clarify');
      else hooks.toast('……说清楚些，外乡人。');
      return { category: 'other', args, offline: result.offline };
    }
    if (category === 'talk_to') { applyTalkTo(); return { category, args, offline: result.offline }; }
    if (category === 'gather') { await applyGather(args); return { category, args, offline: result.offline }; }
    if (category === 'buy_item') { await applyBuyItem(args); return { category, args, offline: result.offline }; }
    return { category: 'other', args, offline: result.offline };
  }

  return {
    send,
    setDialogue(d) { dialogue = d; },
    get mode() { return mode; },
    ALLOWED,
  };
}
