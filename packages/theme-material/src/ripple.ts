/**
 * The elements that ripple from the press point: buttons, menu items, tabs, list, lookup and tree rows, calendar
 * days and arrows, page buttons, accordion headers, sortable table headers and buttons inside a field.
 */
export const RIPPLE_TARGETS = [
  '[kp-button]',
  "[kp-menu] [role='menuitem']",
  '[kp-tab]',
  "[kp-list] > [role='option']",
  "[kp-lookup-list] > [role='option']",
  '[kp-tree] li > :first-child:not(ul, ol)',
  '[kp-tree] li:not(:has(> *))',
  '[kp-date-nav]',
  '[kp-date-grid] button',
  '[kp-pagination-list] button',
  'details[kp-accordion] > summary',
  'table[kp-data-table] th[kp-sortable]',
  '[kp-field] > button:is([kp-prefix], [kp-suffix])',
].join(', ');

/** Checkboxes, radios and switches: a round halo around the control (the switch's thumb) instead. */
export const RIPPLE_CHOICES = 'input:is([kp-checkbox], [kp-radio], [kp-switch])';

/**
 * Starts Material's press ripple. On a press (pointer, or Enter / Space on the keyboard) it sets the press point and
 * the circle's size as private custom properties on the pressed element and marks it `data-kp-ripple="in"`; on release
 * it marks it `out`. A checkbox, radio or switch is marked too when its label is pressed; its halo is centered on the
 * control, so it ignores the press point. The Material theme's CSS draws and fades the circle; with another theme
 * nothing shows. Elements are never added to the page, so framework-rendered markup stays as rendered.
 *
 * @returns A function that stops it.
 */
export function installRipple(root: Document | HTMLElement = document): () => void {
  const controller = new AbortController();
  const { signal } = controller;
  let pressed: HTMLElement | null = null;

  const release = () => {
    if (pressed) pressed.dataset['kpRipple'] = 'out';
    pressed = null;
  };

  root.addEventListener(
    'pointerdown',
    event => {
      const pointer = event as PointerEvent;
      if (pointer.button !== 0) return;
      const target = rippleTarget(pointer.target);
      if (!target) return;
      const rect = target.getBoundingClientRect();
      start(target, pointer.clientX - rect.left, pointer.clientY - rect.top);
      pressed = target;
    },
    { signal, passive: true },
  );
  root.addEventListener(
    'keydown',
    event => {
      const key = event as KeyboardEvent;
      if (key.repeat || (key.key !== 'Enter' && key.key !== ' ')) return;
      const target = rippleTarget(key.target);
      if (!target) return;
      const rect = target.getBoundingClientRect();
      start(target, rect.width / 2, rect.height / 2);
      pressed = target;
    },
    { signal },
  );
  for (const type of ['pointerup', 'pointercancel', 'keyup', 'dragstart']) {
    root.addEventListener(type, release, { signal, passive: true });
  }
  // A press that leaves the window (or a dialog that closes on it) still has to fade.
  window.addEventListener('blur', release, { signal });

  return () => {
    release();
    controller.abort();
  };
}

/**
 * A plugin for `KetPsiUI.use(...)` (and `provideKetPsiUi({ plugins })` in Angular) that starts the ripple once for
 * the page. Does nothing where there is no `document` (server rendering).
 */
export const materialRipple: { readonly name: string; install(): void } = {
  name: 'material-ripple',
  install() {
    if (typeof document !== 'undefined') installRipple();
  },
};

function rippleTarget(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  // Pressing a choice's label ripples the choice, as in Material.
  const control = target.closest('label')?.control;
  const element =
    control instanceof HTMLInputElement && control.matches(RIPPLE_CHOICES)
      ? control
      : target.matches(RIPPLE_CHOICES)
        ? (target as HTMLElement)
        : target.closest<HTMLElement>(RIPPLE_TARGETS);
  // Disabled itself, in a disabled fieldset, or inside something marked disabled (a disabled list or tree item).
  return element && !element.matches(':disabled') && !element.closest("[aria-disabled='true']") ? element : null;
}

function start(element: HTMLElement, x: number, y: number): void {
  const { width, height } = element.getBoundingClientRect();
  // The circle must reach the farthest corner from the press point.
  const radius = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
  element.style.setProperty('--_md-ripple-x', `${x}px`);
  element.style.setProperty('--_md-ripple-y', `${y}px`);
  element.style.setProperty('--_md-ripple-size', `${radius}px`);
  // Remove and re-add so the animation starts again on a quick second press.
  delete element.dataset['kpRipple'];
  void element.offsetWidth;
  element.dataset['kpRipple'] = 'in';
}
