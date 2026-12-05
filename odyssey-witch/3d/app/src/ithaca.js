// 终章 · 伊萨卡场景 kit（3D 线扩内容，程序化零资产依赖）。
// 黎明青灰之岛：缓丘草地 + 宴厅石砌大厅 + 十二斧 + 佩涅洛佩 + 灶火余烬。
// 色板唯一来源 palette.js：青灰 oceanMid / 沙滩 cliffLight / 崖 cliffDark 系 / 暖橙 fireOrange。
// 高度函数与 world.js 同签名（character.js 贴地/封顶经 setActiveTerrain 切换）。
import * as THREE from 'three';
import { PALETTE } from './palette.js';
import { fbm, mulberry32 } from './noise.js';

const SEED = 20261114;
const ISLAND_R = 55;         // 岛半径（封顶用）
const SIZE = 150, SEG = 96;  // 地形网格
const HALF_W = 6;            // 宴厅半宽
const EMBER_COUNT = 60;      // 灶火余烬粒子数

// 高度：缓丘（fbm 同 hades.js 模式），岛心略高、边缘沉入海面
export function ithacaHeight(x, z) {
  const n = Math.hypot(x, z) / ISLAND_R;
  const base = 0.3 + fbm(x * 0.05, z * 0.05, SEED, 4) * 1.0;
  let h = base;
  if (n > 0.88) h = THREE.MathUtils.lerp(h, -1.6, THREE.MathUtils.smoothstep((n - 0.88) / 0.12, 0, 1));
  return h;
}

function buildTerrain() {
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  // 黎明草地：grassDeep 偏青灰（向青灰 oceanMid 压一点）
  const grass = new THREE.Color(PALETTE.grassDeep).lerp(new THREE.Color(PALETTE.oceanMid), 0.18);
  const beach = new THREE.Color(PALETTE.cliffLight); // 低处沙滩
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = ithacaHeight(x, z);
    pos.setY(i, h);
    c.copy(grass);
    if (h < 0.35) c.lerp(beach, THREE.MathUtils.clamp((0.35 - h) / 0.6, 0, 1)); // 低处沙滩过渡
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
  // 黎明渐变天穹：地平线 pale 暖灰 → 天顶 oceanMid 青灰
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uLow: { value: new THREE.Color(PALETTE.cliffLight).multiplyScalar(1.35) },  // 地平线暖灰
      uHigh: { value: new THREE.Color(PALETTE.oceanMid).multiplyScalar(0.85) },  // 天顶青灰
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

function buildHall() {
  // 宴厅：石砌大厅（box 墙 + 屋脊 + 门口暖橙火光 + 窗内暖光面）
  const root = new THREE.Group();
  root.position.set(0, ithacaHeight(0, 0), 0);
  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true, ...opts });
  const stone = mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(1.15));
  const wallH = 3.4, wallT = 0.5;
  // 北墙
  const north = new THREE.Mesh(new THREE.BoxGeometry(HALF_W * 2, wallH, wallT), stone);
  north.position.set(0, wallH / 2, -HALF_W); root.add(north);
  // 东墙
  const east = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, HALF_W * 2), stone);
  east.position.set(HALF_W, wallH / 2, 0); root.add(east);
  // 西墙
  const west = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, HALF_W * 2), stone);
  west.position.set(-HALF_W, wallH / 2, 0); root.add(west);
  // 南墙（分两段留门）
  const southL = new THREE.Mesh(new THREE.BoxGeometry(HALF_W - 1.6, wallH, wallT), stone);
  southL.position.set(-(HALF_W + 1.6) / 2, wallH / 2, HALF_W); root.add(southL);
  const southR = new THREE.Mesh(new THREE.BoxGeometry(HALF_W - 1.6, wallH, wallT), stone);
  southR.position.set((HALF_W + 1.6) / 2, wallH / 2, HALF_W); root.add(southR);
  // 屋脊
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(HALF_W * 2, 0.4, 0.4), mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.85)));
  ridge.position.set(0, wallH + 0.2, 0); root.add(ridge);
  // 南北两面坡屋顶
  const roofMat = mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.7));
  const roofN = new THREE.Mesh(new THREE.BoxGeometry(HALF_W * 2 + 0.4, 0.3, HALF_W * 1.05), roofMat);
  roofN.position.set(0, wallH + 1.4, -HALF_W * 0.42); roofN.rotation.x = -0.34; root.add(roofN);
  const roofS = new THREE.Mesh(new THREE.BoxGeometry(HALF_W *  2 + 0.4, 0.3, HALF_W * 1.05), roofMat);
  roofS.position.set(0, wallH + 1.4, HALF_W * 0.42); roofS.rotation.x = 0.34; root.add(roofS);

  // 窗内暖光面（南北墙各一扇，暖橙自发光面）
  const winMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(PALETTE.fireOrange).multiplyScalar(1.6),
    emissive: new THREE.Color(PALETTE.fireOrange).multiplyScalar(0.9),
    roughness: 0.6, flatShading: true,
  });
  const winN = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 0.1), winMat);
  winN.position.set(0, 1.8, -HALF_W + 0.05); root.add(winN);
  const winS = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 0.1), winMat);
  winS.position.set(0, 1.8, HALF_W - 0.05); root.add(winS);

  // 十二斧：北墙挂 12 把程序化斧（小 box 柄 + cone 刃，cliffDark/heroHair 色）
  const handleMat = mat(new THREE.Color(PALETTE.heroHair).multiplyScalar(0.7));
  const bladeMat = mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(1.3));
  for (let i = 0; i < 12; i++) {
    const axe = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.7, 0.06), handleMat);
    handle.position.y = 0.35; axe.add(handle);
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.28, 6), bladeMat);
    blade.position.set(0.12, 0.55, 0); blade.rotation.z = -0.4; axe.add(blade);
    const x = -HALF_W + 1.0 + i * ((HALF_W * 2 - 2.0) / 11);
    axe.position.set(x, 2.2, -HALF_W + 0.15);
    root.add(axe);
  }

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return root;
}

function buildEmbers() {
  // 灶火余烬：少量暖光粒子（Points）
  const rand = mulberry32(SEED ^ 0x9e3779b9);
  const pos = new Float32Array(EMBER_COUNT * 3);
  const seeds = [];
  for (let i = 0; i < EMBER_COUNT; i++) {
    pos[i * 3] = (rand() - 0.5) * 6;
    pos[i * 3 + 1] = 1.0 + rand() * 2.5;
    pos[i * 3 + 2] = (rand() - 0.5) * 6;
    seeds.push({ ph: rand() * Math.PI * 2, sp: 0.3 + rand() * 0.5, amp: 0.3 + rand() * 0.6 });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: PALETTE.fireOrange, size: 0.18, transparent: true, opacity: 0.7,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, seeds, base: pos.slice() };
}

function updateEmbers(em, elapsed) {
  const arr = em.points.geometry.attributes.position.array;
  for (let i = 0; i < EMBER_COUNT; i++) {
    const s = em.seeds[i];
    arr[i * 3] = em.base[i * 3] + Math.sin(elapsed * s.sp + s.ph) * s.amp;
    arr[i * 3 + 1] = em.base[i * 3 + 1] + Math.sin(elapsed * s.sp * 1.3 + s.ph) * s.amp * 0.5;
    arr[i * 3 + 2] = em.base[i * 3 + 2] + Math.cos(elapsed * s.sp + s.ph) * s.amp;
  }
  em.points.geometry.attributes.position.needsUpdate = true;
  em.points.material.opacity = 0.5 + Math.sin(elapsed * 0.7) * 0.2;
}

// 佩涅洛佩：程序化低多边形女子（robe 长裙 cliffLight 偏白 + 发髻 + 站立微呼吸）
export function createPenelope(scene) {
  const NPC_POS = { x: 2, z: -6 };
  const root = new THREE.Group();
  root.position.set(NPC_POS.x, ithacaHeight(NPC_POS.x, NPC_POS.z), NPC_POS.z);
  root.rotation.y = Math.PI * 0.15;

  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true, ...opts });
  // 长裙（robe cliffLight 偏白）
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.72, 1.75, 10), mat(new THREE.Color(PALETTE.cliffLight).multiplyScalar(1.12)));
  robe.position.y = 0.9; root.add(robe);
  // 腰带
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.05, 6, 12), mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.9)));
  belt.rotation.x = Math.PI / 2; belt.position.y = 0.62; root.add(belt);
  // 上身
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.5, 8), mat(new THREE.Color(PALETTE.cliffLight).multiplyScalar(1.05)));
  torso.position.y = 1.72; root.add(torso);
  // 颈
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.12, 6), mat(new THREE.Color(PALETTE.heroSkin)));
  neck.position.y = 2.02; root.add(neck);
  // 头
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), mat(new THREE.Color(PALETTE.heroSkin)));
  head.position.y = 2.18; root.add(head);
  // 发髻
  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 5), mat(new THREE.Color(PALETTE.heroHair)));
  bun.position.set(0, 2.32, -0.06); root.add(bun);
  // 长发垂肩
  const hair = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.4, 8, 1, true), mat(new THREE.Color(PALETTE.heroHair)));
  hair.position.set(0, 2.0, -0.03); root.add(hair);
  // 双臂
  const armMat = mat(new THREE.Color(PALETTE.cliffLight).multiplyScalar(1.0));
  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.55, 6), armMat);
  armL.position.set(-0.28, 1.7, 0); armL.rotation.z = 0.12; root.add(armL);
  const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.55, 6), armMat);
  armR.position.set(0.28, 1.7, 0); armR.rotation.z = -0.12; root.add(armR);

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(root);

  let t = 0;
  const tmp = new THREE.Vector3();
  function update(dt, playerState) {
    t += dt;
    // 站立微呼吸
    root.position.y = ithacaHeight(NPC_POS.x, NPC_POS.z) + Math.sin(t * 1.1) * 0.012;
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

// 伊萨卡 kit：组装入口（scene-manager 调用）
export function buildIthacaKit(scene) {
  scene.background = new THREE.Color(PALETTE.oceanMid).multiplyScalar(0.9);
  scene.fog = new THREE.FogExp2(new THREE.Color(PALETTE.oceanMid).multiplyScalar(0.85), 0.018);

  const added = [];
  // 半球光：天青灰 / 地 cliffLight
  const hemi = new THREE.HemisphereLight(PALETTE.oceanMid, PALETTE.cliffLight, 0.55);
  scene.add(hemi); added.push(hemi);
  // 定向光：冷白偏暖
  const sun = new THREE.DirectionalLight(new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.9), 0.7);
  sun.position.set(-25, 35, 18);
  scene.add(sun); added.push(sun);

  const terrain = buildTerrain();
  scene.add(terrain); added.push(terrain);
  const sky = buildSky();
  scene.add(sky); added.push(sky);

  const hall = buildHall();
  scene.add(hall); added.push(hall);
  // 门口暖橙火光 PointLight（脉动）
  const fire = new THREE.PointLight(new THREE.Color(PALETTE.fireOrange), 2.2, 16, 2);
  fire.position.set(0, 1.6, 7.5);
  scene.add(fire); added.push(fire);

  const embers = buildEmbers();
  scene.add(embers.points); added.push(embers.points);

  const penelope = createPenelope(scene);
  added.push(penelope.root);

  return {
    group: scene,
    update(_dt, elapsed, player) {
      updateEmbers(embers, elapsed);
      penelope.update(_dt, player);
      // 火光脉动
      fire.intensity = 1.9 + Math.sin(elapsed * 2.3) * 0.45 + Math.sin(elapsed * 5.1) * 0.15;
    },
    dispose() {
      for (const o of added) scene.remove(o);
      scene.background = null;
      scene.fog = null;
    },
    height: ithacaHeight,
    radius: ISLAND_R,
    spawn: { x: 0, z: 24 },
    points: [
      { id: 'penelope', r: 3.2, label: 'E · 与佩涅洛佩交谈', type: 'talk', node: 'ithaca_intro', pos: { x: 2, z: -6 } },
      { id: 'boat', r: 3.0, label: 'E · 乘船回埃阿亚', type: 'travel', to: 'aeaea', pos: { x: 0, z: 46 } },
    ],
  };
}
