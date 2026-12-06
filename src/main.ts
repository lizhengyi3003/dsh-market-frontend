import {createApp} from 'vue';
import {createPinia} from 'pinia';
import {VueQueryPlugin} from '@tanstack/vue-query';
import {queryClient} from './api/query-client';
import App from './App.vue';
import {router} from './router';
import './style.css';
import './components.css';
import './motion.css';

createApp(App)
  .use(createPinia())
  .use(router)
  .use(VueQueryPlugin, {queryClient})
  .mount('#app');
