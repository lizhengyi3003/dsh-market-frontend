<script setup lang="ts">
import {ref} from 'vue';
import {useQuery, useQueryClient} from '@tanstack/vue-query';
import {LockKeyhole, LogOut, Plus, ShieldCheck} from 'lucide-vue-next';
import {useSession} from '../stores/session';
import {api, errorMessage} from '../api/client';
import SelectMenu from '../components/SelectMenu.vue';
import EmailCodeForm from '../components/EmailCodeForm.vue';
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
const userPage = ref(1);
const userSearch = ref('');
const appliedUserSearch = ref('');
const roleCandidate = ref<ManagedUser>();
interface ManagedUser {
  id: string;
  email: string;
  role: 'user' | 'admin';
  verifiedAt: string;
  createdAt: string;
}
const options = useQuery({
  queryKey: ['auth-options'],
  queryFn: () =>
    api<{
      emailAvailable: boolean;
      captchaAvailable: boolean;
      adminEmailRequired: boolean;
    }>('/auth/options'),
});
const users = useQuery({
  queryKey: ['admin-users', userPage, appliedUserSearch],
  queryFn: () =>
    api<{items: ManagedUser[]; total: number; page: number; pages: number}>(
      `/admin/users?page=${userPage.value}&email=${encodeURIComponent(appliedUserSearch.value)}`,
    ),
  enabled: () => session.authenticated,
});
async function login(verification?: {
  email: string;
  challengeId: string;
  code: string;
}) {
  busy.value = true;
  error.value = '';
  try {
    await session.login(password.value, verification);
    password.value = '';
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    busy.value = false;
  }
}
async function changeRole(user: ManagedUser) {
  if (busy.value) return;
  const role = user.role === 'admin' ? 'user' : 'admin';
  busy.value = true;
  error.value = '';
  try {
    await api(`/admin/users/${user.id}/role`, {
      method: 'POST',
      body: JSON.stringify({role}),
    });
    await session.check();
    await options.refetch();
    password.value = '';
    roleCandidate.value = undefined;
    success.value = '身份已更新，请重新登录管理后台。';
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
    <form
      class="stack-form"
      @submit.prevent="!options.data.value?.adminEmailRequired && login()"
    >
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
      <button
        v-if="!options.data.value?.adminEmailRequired"
        class="button primary full-width"
        :disabled="busy || options.isPending.value"
      >
        {{ busy ? '正在验证…' : '登录控制台' }}
      </button>
    </form>
    <fieldset
      v-if="options.data.value?.adminEmailRequired"
      class="identity-fields"
      :disabled="busy"
    >
      <EmailCodeForm
        admin
        :password="password"
        :available="options.data.value.emailAvailable"
        :captcha-available="options.data.value.captchaAvailable"
        @verified="login"
      />
    </fieldset>
    <p v-if="success" class="success-message" role="status">{{ success }}</p>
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
    <section class="panel">
      <div class="section-heading">
        <div>
          <h2>用户与管理员</h2>
          <p class="muted">{{ users.data.value?.total || 0 }} 位已验证用户</p>
        </div>
        <RouterLink to="/account" class="text-link"
          >注册 / 登录邮箱账户</RouterLink
        >
      </div>
      <p class="muted">
        普通用户先验证邮箱，再由此处授予管理员身份。管理员登录同时需要密码和邮箱验证码；至少保留一位管理员。身份调整会使现有管理员会话失效。
      </p>
      <form
        class="search-bar user-search"
        @submit.prevent="
          userPage = 1;
          appliedUserSearch = userSearch.trim();
        "
      >
        <input
          v-model="userSearch"
          type="search"
          placeholder="按邮箱查找用户"
          aria-label="查找用户邮箱"
          maxlength="254"
        /><button class="button secondary compact">查找</button>
      </form>
      <p v-if="users.isError.value" class="error-message">
        {{ errorMessage(users.error.value) }}
      </p>
      <div class="user-list">
        <article
          v-for="user in users.data.value?.items"
          :key="user.id"
          class="user-row"
        >
          <div>
            <strong>{{ user.email }}</strong><small class="muted"
              >邮箱已验证 ·
              {{ user.role === 'admin' ? '管理员' : '普通用户' }}</small
            >
          </div>
          <button
            class="button secondary compact"
            :disabled="busy"
            @click="roleCandidate = user"
          >
            {{ user.role === 'admin' ? '移除管理员' : '设为管理员' }}
          </button>
        </article>
      </div>
      <Transition name="fade"
        ><div
          v-if="roleCandidate"
          class="role-confirmation"
          role="region"
          aria-label="确认用户身份变更"
        >
          <strong>{{
            roleCandidate.role === 'admin' ? '移除管理员身份' : '授予管理员身份'
          }}</strong>
          <p>{{ roleCandidate.email }}</p>
          <p class="muted">
            更改会使所有管理员会话失效。确认后请使用管理员密码和邮箱验证码重新登录。
          </p>
          <div class="row-actions">
            <button
              class="button secondary compact"
              :disabled="busy"
              @click="roleCandidate = undefined"
            >
              取消</button
            ><button
              class="button primary compact"
              :disabled="busy"
              @click="changeRole(roleCandidate)"
            >
              确认更改
            </button>
          </div>
        </div></Transition
      >
      <p
        v-if="users.data.value && !users.data.value.items.length"
        class="muted"
      >
        暂无匹配用户。请先在“我的账户”完成邮箱注册。
      </p>
      <div v-if="(users.data.value?.pages || 0) > 1" class="pagination">
        <span>第 {{ userPage }} 页</span>
        <div>
          <button
            class="button secondary compact"
            :disabled="userPage <= 1"
            @click="userPage--"
          >
            上一页</button
          ><button
            class="button secondary compact"
            :disabled="userPage >= (users.data.value?.pages || 0)"
            @click="userPage++"
          >
            下一页
          </button>
        </div>
      </div>
    </section>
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
          <div class="form-field">
            <span>来源类型</span
            ><SelectMenu
              v-model="source.kind"
              label="来源类型"
              :options="[
                {value: 'index', label: 'DSH format 1 索引'},
                {value: 'npm', label: 'npm 公开包元数据'},
              ]"
            />
          </div>
          <label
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
