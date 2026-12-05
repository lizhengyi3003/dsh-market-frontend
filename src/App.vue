<script setup lang="ts">
import {computed, onMounted, ref} from 'vue';
import {useRoute} from 'vue-router';
import {
  ArrowUpRight,
  Boxes,
  CircleHelp,
  Database,
  CodeXml,
  LayoutGrid,
  Menu,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
  UserRound,
} from '@lucide/vue';
import {useSession} from './stores/session';
import {useIdentity} from './stores/identity';

const route = useRoute();
const session = useSession();
const identity = useIdentity();
const menu = ref(false);
const title = computed(() => route.meta.title || '发现插件');
const links = [
  {to: '/', label: '发现插件', icon: LayoutGrid},
  {to: '/sync', label: '同步中心', icon: RefreshCw},
  {to: '/cache', label: '文件缓存', icon: Database},
  {to: '/assistant', label: 'AI 助手', icon: Sparkles},
];
onMounted(() => {
  void session.check();
  void identity.check();
});
</script>

<template>
  <a class="skip-link" href="#main">跳转到内容</a>
  <div class="workspace">
    <Transition name="fade"
      ><div v-if="menu" class="sidebar-backdrop" @click="menu = false"></div
    ></Transition>
    <aside class="sidebar" :class="{open: menu}">
      <RouterLink to="/" class="brand" @click="menu = false"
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
      <div class="nav-label">WORKSPACE</div>
      <nav aria-label="主导航">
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
      <div class="sidebar-bottom">
        <RouterLink
          to="/account"
          class="nav-item"
          :class="{active: route.path === '/account'}"
          @click="menu = false"
          ><UserRound :size="19" /><span class="account-nav-label">{{
            identity.user?.email || '登录 / 注册'
          }}</span></RouterLink
        >
        <div class="sidebar-note">
          <ShieldCheck :size="19" /><strong>从来源，到本地。</strong>
          <p>目录可追溯，版本可核验。<br />为每一次发现保留依据。</p>
        </div>
        <RouterLink to="/admin" class="admin-link"
          ><span class="avatar">F</span
          ><span
            >Feichuan Market<small>{{
              session.authenticated ? '管理员已登录' : '公开浏览 · 管理员入口'
            }}</small></span
          ></RouterLink
        >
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
          ><span class="muted">工作空间</span
          ><span class="breadcrumb-slash">/</span><strong>{{ title }}</strong>
        </div>
        <div class="topbar-right">
          <span class="version-badge">DSH 0.2.2-rc.5</span
          ><a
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
