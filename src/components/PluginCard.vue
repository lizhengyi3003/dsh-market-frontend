<script setup lang="ts">
import {Check, GitBranch, Package, Plus} from 'lucide-vue-next';
import type {Plugin} from '../api/types';
defineProps<{plugin: Plugin; selected?: boolean; index?: number}>();
defineEmits<{compare: [id: string]; tag: [tag: string]}>();
const palettes = ['mint', 'blue', 'violet', 'amber', 'rose', 'slate'];
</script>
<template>
  <article
    class="plugin-card"
    :style="{'--card-order': Math.min(index || 0, 8)}"
  >
    <div class="card-top">
      <span
        class="plugin-icon"
        :class="palettes[(index || 0) % palettes.length]"
        ><Package :size="25" :stroke-width="1.6" /></span
      ><button
        class="compare-button"
        :class="{selected}"
        :aria-label="`${selected ? '取消比较' : '比较'} ${plugin.title}`"
        :aria-pressed="selected"
        @click="$emit('compare', plugin.id)"
      >
        <Check v-if="selected" :size="16" /><Plus v-else :size="16" />
      </button>
    </div>
    <RouterLink :to="`/plugins/${plugin.id}`" class="card-title">{{
      plugin.title
    }}</RouterLink>
    <span class="package-name" :title="plugin.packageName">{{
      plugin.packageName
    }}</span>
    <p class="card-description">
      {{
        plugin.description || '上游暂未提供描述。查看版本与来源，了解这个插件。'
      }}
    </p>
    <div class="card-tags">
      <button
        v-for="tag in plugin.tags.slice(0, 2)"
        :key="tag"
        class="tag"
        @click="$emit('tag', tag)"
      >
        {{ tag }}</button><span v-if="!plugin.tags.length" class="tag muted-tag"
        >未分类</span
      ><span v-if="plugin.tags.length > 2" class="extra-tags"
        >+{{ plugin.tags.length - 2 }}</span
      >
    </div>
    <div class="card-footer">
      <span
        ><GitBranch :size="13" />{{
          plugin.latestVersion?.version || '待核验'
        }}</span
      ><span class="card-source" :title="plugin.source.name">{{
        plugin.source.name
      }}</span>
    </div>
  </article>
</template>
