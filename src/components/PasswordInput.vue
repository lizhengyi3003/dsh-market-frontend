<script setup lang="ts">
import {useId, ref} from 'vue';
import {Eye, EyeOff} from '@lucide/vue';

withDefaults(
  defineProps<{
    label: string;
    autocomplete: string;
    minlength?: number;
    maxlength?: number;
    name?: string;
    placeholder?: string;
    required?: boolean;
    disabled?: boolean;
  }>(),
  {
    minlength: 0,
    maxlength: 128,
    name: '',
    placeholder: '',
    required: false,
    disabled: false,
  },
);

const model = defineModel<string>({required: true});
const inputId = useId();
const visible = ref(false);
</script>

<template>
  <div class="password-field">
    <label class="form-field" :for="inputId">{{ label }}</label>
    <div class="password-input-control">
      <input
        :id="inputId"
        v-model="model"
        :name="name"
        :type="visible ? 'text' : 'password'"
        :autocomplete="autocomplete"
        :minlength="minlength"
        :maxlength="maxlength"
        :placeholder="placeholder"
        :required="required"
        :disabled="disabled"
      />
      <button
        class="password-visibility"
        type="button"
        :aria-label="visible ? '隐藏密码' : '显示密码'"
        :aria-pressed="visible"
        :disabled="disabled"
        @click="visible = !visible"
      >
        <EyeOff v-if="visible" :size="18" aria-hidden="true" />
        <Eye v-else :size="18" aria-hidden="true" />
      </button>
    </div>
  </div>
</template>
