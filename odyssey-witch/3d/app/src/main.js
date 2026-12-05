// 入口:渲染器 + 相机 + 主循环;世界装配交给 scenes.js(多场景 kit),角色控制 character.js,
// P5:NPC(interact/dialogue)接入——E 键交互;P6:意图接入(intent.js);
// 扩内容:场景管理器——埃阿亚岛 ⇄ 冥界(渡冥河过场 + 特瑞西阿斯预言链)。
import * as THREE from 'three';
import { createCharacterController } from './character.js';
import { createProps } from './props.js';
import { createDialogue } from './dialogue.js';
import { createInteractions } from './interact.js';
import { createIntentClient } from './intent.js';
import { initUI } from './ui.js';
import { createPostFX } from './postfx.js';
import { initAudio, setSceneAudio, updateAudio, toggleMute, isMuted } from './audio.js';
import { SCENE_BUILDERS, SCENE_NPC_BUILDERS, SCENE_INFO, setActiveTerrain } from './scenes.js';

const { showHUD } = initUI();

// --- 渲染器 ---
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));   // DPR 上限 2→1.5：填充率降 44%，低多边形风格下肉眼几乎无差
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

// --- 场景(背景与雾由各场景 kit 设置) ---
const scene = new THREE.Scene();

// --- 相机(P4 起由 character.js 第三人称跟随接管机位) ---
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 1200);
// 初始机位放在受光面(太阳在 -x/+z 象限),逆光剪影留给叙事镜头
camera.position.set(-46, 30, 52);

// --- P7 后处理(vignette + 胶片颗粒) ---
const postfx = createPostFX(renderer, scene, camera);

// --- 世界(P1:岛/海/天/光/草/火)——由 scenes.js buildAeaeaKit 在 enterScene 时装配 ---

// --- Tripo 资产接入(P3 预留：依赖 public/assets/props.json；glb 缺失时静默跳过) ---
const props = createProps(scene);

// --- 叙事状态(P5:德拉克马/玛草/旗标——对话节点 set 落账;第二章:offered/prophecy) ---
const state = {
  drachma: 5,
  herbs: 0,
  herbsGathered: [],
  metCirce: false,
  questGather: false,
  delivered: false,
  tabletRead: false,
  heardHook: false,
  salve: 0,
  offered: false,      // 第二章:已向冥河献祭
  prophecy: null,      // 第二章:预言 long/short
  sunName: false,     // 第四章:太阳岛报真名
  sunBlessed: false,  // 第四章:守誓得光
  sunWrath: false,    // 第四章:宰牛记仇
  sunDone: false,     // 第四章:章节完成(解锁伊萨卡)
  recognized: false,  // 终章:佩涅洛佩认名
  name: null,         // 终章:写下的名字
  finished: false,    // 终章:结局已展示
  windsReleased: 0,   // 风神岛:四风释放计数
  windbag: 0,         // 风袋阵风数
  aeoliaDone: false,  // 风神岛完成
  metCalypso: false,  // 第五章:见过卡吕普索
  metNausicaa: false, // 第六章:见过瑙西亚娅
  leftOgygia: false,  // 第五章:离岛
  troyPlan: null, troyStage: 0, troyGuardsDown: 0, troyBurned: false, troyMercy: false, troyDone: false,
  lotusTasted: false, lotusRefused: false, lotusDragged: false,
  cyclopsHeard: false, cyclopsName: null,
  telepylosMet: false, ropeTaken: false,
};

// --- toast 单例(P5/P6 共用) ---
let toastTimer = null;
function toast(msg) {
  showHUD(msg);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => showHUD(''), 2400);
}

// --- 角色与控制(P4:WASD/手柄移动 + 拖拽相机 + 滚轮缩放) ---
const character = createCharacterController(scene, camera, renderer.domElement);

// --- 对话(P5 节点图 UI + P6 自由输入行;全局单例,跨场景复用) ---
const dialogue = createDialogue(state, {
  isDialogueOpen: () => dialogue.isOpen(),
  openDialogue: (id) => dialogue.open(id),
  toast,
  onIntentSend: (text) => (intent ? intent.send(text) : Promise.resolve()),
  onDialogueClose: () => { if (state.finished) showEnding(); },   // 终章判词展示后弹结局卡
});

// --- 场景管理器(扩内容:多岛屿 kit + 每场景 NPC/交互点装配销毁) ---
let currentScene = null;

function teardownScene() {
  if (!currentScene) return;
  currentScene.kit.dispose();
  if (currentScene.npc) scene.remove(currentScene.npc.root);
  currentScene.interactions.dispose();
  currentScene = null;
}

/* 过场卡(渡冥河/归航):DOM 覆盖层淡入淡出 */
const transCard = document.createElement('div');
transCard.id = 'transitionCard';
transCard.style.cssText = 'position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;' +
  'align-items:center;justify-content:center;background:#05070c;color:#e8eef6;opacity:0;' +
  'transition:opacity .9s ease;pointer-events:none';
const transTitle = document.createElement('div');
transTitle.style.cssText = 'font:600 30px/1.3 "Segoe UI",system-ui;letter-spacing:6px;text-align:center';
const transSub = document.createElement('div');
transSub.style.cssText = 'margin-top:14px;font:15px/1.6 "Segoe UI",system-ui;color:#9fb2c8;' +
  'letter-spacing:2px;text-align:center';
transCard.append(transTitle, transSub);
document.body.appendChild(transCard);

function showTransition(title, sub) {
  transTitle.textContent = title;
  transSub.textContent = sub || '';
  transCard.style.opacity = '1';
}
function hideTransition() { transCard.style.opacity = '0'; }

function enterScene(name) {
  teardownScene();
  const kit = SCENE_BUILDERS[name](scene);
  const npc = SCENE_NPC_BUILDERS[name] ? SCENE_NPC_BUILDERS[name](scene) : null;   // 太阳岛/伊萨卡 NPC 在 kit 内
  const interactions = createInteractions(scene, state, {
    isDialogueOpen: () => dialogue.isOpen(),
    openDialogue: (id) => dialogue.open(id),
    toast,
    playerState: () => character.state,
    onTravel: (to) => travel(to),
  }, kit.points);
  setActiveTerrain({ height: kit.height, radius: kit.radius });
  character.setPos(kit.spawn.x, kit.spawn.z);
  props.group.visible = (name === 'aeaea');   // 埃阿亚道具只在埃阿亚岛可见
  setSceneAudio(name);                       // P7:场景环境音切换
  currentScene = { name, kit, npc, interactions };
}

/* 航渡：过场卡 → 场景切换；门控链对齐 2D 版 GATES（冥界=交付玛草 → 太阳岛=预言 → 伊萨卡=太阳岛完成） */
function travel(to) {
  if (to === 'hades' && !state.delivered) {
    toast('冥界的船不载空手的人——先把女巫的活儿干完。'); return;
  }
  if (to === 'suns' && !state.prophecy) {
    toast('先去冥界问那位看不见的老人——没有预言，船不去太阳岛。'); return;
  }
  if (to === 'sirens' && !state.prophecy) {
    toast('声之海在冥界的下游——先去问那位老人。'); return;
  }
  if (to === 'ogygia' && !state.sunDone) {
    toast('卡吕普索的岛在太阳岛的后面——先去落下你的誓言。'); return;
  }
  if (to === 'sheria' && !state.leftOgygia) {
    toast('费埃克斯人的岛在奥吉吉亚之后——先造筏出湾。'); return;
  }
  if (to === 'ithaca' && !state.sunDone) {
    toast('伊萨卡的门还没开——先去太阳岛落下你的誓言。'); return;
  }
  const info = SCENE_INFO[to];
  showTransition(info.title, info.sub);
  setTimeout(() => { enterScene(to); hideTransition(); }, 2400);
}

/* 终章结局卡（伊萨卡认名后触发） */
const endingCard = document.createElement('div');
endingCard.id = 'endingCard';
endingCard.style.cssText = 'position:fixed;inset:0;z-index:70;display:none;flex-direction:column;' +
  'align-items:center;justify-content:center;background:rgba(5,7,12,.92);color:#e8eef6;' +
  'font:16px/1.9 "Segoe UI",system-ui;padding:40px;text-align:center';
const endingTitle = document.createElement('div');
endingTitle.style.cssText = 'font:600 26px/1.4 "Segoe UI",system-ui;letter-spacing:4px;color:#e8a84a;margin-bottom:18px';
const endingVerdict = document.createElement('div');
endingVerdict.style.cssText = 'white-space:pre-line;max-width:560px;color:#dfe9f4';
const endingStats = document.createElement('div');
endingStats.style.cssText = 'margin-top:18px;font:14px/1.7 "Segoe UI",system-ui;color:#9fb2c8;letter-spacing:1px';
const endingRestart = document.createElement('button');
endingRestart.textContent = '重新航程';
endingRestart.style.cssText = 'margin-top:26px;background:#1c324c;color:#e8eef6;border:1px solid rgba(232,160,76,.55);' +
  'border-radius:10px;padding:10px 30px;font:15px "Segoe UI",system-ui;cursor:pointer;letter-spacing:3px';
endingRestart.onclick = () => location.reload();
endingCard.append(endingTitle, endingVerdict, endingStats, endingRestart);
document.body.appendChild(endingCard);

function showEnding() {
  const v = window.__ITHACA_VERDICT__;
  if (!v) return;
  endingTitle.textContent = v.title;
  endingVerdict.textContent = v.verdict;
  endingStats.textContent = v.stats;
  endingCard.style.display = 'flex';
}

enterScene('aeaea');

// --- 意图客户端(P6:URL/localStorage 配置,默认 mock) ---
const intent = createIntentClient({
  state,
  getInteractions: () => (currentScene ? currentScene.interactions : null),   // 场景切换后动态取
  hooks: {
    toast,
    playerState: () => character.state,
    faceNpc() {   // talk_to:转向最近的可交谈点(喀耳刻/特瑞西阿斯)
      const s = character.state;
      const pts = (currentScene && currentScene.interactions.points || [])
        .filter((p) => p.type === 'talk');
      if (!pts.length) return;
      let target = pts[0], bd = Infinity;
      for (const p of pts) {
        const d = Math.hypot(s.x - p.pos.x, s.z - p.pos.z);
        if (d < bd) { bd = d; target = p; }
      }
      const want = Math.atan2(target.pos.x - s.x, target.pos.z - s.z);
      s.faceYaw = want;
      s.camYaw = want + Math.PI;
    },
  },
});
intent.setDialogue(dialogue);

// E 键边沿触发(P5 交互入口;对话打开时由 dialogue 自身 Esc 关闭,按键交给选项按钮)
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.key === 'e' || e.key === 'E') {
    if (!dialogue.isOpen() && currentScene) currentScene.interactions.tryInteract();
  }
  if (e.key === 'm' || e.key === 'M') {   // P7:静音开关
    toast(toggleMute() ? '🔇 已静音（M 恢复）' : '🔊 声音已开（M 静音）');
  }
});

/* P7:音频在首次用户手势后启动(浏览器自动播放策略);HUD 提示 */
window.addEventListener('pointerdown', () => { initAudio(); }, { once: true });

// 调试/测试钩子(P7 性能终审与自动化截图用)
window.__AEAEA__ = {
  renderer, scene, camera, character, props, dialogue, intent, state,
  travel,
  get sceneName() { return currentScene ? currentScene.name : null; },
};

// --- 自适应 ---
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  postfx.resize(window.innerWidth, window.innerHeight);
});

// --- 主循环 + 调试 HUD(P7 性能终审看这里) ---
const clock = new THREE.Clock();
let elapsed = 0;
let frames = 0;
let acc = 0;

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  elapsed += dt;
  character.setLocked(dialogue.isOpen());   // P5:对话时锁移动
  if (currentScene) {
    currentScene.kit.update(dt, elapsed, character.state);   // 世界更新(阴影盒随人/水波/火)
    if (currentScene.npc) currentScene.npc.update(dt, character.state);   // NPC 面向玩家
    currentScene.interactions.update(dt, character.state);   // 最近交互点 + 提示条;P6:高亮脉冲
  }
  updateAudio(dt, elapsed);   // P7:环境音调度
  character.update(dt);
  postfx.render(elapsed);   // P7:后处理(vignette+胶片颗粒)

  frames += 1;
  acc += dt;
  if (acc >= 0.5) {
    const r = postfx.sceneStats;   // P7:场景统计（postfx 双 pass，直接读 renderer.info 会拿到 quad 的）
    const s = character.state;
    showHUD(`fps ${Math.round(frames / acc)} | tris ${(r.triangles / 1000).toFixed(1)}k | calls ${r.calls}\n` +
      `x ${s.x.toFixed(1)} z ${s.z.toFixed(1)} | WASD 移动 · Shift 奔跑 · E 交互 · 拖拽旋转` +
      (currentScene ? ` · ${SCENE_INFO[currentScene.name].title}` : ''));
    frames = 0;
    acc = 0;
  }
});
