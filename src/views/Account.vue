<script setup lang="ts">
import {useQuery} from '@tanstack/vue-query';
import {LogOut, Mail, ShieldCheck} from 'lucide-vue-next';
import {nextTick, ref, watch} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {api, errorMessage} from '../api/client';
import {useIdentity} from '../stores/identity';
import EmailCodeForm from '../components/EmailCodeForm.vue';

type AccountMode = 'login' | 'register' | 'reset';
const identity = useIdentity();
const route = useRoute();
const router = useRouter();
const mode = ref<AccountMode>('login');
const email = ref('');
type LoginFormElement = {reportValidity(): boolean};
const loginForm = ref<LoginFormElement>();
const password = ref('');
const passwordConfirmation = ref('');
const busy = ref(false);
const error = ref('');
const notice = ref('');
const options = useQuery({
  queryKey: ['auth-options'],
  queryFn: () =>
    api<{
      emailAvailable: boolean;
      captchaAvailable: boolean;
      adminEmailRequired: boolean;
    }>('/auth/options'),
});

watch(mode, () => {
  password.value = '';
  passwordConfirmation.value = '';
  error.value = '';
  notice.value = '';
});

async function returnToRequestedPage() {
  if (route.query.redirect === '/assistant') await router.replace('/assistant');
}

async function login() {
  if (busy.value) return;
  if (!loginForm.value?.reportValidity()) return;
  busy.value = true;
  error.value = '';
  try {
    await identity.login(email.value.trim().toLowerCase(), password.value);
    await returnToRequestedPage();
  } catch (cause) {
    error.value = errorMessage(cause);
  } finally {
    busy.value = false;
  }
}

async function verifyCode(input: {
  email: string;
  challengeId: string;
  code: string;
}) {
  if (busy.value) return;
  if (password.value.length < 12) {
    error.value = '密码至少需要 12 个字符。';
    return;
  }
  if (password.value !== passwordConfirmation.value) {
    error.value = '两次输入的密码不一致。';
    return;
  }
  busy.value = true;
  error.value = '';
  notice.value = '';
  try {
    if (mode.value === 'register') {
      const result = await api<{
        user: {id: string; email: string; role: 'user' | 'admin'};
      }>('/identity/register', {
        method: 'POST',
        body: JSON.stringify({...input, password: password.value}),
      });
      identity.user = result.user;
      await returnToRequestedPage();
      return;
    }
    await api('/identity/password/reset', {
      method: 'POST',
      body: JSON.stringify({...input, password: password.value}),
    });
    mode.value = 'login';
    await nextTick();
    notice.value = '密码已重置，请使用新密码登录。';
  } catch (cause) {
    error.value = errorMessage(cause);
  } finally {
    busy.value = false;
  }
}

async function logout() {
  try {
    await identity.logout();
  } catch (cause) {
    error.value = errorMessage(cause);
  }
}
</script>

<template>
  <div class="page-heading">
    <div>
      <div class="eyebrow small">YOUR WORKSPACE</div>
      <h1>我的账户</h1>
      <p>使用邮箱和密码保护账户；AI 助手仅对已登录账户开放。</p>
    </div>
  </div>
  <section class="panel login-panel account-panel">
    <span class="assistant-symbol"><Mail :size="28" /></span>
    <template v-if="identity.user">
      <h2>{{ identity.user.email }}</h2>
      <p class="muted">
        邮箱已验证 ·
        {{
          identity.user.role === 'admin'
            ? '管理员'
            : identity.user.role === 'operator'
              ? '运营人员'
              : identity.user.role === 'auditor'
                ? '只读审计员'
                : '普通用户'
        }}
      </p>
      <div class="row-actions">
        <RouterLink
          v-if="['admin', 'operator', 'auditor'].includes(identity.user.role)"
          to="/admin"
          class="button primary"
          >进入管理后台</RouterLink
        >
        <button class="button secondary" @click="logout">
          <LogOut :size="15" />退出账户
        </button>
      </div>
      <p class="form-note">普通用户会话不提供同步、缓存或用户管理权限。</p>
    </template>
    <template v-else>
      <h2>
        {{
          mode === 'login'
            ? '邮箱密码登录'
            : mode === 'register'
              ? '创建账户'
              : '重置密码'
        }}
      </h2>
      <p class="muted account-intro">
        {{
          mode === 'login'
            ? '使用已验证邮箱和密码继续。'
            : mode === 'register'
              ? '邮箱验证通过后创建密码，密码至少 12 个字符。'
              : '通过邮箱验证码确认身份，再设置新密码。'
        }}
      </p>
      <p
        v-if="options.data.value && !options.data.value.emailAvailable"
        class="info-banner"
      >
        邮件服务尚未配置，请稍后再试。
      </p>
      <p v-if="notice" class="success-message" role="status">
        <ShieldCheck :size="15" />{{ notice }}
      </p>
      <template v-if="mode === 'login'">
        <form ref="loginForm" class="stack-form" @submit.prevent="login">
          <label class="form-field">
            邮箱地址
            <input
              v-model="email"
              name="email"
              type="email"
              autocomplete="username"
              maxlength="254"
              placeholder="you@example.com"
              required
              :disabled="busy"
            />
          </label>
          <label class="form-field">
            密码
            <input
              v-model="password"
              type="password"
              autocomplete="current-password"
              minlength="1"
              maxlength="128"
              required
              :disabled="busy"
            />
          </label>
          <p v-if="error" class="error-message" role="alert">{{ error }}</p>
          <button class="button primary full-width" :disabled="busy">
            {{ busy ? '正在登录…' : '登录' }}
          </button>
        </form>
        <div class="account-actions">
          <button class="text-button" @click="mode = 'register'">
            创建账户
          </button>
          <button class="text-button" @click="mode = 'reset'">
            忘记密码？
          </button>
        </div>
      </template>
      <template v-else>
        <fieldset class="identity-fields" :disabled="busy">
          <div class="stack-form account-password-fields">
            <label class="form-field">
              {{ mode === 'register' ? '设置密码' : '新密码' }}
              <input
                v-model="password"
                type="password"
                autocomplete="new-password"
                minlength="12"
                maxlength="128"
                required
              />
            </label>
            <label class="form-field">
              {{ mode === 'register' ? '确认密码' : '确认新密码' }}
              <input
                v-model="passwordConfirmation"
                type="password"
                autocomplete="new-password"
                minlength="12"
                maxlength="128"
                required
              />
            </label>
            <EmailCodeForm
              :key="mode"
              :purpose="mode === 'register' ? 'register' : 'reset'"
              :available="options.data.value?.emailAvailable"
              :captcha-available="options.data.value?.captchaAvailable"
              @verified="verifyCode"
            />
          </div>
        </fieldset>
        <p v-if="error" class="error-message" role="alert">{{ error }}</p>
        <button class="text-button account-back" @click="mode = 'login'">
          返回登录
        </button>
      </template>
    </template>
    <p v-if="identity.user" class="error-message" role="alert">{{ error }}</p>
  </section>
</template>
