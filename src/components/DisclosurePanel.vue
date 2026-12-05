<script setup lang="ts">
import {onBeforeUnmount, ref, useId} from 'vue';
import {ChevronDown} from 'lucide-vue-next';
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
  const next = expanded.value ? element.scrollHeight : 0;
  element.style.height = `${next}px`;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    element.style.height = expanded.value ? 'auto' : '0px';
    return;
  }
  animation = element.animate(
    [
      {height: `${height}px`, opacity: expanded.value ? 0.4 : 1},
      {height: `${next}px`, opacity: expanded.value ? 1 : 0.4},
    ],
    {duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)'},
  );
  animation.onfinish = () => {
    element.style.height = expanded.value ? 'auto' : '0px';
  };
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
