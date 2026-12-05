// 插章 · 风神岛场景 kit（3D 线扩内容，程序化零资产依赖）。
// 埃俄罗斯的浮岛：浮岛 + 云海 + 青铜风之祭坛 + 蓝锥顶宫殿 + 四角风牢。
// 色板唯一来源 palette.js：oceanMid（宫殿蓝）/ cliffLight+cliffDark（岩）/ grassMain（草甸）/ duskGold（祭坛金）。
// 高度函数与 hades.js 同签名（character.js 贴地/封顶经 setActiveTerrain 切换）。
import * as THREE from 'three';
import { PALETTE } from './palette.js';
import { fbm, mulberry32 } from './noise.js';

const SEED = 20261109;
const ISLAND_R = 50;          // 浮岛半径（封顶用）
const SIZE = 140, SEG = 96;   // 地形网格
const CLOUD_Y = -1.6;         // 云海面高度
const WIND_COUNT = 170;       // 风粒子
// 四风牢：西/东/南/北风（岛角石牢，释放四风各 +8 历练）
const PRISONS = [
  { x: -26, z: -26, node: 'wind_release_1', label: '西风牢' },
  { x: 26, z: -26, node: 'wind_release_2', label: '东风牢' },
  { x: 26, z: 26, node: 'wind_release_3', label: '南风牢' },
  { x: -26, z: 26, node: 'wind_release_4', label: '北风牢' },
];

// 高度：fbm 起伏浮岛 + 边缘沉入云海
export function aeoliaHeight(x, z) {
  const n = Math.hypot(x, z) / ISLAND_R;
  const base = 0.6 + fbm(x * 0.05, z * 0.05, SEED, 4) * 2.2;
  let h = base;
  if (n > 0.72) h = THREE.MathUtils.lerp(h, CLOUD_Y - 2.2, THREE.MathUtils.smoothstep((n - 0.72) / 0.28, 0, 1));
  return h;
}

function buildTerrain() {
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const grass = new THREE.Color(PALETTE.grassMain);
  const grassDeep = new THREE.Color(PALETTE.grassDeep);
  const rock = new THREE.Color(PALETTE.cliffDark);
  const pale = new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.55);  // 云海上露出的苍白岩
  const voidc = new THREE.Color(PALETTE.oceanMid).multiplyScalar(0.45);    // 云海深处
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = aeoliaHeight(x, z);
    pos.setY(i, h);
    c.copy(grassDeep).lerp(grass, THREE.MathUtils.clamp((h - 0.4) / 1.6, 0, 1));
    c.lerp(rock, THREE.MathUtils.clamp((0.5 - h) / 1.2, 0, 1));                       // 低处裸岩
    if (h < CLOUD_Y + 0.4) c.lerp(pale, THREE.MathUtils.clamp((CLOUD_Y + 0.4 - h) / 1.6, 0, 1)); // 沉入云海
    if (h < CLOUD_Y - 0.6) c.lerp(voidc, THREE.MathUtils.clamp((CLOUD_Y - 0.6 - h) / 1.6, 0, 1));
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

function buildCloudSea() {
  // 云海：白色半透明 shader 波浪（起伏 + 距离淡出）
  const geo = new THREE.PlaneGeometry(420, 420, 40, 40);
  geo.rotateX(-Math.PI / 2);
  const uniforms = { uTime: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorld;
      void main() {
        vec3 p = position;
        p.y += sin(p.x * 0.12 + uTime * 0.35) * 0.22 + cos(p.z * 0.16 + uTime * 0.28) * 0.18;
        vWorld = (modelMatrix * vec4(p, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorld;
      void main() {
        float d = length(vWorld.xz) / 210.0;
        float billow = sin(vWorld.x * 0.10 + uTime * 0.30) * sin(vWorld.z * 0.13 - uTime * 0.22);
        vec3 col = vec3(0.92, 0.95, 1.0) * (0.82 + 0.18 * billow);
        float alpha = smoothstep(1.0, 0.55, d) * 0.62 + 0.12;
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = CLOUD_Y;
  return { mesh, uniforms };
}

// 蓝锥顶宫殿：台基 + 柱廊×8 + 锥顶
function buildPalace() {
  const root = new THREE.Group();
  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...opts });
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 10.5, 0.9, 20), mat(new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.9)));
  plat.position.y = 0.45; root.add(plat);
  const colMat = mat(new THREE.Color(PALETTE.cliffLight));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 4.4, 8), colMat);
    col.position.set(Math.cos(a) * 6.6, 2.75, Math.sin(a) * 6.6);
    root.add(col);
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(8.4, 4.6, 20), mat(PALETTE.oceanMid, { roughness: 0.7 }));
  roof.position.y = 7.6; root.add(roof);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(8.3, 0.22, 6, 20), mat(new THREE.Color(PALETTE.oceanMid).multiplyScalar(1.35)));
  rim.rotation.x = Math.PI / 2; rim.position.y = 5.5; root.add(rim);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return root;
}

// 青铜风之祭坛：风箱造型（筒身 + 双斜肋 + 金风环）
function buildAltar() {
  const root = new THREE.Group();
  const bronze = new THREE.MeshStandardMaterial({
    color: new THREE.Color(PALETTE.cliffLight).multiplyScalar(1.15), metalness: 0.65, roughness: 0.42, flatShading: true,
  });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.15, 1.7, 10), bronze);
  body.position.y = 0.85; root.add(body);
  for (const s of [-1, 1]) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.26, 0.5), bronze);
    rib.position.set(s * 1.05, 1.2, 0); rib.rotation.z = s * 0.45; root.add(rib);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.07, 6, 18),
    new THREE.MeshStandardMaterial({ color: PALETTE.duskGold, metalness: 0.8, roughness: 0.35, flatShading: true }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 1.85; root.add(ring);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return root;
}

// 四风牢：石牢（box + 顶盖 + 门框金锁）+ 垂链×2
function buildPrison() {
  const root = new THREE.Group();
  const stone = (v) => new THREE.MeshStandardMaterial({ color: v, roughness: 1.0, flatShading: true });
  const s = new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.9);
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.9, 3.3, 2.9), stone(s));
  body.position.y = 1.65; root.add(body);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.35, 3.3), stone(s));
  cap.position.y = 3.45; root.add(cap);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.4, 0.3), stone(new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.8)));
  frame.position.set(0, 1.4, 1.5); root.add(frame);
  const plate = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.05, 6, 10),
    new THREE.MeshStandardMaterial({ color: PALETTE.duskGold, metalness: 0.7, roughness: 0.4 }));
  plate.position.set(0, 1.2, 1.68); root.add(plate);
  // 垂链：三环一环，链随风晃
  const chains = [];
  const linkMat = stone(new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.55));
  for (const cx of [-1.2, 1.2]) {
    const chain = [];
    for (let k = 0; k < 3; k++) {
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.05, 6, 10), linkMat);
      link.rotation.x = Math.PI / 2;
      link.position.set(cx, 3.1 - k * 0.42, 1.4);
      root.add(link); chain.push(link);
    }
    chains.push(chain);
  }
  root.userData.chains = chains;
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return root;
}

// 风粒子：白色 Points 漂浮上升（环绕浮岛，wrap 循环）
function buildWind() {
  const rand = mulberry32(SEED ^ 0x51f3ea1d);
  const pos = new Float32Array(WIND_COUNT * 3);
  const seeds = [];
  for (let i = 0; i < WIND_COUNT; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * 46;
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = rand() * 11 - 2;
    pos[i * 3 + 2] = Math.sin(a) * r;
    seeds.push({ sp: 0.5 + rand() * 0.8, ph: rand() * Math.PI * 2 });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xffffff, size: 0.22, transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, seeds };
}

function buildBoat() {
  const root = new THREE.Group();
  const mat = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true });
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 4.6), mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(1.1)));
  hull.position.y = 0.45; root.add(hull);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 4.2, 6), mat(PALETTE.circeStaff));
  mast.position.set(0, 2.6, 0); root.add(mast);
  const sail = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.2),
    new THREE.MeshStandardMaterial({ color: PALETTE.heroTunic, roughness: 1, side: THREE.DoubleSide }));
  sail.position.set(0.9, 2.9, 0); root.add(sail);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return root;
}

// 埃俄罗斯：风神——长袍 + 飘动披风 + 风之权杖（照 hades.js createSeer 模式；漂浮不定）
export function createAeolus(scene) {
  const NPC_POS = { x: 0, z: 13 };
  const root = new THREE.Group();
  root.position.set(NPC_POS.x, aeoliaHeight(NPC_POS.x, NPC_POS.z) + 1.5, NPC_POS.z);
  root.rotation.y = Math.PI;

  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...opts });
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.62, 1.5, 10), mat(new THREE.Color(PALETTE.cliffLight).multiplyScalar(1.05)));
  robe.position.y = 0.75; root.add(robe);
  // 披风：开口圆锥（身后，风吹鼓动）
  const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.7, 10, 1, true),
    new THREE.MeshStandardMaterial({ color: new THREE.Color(PALETTE.oceanMid).multiplyScalar(1.25), roughness: 0.85, flatShading: true, side: THREE.DoubleSide }));
  cloak.position.set(0, 0.95, 0.28); cloak.rotation.x = Math.PI * 0.06; root.add(cloak);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), mat(PALETTE.heroSkin));
  head.position.set(0, 1.62, 0.02); root.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), mat(PALETTE.circeHair));
  hair.position.set(0, 1.66, -0.04); root.add(hair);
  // 风之权杖：杖身 + 金风环×2
  const staff = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 2.1, 6), mat(new THREE.Color(PALETTE.circeStaff).multiplyScalar(1.2)));
  staff.add(shaft);
  for (let i = 0; i < 2; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.028, 6, 10),
      new THREE.MeshStandardMaterial({ color: PALETTE.duskGold, metalness: 0.7, roughness: 0.4 }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.9 + i * 0.25; staff.add(ring);
  }
  staff.position.set(0.42, 0.8, -0.2); staff.rotation.set(0.15, 0, 0.1);
  root.add(staff);

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(root);

  const light = new THREE.PointLight(new THREE.Color(PALETTE.duskGold).multiplyScalar(0.55), 1.0, 10, 2);
  light.position.set(NPC_POS.x + 1.5, 2.6, NPC_POS.z + 1.2);
  scene.add(light);

  let t = 0;
  const tmp = new THREE.Vector3();
  function update(dt, playerState) {
    t += dt;
    // 漂浮不定：整体缓慢起伏
    root.position.y = aeoliaHeight(NPC_POS.x, NPC_POS.z) + 1.5 + Math.sin(t * 0.7) * 0.18;
    // 披风鼓动
    cloak.rotation.z = Math.sin(t * 1.6) * 0.12;
    cloak.scale.set(1 + Math.sin(t * 1.6 + 1) * 0.05, 1, 1 + Math.cos(t * 1.4) * 0.05);
    staff.rotation.z = 0.1 + Math.sin(t * 0.9) * 0.05;
    if (playerState) {
      tmp.set(playerState.x - NPC_POS.x, 0, playerState.z - NPC_POS.z);
      const d = tmp.length();
      if (d > 0.001 && d < 7) {
        const want = Math.atan2(tmp.x, tmp.z);
        let dy = want - root.rotation.y;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        root.rotation.y += dy * Math.min(1, 0.7 * dt);
      }
    }
    light.intensity = 0.85 + Math.sin(t * 2.3) * 0.3;
  }

  return { update, root, position: NPC_POS, light };
}

// 风神岛 kit：组装入口（scene-manager 调用）
export function buildAeoliaKit(scene) {
  scene.background = new THREE.Color(PALETTE.oceanShore).lerp(new THREE.Color(0xffffff), 0.72);
  scene.fog = new THREE.FogExp2(new THREE.Color(PALETTE.oceanShore).lerp(new THREE.Color(0xffffff), 0.55), 0.012);

  const added = [];
  // 光照：冷白方向光（左上）+ 天蓝/地白半球光
  const hemi = new THREE.HemisphereLight(PALETTE.oceanShore, 0xffffff, 0.75);
  scene.add(hemi); added.push(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, 0.9);
  dir.position.set(-30, 45, 25);
  scene.add(dir); added.push(dir);

  const terrain = buildTerrain();
  scene.add(terrain); added.push(terrain);
  const cloud = buildCloudSea();
  scene.add(cloud.mesh); added.push(cloud.mesh);

  const palace = buildPalace();
  scene.add(palace); added.push(palace);

  // 青铜风之祭坛（宫殿前）
  const altar = buildAltar();
  altar.position.set(0, aeoliaHeight(0, 0) + 0.1, 10.5);
  scene.add(altar); added.push(altar);
  const altarLight = new THREE.PointLight(new THREE.Color(PALETTE.duskGold).multiplyScalar(0.5), 0.9, 8, 2);
  altarLight.position.set(0, 2.6, 10.5);
  scene.add(altarLight); added.push(altarLight);

  // 四风牢（岛角）
  const prisons = PRISONS.map((p, i) => {
    const m = buildPrison();
    m.position.set(p.x, aeoliaHeight(p.x, p.z), p.z);
    m.rotation.y = i * 0.7;
    scene.add(m); added.push(m);
    return m;
  });

  // 云桥尽头泊船（去埃阿亚）
  const boat = buildBoat();
  boat.position.set(0, aeoliaHeight(0, 40) + 0.45, 40);
  boat.rotation.y = Math.PI * 0.5;
  scene.add(boat); added.push(boat);

  const wind = buildWind();
  scene.add(wind.points); added.push(wind.points);

  const aeolus = createAeolus(scene);
  added.push(aeolus.root, aeolus.light);

  // 天空穹顶（苍白地平线 → 天蓝）
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uLow: { value: new THREE.Color(0xffffff) },
      uHigh: { value: new THREE.Color(PALETTE.oceanShore).multiplyScalar(0.85) },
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
  scene.add(sky); added.push(sky);

  return {
    group: scene,
    update(dt, elapsed, player) {
      cloud.uniforms.uTime.value = elapsed;
      // 风粒子漂浮上升
      const arr = wind.points.geometry.attributes.position.array;
      for (let i = 0; i < WIND_COUNT; i++) {
        const s = wind.seeds[i];
        arr[i * 3 + 1] += s.sp * dt * 1.4;
        arr[i * 3] += Math.sin(elapsed * 0.6 + s.ph) * dt * 0.25;
        if (arr[i * 3 + 1] > 9) {
          arr[i * 3 + 1] = -2;
          const a = s.ph + elapsed * 0.05;
          const r = 20 + ((s.ph * 7) % 26);
          arr[i * 3] = Math.cos(a) * r;
          arr[i * 3 + 2] = Math.sin(a) * r;
        }
      }
      wind.points.geometry.attributes.position.needsUpdate = true;
      // 风牢垂链随风晃
      for (const p of prisons) {
        const chains = p.userData.chains;
        for (let k = 0; k < chains.length; k++) {
          for (let j = 0; j < chains[k].length; j++) {
            chains[k][j].rotation.z = Math.sin(elapsed * 1.2 + k * 2.1 + j * 0.9) * 0.16;
          }
        }
      }
      altarLight.intensity = 0.75 + Math.sin(elapsed * 1.9) * 0.25;
      aeolus.update(dt, player);
    },
    dispose() {
      for (const o of added) scene.remove(o);
      scene.background = null;
      scene.fog = null;
    },
    height: aeoliaHeight,
    radius: ISLAND_R,
    spawn: { x: 0, z: 30 },
    points: [
      ...PRISONS.map((p, i) => ({
        id: `wind_${i + 1}`, r: 3.4, label: `E · 打开${p.label}，放出被囚的风`,
        type: 'talk', node: p.node, pos: { x: p.x, z: p.z },
      })),
      { id: 'palace', r: 3.8, label: 'E · 进入风神宫殿', type: 'talk', node: 'aeolus_talk', pos: { x: 0, z: 9.5 } },
      { id: 'boat', r: 3.2, label: 'E · 扬帆去埃阿亚', type: 'travel', to: 'aeaea', pos: { x: 0, z: 40 } },
    ],
  };
}
