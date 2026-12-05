// 第六章 · 斯克里岛场景 kit（3D 线扩内容，程序化零资产依赖）。
// 费埃克斯人的归乡驿站：翠绿港湾岛 + 宴厅（长桌/十二斧）+ 盲歌手 + 送行船。
// 色板唯一来源 palette.js：草 grass 系 / 崖 cliff 系 / 暖金 duskGold / 火 fireOrange / 海 ocean 系。
// 高度函数与 world.js 同签名（character.js 贴地/封顶经 setActiveTerrain 切换）。
import * as THREE from 'three';
import { PALETTE } from './palette.js';
import { fbm, mulberry32 } from './noise.js';

const SEED = 20261113;
const ISLAND_R = 50;          // 岛半径（封顶用）
const SIZE = 150, SEG = 96;   // 地形网格
const GULL_COUNT = 16;        // 海鸥粒子数
const AXE_COUNT = 12;         // 墙上十二斧

// 高度：翠绿港湾岛缓丘（fbm）+ 南侧向岛内凹的港湾（水面 shader 填入）
export function sheriaHeight(x, z) {
  const n = Math.hypot(x, z) / ISLAND_R;
  const base = 0.35 + fbm(x * 0.05, z * 0.05, SEED, 4) * 1.0;
  let h = base;
  // 港湾：z 向岛内凹吃水，|x| 收窄成喇叭口
  const bay = THREE.MathUtils.smoothstep(Math.max(0, z - 4) / 12, 0, 1) *
    (1 - THREE.MathUtils.smoothstep(Math.abs(x) / 14, 0, 1));
  h -= bay * 2.8;
  if (n > 0.9) h = THREE.MathUtils.lerp(h, -2.2, THREE.MathUtils.smoothstep((n - 0.9) / 0.1, 0, 1));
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
    const h = sheriaHeight(x, z);
    pos.setY(i, h);
    const t = THREE.MathUtils.clamp((h - 0.3) / 1.1, 0, 1);
    c.copy(grassDeep).lerp(grassMain, t);
    if (h < 0.3) c.lerp(sand, THREE.MathUtils.clamp((0.3 - h) / 0.5, 0, 1));   // 低处沙滩
    if (h < -0.8) c.lerp(sea, THREE.MathUtils.clamp((-0.8 - h) / 1.0, 0, 1));  // 港湾池底/沉入深海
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
  // 暖金夕照天穹：地平线暖金 → 天顶深青
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uLow: { value: new THREE.Color(PALETTE.duskGold).multiplyScalar(1.2) },
      uHigh: { value: new THREE.Color(PALETTE.oceanMid).multiplyScalar(0.55) },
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

function buildHarbor() {
  // 港湾水面：暖金夕照下的 shader 涟漪（覆盖港湾池 + 沉入的岛缘）
  const geo = new THREE.PlaneGeometry(140, 140, 32, 32);
  geo.rotateX(-Math.PI / 2);
  const uniforms = {
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color(PALETTE.oceanMid).multiplyScalar(0.85) },
    uShore: { value: new THREE.Color(PALETTE.oceanShore).multiplyScalar(0.9) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorld;
      void main() {
        vec3 p = position;
        p.y += sin(p.x * 0.25 + uTime * 0.9) * 0.05 + cos(p.z * 0.3 + uTime * 0.7) * 0.04;
        vWorld = (modelMatrix * vec4(p, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShore;
      varying vec3 vWorld;
      void main() {
        float ripple = sin(vWorld.x * 0.6 + uTime * 1.1) * sin(vWorld.z * 0.5 - uTime * 0.8);
        vec3 col = mix(uDeep, uShore, clamp(ripple * 0.5 + 0.5, 0.0, 1.0) * 0.35);
        col += vec3(0.02, 0.03, 0.04) * ripple;
        gl_FragColor = vec4(col, 0.94);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 0.14, 24);
  return { mesh, uniforms };
}

function buildDock() {
  // 码头：木桩 + 栈桥（自滩涂伸入港湾）
  const root = new THREE.Group();
  root.position.set(0, 0, 8);
  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...opts });
  const wood = mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.85));
  const pierLen = 16;
  // 栈桥面板
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, pierLen), wood);
  deck.position.set(0, 0.75, pierLen / 2); root.add(deck);
  // 木桩（每 2.6m 一对，自地形顶撑到桥底）
  for (let z = 0; z <= pierLen; z += 2.6) {
    for (const sx of [-1.35, 1.35]) {
      const h = Math.max(0.6, 0.64 - sheriaHeight(sx, 8 + z));
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, h, 6), wood);
      pile.position.set(sx, h / 2, z); root.add(pile);
    }
  }
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return root;
}

function buildHall() {
  // 宴厅：石砌大厅（box 墙 + 屋脊 + 门口暖橙火光）+ 厅内长桌 + 十二斧
  const POS = { x: 0, z: -16 };
  const root = new THREE.Group();
  root.position.set(POS.x, sheriaHeight(POS.x, POS.z), POS.z);
  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true, ...opts });
  const stone = mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(1.15));
  const HALF_W = 7, wallH = 3.6, wallT = 0.5;
  // 北墙（挂十二斧）
  const north = new THREE.Mesh(new THREE.BoxGeometry(HALF_W * 2, wallH, wallT), stone);
  north.position.set(0, wallH / 2, -HALF_W); root.add(north);
  // 东墙 / 西墙
  const east = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, HALF_W * 2), stone);
  east.position.set(HALF_W, wallH / 2, 0); root.add(east);
  const west = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, HALF_W * 2), stone);
  west.position.set(-HALF_W, wallH / 2, 0); root.add(west);
  // 南墙（分两段留门，朝港湾）
  const southL = new THREE.Mesh(new THREE.BoxGeometry(HALF_W - 1.7, wallH, wallT), stone);
  southL.position.set(-(HALF_W + 1.7) / 2, wallH / 2, HALF_W); root.add(southL);
  const southR = new THREE.Mesh(new THREE.BoxGeometry(HALF_W - 1.7, wallH, wallT), stone);
  southR.position.set((HALF_W + 1.7) / 2, wallH / 2, HALF_W); root.add(southR);
  // 屋脊 + 两面坡屋顶
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(HALF_W * 2, 0.4, 0.4), mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.85)));
  ridge.position.set(0, wallH + 0.2, 0); root.add(ridge);
  const roofMat = mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.7));
  const roofN = new THREE.Mesh(new THREE.BoxGeometry(HALF_W * 2 + 0.4, 0.3, HALF_W * 1.05), roofMat);
  roofN.position.set(0, wallH + 1.4, -HALF_W * 0.42); roofN.rotation.x = -0.34; root.add(roofN);
  const roofS = new THREE.Mesh(new THREE.BoxGeometry(HALF_W * 2 + 0.4, 0.3, HALF_W * 1.05), roofMat);
  roofS.position.set(0, wallH + 1.4, HALF_W * 0.42); roofS.rotation.x = 0.34; root.add(roofS);

  // 门口暖橙火光（自发光窗面 + 点光）
  const winMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(PALETTE.fireOrange).multiplyScalar(1.6),
    emissive: new THREE.Color(PALETTE.fireOrange).multiplyScalar(0.9),
    roughness: 0.6, flatShading: true,
  });
  const win = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 0.1), winMat);
  win.position.set(0, 1.9, HALF_W - 0.05); root.add(win);

  // 长桌：box 桌面 + 圆柱腿 ×4
  const wood = mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.95));
  const table = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.14, 1.5), wood);
  top.position.y = 1.05; table.add(top);
  const legGeo = new THREE.CylinderGeometry(0.09, 0.11, 1.0, 6);
  for (const [lx, lz] of [[2.0, 0.6], [2.0, -0.6], [-2.0, 0.6], [-2.0, -0.6]]) {
    const leg = new THREE.Mesh(legGeo, wood);
    leg.position.set(lx, 0.5, lz); table.add(leg);
  }
  table.position.set(0, 0, -1.2); root.add(table);

  // 十二斧：北墙挂 12 把（小 box 柄 + cone 刃）
  const handleMat = mat(new THREE.Color(PALETTE.heroHair).multiplyScalar(0.7));
  const bladeMat = mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(1.3));
  for (let i = 0; i < AXE_COUNT; i++) {
    const axe = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.7, 0.06), handleMat);
    handle.position.y = 0.35; axe.add(handle);
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.28, 6), bladeMat);
    blade.position.set(0.12, 0.55, 0); blade.rotation.z = -0.4; axe.add(blade);
    const x = -HALF_W + 1.0 + i * ((HALF_W * 2 - 2.0) / 11);
    axe.position.set(x, 2.3, -HALF_W + 0.15);
    root.add(axe);
  }

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const light = new THREE.PointLight(new THREE.Color(PALETTE.fireOrange), 2.0, 14, 2);
  light.position.set(0, 1.7, HALF_W + 0.6);
  return { root, light };
}

function buildShip() {
  // 送行船：船体 + 船头收窄 + 桅 + 方帆（泊在栈桥尽头的港湾里）
  const root = new THREE.Group();
  root.position.set(0, 0.9, 27);
  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...opts });
  const hullMat = mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(1.0));
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.0, 6.2), hullMat);
  hull.position.y = -0.1; root.add(hull);
  // 船头收窄（两个斜楔）
  const bowL = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 1.2), hullMat);
  bowL.position.set(-0.55, -0.15, 3.4); bowL.rotation.y = 0.5; root.add(bowL);
  const bowR = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 1.2), hullMat);
  bowR.position.set(0.55, -0.15, 3.4); bowR.rotation.y = -0.5; root.add(bowR);
  // 甲板 + 桅 + 方帆（heroTunic 亚麻帆）
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 6.0), mat(new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.9)));
  deck.position.y = 0.46; root.add(deck);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 4.2, 6), hullMat);
  mast.position.set(0, 2.6, -0.4); root.add(mast);
  const sail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.6, 3.0), mat(new THREE.Color(PALETTE.heroTunic)));
  sail.position.set(0, 2.9, 0.9); root.add(sail);
  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return root;
}

function buildGulls() {
  // 海鸥粒子：白色（cliffLight 提亮）掠过港湾
  const rand = mulberry32(SEED ^ 0x676c6c);
  const pos = new Float32Array(GULL_COUNT * 3);
  const seeds = [];
  for (let i = 0; i < GULL_COUNT; i++) {
    const off = rand() * 44;
    const s = {
      off, sp: 2.2 + rand() * 1.6, dir: rand() < 0.5 ? 1 : -1,
      y: 8 + rand() * 10, zb: 14 + rand() * 22, ph: rand() * Math.PI * 2,
    };
    pos[i * 3] = off - 22;
    pos[i * 3 + 1] = s.y;
    pos[i * 3 + 2] = s.zb;
    seeds.push(s);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: new THREE.Color(PALETTE.cliffLight).multiplyScalar(1.45),
    size: 0.3, transparent: true, opacity: 0.9, sizeAttenuation: true, depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, seeds };
}

function updateGulls(gulls, elapsed) {
  const arr = gulls.points.geometry.attributes.position.array;
  for (let i = 0; i < GULL_COUNT; i++) {
    const s = gulls.seeds[i];
    arr[i * 3] = ((s.off + elapsed * s.sp * s.dir + 44) % 44) - 22;   // 掠过港湾
    arr[i * 3 + 1] = s.y + Math.sin(elapsed * 1.3 + s.ph) * 0.9;
    arr[i * 3 + 2] = s.zb + Math.sin(elapsed * 0.45 + s.ph) * 12;
  }
  gulls.points.geometry.attributes.position.needsUpdate = true;
}

// 瑙西亚娅：程序化公主——白色短袍 + 金发（duskGold 压暗推导）+ 站立微呼吸
export function createNausicaa(scene) {
  const NPC_POS = { x: 7, z: -7.5 };   // 宴厅门前，面向港湾
  const root = new THREE.Group();
  root.position.set(NPC_POS.x, sheriaHeight(NPC_POS.x, NPC_POS.z), NPC_POS.z);
  root.rotation.y = Math.PI * 0.12;

  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true, ...opts });
  // 白色短袍（cliffLight 偏白，短款）
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.55, 1.2, 10), mat(new THREE.Color(PALETTE.cliffLight).multiplyScalar(1.22)));
  robe.position.y = 0.62; root.add(robe);
  // 腰带（duskGold 暗金）
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 6, 12), mat(new THREE.Color(PALETTE.duskGold).multiplyScalar(0.8)));
  belt.rotation.x = Math.PI / 2; belt.position.y = 1.0; root.add(belt);
  // 上身
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.24, 0.45, 8), mat(new THREE.Color(PALETTE.cliffLight).multiplyScalar(1.15)));
  torso.position.y = 1.44; root.add(torso);
  // 颈 + 头
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.1, 6), mat(new THREE.Color(PALETTE.heroSkin)));
  neck.position.y = 1.7; root.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), mat(new THREE.Color(PALETTE.heroSkin)));
  head.position.y = 1.85; root.add(head);
  // 金发（duskGold 压暗推导，垂肩长发）
  const hair = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.55, 8), mat(new THREE.Color(PALETTE.duskGold).multiplyScalar(0.55)));
  hair.position.set(0, 1.66, -0.04); root.add(hair);
  // 双臂
  const armMat = mat(new THREE.Color(PALETTE.cliffLight).multiplyScalar(1.1));
  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.52, 6), armMat);
  armL.position.set(-0.25, 1.44, 0); armL.rotation.z = 0.1; root.add(armL);
  const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.52, 6), armMat);
  armR.position.set(0.25, 1.44, 0); armR.rotation.z = -0.1; root.add(armR);

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(root);

  let t = 0;
  const tmp = new THREE.Vector3();
  function update(dt, playerState) {
    t += dt;
    // 站立微呼吸
    root.position.y = sheriaHeight(NPC_POS.x, NPC_POS.z) + Math.sin(t * 1.1) * 0.012;
    robe.scale.y = 1 + Math.sin(t * 1.1) * 0.015;
    // 6m 内缓慢转向玩家（照 hades.js createSeer 模式）
    if (playerState) {
      tmp.set(playerState.x - NPC_POS.x, 0, playerState.z - NPC_POS.z);
      const d = tmp.length();
      if (d > 0.001 && d < 6) {
        const want = Math.atan2(tmp.x, tmp.z);
        let dy = want - root.rotation.y;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        root.rotation.y += dy * Math.min(1, 0.6 * dt);
      }
    }
  }

  return { update, root, position: NPC_POS };
}

// 德摩多科斯：盲歌手——坐姿 + 七弦琴（box 模型）+ 兜帽不露颜
export function createDemodocus(scene) {
  const NPC_POS = { x: -4.5, z: -13.5 };   // 宴厅火塘边坐姿
  const root = new THREE.Group();
  root.position.set(NPC_POS.x, sheriaHeight(NPC_POS.x, NPC_POS.z), NPC_POS.z);
  root.rotation.y = Math.PI * 0.3;

  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true, ...opts });
  // 坐姿袍（cliffDark 暗袍）
  const lap = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.8, 0.45, 10), mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.85)));
  lap.position.y = 0.24; root.add(lap);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.6, 8), mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.9)));
  torso.position.y = 0.74; root.add(torso);
  // 颈 + 头 + 兜帽（盲眼不露颜）
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.1, 6), mat(new THREE.Color(PALETTE.heroSkin).multiplyScalar(0.85)));
  neck.position.y = 1.08; root.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), mat(new THREE.Color(PALETTE.heroSkin).multiplyScalar(0.85)));
  head.position.y = 1.22; root.add(head);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), mat(new THREE.Color(PALETTE.nightBase).multiplyScalar(1.4)));
  hood.position.set(0, 1.32, -0.03); root.add(hood);
  // 七弦琴：box 琴身 + 双圆柱琴臂 + 横栏 + 三根弦（circeStaff 琴木）
  const lyre = new THREE.Group();
  const wood = mat(new THREE.Color(PALETTE.circeStaff));
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.06), wood);
  body.position.y = 0.15; lyre.add(body);
  const armGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.42, 5);
  const armL = new THREE.Mesh(armGeo, wood); armL.position.set(-0.12, 0.42, 0); lyre.add(armL);
  const armR = new THREE.Mesh(armGeo, wood); armR.position.set(0.12, 0.42, 0); lyre.add(armR);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.28, 5), wood);
  bar.rotation.z = Math.PI / 2; bar.position.y = 0.62; lyre.add(bar);
  const stringGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.2, 3);
  const stringMat = mat(new THREE.Color(PALETTE.cliffLight).multiplyScalar(1.3));
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(stringGeo, stringMat);
    s.position.set(-0.08 + i * 0.08, 0.52, 0); lyre.add(s);
  }
  lyre.position.set(0.3, 0.66, 0.28);   // 抱在身前
  lyre.rotation.set(0.25, 0, -0.15);
  root.add(lyre);
  // 双臂（扶琴）
  const armMat = mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.95));
  const armL2 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.5, 6), armMat);
  armL2.position.set(-0.24, 0.62, 0.16); armL2.rotation.x = 1.0; root.add(armL2);
  const armR2 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.5, 6), armMat);
  armR2.position.set(0.24, 0.62, 0.16); armR2.rotation.x = 1.0; root.add(armR2);

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(root);

  let t = 0;
  const tmp = new THREE.Vector3();
  function update(dt, playerState) {
    t += dt;
    // 坐姿微呼吸 + 拨弦轻晃
    root.position.y = sheriaHeight(NPC_POS.x, NPC_POS.z) + Math.sin(t * 0.8) * 0.012;
    lyre.rotation.z = -0.15 + Math.sin(t * 2.4) * 0.05;
    // 6m 内缓慢转向玩家（照 hades.js createSeer 模式）
    if (playerState) {
      tmp.set(playerState.x - NPC_POS.x, 0, playerState.z - NPC_POS.z);
      const d = tmp.length();
      if (d > 0.001 && d < 6) {
        const want = Math.atan2(tmp.x, tmp.z);
        let dy = want - root.rotation.y;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        root.rotation.y += dy * Math.min(1, 0.6 * dt);
      }
    }
  }

  return { update, root, position: NPC_POS };
}

// 斯克里岛 kit：组装入口（scene-manager 调用）
export function buildScheriaKit(scene) {
  scene.background = new THREE.Color(PALETTE.duskGold).multiplyScalar(0.5).lerp(new THREE.Color(PALETTE.cliffLight), 0.35);
  scene.fog = new THREE.FogExp2(scene.background, 0.009);

  const added = [];
  // 暖金夕照：暖金方向光 + 天金/地绿半球光
  const hemi = new THREE.HemisphereLight(PALETTE.duskGold, PALETTE.grassDeep, 0.7);
  scene.add(hemi); added.push(hemi);
  const sun = new THREE.DirectionalLight(new THREE.Color(PALETTE.duskGold).multiplyScalar(1.1), 1.0);
  sun.position.set(-30, 38, 22);
  scene.add(sun); added.push(sun);

  const terrain = buildTerrain();
  scene.add(terrain); added.push(terrain);
  const sky = buildSky();
  scene.add(sky); added.push(sky);
  const harbor = buildHarbor();
  scene.add(harbor.mesh); added.push(harbor.mesh);
  const dock = buildDock();
  scene.add(dock); added.push(dock);

  const hall = buildHall();
  scene.add(hall.root); added.push(hall.root, hall.light);

  const ship = buildShip();
  scene.add(ship); added.push(ship);

  const gulls = buildGulls();
  scene.add(gulls.points); added.push(gulls.points);

  const nausicaa = createNausicaa(scene);
  added.push(nausicaa.root);
  const demodocus = createDemodocus(scene);
  added.push(demodocus.root);

  return {
    group: scene,
    update(_dt, elapsed, player) {
      harbor.uniforms.uTime.value = elapsed;   // 港湾涟漪
      updateGulls(gulls, elapsed);            // 海鸥掠过
      hall.light.intensity = 1.8 + Math.sin(elapsed * 2.2) * 0.4 + Math.sin(elapsed * 4.7) * 0.12;
      nausicaa.update(_dt, player);
      demodocus.update(_dt, player);
    },
    dispose() {
      for (const o of added) scene.remove(o);
      scene.background = null;
      scene.fog = null;
    },
    height: sheriaHeight,
    radius: ISLAND_R,
    spawn: { x: 4, z: 5 },
    points: [
      { id: 'nausicaa', r: 3.2, label: 'E · 与瑙西亚娅交谈', type: 'talk', node: 'nausicaa_talk', pos: { x: 7, z: -7.5 } },
      { id: 'demodocus', r: 3.0, label: 'E · 听德摩多科斯弹唱', type: 'talk', node: 'demodocus_talk', pos: { x: -4.5, z: -13.5 } },
      { id: 'farewell', r: 3.2, label: 'E · 登上送行船', type: 'travel', to: 'ithaca', node: 'sheria_farewell', pos: { x: 0, z: 27 } },
    ],
  };
}
