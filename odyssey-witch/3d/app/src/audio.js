// P7 · audio.js —— 程序化音频（零资产）：海浪 / 火堆噼啪 / 冥界低鸣 / 风 / 里拉琴。
// 全部 WebAudio 合成；总音量 0.4；静音记忆 localStorage；浏览器自动播放策略——开始按钮点击后才启动。
const LS_KEY = 'aeaea-audio-muted';
let ctx = null;
let master = null;
let muted = false;
try { muted = localStorage.getItem(LS_KEY) === '1'; } catch (err) { /* 隐私模式 */ }

/* ---------- 合成原语 ---------- */
function noiseBuffer(seconds = 2) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;   // 棕噪声（海浪质感）
    data[i] = last * 3.5;
  }
  return buf;
}

/* 海浪层：棕噪声 → 低通 → 慢 LFO 幅度呼吸 */
function makeWaves() {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(4); src.loop = true;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 0.6;
  const g = ctx.createGain(); g.gain.value = 0;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13;
  const lfoG = ctx.createGain(); lfoG.gain.value = 0.5;
  lfo.connect(lfoG).connect(g.gain);
  src.connect(lp).connect(g).connect(master);
  src.start(); lfo.start();
  return { g, target: 0.16 };
}

/* 火堆噼啪：随机短爆（调度器在 update 里 tick） */
function makeFire() {
  const g = ctx.createGain(); g.gain.value = 0; g.connect(master);
  return { g, target: 0.12, next: 0 };
}

function crackle(fire, now) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(0.08);
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800 + Math.random() * 2400; bp.Q.value = 1.4;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(0.5 + Math.random() * 0.4, now + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
  src.connect(bp).connect(g).connect(fire.g);
  src.start(now); src.stop(now + 0.09);
}

/* 冥界低鸣：低频正弦 + 慢滤波扫频 */
function makeDrone() {
  const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = 46;
  const osc2 = ctx.createOscillator(); osc2.type = 'sine'; osc2.frequency.value = 46 * 1.5;
  const g = ctx.createGain(); g.gain.value = 0;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220;
  osc.connect(lp); osc2.connect(lp); lp.connect(g).connect(master);
  osc.start(); osc2.start();
  return { g, target: 0.1 };
}

/* 风（太阳岛）：高通噪声 + 阵风 LFO */
function makeWind() {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(4); src.loop = true;
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 700;
  const g = ctx.createGain(); g.gain.value = 0;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
  const lfoG = ctx.createGain(); lfoG.gain.value = 0.5;
  lfo.connect(lfoG).connect(g.gain);
  src.connect(hp).connect(g).connect(master);
  src.start(); lfo.start();
  return { g, target: 0.07 };
}

/* 里拉琴：单音拨弦循环（短琶音，克制） */
function makeLyre() {
  const g = ctx.createGain(); g.gain.value = 0; g.connect(master);
  const scale = [196, 220, 262, 294, 330, 392];   // G A C D E G
  return { g, target: 0.05, next: 0, scale };
}

function pluck(lyre, now) {
  const osc = ctx.createOscillator(); osc.type = 'triangle';
  osc.frequency.value = lyre.scale[Math.floor(Math.random() * lyre.scale.length)];
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(0.28, now + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
  osc.connect(g).connect(lyre.g);
  osc.start(now); osc.stop(now + 1.5);
}

/* ---------- 场景 → 层映射 ---------- */
const layers = {};
let currentSceneName = null;

export function initAudio() {
  if (ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.4;   // 总音量 0.4（HANDOFF §4-P7）
  master.connect(ctx.destination);
  layers.waves = makeWaves();
  layers.fire = makeFire();
  layers.drone = makeDrone();
  layers.wind = makeWind();
  layers.lyre = makeLyre();
}

const SCENE_AUDIO = {
  aeaea: ['waves', 'fire', 'lyre'],
  hades: ['drone'],
  suns: ['wind', 'fire'],
  ithaca: ['waves'],
  aeolia: ['wind', 'lyre'],
  sirens: ['waves', 'drone'],
  ogygia: ['waves', 'fire', 'lyre'],
  sheria: ['waves', 'lyre', 'fire'],
  troy: ['fire', 'drone'],
  subismaros: ['fire'],
  sublotus: ['waves', 'lyre'],
  subcyclops: ['drone'],
  subtelepylos: ['waves', 'drone'],
};

export function setSceneAudio(name) {
  currentSceneName = name;
  if (!ctx) return;
  const active = SCENE_AUDIO[name] || [];
  for (const key of Object.keys(layers)) {
    const L = layers[key];
    L.target = active.includes(key) ? L.target : 0;
  }
}

export function updateAudio(dt, elapsed) {
  if (!ctx) return;
  const now = ctx.currentTime;
  for (const key of Object.keys(layers)) {
    const L = layers[key];
    L.g.gain.setTargetAtTime(L.target, now, 0.4);   // 场景切换淡入淡出
  }
  if (layers.fire.target > 0 && now >= layers.fire.next) {
    crackle(layers.fire, now);
    layers.fire.next = now + 0.12 + Math.random() * 0.5;
  }
  if (layers.lyre.target > 0 && now >= layers.lyre.next) {
    pluck(layers.lyre, now);
    layers.lyre.next = now + 2.2 + Math.random() * 2.6;   // 克制：几秒一音
  }
}

export function toggleMute() {
  muted = !muted;
  try { localStorage.setItem(LS_KEY, muted ? '1' : '0'); } catch (err) { /* 忽略 */ }
  if (master) master.gain.setTargetAtTime(muted ? 0 : 0.4, ctx.currentTime, 0.1);
  return muted;
}

export function isMuted() { return muted; }
