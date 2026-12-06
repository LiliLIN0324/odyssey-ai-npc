// P7 · postfx.js —— 全屏后处理：vignette + 动态胶片颗粒（odyssey-visual.md「胶片质感」转译）。
// 管线：场景 → WebGLRenderTarget（线性）→ 全屏 quad（颗粒/vignette）→ 屏幕（colorspace_fragment 收尾）。
// 风险回退（HANDOFF §4-P7）：后处理拖帧 → 分辨率减半渲染再上采样（颗粒本来就是低频信号，视觉无损）。
import * as THREE from 'three';

export function createPostFX(renderer, scene, camera) {
  const params = {
    min: 1, max: 2,   // 分辨率倍率（拖帧时降到 0.5）
  };
  let scale = 1;
  const target = new THREE.WebGLRenderTarget(
    Math.floor(window.innerWidth * scale), Math.floor(window.innerHeight * scale),
    { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter },
  );

  const quadScene = new THREE.Scene();
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: null },
      uTime: { value: 0 },
      uGrain: { value: 0.05 },    // 颗粒强度（HANDOFF：0.03~0.06 随机帧抖动）
      uVig: { value: 0.55 },      // vignette 暗角强度
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform float uTime;
      uniform float uGrain;
      uniform float uVig;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      void main() {
        vec3 col = texture2D(tDiffuse, vUv).rgb;
        // vignette：四角压暗，中心保持
        float d = distance(vUv, vec2(0.5));
        col *= 1.0 - smoothstep(0.42, 0.95, d) * uVig;
        // 胶片颗粒：每帧随机（fract(uTime) 做帧抖动），亮度越高颗粒越淡（模拟胶片特性）
        float g = hash(vUv * vec2(1024.0, 1024.0) + fract(uTime) * 91.7) - 0.5;
        col += g * uGrain * (1.2 - dot(col, vec3(0.333)));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
    depthTest: false, depthWrite: false,
  }));
  quadScene.add(quad);

  let lastSceneStats = { triangles: 0, calls: 0 };

  function render(elapsed) {
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    lastSceneStats = { triangles: renderer.info.render.triangles, calls: renderer.info.render.calls };
    quad.material.uniforms.tDiffuse.value = target.texture;
    quad.material.uniforms.uTime.value = elapsed;
    renderer.setRenderTarget(null);
    renderer.render(quadScene, quadCam);
  }

  function resize(w, h) {
    target.setSize(Math.floor(w * scale), Math.floor(h * scale));
  }

  /* 拖帧回退：分辨率减半（颗粒低频，视觉无损） */
  function setHalfRes(on) { scale = on ? 0.5 : 1; resize(window.innerWidth, window.innerHeight); }

  return { render, resize, setHalfRes, get sceneStats() { return lastSceneStats; } };
}
