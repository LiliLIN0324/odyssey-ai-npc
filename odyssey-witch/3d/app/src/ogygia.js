// 第五章 · 奥吉吉亚场景 kit（3D 线扩内容，程序化零资产依赖）。
// 卡吕普索的海岛：完美的一天——日历冻结。棕榈、果园、泉洞与永不落幕的金色午后。
// 色板唯一来源 palette.js：草 grass 系 / 沙滩 cliffLight / 暖金 duskGold / 海 ocean 系。
// 高度函数与 world.js 同签名（character.js 贴地/封顶经 setActiveTerrain 切换）。
import * as THREE from 'three';
import { PALETTE } from './palette.js';
import { fbm, mulberry32 } from './noise.js';

const SEED = 20261112;
const ISLAND_R = 50;          // 岛半径（封顶用）
const SIZE = 150, SEG = 96;   // 地形网格
const PALM_COUNT = 24;        // 棕榈数
const FRUIT_COUNT = 42;       // 果园果实数
const PETAL_COUNT = 130;      // 花瓣粒子数

// 高度：翠绿岛缓丘（fbm 起伏），边缘沉入海面
export function ogygiaHeight(x, z) {
  const n = Math.hypot(x, z) / ISLAND_R;
  const base = 0.4 + fbm(x * 0.05, z * 0.05, SEED, 4) * 1.05;
  let h = base;
  if (n > 0.88) h = THREE.MathUtils.lerp(h, -1.8, THREE.MathUtils.smoothstep((n - 0.88) / 0.12, 0, 1));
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
  const sand = new THREE.Color(PALETTE.cliffLight);
  const sea = new THREE.Color(PALETTE.oceanDeep);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = ogygiaHeight(x, z);
    pos.setY(i, h);
    const t = THREE.MathUtils.clamp((h - 0.3) / 1.1, 0, 1);
    c.copy(grassDeep).lerp(grassMain, t);
    if (h < 0.3) c.lerp(sand, THREE.MathUtils.clamp((0.3 - h) / 0.5, 0, 1));   // 低处沙滩
    if (h < -0.8) c.lerp(sea, THREE.MathUtils.clamp((-0.8 - h) / 1.0, 0, 1));  // 沉入海面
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

function buildSea() {
  // 环岛海面（低roughness 吃金色午后光）
  const geo = new THREE.PlaneGeometry(600, 600, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    color: new THREE.Color(PALETTE.oceanMid).multiplyScalar(0.9),
    roughness: 0.32, metalness: 0.15, transparent: true, opacity: 0.96,
  }));
  mesh.position.y = 0.12;
  return mesh;
}

function buildSky() {
  // 金色午后天穹：地平线暖金 → 天顶淡金
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uLow: { value: new THREE.Color(PALETTE.duskGold).multiplyScalar(1.25) },
      uHigh: { value: new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.85) },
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

function buildPalms() {
  // 棕榈：cylinder 干 + cone 叶 ×5（程序化，共享几何/材质）
  const rand = mulberry32(SEED ^ 0x50416d);
  const trunkGeo = new THREE.CylinderGeometry(0.09, 0.16, 3.4, 6);
  const leafGeo = new THREE.ConeGeometry(0.5, 1.7, 4);
  const trunkMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(PALETTE.cliffDark).multiplyScalar(1.05), roughness: 0.95, flatShading: true });
  const leafMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(PALETTE.grassDeep).multiplyScalar(1.2), roughness: 0.9, flatShading: true });
  const roots = [];
  for (let i = 0; i < PALM_COUNT; i++) {
    const a = rand() * Math.PI * 2;
    const r = 9 + rand() * (ISLAND_R - 20);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const root = new THREE.Group();
    root.position.set(x, ogygiaHeight(x, z), z);
    root.rotation.set((rand() - 0.5) * 0.12, rand() * Math.PI * 2, (rand() - 0.5) * 0.12);
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 1.7; root.add(trunk);
    for (let k = 0; k < 5; k++) {              // 叶 ×5：自顶向外散开
      const pivot = new THREE.Group();
      pivot.rotation.y = (k / 5) * Math.PI * 2 + rand() * 0.4;
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.position.set(0.08, 3.32, 0);
      leaf.rotation.z = -1.2;                  // 沿 pivot +X 向外倾倒
      pivot.add(leaf);
      root.add(pivot);
    }
    root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    roots.push(root);
  }
  return roots;
}

function buildOrchard() {
  // 果园：金色果实球体散布（岛西北坡，避开泉洞/篝火/泊筏）
  const rand = mulberry32(SEED ^ 0x6f7261);
  const geo = new THREE.SphereGeometry(0.17, 6, 5);
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(PALETTE.duskGold).multiplyScalar(1.05),
    roughness: 0.55, flatShading: true,
    emissive: new THREE.Color(PALETTE.duskGold).multiplyScalar(0.1),
  });
  const meshes = [];
  for (let i = 0; i < FRUIT_COUNT; i++) {
    const a = rand() * Math.PI * 2;
    const r = 9 + rand() * 16;
    const x = Math.cos(a) * r - 8;
    const z = Math.sin(a) * r - 6;
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, ogygiaHeight(x, z) + 0.17, z);
    m.castShadow = true;
    meshes.push(m);
  }
  return meshes;
}

function buildGrotto() {
  // 卡吕普索居所：石砌泉洞（后壁+两壁+半圆拱）+ 蓝色发光泉水 shader
  const POS = { x: -14, z: -10 };   // 洞口朝 +z
  const root = new THREE.Group();
  root.position.set(POS.x, ogygiaHeight(POS.x, POS.z), POS.z);
  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true, ...opts });
  const stone = mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(1.1));
  // 洞内石地
  const floor = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.3, 2.6), mat(new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.8)));
  floor.position.set(0, -0.15, -0.8); root.add(floor);
  // 后壁 + 两壁
  const back = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.4, 0.7), stone);
  back.position.set(0, 1.7, -2.0); root.add(back);
  const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.8, 3.4, 3.0), stone);
  wallL.position.set(-2.3, 1.7, -0.4); root.add(wallL);
  const wallR = new THREE.Mesh(new THREE.BoxGeometry(0.8, 3.4, 3.0), stone);
  wallR.position.set(2.3, 1.7, -0.4); root.add(wallR);
  // 半圆拱（半圆柱壳，拱起于两壁之间）
  const arch = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.35, 3.0, 12, 1, true, 0, Math.PI), stone);
  arch.rotation.x = -Math.PI / 2;
  arch.position.set(0, 0.35, -0.4); root.add(arch);
  // 蓝色泉水：发光 shader（涟漪 + 泉光呼吸）
  const springGeo = new THREE.PlaneGeometry(3.2, 1.8, 20, 12);
  springGeo.rotateX(-Math.PI / 2);
  const uniforms = {
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color(PALETTE.oceanDeep).multiplyScalar(1.7) },
    uGlow: { value: new THREE.Color(PALETTE.oceanMid).multiplyScalar(1.3) },
  };
  const springMat = new THREE.ShaderMaterial({
    uniforms, transparent: true,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorld;
      void main() {
        vec3 p = position;
        p.y += sin(p.x * 0.8 + uTime * 0.7) * 0.015 + cos(p.z * 0.9 + uTime * 0.5) * 0.012;
        vWorld = (modelMatrix * vec4(p, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uGlow;
      varying vec3 vWorld;
      void main() {
        float r = sin(vWorld.x * 1.4 + uTime * 1.1) * cos(vWorld.z * 1.2 - uTime * 0.9);
        vec3 col = uDeep + uGlow * (0.25 + 0.2 * r);
        col += uGlow * 0.18 * (0.5 + 0.5 * sin(vWorld.x * 3.0 + uTime * 2.0));
        gl_FragColor = vec4(col, 0.95);
        #include <colorspace_fragment>
      }`,
  });
  const spring = new THREE.Mesh(springGeo, springMat);
  spring.position.set(0, 0.02, -1.2); root.add(spring);
  // 泉光
  const light = new THREE.PointLight(new THREE.Color(PALETTE.oceanMid).multiplyScalar(1.2), 1.4, 9, 2);
  light.position.set(0, 1.4, -1.0); root.add(light);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { root, uniforms, light };
}

function buildSundial() {
  // 日晷石柱：日历冻结的视觉——晷针静止，影子永远停在同一个时辰
  const POS = { x: 12, z: 7 };
  const root = new THREE.Group();
  root.position.set(POS.x, ogygiaHeight(POS.x, POS.z), POS.z);
  root.rotation.y = -Math.PI * 0.18;
  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true, ...opts });
  const stone = mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(1.05));
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 0.4, 10), stone);
  base.position.y = 0.2; root.add(base);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 1.7, 10), stone);
  column.position.y = 1.25; root.add(column);
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.2, 12), mat(new THREE.Color(PALETTE.cliffLight).multiplyScalar(1.05)));
  dial.position.y = 2.25; root.add(dial);
  const gnomon = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.15, 0.07), mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(1.35)));
  gnomon.position.set(0.3, 2.85, 0); gnomon.rotation.z = -0.45; root.add(gnomon);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return root;
}

function buildOutlook() {
  // 望海礁石（哭海望海交互点的视觉锚）
  const POS = { x: 26, z: 6 };
  const root = new THREE.Group();
  root.position.set(POS.x, ogygiaHeight(POS.x, POS.z), POS.z);
  root.rotation.y = Math.PI * 0.3;
  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true, ...opts });
  const rock = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, 0.7, 7), mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(1.0)));
  rock.position.y = 0.35; root.add(rock);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return root;
}

function buildBonfire() {
  // 篝火（完美的一天：同样的果子、同样的火）
  const POS = { x: -8, z: -6 };
  const root = new THREE.Group();
  root.position.set(POS.x, ogygiaHeight(POS.x, POS.z), POS.z);
  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true, ...opts });
  const logMat = mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.8));
  for (let i = 0; i < 3; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.3, 6), logMat);
    log.rotation.set(Math.PI / 2, 0, i * Math.PI / 3);
    log.position.y = 0.1; root.add(log);
  }
  const stoneMat = mat(new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.8));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.2, 5), stoneMat);
    stone.position.set(Math.cos(a) * 0.55, 0.08, Math.sin(a) * 0.55); root.add(stone);
  }
  const light = new THREE.PointLight(new THREE.Color(PALETTE.fireOrange).multiplyScalar(0.9), 1.6, 10, 2);
  light.position.set(0, 0.6, 0); root.add(light);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { root, light };
}

function buildPetals() {
  // 花瓣粒子：粉色飘落循环（palette 无粉系，就地推导 fireOrange×cliffLight 中间调）
  const rand = mulberry32(SEED ^ 0x70616c);
  const pos = new Float32Array(PETAL_COUNT * 3);
  const seeds = [];
  const petal = new THREE.Color(PALETTE.fireOrange).lerp(new THREE.Color(PALETTE.cliffLight), 0.5);
  for (let i = 0; i < PETAL_COUNT; i++) {
    const a = rand() * Math.PI * 2;
    const r = rand() * ISLAND_R * 0.92;
    const bx = Math.cos(a) * r, bz = Math.sin(a) * r;
    pos[i * 3] = bx;
    pos[i * 3 + 1] = rand() * 14;
    pos[i * 3 + 2] = bz;
    seeds.push({ bx, bz, y0: pos[i * 3 + 1], ph: rand() * Math.PI * 2, sp: 0.22 + rand() * 0.3, sway: 0.25 + rand() * 0.6 });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: petal, size: 0.15, transparent: true, opacity: 0.8,
    sizeAttenuation: true, depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, seeds };
}

function updatePetals(petals, elapsed) {
  const arr = petals.points.geometry.attributes.position.array;
  for (let i = 0; i < PETAL_COUNT; i++) {
    const s = petals.seeds[i];
    arr[i * 3] = s.bx + Math.sin(elapsed * 0.5 + s.ph) * s.sway;
    arr[i * 3 + 1] = ((s.y0 - elapsed * s.sp) % 14 + 14) % 14;   // 飘落循环
    arr[i * 3 + 2] = s.bz + Math.cos(elapsed * 0.4 + s.ph) * s.sway;
  }
  petals.points.geometry.attributes.position.needsUpdate = true;
}

// 卡吕普索：程序化神女——白色长裙 + 长发 + 泉边坐姿（照 hades.js createSeer 模式，坐姿变体）
export function createCalypso(scene) {
  const NPC_POS = { x: -11.5, z: -8.5 };   // 泉洞口侧，坐望泉水
  const root = new THREE.Group();
  root.position.set(NPC_POS.x, ogygiaHeight(NPC_POS.x, NPC_POS.z), NPC_POS.z);
  root.rotation.y = Math.atan2(-14 - NPC_POS.x, -10 - NPC_POS.z);

  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...opts });
  // 石座
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 0.28, 10), mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(1.05)));
  seat.position.y = -0.06; root.add(seat);
  // 坐姿裙摆（白色长裙 cliffLight 偏白，铺地）
  const lap = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.85, 0.42, 10), mat(new THREE.Color(PALETTE.cliffLight).multiplyScalar(1.25)));
  lap.position.y = 0.21; root.add(lap);
  // 上身
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.62, 8), mat(new THREE.Color(PALETTE.cliffLight).multiplyScalar(1.2)));
  torso.position.y = 0.72; root.add(torso);
  // 颈 + 头
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.1, 6), mat(new THREE.Color(PALETTE.heroSkin)));
  neck.position.y = 1.08; root.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), mat(new THREE.Color(PALETTE.heroSkin)));
  head.position.y = 1.22; root.add(head);
  // 长发（circeHair，垂过背）
  const hair = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.9, 8), mat(new THREE.Color(PALETTE.circeHair)));
  hair.position.set(0, 0.95, -0.06); root.add(hair);
  // 双臂搭在膝上
  const armMat = mat(new THREE.Color(PALETTE.cliffLight).multiplyScalar(1.15));
  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.5, 6), armMat);
  armL.position.set(-0.26, 0.62, 0.12); armL.rotation.x = 1.1; root.add(armL);
  const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.5, 6), armMat);
  armR.position.set(0.26, 0.62, 0.12); armR.rotation.x = 1.1; root.add(armR);

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(root);

  let t = 0;
  const tmp = new THREE.Vector3();
  function update(dt, playerState) {
    t += dt;
    // 坐姿微呼吸
    root.position.y = ogygiaHeight(NPC_POS.x, NPC_POS.z) + Math.sin(t * 0.9) * 0.01;
    torso.scale.y = 1 + Math.sin(t * 0.9) * 0.02;
    // 6m 内缓慢转向玩家（照 hades.js createSeer 模式）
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
  }

  return { update, root, position: NPC_POS };
}

function buildRaft() {
  // 造筏：六根圆木捆成的筏（泊在滩上——出湾交互点）
  const POS = { x: 9, z: 33 };
  const root = new THREE.Group();
  root.position.set(POS.x, ogygiaHeight(POS.x, POS.z) + 0.1, POS.z);
  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true, ...opts });
  const logMat = mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.9));
  const logGeo = new THREE.CylinderGeometry(0.15, 0.15, 4.4, 6);
  for (let i = 0; i < 6; i++) {
    const log = new THREE.Mesh(logGeo, logMat);
    log.rotation.z = Math.PI / 2;
    log.position.set(0, 0.15 + i * 0.3, 0);
    root.add(log);
  }
  // 捆绳两道
  const ropeMat = mat(new THREE.Color(PALETTE.heroHair).multiplyScalar(0.8));
  for (const rz of [-1.5, 1.5]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.07, 0.12), ropeMat);
    strap.position.set(0, 0.95, rz); root.add(strap);
  }
  // 尾舵桨（筏尾朝岛）
  const oar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.2, 6), logMat);
  oar.position.set(0, 1.1, -2.4); oar.rotation.x = 0.5; root.add(oar);
  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return root;
}

// 奥吉吉亚 kit：组装入口（scene-manager 调用）
export function buildOgygiaKit(scene) {
  scene.background = new THREE.Color(PALETTE.cliffLight).lerp(new THREE.Color(PALETTE.duskGold), 0.35);
  scene.fog = new THREE.FogExp2(scene.background, 0.008);

  const added = [];
  // 金色午后光：暖金方向光 + 天金/地绿半球光
  const hemi = new THREE.HemisphereLight(PALETTE.duskGold, PALETTE.grassDeep, 0.75);
  scene.add(hemi); added.push(hemi);
  const sun = new THREE.DirectionalLight(new THREE.Color(PALETTE.duskGold).multiplyScalar(1.15), 1.0);
  sun.position.set(-30, 40, 20);
  scene.add(sun); added.push(sun);

  const terrain = buildTerrain();
  scene.add(terrain); added.push(terrain);
  const sea = buildSea();
  scene.add(sea); added.push(sea);
  const sky = buildSky();
  scene.add(sky); added.push(sky);

  const palms = buildPalms();
  palms.forEach((p) => { scene.add(p); added.push(p); });
  const orchard = buildOrchard();
  orchard.forEach((m) => { scene.add(m); added.push(m); });

  const grotto = buildGrotto();
  scene.add(grotto.root); added.push(grotto.root, grotto.light);
  const sundial = buildSundial();
  scene.add(sundial); added.push(sundial);
  const outlook = buildOutlook();
  scene.add(outlook); added.push(outlook);
  const bonfire = buildBonfire();
  scene.add(bonfire.root); added.push(bonfire.root, bonfire.light);

  const petals = buildPetals();
  scene.add(petals.points); added.push(petals.points);

  const calypso = createCalypso(scene);
  added.push(calypso.root);

  const raft = buildRaft();
  scene.add(raft); added.push(raft);

  return {
    group: scene,
    update(_dt, elapsed, player) {
      grotto.uniforms.uTime.value = elapsed;   // 泉水涟漪
      updatePetals(petals, elapsed);           // 花瓣飘落
      calypso.update(_dt, player);
      bonfire.light.intensity = 1.4 + Math.sin(elapsed * 2.6) * 0.35 + Math.sin(elapsed * 6.1) * 0.12;
    },
    dispose() {
      for (const o of added) scene.remove(o);
      scene.background = null;
      scene.fog = null;
    },
    height: ogygiaHeight,
    radius: ISLAND_R,
    spawn: { x: 2, z: 42 },
    points: [
      { id: 'spring', r: 3.2, label: 'E · 在泉边与卡吕普索交谈', type: 'talk', node: 'calypso_talk', pos: { x: -11.5, z: -8.5 } },
      { id: 'gaze', r: 3.0, label: 'E · 望海', type: 'talk', node: 'calypso_gaze', pos: { x: 26, z: 6 } },
      { id: 'raft', r: 3.2, label: 'E · 造筏出湾', type: 'travel', to: 'sheria', node: 'calypso_raft', pos: { x: 9, z: 33 } },
    ],
  };
}
