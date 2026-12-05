<script setup lang="ts">
import {computed, onBeforeUnmount, ref, watch} from 'vue';
import {Mail, ShieldCheck} from 'lucide-vue-next';
import {api, errorMessage} from '../api/client';
const props = defineProps<{
  admin?: boolean;
  password?: string;
  available?: boolean;
}>();
const emit = defineEmits<{
  verified: [input: {email: string; challengeId: string; code: string}];
}>();
const email = ref(''),
  code = ref(''),
  challengeId = ref(''),
  error = ref(''),
  busy = ref(false),
  remaining = ref(0);
let timer: ReturnType<typeof setInterval> | undefined;
const normalized = computed(() => email.value.trim().toLowerCase());
watch(normalized, () => {
  challengeId.value = '';
  code.value = '';
});
async function send() {
  if (
    busy.value ||
    remaining.value ||
    !props.available ||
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
          purpose: props.admin ? 'admin' : 'user',
          ...(props.admin ? {password: props.password} : {}),
        }),
      },
    );
    challengeId.value = result.challengeId;
    remaining.value = result.retryAfter;
    clearInterval(timer);
    timer = setInterval(() => {
      if (remaining.value > 0) remaining.value--;
      else clearInterval(timer);
    }, 1000);
  } catch (e) {
    error.value = errorMessage(e);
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
onBeforeUnmount(() => clearInterval(timer));
</script>
<template>
  <form
    class="stack-form email-code-form"
    @submit.prevent="challengeId ? verify() : send()"
  >
    <label
      >邮箱地址<input
        v-model="email"
        :disabled="busy"
        type="email"
        autocomplete="email"
        placeholder="you@example.com"
        maxlength="254"
        required
    /></label>
    <div v-if="challengeId" class="success-message" role="status">
      <Mail :size="15" />验证码已发送，请检查收件箱和垃圾邮件。
    </div>
    <label v-if="challengeId"
      >邮箱验证码<input
        v-model="code"
        type="text"
        inputmode="numeric"
        autocomplete="one-time-code"
        pattern="[0-9]{6}"
        minlength="6"
        maxlength="6"
        placeholder="6 位数字"
        required
    /></label>
    <p v-if="error" class="error-message" role="alert">{{ error }}</p>
    <button
      v-if="!challengeId"
      class="button primary full-width"
      :disabled="busy || remaining > 0 || !available || (admin && !password)"
    >
      <Mail :size="16" />{{
        busy
          ? '正在发送…'
          : remaining
            ? `${remaining} 秒后可重新发送`
            : '获取邮箱验证码'
      }}
    </button>
    <template v-else>
      <button
        class="button primary full-width"
        :disabled="busy || code.length !== 6"
      >
        <ShieldCheck :size="16" />{{
          admin ? '验证并进入管理后台' : '验证并登录'
        }}
      </button>
      <button
        type="button"
        class="text-button"
        :disabled="busy || remaining > 0"
        @click="send"
      >
        {{ remaining ? `${remaining} 秒后可重新发送` : '重新发送验证码' }}
      </button>
    </template>
    <small class="muted"
      >验证码 10 分钟有效。{{
        admin
          ? '管理员登录同时验证密码和邮箱。'
          : '首次验证后自动创建普通用户账户。'
      }}</small
    >
  </form>
</template>
