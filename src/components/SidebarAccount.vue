<script setup lang="ts">
import {LogOut, UserRound} from '@lucide/vue';

withDefaults(
  defineProps<{
    email: string;
    showLogout: boolean;
    busy?: boolean;
    error?: string;
  }>(),
  {busy: false, error: ''},
);
defineEmits<{navigate: []; logout: []}>();
</script>

<template>
  <div class="sidebar-account">
    <RouterLink
      to="/admin"
      class="sidebar-account-profile"
      @click="$emit('navigate')"
    >
      <span class="avatar" aria-hidden="true"><UserRound :size="17" /></span>
      <span class="sidebar-account-copy">
        <strong>{{ showLogout ? '管理账号' : '管理后台' }}</strong>
        <small :title="email">{{ email }}</small>
      </span>
    </RouterLink>
    <button
      v-if="showLogout"
      type="button"
      class="sidebar-account-exit"
      :disabled="busy"
      :aria-busy="busy"
      @click="$emit('logout')"
    >
      <LogOut :size="16" aria-hidden="true" />
      {{ busy ? '正在退出…' : '退出管理后台' }}
    </button>
    <p v-if="error && showLogout" class="sidebar-account-error" role="alert">
      {{ error }}
    </p>
  </div>
</template>
