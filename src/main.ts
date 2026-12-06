import {createApp} from 'vue';
import {createPinia} from 'pinia';
import {VueQueryPlugin} from '@tanstack/vue-query';
import App from './App.vue';
import {router} from './router';
import './style.css';
import './components.css';
import './motion.css';

createApp(App)
  .use(createPinia())
  .use(router)
  .use(VueQueryPlugin, {
    queryClientConfig: {
      defaultOptions: {
        queries: {retry: 1, staleTime: 15000, refetchOnWindowFocus: false},
      },
    },
  })
  .mount('#app');
