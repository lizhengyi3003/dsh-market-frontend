<script setup lang="ts">
import {computed, ref} from 'vue';
import {Check, RefreshCw, ShieldCheck, X} from 'lucide-vue-next';
import {api, errorMessage} from '../api/client';

interface CaptchaChallenge {
  captchaKey: string;
  image: string;
  thumb: string;
  width: number;
  height: number;
  thumbWidth: number;
  thumbHeight: number;
}

const props = defineProps<{modelValue: string; disabled?: boolean}>();
const emit = defineEmits<{'update:modelValue': [value: string]}>();
const challenge = ref<CaptchaChallenge>();
type DomElement = ReturnType<typeof document.createElement>;
const canvas = ref<DomElement>();
const loading = ref(false);
const verifying = ref(false);
const error = ref('');
const opened = ref(false);
const point = ref({x: 0, y: 0});
const dragStart = ref<{
  pointerX: number;
  pointerY: number;
  x: number;
  y: number;
}>();
const maximum = computed(() => ({
  x: Math.max(
    0,
    (challenge.value?.width || 0) - (challenge.value?.thumbWidth || 0),
  ),
  y: Math.max(
    0,
    (challenge.value?.height || 0) - (challenge.value?.thumbHeight || 0),
  ),
}));
const pieceStyle = computed(() => ({
  left: `${((point.value.x / (challenge.value?.width || 1)) * 100).toFixed(3)}%`,
  top: `${((point.value.y / (challenge.value?.height || 1)) * 100).toFixed(3)}%`,
  width: `${(((challenge.value?.thumbWidth || 1) / (challenge.value?.width || 1)) * 100).toFixed(3)}%`,
  height: `${(((challenge.value?.thumbHeight || 1) / (challenge.value?.height || 1)) * 100).toFixed(3)}%`,
}));

async function load() {
  if (loading.value || props.disabled) return;
  loading.value = true;
  error.value = '';
  try {
    challenge.value = await api<CaptchaChallenge>('/identity/captcha');
    point.value = {x: 0, y: 0};
  } catch (cause) {
    error.value = errorMessage(cause);
  } finally {
    loading.value = false;
  }
}

async function open() {
  if (props.disabled) return;
  opened.value = true;
  await load();
}

function close() {
  opened.value = false;
  challenge.value = undefined;
  dragStart.value = undefined;
}

function startDrag(event: PointerEvent) {
  if (!challenge.value || props.disabled) return;
  event.preventDefault();
  const target = event.currentTarget as DomElement;
  target.setPointerCapture(event.pointerId);
  dragStart.value = {
    pointerX: event.clientX,
    pointerY: event.clientY,
    x: point.value.x,
    y: point.value.y,
  };
}

function moveDrag(event: PointerEvent) {
  if (!dragStart.value || !canvas.value) return;
  const bounds = canvas.value.getBoundingClientRect();
  const widthScale = (challenge.value?.width || 1) / bounds.width;
  const heightScale = (challenge.value?.height || 1) / bounds.height;
  point.value = {
    x: Math.round(
      Math.max(
        0,
        Math.min(
          maximum.value.x,
          dragStart.value.x +
            (event.clientX - dragStart.value.pointerX) * widthScale,
        ),
      ),
    ),
    y: Math.round(
      Math.max(
        0,
        Math.min(
          maximum.value.y,
          dragStart.value.y +
            (event.clientY - dragStart.value.pointerY) * heightScale,
        ),
      ),
    ),
  };
}

function stopDrag(event: PointerEvent) {
  dragStart.value = undefined;
  const target = event.currentTarget as DomElement;
  if (target.hasPointerCapture(event.pointerId))
    target.releasePointerCapture(event.pointerId);
}

function moveByKeyboard(event: KeyboardEvent) {
  if (!challenge.value) return;
  const step = event.shiftKey ? 1 : 5;
  const changes: Record<string, {x: number; y: number}> = {
    ArrowLeft: {x: -step, y: 0},
    ArrowRight: {x: step, y: 0},
    ArrowUp: {x: 0, y: -step},
    ArrowDown: {x: 0, y: step},
    Home: {x: -maximum.value.x, y: -maximum.value.y},
    End: {x: maximum.value.x, y: maximum.value.y},
  };
  const change = changes[event.key];
  if (!change) return;
  event.preventDefault();
  point.value = {
    x: Math.max(0, Math.min(maximum.value.x, point.value.x + change.x)),
    y: Math.max(0, Math.min(maximum.value.y, point.value.y + change.y)),
  };
}

async function verify() {
  if (!challenge.value || verifying.value) return;
  verifying.value = true;
  error.value = '';
  try {
    const result = await api<{passed: boolean}>('/identity/captcha/check', {
      method: 'POST',
      body: JSON.stringify({
        captchaKey: challenge.value.captchaKey,
        x: point.value.x,
        y: point.value.y,
      }),
    });
    if (!result.passed) {
      await load();
      error.value = '位置不匹配，请再试一次。';
      return;
    }
    emit('update:modelValue', challenge.value.captchaKey);
    close();
  } catch (cause) {
    error.value = errorMessage(cause);
    await load();
  } finally {
    verifying.value = false;
  }
}
</script>

<template>
  <div class="behavior-captcha">
    <div v-if="modelValue" class="captcha-verified" role="status">
      <Check :size="16" />已完成人机验证
      <button
        class="text-button captcha-retry"
        type="button"
        :disabled="disabled"
        @click="$emit('update:modelValue', '')"
      >
        重新验证
      </button>
    </div>
    <template v-else>
      <button
        v-if="!opened"
        class="button secondary full-width"
        type="button"
        :disabled="disabled"
        @click="open"
      >
        <ShieldCheck :size="16" />开始安全验证
      </button>
      <section v-else class="captcha-widget" aria-label="通用安全验证">
        <button
          class="icon-button captcha-close"
          type="button"
          aria-label="取消安全验证"
          @click="close"
        >
          <X :size="17" />
        </button>
        <div class="captcha-widget-heading">
          <ShieldCheck :size="17" /><strong>通用安全验证</strong>
          <button
            class="icon-button"
            type="button"
            aria-label="刷新验证码"
            :disabled="loading || verifying"
            @click="load"
          >
            <RefreshCw :size="15" />
          </button>
        </div>
        <p class="muted">拖动拼图块，对齐图片缺口；也可用方向键微调。</p>
        <div
          v-if="challenge"
          ref="canvas"
          class="captcha-canvas"
          :style="{aspectRatio: `${challenge.width} / ${challenge.height}`}"
        >
          <img
            class="captcha-background"
            :src="challenge.image"
            alt="需要完成拼图的人机验证图片"
            draggable="false"
          />
          <img
            class="captcha-piece"
            :class="{'captcha-piece-dragging': dragStart}"
            :src="challenge.thumb"
            :style="pieceStyle"
            alt="拼图块，可拖动或用方向键移动"
            role="slider"
            aria-label="拼图块位置"
            aria-orientation="horizontal"
            :aria-valuemin="0"
            :aria-valuemax="maximum.x"
            :aria-valuenow="point.x"
            :aria-valuetext="`横坐标 ${point.x}，纵坐标 ${point.y}`"
            tabindex="0"
            draggable="false"
            @pointerdown="startDrag"
            @pointermove="moveDrag"
            @pointerup="stopDrag"
            @pointercancel="stopDrag"
            @keydown="moveByKeyboard"
          />
        </div>
        <p v-else-if="loading" class="captcha-loading" role="status">
          正在准备图片…
        </p>
        <p v-if="error" class="error-message" role="alert">{{ error }}</p>
        <button
          class="button primary full-width"
          type="button"
          :disabled="!challenge || loading || verifying"
          @click="verify"
        >
          {{ verifying ? '正在核对…' : '确认拼图位置' }}
        </button>
      </section>
    </template>
  </div>
</template>
