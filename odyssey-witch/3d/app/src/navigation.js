// ============================================================
// 3D 海上航行系统 —— 海洋 + 岛屿标记 + 船 + 航行 + 海遇
// 玩家在世界图上驾船航行，到达岛屿后进入该岛的场景 kit
// ============================================================
import * as THREE from 'three';
import { PALETTE, SUN_DIRECTION } from './palette.js';
import { ISLANDS_3D } from './systems.js';
import { loadModel } from './modelLoader.js';

const OCEAN_SIZE = 400;
const BOAT_SPEED = 12;       // 基础航速
const WIND_EFFECT = 0.3;     // 风影响系数

export function createNavigation(scene, camera, hooks) {
  const group = new THREE.Group();
  group.name = 'navigation';
  scene.add(group);

  // --- 海洋（自定义 ShaderMaterial：菲涅尔 + 深度渐变 + 高光 + 浪花） ---
  const oceanGeo = new THREE.PlaneGeometry(OCEAN_SIZE, OCEAN_SIZE, 128, 128);
  oceanGeo.rotateX(-Math.PI / 2);

  const oceanUniforms = {
    uTime:      { value: 0 },
    uDeep:      { value: new THREE.Color(PALETTE.oceanDeep) },
    uMid:       { value: new THREE.Color(PALETTE.oceanMid) },
    uShore:     { value: new THREE.Color(PALETTE.oceanShore) },
    uSunDir:    { value: SUN_DIRECTION.clone() },
    uSunColor:  { value: new THREE.Color(0xfff2d8) },
    uCamPos:    { value: new THREE.Vector3() },
  };

  const oceanMat = new THREE.ShaderMaterial({
    uniforms: oceanUniforms,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWaveH;
      void main() {
        vec3 p = position;
        // 多频叠加波浪
        float w1 = sin(p.x * 0.08 + uTime * 1.2) * cos(p.z * 0.06 + uTime * 0.9) * 0.6;
        float w2 = sin(p.x * 0.15 - uTime * 1.8) * cos(p.z * 0.12 + uTime * 1.3) * 0.3;
        float w3 = sin((p.x + p.z) * 0.22 + uTime * 2.5) * 0.15;
        float h = w1 + w2 + w3;
        p.y += h;
        vWaveH = h;
        vWorldPos = (modelMatrix * vec4(p, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uDeep, uMid, uShore, uSunDir, uSunColor;
      uniform vec3 uCamPos;
      varying vec3 vWorldPos;
      varying float vWaveH;
      void main() {
        vec3 viewDir = normalize(uCamPos - vWorldPos);
        vec3 normal = normalize(vec3(
          -sin(vWorldPos.x * 0.08) * 0.3,
          1.0,
          -cos(vWorldPos.z * 0.06) * 0.3
        ));
        // 菲涅尔：掠射角更亮
        float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 3.0);
        // 深度渐变：波谷深水色，波峰浅水色
        float depthMix = smoothstep(-0.5, 0.5, vWaveH);
        vec3 water = mix(uDeep, uMid, 0.6 + depthMix * 0.4);
        water = mix(water, uShore, smoothstep(0.3, 0.7, vWaveH) * 0.3);
        // 太阳高光
        vec3 halfDir = normalize(uSunDir + viewDir);
        float spec = pow(max(dot(normal, halfDir), 0.0), 64.0);
        water += uSunColor * spec * 0.8;
        // 菲涅尔天空反射
        water = mix(water, vec3(0.7, 0.8, 0.9), fresnel * 0.35);
        // 浪花：波峰白色泡沫
        float foam = smoothstep(0.35, 0.55, vWaveH);
        water = mix(water, vec3(0.9, 0.95, 1.0), foam * 0.4);
        gl_FragColor = vec4(water, 0.88);
      }
    `,
    transparent: true,
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.receiveShadow = true;
  group.add(ocean);

  // 波浪动画在 vertex shader 内处理，update() 只传 uTime/uCamPos

  // --- 岛屿标记（沙滩环 + 草地顶 + 标签） ---
  const islandMeshes = [];
  for (const isl of ISLANDS_3D) {
    const x = (isl.gx - 27) * 8;
    const z = (isl.gy - 12) * 8;
    const r = 4 + Math.random() * 2;
    // 沙滩环（矮锥体，浅色）
    const sandGeo = new THREE.CylinderGeometry(r * 1.15, r * 1.3, 1.0, 16);
    const sandMat = new THREE.MeshStandardMaterial({ color: PALETTE.cliffLight, roughness: 0.9 });
    const sand = new THREE.Mesh(sandGeo, sandMat);
    sand.position.set(x, 0.4, z);
    sand.receiveShadow = true;
    group.add(sand);
    // 草地顶（矮圆柱，绿色）
    const grassGeo = new THREE.CylinderGeometry(r * 0.85, r * 1.0, 1.8, 12);
    const grassMat = new THREE.MeshStandardMaterial({
      color: isl.open ? PALETTE.grassMain : 0x4a5a6a, roughness: 0.8,
    });
    const mesh = new THREE.Mesh(grassGeo, grassMat);
    mesh.position.set(x, 1.5, z);
    mesh.castShadow = true;
    mesh.userData = { island: isl, baseX: x, baseZ: z };
    group.add(mesh);
    islandMeshes.push(mesh);

    // 岛屿标签（Sprite）
    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 256; labelCanvas.height = 64;
    const lctx = labelCanvas.getContext('2d');
    lctx.fillStyle = isl.open ? 'rgba(238,224,196,.9)' : 'rgba(120,130,140,.6)';
    lctx.font = '600 24px "Segoe UI",sans-serif';
    lctx.textAlign = 'center';
    lctx.fillText(isl.name, 128, 38);
    const labelTex = new THREE.CanvasTexture(labelCanvas);
    const labelMat = new THREE.SpriteMaterial({ map: labelTex, transparent: true });
    const label = new THREE.Sprite(labelMat);
    label.scale.set(8, 2, 1);
    label.position.set(x, 5, z);
    group.add(label);
  }

  // --- 船（异步加载 Trireme GLB 模型） ---
  let boatModel = null;
  loadModel('trireme').then(model => {
    boatModel = model;
    boatGroup.add(model);
    // 缩放到合适大小（世界图上船约 4 单位长）
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const s = 4 / Math.max(size.x, size.z);
    model.scale.setScalar(s);
    // 居中
    model.position.sub(box.getCenter(new THREE.Vector3()).multiplyScalar(s));
    model.position.y += 0.5;  // 抬离水面
  }).catch(e => console.warn('trireme load fail', e));

  const boatGroup = new THREE.Group();
  // 船身（程序化备份——模型加载失败时用）
  const hullGeo = new THREE.ConeGeometry(1.2, 4, 6);
  hullGeo.rotateX(Math.PI / 2);
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x8b6f47, roughness: 0.7 });
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = 0.5;
  boatGroup.add(hull);
  // 桅杆
  const mastGeo = new THREE.CylinderGeometry(0.1, 0.1, 3, 6);
  const mast = new THREE.Mesh(mastGeo, new THREE.MeshStandardMaterial({ color: 0x6b5237 }));
  mast.position.set(0, 2, 0);
  boatGroup.add(mast);
  // 帆
  const sailGeo = new THREE.PlaneGeometry(2, 2.5);
  const sailMat = new THREE.MeshStandardMaterial({
    color: 0xf0e6d2, side: THREE.DoubleSide, roughness: 0.8,
  });
  const sail = new THREE.Mesh(sailGeo, sailMat);
  sail.position.set(0.8, 2.2, 0);
  boatGroup.add(sail);
  boatGroup.position.set(0, 0, 0);
  boatGroup.castShadow = true;
  group.add(boatGroup);

  // --- 光照 ---
  const sunLight = new THREE.DirectionalLight(0xfff2d8, 1.4);
  sunLight.position.set(-30, 40, 30);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -50;
  sunLight.shadow.camera.right = 50;
  sunLight.shadow.camera.top = 50;
  sunLight.shadow.camera.bottom = -50;
  group.add(sunLight);
  const ambLight = new THREE.AmbientLight(0x8090a0, 0.5);
  group.add(ambLight);
  // 半球光：天空蓝 → 地面沙色，模拟环境散射
  const hemiLight = new THREE.HemisphereLight(0x9fc4e0, 0xc4a878, 0.6);
  group.add(hemiLight);

  // --- 雾效（远处海面渐隐到天蓝） ---
  scene.fog = new THREE.Fog(0x9fc4e0, 80, 200);

  // --- 状态 ---
  const boat = {
    x: 0, z: 0, yaw: 0, speed: 0,
    mesh: boatGroup, sail,
  };
  let windDir = Math.random() * Math.PI * 2;
  let windSpeed = 0.5 + Math.random() * 0.5;
  let currentScene = null;   // null=航行中, 否则=已进入某岛
  let nearestIsland = null;
  let nearestDist = Infinity;
  let seaEncTimer = 0;

  // --- 键盘输入 ---
  const keys = {};
  window.addEventListener('keydown', (e) => {
    keys[e.key.toLowerCase()] = true;
    if (e.key === ' ' && currentScene === null) {
      // 空格键靠岸（进入最近岛屿）
      if (nearestIsland && nearestDist < 12) {
        hooks.onArrive(nearestIsland.userData.island);
      }
    }
  });
  window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

  // --- 船位碰撞检测（与岛屿） ---
  function checkIslandProximity() {
    nearestIsland = null;
    nearestDist = Infinity;
    for (const mesh of islandMeshes) {
      const d = Math.hypot(boat.x - mesh.userData.baseX, boat.z - mesh.userData.baseZ);
      if (d < nearestDist) { nearestDist = d; nearestIsland = mesh; }
    }
  }

  // --- 海遇计时 ---
  function tickSeaEncounter(dt) {
    seaEncTimer += dt;
    if (seaEncTimer > 25 && Math.random() < 0.15) {
      seaEncTimer = 0;
      hooks.onSeaEncounter?.();
    }
  }

  // --- 更新 ---
  function update(dt, elapsed) {
    if (currentScene !== null) return;   // 在岛上时不更新航行

    // 船移动
    const forward = { x: Math.sin(boat.yaw), z: Math.cos(boat.yaw) };
    let thrust = 0;
    if (keys['w']) thrust = 1;
    if (keys['s']) thrust = -0.5;
    // 转向
    if (keys['a']) boat.yaw += dt * 1.5;
    if (keys['d']) boat.yaw -= dt * 1.5;

    // 风影响
    const windDot = Math.sin(windDir - boat.yaw);
    const windBoost = 1 + WIND_EFFECT * windDot * windSpeed;
    boat.speed = thrust * BOAT_SPEED * windBoost;
    boat.x += forward.x * boat.speed * dt;
    boat.z += forward.z * boat.speed * dt;

    // 边界
    boat.x = Math.max(-OCEAN_SIZE / 2 + 10, Math.min(OCEAN_SIZE / 2 - 10, boat.x));
    boat.z = Math.max(-OCEAN_SIZE / 2 + 10, Math.min(OCEAN_SIZE / 2 - 10, boat.z));

    // 更新船 mesh
    boat.mesh.position.set(boat.x, 0.5, boat.z);
    boat.mesh.rotation.y = boat.yaw;
    // 帆随风摆
    sail.rotation.y = windDir - boat.yaw + Math.sin(elapsed * 2) * 0.1;

    // 海面 shader uniform 更新（波浪/高光/相机位置）
    oceanUniforms.uTime.value = elapsed;
    oceanUniforms.uCamPos.value.copy(camera.position);

    // 岛屿碰撞
    checkIslandProximity();
    tickSeaEncounter(dt);

    // 相机跟随船
    const camDist = 18;
    const camHeight = 12;
    camera.position.set(
      boat.x - forward.x * camDist,
      camHeight,
      boat.z - forward.z * camDist,
    );
    camera.lookAt(boat.x, 1, boat.z);
  }

  function setArrived() { currentScene = 'arrived'; }
  function setSailing() { currentScene = null; }

  return {
    update,
    boat,
    get isSailing() { return currentScene === null; },
    get nearestIsland() { return nearestIsland?.userData.island || null; },
    get nearestDist() { return nearestDist; },
    setArrived, setSailing,
    dispose() { scene.remove(group); },
  };
}
