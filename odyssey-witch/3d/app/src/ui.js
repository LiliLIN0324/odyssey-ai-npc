// UI 层:加载页过渡 + 调试 HUD + 游戏 HUD 顶栏 + 触屏控制 + 设置面板 + Toast + 交互提示 + 世界海图
// 对齐 2D 版信息架构：状态 pill / 设置下拉 / 触屏摇杆 / 正式 toast 取代调试文字

import { ISLANDS_3D } from './systems.js';

export function initUI() {
  const overlay = document.getElementById('loading');
  const startBtn = document.getElementById('start-btn');
  const hud = document.getElementById('hud');

  let started = false;
  startBtn.addEventListener('click', () => {
    if (started) return;
    started = true;
    overlay.classList.add('hidden');
    setTimeout(() => overlay.remove(), 900);
    // 首次手势启动音频（main.js 也监听 pointerdown，这里双保险）
    window.dispatchEvent(new Event('pointerdown'));
  });

  // --- 调试 HUD（向后兼容 main.js 的 showHUD 调用） ---
  const showHUD = (text) => { hud.textContent = text; };

  // --- 游戏 HUD 元素 ---
  const ghCoins = document.getElementById('ghCoins');
  const ghHp = document.getElementById('ghHp');
  const ghScene = document.getElementById('ghScene');
  const toastEl = document.getElementById('toast');
  const hintEl = document.getElementById('interactHint');

  let toastTimer = null;
  function showToast(msg, ms = 2800) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
  }

  function showHint(text) {
    if (!text) { hintEl.classList.remove('show'); return; }
    hintEl.innerHTML = text;
    hintEl.classList.add('show');
  }

  // --- 更新游戏 HUD（从 window.__AEAEA__ 读状态） ---
  function updateGameHud() {
    const A = window.__AEAEA__;
    if (!A) return;
    const s = A.state;
    if (ghCoins && s) ghCoins.textContent = s.drachma ?? 5;
    if (ghHp && s) ghHp.textContent = s.hp ?? 100;
    if (ghScene) {
      const name = A.sceneName;
      if (name) {
        const info = { aeaea: '埃阿亚岛 · 女巫的领地', hades: '冥界 · 俄刻阿诺斯之岸', suns: '太阳岛 · 禁忌的牛', ithaca: '伊萨卡 · 归乡', aeolia: '风神岛 · 风的账', sirens: '声之海 · 塞壬与斯库拉', ogygia: '奥吉吉亚 · 永生的锁', sheria: '斯克里岛 · 费埃克斯', troy: '特洛伊 · 木马之夜' };
        ghScene.textContent = info[name] || name;
      } else {
        ghScene.textContent = '海上航行 · 地中海';
      }
    }
    // 出海按钮：在岛上时显示，航行时隐藏
    if (ghSea) ghSea.style.display = A.sceneName ? 'flex' : 'none';
  }

  // --- 设置面板 ---
  const settingsPanel = document.getElementById('settingsPanel');
  const ghSettings = document.getElementById('ghSettings');
  const spMute = document.getElementById('spMute');
  const spQuality = document.getElementById('spQuality');
  const spRestart = document.getElementById('spRestart');

  ghSettings.addEventListener('click', (e) => {
    e.stopPropagation();
    settingsPanel.classList.toggle('open');
  });
  document.addEventListener('click', (e) => {
    if (!settingsPanel.contains(e.target) && e.target !== ghSettings) {
      settingsPanel.classList.remove('open');
    }
  });

  // 静音按钮
  spMute.addEventListener('click', () => {
    const muted = window.dispatchEvent(new KeyboardEvent('keydown', { key: 'm' }));
    // toggleMute 在 audio.js 里，这里直接调用不了——通过 main.js 的 M 键路径
    spMute.textContent = '🔇 音效关';
    setTimeout(() => { spMute.textContent = '🔊 音效开'; }, 100);
  });

  // 画质切换（3D ↔ 2D 暂以 toast 提示，3D 线 P2 资产就绪后再实现真切换）
  spQuality.addEventListener('click', () => {
    showToast('画质切换将在 P2 资产就绪后开放（当前 3D 模式）');
  });

  // 重新开始
  spRestart.addEventListener('click', () => {
    if (confirm('确定重新开始航程？当前进度将丢失。')) location.reload();
  });

  // --- 触屏控制 ---
  const touchUI = document.getElementById('touchUI');
  const joyBase = document.getElementById('joyBase');
  const joyKnob = document.getElementById('joyKnob');
  const tBtnE = document.getElementById('tBtnE');
  const tBtnMap = document.getElementById('tBtnMap');
  const tBtnBag = document.getElementById('tBtnBag');

  // 检测触屏
  const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  if (isTouch) touchUI.classList.add('show');

  // 虚拟摇杆 → 注入键盘事件（与 character.js 的 WASD 输入同源）
  let joyActive = false, joyId = null, joyCx = 0, joyCy = 0;
  const keyState = { w: false, a: false, s: false, d: false };

  function joyMove(e) {
    if (!joyActive || e.pointerId !== joyId) return;
    const rect = joyBase.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
    const maxR = rect.width / 2 - 25;
    const cl = Math.min(dist, maxR);
    const ang = Math.atan2(dy, dx);
    joyKnob.style.transform = `translate(calc(-50% + ${Math.cos(ang) * cl}px), calc(-50% + ${Math.sin(ang) * cl}px))`;

    // 死区 22%
    const dead = maxR * 0.22;
    const nx = dist > dead ? dx / dist : 0;
    const ny = dist > dead ? dy / dist : 0;
    const threshold = 0.35;

    const newW = ny < -threshold;
    const newS = ny > threshold;
    const newA = nx < -threshold;
    const newD = nx > threshold;

    if (newW !== keyState.w) { keyState.w = newW; dispatchKey(newW ? 'w' : 'W', newW); }
    if (newS !== keyState.s) { keyState.s = newS; dispatchKey(newS ? 's' : 'S', newS); }
    if (newA !== keyState.a) { keyState.a = newA; dispatchKey(newA ? 'a' : 'A', newA); }
    if (newD !== keyState.d) { keyState.d = newD; dispatchKey(newD ? 'd' : 'D', newD); }
  }

  function joyEnd(e) {
    if (e.pointerId !== joyId) return;
    joyActive = false; joyId = null;
    joyKnob.style.transform = 'translate(-50%,-50%)';
    // 释放所有方向键
    for (const k of ['w', 'a', 's', 'd']) {
      if (keyState[k]) { keyState[k] = false; dispatchKey(k.toUpperCase(), false); }
    }
  }

  function dispatchKey(key, down) {
    window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key, bubbles: true }));
  }

  joyBase.addEventListener('pointerdown', (e) => {
    joyActive = true; joyId = e.pointerId;
    joyBase.setPointerCapture(e.pointerId);
    joyMove(e);
  });
  joyBase.addEventListener('pointermove', joyMove);
  joyBase.addEventListener('pointerup', joyEnd);
  joyBase.addEventListener('pointercancel', joyEnd);

  // 触屏按钮
  tBtnE.addEventListener('click', (e) => { e.stopPropagation(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e' })); });
  tBtnMap.addEventListener('click', (e) => { e.stopPropagation(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'm' })); });
  tBtnBag.addEventListener('click', (e) => { e.stopPropagation(); showToast('背包系统将在后续阶段开放'); });

  // 出海按钮（在岛上时显示，点击回到海上航行）
  const ghSea = document.getElementById('ghSea');
  if (ghSea) ghSea.addEventListener('click', () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
  });

  // --- 定时刷新游戏 HUD ---
  setInterval(updateGameHud, 500);

  // --- Toast 取代调试文字:main.js 调 showHUD 时,如果内容不是 fps/tris 格式就走 toast ---
  const _origShowHUD = showHUD;
  function showHUD2(text) {
    // 调试格式（fps/tris/calls）走原 HUD；其他走 toast
    if (/^fps\s+\d+/.test(text)) {
      _origShowHUD(text);
    } else if (text) {
      showToast(text);
    }
  }

  return { showHUD: showHUD2, showToast, showHint, updateGameHud, renderWorldMap, showChapterCard, showQuestCard };
}

/* P7 加载进度条：props.js 资产加载进度 → 加载页进度条 */
export function setLoadProgress(pct, label) {
  const fill = document.getElementById('loadFill');
  const text = document.getElementById('loadText');
  if (fill) fill.style.width = `${Math.round(pct * 100)}%`;
  if (text && label) text.textContent = label;
}

/* 章节卡（故事推进） */
export function showChapterCard(kicker, title, sub, quote) {
  const card = document.getElementById('chapterCard');
  if (!card) return;
  document.getElementById('ccKicker').textContent = kicker || '';
  document.getElementById('ccTitle').textContent = title || '';
  document.getElementById('ccSub').textContent = sub || '';
  document.getElementById('ccQuote').textContent = quote || '';
  card.style.display = 'flex';
  const close = () => { card.style.display = 'none'; card.removeEventListener('click', close); };
  card.addEventListener('click', close);
  // 8 秒自动关闭
  setTimeout(close, 8000);
}

/* 任务卡（对话内可视化） */
export function showQuestCard(name, desc, have, need, reward) {
  // 在当前对话框内追加任务卡
  const dlg = document.getElementById('dlgOverlay');
  if (!dlg) return;
  let card = dlg.querySelector('.quest-card');
  if (card) card.remove();
  card = document.createElement('div');
  card.className = 'quest-card';
  card.innerHTML = `
    <div class="qc-name">📜 ${name}</div>
    <div class="qc-desc">${desc}</div>
    <div class="qc-prog">进度：${have}/${need}</div>
    ${reward ? `<div class="qc-reward">奖励：${reward}</div>` : ''}
  `;
  // 插在选项区之前
  const choices = dlg.querySelector('#dlgChoices');
  if (choices) choices.parentNode.insertBefore(card, choices);
  else dlg.querySelector('.dlgmain')?.appendChild(card);
}

/* 世界海图渲染：在 worldmapPanel 内画岛屿标记 + 船位 */
export function renderWorldMap(state, currentScene) {
  const panel = document.getElementById('worldmapPanel');
  if (!panel) return;
  const inner = document.getElementById('wmInner');
  if (!inner) return;
  // 清除旧标记
  inner.querySelectorAll('.wm-island, .wm-boat').forEach(el => el.remove());

  const COLS = 55, ROWS = 25;   // 网格范围
  for (const isl of ISLANDS_3D) {
    const el = document.createElement('div');
    el.className = 'wm-island';
    if (isl.id === currentScene) el.classList.add('current');
    // 门控：未解锁的岛灰显
    const open = isl.open || (isl.id === currentScene);
    if (!open) el.classList.add('locked');
    el.style.left = ((isl.gx + 0.5) / COLS * 100) + '%';
    el.style.top = ((isl.gy + 0.5) / ROWS * 100) + '%';
    el.textContent = isl.name;
    inner.appendChild(el);
  }
  // 船位标记（放在当前场景岛旁）
  const boat = document.createElement('div');
  boat.className = 'wm-boat';
  boat.textContent = '⛵';
  if (currentScene) {
    const isl = ISLANDS_3D.find(i => i.id === currentScene);
    if (isl) {
      boat.style.left = ((isl.gx + 1.5) / COLS * 100) + '%';
      boat.style.top = ((isl.gy + 0.5) / ROWS * 100) + '%';
    }
  }
  inner.appendChild(boat);
}
