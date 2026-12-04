<script setup lang="ts">
import {computed, ref, watch} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {keepPreviousData, useQuery} from '@tanstack/vue-query';
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Command,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-vue-next';
import {api, errorMessage, formatDate} from '../api/client';
import type {CatalogPage, Source, Stats} from '../api/types';
import PluginCard from '../components/PluginCard.vue';
import StatusPanel from '../components/StatusPanel.vue';

const route = useRoute();
const router = useRouter();
const keyword = ref(String(route.query.keyword || ''));
const query = computed(() => ({
  keyword: String(route.query.keyword || ''),
  tag: String(route.query.tag || ''),
  source_id: String(route.query.source_id || ''),
  sort: String(route.query.sort || 'synced'),
  page: String(route.query.page || '1'),
}));
const selected = ref<string[]>([]);
const catalog = useQuery({
  queryKey: computed(() => ['plugins', query.value]),
  queryFn: () =>
    api<CatalogPage>(
      `/plugins?${new URLSearchParams(Object.entries(query.value).filter(([, value]) => value))}`,
    ),
  placeholderData: keepPreviousData,
});
const stats = useQuery({
  queryKey: ['stats'],
  queryFn: () => api<Stats>('/stats'),
});
const tags = useQuery({
  queryKey: ['tags'],
  queryFn: () => api<{tag: string; count: number}[]>('/tags'),
});
const sources = useQuery({
  queryKey: ['sources'],
  queryFn: () => api<Source[]>('/sources'),
});
watch(
  () => route.query.keyword,
  value => {
    keyword.value = String(value || '');
  },
);
function filter(key: string, value: string) {
  void router.push({
    query: {...route.query, [key]: value || undefined, page: undefined},
  });
}
function search() {
  filter('keyword', keyword.value.trim());
}
function page(value: number) {
  void router.push({query: {...route.query, page: String(value)}});
}
function compare(id: string) {
  selected.value = selected.value.includes(id)
    ? selected.value.filter(x => x !== id)
    : selected.value.length < 4
      ? [...selected.value, id]
      : selected.value;
}
const hasFilters = computed(() =>
  Boolean(query.value.keyword || query.value.tag || query.value.source_id),
);
</script>

<template>
  <section class="market-hero">
    <div class="hero-copy">
      <div class="eyebrow">
        <span class="eyebrow-line"></span>THE PLUGIN WORKSPACE
      </div>
      <h1>让好用的插件，<br /><span>成为你的下一步。</span></h1>
      <p>
        探索真实来源的 DSH 插件。搜索、比较、接入，<br
          class="desktop-break"
        />在一个可追溯的本地目录里，找到适合你的工具。
      </p>
      <div class="hero-actions">
        <RouterLink to="/guide" class="button primary"
          >接入 DSH <ArrowUpRight :size="16" /></RouterLink
        ><RouterLink to="/assistant" class="hero-assistant"
          ><Sparkles :size="16" />让 AI 帮你找</RouterLink
        >
      </div>
    </div>
    <div class="hero-art" aria-hidden="true">
      <div class="art-grid"></div>
      <div class="art-orbit orbit-one"></div>
      <div class="art-orbit orbit-two"></div>
      <div class="art-card art-card-back">
        <span class="art-card-dots">•••</span>
        <div class="art-code-line long"></div>
        <div class="art-code-line"></div>
        <div class="art-code-line short"></div>
      </div>
      <div class="art-card art-card-front">
        <div class="art-glyph">
          <Command :size="33" />
        </div>
        <div class="art-label">A better workflow.</div>
        <div class="art-caption">One plugin at a time.</div>
        <span class="art-check"><Check :size="15" /> READY TO DISCOVER</span>
      </div>
      <div class="art-floating">
        <span class="art-spark">✦</span> BUILT FOR DSH
      </div>
    </div>
  </section>
  <section class="stats-strip" aria-label="目录概况">
    <div>
      <span class="stat-value"
        >{{ stats.data.value?.plugins.toLocaleString() ?? '—'
        }}<span class="stat-unit">个</span></span
      ><span class="stat-label">本地插件</span>
    </div>
    <div>
      <span class="stat-value"
        >{{ stats.data.value?.versions.toLocaleString() ?? '—'
        }}<span class="stat-unit">个</span></span
      ><span class="stat-label">可追溯版本</span>
    </div>
    <div>
      <span class="stat-value"
        >{{ stats.data.value?.sources ?? '—'
        }}<span class="stat-unit">个</span></span
      ><span class="stat-label">真实公开来源</span>
    </div>
    <div class="stat-updated">
      <span class="stat-label">最近成功同步 · 北京时间</span
      ><strong>{{ formatDate(stats.data.value?.lastSuccessfulAt) }}</strong>
    </div>
  </section>
  <section class="catalog-section">
    <div class="section-heading">
      <div>
        <div class="eyebrow small">EXPLORE THE CATALOG</div>
        <h2>发现你的下一款插件</h2>
      </div>
      <span class="catalog-count"
        >{{ catalog.data.value?.total ?? 0 }} 个结果</span
      >
    </div>
    <form class="search-bar" role="search" @submit.prevent="search">
      <Search :size="20" /><input
        v-model="keyword"
        type="search"
        placeholder="搜索插件名称、用途或描述…"
        aria-label="搜索插件"
        maxlength="120"
      /><button
        v-if="keyword"
        type="button"
        class="icon-button"
        aria-label="清空搜索"
        @click="
          keyword = '';
          search();
        "
      >
        <X :size="16" /></button
      ><button class="button primary search-submit" type="submit">搜索</button>
    </form>
    <div class="filter-row">
      <div class="tag-filters" aria-label="标签筛选">
        <button
          class="filter-chip"
          :class="{active: !query.tag}"
          @click="filter('tag', '')"
        >
          全部插件</button
        ><button
          v-for="tag in tags.data.value?.slice(0, 7)"
          :key="tag.tag"
          class="filter-chip"
          :class="{active: query.tag === tag.tag}"
          @click="filter('tag', query.tag === tag.tag ? '' : tag.tag)"
        >
          {{ tag.tag }}<span>{{ tag.count }}</span>
        </button>
      </div>
      <div class="filter-selects">
        <SlidersHorizontal :size="15" /><label
          class="sr-only"
          for="source-filter"
          >筛选来源</label
        ><select
          id="source-filter"
          :value="query.source_id"
          @change="
            filter('source_id', ($event.target as HTMLSelectElement).value)
          "
        >
          <option value="">所有来源</option>
          <option
            v-for="source in sources.data.value"
            :key="source.id"
            :value="source.id"
          >
            {{ source.name }}
          </option></select
        ><label class="sr-only" for="sort-filter">排序方式</label
        ><select
          id="sort-filter"
          :value="query.sort"
          @change="filter('sort', ($event.target as HTMLSelectElement).value)"
        >
          <option value="synced">最近同步</option>
          <option value="name">名称排序</option>
        </select>
      </div>
    </div>
    <div v-if="hasFilters" class="active-filters">
      <span>当前筛选</span
      ><span v-if="query.keyword" class="tag">{{ query.keyword }}</span
      ><button v-if="query.tag" class="tag" @click="filter('tag', '')">
        {{ query.tag }} <X :size="12" /></button
      ><button class="text-button" @click="router.push('/')">清除全部</button>
    </div>
    <StatusPanel v-if="catalog.isPending.value" loading />
    <StatusPanel
      v-else-if="catalog.isError.value"
      :error="errorMessage(catalog.error.value)"
      @retry="catalog.refetch()"
    />
    <StatusPanel
      v-else-if="!catalog.data.value?.items.length"
      empty
      :title="hasFilters ? '没有找到匹配的插件' : '目录正在等待第一次同步'"
      :detail="
        hasFilters
          ? undefined
          : '管理员可前往同步中心，从真实公开来源建立目录。'
      "
    >
      <RouterLink v-if="!hasFilters" to="/sync" class="button secondary"
        >前往同步中心</RouterLink
      >
    </StatusPanel>
    <div
      v-else
      class="plugin-grid"
      :class="{refreshing: catalog.isFetching.value}"
    >
      <PluginCard
        v-for="(plugin, index) in catalog.data.value.items"
        :key="plugin.id"
        :plugin="plugin"
        :index="index"
        :selected="selected.includes(plugin.id)"
        @compare="compare"
        @tag="filter('tag', $event)"
      />
    </div>
    <div
      v-if="catalog.data.value && catalog.data.value.pages > 1"
      class="pagination"
    >
      <span
        >第 {{ catalog.data.value.page }} 页，共
        {{ catalog.data.value.pages }} 页</span
      >
      <div>
        <button
          class="button secondary compact"
          :disabled="catalog.data.value.page <= 1 || catalog.isFetching.value"
          @click="page(catalog.data.value.page - 1)"
        >
          <ChevronLeft :size="16" />上一页</button
        ><button
          class="button secondary compact"
          :disabled="
            catalog.data.value.page >= catalog.data.value.pages ||
            catalog.isFetching.value
          "
          @click="page(catalog.data.value.page + 1)"
        >
          下一页<ChevronRight :size="16" />
        </button>
      </div>
    </div>
  </section>
  <div v-if="selected.length" class="compare-tray">
    <span
      >已选择 <strong>{{ selected.length }}</strong> / 4 款插件</span
    ><button class="text-button" @click="selected = []">清空</button
    ><RouterLink
      :to="{path: '/compare', query: {ids: selected.join(',')}}"
      class="button primary"
      :aria-disabled="selected.length < 2"
      :class="{disabled: selected.length < 2}"
      >比较插件</RouterLink
    >
  </div>
</template>
