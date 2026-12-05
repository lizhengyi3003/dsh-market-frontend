<script setup lang="ts">
import {onBeforeUnmount, ref, useId} from 'vue';
import {ChevronDown} from 'lucide-vue-next';
import {animateDisclosure} from '../motion';
const expanded = ref(false);
const id = useId();
const content = ref<HTMLDivElement>();
let animation: Animation | undefined;
function toggle() {
  const element = content.value;
  if (!element) return;
  const height = element.getBoundingClientRect().height;
  animation?.cancel();
  expanded.value = !expanded.value;
  animation = animateDisclosure(element, expanded.value, height);
}
onBeforeUnmount(() => animation?.cancel());
</script>
<template>
  <div class="disclosure" :class="{'disclosure-open': expanded}">
    <button
      type="button"
      class="disclosure-trigger"
      :aria-expanded="expanded"
      :aria-controls="id"
      @click="toggle"
    >
      <slot name="summary" /><ChevronDown :size="14" />
    </button>
    <div
      :id="id"
      ref="content"
      class="disclosure-content"
      :inert="!expanded"
      :aria-hidden="!expanded"
    >
      <div class="disclosure-inner"><slot /></div>
    </div>
  </div>
</template>
