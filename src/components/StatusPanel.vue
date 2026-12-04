<script setup lang="ts">
import {AlertCircle, Inbox, LoaderCircle} from 'lucide-vue-next';
defineProps<{
  loading?: boolean;
  error?: string;
  empty?: boolean;
  title?: string;
  detail?: string;
}>();
defineEmits<{retry: []}>();
</script>
<template>
  <div
    class="status-panel"
    role="status"
    :aria-live="loading ? 'polite' : undefined"
  >
    <LoaderCircle v-if="loading" :size="32" class="spin" />
    <AlertCircle v-else-if="error" :size="32" />
    <Inbox v-else :size="36" />
    <h3>
      {{
        loading
          ? '正在读取本地目录'
          : error
            ? '暂时无法获取数据'
            : title || '没有找到匹配的插件'
      }}
    </h3>
    <p>
      {{
        loading
          ? '稍等片刻，新的发现即将出现。'
          : error || detail || '试试其他关键词，或清除筛选条件。'
      }}
    </p>
    <button v-if="error" class="button secondary" @click="$emit('retry')">
      重新加载
    </button>
    <slot />
  </div>
</template>
