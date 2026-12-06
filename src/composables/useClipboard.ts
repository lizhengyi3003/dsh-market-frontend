import {onBeforeUnmount, ref} from 'vue';

/** Share copy feedback and clear the reset timer when its view is removed. */
export function useClipboard(readValue: () => string, fallback: string) {
  const copied = ref(false);
  const error = ref('');
  let timer: ReturnType<typeof setTimeout> | undefined;
  async function copy() {
    error.value = '';
    try {
      await navigator.clipboard.writeText(readValue());
      copied.value = true;
      clearTimeout(timer);
      timer = setTimeout(() => {
        copied.value = false;
      }, 2000);
    } catch {
      error.value = fallback;
    }
  }
  onBeforeUnmount(() => clearTimeout(timer));
  return {copied, error, copy};
}
