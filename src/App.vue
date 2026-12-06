<script setup lang="ts">
import {computed, onMounted, ref} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {
  ArrowUpRight,
  Boxes,
  CircleHelp,
  CodeXml,
  LayoutGrid,
  Menu,
  ClipboardList,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
  UserRound,
  Users,
} from '@lucide/vue';
import {useSession} from './stores/session';
import {useIdentity} from './stores/identity';
import {errorMessage} from './api/client';
import SidebarAccount from './components/SidebarAccount.vue';

const route = useRoute();
const router = useRouter();
const session = useSession();
const identity = useIdentity();
const menu = ref(false);
const leavingAdmin = ref(false);
const adminLogoutError = ref('');
const title = computed(() => route.meta.title || '发现插件');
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
onMounted(() => {
  void session.check();
  void identity.check();
});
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
  <a class="skip-link" href="#main">跳转到内容</a>
  <div class="workspace">
    <Transition name="fade"
      ><div v-if="menu" class="sidebar-backdrop" @click="menu = false"></div
    ></Transition>
    <aside class="sidebar" :class="{open: menu}">
      <RouterLink
        :to="
          isAdminArea
            ? session.authenticated
              ? '/admin'
              : '/admin/login'
            : '/'
        "
        class="brand"
        @click="menu = false"
        ><span class="brand-symbol"><Boxes :size="24" /></span
        ><span
          >DSH<span class="brand-sub">MARKET / 飞船</span></span
        ></RouterLink
      >
      <button
        class="mobile-close icon-button"
        aria-label="关闭导航"
        @click="menu = false"
      >
        <X :size="22" />
      </button>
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
        <div v-if="!isAdminArea" class="sidebar-note">
          <ShieldCheck :size="19" /><strong>从来源，到本地。</strong>
          <p>目录可追溯，版本可核验。<br />为每一次发现保留依据。</p>
        </div>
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
    <div class="main-shell">
      <header class="topbar">
        <div class="breadcrumb">
          <button
            class="mobile-menu icon-button"
            aria-label="打开导航"
            :aria-expanded="menu"
            @click="menu = true"
          >
            <Menu :size="22" /></button
          ><span class="muted">{{ isAdminArea ? '管理后台' : '市场' }}</span
          ><span class="breadcrumb-slash">/</span><strong>{{ title }}</strong>
        </div>
        <div class="topbar-right">
          <span class="version-badge">DSH 0.2.2-rc.5</span
          ><a
            v-if="!isAdminArea"
            href="/marketplace.json"
            target="_blank"
            rel="noopener noreferrer"
            class="text-link"
            >市场索引<ArrowUpRight :size="14"
          /></a>
        </div>
      </header>
      <main id="main" class="main-content">
        <RouterView v-slot="{Component}">
          <Transition name="page" mode="out-in">
            <div :key="route.path" class="route-page">
              <component :is="Component" />
            </div>
          </Transition>
        </RouterView>
      </main>
      <footer class="footer">
        <span>© {{ new Date().getFullYear() }} Feichuan · DSH Market</span
        ><span
          >AGPL-3.0-only
          <span class="footer-dot">·</span> 开放源码，持续发现</span
        >
      </footer>
    </div>
  </div>
</template>
