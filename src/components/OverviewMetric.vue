<script setup lang="ts">
defineProps<{
  label: string;
  value: string | number;
  detail: string;
  to?: string;
}>();
</script>
<template>
  <article class="panel overview-metric">
    <div class="overview-metric-heading">
      <span>{{ label }}</span><slot />
    </div>
    <strong>{{ value }}</strong>
    <p>{{ detail }}</p>
    <RouterLink v-if="to" :to="to" class="text-link"
      >查看详情<span aria-hidden="true"> ↗</span></RouterLink
    >
  </article>
</template>
