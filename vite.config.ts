import {defineConfig, type ProxyOptions} from 'vite';
import vue from '@vitejs/plugin-vue';
import {cloudflare} from '@cloudflare/vite-plugin';

const apiTarget = process.env.VITE_API_TARGET || 'http://127.0.0.1:4311';
const apiOrigin = new URL(apiTarget).origin;
const proxy: ProxyOptions = {
  target: apiTarget,
  changeOrigin: true,
  configure(server) {
    server.on('proxyReq', request => {
      request.setHeader('Origin', apiOrigin);
    });
  },
};

export default defineConfig(({mode}) => ({
  plugins: mode === 'container' ? [vue()] : [vue(), cloudflare()],
  server: {
    proxy: {
      '/api': proxy,
      '/marketplace.json': proxy,
      '/npm': proxy,
    },
  },
  build: {sourcemap: false},
}));
