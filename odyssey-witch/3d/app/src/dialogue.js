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
  /* 第四章 · 太阳岛（扩内容）：圣牛群 + 黄昏祭坛报名 + 宰牛/守誓抉择 */
  sun_cattle: {
    speaker: '圣牛群',
    text: '哞——风里有陌生的脚步。牛群低语：外乡人，你饿得眼花了。看，我们金色的背脊——别碰。太阳的父亲看着每一头牛，也看着每一个来客。',
    choices: [{ label: '告辞', next: null }],
  },
  sun_altar: {
    speaker: '赫利俄斯',
    text: '黄昏压下来，金光里立起一个高大的影子。太阳神问：「你叫什么名字？」',
    choices: [
      { label: '报真名「奥德修斯」', next: 'sun_name_true' },
      { label: '报假名', next: 'sun_name_false' },
      { label: '告辞', next: null },
    ],
  },
  sun_name_true: {
    speaker: '赫利俄斯',
    text: '我认得这个名字，也认得你。你船员欠下的七群牛，我记着账。',
    set: { sunName: true, sunBlessed: true },
    next: 'sun_sacrifice',
  },
  sun_name_false: {
    speaker: '赫利俄斯',
    text: '金光里有一声很轻的笑——他听得出，这不是你生来的名字。',
    choices: [{ label: '告辞', next: null }],
  },
  sun_sacrifice: {
    speaker: '赫利俄斯',
    text: '名字我收下了。现在，祭坛前你定：宰一头牛，我记仇；守你的誓，我给你一片走得过黑暗的光。',
    choices: [
      { label: '宰牛', next: 'sun_wrath', toastText: '闷雷滚过草原——天色转灰。太阳记下了这笔账。' },
      { label: '守誓', next: 'sun_keep' },
    ],
  },
  sun_wrath: {
    speaker: '赫利俄斯',
    text: '金光暗下去。雷在云里翻了个身——你的船员欠下的，终要还。',
    set: { sunWrath: true },
    next: null,
  },
  sun_keep: {
    speaker: '赫利俄斯',
    text: '好。你守住了。祭坛亮起来——一片走得过黑暗的光，正落进你眼里。',
    set: { sunBlessed: true },
    next: 'sun_done',
  },
  sun_done: {
    speaker: '赫利俄斯',
    text: '航向已定。伊萨卡在等你，回埃阿亚的船也备好了——风，是迎面的。',
    choices: [{ label: '收下这束光', next: null, toastText: '太阳岛的誓言已落账——伊萨卡的门，为守誓的人开着。' }],
    set: { sunDone: true },
  },
  /* 终章 · 伊萨卡（扩内容）：佩涅洛佩相认三问 + 结局判词 */
  ithaca_intro: {
    speaker: '佩涅洛佩',
    text: '十年了。你站在我的厅里，靴底沾着外海的盐——可你的脸，我不认得。你是谁？',
    choices: [
      { label: '「你腿上这道疤，是怎么来的？」', next: 'ithaca_scar' },
      { label: '「你这二十年守着的床，立在何处？」', next: 'ithaca_bed' },
      { label: '「……报上你的名字。」', next: 'ithaca_name' },
    ],
  },
  ithaca_scar: {
    speaker: '佩涅洛佩',
    text: '你腿上这疤，是那头猪给的。帕尔纳索斯山的野猪——那一夜你伏在泥里，活了下来。我认得这道疤，正如我认得它主人的气味。',
    choices: [
      { label: '「你考我的第一问，我答了。」', next: 'ithaca_intro' },
      { label: '「第二问——婚床立在何处？」', next: 'ithaca_bed' },
      { label: '「第三问——我的名字。」', next: 'ithaca_name' },
    ],
  },
  ithaca_bed: {
    speaker: '佩涅洛佩',
    text: '床腿是一株活橄榄树——她考的是只有他知道的秘密。那棵树是我亲手栽的，根扎进石地，长成床柱。二十年没人挪得动它。挪得动的，才配睡在那张床上。',
    choices: [
      { label: '「你考我的两问，我都答了。」', next: 'ithaca_intro' },
      { label: '「第三问——我的名字。」', next: 'ithaca_name' },
    ],
  },
  ithaca_name: {
    speaker: '佩涅洛佩',
    text: '疤我验过，床我考过。现在——你的名字。叫什么，都行；但要你自己写下的。',
    choices: [
      { label: '「奥德修斯。」', next: 'ithaca_name_yes' },
      { label: '「……无名旅人。」', next: 'ithaca_name_no' },
      { label: '告辞', next: null },
    ],
  },
  ithaca_name_yes: {
    speaker: '佩涅洛佩',
    text: '奥德修斯。……这名字我等了十年。',
    set: { recognized: true, name: '奥德修斯' },
    next: 'ithaca_finale',
  },
  ithaca_name_no: {
    speaker: '佩涅洛佩',
    text: '无名旅人。……也好。船会记得你，海不会。',
    set: { recognized: false },
    next: 'ithaca_finale',
  },
  ithaca_finale: {
    speaker: '佩涅洛佩',
    text: '',   // 渲染时由 ithacaVerdict(state) 填充判词
    set: { finished: true },
  },
};

/* 伊萨卡结局判词（终章矩阵：长路×认名 × 捷径×认名 × 未认名） */
function ithacaVerdict(state) {
  const long = state.prophecy !== 'shortcut';
  const recognized = !!state.recognized;
  const name = state.name || '无名';
  if (recognized && long) {
    return {
      title: `${name} · 归乡`,
      verdict: '你走了长路。冥界的老人说长路困顿，可你一寸一寸走完了它。\n佩涅洛佩的审判，你通过了——疤、床、名，三问皆中。\n你终于认得自己的名字。这名字不是借来的，是你自己写下的。\n伊萨卡的黎明青灰，辽阔而克制。归乡的重量，压在肩上，也落在心里。',
      stats: `冥界之路：长路 · 认名：${state.name || '真名'}`,
    };
  }
  if (recognized) {
    return {
      title: `${name} · 改写`,
      verdict: '你选了捷径。冥界的老人说捷径荣耀与速亡——你选了荣耀，代价是困顿的暖被你绕过了。\n佩涅洛佩认了你，可她看你的眼神里有一丝说不清的凉。\n你认得名字，却没走完长路。归乡是真的，归乡的重量却轻了。\n改写命运的人，荷马没敢写这一页——你敢。',
      stats: '冥界之路：捷径 · 认名：真名',
    };
  }
  return {
    title: '无名 · 不归',
    verdict: '你没有写下名字。疤你答了，床你考了——可第三问，你沉默了。\n佩涅洛佩不怪你。她说：爱与不轻信，原来是同一件事。\n你踏进伊萨卡，又转身走了。岛还在，人不在。\n游戏最后一张章节卡的标题，本该是你的名字——它空着。',
    stats: `冥界之路：${state.prophecy === 'shortcut' ? '捷径' : '长路'} · 认名：未认`,
  };
}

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
  let currentId = null;   // 当前节点 id（ithaca_finale 判词填充用）
  let lastSendAt = 0;   // 防抖 400ms（§4-P6）
  let autoTimer = null; // next 节点自动推进（§10 契约：next=跳转）

  function requireOk(node) {
    if (!node.require) return true;
    return Function('s', `return ${node.require.replace(/drachma/g, 's.drachma').replace(/herbs/g, 's.herbs')};`)(state);
  }

  function render() {
    const node = current;
    who.textContent = node.speaker || '';
    portrait.src = node.portrait || 'ui/circe.jpg';
    if (currentId === 'ithaca_finale') {
      const v = ithacaVerdict(state);
      node.text = v.verdict;   // 判词按 flags 现场拼装
      window.__ITHACA_VERDICT__ = v;   // main.js 结局卡取用
    }
    if (typing) { clearInterval(typing); typing = null; }
    text.textContent = '';
    let i = 0;
    typing = setInterval(() => {
      i += 2;
      text.textContent = node.text.slice(0, i);
      if (i >= node.text.length) { clearInterval(typing); typing = null; }
    }, 16);
    /* §10 契约：next 节点（无 choices）打字机结束后自动推进 */
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
    if (node.next && !(node.choices && node.choices.length)) {
      const wait = Math.max(900, node.text.length * 16 + 700);
      autoTimer = setTimeout(() => {
        autoTimer = null;
        if (current !== node || !open) return;
        if (node.set) { for (const [k, v] of Object.entries(node.set)) state[k] = v; }
        currentId = node.next;
        current = DIALOGUE[node.next] || null;
        if (!current) { close(); return; }
        render();
      }, wait);
    }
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
    /* 离开当前节点前落账 set（next 跳转 / 终节点关闭两条路都覆盖；close 再兜底告辞直关） */
    const nextNode = choice.next ? DIALOGUE[choice.next] : null;
    if (current && current.set) {
      for (const [k, v] of Object.entries(current.set)) state[k] = v;
    }
    current = nextNode;
    if (!current) { close(); return; }
    render();
  }

  function close() {
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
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
    currentId = id;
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
