import {createRouter, createWebHistory} from 'vue-router';
import {useSession} from './stores/session';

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
      redirect: '/status',
    },
    {
      path: '/cache',
      redirect: '/',
    },
    {
      path: '/status',
      component: () => import('./views/Status.vue'),
      meta: {title: '目录状态'},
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
      path: '/admin/login',
      component: () => import('./views/AdminLogin.vue'),
      meta: {title: '管理员登录'},
    },
    {
      path: '/admin',
      component: () => import('./views/AdminOverview.vue'),
      meta: {title: '管理概览', requiresAdmin: true},
    },
    {
      path: '/admin/users',
      component: () => import('./views/AdminUsers.vue'),
      meta: {
        title: '用户与权限',
        requiresAdmin: true,
        permission: 'users.manage',
      },
    },
    {
      path: '/admin/sources',
      component: () => import('./views/AdminSources.vue'),
      meta: {
        title: '来源配置',
        requiresAdmin: true,
        permission: 'sources.manage',
      },
    },
    {
      path: '/admin/sync',
      component: () => import('./views/Sync.vue'),
      meta: {title: '同步任务', requiresAdmin: true, permission: 'sync.read'},
    },
    {
      path: '/admin/cache',
      component: () => import('./views/Cache.vue'),
      meta: {title: '文件缓存', requiresAdmin: true, permission: 'cache.read'},
    },
    {
      path: '/admin/audit',
      component: () => import('./views/Audit.vue'),
      meta: {title: '审计日志', requiresAdmin: true, permission: 'audit.read'},
    },
    {
      path: '/:pathMatch(.*)*',
      component: () => import('./views/NotFound.vue'),
      meta: {title: '页面不存在'},
    },
  ],
  scrollBehavior: (to, from, saved) =>
    saved ||
    (to.path === from.path && to.hash === from.hash ? false : {top: 0}),
});
router.beforeEach(async to => {
  if (!to.meta.requiresAdmin) return true;
  const session = useSession();
  await session.check();
  if (!session.authenticated)
    return {path: '/admin/login', query: {redirect: to.fullPath}};
  const permission = to.meta.permission;
  if (
    typeof permission === 'string' &&
    !session.permissions.includes(permission)
  )
    return {path: '/admin'};
  return true;
});
router.afterEach(to => {
  document.title = `${String(to.meta.title || '市场')} · 飞船 DSH Market`;
});
