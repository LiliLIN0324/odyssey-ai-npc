import { defineConfig } from 'vite';

// base 相对化:构建产物可放在任意静态子路径下托管(见 HANDOFF.md P0 决策记录)
export default defineConfig({
  base: './',
  server: {
    port: 5173,
    // P6：dev 把 /intent 代理到本地意图代理 :8731（§4-P6 风险：跨域 → vite proxy）
    proxy: {
      '/intent': 'http://127.0.0.1:8731',
      '/validate': 'http://127.0.0.1:8731',
    },
  },
});
