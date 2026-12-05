// 第二章 · 冥界场景 kit（3D 线扩内容，程序化零资产依赖）。
// 俄刻阿诺斯之岸：灰岩台地 + 冥河（ carved 河床）+ 磷光亡魂 + 特瑞西阿斯（盲眼先知）。
// 色板唯一来源 palette.js：夜黑 nightBase / 磷光 phosphor / 崖色 cliff 系 / 暮金 duskGold。
// 高度函数与 world.js 同签名（character.js 贴地/封顶经 setActiveTerrain 切换）。
import * as THREE from 'three';
import { PALETTE } from './palette.js';
import { fbm, mulberry32 } from './noise.js';

const SEED = 20261108;
const PLATEAU_R = 55;          // 台地半径（封顶用）
const SIZE = 150, SEG = 96;    // 地形网格
const RIVER_HALF = 4.2;        // 冥河半宽（carve 深度按此衰减）
const SPIRIT_COUNT = 90;

// 高度：缓台地 + 河床刻痕 + 边缘沉入虚空
export function hadesHeight(x, z) {
  const n = Math.hypot(x, z) / PLATEAU_R;
  const base = 0.35 + fbm(x * 0.05, z * 0.05, SEED, 4) * 1.05;
  const carve = Math.exp(-((x / RIVER_HALF) ** 2)) * 1.15;      // 河床
  let h = base - carve * Math.exp(-Math.max(0, (n - 0.35)) * 2.2);
  if (n > 0.86) h = THREE.MathUtils.lerp(h, -2.4, THREE.MathUtils.smoothstep((n - 0.86) / 0.14, 0, 1));
  return h;
}

function buildTerrain() {
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const ash = new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.62);   // 灰烬岩基色
  const pale = new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.42); // 高处冷灰
  const voidc = new THREE.Color(PALETTE.nightBase);
  const glow = new THREE.Color(PALETTE.phosphor).multiplyScalar(0.16);  // 洼地冷磷光
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = hadesHeight(x, z);
    pos.setY(i, h);
    c.copy(ash).lerp(pale, THREE.MathUtils.clamp((h - 0.2) / 1.6, 0, 1));
    if (h < 0.15) c.lerp(glow, THREE.MathUtils.clamp((0.15 - h) / 0.8, 0, 1)); // 河床洼地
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

function buildRiver() {
  // 冥河：暗水 shader（近黑 + 缓涟漪 + 两岸磷光微光），colorspace include 照抄 world.js 惯例
  const geo = new THREE.PlaneGeometry(SIZE, RIVER_HALF * 2, 48, 6);
  geo.rotateX(-Math.PI / 2);
  const uniforms = {
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color(PALETTE.oceanDeep).multiplyScalar(1.35) },
    uGlow: { value: new THREE.Color(PALETTE.phosphor) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorld;
      void main() {
        vec3 p = position;
        p.y += sin(p.x * 0.15 + uTime * 0.5) * 0.03 + cos(p.z * 0.4 + uTime * 0.4) * 0.02;
        vWorld = (modelMatrix * vec4(p, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uGlow;
      varying vec3 vWorld;
      void main() {
        float bank = 1.0 - smoothstep(0.0, ${RIVER_HALF.toFixed(1)}, abs(vWorld.x));
        vec3 col = uDeep;
        col += uGlow * bank * 0.18;                       // 两岸磷光
        col += uDeep * sin(vWorld.z * 0.4 + uTime * 1.2) * 0.04; // 缓流纹
        gl_FragColor = vec4(col, 0.92);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.18;
  return { mesh, uniforms };
}

function buildSpirits() {
  const rand = mulberry32(SEED ^ 0x51f3ea1d);
  const pos = new Float32Array(SPIRIT_COUNT * 3);
  const seeds = [];
  for (let i = 0; i < SPIRIT_COUNT; i++) {
    // 沿河带 + 北岸散布
    const along = (rand() - 0.5) * 90;
    const side = rand() < 0.62 ? (rand() < 0.5 ? -1 : 1) : 0;
    const x = side * (RIVER_HALF * 1.3 + rand() * 12) * (side === 0 ? rand() * 2 - 1 : 1);
    const z = along;
    pos[i * 3] = x;
    pos[i * 3 + 1] = 0.7 + rand() * 1.9;
    pos[i * 3 + 2] = z;
    seeds.push({ ph: rand() * Math.PI * 2, sp: 0.15 + rand() * 0.25, amp: 0.4 + rand() * 0.8 });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: PALETTE.phosphor, size: 0.26, transparent: true, opacity: 0.55,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, seeds, base: pos.slice() };
}

function updateSpirits(sp, elapsed) {
  const arr = sp.points.geometry.attributes.position.array;
  for (let i = 0; i < SPIRIT_COUNT; i++) {
    const s = sp.seeds[i];
    arr[i * 3] = sp.base[i * 3] + Math.sin(elapsed * s.sp + s.ph) * s.amp;
    arr[i * 3 + 2] = sp.base[i * 3 + 2] + Math.cos(elapsed * s.sp * 0.7 + s.ph) * s.amp * 1.6;
  }
  sp.points.geometry.attributes.position.needsUpdate = true;
  sp.points.material.opacity = 0.4 + Math.sin(elapsed * 0.8) * 0.16;
}

// 特瑞西阿斯：盲眼先知——灰袍 + 兜帽 + 低垂的木杖（磷光瞳不可见，火光代偿）
export function createSeer(scene) {
  const NPC_POS = { x: -16, z: 5 };
  const root = new THREE.Group();
  root.position.set(NPC_POS.x, hadesHeight(NPC_POS.x, NPC_POS.z), NPC_POS.z);
  root.rotation.y = Math.PI * 0.25;

  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true, ...opts });
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.66, 1.55, 10), mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.8)));
  robe.position.y = 0.8; root.add(robe);
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.08, 6, 12), mat(new THREE.Color(PALETTE.cliffDark).multiplyScalar(0.8)));
  hem.rotation.x = Math.PI / 2; hem.position.y = 0.06; root.add(hem);
  // 兜帽（盖住脸——盲眼先知不露颜）
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), mat(PALETTE.nightBase));
  hood.position.set(0, 1.66, -0.03); root.add(hood);
  const hoodRim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.05, 6, 12), mat(new THREE.Color(PALETTE.nightBase).multiplyScalar(1.6)));
  hoodRim.rotation.x = Math.PI / 2; hoodRim.position.set(0, 1.52, 0.02); root.add(hoodRim);
  // 木杖（前端缠着的旧布）
  const staff = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 1.95, 6), mat(PALETTE.circeStaff));
  staff.add(shaft);
  const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.022, 6, 10), mat(new THREE.Color(PALETTE.cliffLight).multiplyScalar(0.6)));
  wrap.rotation.x = Math.PI / 2; wrap.position.y = 0.72; staff.add(wrap);
  staff.position.set(0.44, 0.75, -0.22); staff.rotation.set(0.18, 0, 0.08);
  root.add(staff);

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(root);

  const light = new THREE.PointLight(new THREE.Color(PALETTE.phosphor).multiplyScalar(0.5), 1.1, 9, 2);
  light.position.set(NPC_POS.x + 1.5, 1.8, NPC_POS.z + 1.2);
  scene.add(light);

  let t = 0;
  const tmp = new THREE.Vector3();
  function update(dt, playerState) {
    t += dt;
    root.position.y = hadesHeight(NPC_POS.x, NPC_POS.z) + Math.sin(t * 0.9) * 0.015;
    staff.rotation.z = 0.08 + Math.sin(t * 0.6) * 0.03;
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
    light.intensity = 0.9 + Math.sin(t * 2.1) * 0.25;
  }

  return { update, root, position: NPC_POS, light };
}

// 冥界 kit：组装入口（scene-manager 调用）
export function buildHadesKit(scene) {
  scene.background = new THREE.Color(PALETTE.nightBase);
  scene.fog = new THREE.FogExp2(new THREE.Color(PALETTE.nightBase).multiplyScalar(1.5), 0.016);

  const added = [];
  const hemi = new THREE.HemisphereLight(PALETTE.nightBase, PALETTE.cliffDark, 0.5);
  scene.add(hemi); added.push(hemi);
  const moon = new THREE.DirectionalLight(new THREE.Color(PALETTE.phosphor).multiplyScalar(0.22), 0.55);
  moon.position.set(-30, 40, 20);
  scene.add(moon); added.push(moon);

  const terrain = buildTerrain();
  scene.add(terrain); added.push(terrain);
  const river = buildRiver();
  scene.add(river.mesh); added.push(river.mesh);
  const spirits = buildSpirits();
  scene.add(spirits.points); added.push(spirits.points);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uLow: { value: new THREE.Color(PALETTE.nightBase).multiplyScalar(1.6) },
      uHigh: { value: new THREE.Color(PALETTE.nightBase).multiplyScalar(0.55) },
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

  const seer = createSeer(scene);
  added.push(seer.root, seer.light);

  return {
    group: scene,
    update(_dt, elapsed, player) {
      river.uniforms.uTime.value = elapsed;
      updateSpirits(spirits, elapsed);
    },
    dispose() {
      for (const o of added) scene.remove(o);
      scene.background = null;
      scene.fog = null;
    },
    height: hadesHeight,
    radius: PLATEAU_R,
    spawn: { x: 3, z: -22 },
    points: [
      { id: 'seer', r: 3.2, label: 'E · 与特瑞西阿斯交谈', type: 'talk',
        node: 'seer_intro', nodeWhen: (s) => (s && s.offered) ? 'seer_talk' : 'seer_intro',
        pos: { x: -16, z: 5 } },
      { id: 'river', r: 2.6, label: 'E · 向冥河献祭', type: 'offer', node: 'seer_offer',
        pos: { x: 0, z: 6 } },
      { id: 'boat', r: 3.0, label: 'E · 登上归航之船', type: 'travel', to: 'aeaea',
        pos: { x: 0, z: -26 } },
    ],
  };
}
