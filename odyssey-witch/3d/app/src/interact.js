// P5 · interact.js —— 交互点注册表 + 最近检测 + E 提示 + 采集/阅读/献祭/航渡。
// 多场景（扩内容）：createInteractions(scene, state, hooks, pointsSpec)——
//   pointsSpec 为 null → 埃阿亚默认点集（喀耳刻/玛草丛×3/石碑）；
//   pointsSpec 给定（冥界）→ 按 spec 建标记柱，type 决定 E 行为。
// 交互点：talk(开对话, nodeWhen 可按状态换节点) · gather(采集) · read(阅读) · offer(献祭) · travel(场景切换)。
// 资产未就绪时玛草丛/石碑用程序化低多边形兜底（P2 glb 就绪后由 props.json 覆盖坐标即可）。
import * as THREE from 'three';
import { PALETTE } from './palette.js';
import { terrainHeight } from './world.js';

/* 玛草丛位置（东草地两丛 + 西坡一丛；避开小屋坡顶与火堆） */
const HERB_SPOTS = [
  { x: -15.5, z: 11.5 },
  { x: 19.5, z: -13.0 },
  { x: -7.5, z: -19.5 },
];
const STELE_POS = { x: 23.5, z: -5.5 };     // 东侧高地

function markerMesh(type) {
  // 冥界交互点标记：细柱 + 顶环（talk 金 / offer 磷光 / travel 沙）
  const g = new THREE.Group();
  const col = type === 'offer' ? PALETTE.phosphor
    : type === 'travel' ? PALETTE.cliffLight : PALETTE.duskGold;
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.07, 1.1, 6),
    new THREE.MeshStandardMaterial({ color: col, roughness: 0.8, flatShading: true, emissive: col, emissiveIntensity: 0.25 }),
  );
  post.position.y = 0.55;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.4, 0.03, 6, 20),
    new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.7 }),
  );
  ring.rotation.x = Math.PI / 2; ring.position.y = 1.12;
  g.add(post, ring);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

/* ---------- DOM 提示条（模块级单例：切场景不重复建） ---------- */
const hint = document.createElement('div');
hint.id = 'interactHint';
hint.style.cssText = 'position:fixed;left:50%;bottom:14%;transform:translateX(-50%);z-index:20;display:none;' +
  'background:rgba(8,14,24,.78);color:#e8eef6;font:14px/1.4 "Segoe UI",system-ui;' +
  'padding:9px 18px;border-radius:999px;border:1px solid rgba(232,160,76,.55);letter-spacing:1px;' +
  'pointer-events:none;backdrop-filter:blur(2px)';
document.body.appendChild(hint);

export function createInteractions(scene, state, hooks, pointsSpec) {
  const root = new THREE.Group();   // 场景切换销毁根（全部交互网格挂这里）
  scene.add(root);

  /* ---------- 埃阿亚默认点集（无 spec 时） ---------- */
  let herbs = [];
  let stele = null;
  let points;
  if (!pointsSpec) {
    /* 玛草丛（InstancedMesh：每丛 7 叶，采后沉入地下渐隐） */
    const bladeGeo = new THREE.BoxGeometry(0.05, 0.42, 0.05);
    bladeGeo.translate(0, 0.21, 0);
    const bladeMat = new THREE.MeshStandardMaterial({ color: PALETTE.herbGreen, roughness: 0.95, flatShading: true });
    herbs = HERB_SPOTS.map((spot) => {
      const im = new THREE.InstancedMesh(bladeGeo, bladeMat, 7);
      im.castShadow = true;
      const dummy = new THREE.Object3D();
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + (spot.x % 1.7);
        dummy.position.set(spot.x + Math.cos(a) * 0.22, terrainHeight(spot.x, spot.z), spot.z + Math.sin(a) * 0.22);
        dummy.rotation.set((Math.sin(i * 2.3) * 0.16), a, 0);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
      im.userData.spot = spot;
      im.userData.gathered = false;
      im.userData.sink = 0;                    // 采集后下沉进度
      root.add(im);
      return im;
    });

    /* 石碑（程序化兜底：石座 + 刻字面） */
    stele = new THREE.Group();
    const stoneMat = new THREE.MeshStandardMaterial({ color: PALETTE.cliffDark, roughness: 0.95, flatShading: true });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.5, 0.22), stoneMat);
    slab.position.y = 0.75;
    stele.add(slab);
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.2, 0.06), new THREE.MeshStandardMaterial({ color: 0x8f7a5c, roughness: 0.9, flatShading: true }));
    face.position.set(0, 0.78, 0.13);
    stele.add(face);
    stele.position.set(STELE_POS.x, terrainHeight(STELE_POS.x, STELE_POS.z), STELE_POS.z);
    stele.rotation.y = -Math.PI * 0.15;
    stele.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    root.add(stele);

    points = [
      { id: 'circe', r: 3.2, label: 'E · 与喀耳刻交谈', type: 'talk', node: 'circe_root',
        pos: { x: 9.6, z: 9.9 }, mesh: null },
      { id: 'stele', r: 2.5, label: 'E · 端详石碑', type: 'read', node: 'tablet_read',
        pos: STELE_POS, mesh: stele },
      { id: 'dock', r: 3.0, label: 'E · 雇船渡冥河', type: 'travel', to: 'hades',
        pos: { x: 0, z: 54 }, mesh: null },
      { id: 'eastdock', r: 3.0, label: 'E · 雇船去太阳岛', type: 'travel', to: 'suns',
        pos: { x: 0, z: -54 }, mesh: null },
      { id: 'westerndock', r: 3.0, label: 'E · 雇船去风神岛', type: 'travel', to: 'aeolia',
        pos: { x: -54, z: 0 }, mesh: null },
      { id: 'northdock', r: 3.0, label: 'E · 雇船去塞壬海峡', type: 'travel', to: 'sirens',
        pos: { x: 0, z: -54 - 20 }, mesh: null },
    ];
    HERB_SPOTS.forEach((spot, i) => points.push({
      id: 'herb' + i, r: 2.0, label: 'E · 采集玛草', type: 'gather',
      pos: spot, mesh: herbs[i],
    }));
  } else {
    /* 冥界等场景：按 spec 建标记柱 */
    points = pointsSpec.map((p) => {
      const m = markerMesh(p.type);
      m.position.set(p.pos.x, terrainHeight(p.pos.x, p.pos.z), p.pos.z);
      root.add(m);
      return { ...p, mesh: m };
    });
  }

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
      ring.position.set(spot.x, terrainHeight(spot.x, spot.z) + 0.06, spot.z);
      ring.visible = true;
      root.add(ring);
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

  /* ---------- DOM 提示条（模块级单例，见文件上方） ---------- */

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

  /* E 触发：按 type 分发——采集落账；对话/阅读/献祭开节点；travel 切场景 */
  function tryInteract() {
    if (!active || hooks.isDialogueOpen()) return false;
    const p = active;
    if (p.type === 'gather') {
      if (gatherAt(p)) hooks.toast(`采了一株玛草。（背包：${state.herbs} 株）`);
      return true;
    }
    if (p.type === 'talk') {
      const node = typeof p.nodeWhen === 'function' ? p.nodeWhen(state) : p.node;
      hooks.openDialogue(node || 'circe_root');
      return true;
    }
    if (p.type === 'read') { hooks.openDialogue(p.node || 'tablet_read'); return true; }
    if (p.type === 'offer') { hooks.openDialogue(p.node || 'seer_offer'); return true; }
    if (p.type === 'travel') { if (hooks.onTravel) hooks.onTravel(p.to || 'aeaea'); return true; }
    return true;
  }

  return {
    update, tryInteract, points, herbs, stele, gatherAction, clearHighlight,
    get highlighted() { return rings.filter((r) => r.visible).length },
    dispose() { scene.remove(root); },
  };
}
