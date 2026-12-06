import {nextTick, onBeforeUnmount, onMounted, watch, type Ref} from 'vue';

/** Keep the modal navigation usable by touch, keyboard and short viewports. */
export function useNavigationDrawer(open: Ref<boolean>) {
  let previousFocus: HTMLElement | null = null;
  const desktop = matchMedia('(min-width: 961px)');
  function synchronize() {
    if (desktop.matches) open.value = false;
    const sidebar = document.getElementById('site-navigation');
    if (sidebar) sidebar.inert = !desktop.matches && !open.value;
  }
  function keyboard(event: KeyboardEvent) {
    if (!open.value) return;
    if (event.key === 'Escape') open.value = false;
    if (event.key !== 'Tab') return;
    const targets = Array.from(
      document.querySelectorAll<HTMLElement>(
        '.sidebar a[href], .sidebar button:not(:disabled)',
      ),
    ).filter(element => element.getClientRects().length > 0);
    const first = targets[0];
    const last = targets.at(-1);
    if (
      (event.shiftKey && document.activeElement === first) ||
      (!event.shiftKey && document.activeElement === last)
    ) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  }
  watch(open, async value => {
    document.body.classList.toggle('navigation-open', value);
    if (value) {
      previousFocus = document.activeElement as HTMLElement;
      await nextTick();
      synchronize();
      document.querySelector<HTMLButtonElement>('.mobile-close')?.focus();
    } else {
      synchronize();
      // Wait until Vue removes inert from the page before restoring focus.
      await nextTick();
      previousFocus?.focus({preventScroll: true});
    }
  });
  onMounted(() => {
    document.addEventListener('keydown', keyboard);
    desktop.addEventListener('change', synchronize);
    synchronize();
  });
  onBeforeUnmount(() => {
    document.body.classList.remove('navigation-open');
    document.removeEventListener('keydown', keyboard);
    desktop.removeEventListener('change', synchronize);
  });
}
