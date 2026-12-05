// ============================================================
// 3D 版游戏系统模块 —— 从 2D 版移植核心系统
// 包含：存档 / 任务 / 背包 / 商店 / 好感 / 成就 / 记忆 / 风袋 / 昼夜 / 海遇 / 战斗
// 适配 3D 架构：scene kit + dialogue node + interaction point
// ============================================================

// ---------- 物品定义 ----------
export const SHOP = {
  '治疗草药': 15, '玛草': 8, '蜂蜜酒': 12, '蜂蜜': 6, '面包': 5,
  '橄榄油': 10, '铁剑': 25, '金露': 30, '淡水': 3, '鱼': 4, '烤鱼': 6,
};
export const PROTECTED_ITEMS = new Set([
  '魔草', '歌词残页', '幸存者的绳结', '风袋', '走得过黑暗的光', '玛草', '喀科恩酒',
]);
export const WEAPONS = { '铜矛': { atk: 4 }, '铁剑': { atk: 7 } };

// ---------- 任务定义 ----------
export const QUEST_DEFS = {
  witch_grass:  { name: '采集玛草', need: 3, who: 'witch',  on: 'collect:玛草', reward: { coins: 5, items: { '治疗草药': 1 }, xp: 30 } },
  aeolia_winds: { name: '释放四风', need: 4, who: 'aeolus', on: 'wind',         reward: { items: { '风袋': 4 }, xp: 30 } },
};

// ---------- 成就/命运双轨定义 ----------
export const ACHIEVEMENTS = {
  // canon（原著锚点）
  troy_burn:      { name: '屠城之夜',     track: 'canon', desc: '火把落下，特洛伊在身后烧成一条火线' },
  troy_mercy:     { name: '放下火把',     track: 'dev',  desc: '平民走门，你只带走战争' },
  cyclops_outis:  { name: '「无人」之名', track: 'canon', desc: '以「无人」之名骗过巨人的眼睛' },
  cyclops_ody:    { name: '真名入账',     track: 'canon', desc: '你把名字喊给海听——海替所有人记账' },
  siren_heard:    { name: '听完整首歌',   track: 'canon', desc: '绑在桅杆上，听完了塞壬的歌声' },
  siren_waxed:    { name: '蜡封双耳',     track: 'dev',   desc: '你选择了安全——歌声从此缺了一页' },
  sun_keep:       { name: '守住誓言',     track: 'canon', desc: '太阳的光落进你眼里' },
  sun_wrath:      { name: '宰牛记仇',     track: 'dev',   desc: '雷在云里翻了个身' },
  ithaca_true:    { name: '归乡',         track: 'canon', desc: '长路走完，三问皆中，认下自己的名字' },
  ithaca_short:   { name: '改写',         track: 'dev',   desc: '捷径荣耀——归乡是真的，重量却轻了' },
  ithaca_none:    { name: '不归',         track: 'dev',   desc: '你没有写下名字——岛还在，人不在' },
  calypso_leave:  { name: '造筏出湾',     track: 'canon', desc: '筏成了，尾迹是你自己划出来的' },
  calypso_stay:   { name: '滞留永生',     track: 'dev',   desc: '完美到开始数日子——数到第七年，影子停了' },
  nausicaa_stay:  { name: '留下做客人',   track: 'dev',   desc: '歌会重唱——每个字都是你的' },
  sheria_true:    { name: '说出你的家',   track: 'canon', desc: '帆吃满风——船头转向伊萨卡' },
  sheria_false:   { name: '世界不接谎',   track: 'dev',   desc: '雾散了，船回到原点' },
  sheria_silent:  { name: '沉默',         track: 'dev',   desc: '船停在港里等——水手不催' },
};

// ---------- 扩展 state（3D 版从 main.js 的精简 state 扩展） ----------
export function extendState(s) {
  // 基础属性
  if (s.hp === undefined) s.hp = 100;
  if (s.maxHp === undefined) s.maxHp = 100;
  if (s.xp === undefined) s.xp = 0;
  if (s.level === undefined) s.level = 1;
  if (s.affinity === undefined) s.affinity = 10;
  if (s.clock === undefined) s.clock = 9 * 60;   // 游戏内分钟
  if (s.hunger === undefined) s.hunger = 80;
  if (s.thirst === undefined) s.thirst = 80;
  // 背包
  if (!s.backpack) s.backpack = { '淡水': 2, '面包': 1, '铜矛': 1 };
  if (s.equipped === undefined) s.equipped = null;
  // 任务
  if (!s.quests) s.quests = {};
  // 记忆
  if (!Array.isArray(s.memory)) s.memory = [];
  // 成就
  if (!Array.isArray(s.achiv)) s.achiv = [];
  // 抉择回声
  if (!s.decisions) s.decisions = {};
  // 船队/船员
  if (s.fleet === undefined) s.fleet = 0;
  if (s.crew === undefined) s.crew = 0;
  // 航迹
  if (!s.legs) s.legs = {};
  if (!Array.isArray(s.trail)) s.trail = [];
  // 传闻
  if (!Array.isArray(s.rumors)) s.rumors = [];
  // 风袋
  if (s.windbag === undefined) s.windbag = 0;
  if (!Array.isArray(s.windFreed)) s.windFreed = [false, false, false, false];
  // 昼夜
  if (s.dayPhase === undefined) s.dayPhase = 'day';   // dawn/day/dusk/night
  // 海遇
  if (s.seaEncCount === undefined) s.seaEncCount = 0;
  if (!s.seaEncDone) s.seaEncDone = {};
  // 存档版本
  if (s._saveVersion === undefined) s._saveVersion = 1;
  return s;
}

// ---------- 派生数值 ----------
export function derived(s) {
  const lv = (s.level || 1) - 1;
  const w = s.equipped && WEAPONS[s.equipped] ? WEAPONS[s.equipped] : { atk: 0 };
  return { maxHp: 100 + lv * 10, atk: 8 + lv + w.atk };
}
export function xpToNext(lv) { return Math.round(40 * Math.pow(lv, 1.5)); }

// ---------- 存档系统 ----------
const SAVE_KEY = 'odyssey-3d-v1';

export function saveGame(state) {
  try {
    extendState(state);
    const payload = { _v: 1, state, scene: window.__AEAEA__?.sceneName || 'aeaea', ts: Date.now() };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    return true;
  } catch (e) { console.warn('save failed', e); return false; }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const payload = JSON.parse(raw);
    if (!payload || !payload.state) return null;
    return payload;
  } catch (e) { console.warn('load failed', e); return null; }
}

export function hasSave() {
  try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; }
}

export function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch {}
}

// ---------- 任务系统 ----------
export function getQuest(state, id) { return state.quests?.[id] || null; }

export function acceptQuest(state, id) {
  const def = QUEST_DEFS[id];
  if (!def) return null;
  if (!state.quests[id]) {
    state.quests[id] = { id, name: def.name, need: def.need, have: 0, done: false, turned: false, ready: false, who: def.who };
    if (def.on && def.on.indexOf('collect:') === 0) {
      const item = def.on.slice(8);
      const got = state.backpack[item] || 0;
      if (got > 0) {
        state.quests[id].have = Math.min(got, def.need);
        if (state.quests[id].have >= def.need) state.quests[id].ready = true;
      }
    }
  }
  return state.quests[id];
}

export function questEvent(state, kind, data) {
  data = data || {};
  for (const q of Object.values(state.quests || {})) {
    if (q.done) continue;
    const def = QUEST_DEFS[q.id];
    if (!def) continue;
    const hit = kind === 'wind' ? def.on === 'wind' : (kind === 'collect' && def.on === 'collect:' + data.item);
    if (!hit) continue;
    if (q.have < q.need) {
      q.have++;
      if (q.have >= q.need) q.ready = true;
    }
  }
}

export function turnInQuest(state, id, hooks) {
  const q = state.quests?.[id];
  if (!q || !q.ready || q.turned) return false;
  const def = QUEST_DEFS[id];
  if (!def) return false;
  q.turned = true;
  q.done = true;
  // 发放奖励
  if (def.reward?.coins) { state.drachma = (state.drachma || 0) + def.reward.coins; }
  if (def.reward?.items) { for (const [k, v] of Object.entries(def.reward.items)) { state.backpack[k] = (state.backpack[k] || 0) + v; } }
  if (def.reward?.xp) { gainXp(state, def.reward.xp, hooks); }
  hooks?.toast?.(`「${q.name}」完成！奖励已发放。`);
  return true;
}

// ---------- 背包系统 ----------
export function addItem(state, item, n = 1) {
  if (PROTECTED_ITEMS.has(item)) return false;   // 信物不可赠予/丢弃
  state.backpack[item] = (state.backpack[item] || 0) + n;
  return true;
}

export function removeItem(state, item, n = 1) {
  if (!state.backpack[item] || state.backpack[item] < n) return false;
  state.backpack[item] -= n;
  if (state.backpack[item] <= 0) delete state.backpack[item];
  return true;
}

export function hasItem(state, item, n = 1) {
  return (state.backpack[item] || 0) >= n;
}

export function equipItem(state, item) {
  if (!WEAPONS[item]) return false;
  state.equipped = item;
  return true;
}

// ---------- 商店系统 ----------
export function shopBuy(state, item, hooks) {
  const price = SHOP[item];
  if (!price) { hooks?.toast?.('商店没有这件东西。'); return false; }
  if ((state.drachma || 0) < price) { hooks?.toast?.('钱袋不够——德拉克马比药草贵。'); return false; }
  state.drachma -= price;
  addItem(state, item, 1);
  hooks?.toast?.(`买下了 ${item}。（钱袋 ${state.drachma} 德拉克马）`);
  return true;
}

export function shopSell(state, item, hooks) {
  if (!state.backpack[item]) { hooks?.toast?.('背包里没有这个。'); return false; }
  if (PROTECTED_ITEMS.has(item)) { hooks?.toast?.('信物不可出售。'); return false; }
  const price = Math.floor((SHOP[item] || 5) * 0.5);
  state.drachma = (state.drachma || 0) + price;
  removeItem(state, item, 1);
  hooks?.toast?.(`卖出了 ${item}。（+${price} 德拉克马）`);
  return true;
}

// ---------- 好感度系统 ----------
export function addAffinity(state, npcId, n) {
  if (!state.affinity) state.affinity = 10;
  state.affinity = Math.max(0, Math.min(100, state.affinity + n));
  // 里程碑
  const milestones = [20, 40, 60, 80];
  for (const m of milestones) {
    if (state.affinity >= m && !state['_affM' + m]) {
      state['_affM' + m] = true;
      hooks?.toast?.(`喀耳刻对你的好感升到了 ${m}——她开始记住你说过的话。`);
    }
  }
}

// ---------- 成就/命运双轨 ----------
export function unlockAchievement(state, id, hooks) {
  if (state.achiv?.includes(id)) return false;
  if (!state.achiv) state.achiv = [];
  state.achiv.push(id);
  const a = ACHIEVEMENTS[id];
  if (a) hooks?.toast?.(`★ 命运成就：${a.name}——${a.desc}`);
  return true;
}

export function recordDecision(state, decId, label) {
  if (!state.decisions) state.decisions = {};
  state.decisions[decId] = label;
}

// ---------- 记忆系统 ----------
export function addMemory(state, text, imp = 1, who = 'any') {
  if (!Array.isArray(state.memory)) state.memory = [];
  state.memory.push({ t: Date.now(), imp, who, text });
  if (state.memory.length > 200) state.memory = state.memory.slice(-200);
}

export function memoryGreeting(state, npcId) {
  if (!Array.isArray(state.memory) || !state.memory.length) return null;
  // 取最近一条与该 NPC 相关的记忆
  const relevant = state.memory.filter(m => m.who === npcId || m.who === 'any').slice(-1)[0];
  if (!relevant) return null;
  return `（她记得你——${relevant.text}）`;
}

// ---------- 经验/升级 ----------
export function gainXp(state, n, hooks) {
  if (state.xp === undefined) state.xp = 0;
  if (state.level === undefined) state.level = 1;
  state.xp += n;
  let up = false;
  while (state.xp >= xpToNext(state.level)) {
    state.xp -= xpToNext(state.level);
    state.level++;
    up = true;
  }
  if (up) {
    const d = derived(state);
    state.maxHp = d.maxHp;
    state.hp = d.maxHp;
    hooks?.toast?.(`⬆ 历练足够，等级 ${state.level}！血上限 +10、攻击 +1，伤势痊愈。`);
  }
}

// ---------- 风袋系统 ----------
export const WIND_DIRS = ['西风', '东风', '南风', '北风'];

export function useWind(state, hooks) {
  if ((state.windbag || 0) <= 0) { hooks?.toast?.('风袋空了——风认路，不认袋。'); return false; }
  state.windbag--;
  hooks?.toast?.(`你放出一阵顺风。（风袋余 ${state.windbag}）`);
  return true;
}

// ---------- 昼夜系统 ----------
export function tickClock(state, dt) {
  if (state.clock === undefined) state.clock = 9 * 60;
  // 游戏内时间：1 秒 = 2 分钟（可调）
  state.clock += dt * 2;
  if (state.clock >= 24 * 60) state.clock -= 24 * 60;
  // 判定时段
  const h = Math.floor(state.clock / 60);
  if (h >= 5 && h < 7) state.dayPhase = 'dawn';
  else if (h >= 7 && h < 17) state.dayPhase = 'day';
  else if (h >= 17 && h < 20) state.dayPhase = 'dusk';
  else state.dayPhase = 'night';
}

export function clockName(state) {
  const h = Math.floor((state.clock || 540) / 60);
  const m = Math.floor((state.clock || 540) % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// ---------- 海遇系统 ----------
export const SEA_ENCOUNTERS = [
  { id: 'dolphin',  weight: 30, fn: (s, h) => { h.toast?.('海豚跃出船舷——它们在替你探路。（士气微升）'); return true; } },
  { id: 'storm',   weight: 15, fn: (s, h) => { s.hp = Math.max(1, (s.hp||100) - 8); h.toast?.('浪头砸上甲板——桅杆吱呀作响。（血 -8）'); return true; } },
  { id: 'merchant',weight: 20, fn: (s, h) => { s.drachma = (s.drachma||0) + 5; h.toast?.('一艘商船与你并行——水手丢来一袋德拉克马。（+5 德拉克马）'); return true; } },
  { id: 'whale',   weight: 10, fn: (s, h) => { h.toast?.('巨鲸在船底滑过——它不看你，它看海。'); return true; } },
  { id: 'wreck',   weight: 15, fn: (s, h) => { addItem(s, '铜矛', 1); h.toast?.('你捞起沉船里的一支铜矛。（获得 铜矛×1）'); return true; } },
  { id: 'calm',    weight: 10, fn: (s, h) => { h.toast?.('海面平得像一面镜子——你在镜里看见自己的帆。'); return true; } },
];

export function rollSeaEncounter(state, hooks) {
  if (state.seaEncCount === undefined) state.seaEncCount = 0;
  state.seaEncCount++;
  // 间隔
  const interval = 900;   // 秒
  if (state.seaEncCount % Math.floor(interval / 10) !== 0) return null;
  const total = SEA_ENCOUNTERS.reduce((s, e) => s + e.weight, 0);
  let r = Math.random() * total;
  for (const e of SEA_ENCOUNTERS) {
    r -= e.weight;
    if (r <= 0) { e.fn(state, hooks); return e.id; }
  }
  return null;
}

// ---------- 战斗系统（简化 FSM） ----------
export function createCombat(state, enemy, hooks) {
  const d = derived(state);
  let playerHp = state.hp || 100;
  let enemyHp = enemy.hp || 30;
  const playerAtk = d.atk;
  const enemyAtk = enemy.atk || 5;
  let turn = 0;
  const log = [];

  function playerAttack() {
    const dmg = playerAtk + Math.floor(Math.random() * 5);
    enemyHp -= dmg;
    log.push(`你挥出${state.equipped || '短刃'}（-${dmg}）`);
    if (enemyHp <= 0) { log.push('敌人倒下。'); return 'win'; }
    return 'ongoing';
  }
  function enemyAttack() {
    const dmg = enemyAtk + Math.floor(Math.random() * 3);
    playerHp -= dmg;
    log.push(`敌人反击（-${dmg}）`);
    if (playerHp <= 0) { log.push('你倒下了。'); return 'lose'; }
    return 'ongoing';
  }
  function flee() {
    if (Math.random() < 0.5) { log.push('你挣脱了——跑了。'); return 'flee'; }
    log.push('没能跑掉。');
    return enemyAttack();
  }

  return {
    get log() { return log; },
    get playerHp() { return playerHp; },
    get enemyHp() { return enemyHp; },
    get turn() { return turn; },
    attack: playerAttack,
    enemyTurn: enemyAttack,
    flee,
    finish(result) {
      state.hp = playerHp;
      if (result === 'win') { hooks?.toast?.('战斗胜利！'); gainXp(state, 20, hooks); return 'win'; }
      if (result === 'lose') { hooks?.toast?.('你倒下了——被送回了女巫屋外。'); if ((state.drachma||0) > 5) state.drachma -= 5; return 'lose'; }
      return 'ongoing';
    },
  };
}

// ---------- 世界海图数据 ----------
export const ISLANDS_3D = [
  { id: 'aeaea',   name: '埃阿亚岛',   gx: 4,  gy: 8,  open: true,  scene: 'aeaea' },
  { id: 'troy',    name: '特洛伊',     gx: 30, gy: 7,  open: true,  scene: 'troy' },
  { id: 'ismaros', name: '伊斯玛洛斯', gx: 22, gy: 5,  open: true,  scene: 'ismaros' },
  { id: 'lotus',   name: '食莲岛',     gx: 15, gy: 12, open: true,  scene: 'lotus' },
  { id: 'cyclops', name: '独眼巨人洞', gx: 10, gy: 15, open: true,  scene: 'cyclops' },
  { id: 'aeolia',  name: '风神岛',     gx: 25, gy: 3,  open: true,  scene: 'aeolia' },
  { id: 'sirens',  name: '塞壬海峡',   gx: 20, gy: 10, open: true,  scene: 'sirens' },
  { id: 'suns',    name: '太阳岛',     gx: 35, gy: 14, open: false, scene: 'suns' },
  { id: 'ogygia',  name: '奥吉吉亚',   gx: 40, gy: 18, open: false, scene: 'ogygia' },
  { id: 'sheria',  name: '斯克里岛',   gx: 45, gy: 10, open: false, scene: 'sheria' },
  { id: 'ithaca',  name: '伊萨卡',     gx: 50, gy: 5,  open: false, scene: 'ithaca' },
  { id: 'hades',   name: '冥界',       gx: 0,  gy: 20, open: false, scene: 'hades' },
];
