<script setup lang="ts">
import {useQuery} from '@tanstack/vue-query';
import {CheckCircle2, Clock3, Database, ExternalLink} from 'lucide-vue-next';
import {api, errorMessage, formatDate} from '../api/client';
import type {Source, Stats} from '../api/types';
import StatusPanel from '../components/StatusPanel.vue';

const stats = useQuery({
  queryKey: ['public-stats'],
  queryFn: () => api<Stats>('/stats'),
});
const sources = useQuery({
  queryKey: ['public-sources'],
  queryFn: () => api<Source[]>('/sources'),
});
</script>

<template>
  <div class="page-heading">
    <div>
      <div class="eyebrow small">PUBLIC CATALOG STATUS</div>
      <h1>目录状态</h1>
      <p>查看公开目录规模、更新时间与当前纳入的来源。</p>
    </div>
    <CheckCircle2 :size="34" class="accent-icon" />
  </div>
  <StatusPanel
    v-if="stats.isError.value"
    :error="errorMessage(stats.error.value)"
    @retry="stats.refetch()"
  />
  <div v-else class="metric-cards">
    <div class="panel metric-card">
      <Database :size="20" /><span>插件</span
      ><strong>{{ stats.data.value?.plugins ?? '—' }}</strong
      ><small>当前公开目录</small>
    </div>
    <div class="panel metric-card">
      <Database :size="20" /><span>版本</span
      ><strong>{{ stats.data.value?.versions ?? '—' }}</strong
      ><small>有效版本记录</small>
    </div>
    <div class="panel metric-card">
      <Clock3 :size="20" /><span>最近成功更新</span
      ><strong>{{ formatDate(stats.data.value?.lastSuccessfulAt) }}</strong
      ><small>仅展示更新时间</small>
    </div>
  </div>
  <section class="panel">
    <div class="section-heading">
      <h2>公开数据来源</h2>
      <span class="muted">{{ sources.data.value?.length ?? 0 }} 个来源</span>
    </div>
    <StatusPanel v-if="sources.isPending.value" loading />
    <StatusPanel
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
          }}</span><span class="status-badge compatible">公开来源</span>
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
          <span>{{ source.pluginCount ?? 0 }} 个插件</span>
        </div>
        <small class="muted"
          >最近成功同步：{{ formatDate(source.lastSuccessfulAt) }}</small
        >
      </article>
    </div>
  </section>
</template>
