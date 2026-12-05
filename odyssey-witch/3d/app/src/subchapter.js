// 序章组 · 旧路重访 场景 kit（3D 线扩内容，程序化零资产依赖）。
// 四站登陆场景：#1 伊斯玛洛斯（废墟城邦）· #3 食莲岛（翠绿岛）· #4 独眼巨人（巨洞）· #6 忒勒皮洛斯（绝壁窄湾）。
// #2 马里阿角为海域事件（听风试炼），不建登陆场景——由 2D 线海域触发器承担。
// 色板唯一来源 palette.js（变体只调色调/道具，绝不散落硬编码颜色）。
// 高度函数 subHeight 与 world.js 同签名（character.js 贴地/封顶经 setActiveTerrain 切换）。
import * as THREE from 'three';
import { PALETTE } from './palette.js';
import { fbm, mulberry32 } from './noise.js';

const SEED = 20261112;
const ISLAND_R = 50;          // 岛半径（封顶用）
const SIZE = 130, SEG = 80;   // 地形网格
const FLOWER_COUNT = 12;      // 食莲岛莲花
const SHEEP_COUNT = 3;        // 独眼巨人羊群
const ROCK_COUNT = 4;         // 忒勒皮洛斯落石
const VARIANTS = ['ismaros', 'lotus', 'cyclops', 'telepylos'];

// 高度：fbm 缓丘 + 边缘沉入虚空（半径 50m）
export function subHeight(x, z, seed = SEED) {
  const n = Math.hypot(x, z) / ISLAND_R;
  const base = 0.32 + fbm(x * 0.05, z * 0.05, seed, 4) * 1.0;
  let h = base;
  if (n > 0.86) h = THREE.MathUtils.lerp(h, -2.4, THREE.MathUtils.smoothstep((n - 0.86) / 0.14, 0, 1));
  return h;
}

/* ---------- 地形（变体色调，只从 palette.js 派生） ---------- */
function buildTerrain(variant) {
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const voidc = new THREE.Color(PALETTE.nightBase);
  let low, mid, high, glow = null;
  if (variant === 'ismaros') {
    low = new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.5);      // 灰烬岩基
    mid = new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.85);
    high = new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.45);   // 高处残阳
  } else if (variant === 'lotus') {
    low = new THREE.Color(PALETTE.grassDeep);
    mid = new THREE.Color(PALETTE.grassMain);
    high = new THREE.Color(PALETTE.grassMain).multiplyScalar(1.15);
  } else if (variant === 'cyclops') {
    low = new THREE.Color(PALETTE.nightBase).multiplyScalar(1.25);     // 洞底近黑
    mid = new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.4);
    high = new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.65);
    glow = new THREE.Color(PALETTE.fireOrange).multiplyScalar(0.08);   // 火光洼地
  } else {   // telepylos
    low = new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.55);
    mid = new THREE.Color(PALETTE.cliffDark);
    high = new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.5);
  }
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = subHeight(x, z);
    pos.setY(i, h);
    c.copy(low).lerp(mid, THREE.MathUtils.clamp(h / 1.1, 0, 1));
    c.lerp(high, THREE.MathUtils.clamp((h - 0.6) / 1.0, 0, 1) * 0.6);
    if (glow && h < 0.2) c.lerp(glow, THREE.MathUtils.clamp((0.2 - h) / 0.8, 0, 1));
    if (h < -1.2) c.lerp(voidc, THREE.MathUtils.clamp((-1.2 - h) / 1.2, 0, 1)); // 虚空边缘
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, flatShading: true, roughness: 1.0, metalness: 0,
  }));
  mesh.receiveShadow = true;
  return mesh;
}

/* ---------- 天空 / 海面 ---------- */
function buildSky(uLow, uHigh) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uLow: { value: new THREE.Color(uLow) },
      uHigh: { value: new THREE.Color(uHigh) },
    },
    vertexShader: /* glsl */ `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform vec3 uLow; uniform vec3 uHigh;
      void main() {
        vec3 col = mix(uLow, uHigh, smoothstep(0.0, 0.55, normalize(vDir).y));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  return sky;
}

// 海面（食莲岛环礁整片 / 忒勒皮洛斯窄湾条带）：半透明 oceanMid 平面
function buildWater(w, h, y) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 1, 1), new THREE.MeshStandardMaterial({
    color: PALETTE.oceanMid, transparent: true, opacity: 0.72, roughness: 0.35, metalness: 0.1,
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  return mesh;
}

/* ---------- 营火（粒子 + 火光点光源；照 suns.js buildAltar 简化版） ---------- */
function buildFirePit(x, z, scale = 1) {
  const root = new THREE.Group();
  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true, ...opts });
  const stones = new THREE.Mesh(new THREE.TorusGeometry(0.5 * scale, 0.12 * scale, 6, 10), mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(1.1)));
  stones.rotation.x = Math.PI / 2; stones.position.y = 0.08 * scale; root.add(stones);
  const logMat = mat(PALETTE.circeStaff);
  const logA = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * scale, 0.07 * scale, 0.9 * scale, 6), logMat);
  logA.rotation.z = Math.PI / 2; logA.position.y = 0.12 * scale; root.add(logA);
  const logB = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * scale, 0.07 * scale, 0.9 * scale, 6), logMat);
  logB.rotation.set(0, Math.PI / 2, Math.PI / 4); logB.position.y = 0.12 * scale; root.add(logB);

  const COUNT = 26;
  const positions = new Float32Array(COUNT * 3);
  const seeds = [];
  const rand = mulberry32(SEED ^ 0x51f3ea1d);
  for (let i = 0; i < COUNT; i++) seeds.push({ off: rand(), speed: 0.4 + rand() * 0.5, sway: rand() * Math.PI * 2 });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({
    color: PALETTE.fireOrange, size: 0.24 * scale, transparent: true, opacity: 0.7,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  }));
  points.renderOrder = 2; points.frustumCulled = false;
  root.add(points);

  const light = new THREE.PointLight(PALETTE.fireOrange, 1.2, 10 * scale, 2);
  light.position.set(0, 1.0 * scale, 0);
  root.add(light);

  root.position.set(x, subHeight(x, z), z);
  function update(elapsed) {
    const arr = geo.attributes.position.array;
    for (let i = 0; i < COUNT; i++) {
      const s = seeds[i];
      const t = (elapsed * s.speed + s.off) % 1;
      arr[i * 3] = Math.sin(elapsed * 2.2 + s.sway) * 0.12 * (1 - t) * scale;
      arr[i * 3 + 1] = t * 1.1 * scale;
      arr[i * 3 + 2] = Math.cos(elapsed * 1.9 + s.sway * 1.3) * 0.12 * (1 - t) * scale;
    }
    geo.attributes.position.needsUpdate = true;
    light.intensity = 1.0 + (Math.sin(elapsed * 11) + Math.sin(elapsed * 23 + 1.7)) * 0.2;
  }
  return { root, update };
}

/* ---------- 变体道具 ---------- */
// 伊斯玛洛斯：废墟城邦——断柱 + 半墙 + 教学木靶 + 酒瓮
function buildRuins() {
  const rand = mulberry32(SEED ^ 0x5c0f5c0f);
  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true, ...opts });
  const stone = mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.9));
  const pale = mat(new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.55));
  const root = new THREE.Group();
  const put = (mesh, x, z, y = 0) => {
    mesh.position.set(x, subHeight(x, z) + y, z);
    root.add(mesh);
  };
  // 断柱×7（两根倾倒）
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.4;
    const r = 13 + rand() * 11;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 1.6 + rand() * 2.4, 7), i % 3 === 0 ? pale : stone);
    if (i % 3 === 1) { col.rotation.set(0, rand() * Math.PI, Math.PI / 2); put(col, Math.cos(a) * r, Math.sin(a) * r, 0.3); }
    else put(col, Math.cos(a) * r, Math.sin(a) * r);
  }
  // 半墙×6（重建到一半）
  for (let i = 0; i < 6; i++) {
    const a = rand() * Math.PI * 2;
    const r = 8 + rand() * 16;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(2.6 + rand() * 1.6, 1.1, 0.4), pale);
    wall.rotation.y = -a;
    put(wall, Math.cos(a) * r, Math.sin(a) * r, 0.55);
  }
  // 教学木靶：立柱 + 双横板 + 金圈（交互点 target）
  const target = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.9, 6), mat(PALETTE.circeStaff));
  post.position.y = 0.95; target.add(post);
  const plank = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.85, 0.09), mat(new THREE.Color(PALETTE.circeStaff).multiplyScalar(1.15)));
  plank.position.y = 1.25; target.add(plank);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 6, 14),
    mat(new THREE.Color(PALETTE.duskGold).multiplyScalar(1.1), { emissive: PALETTE.duskGold, emissiveIntensity: 0.3 }));
  ring.rotation.x = Math.PI / 2; ring.position.set(0, 1.25, 0.06); target.add(ring);
  put(target, 8, -6);
  // 酒瓮（战利品堆旁，瓶身刻字由对话承担）
  const amphora = new THREE.Group();
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), mat(new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.7)));
  belly.scale.y = 1.25; belly.position.y = 0.4; amphora.add(belly);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.3, 7), belly.material);
  neck.position.y = 0.85; amphora.add(neck);
  put(amphora, 12.5, -3.5);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return root;
}

// 食莲岛：忘忧莲花（茎 + 五瓣 + 花心），风中轻摆
function buildFlowers() {
  const rand = mulberry32(SEED ^ 0x1234f07);
  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...opts });
  const stemMat = mat(new THREE.Color(PALETTE.grassDeep).multiplyScalar(1.1));
  const petalMat = mat(new THREE.Color(PALETTE.cliffLight).multiplyScalar(1.15));
  const coreMat = mat(new THREE.Color(PALETTE.duskGold).multiplyScalar(0.8));
  const flowers = [];
  for (let i = 0; i < FLOWER_COUNT; i++) {
    const a = rand() * Math.PI * 2;
    const r = 6 + rand() * 28;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const g = new THREE.Group();
    g.position.set(x, subHeight(x, z), z);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.55, 5), stemMat);
    stem.position.y = 0.27; g.add(stem);
    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.17, 0.03), petalMat);
      petal.position.set(Math.cos(ang) * 0.08, 0.52, Math.sin(ang) * 0.08);
      petal.rotation.set(-0.45, -ang, 0);
      g.add(petal);
    }
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), coreMat);
    core.position.y = 0.55; g.add(core);
    g.userData.phase = rand() * Math.PI * 2;
    flowers.push(g);
  }
  function update(elapsed) {
    for (const f of flowers) f.rotation.z = Math.sin(elapsed * 0.8 + f.userData.phase) * 0.07;
  }
  return { group: flowers, update };
}

// 独眼巨人：洞壁巨岩 + 钟乳石柱
function buildCaveRocks() {
  const rand = mulberry32(SEED ^ 0x2a0a0a0a);
  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 1.0, flatShading: true, ...opts });
  const rock = mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.55));
  const root = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    const r = 38 + rand() * 9;
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(2.2 + rand() * 1.6, 0), rock);
    m.position.set(Math.cos(a) * r, subHeight(Math.cos(a) * r, Math.sin(a) * r) + 1.2, Math.sin(a) * r);
    m.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    root.add(m);
  }
  for (let i = 0; i < 6; i++) {
    const a = rand() * Math.PI * 2;
    const r = 30 + rand() * 8;
    const h = 2.2 + rand() * 2.2;
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.7 + rand() * 0.5, h, 6), rock);
    m.position.set(Math.cos(a) * r, subHeight(Math.cos(a) * r, Math.sin(a) * r) + h / 2, Math.sin(a) * r);
    root.add(m);
  }
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return root;
}

// 独眼巨人：洞口羊群（box 简化羊，头缓慢低垂）
function buildSheep(seedOffset) {
  const rand = mulberry32(SEED ^ 0x9e3779b9 ^ seedOffset);
  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true, ...opts });
  const root = new THREE.Group();
  const hide = new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.95);
  const wool = new THREE.Color(PALETTE.cliffLight).multiplyScalar(1.15);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.6), mat(hide));
  body.position.y = 0.6; root.add(body);
  const fleece = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.66, 0.72), mat(wool));
  fleece.position.y = 0.62; root.add(fleece);
  const head = new THREE.Group();
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.28, 0.3), mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(1.2)));
  head.add(skull);
  head.position.set(0.62, 0.66, 0); root.add(head);
  const legGeo = new THREE.BoxGeometry(0.12, 0.42, 0.12);
  const legMat = mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(1.1));
  for (const [lx, lz] of [[0.3, 0.22], [0.3, -0.22], [-0.3, 0.22], [-0.3, -0.22]]) {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(lx, 0.21, lz); root.add(leg);
  }
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { root, head };
}

function updateSheep(sheep, elapsed) {
  for (const s of sheep) {
    const g = Math.sin(elapsed * 0.5 + s.phase) * 0.5 + 0.5;
    s.head.rotation.x = -g * 0.4;
  }
}

// 忒勒皮洛斯：绝壁窄湾——两崖长墙 + 锯齿顶
function buildCliffs() {
  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 1.0, flatShading: true, ...opts });
  const wall = mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(1.05));
  const top = mat(new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.55));
  const root = new THREE.Group();
  for (const side of [-1, 1]) {
    const face = new THREE.Mesh(new THREE.BoxGeometry(2.6, 11, 72), wall);
    face.position.set(side * 21, 5.2, 0); root.add(face);
    for (let i = 0; i < 6; i++) {
      const jag = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.4 + (i % 3) * 0.7, 8), top);
      jag.position.set(side * 21, 11.4 + (i % 3) * 0.35, -30 + i * 11 + (side > 0 ? 4 : 0));
      root.add(jag);
    }
  }
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return root;
}

// 忒勒皮洛斯：最后的残骸——倾覆船壳 + 断桅 + 绳结（拾取由 talk 节点落账）
function buildWreck() {
  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true, ...opts });
  const hullMat = mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.8));
  const root = new THREE.Group();
  root.position.set(2, subHeight(2, 6), 6);
  root.rotation.y = -0.45;
  const hull = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.2, 1.6), hullMat);
  hull.position.y = 0.35; hull.rotation.z = 0.5; root.add(hull);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.42, 0.22, 1.62), mat(new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.5)));
  stripe.position.y = 0.28; stripe.rotation.z = 0.5; root.add(stripe);
  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.4, 0.2), mat(PALETTE.circeStaff));
  mast.position.set(2.4, 1.0, -0.6); mast.rotation.set(0.2, 0.3, 0.9); root.add(mast);
  const rope = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.06, 6, 12),
    mat(new THREE.Color(PALETTE.duskGold).multiplyScalar(0.9), { emissive: PALETTE.duskGold, emissiveIntensity: 0.2 }));
  rope.rotation.x = Math.PI / 2; rope.position.set(-0.4, 1.05, 0.7); root.add(rope);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return root;
}

// 忒勒皮洛斯：落石（崖顶投石的环境危险——周期性加速坠落，绕行残骸内侧躲开）
function buildRockfall() {
  const rand = mulberry32(SEED ^ 0x0f0f0f0f);
  const mat = (color) => new THREE.MeshStandardMaterial({ color, roughness: 1.0, flatShading: true });
  const rocks = [];
  for (let i = 0; i < ROCK_COUNT; i++) {
    const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55 + rand() * 0.4, 0),
      mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.8 + rand() * 0.3)));
    const x = -19.5 - rand() * 2.5;
    const z = 4 + rand() * 16;
    mesh.position.set(x, subHeight(x, z), z);
    rocks.push({ mesh, x, z, phase: rand() * 1, period: 4.5 + rand() * 3.5, ground: subHeight(x, z) + 0.45 });
  }
  function update(elapsed) {
    for (const r of rocks) {
      const t = (elapsed / r.period + r.phase) % 1;
      r.mesh.position.y = r.ground + (12.5 - r.ground) * t * t;      // 加速坠落
      r.mesh.position.x = r.x + Math.sin(t * Math.PI) * 0.4;
      r.mesh.rotation.y = elapsed * 0.8;
    }
  }
  return { rocks, update };
}

/* ---------- NPC（对话驱动简化版） ---------- */
// NPC 朝向玩家（照 hades.js createSeer 同款插值）
const _faceTmp = new THREE.Vector3();
function facePlayer(root, dt, playerState, npcPos, maxDist = 6) {
  if (!playerState) return;
  _faceTmp.set(playerState.x - npcPos.x, 0, playerState.z - npcPos.z);
  const d = _faceTmp.length();
  if (d > 0.001 && d < maxDist) {
    const want = Math.atan2(_faceTmp.x, _faceTmp.z);
    let dy = want - root.rotation.y;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    root.rotation.y += dy * Math.min(1, 0.7 * dt);
  }
}

// 重建者（工匠）：亚麻短衣 + 皮围裙 + 锤（喀科恩人回来收拾残局）
function createRebuilder(scene) {
  const NPC_POS = { x: -12, z: 4 };
  const root = new THREE.Group();
  root.position.set(NPC_POS.x, subHeight(NPC_POS.x, NPC_POS.z), NPC_POS.z);
  root.rotation.y = Math.PI * 0.3;
  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true, ...opts });
  const tunic = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.5, 1.1, 8), mat(new THREE.Color(PALETTE.heroTunic).multiplyScalar(0.9)));
  tunic.position.y = 0.6; root.add(tunic);
  const apron = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.62, 0.08), mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(1.15))); // 工匠围裙
  apron.position.set(0, 0.52, 0.26); root.add(apron);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), mat(new THREE.Color(PALETTE.heroSkin)));
  head.position.y = 1.32; root.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(new THREE.Color(PALETTE.heroHair)));
  hair.position.y = 1.36; root.add(hair);
  // 锤（搭在肩上）
  const hammer = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), mat(PALETTE.circeStaff));
  hammer.add(shaft);
  const head2 = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.15, 0.15), mat(new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.8)));
  head2.position.y = 0.5; hammer.add(head2);
  hammer.position.set(0.32, 1.1, -0.1); hammer.rotation.set(0.5, 0, -0.35);
  root.add(hammer);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(root);

  let t = 0;
  function update(dt, playerState) {
    t += dt;
    root.position.y = subHeight(NPC_POS.x, NPC_POS.z) + Math.sin(t * 0.9) * 0.015;
    hammer.rotation.z = -0.35 + Math.sin(t * 1.1) * 0.06;
    facePlayer(root, dt, playerState, NPC_POS);
  }
  return { update, root, position: NPC_POS };
}

// 幸存者（忘忧的甜）：张臂相迎 + 手持莲花——笑容由姿态承担
function createSurvivor(scene) {
  const NPC_POS = { x: 6, z: 2 };
  const root = new THREE.Group();
  root.position.set(NPC_POS.x, subHeight(NPC_POS.x, NPC_POS.z), NPC_POS.z);
  root.rotation.y = -Math.PI * 0.4;
  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true, ...opts });
  const tunic = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.46, 1.05, 8), mat(new THREE.Color(PALETTE.heroTunic)));
  tunic.position.y = 0.58; root.add(tunic);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), mat(new THREE.Color(PALETTE.heroSkin)));
  head.position.y = 1.28; root.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), mat(new THREE.Color(PALETTE.heroHair)));
  hair.position.y = 1.31; root.add(hair);
  // 张开的双臂（笑容姿态）
  const armMat = mat(new THREE.Color(PALETTE.heroTunic).multiplyScalar(0.85));
  const armGeo = new THREE.BoxGeometry(0.12, 0.55, 0.12);
  const armL = new THREE.Mesh(armGeo, armMat);
  armL.position.set(-0.3, 1.05, 0); armL.rotation.z = 2.2; root.add(armL);
  const armR = new THREE.Mesh(armGeo, armMat);
  armR.position.set(0.3, 1.05, 0); armR.rotation.z = -2.2; root.add(armR);
  // 手中莲花
  const lotus = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.4, 5), mat(new THREE.Color(PALETTE.grassDeep)));
  stem.position.y = -0.2; lotus.add(stem);
  const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), mat(new THREE.Color(PALETTE.cliffLight).multiplyScalar(1.2)));
  bloom.position.y = 0.05; lotus.add(bloom);
  lotus.position.set(0.62, 1.0, 0.1); lotus.rotation.set(0.4, 0.6, 0.3);
  root.add(lotus);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(root);

  let t = 0;
  function update(dt, playerState) {
    t += dt;
    root.position.y = subHeight(NPC_POS.x, NPC_POS.z) + Math.sin(t * 1.2) * 0.02;
    armL.rotation.z = 2.2 + Math.sin(t * 1.6) * 0.08;
    armR.rotation.z = -2.2 - Math.sin(t * 1.6 + 0.6) * 0.08;
    lotus.rotation.z = 0.3 + Math.sin(t * 1.3) * 0.08;
    facePlayer(root, dt, playerState, NPC_POS);
  }
  return { update, root, position: NPC_POS };
}

// 波吕斐摩斯：巨人 box 模型（瞎眼、单瞳；红线：不可攻击——无战斗交互点，体型压制式对话）
function createCyclops(scene) {
  const NPC_POS = { x: -8, z: -2 };
  const root = new THREE.Group();
  root.position.set(NPC_POS.x, subHeight(NPC_POS.x, NPC_POS.z), NPC_POS.z);
  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true, ...opts });
  const hide = new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.8);
  // 躯干 + 腰布
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.2, 1.0), mat(hide));
  body.position.y = 2.0; root.add(body);
  const loin = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.7, 1.05), mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(1.1)));
  loin.position.y = 0.95; root.add(loin);
  // 头（box + 单瞳 duskGold）
  const head = new THREE.Group();
  const skull = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.85, 0.9), mat(hide));
  head.add(skull);
  const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 10),
    mat(new THREE.Color(PALETTE.duskGold).multiplyScalar(1.2), { emissive: PALETTE.duskGold, emissiveIntensity: 0.5 }));
  eye.rotation.x = Math.PI / 2; eye.position.set(0, 0.08, 0.46); head.add(eye);
  head.position.y = 3.5; root.add(head);
  // 手臂（长 box 垂落）+ 腿
  const armGeo = new THREE.BoxGeometry(0.42, 1.9, 0.42);
  const armL = new THREE.Mesh(armGeo, mat(hide));
  armL.position.set(-1.05, 2.2, 0); armL.rotation.z = 0.12; root.add(armL);
  const armR = new THREE.Mesh(armGeo, mat(hide));
  armR.position.set(1.05, 2.2, 0); armR.rotation.z = -0.12; root.add(armR);
  const legGeo = new THREE.BoxGeometry(0.5, 1.6, 0.5);
  for (const lx of [-0.45, 0.45]) {
    const leg = new THREE.Mesh(legGeo, mat(hide));
    leg.position.set(lx, 0.8, 0); root.add(leg);
  }
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(root);

  let t = 0;
  function update(dt, playerState) {
    t += dt;
    root.position.y = subHeight(NPC_POS.x, NPC_POS.z) + Math.sin(t * 0.6) * 0.03;   // 巨人呼吸
    head.position.y = 3.5 + Math.sin(t * 0.6) * 0.04;
    eye.material.emissiveIntensity = 0.4 + Math.sin(t * 1.7) * 0.2;
    armL.rotation.z = 0.12 + Math.sin(t * 0.5) * 0.03;
    armR.rotation.z = -0.12 - Math.sin(t * 0.5 + 1) * 0.03;
    facePlayer(root, dt, playerState, NPC_POS, 14);   // 巨人盯着访客
  }
  return { update, root, position: NPC_POS };
}

/* ---------- kit 组装入口（scene-manager 调用） ---------- */
export function buildSubchapterKit(scene, variant) {
  if (!VARIANTS.includes(variant)) {
    throw new Error(`subchapter: 未知变体 ${variant}（可选 ${VARIANTS.join('|')}）`);
  }
  const added = [];

  // 背景/雾/光照按变体
  if (variant === 'ismaros') {
    scene.background = new THREE.Color(PALETTE.duskGold).multiplyScalar(0.45);
    scene.fog = new THREE.FogExp2(new THREE.Color(PALETTE.duskGold).multiplyScalar(0.4), 0.014);
  } else if (variant === 'lotus') {
    scene.background = new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.55);
    scene.fog = new THREE.FogExp2(new THREE.Color(PALETTE.oceanMid).multiplyScalar(0.7), 0.012);
  } else if (variant === 'cyclops') {
    scene.background = new THREE.Color(PALETTE.nightBase).multiplyScalar(1.3);   // 洞穴无天空
    scene.fog = new THREE.FogExp2(new THREE.Color(PALETTE.nightBase).multiplyScalar(1.4), 0.03);
  } else {
    scene.background = new THREE.Color(PALETTE.nightBase).multiplyScalar(0.8);
    scene.fog = new THREE.FogExp2(new THREE.Color(PALETTE.cliffDark).multiplyScalar(1.2), 0.015);
  }
  const hemi = new THREE.HemisphereLight(PALETTE.nightBase, PALETTE.cliffDark, variant === 'lotus' ? 0.8 : 0.5);
  scene.add(hemi); added.push(hemi);
  const sun = new THREE.DirectionalLight(new THREE.Color(PALETTE.duskGold).multiplyScalar(variant === 'lotus' ? 0.7 : 0.45), variant === 'lotus' ? 0.9 : 0.55);
  sun.position.set(-30, 40, 20);
  scene.add(sun); added.push(sun);

  const terrain = buildTerrain(variant);
  scene.add(terrain); added.push(terrain);

  if (variant !== 'cyclops') {
    const sky = buildSky(
      variant === 'ismaros'
        ? new THREE.Color(PALETTE.duskGold).multiplyScalar(0.35)
        : new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.4),
      variant === 'lotus'
        ? new THREE.Color(PALETTE.oceanMid).multiplyScalar(0.6)
        : new THREE.Color(PALETTE.nightBase).multiplyScalar(0.85),
    );
    scene.add(sky); added.push(sky);
  }
  if (variant === 'lotus') {
    const water = buildWater(SIZE, SIZE, -0.3);   // 翠绿岛浮在环礁海上
    scene.add(water); added.push(water);
  } else if (variant === 'telepylos') {
    const bay = buildWater(46, 18, -0.25);        // 窄湾水面
    bay.position.set(0, 0, -30);
    scene.add(bay); added.push(bay);
  }

  // 变体道具 + NPC
  let fire = null, flowers = null, sheep = [], rockfall = null;
  let rebuilder = null, survivor = null, cyclops = null;
  if (variant === 'ismaros') {
    const ruins = buildRuins();
    scene.add(ruins); added.push(ruins);
    fire = buildFirePit(-3, 8, 1.1);
    scene.add(fire.root); added.push(fire.root);
    rebuilder = createRebuilder(scene);
    added.push(rebuilder.root);
  } else if (variant === 'lotus') {
    flowers = buildFlowers();
    for (const f of flowers.group) { scene.add(f); added.push(f); }
    survivor = createSurvivor(scene);
    added.push(survivor.root);
  } else if (variant === 'cyclops') {
    const rocks = buildCaveRocks();
    scene.add(rocks); added.push(rocks);
    fire = buildFirePit(4, 6, 1.4);
    scene.add(fire.root); added.push(fire.root);
    const spots = [{ x: 2, z: 22 }, { x: 7, z: 19 }, { x: -3, z: 24 }];
    for (let i = 0; i < SHEEP_COUNT; i++) {
      const s = buildSheep(i + 1);
      s.root.position.set(spots[i].x, subHeight(spots[i].x, spots[i].z), spots[i].z);
      s.root.rotation.y = i * 1.9;
      s.phase = i * 1.3;
      scene.add(s.root); added.push(s.root);
      sheep.push(s);
    }
    cyclops = createCyclops(scene);
    added.push(cyclops.root);
  } else {
    const cliffs = buildCliffs();
    scene.add(cliffs); added.push(cliffs);
    const wreck = buildWreck();
    scene.add(wreck); added.push(wreck);
    rockfall = buildRockfall();
    for (const r of rockfall.rocks) { scene.add(r.mesh); added.push(r.mesh); }
  }

  const spawn = {
    ismaros: { x: 0, z: 26 },
    lotus: { x: 0, z: 26 },
    cyclops: { x: 0, z: 32 },
    telepylos: { x: 0, z: 22 },
  }[variant];

  // 各站交互点（对话驱动简化版；每站出口统一回埃阿亚岛——旧路重访）
  let points;
  if (variant === 'ismaros') {
    points = [
      { id: 'target', r: 2.6, label: 'E · 练手：劈木靶', type: 'talk', node: 'ismaros_train', pos: { x: 8, z: -6 } },
      { id: 'rebuilder', r: 3.2, label: 'E · 与重建者交谈', type: 'talk', node: 'ismaros_intro',
        nodeWhen: (s) => (s && s.ismarosHeard) ? 'ismaros_after' : 'ismaros_intro', pos: { x: -12, z: 4 } },
      { id: 'boat', r: 3.0, label: 'E · 启航回埃阿亚岛', type: 'travel', to: 'aeaea', pos: { x: 0, z: -40 } },
    ];
  } else if (variant === 'lotus') {
    points = [
      { id: 'survivor', r: 3.2, label: 'E · 与幸存者交谈', type: 'talk', node: 'lotus_intro', pos: { x: 6, z: 2 } },
      { id: 'boat', r: 3.0, label: 'E · 启航回埃阿亚岛', type: 'travel', to: 'aeaea', pos: { x: 0, z: -40 } },
    ];
  } else if (variant === 'cyclops') {
    points = [
      { id: 'giant', r: 5.5, label: 'E · 与波吕斐摩斯交谈', type: 'talk', node: 'cyclops_intro',
        nodeWhen: (s) => (s && s.cyclopsHeard) ? 'cyclops_name' : 'cyclops_intro', pos: { x: -8, z: -2 } },
      { id: 'boat', r: 3.0, label: 'E · 出洞启航回埃阿亚岛', type: 'travel', to: 'aeaea', pos: { x: 0, z: 38 } },
    ];
  } else {
    points = [
      { id: 'wreck', r: 3.2, label: 'E · 搜残骸：绳结', type: 'talk', node: 'telepylos_intro', pos: { x: 2, z: 6 } },
      { id: 'rockfall', r: 3.0, label: 'E · 崖下落石区', type: 'talk', node: 'telepylos_rock', pos: { x: -14, z: 10 } },
      { id: 'boat', r: 3.0, label: 'E · 启航回埃阿亚岛', type: 'travel', to: 'aeaea', pos: { x: 0, z: -34 } },
    ];
  }

  return {
    group: scene,
    variant,
    update(dt, elapsed, player) {
      if (fire) fire.update(elapsed);
      if (flowers) flowers.update(elapsed);
      if (sheep.length) updateSheep(sheep, elapsed);
      if (rebuilder) rebuilder.update(dt, player);
      if (survivor) survivor.update(dt, player);
      if (cyclops) cyclops.update(dt, player);
      if (rockfall) rockfall.update(elapsed);
    },
    dispose() {
      for (const o of added) scene.remove(o);
      scene.background = null;
      scene.fog = null;
    },
    height: subHeight,
    radius: ISLAND_R,
    spawn,
    points,
  };
}

/* scenes.js 注册用：每站一个 kit 工厂（scene id → variant） */
export const SUBCHAPTER_BUILDERS = {
  subismaros: (scene) => buildSubchapterKit(scene, 'ismaros'),
  sublotus: (scene) => buildSubchapterKit(scene, 'lotus'),
  subcyclops: (scene) => buildSubchapterKit(scene, 'cyclops'),
  subtelepylos: (scene) => buildSubchapterKit(scene, 'telepylos'),
};
