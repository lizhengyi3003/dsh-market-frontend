<script setup lang="ts">
import {computed, ref} from 'vue';
import {useQuery, useQueryClient} from '@tanstack/vue-query';
import {
  CheckCircle2,
  Clock3,
  ExternalLink,
  RefreshCw,
  RotateCcw,
} from 'lucide-vue-next';
import {api, errorMessage, formatBytes, formatDate} from '../api/client';
import type {Source, SyncTask} from '../api/types';
import StatusPanel from '../components/StatusPanel.vue';
import SelectMenu from '../components/SelectMenu.vue';
import DisclosurePanel from '../components/DisclosurePanel.vue';
import {useSession} from '../stores/session';
const session = useSession(),
  client = useQueryClient();
const selectedSource = ref(''),
  mode = ref('incremental'),
  busy = ref(''),
  error = ref('');
const sources = useQuery({
  queryKey: ['sources'],
  queryFn: () => api<Source[]>('/sources'),
  refetchInterval: 5000,
});
const tasks = useQuery({
  queryKey: ['sync'],
  queryFn: () => api<{items: SyncTask[]}>('/sync/status'),
  refetchInterval: 2000,
});
const active = computed(
  () =>
    tasks.data.value?.items.filter(t =>
      ['queued', 'running'].includes(t.status),
    ).length || 0,
);
const labels: Record<string, string> = {
  queued: '等待执行',
  running: '同步中',
  succeeded: '同步成功',
  failed: '同步失败',
  interrupted: '已中断',
};
async function trigger(id?: string) {
  const source_id = id || selectedSource.value || sources.data.value?.[0]?.id;
  if (!source_id) return;
  busy.value = source_id;
  error.value = '';
  try {
    await api('/sync', {
      method: 'POST',
      body: JSON.stringify({source_id, mode: mode.value}),
    });
    await client.invalidateQueries({queryKey: ['sync']});
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    busy.value = '';
  }
}
async function resume(id: string) {
  busy.value = id;
  error.value = '';
  try {
    await api(`/sync/${id}/resume`, {method: 'POST'});
    await tasks.refetch();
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
      <div class="eyebrow small">KEEP YOUR CATALOG CURRENT</div>
      <h1>同步中心</h1>
      <p>连接真实公开来源，让每次更新都有记录可查。</p>
    </div>
    <span class="soft-badge"
      ><RefreshCw :size="15" :class="{spin: active > 0}" />{{
        active ? `${active} 个任务进行中` : '任务队列空闲'
      }}</span
    >
  </div>
  <div v-if="!session.authenticated" class="info-banner">
    <Clock3 :size="20" /><span
      >同步状态公开可查。发起或恢复任务需要管理员登录。</span
    ><RouterLink to="/admin" class="text-link">管理员登录</RouterLink>
  </div>
  <section class="panel">
    <div class="section-heading">
      <h2>数据来源</h2>
      <span class="muted">{{ sources.data.value?.length || 0 }} 个来源</span>
    </div>
    <StatusPanel v-if="sources.isPending.value" loading /><StatusPanel
      v-else-if="sources.isError.value"
      :error="errorMessage(sources.error.value)"
      @retry="sources.refetch()"
    />
    <div v-else class="source-grid">
      <article
        v-for="source in sources.data.value"
        :key="source.id"
        class="source-card"
      >
        <div class="source-card-top">
          <span class="source-mark">{{
            source.kind === 'npm' ? 'npm' : '{ }'
          }}</span><span
            class="status-badge"
            :class="source.lastSuccessfulAt ? 'compatible' : 'unknown'"
            >{{
              source.lastSuccessfulAt ? '已有本地目录' : '等待首次同步'
            }}</span
          >
        </div>
        <h3>{{ source.name }}</h3>
        <a
          :href="source.url"
          target="_blank"
          rel="noopener noreferrer"
          class="source-url"
          >{{ source.url }}<ExternalLink :size="12"
        /></a>
        <div class="source-card-meta">
          <span>{{ source._count?.plugins || 0 }} 个插件</span
          ><span>优先级 {{ source.priority }}</span>
        </div>
        <small class="muted">{{
          formatDate(source.lastSuccessfulAt)
        }}</small><button
          v-if="session.authenticated"
          class="button secondary full-width"
          :disabled="!!busy || !source.enabled"
          @click="trigger(source.id)"
        >
          <RefreshCw :size="14" :class="{spin: busy === source.id}" />{{
            busy === source.id ? '正在提交…' : '同步此来源'
          }}
        </button>
      </article>
    </div>
  </section>
  <section v-if="session.authenticated" class="panel">
    <h2>发起同步</h2>
    <form class="inline-form" @submit.prevent="trigger()">
      <div class="form-field">
        <span>来源</span
        ><SelectMenu
          v-model="selectedSource"
          label="来源"
          :options="[
            {value: '', label: '选择来源（默认第一个）'},
            ...(sources.data.value || []).map(source => ({
              value: source.id,
              label: source.name,
            })),
          ]"
        />
      </div>
      <div class="form-field">
        <span>同步模式</span
        ><SelectMenu
          v-model="mode"
          label="同步模式"
          :options="[
            {
              value: 'incremental',
              label: '增量',
              description: '复用未变化的数据',
            },
            {value: 'full', label: '全量', description: '重新获取并发布'},
          ]"
        />
      </div>
      <button class="button primary" :disabled="!!busy">开始同步</button>
    </form>
  </section>
  <p v-if="error" class="error-message" role="alert">
    {{ error }}
  </p>
  <section class="panel">
    <div class="section-heading">
      <h2>最近同步记录</h2>
      <span class="muted">每 2 秒更新</span>
    </div>
    <StatusPanel v-if="tasks.isPending.value" loading /><StatusPanel
      v-else-if="tasks.isError.value"
      :error="errorMessage(tasks.error.value)"
      @retry="tasks.refetch()"
    /><StatusPanel
      v-else-if="!tasks.data.value?.items.length"
      title="还没有同步记录"
      detail="从上方来源开始，建立你的第一个本地目录。"
    />
    <div v-else class="task-list">
      <article
        v-for="task in tasks.data.value.items"
        :key="task.id"
        class="task-row"
      >
        <div class="task-summary">
          <span class="task-icon" :class="task.status"
            ><CheckCircle2
              v-if="task.status === 'succeeded'"
              :size="21" /><RefreshCw
              v-else
              :size="20"
              :class="{spin: task.status === 'running'}"
          /></span>
          <div>
            <h3>{{ task.source.name }}</h3>
            <small class="muted"
              >{{ formatDate(task.createdAt) }} ·
              {{ task.mode === 'full' ? '全量' : '增量' }}同步</small
            >
          </div>
          <span class="status-badge" :class="task.status">{{
            labels[task.status] || task.status
          }}</span>
        </div>
        <div v-if="task.status === 'running'" class="progress-track">
          <span
            :style="{
              width: `${task.total ? (task.processed / task.total) * 100 : 5}%`,
            }"
          ></span>
        </div>
        <div class="task-metrics">
          <span
            >处理 <strong>{{ task.processed }} / {{ task.total }}</strong></span
          ><span>新增 {{ task.added }}</span
          ><span>更新 {{ task.updated }}</span
          ><span>未变化 {{ task.unchanged }}</span
          ><span>失效 {{ task.removed }}</span
          ><span
            >{{ task.requestCount }} 次请求 ·
            {{ formatBytes(task.receivedBytes) }}</span
          ><span>重试 {{ task.retries }}</span>
        </div>
        <p v-if="task.error" class="error-message">
          {{ task.error }}
        </p>
        <DisclosurePanel>
          <template #summary>查看任务与快照依据</template>
          <dl class="metadata-list">
            <dt>任务 ID</dt>
            <dd class="break-all">
              {{ task.id }}
            </dd>
            <dt>已保存进度</dt>
            <dd>{{ task.cursor }} 条</dd>
            <template v-if="task.snapshot">
              <dt>快照 SHA-256</dt>
              <dd class="break-all">
                {{ task.snapshot.sha256 }}
              </dd>
              <dt>获取时间</dt>
              <dd>{{ formatDate(task.snapshot.fetchedAt) }}</dd>
              <dt>原始大小</dt>
              <dd>{{ formatBytes(task.snapshot.byteSize) }}</dd>
            </template>
          </dl>
        </DisclosurePanel>
        <button
          v-if="
            session.authenticated &&
            ['failed', 'interrupted'].includes(task.status)
          "
          class="button secondary compact"
          :disabled="!!busy"
          @click="resume(task.id)"
        >
          <RotateCcw :size="14" />从保存进度恢复
        </button>
      </article>
    </div>
  </section>
</template>
