import {defineConfig} from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue()],
  server: {proxy: {'/api': 'http://127.0.0.1:4301', '/marketplace.json': 'http://127.0.0.1:4301', '/npm': 'http://127.0.0.1:4301'}},
  build: {sourcemap: false},
});
