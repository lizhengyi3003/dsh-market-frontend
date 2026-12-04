<script setup lang="ts">
import {computed} from 'vue';
import {useRoute} from 'vue-router';
import {useQuery} from '@tanstack/vue-query';
import {ArrowLeft, Package} from 'lucide-vue-next';
import {api, errorMessage, formatDate} from '../api/client';
import type {Plugin} from '../api/types';
import StatusPanel from '../components/StatusPanel.vue';
const route = useRoute();
const ids = computed(() =>
  [
    ...new Set(
      String(route.query.ids || '')
        .split(',')
        .filter(Boolean),
    ),
  ].slice(0, 4),
);
const plugins = useQuery({
  queryKey: computed(() => ['compare', ids.value]),
  queryFn: () =>
    Promise.all(ids.value.map(id => api<Plugin>(`/plugins/${id}`))),
  enabled: computed(() => ids.value.length >= 2),
});
</script>
<template>
  <RouterLink to="/" class="back-link"
    ><ArrowLeft :size="16" />返回插件目录</RouterLink
  >
  <div class="page-heading">
    <div>
      <div class="eyebrow small">SIDE BY SIDE</div>
      <h1>找到更适合你的选择</h1>
      <p>并排核对用途、版本与来源。</p>
    </div>
  </div>
  <StatusPanel
    v-if="ids.length < 2"
    title="请选择至少两款插件"
    detail="在插件卡片右上角点击加号，即可添加到比较列表。"
  >
    <RouterLink to="/" class="button primary"
      >选择插件</RouterLink
    > </StatusPanel
  ><StatusPanel v-else-if="plugins.isPending.value" loading /><StatusPanel
    v-else-if="plugins.isError.value"
    :error="errorMessage(plugins.error.value)"
    @retry="plugins.refetch()"
  />
  <div v-else class="comparison-grid" :style="{'--columns': ids.length}">
    <section
      v-for="plugin in plugins.data.value"
      :key="plugin.id"
      class="panel comparison-card"
    >
      <span class="plugin-icon mint"><Package :size="25" /></span>
      <h2>{{ plugin.title }}</h2>
      <code class="package-name">{{ plugin.packageName }}</code>
      <dl class="comparison-fields">
        <dt>用途</dt>
        <dd>{{ plugin.description || '上游未提供' }}</dd>
        <dt>版本</dt>
        <dd>
          {{ plugin.versions?.[0]?.version }} ·
          {{ plugin.versions?.length }} 个可追溯版本
        </dd>
        <dt>兼容声明</dt>
        <dd>
          {{ plugin.versions?.[0]?.dshEngine || '上游未声明，需要实际验证' }}
        </dd>
        <dt>来源</dt>
        <dd>
          {{ plugin.source.name
          }}<a
            :href="plugin.source.url"
            target="_blank"
            rel="noopener noreferrer"
            >查看原始来源</a
          >
        </dd>
        <dt>最近成功同步</dt>
        <dd>{{ formatDate(plugin.lastSyncedAt) }}</dd>
      </dl>
      <RouterLink
        :to="`/plugins/${plugin.id}`"
        class="button secondary full-width"
        >查看完整详情</RouterLink
      >
    </section>
  </div>
</template>
