<script setup lang="ts">
import {useQuery} from '@tanstack/vue-query';
import {LogOut, Mail} from 'lucide-vue-next';
import {ref} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {api, errorMessage} from '../api/client';
import {useIdentity} from '../stores/identity';
import EmailCodeForm from '../components/EmailCodeForm.vue';
const identity = useIdentity();
const route = useRoute();
const router = useRouter();
const busy = ref(false),
  error = ref('');
const options = useQuery({
  queryKey: ['auth-options'],
  queryFn: () =>
    api<{emailAvailable: boolean; adminEmailRequired: boolean}>(
      '/auth/options',
    ),
});
async function login(input: {
  email: string;
  challengeId: string;
  code: string;
}) {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    await identity.login(input);
    if (route.query.redirect === '/assistant')
      await router.replace('/assistant');
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    busy.value = false;
  }
}
async function logout() {
  try {
    await identity.logout();
  } catch (e) {
    error.value = errorMessage(e);
  }
}
</script>
<template>
  <div class="page-heading">
    <div>
      <div class="eyebrow small">YOUR WORKSPACE</div>
      <h1>我的账户</h1>
      <p>使用邮箱验证码登录，第一次验证会自动完成注册。</p>
    </div>
  </div>
  <section class="panel login-panel">
    <span class="assistant-symbol"><Mail :size="28" /></span>
    <template v-if="identity.user"
      ><h2>{{ identity.user.email }}</h2>
      <p class="muted">
        邮箱已验证 ·
        {{ identity.user.role === 'admin' ? '管理员身份' : '普通用户' }}
      </p>
      <div class="row-actions">
        <RouterLink
          v-if="identity.user.role === 'admin'"
          to="/admin"
          class="button primary"
          >管理员登录</RouterLink
        ><button class="button secondary" @click="logout">
          <LogOut :size="15" />退出账户
        </button>
      </div>
      <p class="form-note">
        普通用户会话不提供同步、缓存或用户管理权限。
      </p></template
    >
    <template v-else
      ><h2>邮箱登录 / 注册</h2>
      <p class="muted">无需设置密码，也无需为公开浏览登录。</p>
      <p
        v-if="options.data.value && !options.data.value.emailAvailable"
        class="info-banner"
      >
        邮件服务尚未配置，请稍后再试。
      </p>
      <fieldset class="identity-fields" :disabled="busy">
        <EmailCodeForm
          :available="options.data.value?.emailAvailable"
          @verified="login"
        />
      </fieldset>
      <p v-if="busy" class="muted" role="status">正在验证…</p></template
    >
    <p v-if="error" class="error-message" role="alert">{{ error }}</p>
  </section>
</template>
