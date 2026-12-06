<script setup lang="ts">
import {ref} from 'vue';
import {ShieldCheck} from '@lucide/vue';
import {api, errorMessage} from '../api/client';
import {useSession} from '../stores/session';
import {useRouter} from 'vue-router';
import {useQueryClient} from '@tanstack/vue-query';
import {useIdentity} from '../stores/identity';
import {useAdminQuery} from '../composables/useAdminQuery';
import SelectMenu from '../components/SelectMenu.vue';
const session = useSession();
const identity = useIdentity();
const router = useRouter();
const client = useQueryClient();
const busy = ref(false);
const error = ref('');
const success = ref('');
const userPage = ref(1);
const userSearch = ref('');
const appliedUserSearch = ref('');
const roleCandidate = ref<ManagedUser>();
const nextRole = ref<'user' | 'admin' | 'operator' | 'auditor'>('admin');
interface ManagedUser {
  id: string;
  email: string;
  role: 'user' | 'admin' | 'operator' | 'auditor';
  verifiedAt: string;
  createdAt: string;
}
const users = useAdminQuery<{
  items: ManagedUser[];
  total: number;
  page: number;
  pages: number;
}>({
  key: () => ['users', userPage.value, appliedUserSearch.value],
  permission: 'users.manage',
  path: () =>
    `/admin/users?page=${userPage.value}&email=${encodeURIComponent(appliedUserSearch.value)}`,
});
async function changeRole(
  user: ManagedUser,
  role: 'user' | 'admin' | 'operator' | 'auditor',
) {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    await api(`/admin/users/${user.id}/role`, {
      method: 'POST',
      body: JSON.stringify({role}),
    });
    await client.invalidateQueries({queryKey: ['admin']});
    await session.check();
    await identity.check();
    roleCandidate.value = undefined;
    success.value = '权限已更新，受影响的管理会话已失效。';
    if (!session.authenticated) await router.replace('/admin/login');
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    busy.value = false;
  }
}
function roleLabel(role: string) {
  return (
    {
      user: '普通用户',
      admin: '管理员',
      operator: '运营人员',
      auditor: '只读审计员',
    }[role] || '未知角色'
  );
}
</script>
<template>
  <div class="page-heading">
    <div>
      <div class="eyebrow small">ADMINISTRATION</div>
      <h1>用户与权限</h1>
      <p>管理账号角色与访问权限。</p>
    </div>
    <ShieldCheck :size="34" class="accent-icon" />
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
            >邮箱已验证 · {{ roleLabel(user.role) }}</small
          >
        </div>
        <button
          class="button secondary compact"
          :disabled="busy"
          @click="
            roleCandidate = user;
            nextRole = user.role === 'admin' ? 'user' : 'admin';
          "
        >
          调整权限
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
        <strong>调整账号角色</strong>
        <p>{{ roleCandidate.email }}</p>
        <label class="form-field"
          >角色
          <SelectMenu
            v-model="nextRole"
            label="角色"
            :options="[
              {value: 'user', label: '普通用户'},
              {value: 'operator', label: '运营人员'},
              {value: 'auditor', label: '只读审计员'},
              {value: 'admin', label: '管理员'},
            ]"
          />
        </label>
        <p class="muted">
          管理员可管理全部功能；运营人员可执行同步与缓存操作；审计员只能查看来源、任务、缓存及审计记录。更改会撤销所有管理会话。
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
            @click="changeRole(roleCandidate, nextRole)"
          >
            确认更改
          </button>
        </div>
      </div></Transition
    >
    <p v-if="users.data.value && !users.data.value.items.length" class="muted">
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
    <p v-if="error" class="error-message" role="alert">{{ error }}</p>
    <p v-if="success" class="success-message" role="status">{{ success }}</p>
  </section>
</template>
