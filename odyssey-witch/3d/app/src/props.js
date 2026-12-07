// props.js —— 道具落位与加载（P3 场景组装：Polyfork CC0 GLB）。
// 契约：public/assets/props.json 描述"哪个 glb 放在哪个坐标"；glb 缺失时静默跳过。
// 支持按场景分组：props=埃阿亚全局道具，scenes={aeolia:[...],suns:[...]} 各岛道具。
// 用法：createProps(scene, { onProgress }) 返回 { groups, stats, show(name), hide(), ready, update(dt) }。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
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

/* P7 性能终审：同组同几何同材质的道具 mesh 合并为一个 draw call（calls 预算红线）。
   合并前把各 mesh 的世界矩阵 bake 进 geometry；失败静默保留原样。 */
function mergeGroupMeshes(group, minCount = 2) {
  group.updateMatrixWorld(true);
  const buckets = new Map();
  group.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    if (o.geometry.morphAttributes || o.isInstancedMesh || o.skeleton) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (mats.length !== 1 || !mats[0]) return;
    // 同源文件 + 同材质才合并（不同 GLB 解析出的 geometry uuid 不同，不能按 uuid 凑桶）
    const key = (o.userData && o.userData.srcFile ? o.userData.srcFile : o.geometry.uuid) + '|' + mats[0].uuid;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(o);
  });
  let merged = 0;
  for (const meshes of buckets.values()) {
    if (meshes.length < minCount) continue;
    try {
      const geoms = meshes.map((m) => {
        const g = m.geometry.clone();
        g.applyMatrix4(m.matrixWorld);
        return g;
      });
      const mergedGeo = mergeGeometries(geoms, false);
      if (!mergedGeo) continue;
      const holder = new THREE.Mesh(mergedGeo, meshes[0].material);
      holder.castShadow = meshes.some((m) => m.castShadow);
      holder.receiveShadow = true;
      // x,z 已 bake 进 geometry；userData.merged 告知 show() 只补地形 y，不再平移
      holder.userData.merged = true;
      holder.userData.xz = meshes[0].userData.xz;
      for (const m of meshes) m.parent.remove(m);
      group.add(holder);
      merged++;
    } catch (e) { /* 合并失败保留原样 */ }
  }
  return merged;
}

async function loadSpecList(loader, specs, present, group, stats, onProgress) {
  const tasks = specs.map((spec) => (async () => {
    try {
      if (!present.has(spec.file)) return { spec, missing: true };
      const gltf = await loadGlb(loader, `assets/models/${spec.file}`);
      return { spec, gltf };
    } catch (e) { return { spec, error: e }; }
  })());
  const settled = await Promise.allSettled(tasks);
  let done = 0;
  for (const r of settled) {
    done += 1;
    if (onProgress) onProgress(done / specs.length, `道具 ${done}/${specs.length}`);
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
        node.userData.srcFile = spec.file;   // P7 合并分桶键（同文件同材质才合并）
        node.position.set(x, 0, z);          // P7：合并 bake 需要 x,z 提前就位（y 由 show() 补地形高度）
        node.rotation.y = spec.rotY || 0;
        node.scale.setScalar(spec.scale || 1);
        node.name = `prop:${spec.id}${i ? '#' + i : ''}`;
        // P7：mesh.userData 不继承 node——合并分桶与 show() 补 y 都要从 mesh 自身读
        node.traverse((o) => { if (o.isMesh) { o.userData.xz = [x, z]; o.userData.srcFile = spec.file; } });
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

export function createProps(scene, hooks = {}) {
  const { onProgress } = hooks;
  const stats = { loaded: 0, failed: [], missing: [], totalTris: 0 };
  const groups = {};   // sceneName → THREE.Group
  let ready = false;
  let mergedAeaea = 0;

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

    // 进度分母：全部道具规格数（props + scenes）——P7 加载进度条
    const totalSpecs = (manifest.props ? manifest.props.length : 0) +
      Object.values(manifest.scenes || {}).reduce((n, specs) => n + specs.length, 0);
    let loadedSpecs = 0;
    if (onProgress && totalSpecs > 0) onProgress(0, `道具 0/${totalSpecs}`);

    const loader = new GLTFLoader();

    // 全局道具（埃阿亚）
    if (manifest.props) {
      await loadSpecList(loader, manifest.props, present, groups.aeaea, stats,
        (p, label) => onProgress(loadedSpecs / totalSpecs + p / totalSpecs, label));
      mergedAeaea = mergeGroupMeshes(groups.aeaea);
    }

    // 按场景道具
    if (manifest.scenes) {
      for (const [sceneName, specs] of Object.entries(manifest.scenes)) {
        const g = new THREE.Group();
        g.visible = false;
        scene.add(g);
        groups[sceneName] = g;
        await loadSpecList(loader, specs, present, g, stats,
          (p, label) => onProgress(loadedSpecs / totalSpecs + p / totalSpecs, label));
        mergeGroupMeshes(g);
        loadedSpecs += specs.length;
      }
    }

    if (onProgress) onProgress(1, '装备就绪');
    ready = true;
    console.info(`[props] 接入完成：已加载 ${stats.loaded} / 待产出 ${stats.missing.length} / 失败 ${stats.failed.length}；三角面合计 ${stats.totalTris}；合并 draw call ${mergedAeaea} 组`);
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
            if (node.userData.merged) node.position.set(0, terrainHeight(x, z), 0);   // x,z 已 bake，只补 y
            else node.position.set(x, terrainHeight(x, z), z);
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
