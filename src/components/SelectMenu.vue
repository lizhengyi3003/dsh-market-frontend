<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  useId,
  watch,
} from 'vue';
import {Check, ChevronDown} from 'lucide-vue-next';

const props = defineProps<{
  modelValue: string;
  label: string;
  options: {value: string; label: string; description?: string}[];
  disabled?: boolean;
  compact?: boolean;
}>();
const emit = defineEmits<{'update:modelValue': [value: string]}>();
const id = useId();
const viewportMargin = 12;
const trigger = ref<HTMLButtonElement>();
const popup = ref<HTMLDivElement>();
const open = ref(false);
const active = ref(0);
const placement = ref('bottom');
const position = ref<Record<string, string>>({});
const selected = computed(() =>
  props.options.find(x => x.value === props.modelValue),
);
let typed = '';
let typedAt = 0;

function place() {
  if (!trigger.value || !popup.value) return;
  const rect = trigger.value.getBoundingClientRect();
  const viewport = window.visualViewport;
  const left = (viewport?.offsetLeft || 0) + viewportMargin;
  const top = (viewport?.offsetTop || 0) + viewportMargin;
  const right = left + (viewport?.width || innerWidth) - 2 * viewportMargin;
  const bottom = top + (viewport?.height || innerHeight) - 2 * viewportMargin;
  const width = Math.min(
    Math.max(rect.width, props.compact ? 240 : 260),
    right - left,
  );
  const below = bottom - rect.bottom - 8;
  const above = rect.top - top - 8;
  popup.value.style.width = `${width}px`;
  const height = Math.min(popup.value.scrollHeight, 340);
  const up = below < height && above > below;
  placement.value = up ? 'top' : 'bottom';
  position.value = {
    width: `${width}px`,
    left: `${Math.max(left, Math.min(rect.left, right - width))}px`,
    top: `${up ? Math.max(top, rect.top - Math.min(height, above) - 8) : rect.bottom + 8}px`,
    maxHeight: `${Math.min(340, Math.max(80, up ? above : below))}px`,
  };
}
async function show(index?: number) {
  if (props.disabled || !props.options.length) return;
  active.value =
    index ??
    Math.max(
      0,
      props.options.findIndex(x => x.value === props.modelValue),
    );
  open.value = true;
  await nextTick();
  place();
  popup.value?.focus({preventScroll: true});
  reveal();
}
function close(restore = true) {
  open.value = false;
  if (restore) trigger.value?.focus({preventScroll: true});
}
function select(index: number) {
  const option = props.options[index];
  if (option) emit('update:modelValue', option.value);
  close();
}
function reveal() {
  void nextTick(() => {
    const menu = popup.value;
    const option = menu?.querySelector(
      `#${CSS.escape(id)}-option-${active.value}`,
    );
    if (!menu || !option) return;
    const outer = menu.getBoundingClientRect();
    const inner = option.getBoundingClientRect();
    if (inner.top < outer.top) menu.scrollTop += inner.top - outer.top;
    if (inner.bottom > outer.bottom)
      menu.scrollTop += inner.bottom - outer.bottom;
  });
}
function keydown(event: KeyboardEvent) {
  const last = props.options.length - 1;
  if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
    event.preventDefault();
    active.value =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? last
          : (active.value +
              (event.key === 'ArrowDown' ? 1 : -1) +
              props.options.length) %
            props.options.length;
    reveal();
  } else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    select(active.value);
  } else if (event.key === 'Escape') {
    event.preventDefault();
    close();
  } else if (event.key === 'Tab') {
    close();
  } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
    typed = (Date.now() - typedAt > 700 ? '' : typed) + event.key.toLowerCase();
    typedAt = Date.now();
    const index = props.options.findIndex(x =>
      x.label.toLowerCase().startsWith(typed),
    );
    if (index >= 0) {
      active.value = index;
      reveal();
    }
  }
}
function outside(event: PointerEvent) {
  const target = event.target as Node;
  if (
    open.value &&
    !trigger.value?.contains(target) &&
    !popup.value?.contains(target)
  )
    close(false);
}
function scroll(event: Event) {
  if (open.value && !popup.value?.contains(event.target as Node)) place();
}
watch(
  () => props.disabled,
  disabled => {
    if (disabled) close(false);
  },
);
onMounted(() => {
  document.addEventListener('pointerdown', outside);
  window.addEventListener('resize', place);
  window.addEventListener('scroll', scroll, true);
  window.visualViewport?.addEventListener('resize', place);
});
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', outside);
  window.removeEventListener('resize', place);
  window.removeEventListener('scroll', scroll, true);
  window.visualViewport?.removeEventListener('resize', place);
});
</script>

<template>
  <div class="select-menu" :class="{'select-menu-compact': compact}">
    <button
      ref="trigger"
      type="button"
      class="select-trigger"
      :class="{expanded: open}"
      :disabled="disabled"
      :aria-label="`${label}：${selected?.label || '请选择'}`"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :aria-controls="open ? `${id}-listbox` : undefined"
      @click="open ? close() : show()"
      @keydown.down.prevent="show()"
      @keydown.up.prevent="show(options.length - 1)"
    >
      <slot name="icon" /><span>{{ selected?.label || '请选择' }}</span
      ><ChevronDown class="select-chevron" :size="14" />
    </button>
    <Teleport to="body">
      <Transition name="select-popup">
        <div
          v-if="open"
          :id="`${id}-listbox`"
          ref="popup"
          class="select-popup"
          :data-placement="placement"
          :style="position"
          role="listbox"
          :aria-label="label"
          :aria-activedescendant="`${id}-option-${active}`"
          tabindex="-1"
          @keydown="keydown"
        >
          <span class="select-heading">{{ label }}</span>
          <div
            v-for="(option, index) in options"
            :id="`${id}-option-${index}`"
            :key="option.value"
            class="select-option"
            :class="{
              highlighted: active === index,
              chosen: modelValue === option.value,
            }"
            role="option"
            :aria-selected="modelValue === option.value"
            @pointermove="active = index"
            @click="select(index)"
          >
            <span
              ><strong>{{ option.label }}</strong
              ><small v-if="option.description">{{
                option.description
              }}</small></span
            ><Check v-if="modelValue === option.value" :size="16" />
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
