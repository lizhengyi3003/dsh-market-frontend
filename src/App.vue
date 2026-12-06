<script setup lang="ts">
import {computed, onMounted, ref} from 'vue';
import {useRoute} from 'vue-router';
import {ArrowUpRight, Menu} from '@lucide/vue';
import {useSession} from './stores/session';
import {useIdentity} from './stores/identity';
import NavigationSidebar from './components/NavigationSidebar.vue';
import {useNavigationDrawer} from './composables/useNavigationDrawer';

const route = useRoute();
const session = useSession();
const identity = useIdentity();
const menu = ref(false);
const title = computed(() => route.meta.title || '发现插件');
const isAdminArea = computed(() => route.path.startsWith('/admin'));
useNavigationDrawer(menu);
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
    <NavigationSidebar v-model="menu" />
    <div class="main-shell" :inert="menu || undefined">
      <header class="topbar">
        <div class="breadcrumb">
          <button
            class="mobile-menu icon-button"
            aria-label="打开导航"
            aria-controls="site-navigation"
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
