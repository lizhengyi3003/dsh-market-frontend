<script setup lang="ts">
import {ref} from 'vue';
import {useQueryClient} from '@tanstack/vue-query';
import {LockKeyhole, LogOut, Plus, ShieldCheck} from 'lucide-vue-next';
import {useSession} from '../stores/session';
import {api, errorMessage} from '../api/client';
const session = useSession(),
  client = useQueryClient();
const password = ref(''),
  busy = ref(false),
  error = ref(''),
  success = ref('');
const source = ref({
  name: '',
  url: '',
  kind: 'index',
  maxEntries: 300,
  priority: 100,
});
async function login() {
  busy.value = true;
  error.value = '';
  try {
    await session.login(password.value);
    password.value = '';
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    busy.value = false;
  }
}
async function add() {
  busy.value = true;
  error.value = '';
  success.value = '';
  try {
    await api('/sources', {method: 'POST', body: JSON.stringify(source.value)});
    success.value = '来源已创建，可前往同步中心开始同步。';
    await client.invalidateQueries({queryKey: ['sources']});
    source.value.name = '';
    source.value.url = '';
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    busy.value = false;
  }
}
async function logout() {
  error.value = '';
  try {
    await session.logout();
  } catch (e) {
    error.value = errorMessage(e);
  }
}
</script>
<template>
  <div class="page-heading">
    <div>
      <div class="eyebrow small">ADMINISTRATION</div>
      <h1>管理控制台</h1>
      <p>管理真实来源与更新任务，让公开目录保持可靠。</p>
    </div>
    <ShieldCheck :size="34" class="accent-icon" />
  </div>
  <section v-if="!session.authenticated" class="panel login-panel">
    <span class="assistant-symbol"><LockKeyhole :size="28" /></span>
    <h2>管理员登录</h2>
    <p class="muted">
      市场和检索无需登录。同步、来源管理和缓存操作需要管理员权限。
    </p>
    <form class="stack-form" @submit.prevent="login">
      <label
        >管理员密码<input
          v-model="password"
          type="password"
          autocomplete="current-password"
          required
          maxlength="300"
          placeholder="输入部署时配置的管理员密码"
      /></label>
      <p v-if="error" class="error-message" role="alert">
        {{ error }}
      </p>
      <button class="button primary full-width" :disabled="busy">
        {{ busy ? '正在验证…' : '登录控制台' }}
      </button>
    </form>
    <p class="form-note">使用 HttpOnly 会话 Cookie · 会话有效期 8 小时</p>
  </section>
  <template v-else>
    <div class="info-banner">
      <ShieldCheck :size="20" /><span
        >已登录。现在可以管理来源、发起同步和缓存安装文件。</span
      ><button class="text-button" @click="logout">
        <LogOut :size="15" />退出登录
      </button>
    </div>
    <div class="row-actions">
      <RouterLink to="/sync" class="button primary">前往同步中心</RouterLink
      ><RouterLink to="/cache" class="button secondary"
        >管理文件缓存</RouterLink
      >
    </div>
    <section class="panel source-form">
      <h2><Plus :size="19" />添加真实来源</h2>
      <p class="muted">
        支持 DSH format 1 索引和公开 npm
        packument。域名必须位于服务端允许列表中。
      </p>
      <form class="stack-form" @submit.prevent="add">
        <label
          >来源名称<input
            v-model="source.name"
            required
            minlength="2"
            maxlength="100"
            placeholder="例如：团队公开插件索引" /></label
        ><label
          >HTTPS 地址<input
            v-model="source.url"
            type="url"
            required
            placeholder="https://registry.npmjs.org/包名"
        /></label>
        <div class="form-columns">
          <label
            >来源类型<select v-model="source.kind">
              <option value="index">DSH format 1 索引</option>
              <option value="npm">npm 公开包元数据</option>
            </select></label
          ><label
            >目录条目上限<input
              v-model.number="source.maxEntries"
              type="number"
              min="1"
              max="3000"
              required /></label
          ><label
            >选源优先级<input
              v-model.number="source.priority"
              type="number"
              min="1"
              max="1000"
              required
          /></label>
        </div>
        <p class="form-note">
          数值较小的优先级优先。同包同版本冲突时采用此来源。
        </p>
        <p v-if="error" class="error-message" role="alert">
          {{ error }}
        </p>
        <p v-if="success" class="success-message" role="status">
          {{ success }}
        </p>
        <button class="button primary" :disabled="busy">
          {{ busy ? '正在创建…' : '创建来源' }}
        </button>
      </form>
    </section>
  </template>
</template>
