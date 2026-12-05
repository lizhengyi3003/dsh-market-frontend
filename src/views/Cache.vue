<script setup lang="ts">
import DisclosurePanel from '../components/DisclosurePanel.vue';
import {ref} from 'vue';
import {useQuery} from '@tanstack/vue-query';
import {Database, Download, ShieldCheck, Trash2} from 'lucide-vue-next';
import {api, errorMessage, formatBytes, formatDate} from '../api/client';
import type {CachePage} from '../api/types';
import StatusPanel from '../components/StatusPanel.vue';
import {useSession} from '../stores/session';
const session = useSession();
const cache = useQuery({
  queryKey: ['cache'],
  queryFn: () => api<CachePage>('/cache'),
  refetchInterval: 3000,
});
const busy = ref(''),
  error = ref('');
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
    await api(`/cache/${id}`, {method: 'DELETE'});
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
    await api('/cache/jobs', {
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
      >在插件详情中选择 npm
      版本可发起缓存。支持断点续传、同文件任务合并和按最近使用时间回收空间。</span
    >
  </div>
  <p v-if="error" class="error-message" role="alert">
    {{ error }}
  </p>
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
      detail="前往插件详情，选择一个真实 npm 版本进行缓存与校验。"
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
            v-if="session.authenticated && artifact.status === 'failed'"
            class="button secondary compact"
            :disabled="!!busy"
            @click="retry(artifact.versionId || artifact.version.id)"
          >
            恢复下载</button
          ><button
            v-if="
              session.authenticated &&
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
