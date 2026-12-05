/** Shared measured-height motion; timing comes from the global motion tokens. */
export function animateDisclosure(
  element: HTMLDivElement,
  expanded: boolean,
  height: number,
) {
  const next = expanded ? element.scrollHeight : 0;
  const finish = () => {
    element.style.height = expanded ? 'auto' : '0px';
  };
  element.style.height = `${next}px`;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    finish();
    return undefined;
  }
  const style = getComputedStyle(element);
  const duration = parseFloat(style.getPropertyValue('--motion-normal'));
  const animation = element.animate(
    [
      {height: `${height}px`, opacity: expanded ? 0.4 : 1},
      {height: `${next}px`, opacity: expanded ? 1 : 0.4},
    ],
    {duration, easing: style.getPropertyValue('--motion-ease').trim()},
  );
  animation.onfinish = finish;
  return animation;
}
