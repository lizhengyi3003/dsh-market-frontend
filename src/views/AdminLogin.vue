<script setup lang="ts">
import {onMounted, ref} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {useQuery} from '@tanstack/vue-query';
import {ArrowLeft, LockKeyhole, ShieldCheck} from '@lucide/vue';
import {api, errorMessage} from '../api/client';
import {useSession} from '../stores/session';
import EmailCodeForm from '../components/EmailCodeForm.vue';
import PasswordInput from '../components/PasswordInput.vue';
const session = useSession();
const route = useRoute();
const router = useRouter();
const password = ref('');
const busy = ref(false);
const error = ref('');
const options = useQuery({
  queryKey: ['auth-options'],
  queryFn: () =>
    api<{emailAvailable: boolean; captchaAvailable: boolean}>('/auth/options'),
});
onMounted(async () => {
  await session.check();
  if (session.authenticated) await router.replace('/admin');
});
async function login(verification?: {
  email: string;
  challengeId: string;
  code: string;
}) {
  busy.value = true;
  error.value = '';
  try {
    await session.login(verification?.email, password.value, verification);
    password.value = '';
    const redirect = String(route.query.redirect || '/admin');
    await router.replace(
      /^\/admin(?:[/?#]|$)/.test(redirect) ? redirect : '/admin',
    );
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <div class="page-heading">
    <div>
      <div class="eyebrow small">ADMINISTRATION</div>
      <h1>进入管理后台</h1>
      <p>管理员身份与市场账号绑定，登录后按权限访问管理工具。</p>
      <RouterLink class="button secondary" to="/">
        <ArrowLeft :size="16" />返回首页
      </RouterLink>
    </div>
    <ShieldCheck :size="34" class="accent-icon" />
  </div>
  <section v-if="!session.authenticated" class="panel login-panel">
    <span class="assistant-symbol"><LockKeyhole :size="28" /></span>
    <h2>管理员登录</h2>
    <p class="muted">
      使用已由服务器端创建的管理员账号、密码和邮箱验证码登录。
    </p>
    <fieldset class="identity-fields" :disabled="busy">
      <EmailCodeForm
        admin
        :password="password"
        :available="options.data.value?.emailAvailable ?? false"
        :captcha-available="options.data.value?.captchaAvailable ?? false"
        @verified="login"
        ><template #after-email>
          <PasswordInput
            v-model="password"
            label="管理员账号密码"
            autocomplete="current-password"
            :maxlength="300"
            placeholder="输入管理员密码"
            required
          />
          <p v-if="error" class="error-message" role="alert">
            {{ error }}
          </p>
        </template></EmailCodeForm
      >
    </fieldset>
    <p class="form-note">使用 HttpOnly 会话 Cookie · 管理权限有效期 8 小时</p>
  </section>
  <section v-else class="panel" role="status">正在确认管理会话…</section>
</template>
