// 入口:渲染器 + 相机 + 主循环;世界装配交给 world.js,角色控制 character.js,
// P5:NPC(interact/dialogue)接入——E 键交互四链路:交谈/采集/阅读/交付。
// P6:意图接入(intent.js)——对话面板自由输入 → /intent 代理 → 动作映射 + 离线兜底。
import * as THREE from 'three';
import { buildWorld } from './world.js';
import { createCharacterController } from './character.js';
import { createProps } from './props.js';
import { createNpc } from './npc.js';
import { createInteractions } from './interact.js';
import { createDialogue } from './dialogue.js';
import { createIntentClient } from './intent.js';
import { initUI } from './ui.js';

const { showHUD } = initUI();

// --- 渲染器 ---
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));   // DPR 上限 2→1.5：填充率降 44%，低多边形风格下肉眼几乎无差
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

// --- 场景(背景与雾由 buildWorld 设置) ---
const scene = new THREE.Scene();

// --- 相机(P4 起由 character.js 第三人称跟随接管机位) ---
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 1200);
// 初始机位放在受光面(太阳在 -x/+z 象限),逆光剪影留给叙事镜头
camera.position.set(-46, 30, 52);

// --- 世界(P1:岛/海/天/光/草/火) ---
const world = buildWorld(scene);

// --- Tripo 资产接入(P3 预留：依赖 public/assets/props.json；glb 缺失时静默跳过) ---
const props = createProps(scene);

// --- 叙事状态(P5:德拉克马/玛草/旗标——对话节点 set 落账) ---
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

// --- NPC(P5:喀耳刻程序化女巫) ---
const npc = createNpc(scene);

// --- 意图客户端(P6:先声明,对话创建后回填;send 在玩家输入时才用到) ---
let intent = null;

// --- 对话(P5:节点图 UI + P6 自由输入行) ---
const dialogue = createDialogue(state, {
  isDialogueOpen: () => dialogue.isOpen(),
  openDialogue: (id) => dialogue.open(id),
  toast,
  onIntentSend: (text) => (intent ? intent.send(text) : Promise.resolve()),
});

// --- 交互点(P5:喀耳刻/玛草丛×3/石碑 + E 提示条;P6:gather 高亮) ---
const interactions = createInteractions(scene, state, {
  isDialogueOpen: () => dialogue.isOpen(),
  openDialogue: (id) => dialogue.open(id),
  toast,
  playerState: () => character.state,
});

// --- 意图客户端装配(P6:URL/localStorage 配置,默认 mock) ---
intent = createIntentClient({
  state,
  interactions,
  hooks: {
    toast,
    playerState: () => character.state,
    faceNpc() {   // talk_to:转向喀耳刻(角色朝向 + 相机退到背后)
      const s = character.state;
      const want = Math.atan2(npc.position.x - s.x, npc.position.z - s.z);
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
    if (!dialogue.isOpen()) interactions.tryInteract();
  }
});

// 调试/测试钩子(P7 性能终审与自动化截图用)
window.__AEAEA__ = { renderer, scene, camera, character, props, npc, interactions, dialogue, intent, state };

// --- 自适应 ---
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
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
  world.update(dt, elapsed, character.state);   // 角色状态传给世界：阴影相机随人移动（world.js）
  npc.update(dt, character.state);             // P5:喀耳刻面向玩家
  interactions.update(dt, character.state);    // P5:最近交互点 + 提示条;P6:高亮脉冲
  character.update(dt);
  renderer.render(scene, camera);

  frames += 1;
  acc += dt;
  if (acc >= 0.5) {
    const r = renderer.info.render;
    const s = character.state;
    showHUD(`fps ${Math.round(frames / acc)} | tris ${(r.triangles / 1000).toFixed(1)}k | calls ${r.calls}\nx ${s.x.toFixed(1)} z ${s.z.toFixed(1)} | WASD 移动 · Shift 奔跑 · E 交互 · 拖拽旋转`);
    frames = 0;
    acc = 0;
  }
});
