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

  // --- 海洋 ---
  const oceanGeo = new THREE.PlaneGeometry(OCEAN_SIZE, OCEAN_SIZE, 64, 64);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.MeshStandardMaterial({
    color: PALETTE.oceanMid, roughness: 0.6, metalness: 0.1,
    transparent: true, opacity: 0.85,
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.receiveShadow = true;
  group.add(ocean);

  // 海面波纹（顶点动画）
  const oceanPos = oceanGeo.attributes.position;
  const oceanOrig = new Float32Array(oceanPos.array);

  // --- 岛屿标记（每个岛一个矮圆柱 + 标签） ---
  const islandMeshes = [];
  const ISLAND_SCALE = 3;   // 世界图上的岛比实际场景小
  for (const isl of ISLANDS_3D) {
    const x = (isl.gx - 27) * 8;   // 网格坐标 → 世界坐标（居中）
    const z = (isl.gy - 12) * 8;
    const r = 4 + Math.random() * 2;
    const geo = new THREE.CylinderGeometry(r, r * 1.2, 2.5, 12);
    const mat = new THREE.MeshStandardMaterial({
      color: isl.open ? PALETTE.grassMain : 0x4a5a6a,
      roughness: 0.8,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 1.2, z);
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
  const sunLight = new THREE.DirectionalLight(0xfff2d8, 1.2);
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

    // 海面波纹
    for (let i = 0; i < oceanPos.count; i++) {
      const ox = oceanOrig[i * 3];
      const oz = oceanOrig[i * 3 + 2];
      oceanPos.setY(i, Math.sin((ox + boat.x) * 0.05 + elapsed * 1.5) * 0.3 +
                      Math.cos((oz + boat.z) * 0.05 + elapsed * 1.2) * 0.2);
    }
    oceanPos.needsUpdate = true;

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
