<script setup lang="ts">
import {computed, onBeforeUnmount, ref, watch} from 'vue';
import {Mail, ShieldCheck} from '@lucide/vue';
import {api, errorMessage} from '../api/client';
import BehaviorCaptcha from './BehaviorCaptcha.vue';

const props = defineProps<{
  admin?: boolean;
  password?: string;
  available?: boolean;
  captchaAvailable?: boolean;
  purpose?: 'register' | 'reset';
}>();
const emit = defineEmits<{
  verified: [input: {email: string; challengeId: string; code: string}];
}>();
const email = ref('');
const code = ref('');
const challengeId = ref('');
const captchaKey = ref('');
const error = ref('');
const busy = ref(false);
const remaining = ref(0);
let timer: ReturnType<typeof setInterval> | undefined;
const normalized = computed(() => email.value.trim().toLowerCase());
const emailValid = computed(() =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized.value),
);

watch(normalized, () => {
  challengeId.value = '';
  captchaKey.value = '';
  code.value = '';
  error.value = '';
});
watch(captchaKey, key => {
  if (key) void send(key);
});

async function send(key: string) {
  if (
    busy.value ||
    remaining.value ||
    !props.available ||
    !emailValid.value ||
    (props.admin && !props.password)
  )
    return;
  busy.value = true;
  error.value = '';
  try {
    const result = await api<{challengeId: string; retryAfter: number}>(
      '/identity/codes',
      {
        method: 'POST',
        body: JSON.stringify({
          email: normalized.value,
          purpose: props.admin ? 'admin' : (props.purpose ?? 'register'),
          captchaKey: key,
          ...(props.admin ? {password: props.password} : {}),
        }),
      },
    );
    challengeId.value = result.challengeId;
    captchaKey.value = '';
    remaining.value = result.retryAfter;
    clearInterval(timer);
    timer = setInterval(() => {
      if (remaining.value > 0) remaining.value--;
      else clearInterval(timer);
    }, 1000);
  } catch (cause) {
    captchaKey.value = '';
    error.value = errorMessage(cause);
  } finally {
    busy.value = false;
  }
}

function verify() {
  emit('verified', {
    email: normalized.value,
    challengeId: challengeId.value,
    code: code.value,
  });
}

function requestAnotherCode() {
  if (busy.value || remaining.value) return;
  challengeId.value = '';
  captchaKey.value = '';
  code.value = '';
  error.value = '';
}

onBeforeUnmount(() => clearInterval(timer));
</script>

<template>
  <form
    class="stack-form email-code-form"
    @submit.prevent="challengeId ? verify() : undefined"
  >
    <label class="form-field">
      邮箱地址
      <input
        v-model="email"
        :disabled="busy"
        type="email"
        autocomplete="email"
        placeholder="you@example.com"
        maxlength="254"
        required
      />
    </label>
    <slot name="after-email" />
    <template v-if="!challengeId">
      <BehaviorCaptcha
        v-model="captchaKey"
        :disabled="
          busy ||
          remaining > 0 ||
          !emailValid ||
          !available ||
          !captchaAvailable ||
          (admin && !password)
        "
      />
      <p v-if="error" class="error-message" role="alert">{{ error }}</p>
      <p v-if="!captchaAvailable" class="info-banner" role="status">
        通用安全验证暂不可用，请稍后再试。
      </p>
      <small class="muted">
        {{
          admin && !password
            ? '先填写邮箱地址和密码，再完成安全验证。'
            : `验证通过后会发送${admin ? '管理员登录' : purpose === 'reset' ? '密码重置' : '注册'}验证码，十分钟内有效。`
        }}
      </small>
    </template>
    <template v-else>
      <div class="success-message" role="status">
        <Mail :size="15" />验证码已发送，请检查收件箱和垃圾邮件。
      </div>
      <label class="form-field">
        邮箱验证码
        <input
          v-model="code"
          type="text"
          inputmode="numeric"
          autocomplete="one-time-code"
          pattern="[0-9]{6}"
          minlength="6"
          maxlength="6"
          placeholder="6 位数字"
          required
        />
      </label>
      <p v-if="error" class="error-message" role="alert">{{ error }}</p>
      <button
        class="button primary full-width"
        :disabled="busy || code.length !== 6"
      >
        <ShieldCheck :size="16" />
        {{ admin ? '验证并进入管理后台' : '验证邮箱并继续' }}
      </button>
      <button
        type="button"
        class="text-button"
        :disabled="busy || remaining > 0"
        @click="requestAnotherCode"
      >
        {{ remaining ? `${remaining} 秒后可重新验证` : '重新获取验证码' }}
      </button>
      <small class="muted"
        >验证码只能使用一次。{{ admin ? '管理员登录仍需要密码。' : '' }}</small
      >
    </template>
  </form>
</template>
