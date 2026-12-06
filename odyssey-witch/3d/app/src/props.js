// props.js —— 道具落位与加载（P3 场景组装：Polyfork CC0 GLB）。
// 契约：public/assets/props.json 描述"哪个 glb 放在哪个坐标"；glb 缺失时静默跳过。
// 支持按场景分组：props=埃阿亚全局道具，scenes={aeolia:[...],suns:[...]} 各岛道具。
// 用法：createProps(scene) 返回 { groups, stats, show(name), hide(), ready, update(dt) }。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { terrainHeight } from './world.js';

const MANIFEST_URL = 'assets/props.json';

function countTriangles(root) {
  let tris = 0;
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry;
    const pos = g.attributes && g.attributes.position;
    if (!pos) return;
    tris += g.index ? g.index.count / 3 : pos.count / 3;
  });
  return Math.round(tris);
}

function prepMesh(root, castShadow) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = !!castShadow;
    o.receiveShadow = true;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      if ('metalness' in m && m.metalness > 0.6) m.metalness = 0.05;
      if ('roughness' in m && m.roughness < 0.35) m.roughness = 0.8;
      m.envMapIntensity = 0;
    }
  });
}

const loadGlb = (loader, url) =>
  new Promise((resolve, reject) => loader.load(url, resolve, undefined, reject));

async function loadSpecList(loader, specs, present, group, stats) {
  const tasks = specs.map((spec) => (async () => {
    try {
      if (!present.has(spec.file)) return { spec, missing: true };
      const gltf = await loadGlb(loader, `assets/models/${spec.file}`);
      return { spec, gltf };
    } catch (e) { return { spec, error: e }; }
  })());
  const settled = await Promise.allSettled(tasks);
  for (const r of settled) {
    if (r.status === 'rejected') continue;
    const { spec, gltf, missing: isMissing, error } = r.value;
    if (error) { stats.failed.push({ id: spec.id, error: String((error && error.message) || error) }); continue; }
    if (isMissing) { stats.missing.push(spec.id); continue; }
    try {
      const tris = countTriangles(gltf.scene);
      const copies = 1 + (spec.repeat ? spec.repeat.length : 0);
      stats.loaded += 1;
      stats.totalTris += tris * copies;
      const spots = [[spec.pos[0], spec.pos[1]]].concat(spec.repeat || []);
      spots.forEach(([x, z], i) => {
        const node = i === 0 ? gltf.scene : gltf.scene.clone(true);
        prepMesh(node, spec.castShadow);
        node.userData.xz = [x, z];   // 存 xz，show() 时按当前地形重定位 y
        node.rotation.y = spec.rotY || 0;
        node.scale.setScalar(spec.scale || 1);
        node.name = `prop:${spec.id}${i ? '#' + i : ''}`;
        group.add(node);
      });
      if (spec.budgetTris && tris > spec.budgetTris) {
        console.warn(`[props] ${spec.id} 面数超预算：${tris} > ${spec.budgetTris}`);
      }
    } catch (e) {
      stats.failed.push({ id: spec.id, error: String((e && e.message) || e) });
    }
  }
}

export function createProps(scene) {
  const stats = { loaded: 0, failed: [], missing: [], totalTris: 0 };
  const groups = {};   // sceneName → THREE.Group
  let ready = false;

  // 埃阿亚全局道具组
  groups.aeaea = new THREE.Group();
  scene.add(groups.aeaea);

  run();

  async function run() {
    let manifest;
    try {
      const res = await fetch(MANIFEST_URL);
      if (!res.ok) throw new Error(`manifest ${res.status}`);
      manifest = await res.json();
    } catch (e) {
      console.warn('[props] 落位表不可用，跳过：', e.message);
      ready = true;
      return;
    }
    let present = new Set();
    try {
      const idxRes = await fetch('assets/present.json');
      if (idxRes.ok) present = new Set((await idxRes.json()).files || []);
    } catch (e) { /* present.json 缺失时逐个探测 */ }

    const loader = new GLTFLoader();

    // 全局道具（埃阿亚）
    if (manifest.props) await loadSpecList(loader, manifest.props, present, groups.aeaea, stats);

    // 按场景道具
    if (manifest.scenes) {
      for (const [sceneName, specs] of Object.entries(manifest.scenes)) {
        const g = new THREE.Group();
        g.visible = false;
        scene.add(g);
        groups[sceneName] = g;
        await loadSpecList(loader, specs, present, g, stats);
      }
    }

    ready = true;
    console.info(`[props] 接入完成：已加载 ${stats.loaded} / 待产出 ${stats.missing.length} / 失败 ${stats.failed.length}；三角面合计 ${stats.totalTris}`);
  }

  function show(name) {
    for (const key in groups) {
      const g = groups[key];
      g.visible = (key === name);
      if (key === name) {
        // 按当前活跃地形重定位 y（切场景后地形高度函数已切换）
        g.children.forEach((node) => {
          if (node.userData && node.userData.xz) {
            const [x, z] = node.userData.xz;
            node.position.set(x, terrainHeight(x, z), z);
          }
        });
      }
    }
  }
  function hide() {
    for (const key in groups) groups[key].visible = false;
  }

  return {
    groups, stats,
    get ready() { return ready; },
    show, hide,
    update() {},
  };
}
