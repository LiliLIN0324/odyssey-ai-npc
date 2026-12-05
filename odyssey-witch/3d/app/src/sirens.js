// 第三章 · 声之海（塞壬）与斯库拉海峡场景 kit（3D 线扩内容，程序化零资产依赖）。
// 塞壬岩岛 + 斯库拉六头崖 + 卡律布狄斯漩涡：声波环、海雾、弱光。
// 色板唯一来源 palette.js：oceanDeep（深峡/漩涡）/ oceanMid（海面）/ cliffLight（塞壬岩）/ cliffDark（斯库拉崖）/ duskGold（歌声粒子）/ phosphor（漩涡光）。
// 高度函数与 hades.js 同签名（character.js 贴地经 setActiveTerrain 切换）。
import * as THREE from 'three';
import { PALETTE } from './palette.js';
import { fbm, mulberry32 } from './noise.js';

const SEED = 20261112;
const ISLAND_R = 60;          // 场景半径（封顶用）
const SIZE = 170, SEG = 100;  // 地形网格
const WEST_X = -44;           // 塞壬岩岛中心
const EAST_X = 44;            // 斯库拉崖脊线
const VORTEX_R = 9;           // 卡律布狄斯漩涡半径
const RING_COUNT = 5;         // 歌声声波环数
const RING_POINTS = 26;       // 每环节点数
const SIREN_POS = { x: WEST_X + 2, z: -6 };

// 岛丘：fbm 起伏 × 衰减（14 内满高 → 30 边缘归零）
function islandBump(dx, dz, seedShift) {
  const d = Math.hypot(dx, dz);
  const n = 1.8 + fbm(dx * 0.05 + seedShift, dz * 0.05, SEED, 4) * 2.8;
  const fall = 1 - THREE.MathUtils.smoothstep((d - 14) / 16, 0, 1);
  return n * fall;
}

// 高度：塞壬岩（西，圆礁岛）+ 斯库拉崖（东，沿 z 挤压成崖壁）+ 中央深峡
export function sirensHeight(x, z) {
  const west = islandBump(x - WEST_X, z, 11);
  const east = islandBump(x - EAST_X, z * 0.55, 71);   // 沿 z 挤压 → 崖壁
  let h = Math.max(west, east) - 1.4;
  const mid = 1 - THREE.MathUtils.smoothstep(Math.hypot(x, z) / 55, 0, 1);
  h -= mid * 1.6;                                       // 海峡中央加深
  const n = Math.hypot(x, z) / ISLAND_R;
  if (n > 0.88) h = THREE.MathUtils.lerp(h, -5, THREE.MathUtils.smoothstep((n - 0.88) / 0.12, 0, 1));
  return h;
}

function buildTerrain() {
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const pale = new THREE.Color(PALETTE.cliffLight);                        // 塞壬岩苍白珊瑚
  const dark = new THREE.Color(PALETTE.cliffDark);                         // 斯库拉崖黑岩
  const deep = new THREE.Color(PALETTE.oceanDeep).multiplyScalar(1.15);    // 水下深蓝
  const grass = new THREE.Color(PALETTE.grassMain).multiplyScalar(0.9);    // 岛顶稀疏苔
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = sirensHeight(x, z);
    pos.setY(i, h);
    const eastness = THREE.MathUtils.clamp(x / EAST_X, 0, 1);   // 西 0 → 东 1
    c.copy(pale).lerp(dark, eastness);
    if (h > 2.6) c.lerp(grass, THREE.MathUtils.clamp((h - 2.6) / 1.6, 0, 1) * 0.8);
    if (h < 0.2) c.lerp(deep, THREE.MathUtils.clamp((0.2 - h) / 2.5, 0, 1));   // 水下渐深蓝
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
  // 海面：近岸浅 → 中央深 + 缓浪（colorspace include 照抄 hades.js 惯例）
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, 48, 48);
  geo.rotateX(-Math.PI / 2);
  const uniforms = {
    uTime: { value: 0 },
    uShore: { value: new THREE.Color(PALETTE.oceanShore).multiplyScalar(1.1) },
    uDeep: { value: new THREE.Color(PALETTE.oceanDeep).multiplyScalar(1.35) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorld;
      void main() {
        vec3 p = position;
        p.y += sin(p.x * 0.25 + uTime * 0.9) * 0.06 + cos(p.z * 0.3 + uTime * 0.7) * 0.05;
        vWorld = (modelMatrix * vec4(p, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uShore;
      uniform vec3 uDeep;
      varying vec3 vWorld;
      void main() {
        float d = length(vWorld.xz) / 85.0;
        vec3 col = mix(uShore, uDeep, smoothstep(0.15, 0.85, d));
        col += uShore * sin(vWorld.x * 0.6 + uTime * 1.4) * 0.03;   // 缓浪粼光
        gl_FragColor = vec4(col, 0.94);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.03;
  return { mesh, uniforms };
}

function buildVortex() {
  // 卡律布狄斯漩涡：五臂旋转 shader（蓝黑眼底 + 磷光旋臂）
  const geo = new THREE.CircleGeometry(VORTEX_R, 48);
  const uniforms = {
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color(PALETTE.oceanDeep).multiplyScalar(1.5) },
    uGlow: { value: new THREE.Color(PALETTE.phosphor).multiplyScalar(0.8) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uGlow;
      varying vec3 vWorld;
      void main() {
        float r = length(vWorld.xz) / ${VORTEX_R.toFixed(1)};
        float a = atan(vWorld.z, vWorld.x);
        float arm = sin(a * 5.0 - r * 6.0 - uTime * 2.6);            // 五臂螺旋
        vec3 col = uDeep * (0.75 + 0.35 * arm);
        col += uGlow * smoothstep(0.55, 0.15, r) * 0.35;              // 蓝黑漩涡眼
        col += uGlow * (0.5 + 0.5 * sin(a * 5.0 - uTime * 2.6 + r * 30.0)) * smoothstep(0.9, 0.2, r) * 0.25;
        float alpha = smoothstep(1.0, 0.75, r) * 0.92;
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, 0.08, 0);
  return { mesh, uniforms };
}

// 歌声可视化：金色声波环扩散（绕塞壬，逐环扩张成弧）
function buildSongRings() {
  const count = RING_COUNT * RING_POINTS;
  const pos = new Float32Array(count * 3);
  const seeds = [];
  for (let i = 0; i < RING_COUNT; i++) {
    for (let j = 0; j < RING_POINTS; j++) {
      const idx = i * RING_POINTS + j;
      seeds.push({ ring: i, ang: (j / RING_POINTS) * Math.PI * 2 });
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: PALETTE.duskGold, size: 0.34, transparent: true, opacity: 0.85,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, seeds };
}

function updateSongRings(rings, elapsed) {
  const arr = rings.points.geometry.attributes.position.array;
  const maxR = 13;
  for (let i = 0; i < rings.seeds.length; i++) {
    const s = rings.seeds[i];
    const prog = (elapsed * 0.22 + s.ring / RING_COUNT) % 1;
    const r = 1.2 + prog * maxR;
    arr[i * 3] = SIREN_POS.x + Math.cos(s.ang + prog * 1.2) * r;
    arr[i * 3 + 1] = 2.6 + Math.sin(prog * Math.PI) * 1.6;   // 中段隆起成弧
    arr[i * 3 + 2] = SIREN_POS.z + Math.sin(s.ang + prog * 1.2) * r;
  }
  rings.points.geometry.attributes.position.needsUpdate = true;
  rings.points.material.opacity = 0.55 + Math.sin(elapsed * 1.8) * 0.2;
}

// 塞壬：程序化海妖女子——深紫袍 + 长发 + 暗色翅膀剪影（歌声金光）
export function createSiren(scene) {
  const root = new THREE.Group();
  root.position.set(SIREN_POS.x, sirensHeight(SIREN_POS.x, SIREN_POS.z) + 1.1, SIREN_POS.z);
  root.rotation.y = Math.PI * 0.15;

  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, ...opts });
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.55, 1.5, 10), mat(new THREE.Color(PALETTE.circeRobe).multiplyScalar(1.15)));
  robe.position.y = 0.75; root.add(robe);
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.07, 6, 12), mat(new THREE.Color(PALETTE.circeRobe).multiplyScalar(1.3)));
  hem.rotation.x = Math.PI / 2; hem.position.y = 0.08; root.add(hem);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), mat(PALETTE.heroSkin));
  head.position.set(0, 1.6, 0.02); root.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), mat(PALETTE.circeHair));
  hair.position.set(0, 1.64, -0.05); root.add(hair);
  // 翅膀剪影：两块暗色平面，扇动
  const wingMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(PALETTE.nightBase).multiplyScalar(1.8), roughness: 1, side: THREE.DoubleSide, flatShading: true });
  const wings = [];
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.75), wingMat);
    wing.position.set(s * 0.85, 1.15, -0.15);
    wing.rotation.y = s * Math.PI / 2;
    wing.rotation.z = s * 0.35;
    root.add(wing); wings.push(wing);
  }
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(root);

  const light = new THREE.PointLight(new THREE.Color(PALETTE.duskGold).multiplyScalar(0.8), 1.2, 14, 2);
  light.position.set(SIREN_POS.x, 2.8, SIREN_POS.z);
  scene.add(light);

  let t = 0;
  const tmp = new THREE.Vector3();
  function update(dt, playerState) {
    t += dt;
    root.position.y = sirensHeight(SIREN_POS.x, SIREN_POS.z) + 1.1 + Math.sin(t * 0.8) * 0.14;
    const flap = Math.sin(t * 3.2) * 0.22;                    // 翅膀扇动
    wings[0].rotation.z = 0.35 + flap;
    wings[1].rotation.z = -0.35 - flap;
    robe.rotation.z = Math.sin(t * 1.1) * 0.03;
    if (playerState) {
      tmp.set(playerState.x - SIREN_POS.x, 0, playerState.z - SIREN_POS.z);
      const d = tmp.length();
      if (d > 0.001 && d < 9) {
        const want = Math.atan2(tmp.x, tmp.z);
        let dy = want - root.rotation.y;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        root.rotation.y += dy * Math.min(1, 0.7 * dt);
      }
    }
    light.intensity = 1.0 + Math.sin(t * 2.6) * 0.35;         // 歌声光脉动
  }

  return { update, root, position: SIREN_POS, light };
}

// 斯库拉六头：六根颈子从崖壁伸出（cone 朝海峡，每头一探一缩）
function buildScyllaHeads() {
  const root = new THREE.Group();
  const flesh = (v) => new THREE.MeshStandardMaterial({ color: v, roughness: 0.95, flatShading: true });
  const f = new THREE.Color(PALETTE.cliffDark).multiplyScalar(1.25);
  const heads = [];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    const z = (i - 2.5) * 4.2;
    const y = 1.3 + (i % 3) * 1.6;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.7, 7), flesh(f));
    neck.position.y = 0.85; g.add(neck);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.5, 8), flesh(f));
    head.rotation.z = Math.PI / 2;                            // 朝 -x（向海峡）
    head.position.set(0.95, 1.75, 0); g.add(head);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.22, 0.42), flesh(new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.7)));
    jaw.position.set(1.55, 1.55, 0); g.add(jaw);
    g.position.set(EAST_X - 1.2, y, z);
    g.userData = { ph: i * 1.1, baseX: EAST_X - 1.2 };
    root.add(g); heads.push(g);
  }
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { root, heads };
}

function updateScylla(heads, elapsed) {
  for (const g of heads) {
    const ph = g.userData.ph;
    g.position.x = g.userData.baseX + Math.sin(elapsed * 0.9 + ph) * 0.35;   // 探出/缩回
    g.rotation.y = Math.sin(elapsed * 0.7 + ph) * 0.4;
    g.rotation.z = Math.cos(elapsed * 1.1 + ph) * 0.12;
  }
}

// 塞壬海峡 kit：组装入口（scene-manager 调用）
export function buildSirensKit(scene) {
  scene.background = new THREE.Color(PALETTE.oceanDeep).multiplyScalar(1.3);
  scene.fog = new THREE.FogExp2(new THREE.Color(PALETTE.oceanDeep).multiplyScalar(1.45), 0.02);

  const added = [];
  // 极弱方向光（阴海）+ 半球光底色填充
  const hemi = new THREE.HemisphereLight(PALETTE.oceanMid, PALETTE.oceanDeep, 0.35);
  scene.add(hemi); added.push(hemi);
  const dir = new THREE.DirectionalLight(new THREE.Color(PALETTE.oceanMid).multiplyScalar(0.35), 0.5);
  dir.position.set(-30, 40, 20);
  scene.add(dir); added.push(dir);

  const terrain = buildTerrain();
  scene.add(terrain); added.push(terrain);
  const sea = buildSea();
  scene.add(sea.mesh); added.push(sea.mesh);
  const vortex = buildVortex();
  scene.add(vortex.mesh); added.push(vortex.mesh);
  const vortexLight = new THREE.PointLight(new THREE.Color(PALETTE.phosphor).multiplyScalar(0.55), 1.4, 16, 2);
  vortexLight.position.set(0, 2.5, 0);
  scene.add(vortexLight); added.push(vortexLight);

  const scylla = buildScyllaHeads();
  scene.add(scylla.root); added.push(scylla.root);

  const siren = createSiren(scene);
  added.push(siren.root, siren.light);

  const rings = buildSongRings();
  scene.add(rings.points); added.push(rings.points);

  // 天空穹顶（深蓝地平线 → 墨蓝海面色天顶）
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uLow: { value: new THREE.Color(PALETTE.oceanDeep).multiplyScalar(1.35) },
      uHigh: { value: new THREE.Color(PALETTE.oceanMid).multiplyScalar(0.5) },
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
      sea.uniforms.uTime.value = elapsed;
      vortex.uniforms.uTime.value = elapsed;
      updateSongRings(rings, elapsed);
      updateScylla(scylla.heads, elapsed);
      siren.update(dt, player);
      vortexLight.intensity = 1.1 + Math.sin(elapsed * 1.7) * 0.4;
    },
    dispose() {
      for (const o of added) scene.remove(o);
      scene.background = null;
      scene.fog = null;
    },
    height: sirensHeight,
    radius: ISLAND_R,
    spawn: { x: -42, z: -8 },
    points: [
      { id: 'siren', r: 3.4, label: 'E · 听塞壬的歌', type: 'talk', node: 'siren_song', pos: SIREN_POS },
      { id: 'scylla', r: 4.0, label: 'E · 斯库拉崖 · 硬闯 / 赌漩涡', type: 'talk', node: 'scylla_passage', pos: { x: EAST_X - 8, z: 0 } },
      { id: 'vortex', r: 3.4, label: 'E · 赌卡律布狄斯漩涡', type: 'travel', to: 'suns', pos: { x: 0, z: 12 } },
    ],
  };
}
