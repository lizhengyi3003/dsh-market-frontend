<script setup lang="ts">
import {computed, ref} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {
  ArrowUpRight,
  Boxes,
  CircleHelp,
  CodeXml,
  LayoutGrid,
  ClipboardList,
  RefreshCw,
  Settings,
  Sparkles,
  X,
  UserRound,
  Users,
} from '@lucide/vue';
import {useSession} from '../stores/session';
import {useIdentity} from '../stores/identity';
import {errorMessage} from '../api/client';
import SidebarAccount from './SidebarAccount.vue';

const route = useRoute();
const router = useRouter();
const session = useSession();
const identity = useIdentity();
const menu = defineModel<boolean>({required: true});
const leavingAdmin = ref(false);
const adminLogoutError = ref('');
const isAdminArea = computed(() => route.path.startsWith('/admin'));
const publicLinks = [
  {to: '/', label: '发现插件', icon: LayoutGrid},
  {to: '/status', label: '目录状态', icon: RefreshCw},
  {to: '/assistant', label: 'AI 助手', icon: Sparkles},
];
const adminLinks = computed(() =>
  session.authenticated
    ? [
        {to: '/admin', label: '管理概览', icon: LayoutGrid},
        ...(session.permissions.includes('users.manage')
          ? [{to: '/admin/users', label: '用户与权限', icon: Users}]
          : []),
        ...(session.permissions.includes('sources.manage')
          ? [{to: '/admin/sources', label: '来源配置', icon: Settings}]
          : []),
        ...(session.permissions.includes('sync.read')
          ? [{to: '/admin/sync', label: '同步任务', icon: RefreshCw}]
          : []),
        ...(session.permissions.includes('cache.read')
          ? [{to: '/admin/cache', label: '文件缓存', icon: ClipboardList}]
          : []),
        ...(session.permissions.includes('audit.read')
          ? [{to: '/admin/audit', label: '审计日志', icon: ClipboardList}]
          : []),
      ]
    : [],
);
const links = computed(() =>
  isAdminArea.value ? adminLinks.value : publicLinks,
);
async function leaveAdmin() {
  if (leavingAdmin.value) return;
  leavingAdmin.value = true;
  adminLogoutError.value = '';
  try {
    await session.logout();
    menu.value = false;
    await router.replace('/admin/login');
  } catch (error) {
    adminLogoutError.value = errorMessage(error);
  } finally {
    leavingAdmin.value = false;
  }
}
</script>
<template>
  <aside id="site-navigation" class="sidebar" :class="{open: menu}">
    <RouterLink
      :to="
        isAdminArea ? (session.authenticated ? '/admin' : '/admin/login') : '/'
      "
      class="brand"
      @click="menu = false"
      ><span class="brand-symbol"><Boxes :size="24" /></span
      ><span>DSH<span class="brand-sub">MARKET / 飞船</span></span></RouterLink
    >
    <button
      class="mobile-close icon-button"
      aria-label="关闭导航"
      @click="menu = false"
    >
      <X :size="22" />
    </button>
    <div class="sidebar-scroll">
      <div class="nav-label">
        {{ isAdminArea ? 'ADMINISTRATION' : 'DISCOVER' }}
      </div>
      <nav :aria-label="isAdminArea ? '管理导航' : '市场导航'">
        <RouterLink
          v-for="link in links"
          :key="link.to"
          :to="link.to"
          class="nav-item"
          :class="{
            active:
              link.to === '/'
                ? route.path === '/' ||
                  route.path.startsWith('/plugins') ||
                  route.path === '/compare'
                : route.path === link.to,
          }"
          @click="menu = false"
          ><component :is="link.icon" :size="19" /><span>{{ link.label }}</span
          ><span v-if="link.to === '/assistant'" class="nav-new"
            >AI</span
          ></RouterLink
        >
      </nav>
      <template v-if="!isAdminArea">
        <div class="sidebar-divider"></div>
        <div class="nav-label">RESOURCES</div>
        <RouterLink
          to="/guide"
          class="nav-item"
          :class="{active: route.path === '/guide'}"
          @click="menu = false"
          ><CircleHelp :size="19" />接入指南</RouterLink
        >
        <a
          class="nav-item"
          href="https://github.com/lizhengyi3003/dsh-market-frontend"
          target="_blank"
          rel="noopener noreferrer"
          ><CodeXml :size="19" />开源仓库<ArrowUpRight
            :size="15"
            class="nav-tail"
        /></a>
      </template>
    </div>
    <div class="sidebar-bottom">
      <RouterLink
        v-if="!isAdminArea"
        to="/account"
        class="nav-item"
        :class="{active: route.path === '/account'}"
        @click="menu = false"
        ><UserRound :size="19" /><span class="account-nav-label">{{
          identity.user?.email || '登录 / 注册'
        }}</span></RouterLink
      >
      <SidebarAccount
        v-if="session.authenticated && session.user"
        :email="session.user.email"
        :show-logout="isAdminArea"
        :busy="leavingAdmin"
        :error="adminLogoutError"
        @navigate="menu = false"
        @logout="leaveAdmin"
      />
    </div>
  </aside>
</template>
