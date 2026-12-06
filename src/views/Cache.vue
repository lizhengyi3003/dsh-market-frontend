<script setup lang="ts">
import DisclosurePanel from '../components/DisclosurePanel.vue';
import {ref} from 'vue';
import {useAdminQuery} from '../composables/useAdminQuery';
import {
  Database,
  Download,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from '@lucide/vue';
import {api, errorMessage, formatBytes, formatDate} from '../api/client';
import type {CachePage} from '../api/types';
import StatusPanel from '../components/StatusPanel.vue';
import {useSession} from '../stores/session';
const session = useSession();
const keyword = ref('');
const searchKeyword = ref('');
const candidates = useAdminQuery<{
  items: {
    id: string;
    version: string;
    plugin: {id: string; title: string; packageName: string};
  }[];
}>({
  key: () => ['cache-candidates', searchKeyword.value],
  path: () =>
    `/admin/cache/versions?keyword=${encodeURIComponent(searchKeyword.value)}`,
  permission: 'cache.manage',
  enabled: () => searchKeyword.value.length > 0,
});
const cache = useAdminQuery<CachePage>({
  key: () => ['cache'],
  path: () => '/admin/cache',
  permission: 'cache.read',
  refetchInterval: 3000,
});
const busy = ref('');
const error = ref('');
const labels: Record<string, string> = {
  queued: '等待下载',
  downloading: '下载中',
  ready: '校验通过',
  failed: '下载失败',
};
async function remove(id: string) {
  busy.value = id;
  error.value = '';
  try {
    await api(`/admin/cache/${id}`, {method: 'DELETE'});
    await cache.refetch();
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    busy.value = '';
  }
}
async function retry(id: string) {
  busy.value = id;
  error.value = '';
  try {
    await api('/admin/cache/jobs', {
      method: 'POST',
      body: JSON.stringify({version_id: id}),
    });
    await cache.refetch();
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    busy.value = '';
  }
}
</script>
<template>
  <div class="page-heading">
    <div>
      <div class="eyebrow small">VERIFIED BEFORE SERVING</div>
      <h1>文件缓存</h1>
      <p>少量镜像，严格校验。将可靠的安装文件留在本地。</p>
    </div>
    <ShieldCheck :size="34" class="accent-icon" />
  </div>
  <div class="metric-cards">
    <div class="panel metric-card">
      <Database :size="20" /><span>已用空间</span
      ><strong>{{ formatBytes(cache.data.value?.usedBytes || 0) }}</strong
      ><small
        >容量上限
        {{ formatBytes(cache.data.value?.maxBytes || 1073741824) }}</small
      >
    </div>
    <div class="panel metric-card">
      <ShieldCheck :size="20" /><span>已验证文件</span
      ><strong
        >{{
          cache.data.value?.items.filter(a => a.status === 'ready').length || 0
        }}<small> 个</small></strong
      ><small>按上游 SRI 哈希逐一校验</small>
    </div>
    <div class="panel metric-card">
      <Download :size="20" /><span>缓存命中</span
      ><strong
        >{{ cache.data.value?.items.reduce((sum, a) => sum + a.hits, 0) || 0
        }}<small> 次</small></strong
      ><small>仅提供已完成校验的文件</small>
    </div>
  </div>
  <div class="info-banner">
    <ShieldCheck :size="20" /><span
      >缓存任务只在管理后台执行。安装文件通过上游完整性哈希验证后才会提供下载。</span
    >
  </div>
  <p v-if="error" class="error-message" role="alert">
    {{ error }}
  </p>
  <section v-if="session.permissions.includes('cache.manage')" class="panel">
    <h2>查找并缓存 npm 版本</h2>
    <form class="search-bar" @submit.prevent="searchKeyword = keyword.trim()">
      <input
        v-model="keyword"
        type="search"
        maxlength="120"
        placeholder="插件名称或 npm 包名"
        aria-label="搜索可缓存的 npm 插件"
      />
      <button class="button secondary compact">
        <Search :size="15" />搜索
      </button>
    </form>
    <p
      v-if="searchKeyword && candidates.isError.value"
      class="error-message"
      role="alert"
    >
      {{ errorMessage(candidates.error.value) }}
    </p>
    <div v-else-if="candidates.data.value?.items.length" class="cache-list">
      <article
        v-for="version in candidates.data.value.items"
        :key="version.id"
        class="cache-row"
      >
        <div class="section-heading">
          <div>
            <strong>{{ version.plugin.title }}</strong>
            <p class="muted">
              {{ version.plugin.packageName }} · {{ version.version }}
            </p>
          </div>
          <button
            class="button secondary compact"
            :disabled="!!busy"
            @click="retry(version.id)"
          >
            <Plus :size="14" />{{
              busy === version.id ? '正在提交…' : '缓存并校验'
            }}
          </button>
        </div>
      </article>
    </div>
    <p v-else-if="searchKeyword && !candidates.isPending.value" class="muted">
      没有找到匹配的 npm 版本。
    </p>
  </section>
  <section class="panel">
    <div class="section-heading">
      <h2>安装文件</h2>
      <span class="muted"
        >{{ cache.data.value?.items.length || 0 }} 条记录</span
      >
    </div>
    <StatusPanel v-if="cache.isPending.value" loading /><StatusPanel
      v-else-if="cache.isError.value"
      :error="errorMessage(cache.error.value)"
      @retry="cache.refetch()"
    /><StatusPanel
      v-else-if="!cache.data.value?.items.length"
      title="还没有缓存文件"
      detail="搜索目录中的 npm 包名或插件名称，选择版本后创建校验任务。"
    >
      <RouterLink to="/" class="button secondary">浏览插件</RouterLink>
    </StatusPanel>
    <div v-else class="cache-list">
      <article
        v-for="artifact in cache.data.value.items"
        :key="artifact.id"
        class="cache-row"
      >
        <div class="section-heading">
          <div>
            <RouterLink
              :to="`/plugins/${artifact.version.plugin.id}`"
              class="row-title"
              >{{ artifact.version.plugin.title }}</RouterLink
            >
            <p class="muted">
              {{ artifact.version.plugin.packageName }} ·
              {{ artifact.version.version }}
            </p>
          </div>
          <span class="status-badge" :class="artifact.status">{{
            labels[artifact.status]
          }}</span>
        </div>
        <div class="task-metrics">
          <span>{{ formatBytes(artifact.downloaded) }} 已下载</span
          ><span>命中 {{ artifact.hits }} 次</span
          ><span>续传 {{ artifact.resumeCount }} 次</span
          ><span>回退 {{ artifact.fallbackCount }} 次</span
          ><span>{{ formatDate(artifact.updatedAt) }}</span>
        </div>
        <p v-if="artifact.error" class="error-message">
          {{ artifact.error }}
        </p>
        <DisclosurePanel v-if="artifact.expectedHash">
          <template #summary>完整性校验记录</template>
          <dl class="metadata-list">
            <dt>预期哈希 · 来自上游</dt>
            <dd class="break-all mono">
              {{ artifact.expectedHash }}
            </dd>
            <dt>文件实际哈希</dt>
            <dd class="break-all mono">
              {{ artifact.actualHash || '尚未完成校验' }}
            </dd>
          </dl>
        </DisclosurePanel>
        <div class="row-actions">
          <a
            v-if="artifact.status === 'ready'"
            :href="`/npm/tarballs/${artifact.id}.tgz`"
            class="button secondary compact"
            ><Download :size="14" />下载已校验文件</a
          ><button
            v-if="
              session.permissions.includes('cache.manage') &&
              artifact.status === 'failed'
            "
            class="button secondary compact"
            :disabled="!!busy"
            @click="retry(artifact.versionId || artifact.version.id)"
          >
            恢复下载</button
          ><button
            v-if="
              session.permissions.includes('cache.manage') &&
              ['ready', 'failed'].includes(artifact.status)
            "
            class="button subtle compact"
            :disabled="!!busy"
            @click="remove(artifact.id)"
          >
            <Trash2 :size="14" />清理缓存
          </button>
        </div>
      </article>
    </div>
  </section>
</template>
