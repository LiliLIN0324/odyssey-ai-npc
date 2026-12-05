// 序章 · 特洛伊海岸场景 kit（3D 线扩内容，程序化零资产依赖）。
// 木马之夜：特洛伊平原（火光映照）+ 城墙围城 + 程序化巨马（腹缝金光）+ 夜袭氛围。
// 色板唯一来源 palette.js：fireOrange / duskGold / cliff 系 / grass 系 / nightBase。
// 高度函数与 hades.js 同签名（character.js 贴地/封顶经 setActiveTerrain 切换）。
import * as THREE from 'three';
import { PALETTE } from './palette.js';
import { fbm, mulberry32 } from './noise.js';

const SEED = 20261107;
const PLAIN_R = 55;          // 平原半径（封顶用）
const SIZE = 150, SEG = 96;  // 地形网格
const WALL_R = 24;           // 城墙半径
const GATE_Z = 25.6;         // 马被拖入城门的终点 z
const WALL_SEGMENTS = 36;
const GAP_INDEX = 9;         // 南面城门缺口段（θ=π/2，即 +z 朝海）
const SMOKE_COUNT = 120;     // 烟雾粒子
const GUARD_COUNT = 6;       // 夜袭卫兵（简化群战视觉）
const CAMPFIRE_COUNT = 40;   // 营火火星
const HORSE_EMBER_COUNT = 22;// 马腹火星

// 高度：缓丘平原 + 边缘沉入夜海
export function troyHeight(x, z) {
  const n = Math.hypot(x, z) / PLAIN_R;
  const base = 0.30 + fbm(x * 0.04, z * 0.04, SEED, 4) * 0.95;
  let h = base;
  if (n > 0.86) h = THREE.MathUtils.lerp(h, -2.2, THREE.MathUtils.smoothstep((n - 0.86) / 0.14, 0, 1));
  return h;
}

// 地形：夜草平原（近城一侧火光暖染，边缘沉入夜海）
function buildTerrain() {
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const grassDeepN = new THREE.Color(PALETTE.grassDeep).multiplyScalar(0.5);   // 夜草深
  const grassMainN = new THREE.Color(PALETTE.grassMain).multiplyScalar(0.5);   // 夜草亮
  const warm = new THREE.Color(PALETTE.fireOrange).multiplyScalar(0.55);      // 火光暖染
  const sea = new THREE.Color(PALETTE.oceanDeep);
  const voidc = new THREE.Color(PALETTE.nightBase);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = troyHeight(x, z);
    pos.setY(i, h);
    const t = THREE.MathUtils.clamp((h + 0.2) / 1.2, 0, 1);
    c.copy(grassDeepN).lerp(grassMainN, t);
    const d = Math.hypot(x, z);
    if (d < 32) c.lerp(warm, (1 - d / 32) * 0.38);   // 近城火光映照
    if (h < -0.6) c.lerp(sea, THREE.MathUtils.clamp((-0.6 - h) / 1.4, 0, 1));
    if (h < -1.4) c.lerp(voidc, THREE.MathUtils.clamp((-1.4 - h) / 1.2, 0, 1));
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

// 特洛伊城墙：box 墙段围一圈 + 南面城门（双塔火盆 + 双门扉，stage≥3 门开马入）
function buildWall() {
  const root = new THREE.Group();
  const stoneMat = (col) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.95, flatShading: true });
  const stone = stoneMat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(1.12));
  const stoneLit = stoneMat(new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.85));

  const doors = [];
  for (let i = 0; i < WALL_SEGMENTS; i++) {
    if (i === GAP_INDEX) continue;   // 南面城门缺口（+z 朝海）
    const th = (i / WALL_SEGMENTS) * Math.PI * 2;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(4.7, 6.6, 1.3), stone);
    seg.position.set(Math.cos(th) * WALL_R, 3.3, Math.sin(th) * WALL_R);
    seg.rotation.y = Math.PI / 2 - th;
    root.add(seg);
  }
  // 城门双塔 + 塔顶火盆
  for (const off of [-1, 1]) {
    const th = Math.PI / 2 + off * (Math.PI * 2 / WALL_SEGMENTS);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(3.4, 10, 3.4), stone);
    tower.position.set(Math.cos(th) * WALL_R, 5, Math.sin(th) * WALL_R);
    root.add(tower);
    const brazier = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 8, 6),
      new THREE.MeshStandardMaterial({ color: PALETTE.fireOrange, emissive: PALETTE.fireOrange, emissiveIntensity: 1.6, roughness: 0.5 }),
    );
    brazier.position.set(Math.cos(th) * WALL_R, 10.6, Math.sin(th) * WALL_R);
    root.add(brazier);
  }
  // 门扉×2（枢轴靠塔，stage≥3 向城内旋开）
  for (const off of [-1, 1]) {
    const th = Math.PI / 2 + off * (Math.PI * 2 / WALL_SEGMENTS);
    const hinge = new THREE.Group();
    hinge.position.set(Math.cos(th) * (WALL_R - 1.6), 3.3, Math.sin(th) * (WALL_R - 1.6));
    const door = new THREE.Mesh(new THREE.BoxGeometry(3.9, 5.8, 0.3), stoneLit);
    door.position.x = off * 1.95;    // 向缺口中线延展
    hinge.add(door);
    root.add(hinge);
    doors.push({ hinge, open: off * Math.PI * 0.475 });
  }
  // 城内剪影（夜里只露轮廓）
  const palace = new THREE.Mesh(new THREE.BoxGeometry(16, 9, 12), stoneMat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.8)));
  palace.position.set(0, 4.5, -12);
  root.add(palace);
  const house = new THREE.Mesh(new THREE.BoxGeometry(8, 6, 8), stoneMat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.9)));
  house.position.set(-14, 3, -6);
  root.add(house);

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { root, doors };
}

// 程序化巨马：box 身体+头+腿×4+尾，金色火光从马腹缝隙透出
function buildHorse() {
  const root = new THREE.Group();
  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, flatShading: true, ...opts });
  const wood = new THREE.Color(PALETTE.cliffDark).multiplyScalar(1.08);
  const woodDark = new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.72);

  const body = new THREE.Mesh(new THREE.BoxGeometry(8.8, 3.6, 3.4), mat(wood));
  body.position.y = 5.3; root.add(body);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.2, 2.1), mat(wood));
  neck.position.set(4.5, 6.7, 0); neck.rotation.z = -0.5; root.add(neck);
  const head = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.3, 2.3), mat(wood));
  head.position.set(6.3, 7.6, 0); root.add(head);
  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.2, 1.6), mat(woodDark));
  muzzle.position.set(7.3, 6.9, 0); root.add(muzzle);
  const legGeo = new THREE.BoxGeometry(0.95, 5.4, 0.95);
  const legMat = mat(woodDark);
  const legPos = [[3.5, 1.15], [3.5, -1.15], [-3.5, 1.15], [-3.5, -1.15]];
  for (const [lx, lz] of legPos) {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(lx, 2.7, lz); root.add(leg);
  }
  const tail = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.55, 0.55), mat(woodDark));
  tail.position.set(-5.2, 5.7, 0); tail.rotation.z = 0.5; root.add(tail);

  // 腹缝（金色火光从马腹缝隙透出：两侧竖缝 + 底缝）
  const seamMat = new THREE.MeshStandardMaterial({
    color: PALETTE.duskGold, emissive: PALETTE.duskGold, emissiveIntensity: 1.15, roughness: 0.5,
  });
  const seams = [];
  const seamGeo = new THREE.BoxGeometry(7.6, 0.22, 0.22);
  for (const sz of [-1.55, 1.55]) {
    const seam = new THREE.Mesh(seamGeo, seamMat);
    seam.position.set(0, 3.7, sz); root.add(seam); seams.push(seam);
  }
  const belly = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.22, 3.42), seamMat);
  belly.position.set(0, 3.36, 0); root.add(belly); seams.push(belly);

  // 腹中火光（PointLight + 火星粒子）
  const light = new THREE.PointLight(new THREE.Color(PALETTE.duskGold).multiplyScalar(1.25), 1.6, 18, 2);
  light.position.set(0, 4.1, 0); root.add(light);

  const rand = mulberry32(SEED ^ 0x0c0ffee);
  const seeds = [];
  const positions = new Float32Array(HORSE_EMBER_COUNT * 3);
  for (let i = 0; i < HORSE_EMBER_COUNT; i++) {
    const bx = (rand() - 0.5) * 6.5;
    const bz = (rand() - 0.5) * 2.6;
    seeds.push({ bx, bz, off: rand(), speed: 0.3 + rand() * 0.4, sway: rand() * Math.PI * 2 });
    positions[i * 3] = bx;
    positions[i * 3 + 1] = 0.2;
    positions[i * 3 + 2] = bz;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const embers = new THREE.Points(geo, new THREE.PointsMaterial({
    color: PALETTE.duskGold, size: 0.30, transparent: true, opacity: 0.85,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  }));
  embers.frustumCulled = false;
  root.add(embers);

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { root, seams, light, embers, seeds, positions };
}

// 希腊营火（玩家船队营地：石圈+木柴+火粒子，照 world.js buildFire 模式）
function buildCampfire() {
  const root = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(PALETTE.cliffDark).multiplyScalar(1.05), roughness: 0.95, flatShading: true });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.4), stoneMat);
    stone.position.set(Math.cos(a) * 0.85, 0.15, Math.sin(a) * 0.85);
    stone.rotation.y = -a;
    root.add(stone);
  }
  const logMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(PALETTE.circeStaff).multiplyScalar(1.2), roughness: 0.95, flatShading: true });
  for (let i = 0; i < 4; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.3, 6), logMat);
    log.rotation.set(Math.PI / 2, i * 0.7, i * 0.4);
    log.position.y = 0.22;
    root.add(log);
  }
  const rand = mulberry32(SEED ^ 0x51f3ea1d);
  const seeds = [];
  for (let i = 0; i < CAMPFIRE_COUNT; i++) seeds.push({ off: rand(), speed: 0.35 + rand() * 0.4, sway: rand() * Math.PI * 2 });
  const positions = new Float32Array(CAMPFIRE_COUNT * 3);
  const colors = new Float32Array(CAMPFIRE_COUNT * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({
    vertexColors: true, size: 0.3, transparent: true, opacity: 0.6,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  }));
  points.position.y = 0.35;
  points.renderOrder = 2;
  points.frustumCulled = false;
  root.add(points);
  const light = new THREE.PointLight(PALETTE.fireOrange, 1.3, 14, 2);
  light.position.set(0, 1.1, 0);
  root.add(light);

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { root, points, light, seeds, positions, colors, count: CAMPFIRE_COUNT };
}

// 夜袭烟雾：灰色 Points 漂浮上升（城门火盆为主，营火次之）
function buildSmoke() {
  const rand = mulberry32(SEED ^ 0x70b5e5);
  const pos = new Float32Array(SMOKE_COUNT * 3);
  const seeds = [];
  for (let i = 0; i < SMOKE_COUNT; i++) {
    const atGate = rand() < 0.62;
    const bx = atGate ? (rand() - 0.5) * 9 : 4 + (rand() - 0.5) * 3.5;
    const bz = atGate ? 24.5 + (rand() - 0.5) * 4 : 37 + (rand() - 0.5) * 3.5;
    pos[i * 3] = bx;
    pos[i * 3 + 1] = rand() * 13;
    pos[i * 3 + 2] = bz;
    seeds.push({ bx, bz, by: pos[i * 3 + 1], ph: rand() * Math.PI * 2, sp: 0.35 + rand() * 0.4, amp: 0.7 + rand() * 1.4 });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: new THREE.Color(PALETTE.nightBase).multiplyScalar(2.4),   // 夜灰烟色
    size: 1.8, transparent: true, opacity: 0.2, depthWrite: false, sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, seeds };
}

// 夜空 shader：深红地平线（火光映天）→ 黑天顶
function buildSky() {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uLow: { value: new THREE.Color(PALETTE.fireOrange).multiplyScalar(0.34) },   // 深红地平线
      uHigh: { value: new THREE.Color(PALETTE.nightBase).multiplyScalar(0.62) },    // 黑天顶
    },
    vertexShader: /* glsl */ `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform vec3 uLow; uniform vec3 uHigh;
      void main() {
        vec3 col = mix(uLow, uHigh, smoothstep(0.0, 0.5, normalize(vDir).y));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  return sky;
}

// 夜袭卫兵（简化群战视觉：box 卫兵 ×6；stage≥3 现身城门内，stage≥4 败退入城）
function buildGuards(scene, added) {
  const rand = mulberry32(SEED ^ 0x6c1e33);
  const guards = [];
  const armor = new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.5);
  const helm = new THREE.Color(PALETTE.cliffDark).multiplyScalar(1.2);
  for (let i = 0; i < GUARD_COUNT; i++) {
    const root = new THREE.Group();
    const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...opts });
    const legGeo = new THREE.BoxGeometry(0.2, 0.8, 0.22);
    const legL = new THREE.Mesh(legGeo, mat(PALETTE.heroSkin)); legL.position.set(-0.13, 0.4, 0); root.add(legL);
    const legR = new THREE.Mesh(legGeo, mat(PALETTE.heroSkin)); legR.position.set(0.13, 0.4, 0); root.add(legR);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.9, 0.36), mat(armor));
    torso.position.y = 1.25; root.add(torso);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), mat(PALETTE.heroSkin));
    head.position.y = 1.83; root.add(head);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.34), mat(helm));
    cap.position.y = 1.98; root.add(cap);
    // 长矛
    const spear = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 6), mat(PALETTE.heroHair));
    shaft.position.y = 1.2; spear.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.3, 6), mat(new THREE.Color(PALETTE.duskGold)));
    tip.position.y = 2.55; spear.add(tip);
    spear.position.set(0.42, 0, 0.06); root.add(spear);

    const gx = (i - (GUARD_COUNT - 1) / 2) * 2.1 + (rand() - 0.5) * 0.8;
    const gz = 21.2 + (rand() - 0.5) * 1.6;
    const gy = troyHeight(gx, gz);
    root.position.set(gx, gy, gz);
    root.visible = false;
    root.userData = { base: new THREE.Vector3(gx, gy, gz), beat: rand() * Math.PI * 2, defeated: false };
    root.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
    scene.add(root); added.push(root);
    guards.push(root);
  }
  return guards;
}

// 厄珀俄斯：造马师——皮围裙 + 木槌（照 hades.js createSeer 模式）
export function createEpeius(scene) {
  const NPC_POS = { x: -8, z: 14 };
  const root = new THREE.Group();
  root.position.set(NPC_POS.x, troyHeight(NPC_POS.x, NPC_POS.z), NPC_POS.z);
  root.rotation.y = Math.PI * 0.3;

  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true, ...opts });
  const skin = new THREE.Color(PALETTE.heroSkin).multiplyScalar(0.92);
  // 腿 + 躯干（工匠短衣）
  const legGeo = new THREE.BoxGeometry(0.22, 0.85, 0.24);
  const legL = new THREE.Mesh(legGeo, mat(skin)); legL.position.set(-0.14, 0.42, 0); root.add(legL);
  const legR = new THREE.Mesh(legGeo, mat(skin)); legR.position.set(0.14, 0.42, 0); root.add(legR);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.85, 0.34), mat(new THREE.Color(PALETTE.heroTunic).multiplyScalar(0.8)));
  torso.position.y = 1.28; root.add(torso);
  // 皮围裙（造马师的招牌）
  const apron = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.74, 0.08), mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.8)));
  apron.position.set(0, 1.0, 0.21); root.add(apron);
  // 头 + 毡帽
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), mat(skin));
  head.position.y = 1.86; root.add(head);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.25, 0.22, 8), mat(new THREE.Color(PALETTE.cliffDark)));
  cap.position.y = 2.07; root.add(cap);
  // 手臂 + 木槌（伐木节奏）
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.6, 0.15), mat(skin));
  armL.position.set(-0.4, 1.32, 0); root.add(armL);
  const hammer = new THREE.Group();
  const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.9, 6), mat(PALETTE.circeStaff));
  hammer.add(haft);
  const hammerHead = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.22), mat(new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.65)));
  hammerHead.position.y = 0.55; hammer.add(hammerHead);
  hammer.position.set(0.44, 1.44, 0.12); root.add(hammer);

  // 木料堆（伐木进度视觉：troyStage≥1 收走）
  const logs = new THREE.Group();
  const logGeo = new THREE.CylinderGeometry(0.16, 0.16, 2.2, 7);
  const logMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(PALETTE.circeStaff).multiplyScalar(1.15), roughness: 0.95, flatShading: true });
  const logSpots = [[0, 0], [0.36, -0.14], [-0.32, 0.12], [0.08, 0.44], [-0.26, -0.32], [0.44, 0.34]];
  for (const [lx, lz] of logSpots) {
    const log = new THREE.Mesh(logGeo, logMat);
    log.rotation.set(Math.PI / 2, 0.3, 0.4);
    log.position.set(lx, 0.17 + Math.abs(lx) * 0.12, lz);
    logs.add(log);
  }
  logs.position.set(-3.7, troyHeight(-3.7, 12.5), 12.5);
  logs.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(logs);

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(root);

  const light = new THREE.PointLight(new THREE.Color(PALETTE.fireOrange).multiplyScalar(0.8), 1.0, 8, 2);
  light.position.set(NPC_POS.x + 1.2, 1.7, NPC_POS.z + 1.0);
  scene.add(light);

  let t = 0;
  const tmp = new THREE.Vector3();
  function update(dt, playerState) {
    t += dt;
    root.position.y = troyHeight(NPC_POS.x, NPC_POS.z) + Math.sin(t * 0.9) * 0.015;
    // 伐木节奏：木槌起落
    hammer.rotation.z = -0.55 + Math.sin(t * 3.1) * 0.5;
    hammer.position.y = 1.44 + Math.max(0, Math.sin(t * 3.1)) * 0.12;
    if (playerState) {
      tmp.set(playerState.x - NPC_POS.x, 0, playerState.z - NPC_POS.z);
      const d = tmp.length();
      if (d > 0.001 && d < 6) {
        const want = Math.atan2(tmp.x, tmp.z);
        let dy = want - root.rotation.y;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        root.rotation.y += dy * Math.min(1, 0.7 * dt);
      }
    }
    light.intensity = 0.85 + Math.sin(t * 2.1) * 0.2;
  }

  return { update, root, position: NPC_POS, light, logs };
}

/* ---------- 粒子/动画更新（模块级色临时变量照 world.js 惯例） ---------- */
const _ember = new THREE.Color();
const EMBER_LOW = new THREE.Color(PALETTE.fireOrange).multiplyScalar(1.25);
const EMBER_HIGH = new THREE.Color(PALETTE.duskGold).multiplyScalar(0.45);

function updateCampfire(campfire, elapsed) {
  const { seeds, positions, colors, count } = campfire;
  for (let i = 0; i < count; i++) {
    const s = seeds[i];
    const t = (elapsed * s.speed + s.off) % 1;
    const sway = 0.16 * (1 - t);
    positions[i * 3] = Math.sin(elapsed * 2.2 + s.sway) * sway;
    positions[i * 3 + 1] = t * 1.6;
    positions[i * 3 + 2] = Math.cos(elapsed * 1.9 + s.sway * 1.3) * sway;
    _ember.copy(EMBER_LOW).lerp(EMBER_HIGH, t);
    colors[i * 3] = _ember.r;
    colors[i * 3 + 1] = _ember.g;
    colors[i * 3 + 2] = _ember.b;
  }
  campfire.points.geometry.attributes.position.needsUpdate = true;
  campfire.points.geometry.attributes.color.needsUpdate = true;
  campfire.light.intensity = 1.2 + (Math.sin(elapsed * 11) + Math.sin(elapsed * 23 + 1.7)) * 0.22;
}

function updateHorseEmbers(horse, elapsed) {
  const { seeds, positions, count } = horse;
  for (let i = 0; i < count; i++) {
    const s = seeds[i];
    const t = (elapsed * s.speed + s.off) % 1;
    const sway = 0.22 * (1 - t);
    positions[i * 3] = s.bx + Math.sin(elapsed * 2.1 + s.sway) * sway;
    positions[i * 3 + 1] = 0.2 + t * 1.2;
    positions[i * 3 + 2] = s.bz + Math.cos(elapsed * 1.8 + s.sway * 1.3) * sway;
  }
  horse.embers.geometry.attributes.position.needsUpdate = true;
}

function updateSmoke(smoke, elapsed) {
  const arr = smoke.points.geometry.attributes.position.array;
  for (let i = 0; i < SMOKE_COUNT; i++) {
    const s = smoke.seeds[i];
    arr[i * 3] = s.bx + Math.sin(elapsed * 0.3 + s.ph) * s.amp;
    arr[i * 3 + 1] = (s.by + elapsed * s.sp) % 14;
    arr[i * 3 + 2] = s.bz + Math.cos(elapsed * 0.26 + s.ph) * s.amp * 0.8;
  }
  smoke.points.geometry.attributes.position.needsUpdate = true;
}

function updateGuards(guards, elapsed, dt) {
  for (const g of guards) {
    const u = g.userData;
    if (u.defeated) u.base.z = Math.max(15.5, u.base.z - dt * 2.2);   // 败退入城
    g.position.set(
      u.base.x + Math.sin(elapsed * 0.7 + u.beat) * 0.5,
      troyHeight(g.position.x, u.base.z) + Math.abs(Math.sin(elapsed * 3 + u.beat)) * 0.04,
      u.base.z + Math.cos(elapsed * 0.6 + u.beat) * 0.4,
    );
    g.rotation.y = Math.sin(elapsed * 0.5 + u.beat) * 0.6;
  }
}

// 特洛伊 kit：组装入口（scene-manager 调用）
export function buildTroyKit(scene) {
  scene.background = new THREE.Color(PALETTE.nightBase);
  scene.fog = new THREE.FogExp2(new THREE.Color(PALETTE.nightBase).multiplyScalar(1.6), 0.014);

  const added = [];
  const hemi = new THREE.HemisphereLight(PALETTE.nightBase, PALETTE.cliffDark, 0.42);
  scene.add(hemi); added.push(hemi);
  // 火光方向光（橙红，城内大火方向，低角度掠射平原）
  const fireLight = new THREE.DirectionalLight(new THREE.Color(PALETTE.fireOrange).multiplyScalar(1.15), 0.9);
  fireLight.position.set(26, 15, 14);
  scene.add(fireLight); added.push(fireLight);

  const terrain = buildTerrain();
  scene.add(terrain); added.push(terrain);
  const sky = buildSky();
  scene.add(sky); added.push(sky);
  const wall = buildWall();
  scene.add(wall.root); added.push(wall.root);

  const horse = buildHorse();
  horse.root.position.set(0, troyHeight(0, 9), 9);
  scene.add(horse.root); added.push(horse.root);

  const campfire = buildCampfire();
  campfire.root.position.set(4, troyHeight(4, 37), 37);
  scene.add(campfire.root); added.push(campfire.root);

  const smoke = buildSmoke();
  scene.add(smoke.points); added.push(smoke.points);

  const guards = buildGuards(scene, added);
  const epeius = createEpeius(scene);
  added.push(epeius.root, epeius.light, epeius.logs);

  let stage = 0;
  return {
    group: scene,
    update(dt, elapsed, player) {
      // 火光闪烁（双正弦叠加）
      fireLight.intensity = 0.82 + (Math.sin(elapsed * 9) + Math.sin(elapsed * 17 + 1.3)) * 0.14;
      // 城门：stage≥3 门开（马入）
      for (const d of wall.doors) {
        const target = stage >= 3 ? d.open : 0;
        d.hinge.rotation.y += (target - d.hinge.rotation.y) * Math.min(1, dt * 1.6);
      }
      // 马：腹缝金光脉动（藏人后更亮）+ 腹中火星 + stage≥3 被拖向城门
      const glow = 1.0 + Math.sin(elapsed * 2.4) * 0.3 + (stage >= 2 ? 0.55 : 0);
      for (const s of horse.seams) s.material.emissiveIntensity = 1.15 * glow;
      horse.light.intensity = 1.6 * glow + Math.sin(elapsed * 11) * 0.22;
      updateHorseEmbers(horse, elapsed);
      horse.root.rotation.z = Math.sin(elapsed * 0.7) * 0.012;
      if (stage >= 3 && horse.root.position.z < GATE_Z) {
        horse.root.position.z = Math.min(GATE_Z, horse.root.position.z + dt * 1.15);
      }
      // 营火 / 烟雾 / 卫兵 / 造马师
      updateCampfire(campfire, elapsed);
      updateSmoke(smoke, elapsed);
      updateGuards(guards, elapsed, dt);
      epeius.update(dt, player);
    },
    dispose() {
      for (const o of added) scene.remove(o);
      scene.background = null;
      scene.fog = null;
    },
    height: troyHeight,
    radius: PLAIN_R,
    spawn: { x: 0, z: 43 },
    points: [
      { id: 'epeius', r: 3.4, label: 'E · 与造马师厄珀俄斯交谈', type: 'talk', node: 'epeius_talk', pos: { x: -8, z: 14 } },
      { id: 'horse', r: 4.6, label: 'E · 检查巨马', type: 'talk', node: 'horse_enter', pos: { x: 0, z: 9 } },
      { id: 'gate', r: 3.4, label: 'E · 穿过城门启航', type: 'travel', to: 'aeaea', pos: { x: 0, z: 27 } },
    ],
    /* 章节状态机（troyStage 0-5）由游戏逻辑调用，驱动视觉：
       1=伐木完成（木料收走） 2=巨马立起（腹光增强） 3=马入夜袭（门开/卫兵现身/马拖入）
       4=夜袭胜（卫兵败退）   5=屠城抉择完成（启航点开放） */
    setStage(n) {
      stage = Math.max(0, Math.min(5, n | 0));
      epeius.logs.visible = stage < 1;
      for (const g of guards) {
        g.visible = stage >= 3;
        g.userData.defeated = stage >= 4;
      }
    },
  };
}
