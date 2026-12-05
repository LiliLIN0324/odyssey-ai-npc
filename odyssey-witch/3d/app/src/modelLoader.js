// 模型加载器：从 public/assets/models/ 加载 GLB 模型
// 替代程序化几何体——真实模型而非瞎建
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const cache = {};

export function loadModel(name) {
  // name: 'trireme' → 'trireme.glb'
  const file = name.endsWith('.glb') ? name : name + '.glb';
  if (cache[file]) return cache[file];
  const promise = new Promise((resolve, reject) => {
    loader.load(
      '/assets/models/' + file,
      (gltf) => {
        const model = gltf.scene;
        model.name = file.replace('.glb', '');
        // 居中并缩放
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        model.position.sub(center);
        model.position.y -= box.min.y;  // 底部对齐 y=0
        cache[file] = model;
        resolve(model);
      },
      undefined,
      (err) => reject(err)
    );
  });
  cache[file] = promise;
  return promise;
}

// 批量加载
export async function loadModels(names) {
  const results = {};
  for (const name of names) {
    try { results[name] = await loadModel(name); } catch (e) { console.warn('load fail', name, e); }
  }
  return results;
}

// 缩放到指定高度
export function scaleToHeight(model, height) {
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const s = height / size.y;
  model.scale.setScalar(s);
  return model;
}
