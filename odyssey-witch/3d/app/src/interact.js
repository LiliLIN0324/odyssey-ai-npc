// P5 · interact.js —— 交互点注册表 + 最近检测 + E 提示 + 采集/阅读。
// 交互点：喀耳刻(对话, r=3.2m) · 玛草丛×3(采集, r=2m) · 石碑(阅读, r=2.5m)。
// 资产未就绪时玛草丛/石碑用程序化低多边形兜底（P2 glb 就绪后由 props.json 覆盖坐标即可）。
import * as THREE from 'three';
import { PALETTE } from './palette.js';
import { islandHeight } from './world.js';

/* 玛草丛位置（东草地两丛 + 西坡一丛；避开小屋坡顶与火堆） */
const HERB_SPOTS = [
  { x: -15.5, z: 11.5 },
  { x: 19.5, z: -13.0 },
  { x: -7.5, z: -19.5 },
];
const STELE_POS = { x: 23.5, z: -5.5 };     // 东侧高地

export function createInteractions(scene, state, hooks) {
  /* ---------- 玛草丛（InstancedMesh：每丛 7 叶，采后沉入地下渐隐） ---------- */
  const bladeGeo = new THREE.BoxGeometry(0.05, 0.42, 0.05);
  bladeGeo.translate(0, 0.21, 0);
  const bladeMat = new THREE.MeshStandardMaterial({ color: PALETTE.herbGreen, roughness: 0.95, flatShading: true });
  const herbs = HERB_SPOTS.map((spot) => {
    const im = new THREE.InstancedMesh(bladeGeo, bladeMat, 7);
    im.castShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + (spot.x % 1.7);
      dummy.position.set(spot.x + Math.cos(a) * 0.22, islandHeight(spot.x, spot.z), spot.z + Math.sin(a) * 0.22);
      dummy.rotation.set((Math.sin(i * 2.3) * 0.16), a, 0);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
    im.userData.spot = spot;
    im.userData.gathered = false;
    im.userData.sink = 0;                    // 采集后下沉进度
    scene.add(im);
    return im;
  });

  /* ---------- 石碑（的程序化兜底：石座 + 刻字面） ---------- */
  const stele = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: PALETTE.cliffDark, roughness: 0.95, flatShading: true });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.5, 0.22), stoneMat);
  slab.position.y = 0.75;
  stele.add(slab);
  const face = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.2, 0.06), new THREE.MeshStandardMaterial({ color: 0x8f7a5c, roughness: 0.9, flatShading: true }));
  face.position.set(0, 0.78, 0.13);
  stele.add(face);
  stele.position.set(STELE_POS.x, islandHeight(STELE_POS.x, STELE_POS.z), STELE_POS.z);
  stele.rotation.y = -Math.PI * 0.15;
  stele.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(stele);

  /* ---------- 交互注册表 ---------- */
  const points = [
    { id: 'circe', r: 3.2, label: 'E · 与喀耳刻交谈', type: 'talk',
      pos: { x: 9.6, z: 9.9 }, mesh: null },
    { id: 'stele', r: 2.5, label: 'E · 端详石碑', type: 'read',
      pos: STELE_POS, mesh: stele },
  ];
  HERB_SPOTS.forEach((spot, i) => points.push({
    id: 'herb' + i, r: 2.0, label: 'E · 采集玛草', type: 'gather',
    pos: spot, mesh: herbs[i],
  }));

  /* ---------- 采集高亮（P6 意图接入：gather 引导的金光圈） ---------- */
  const ringGeo = new THREE.TorusGeometry(0.55, 0.045, 6, 24);
  const ringMat = new THREE.MeshBasicMaterial({ color: PALETTE.duskGold, transparent: true, opacity: 0.85 });
  const rings = [];
  let highlightUntil = 0;

  function clearHighlight() {
    for (const r of rings) r.visible = false;
  }

  function highlightSpots(spots) {
    clearHighlight();
    for (const spot of spots) {
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(spot.x, islandHeight(spot.x, spot.z) + 0.06, spot.z);
      ring.visible = true;
      scene.add(ring);
      rings.push(ring);
    }
    highlightUntil = performance.now() + 12000;
  }

  /* E 键采集（与 tryInteract 同款落账） */
  function gatherAt(p) {
    if (state.herbsGathered && state.herbsGathered.includes(p.id)) return false;
    state.herbs = (state.herbs || 0) + 1;
    state.herbsGathered = state.herbsGathered || [];
    state.herbsGathered.push(p.id);
    p.mesh.userData.gathered = true;
    return true;
  }

  /* P6 意图接入：gather 动作——就近采集，不足的高亮引导（不瞬移玩家） */
  function gatherAction(count) {
    const want = Math.max(1, count || 1);
    const player = hooks.playerState();
    const gatheredPoints = points.filter((p) => p.type === 'gather');
    const remaining = gatheredPoints.filter((p) => !(state.herbsGathered || []).includes(p.id));
    if (!remaining.length) return { gathered: 0, highlighted: 0 };

    let gathered = 0;
    for (const p of remaining) {
      if (gathered >= want) break;
      const d = Math.hypot(player.x - p.pos.x, player.z - p.pos.z);
      if (d <= p.r && gatherAt(p)) gathered += 1;
    }
    const left = remaining.filter((p) => !(state.herbsGathered || []).includes(p.id));
    if (gathered < want && left.length) highlightSpots(left.map((p) => p.pos));
    else clearHighlight();
    return { gathered, highlighted: left.length };
  }

  /* ---------- DOM 提示条（单例，复用） ---------- */
  const hint = document.createElement('div');
  hint.id = 'interactHint';
  hint.style.cssText = 'position:fixed;left:50%;bottom:14%;transform:translateX(-50%);z-index:20;display:none;' +
    'background:rgba(8,14,24,.78);color:#e8eef6;font:14px/1.4 "Segoe UI",system-ui;' +
    'padding:9px 18px;border-radius:999px;border:1px solid rgba(232,160,76,.55);letter-spacing:1px;' +
    'pointer-events:none;backdrop-filter:blur(2px)';
  document.body.appendChild(hint);

  let active = null;
  let selfTime = 0;   // 高亮脉冲用（与主循环同源的时钟）

  function update(dt, playerState) {
    selfTime += dt;
    /* 玛草丛采集动画：采过的丛下沉渐隐 */
    for (const im of herbs) {
      if (im.userData.gathered && im.userData.sink < 1) {
        im.userData.sink = Math.min(1, im.userData.sink + dt * 1.6);
        im.position.y = -im.userData.sink * 0.5;
        im.scale.setScalar(1 - im.userData.sink * 0.55);
      }
    }
    /* 采集高亮脉冲（P6） */
    if (rings.length && performance.now() < highlightUntil) {
      const pulse = 1 + Math.sin(selfTime * 3.2) * 0.08;
      for (const r of rings) { r.scale.setScalar(pulse); r.material.opacity = 0.6 + Math.sin(selfTime * 3.2) * 0.25; }
    } else if (rings.length && performance.now() >= highlightUntil) {
      clearHighlight();
    }
    /* 最近点检测（对话/阅读优先于采集：同距离时先 NPC） */
    if (hooks.isDialogueOpen()) { active = null; hint.style.display = 'none'; return; }
    let best = null, bd = Infinity;
    for (const p of points) {
      const d = Math.hypot(playerState.x - p.pos.x, playerState.z - p.pos.z);
      if (d < p.r && d < bd) {
        if (!best || (best.type === 'gather' && p.type !== 'gather')) { best = p; bd = d; }
        else { best = p; bd = d; }
      }
    }
    active = best;
    if (best) {
      hint.textContent = best.label;
      hint.style.display = 'block';
    } else hint.style.display = 'none';
  }

  /* E 触发：采集落账；对话/阅读交给 hooks 打开对话节点 */
  function tryInteract() {
    if (!active || hooks.isDialogueOpen()) return false;
    const p = active;
    if (p.type === 'gather') {
      if (gatherAt(p)) hooks.toast(`采了一株玛草。（背包：${state.herbs} 株）`);
      return true;
    }
    if (p.type === 'talk') hooks.openDialogue('circe_root');
    if (p.type === 'read') hooks.openDialogue('tablet_read');
    return true;
  }

  return {
    update, tryInteract, points, herbs, stele, gatherAction, clearHighlight,
    get highlighted() { return rings.filter((r) => r.visible).length },
  };
}
