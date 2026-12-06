<script setup lang="ts">
import {computed} from 'vue';
import {
  Activity,
  ArrowUpRight,
  Boxes,
  CheckCircle2,
  Clock3,
  Database,
  RefreshCw,
  ShieldCheck,
  Users,
} from '@lucide/vue';
import {ApiError, errorMessage, formatBytes, formatDate} from '../api/client';
import {useAdminOverview} from '../composables/useAdminOverview';
import {useSession} from '../stores/session';
import OverviewMetric from '../components/OverviewMetric.vue';
import StatusPanel from '../components/StatusPanel.vue';

const session = useSession();
const overview = useAdminOverview();
const data = overview.data;
const accessDenied = computed(
  () =>
    overview.error.value instanceof ApiError &&
    [401, 403].includes(overview.error.value.status),
);
const can = (permission: string) => session.permissions.includes(permission);
const capacity = computed(() =>
  data.value?.cache
    ? Math.min(
        100,
        Math.round(
          (Number(data.value.cache.usedBytes) / data.value.cache.maxBytes) *
            100,
        ),
      )
    : 0,
);
const notices = computed(() => {
  const result: {title: string; detail: string; to: string}[] = [];
  const current = data.value;
  if (current?.sources?.pending)
    result.push({
      title: `${current.sources.pending} 个来源尚未成功同步`,
      detail: '检查来源配置，并在同步中心发起首次同步。',
      to: '/admin/sync',
    });
  if (current?.sync && current.sync.failed24h + current.sync.interrupted24h > 0)
    result.push({
      title: `最近 24 小时有 ${current.sync.failed24h + current.sync.interrupted24h} 个失败或中断任务`,
      detail: '查看诊断与后续任务，确认是否仍需恢复。',
      to: '/admin/sync',
    });
  if (current?.cache?.failed)
    result.push({
      title: `${current.cache.failed} 个缓存文件下载失败`,
      detail: '检查校验与下载记录，再决定是否重试。',
      to: '/admin/cache',
    });
  if (current?.cache && capacity.value >= 80)
    result.push({
      title: '缓存空间使用率较高',
      detail: `已使用容量上限的 ${capacity.value}%，请评估清理不再使用的文件。`,
      to: '/admin/cache',
    });
  return result;
});
const shortcuts = computed(() =>
  [
    {
      to: '/admin/users',
      label: '用户与权限',
      detail: '管理账号角色与授权',
      permission: 'users.manage',
      icon: Users,
    },
    {
      to: '/admin/sources',
      label: '来源配置',
      detail: '添加可信的插件来源',
      permission: 'sources.manage',
      icon: Boxes,
    },
    {
      to: '/admin/sync',
      label: '同步中心',
      detail: '查看任务、诊断与恢复',
      permission: 'sync.read',
      icon: RefreshCw,
    },
    {
      to: '/admin/cache',
      label: '文件缓存',
      detail: '管理下载与完整性校验',
      permission: 'cache.read',
      icon: Database,
    },
    {
      to: '/admin/audit',
      label: '审计日志',
      detail: '追溯管理操作与结果',
      permission: 'audit.read',
      icon: ShieldCheck,
    },
  ].filter(item => can(item.permission)),
);
const statuses: Record<string, string> = {
  queued: '等待执行',
  running: '同步中',
  succeeded: '已完成',
  failed: '失败',
  interrupted: '已中断',
};
const actionLabels: Record<string, string> = {
  'admin.login': '登录管理后台',
  'admin.logout': '退出管理后台',
  'admin.server.provision': '服务器创建管理员',
  'source.create': '添加数据来源',
  'sync.trigger': '发起同步任务',
  'sync.resume': '恢复同步任务',
  'cache.create': '创建缓存任务',
  'cache.delete': '删除缓存文件',
};
function actionLabel(action: string) {
  if (action.startsWith('user.role.')) return '调整账号权限';
  return actionLabels[action] || action;
}
function sourceStatus(
  source: NonNullable<
    NonNullable<typeof data.value>['sources']
  >['items'][number],
) {
  if (!source.enabled) return {label: '已停用', tone: 'unknown'};
  if (['failed', 'interrupted'].includes(source.latestStatus || ''))
    return {label: '最近同步异常', tone: 'failed'};
  if (['queued', 'running'].includes(source.latestStatus || ''))
    return {label: statuses[source.latestStatus!], tone: source.latestStatus};
  return source.lastSuccessfulAt
    ? {label: '已同步', tone: 'succeeded'}
    : {label: '等待首次同步', tone: 'unknown'};
}
</script>

<template>
  <div class="page-heading overview-heading">
    <div>
      <div class="eyebrow small">ADMINISTRATION</div>
      <h1>管理概览</h1>
      <p>掌握目录更新、任务进度与需要处理的事项。</p>
    </div>
    <div class="overview-refresh">
      <button
        class="button secondary compact"
        :disabled="overview.isFetching.value"
        @click="overview.refetch()"
      >
        <RefreshCw
          :size="15"
          :class="{spin: overview.isFetching.value}"
        />刷新概览</button
      ><small class="muted">{{
        data ? `数据更新于 ${formatDate(data.generatedAt)}` : '正在读取管理数据'
      }}</small>
    </div>
  </div>
  <div
    v-if="overview.isPending.value"
    class="panel overview-loading"
    role="status"
  >
    <RefreshCw :size="24" class="spin" />
    <h2>正在读取管理概览</h2>
    <p>汇总目录、同步任务和可查看的管理记录。</p>
  </div>
  <StatusPanel
    v-else-if="overview.isError.value && (!data || accessDenied)"
    :error="errorMessage(overview.error.value)"
    @retry="overview.refetch()"
  />
  <template v-if="data && !accessDenied">
    <p v-if="overview.isError.value" class="error-message" role="alert">
      刷新失败，当前显示上次成功读取的数据。{{
        errorMessage(overview.error.value)
      }}
    </p>
    <section class="overview-metrics" aria-label="管理数据摘要">
      <OverviewMetric
        label="目录插件"
        :value="data.catalog.plugins"
        :detail="`${data.catalog.versions} 个有效版本 · ${data.catalog.sources} 个启用来源`"
        to="/"
        ><Boxes :size="19"
      /></OverviewMetric>
      <OverviewMetric
        v-if="data.sync"
        label="同步任务"
        :value="data.sync.running + data.sync.queued"
        :detail="`${data.sync.running} 个运行中 · ${data.sync.queued} 个等待执行`"
        to="/admin/sync"
        ><Activity :size="19"
      /></OverviewMetric>
      <OverviewMetric
        v-if="data.cache"
        label="已验证缓存"
        :value="data.cache.ready"
        :detail="`${formatBytes(data.cache.usedBytes)} 已用 · ${data.cache.hits} 次命中`"
        to="/admin/cache"
        ><Database :size="19"
      /></OverviewMetric>
      <OverviewMetric
        v-if="data.users"
        label="注册用户"
        :value="data.users.total"
        :detail="`${data.users.administrators} 位管理员 · 24 小时新增 ${data.users.registered24h} 位`"
        to="/admin/users"
        ><Users :size="19"
      /></OverviewMetric>
    </section>
    <div class="overview-grid">
      <section class="panel overview-section">
        <div class="section-heading">
          <h2>需要关注</h2>
          <span class="overview-count" :class="{warning: notices.length}"
            >{{ notices.length }} 项提示</span
          >
        </div>
        <div v-if="notices.length" class="overview-list">
          <article
            v-for="notice in notices"
            :key="notice.title"
            class="overview-notice"
          >
            <span class="overview-indicator warning"></span>
            <div>
              <h3>{{ notice.title }}</h3>
              <p>{{ notice.detail }}</p>
              <RouterLink :to="notice.to" class="text-link"
                >查看记录 <ArrowUpRight :size="13"
              /></RouterLink>
            </div>
          </article>
        </div>
        <div v-else class="overview-empty">
          <CheckCircle2 :size="28" />
          <h3>当前没有待处理提示</h3>
          <p>当前权限可查看的统计中，未发现需要关注的事项。</p>
        </div>
        <div class="overview-facts">
          <div>
            <span>最近目录更新</span
            ><strong>{{
              data.catalog.lastSuccessfulAt
                ? formatDate(data.catalog.lastSuccessfulAt)
                : '尚无成功同步记录'
            }}</strong>
          </div>
          <div v-if="data.sync">
            <span>24 小时同步成功率</span
            ><strong>{{
              data.sync.successRate24h === null
                ? '暂无完成任务'
                : `${data.sync.successRate24h}%`
            }}</strong>
          </div>
          <div v-if="data.sync">
            <span>24 小时任务结果</span
            ><strong
              >{{ data.sync.succeeded24h }} 成功 ·
              {{ data.sync.failed24h + data.sync.interrupted24h }} 异常</strong
            >
          </div>
        </div>
      </section>
      <section class="panel overview-section">
        <div class="section-heading">
          <h2>常用管理</h2>
          <ShieldCheck :size="18" class="accent-icon" />
        </div>
        <div class="overview-shortcuts">
          <RouterLink
            v-for="item in shortcuts"
            :key="item.to"
            :to="item.to"
            class="overview-shortcut"
            ><component :is="item.icon" :size="19" /><span
              ><strong>{{ item.label }}</strong
              ><small>{{ item.detail }}</small></span
            ><ArrowUpRight :size="15"
          /></RouterLink>
        </div>
        <p class="overview-footnote">
          按当前账号权限提供入口，所有管理操作均记录审计。
        </p>
      </section>
      <section v-if="data.sources" class="panel overview-section">
        <div class="section-heading">
          <h2>数据来源</h2>
          <RouterLink v-if="can('sync.read')" to="/admin/sync" class="text-link"
            >查看全部 <ArrowUpRight :size="13"
          /></RouterLink>
        </div>
        <p class="overview-footnote">
          共 {{ data.sources.total }} 个来源，{{ data.sources.enabled }}
          个已启用。
        </p>
        <div v-if="data.sources.items.length" class="overview-list">
          <article
            v-for="source in data.sources.items"
            :key="source.id"
            class="overview-source"
          >
            <div class="overview-row-heading">
              <h3>{{ source.name }}</h3>
              <span class="status-badge" :class="sourceStatus(source).tone">{{
                sourceStatus(source).label
              }}</span>
            </div>
            <p>
              {{ source.plugins }} 个插件 ·
              {{
                source.lastSuccessfulAt
                  ? formatDate(source.lastSuccessfulAt)
                  : '暂无成功同步记录'
              }}
            </p>
          </article>
        </div>
        <div v-else class="overview-empty">
          <Boxes :size="26" />
          <h3>尚未添加数据来源</h3>
          <p>先配置真实公开来源，再发起同步。</p>
          <RouterLink
            v-if="can('sources.manage')"
            to="/admin/sources"
            class="text-link"
            >添加来源</RouterLink
          >
        </div>
      </section>
      <section v-if="data.sync" class="panel overview-section">
        <div class="section-heading">
          <h2>最近同步</h2>
          <RouterLink to="/admin/sync" class="text-link"
            >任务记录 <ArrowUpRight :size="13"
          /></RouterLink>
        </div>
        <div v-if="data.sync.items.length" class="overview-list">
          <article
            v-for="task in data.sync.items"
            :key="task.id"
            class="overview-source"
          >
            <div class="overview-row-heading">
              <h3>{{ task.sourceName }}</h3>
              <span class="status-badge" :class="task.status">{{
                statuses[task.status] || task.status
              }}</span>
            </div>
            <p>
              {{ formatDate(task.createdAt) }} · {{ task.processed }} /
              {{ task.total }} 条已处理
            </p>
          </article>
        </div>
        <div v-else class="overview-empty">
          <Clock3 :size="26" />
          <h3>还没有同步任务</h3>
          <p>同步后会在这里显示最近五项任务。</p>
          <RouterLink v-if="can('sync.run')" to="/admin/sync" class="text-link"
            >前往同步中心</RouterLink
          >
        </div>
      </section>
      <section v-if="data.cache" class="panel overview-section">
        <div class="section-heading">
          <h2>缓存空间</h2>
          <RouterLink to="/admin/cache" class="text-link"
            >管理缓存 <ArrowUpRight :size="13"
          /></RouterLink>
        </div>
        <div class="overview-capacity">
          <strong>{{ formatBytes(data.cache.usedBytes) }}</strong><span>
            / {{ formatBytes(data.cache.maxBytes) }}</span
          >
        </div>
        <progress
          class="overview-progress"
          :value="capacity"
          max="100"
          aria-label="缓存空间使用率"
        >
          {{ capacity }}%
        </progress>
        <div class="overview-facts">
          <div>
            <span>空间使用率</span><strong>{{ capacity }}%</strong>
          </div>
          <div>
            <span>等待 / 下载中</span
            ><strong
              >{{ data.cache.queued }} / {{ data.cache.downloading }}</strong
            >
          </div>
          <div>
            <span>下载失败</span><strong>{{ data.cache.failed }} 个</strong>
          </div>
        </div>
        <p class="overview-footnote">仅通过上游完整性校验的文件可用于安装。</p>
      </section>
      <section v-if="data.audit" class="panel overview-section">
        <div class="section-heading">
          <h2>最近管理操作</h2>
          <RouterLink to="/admin/audit" class="text-link"
            >完整日志 <ArrowUpRight :size="13"
          /></RouterLink>
        </div>
        <div v-if="data.audit.items.length" class="overview-list">
          <article
            v-for="entry in data.audit.items"
            :key="entry.id"
            class="overview-source"
          >
            <div class="overview-row-heading">
              <h3>{{ actionLabel(entry.action) }}</h3>
              <span
                class="status-badge"
                :class="entry.outcome === 'success' ? 'succeeded' : 'failed'"
                >{{
                  entry.outcome === 'success' ? '成功' : entry.outcome
                }}</span
              >
            </div>
            <p>{{ entry.actor?.email || '未关联账号' }}</p>
            <small class="muted">{{ formatDate(entry.createdAt) }}</small>
          </article>
        </div>
        <div v-else class="overview-empty">
          <ShieldCheck :size="26" />
          <h3>暂无管理操作记录</h3>
          <p>后续管理操作会在这里显示。</p>
        </div>
      </section>
    </div>
    <p class="overview-footnote">
      每 30 秒更新 · 最近记录最多展示 5 项，来源最多展示 6 项 ·
      汇总统计覆盖全部记录。
    </p>
  </template>
</template>
