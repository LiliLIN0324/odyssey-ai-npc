// P5 · dialogue.js —— 对话数据（节点图契约，HANDOFF §3/§10）+ UI 渲染 + 状态机。
// 文本全部取自 odyssey-story.md 第一章演绎；渲染层只认 DIALOGUE 契约，不写死文案。
// 规则：require 不满足 → 置灰；next:null 关闭；set 在关闭时落账；action 点击即执行。
import { PALETTE } from './palette.js';

export const DIALOGUE = {
  circe_root: {
    speaker: '喀耳刻',
    text: '又一个被海冲来的。……说吧，外乡人：买药、问路、听预言、讨活儿——你在哪一样上，值得我花时间？',
    choices: [
      { label: '买药', next: 'circe_buy' },
      { label: '问路', next: 'circe_ask' },
      { label: '听预言', next: 'circe_prophecy' },
      { label: '讨活儿', next: 'circe_job' },
    ],
  },
  circe_buy: {
    speaker: '喀耳刻',
    text: '药膏两枚。别问治什么——它治的是「变成什么」。',
    choices: [
      { label: '付钱', next: 'circe_buy_ok', action: 'buy_item', args: { price: 2 }, require: 'drachma>=2' },
      { label: '太贵了', next: 'circe_buy_no' },
      { label: '告辞', next: null },
    ],
  },
  circe_buy_ok: {
    speaker: '喀耳刻',
    text: '拿好。夜里擦在脚踝上，猪就认不出你的气味。',
    set: { salve: 1, metCirce: true },
    next: null,
  },
  circe_buy_no: {
    speaker: '喀耳刻',
    text: '那就留好你的钱——也留好你现在这副样子。',
    set: { metCirce: true },
    next: null,
  },
  circe_ask: {
    speaker: '喀耳刻',
    text: '这里每条路都往西。你要问的不是一个地方，是一个名字。说。',
    choices: [
      { label: '回家的路', next: 'circe_ask_home' },
      { label: '奥德修斯', next: 'circe_ask_ody' },
    ],
  },
  circe_ask_home: {
    speaker: '喀耳刻',
    text: '连家在哪都不知道的人，问什么路。……去问风吧。风记得所有出发的地方。',
    set: { metCirce: true },
    next: null,
  },
  circe_ask_ody: {
    speaker: '喀耳刻',
    text: '这个名字在这座岛上一文不值。……他往西走了，没走完。剩下的路，和你的，难说谁更长。',
    set: { metCirce: true },
    next: null,
  },
  circe_prophecy: {
    speaker: '喀耳刻',
    text: '预言我父亲的水牛看得比神谕准。只提醒你一句：被贪念打开过的风袋，不会再为你鼓。',
    set: { metCirce: true },
    next: null,
  },
  circe_job: {
    speaker: '喀耳刻',
    text: '活儿有一件。坡上长着三丛玛草，要干净的——没被贪念碰过的。带回来，我给你一句真话。',
    set: { questGather: true, metCirce: true },
    next: null,
  },
  circe_deliver: {
    speaker: '喀耳刻',
    text: '……手是干净的。好。你知道人变成猪之后，什么不变吗？眼神。变的只是胃口。',
    set: { delivered: true, tabletHint: true },
    next: 'circe_truth',
  },
  circe_truth: {
    speaker: '喀耳刻',
    text: '真话就是：这座岛不是我的牢，是我的债。我咒过一位急着回海的神女——石碑上刻着。你自己去看。',
    choices: [{ label: '告辞', next: null }],
  },
  tablet_read: {
    speaker: '石碑',
    text: '石碑铭文：「我把一个急着回海的神女，咒成了六头海怪。愿海替我记着这笔账。」',
    set: { tabletRead: true },
    next: null,
  },
  circe_clarify: {  // P6：意图=other/低置信 → 反问，不猜（§11）
    speaker: '喀耳刻',
    text: '……说清楚些，外乡人。你要说的是：买药、问路、听预言，还是讨活儿？',
    choices: [
      { label: '买药', next: 'circe_buy' },
      { label: '问路', next: 'circe_ask' },
      { label: '听预言', next: 'circe_prophecy' },
      { label: '讨活儿', next: 'circe_job' },
    ],
  },
  /* 第二章 · 冥界（扩内容）：特瑞西阿斯预言链 */
  seer_intro: {
    speaker: '特瑞西阿斯', portrait: 'ui/seer.jpg',
    text: '河雾里立着一个影子。盲眼的老人侧耳：「先献祭，亡者才肯听活人说话。」',
    choices: [
      { label: '向冥河献祭', next: 'seer_offer' },
      { label: '告辞', next: null },
    ],
  },
  seer_offer: {
    speaker: '你', portrait: 'ui/seer.jpg',
    text: '你将蜂蜜酒与清水洒进冥河。水面静了——亡魂让出一条路。',
    set: { offered: true },
    next: null,
  },
  seer_talk: {
    speaker: '特瑞西阿斯', portrait: 'ui/seer.jpg',
    text: '你的血气我认得——上次它带着一身特洛伊的烟来。十年了，你终于来问路。',
    choices: [
      { label: '长路', next: 'seer_long', toastText: '预言落定：长路——绕过爱琴海，波塞冬的怒火会平。' },
      { label: '捷径', next: 'seer_short', toastText: '预言落定：捷径——省下的时日，要拿别的东西还。' },
      { label: '告辞', next: null },
    ],
  },
  seer_long: {
    speaker: '特瑞西阿斯', portrait: 'ui/seer.jpg',
    text: '长路：风会记得你。绕过爱琴海，波塞冬的怒火会平。回家——但慢。',
    set: { prophecy: 'long' },
    next: null,
  },
  seer_short: {
    speaker: '特瑞西阿斯', portrait: 'ui/seer.jpg',
    text: '捷径：横渡。但省下的时日，要拿别的东西还——海神的账，人间还。',
    set: { prophecy: 'short' },
    next: null,
  },
};

/* 交付选项：herbs>=3 时 circe_root 追加「交付玛草」 */
function rootChoices(state) {
  const base = DIALOGUE.circe_root.choices;
  if ((state.herbs || 0) >= 3) {
    return base.concat([{ label: '交付玛草', next: 'circe_deliver' }]);
  }
  if (state.delivered) {
    return base.concat([{ label: '有回家的法子吗？', next: 'circe_hook' }]);
  }
  return base;
}

export function createDialogue(state, hooks) {
  const overlay = document.createElement('div');
  overlay.id = 'dlgOverlay';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:40;display:none;' +
    'background:rgba(6,10,18,.45);backdrop-filter:blur(3px)';
  const panel = document.createElement('div');
  panel.style.cssText = 'position:absolute;left:50%;bottom:6%;transform:translateX(-50%);' +
    'width:min(560px,92vw);background:linear-gradient(180deg,rgba(10,18,32,.94),rgba(10,18,32,.88));' +
    'border:1px solid rgba(232,160,76,.4);border-radius:14px;color:#e8eef6;' +
    'font:15px/1.75 "Segoe UI",system-ui;padding:20px 22px;box-shadow:0 12px 40px rgba(0,0,0,.45)';
  const head = document.createElement('div');
  head.style.cssText = 'display:flex;align-items:center;gap:12px;margin-bottom:12px';
  const portrait = document.createElement('img');
  portrait.style.cssText = 'width:64px;height:64px;border-radius:10px;object-fit:cover;' +
    'border:1px solid rgba(232,160,76,.5);background:#1a2436';
  const who = document.createElement('div');
  who.style.cssText = 'font-size:17px;font-weight:600;letter-spacing:2px;color:' + '#' + PALETTE.duskGold.toString(16).padStart(6, '0');
  head.append(portrait, who);
  const text = document.createElement('div');
  text.style.cssText = 'min-height:52px;margin-bottom:14px;color:#dfe9f4';
  const choices = document.createElement('div');
  choices.style.cssText = 'display:flex;flex-wrap:wrap;gap:9px';

  /* P6 意图接入：自由输入行（仅喀耳刻节点显示） */
  const inputRow = document.createElement('div');
  inputRow.style.cssText = 'display:none;margin-top:14px;gap:8px;' +
    'border-top:1px solid rgba(232,160,76,.25);padding-top:12px';
  const input = document.createElement('input');
  input.id = 'dlgInput';
  input.placeholder = '对喀耳刻说点什么……（回车发送）';
  input.style.cssText = 'flex:1;min-width:0;background:rgba(8,14,24,.9);color:#e8eef6;' +
    'border:1px solid rgba(150,180,215,.35);border-radius:8px;padding:9px 12px;' +
    'font:14px "Segoe UI",system-ui;outline:none';
  const sendBtn = document.createElement('button');
  sendBtn.textContent = '说';
  sendBtn.style.cssText = 'background:#1c324c;color:#e8eef6;border:1px solid rgba(232,160,76,.5);' +
    'border-radius:8px;padding:9px 18px;font:14px "Segoe UI",system-ui;cursor:pointer;letter-spacing:2px';
  inputRow.append(input, sendBtn);
  panel.append(head, text, choices, inputRow);
  overlay.appendChild(panel);
  document.body.appendChild(overlay);

  let open = false, current = null, typing = null;
  let lastSendAt = 0;   // 防抖 400ms（§4-P6）

  function requireOk(node) {
    if (!node.require) return true;
    return Function('s', `return ${node.require.replace(/drachma/g, 's.drachma').replace(/herbs/g, 's.herbs')};`)(state);
  }

  function render() {
    const node = current;
    who.textContent = node.speaker || '';
    portrait.src = node.portrait || 'ui/circe.jpg';
    if (typing) { clearInterval(typing); typing = null; }
    text.textContent = '';
    let i = 0;
    typing = setInterval(() => {
      i += 2;
      text.textContent = node.text.slice(0, i);
      if (i >= node.text.length) { clearInterval(typing); typing = null; }
    }, 16);
    choices.innerHTML = '';
    const list = current === DIALOGUE.circe_root ? rootChoices(state) : (node.choices || []);
    /* 输入行只在喀耳刻节点显示（石碑阅读不开口） */
    inputRow.style.display = node.speaker === '喀耳刻' ? 'flex' : 'none';
    input.value = '';
    input.disabled = false;
    sendBtn.disabled = false;
    if (!list.length) {
      const btn = document.createElement('button');
      btn.textContent = '告辞';
      btn.style.cssText = choiceStyle();
      btn.onclick = () => close();
      choices.appendChild(btn);
    }
    for (const c of list) {
      const btn = document.createElement('button');
      btn.textContent = c.label;
      btn.style.cssText = choiceStyle();
      btn.onclick = () => pick(c);
      if (!requireOk(c)) {
        btn.disabled = true;
        btn.style.opacity = 0.4;
        btn.style.cursor = 'not-allowed';
      }
      choices.appendChild(btn);
    }
    overlay.style.display = 'block';
  }

  function choiceStyle() {
    return 'background:#1c324c;color:#e8eef6;border:1px solid rgba(150,180,215,.4);' +
      'border-radius:9px;padding:9px 16px;font:14px "Segoe UI",system-ui;cursor:pointer;' +
      'letter-spacing:1px;transition:background .15s';
  }

  /* P6：思索占位（>300ms 显示，完成后重渲染当前节点） */
  function showThinking(on) {
    if (typing) { clearInterval(typing); typing = null; }
    if (on) {
      text.textContent = '喀耳刻正在思索……';
      input.disabled = true;
      sendBtn.disabled = true;
    } else if (current && overlay.style.display === 'block') {
      render();
    }
  }

  async function submitInput() {
    const now = performance.now();
    if (now - lastSendAt < 400) return;   // 防抖 400ms
    const value = input.value.trim();
    if (!value) return;
    lastSendAt = now;
    input.value = '';
    /* >300ms 才显示「正在思索」占位（§4-P6 任务5） */
    const thinkTimer = setTimeout(() => showThinking(true), 300);
    try {
      await hooks.onIntentSend(value);
    } finally {
      clearTimeout(thinkTimer);
      showThinking(false);
    }
  }

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); submitInput(); }
    if (e.key === 'Escape') { input.blur(); return; }  // Esc 冒泡给 window 关闭对话
    e.stopPropagation();   // 其余键不冒泡到全局 E 处理
  });
  sendBtn.addEventListener('click', (e) => { e.stopPropagation(); submitInput(); });

  function pick(choice) {
    if (choice.action === 'buy_item') {
      const price = (choice.args && choice.args.price) || 0;
      if (state.drachma < price) return;
      state.drachma -= price;
      state.salve = (state.salve || 0) + 1;
      hooks.toast(`药膏入手。（钱袋 ${state.drachma} 德拉克马）`);
    }
    if (choice.toastText) hooks.toast(choice.toastText);   // 预言落定等叙事反馈
    current = choice.next ? DIALOGUE[choice.next] : null;
    if (!current) { close(); return; }
    render();
  }

  function close() {
    if (current && current.set) {
      for (const [k, v] of Object.entries(current.set)) state[k] = v;
    }
    current = null;
    open = false;
    overlay.style.display = 'none';
    if (typing) { clearInterval(typing); typing = null; }
    hooks.onDialogueClose && hooks.onDialogueClose();
  }

  function openNode(id) {
    current = DIALOGUE[id] || null;
    if (!current) return;
    open = true;
    render();
  }

  window.addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
  });

  return {
    open: openNode,
    isOpen: () => open,
    close,
    get node() { return current; },
  };
}
