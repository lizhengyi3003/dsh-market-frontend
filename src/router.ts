import {createRouter, createWebHistory} from 'vue-router';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      component: () => import('./views/Market.vue'),
      meta: {title: '发现插件'},
    },
    {
      path: '/plugins/:id',
      component: () => import('./views/Detail.vue'),
      meta: {title: '插件详情'},
    },
    {
      path: '/compare',
      component: () => import('./views/Compare.vue'),
      meta: {title: '插件比较'},
    },
    {
      path: '/sync',
      component: () => import('./views/Sync.vue'),
      meta: {title: '同步中心'},
    },
    {
      path: '/cache',
      component: () => import('./views/Cache.vue'),
      meta: {title: '文件缓存'},
    },
    {
      path: '/assistant',
      component: () => import('./views/Assistant.vue'),
      meta: {title: 'AI 助手'},
    },
    {
      path: '/guide',
      component: () => import('./views/Guide.vue'),
      meta: {title: '接入指南'},
    },
    {
      path: '/account',
      component: () => import('./views/Account.vue'),
      meta: {title: '我的账户'},
    },
    {
      path: '/admin',
      component: () => import('./views/Admin.vue'),
      meta: {title: '管理控制台'},
    },
    {
      path: '/:pathMatch(.*)*',
      component: () => import('./views/NotFound.vue'),
      meta: {title: '页面不存在'},
    },
  ],
  scrollBehavior: (_to, _from, saved) => saved || {top: 0},
});
router.afterEach(to => {
  document.title = `${String(to.meta.title || '市场')} · 飞船 DSH Market`;
});
