// P5 · npc.js —— 喀耳刻：程序化低多边形女巫 + 待机搅药动画 + 面向玩家。
// 位置固定在小屋坡下坩埚旁（火堆 FIRE_POS=12,8 的西北侧）；玩家进入 6m 缓慢转向玩家。
// 零资产依赖（P2 角色 glb 就绪后可替换为加载件，接口不变）。
import * as THREE from 'three';
import { PALETTE } from './palette.js';
import { islandHeight } from './world.js';

const NPC_POS = { x: 9.6, z: 9.9 };        // 坩埚西北侧，面向火堆
const FACE_PLAYER_RANGE = 6;               // §4-P4 任务4：进入 6m 转向玩家

export function createNpc(scene) {
  const root = new THREE.Group();
  root.position.set(NPC_POS.x, islandHeight(NPC_POS.x, NPC_POS.z), NPC_POS.z);
  root.rotation.y = Math.PI * 0.75;        // 面向坩埚(东南)

  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...opts });

  /* —— 长袍（下宽上窄的锥台 + 裙摆波浪边） —— */
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.62, 1.5, 10), mat(PALETTE.circeRobe));
  robe.position.y = 0.78;
  root.add(robe);
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.09, 6, 12), mat(PALETTE.circeRobe));
  hem.rotation.x = Math.PI / 2; hem.position.y = 0.06;
  root.add(hem);

  /* —— 腰带 + 肩 —— */
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.31, 0.09, 10), mat(PALETTE.duskGold, { metalness: 0.3, roughness: 0.6 }));
  belt.position.y = 1.32;
  root.add(belt);
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.27, 8, 6), mat(PALETTE.circeRobe));
  shoulders.position.y = 1.44; shoulders.scale.set(1.2, 0.55, 0.85);
  root.add(shoulders);

  /* —— 头 + 长发（后垂一片 + 顶盖） —— */
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), mat(PALETTE.heroSkin));
  head.position.y = 1.62;
  root.add(head);
  const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.225, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), mat(PALETTE.circeHair));
  hairTop.position.set(0, 1.64, -0.02);
  root.add(hairTop);
  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.62, 0.09), mat(PALETTE.circeHair));
  hairBack.position.set(0, 1.28, -0.2);
  root.add(hairBack);

  /* —— 法杖（右肩后斜持，顶端金晶） —— */
  const staff = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.038, 1.9, 6), mat(PALETTE.circeStaff));
  staff.add(shaft);
  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 0), mat(PALETTE.duskGold, { metalness: 0.4, roughness: 0.4, emissive: 0x3a2408, emissiveIntensity: 0.55 }));
  orb.position.y = 1.02;
  staff.add(orb);
  staff.position.set(-0.42, 0.72, -0.28);
  staff.rotation.set(0.22, 0, 0.1);
  root.add(staff);

  /* —— 双臂（搅药动画：绕肩慢速画圈） —— */
  const armGeo = new THREE.BoxGeometry(0.1, 0.52, 0.11);
  const armL = new THREE.Mesh(armGeo, mat(PALETTE.circeRobe));
  armL.position.set(-0.32, 1.28, 0.05); armL.geometry.translate(0, -0.26, 0);
  const armR = new THREE.Mesh(armGeo, mat(PALETTE.circeRobe));
  armR.position.set(0.32, 1.28, 0.05); armR.geometry.translate(0, -0.26, 0);
  root.add(armL, armR);
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), mat(PALETTE.heroSkin));
  handL.position.set(-0.32, 1.0, 0.18);
  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), mat(PALETTE.heroSkin));
  handR.position.set(0.32, 1.0, 0.18);
  root.add(handL, handR);

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(root);

  let t = 0;
  const tmpDir = new THREE.Vector3();

  function update(dt, playerState) {
    t += dt;
    /* 待机呼吸 + 搅药：双臂慢速交替画圈（0.35 rad/s），袍摆微摆 */
    const stir = Math.sin(t * 0.7);
    armL.rotation.x = 0.55 + Math.sin(t * 0.7) * 0.5;
    armR.rotation.x = 0.55 + Math.sin(t * 0.7 + Math.PI) * 0.5;
    armL.rotation.z = 0.35 + stir * 0.12;
    armR.rotation.z = -0.35 - stir * 0.12;
    handL.position.set(-0.32 + Math.sin(t * 0.7) * 0.1, 0.98, 0.2 + Math.abs(Math.sin(t * 0.7)) * 0.14);
    handR.position.set(0.32 - Math.sin(t * 0.7) * 0.1, 0.98, 0.2 + Math.abs(Math.sin(t * 0.7 + Math.PI)) * 0.14);
    robe.rotation.z = Math.sin(t * 0.5) * 0.015;
    root.position.y = islandHeight(NPC_POS.x, NPC_POS.z) + Math.sin(t * 1.4) * 0.012;

    /* 面向玩家：距离 ≤6m 时缓慢转头（0.8 s⁻¹ 指数），离开则回正面向坩埚 */
    if (playerState) {
      tmpDir.set(playerState.x - NPC_POS.x, 0, playerState.z - NPC_POS.z);
      const d = tmpDir.length();
      if (d > 0.001 && d < FACE_PLAYER_RANGE) {
        const want = Math.atan2(tmpDir.x, tmpDir.z);
        let dy = want - root.rotation.y;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        root.rotation.y += dy * Math.min(1, 0.8 * dt);
      }
    }
  }

  return { update, root, position: NPC_POS };
}
