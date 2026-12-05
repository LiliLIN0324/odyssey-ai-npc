// 第四章 · 太阳岛场景 kit（3D 线扩内容，程序化零资产依赖）。
// 赫利俄斯的牛岛：黄昏金色草原 + 圣牛群 + 黄昏祭坛 + 太阳之眼。
// 色板唯一来源 palette.js：duskGold / grassMain / grassDeep / cliffLight / oceanMid / fireOrange。
// 高度函数与 hades.js 同签名（character.js 贴地经 setActiveTerrain 切换）。
import * as THREE from 'three';
import { PALETTE } from './palette.js';
import { fbm, mulberry32 } from './noise.js';

const SEED = 20261111;
const ISLAND_R = 55;          // 草原半径（封顶用）
const SIZE = 150, SEG = 96;   // 地形网格
const CATTLE_COUNT = 4;       // 圣牛数
const POLLEN_COUNT = 42;      // 金色花粉/萤光
const FIRE_COUNT = 48;        // 祭坛火粒子

// 高度：缓丘草原 + 边缘沉入虚空
export function sunsHeight(x, z) {
  const n = Math.hypot(x, z) / ISLAND_R;
  const base = 0.30 + fbm(x * 0.045, z * 0.045, SEED, 4) * 1.0;
  let h = base;
  if (n > 0.86) h = THREE.MathUtils.lerp(h, -2.6, THREE.MathUtils.smoothstep((n - 0.86) / 0.14, 0, 1));
  return h;
}

function buildTerrain() {
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const grassMain = new THREE.Color(PALETTE.grassMain);
  const grassDeep = new THREE.Color(PALETTE.grassDeep);
  const gold = new THREE.Color(PALETTE.duskGold);
  const sand = new THREE.Color(PALETTE.cliffLight);
  const voidc = new THREE.Color(PALETTE.oceanMid).multiplyScalar(0.5);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = sunsHeight(x, z);
    pos.setY(i, h);
    // 草地主色：grassDeep↔grassMain 起伏，高处混入 duskGold 偏金黄（黄昏草）
    const t = THREE.MathUtils.clamp((h + 0.2) / 1.4, 0, 1);
    c.copy(grassDeep).lerp(grassMain, t);
    c.lerp(gold, THREE.MathUtils.clamp((h - 0.1) / 1.2, 0, 1) * 0.45);
    // 低处沙滩 cliffLight
    if (h < 0.05) c.lerp(sand, THREE.MathUtils.clamp((0.05 - h) / 0.5, 0, 1));
    // 虚空边缘沉入深海色
    if (h < -1.2) c.lerp(voidc, THREE.MathUtils.clamp((-1.2 - h) / 1.2, 0, 1));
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

function buildSky() {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uLow: { value: new THREE.Color(PALETTE.duskGold).multiplyScalar(1.15) },   // 地平线暖金
      uHigh: { value: new THREE.Color(PALETTE.oceanMid).multiplyScalar(0.55) },   // 天顶深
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

function buildSun() {
  const root = new THREE.Group();
  // 太阳本体：低多面体 + emissive duskGold
  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(4.5, 1),
    new THREE.MeshStandardMaterial({
      color: PALETTE.duskGold, emissive: PALETTE.duskGold, emissiveIntensity: 1.6,
      roughness: 0.4, metalness: 0, flatShading: true,
    }),
  );
  root.add(core);
  // 外层半透明光晕球（双层，AdditiveBlending，BackSide 包裹）
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(7.5, 16, 12),
    new THREE.MeshBasicMaterial({
      color: PALETTE.duskGold, transparent: true, opacity: 0.22,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide,
    }),
  );
  root.add(halo);
  const halo2 = new THREE.Mesh(
    new THREE.SphereGeometry(11, 16, 12),
    new THREE.MeshBasicMaterial({
      color: PALETTE.duskGold, transparent: true, opacity: 0.10,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide,
    }),
  );
  root.add(halo2);
  root.position.set(-40, 48, -30);
  return { root, core, halo, halo2 };
}

// 程序化低多边形牛：box 身体 + 圆柱颈 + box 头 + 金色圆锥角 duskGold + 四条腿
function buildCow(seedOffset) {
  const rand = mulberry32(SEED ^ 0x9e3779b9 ^ seedOffset);
  const root = new THREE.Group();
  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true, ...opts });
  const hide = new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.85 + rand() * 0.25);

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 0.95), mat(hide));
  body.position.y = 1.05; root.add(body);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.7, 6), mat(hide));
  neck.position.set(0.78, 1.25, 0); neck.rotation.z = -0.5; root.add(neck);

  // 头（独立 group，便于低头摆动）
  const head = new THREE.Group();
  head.position.set(1.18, 1.45, 0);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 0.42), mat(hide));
  head.add(skull);
  // 金角 duskGold
  const hornMat = mat(new THREE.Color(PALETTE.duskGold).multiplyScalar(1.1), { emissive: PALETTE.duskGold, emissiveIntensity: 0.25 });
  const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.42, 6), hornMat);
  hornL.position.set(-0.12, 0.34, 0.1); hornL.rotation.set(-0.3, 0, 0.3); head.add(hornL);
  const hornR = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.42, 6), hornMat);
  hornR.position.set(-0.12, 0.34, -0.1); hornR.rotation.set(-0.3, 0, -0.3); head.add(hornR);
  root.add(head);

  const legGeo = new THREE.BoxGeometry(0.18, 0.95, 0.18);
  const legMat = mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.9));
  const legPos = [[0.55, 0.4], [0.55, -0.4], [-0.55, 0.4], [-0.55, -0.4]];
  const legs = [];
  for (const [lx, lz] of legPos) {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(lx, 0.475, lz); root.add(leg); legs.push(leg);
  }

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { root, head, legs };
}

// 黄昏祭坛：石砌基座 + 石盆 + 盆内小火粒子（照 world.js buildFire 模式）
function buildAltar() {
  const root = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: PALETTE.cliffDark, roughness: 0.95, flatShading: true });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.7, 0.6, 12), stoneMat);
  base.position.y = 0.3; root.add(base);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 1.0, 12), stoneMat);
  column.position.y = 1.1; root.add(column);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.9, 0.4, 12),
    new THREE.MeshStandardMaterial({ color: PALETTE.cliffLight, roughness: 0.9, flatShading: true }));
  basin.position.y = 1.8; root.add(basin);

  // 火粒子（顶点色渐变 + AdditiveBlending，避免密集处堆白）
  const rand = mulberry32(SEED ^ 0x51f3ea1d);
  const seeds = [];
  for (let i = 0; i < FIRE_COUNT; i++) seeds.push({ off: rand(), speed: 0.35 + rand() * 0.4, sway: rand() * Math.PI * 2 });
  const positions = new Float32Array(FIRE_COUNT * 3);
  const colors = new Float32Array(FIRE_COUNT * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.PointsMaterial({
    vertexColors: true, size: 0.28, transparent: true, opacity: 0.6,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.position.set(0, 1.95, 0);
  points.renderOrder = 2;
  points.frustumCulled = false;
  root.add(points);

  const light = new THREE.PointLight(PALETTE.fireOrange, 1.3, 12, 2);
  light.position.set(0, 2.6, 0);
  root.add(light);

  return { root, points, light, seeds, positions, colors, count: FIRE_COUNT };
}

// 氛围粒子：金色花粉/萤光，缓慢上升循环
function buildPollen() {
  const rand = mulberry32(SEED ^ 0x1234abcd);
  const pos = new Float32Array(POLLEN_COUNT * 3);
  const seeds = [];
  for (let i = 0; i < POLLEN_COUNT; i++) {
    const a = rand() * Math.PI * 2;
    const r = rand() * ISLAND_R * 0.85;
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = 0.5 + rand() * 6;
    pos[i * 3 + 2] = Math.sin(a) * r;
    seeds.push({ ph: rand() * Math.PI * 2, sp: 0.1 + rand() * 0.15, base: pos[i * 3 + 1], bx: pos[i * 3], bz: pos[i * 3 + 2] });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: PALETTE.duskGold, size: 0.22, transparent: true, opacity: 0.7,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, seeds, base: pos.slice() };
}

function updatePollen(pollen, elapsed) {
  const arr = pollen.points.geometry.attributes.position.array;
  for (let i = 0; i < POLLEN_COUNT; i++) {
    const s = pollen.seeds[i];
    arr[i * 3] = s.bx + Math.sin(elapsed * 0.4 + s.ph) * 0.5;
    arr[i * 3 + 1] = ((s.base + elapsed * s.sp) % 7);
    arr[i * 3 + 2] = s.bz + Math.cos(elapsed * 0.35 + s.ph) * 0.5;
  }
  pollen.points.geometry.attributes.position.needsUpdate = true;
}

// 祭坛火粒子更新（照 world.js updateFire：底亮橙→顶深红渐变 + 火光闪烁）
const _ember = new THREE.Color();
const EMBER_LOW = new THREE.Color(PALETTE.fireOrange).multiplyScalar(1.25);
const EMBER_HIGH = new THREE.Color(PALETTE.duskGold).multiplyScalar(0.45);

function updateAltarFire(altar, elapsed) {
  const { seeds, positions, colors, count } = altar;
  for (let i = 0; i < count; i++) {
    const s = seeds[i];
    const t = (elapsed * s.speed + s.off) % 1;
    const sway = 0.14 * (1 - t);
    positions[i * 3] = Math.sin(elapsed * 2.2 + s.sway) * sway;
    positions[i * 3 + 1] = t * 1.5;
    positions[i * 3 + 2] = Math.cos(elapsed * 1.9 + s.sway * 1.3) * sway;
    _ember.copy(EMBER_LOW).lerp(EMBER_HIGH, t);
    colors[i * 3] = _ember.r;
    colors[i * 3 + 1] = _ember.g;
    colors[i * 3 + 2] = _ember.b;
  }
  altar.points.geometry.attributes.position.needsUpdate = true;
  altar.points.geometry.attributes.color.needsUpdate = true;
  altar.light.intensity = 1.1 + (Math.sin(elapsed * 11) + Math.sin(elapsed * 23 + 1.7)) * 0.22;
}

// 牛吃草：头缓慢低垂/抬起摆动
function updateCattle(cattle, elapsed) {
  for (const cow of cattle) {
    const g = Math.sin(elapsed * 0.6 + cow.phase) * 0.5 + 0.5;   // 0..1
    cow.head.rotation.x = -0.15 - g * 0.5;                        // 低头吃草
    cow.head.position.y = 1.45 - g * 0.18;
  }
}

// 太阳岛 kit：组装入口（scene-manager 调用）
export function buildSunsKit(scene) {
  scene.background = new THREE.Color(PALETTE.duskGold).multiplyScalar(0.7);
  scene.fog = new THREE.FogExp2(new THREE.Color(PALETTE.duskGold).multiplyScalar(0.85), 0.012);

  const added = [];
  // 光照：天 duskGold / 地 cliffLight 半球光 + duskGold 斜照方向光
  const hemi = new THREE.HemisphereLight(PALETTE.duskGold, PALETTE.cliffLight, 0.7);
  scene.add(hemi); added.push(hemi);
  const sun = new THREE.DirectionalLight(new THREE.Color(PALETTE.duskGold).multiplyScalar(1.1), 1.0);
  sun.position.set(-40, 48, -30);
  scene.add(sun); added.push(sun);

  const terrain = buildTerrain();
  scene.add(terrain); added.push(terrain);
  const sky = buildSky();
  scene.add(sky); added.push(sky);

  const sunMesh = buildSun();
  scene.add(sunMesh.root); added.push(sunMesh.root);

  // 圣牛群：散布草地，其中一头为「对话牛」（cattle 交互点 12,-8）
  const cattle = [];
  const cattleSpots = [
    { x: 12, z: -8 },    // 对话牛
    { x: -6, z: 10 },
    { x: 18, z: 6 },
    { x: -16, z: -2 },
  ];
  for (let i = 0; i < CATTLE_COUNT; i++) {
    const spot = cattleSpots[i];
    const cow = buildCow(i + 1);
    cow.root.position.set(spot.x, sunsHeight(spot.x, spot.z), spot.z);
    cow.root.rotation.y = (i * 1.7) % (Math.PI * 2);
    cow.phase = i * 1.3;
    scene.add(cow.root); added.push(cow.root);
    cattle.push(cow);
  }

  // 黄昏祭坛
  const altarPos = { x: -10, z: -14 };
  const altar = buildAltar();
  altar.root.position.set(altarPos.x, sunsHeight(altarPos.x, altarPos.z), altarPos.z);
  scene.add(altar.root); added.push(altar.root);

  // 氛围粒子
  const pollen = buildPollen();
  scene.add(pollen.points); added.push(pollen.points);

  return {
    group: scene,
    update(_dt, elapsed, player) {
      // 太阳脉动
      const pulse = 1 + Math.sin(elapsed * 0.8) * 0.04;
      sunMesh.core.scale.setScalar(pulse);
      sunMesh.halo.scale.setScalar(1 + Math.sin(elapsed * 0.6) * 0.06);
      sunMesh.halo2.scale.setScalar(1 + Math.sin(elapsed * 0.5 + 1) * 0.05);
      // 牛吃草
      updateCattle(cattle, elapsed);
      // 祭坛火光
      updateAltarFire(altar, elapsed);
      // 花粉漂浮
      updatePollen(pollen, elapsed);
    },
    dispose() {
      for (const o of added) scene.remove(o);
      scene.background = null;
      scene.fog = null;
    },
    height: sunsHeight,
    radius: ISLAND_R,
    spawn: { x: 0, z: 20 },
    points: [
      { id: 'cattle', r: 3.2, label: 'E · 与圣牛交谈', type: 'talk', node: 'sun_cattle', pos: { x: 12, z: -8 } },
      { id: 'altar', r: 2.8, label: 'E · 黄昏祭坛', type: 'talk', node: 'sun_altar', pos: { x: -10, z: -14 } },
      { id: 'boat', r: 3.0, label: 'E · 乘风去奥吉吉亚', type: 'travel', to: 'ogygia', pos: { x: 0, z: 46 } },
    ],
  };
}
