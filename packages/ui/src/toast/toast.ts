import { getBehavior, getLocale, KpBehavior, onLocaleChange, showPopover, upgrade } from '@ketpsi-net/ui-core';
import { ensureDefined } from '../internal/ensure-defined';

export type KpToastType = 'info' | 'success' | 'warning' | 'danger';

export interface KpToastOptions {
  /** Text (shown as text, never as HTML) or a node. */
  readonly message: string | Node;
  readonly title?: string;
  /** Default `info`. `danger` is announced at once (assertive); the others politely. */
  readonly type?: KpToastType;
  /**
   * Milliseconds before it closes by itself; `0` keeps it until dismissed. Paused while hovered or focused.
   * Default: the region's `duration` attribute, else `toast.configure()`, else 5000.
   */
  readonly duration?: number;
  /** Show a bar along the bottom that runs down until the toast closes. Default from `toast.configure()`: `true`. */
  readonly progress?: boolean;
  /** A button in the toast, e.g. Undo. Choosing it also dismisses the toast. */
  readonly action?: { readonly label: string; readonly run: () => void };
  /** Show the × button. Default `true`. */
  readonly dismissible?: boolean;
}

export interface KpToastRef {
  readonly element: HTMLElement;
  /** Resolves when the toast has left the page. */
  readonly dismissed: Promise<void>;
  dismiss(): void;
}

/** Page-wide defaults for toasts, changed with `toast.configure()`. */
export interface KpToastDefaults {
  /** Milliseconds before a toast closes; `0` keeps toasts until dismissed. */
  readonly duration: number;
  /** Whether toasts that close by themselves show the countdown bar. */
  readonly progress: boolean;
}

let defaults: KpToastDefaults = { duration: 5000, progress: true };
/** Older toasts are dismissed when more than this many are shown. */
const MAX_TOASTS = 5;

/**
 * `<div kp-toast-region>`: where toasts appear. `toast.show()` creates one at the end of `<body>` when the page has
 * none, as a manual popover, so toasts are drawn above modal dialogs. Place your own to choose where it lives.
 *
 * - `position`: `bottom-end` (default), `bottom-start`, `bottom-center`, `top-end`, `top-start`, `top-center`.
 * - `duration`: milliseconds before toasts here close by themselves, when `toast.show()` gives none.
 *
 * Screen readers hear each toast through two live regions inside the region: polite, and assertive for `danger`.
 */
export class KpToastRegion extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-toast-region';
  static readonly hosts = ['div', 'section', 'aside'];

  #polite: HTMLElement | undefined;
  #assertive: HTMLElement | undefined;
  readonly #toasts = new Set<KpToastRef>();

  override connected(): void {
    this.#polite = this.#announcer('polite');
    this.#assertive = this.#announcer('assertive');
    if (!this.host.hasAttribute('aria-label')) {
      this.host.setAttribute('aria-label', getLocale().text.notifications);
      onLocaleChange(locale => this.host.setAttribute('aria-label', locale.text.notifications), this.signal);
    }
  }

  override disconnected(): void {
    [...this.#toasts].forEach(toast => toast.dismiss());
    this.#polite?.remove();
    this.#assertive?.remove();
  }

  /** Shows a toast in this region. */
  add(options: KpToastOptions): KpToastRef {
    const type = options.type ?? 'info';
    const element = document.createElement('div');
    element.setAttribute('kp-toast', type);

    const content = document.createElement('div');
    content.setAttribute('kp-toast-content', '');
    if (options.title) {
      const title = document.createElement('strong');
      title.setAttribute('kp-toast-title', '');
      title.textContent = options.title;
      content.append(title);
    }
    const message = document.createElement('div');
    message.setAttribute('kp-toast-message', '');
    if (typeof options.message === 'string') message.textContent = options.message;
    else message.append(options.message);
    content.append(message);
    element.append(content);

    const duration = Math.max(0, options.duration ?? this.#defaultDuration());
    let dismissed = false;
    let resolveDismissed!: () => void;
    const timer = new PausableTimer(() => ref.dismiss(), duration, paused => element.toggleAttribute('data-paused', paused));
    const ref: KpToastRef = {
      element,
      dismissed: new Promise(resolve => (resolveDismissed = resolve)),
      dismiss: () => {
        if (dismissed) return;
        dismissed = true;
        timer.stop();
        this.#toasts.delete(ref);
        void leave(element).then(resolveDismissed);
      },
    };

    if (options.action) {
      const { label, run } = options.action;
      const action = button('kp-toast-action', label);
      action.setAttribute('kp-button', '');
      action.setAttribute('variant', 'text');
      action.setAttribute('size', 'sm');
      action.addEventListener('click', () => {
        run();
        ref.dismiss();
      });
      element.append(action);
    }
    if (options.dismissible !== false) {
      const close = button('kp-toast-close', '');
      close.setAttribute('aria-label', getLocale().text.close);
      close.addEventListener('click', () => ref.dismiss());
      element.append(close);
    }

    if (duration > 0 && (options.progress ?? defaults.progress)) {
      // A CSS animation as long as the timer; it pauses with the timer through [data-paused].
      const progress = document.createElement('div');
      progress.setAttribute('kp-toast-progress', '');
      progress.setAttribute('aria-hidden', 'true');
      element.style.setProperty('--kp-toast-duration', `${duration}ms`);
      element.append(progress);
    }

    // Reading or using a toast must not race its timer (WCAG 2.2.1).
    element.addEventListener('pointerenter', () => timer.pause());
    element.addEventListener('pointerleave', () => !element.contains(document.activeElement) && timer.resume());
    element.addEventListener('focusin', () => timer.pause());
    element.addEventListener('focusout', event => {
      if (!element.contains(event.relatedTarget as Node | null) && !element.matches(':hover')) timer.resume();
    });

    this.host.append(element);
    this.#toasts.add(ref);
    if (this.#toasts.size > MAX_TOASTS) [...this.#toasts][0]!.dismiss();
    if (this.host.hasAttribute('popover')) showPopover(this.host); // back on top of a dialog opened since
    this.#announce(type === 'danger' ? this.#assertive : this.#polite, [options.title, message.textContent].filter(Boolean).join('. '));
    timer.resume();
    return ref;
  }

  #defaultDuration(): number {
    const attribute = this.host.getAttribute('duration');
    const value = attribute === null || attribute.trim() === '' ? Number.NaN : Number(attribute);
    return Number.isFinite(value) ? value : defaults.duration;
  }

  /** Dismisses every toast in this region. */
  dismissAll(): void {
    [...this.#toasts].forEach(toast => toast.dismiss());
  }

  #announcer(politeness: 'polite' | 'assertive'): HTMLElement {
    const element = document.createElement('div');
    element.setAttribute('kp-toast-announcer', '');
    element.setAttribute('aria-live', politeness);
    element.setAttribute('aria-atomic', 'true');
    this.host.append(element);
    return element;
  }

  #announce(announcer: HTMLElement | undefined, text: string): void {
    if (!announcer) return;
    // Emptied first, then filled in a new task, so repeating the same text is announced again.
    announcer.textContent = '';
    setTimeout(() => (announcer.textContent = text), 50);
  }
}

function button(attribute: string, text: string): HTMLButtonElement {
  const element = document.createElement('button');
  element.type = 'button';
  element.setAttribute(attribute, '');
  element.textContent = text;
  return element;
}

/** Lets a leave animation (from `[data-leaving]` in CSS) finish, then removes the element. */
async function leave(element: HTMLElement): Promise<void> {
  element.setAttribute('data-leaving', '');
  const animations = typeof element.getAnimations === 'function' ? element.getAnimations() : [];
  await Promise.allSettled(animations.map(animation => animation.finished));
  element.remove();
}

class PausableTimer {
  #remaining: number;
  #started = 0;
  #handle: ReturnType<typeof setTimeout> | undefined;
  #stopped = false;

  constructor(
    private readonly callback: () => void,
    duration: number,
    /** Told when the countdown stops or starts running, so the progress bar can follow. */
    private readonly onPausedChange: (paused: boolean) => void = () => {},
  ) {
    this.#remaining = duration;
  }

  resume(): void {
    if (this.#stopped || this.#remaining <= 0 || this.#handle !== undefined) return;
    this.#started = Date.now();
    this.#handle = setTimeout(this.callback, this.#remaining);
    this.onPausedChange(false);
  }

  pause(): void {
    if (this.#handle === undefined) return;
    clearTimeout(this.#handle);
    this.#handle = undefined;
    this.#remaining -= Date.now() - this.#started;
    this.onPausedChange(true);
  }

  stop(): void {
    this.pause();
    this.#stopped = true;
  }
}

function region(): KpToastRegion {
  ensureDefined(KpToastRegion);
  let host = document.querySelector<HTMLElement>('[kp-toast-region]');
  if (!host) {
    host = document.createElement('div');
    host.setAttribute('kp-toast-region', '');
    host.setAttribute('popover', 'manual');
    document.body.append(host);
  }
  upgrade(host);
  return getBehavior(host, KpToastRegion)!;
}

function showToast(options: KpToastOptions | string): KpToastRef {
  return region().add(typeof options === 'string' ? { message: options } : options);
}

type TypedOptions = Omit<KpToastOptions, 'message' | 'type'>;

/**
 * Short, non-blocking notices.
 *
 * ```ts
 * toast.success('Saved');
 * toast.danger('Could not save', { title: 'Server error', duration: 0 });
 * toast.show({ message: 'Row deleted', action: { label: 'Undo', run: undo } });
 * toast.info('Synced', { duration: 3000, progress: false });
 * toast.configure({ duration: 8000 }); // the default for every toast after this
 * ```
 */
export const toast = {
  /** Changes the defaults for toasts shown after this call; returns the defaults now in force. */
  configure(changes: Partial<KpToastDefaults>): KpToastDefaults {
    defaults = { ...defaults, ...Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined)) };
    return defaults;
  },
  show: showToast,
  info: (message: string | Node, options: TypedOptions = {}) => showToast({ ...options, message, type: 'info' }),
  success: (message: string | Node, options: TypedOptions = {}) => showToast({ ...options, message, type: 'success' }),
  warning: (message: string | Node, options: TypedOptions = {}) => showToast({ ...options, message, type: 'warning' }),
  danger: (message: string | Node, options: TypedOptions = {}) => showToast({ ...options, message, type: 'danger' }),
  /** Dismisses every toast on the page. */
  dismissAll(): void {
    for (const host of document.querySelectorAll('[kp-toast-region]')) getBehavior(host, KpToastRegion)?.dismissAll();
  },
};
