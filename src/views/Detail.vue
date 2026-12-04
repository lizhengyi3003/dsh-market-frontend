<script setup lang="ts">
import {computed, ref} from 'vue';
import {useRoute} from 'vue-router';
import {useQuery} from '@tanstack/vue-query';
import {
  ArrowLeft,
  Check,
  Copy,
  Database,
  ExternalLink,
  GitBranch,
  Package,
} from 'lucide-vue-next';
import {api, errorMessage, formatDate} from '../api/client';
import type {Plugin} from '../api/types';
import StatusPanel from '../components/StatusPanel.vue';
import {useSession} from '../stores/session';
const route = useRoute();
const session = useSession();
const plugin = useQuery({
  queryKey: computed(() => ['plugin', route.params.id]),
  queryFn: () => api<Plugin>(`/plugins/${route.params.id}`),
});
const selected = ref('');
const version = computed(
  () =>
    plugin.data.value?.versions?.find(v => v.version === selected.value) ||
    plugin.data.value?.versions?.find(
      v => v.compatibility !== 'incompatible',
    ) ||
    plugin.data.value?.versions?.[0],
);
const command = computed(() => {
  const p = plugin.data.value,
    v = version.value;
  if (!p || !v) return '';
  const s = v.installSource;
  return `dsh plugin --profile <你的配置名> add '${s.type === 'npm' ? `${p.packageName}@${v.version}` : `git+${s.url}#${s.commit}${s.path ? `&path:/${s.path}` : ''}`}'`;
});
const copied = ref(false),
  actionError = ref(''),
  caching = ref(false),
  cacheMessage = ref('');
async function copy() {
  try {
    await navigator.clipboard.writeText(command.value);
    copied.value = true;
    setTimeout(() => (copied.value = false), 1800);
  } catch {
    actionError.value = '无法自动复制，请手动选择安装命令。';
  }
}
async function cache() {
  if (!version.value) return;
  caching.value = true;
  actionError.value = '';
  try {
    await api('/cache/jobs', {
      method: 'POST',
      body: JSON.stringify({version_id: version.value.id}),
    });
    cacheMessage.value = '缓存任务已提交，可在文件缓存页面查看进度。';
  } catch (e) {
    actionError.value = errorMessage(e);
  } finally {
    caching.value = false;
  }
}
</script>
<template>
  <RouterLink to="/" class="back-link"
    ><ArrowLeft :size="16" />返回插件目录</RouterLink
  >
  <StatusPanel v-if="plugin.isPending.value" loading /><StatusPanel
    v-else-if="plugin.isError.value"
    :error="errorMessage(plugin.error.value)"
    @retry="plugin.refetch()"
  />
  <template v-else-if="plugin.data.value">
    <div class="detail-heading">
      <span class="plugin-icon mint large"><Package :size="34" /></span>
      <div>
        <div class="eyebrow small">
          PLUGIN / {{ plugin.data.value.source.name }}
        </div>
        <h1>{{ plugin.data.value.title }}</h1>
        <code class="muted">{{ plugin.data.value.packageName }}</code>
      </div>
    </div>
    <div class="detail-layout">
      <div>
        <section class="panel">
          <h2>关于这个插件</h2>
          <p class="description-full">
            {{ plugin.data.value.description || '上游暂未提供描述。' }}
          </p>
          <div class="card-tags">
            <RouterLink
              v-for="tag in plugin.data.value.tags"
              :key="tag"
              :to="{path: '/', query: {tag}}"
              class="tag"
              >{{ tag }}</RouterLink><span
              v-if="!plugin.data.value.tags.length"
              class="tag"
              >未分类</span
            >
          </div>
        </section>
        <section class="panel">
          <div class="section-heading">
            <h2>版本与安装来源</h2>
            <span class="muted"
              >{{ plugin.data.value.versions?.length }} 个版本</span
            >
          </div>
          <div class="version-list">
            <button
              v-for="v in plugin.data.value.versions"
              :key="v.id"
              class="version-row"
              :class="{chosen: version?.id === v.id}"
              @click="selected = v.version"
            >
              <div>
                <strong><GitBranch :size="14" />{{ v.version }}</strong
                ><small>{{ formatDate(v.publishedAt) }}</small>
              </div>
              <span class="status-badge" :class="v.compatibility">{{
                v.compatibility === 'compatible'
                  ? '声明兼容'
                  : v.compatibility === 'incompatible'
                    ? '版本不兼容'
                    : '兼容信息未知'
              }}</span>
            </button>
          </div>
        </section>
      </div>
      <aside>
        <section class="panel install-panel">
          <span class="eyebrow small">INSTALL THE PLUGIN</span>
          <h2>接入你的工作流</h2>
          <p class="muted">
            固定版本 {{ version?.version }} ·
            {{
              version?.installSource.type === 'npm'
                ? 'npm 安装来源'
                : 'Git 固定提交'
            }}
          </p>
          <div class="code-block">
            <code>{{ command }}</code><button
              class="icon-button"
              :aria-label="copied ? '已复制' : '复制安装命令'"
              @click="copy"
            >
              <Check v-if="copied" :size="16" /><Copy v-else :size="16" />
            </button>
          </div>
          <dl class="metadata-list">
            <dt>DSH 版本范围</dt>
            <dd>{{ version?.dshEngine || '上游未声明' }}</dd>
            <dt>最近成功同步</dt>
            <dd>{{ formatDate(plugin.data.value.lastSyncedAt) }}</dd>
            <dt>作者</dt>
            <dd>{{ plugin.data.value.author || '上游未提供' }}</dd>
            <template v-if="version?.installSource.type === 'git'">
              <dt>固定提交</dt>
              <dd class="break-all">
                {{ version.installSource.commit }}
              </dd>
              <dt>包目录</dt>
              <dd>{{ version.installSource.path || '仓库根目录' }}</dd>
            </template>
          </dl>
          <p class="notice">
            目录来源可追溯。安装前请检查插件权限；兼容信息未知时，请在独立配置中验证。
          </p>
          <button
            v-if="
              session.authenticated && version?.installSource.type === 'npm'
            "
            class="button secondary full-width"
            :disabled="caching"
            @click="cache"
          >
            <Database :size="16" />{{
              caching ? '正在提交…' : '缓存并校验该版本'
            }}
          </button>
          <p v-if="cacheMessage" class="success-message" role="status">
            {{ cacheMessage }}
          </p>
          <p v-if="actionError" class="error-message" role="alert">
            {{ actionError }}
          </p>
        </section>
        <section class="panel">
          <h3>来源与文档</h3>
          <a
            :href="plugin.data.value.source.url"
            class="source-link"
            target="_blank"
            rel="noopener noreferrer"
            >原始数据来源<ExternalLink :size="14" /></a
          ><a
            v-if="plugin.data.value.repository?.url?.startsWith('https://')"
            :href="plugin.data.value.repository.url"
            class="source-link"
            target="_blank"
            rel="noopener noreferrer"
            >插件源代码<ExternalLink :size="14" /></a
          ><RouterLink to="/guide" class="source-link"
            >使用市场索引接入 DSH<ExternalLink :size="14"
          /></RouterLink>
        </section>
      </aside>
    </div>
  </template>
</template>
