<script setup lang="ts">
import {ref} from 'vue';
import {useAdminQuery} from '../composables/useAdminQuery';
import {ClipboardList} from '@lucide/vue';
import {errorMessage, formatDate} from '../api/client';
import StatusPanel from '../components/StatusPanel.vue';

interface AuditEntry {
  id: string;
  action: string;
  target: string | null;
  outcome: string;
  createdAt: string;
  actor: {id: string; email: string} | null;
}
const page = ref(1);
const audit = useAdminQuery<{
  items: AuditEntry[];
  total: number;
  pages: number;
}>({
  key: () => ['audit', page.value],
  path: () => `/admin/audit?page=${page.value}`,
  permission: 'audit.read',
});
</script>

<template>
  <div class="page-heading">
    <div>
      <div class="eyebrow small">ACCOUNTABILITY</div>
      <h1>审计日志</h1>
      <p>查看管理账号、同步和缓存操作记录。</p>
    </div>
    <ClipboardList :size="34" class="accent-icon" />
  </div>
  <section class="panel">
    <StatusPanel v-if="audit.isPending.value" loading />
    <StatusPanel
      v-else-if="audit.isError.value"
      :error="errorMessage(audit.error.value)"
      @retry="audit.refetch()"
    />
    <StatusPanel
      v-else-if="!audit.data.value?.items.length"
      title="暂无管理操作"
      detail="后续操作会记录操作者、动作、目标、结果与时间。"
    />
    <div v-else class="task-list">
      <article
        v-for="entry in audit.data.value.items"
        :key="entry.id"
        class="task-row"
      >
        <div class="task-summary">
          <div>
            <h3>{{ entry.action }}</h3>
            <small class="muted"
              >{{ entry.actor?.email || '未关联账号' }} ·
              {{ formatDate(entry.createdAt) }}</small
            >
          </div>
          <span class="status-badge succeeded">{{
            entry.outcome === 'success' ? '成功' : entry.outcome
          }}</span>
        </div>
        <p v-if="entry.target" class="muted break-all">
          目标：{{ entry.target }}
        </p>
      </article>
    </div>
    <div v-if="(audit.data.value?.pages || 0) > 1" class="pagination">
      <span
        >第 {{ page }} / {{ audit.data.value?.pages }} 页 · 共
        {{ audit.data.value?.total }} 条</span
      >
      <div>
        <button
          class="button secondary compact"
          :disabled="page <= 1"
          @click="page--"
        >
          上一页</button
        ><button
          class="button secondary compact"
          :disabled="page >= (audit.data.value?.pages || 1)"
          @click="page++"
        >
          下一页
        </button>
      </div>
    </div>
  </section>
</template>
