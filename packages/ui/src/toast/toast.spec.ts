import { en, flushBehaviors } from '@ketpsi-net/ui-core';
import { toast } from './toast';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
  flushBehaviors();
});

const toasts = () => [...document.querySelectorAll<HTMLElement>('[kp-toast]')];

describe('toast', () => {
  it('creates a labelled region on first use and announces the text', () => {
    toast.success('Saved', { title: 'Cash box' });
    const region = document.querySelector('[kp-toast-region]')!;
    expect(region.getAttribute('popover')).toBe('manual');
    expect(region.getAttribute('aria-label')).toBe(en.text.notifications);
    expect(toasts()[0]!.getAttribute('kp-toast')).toBe('success');
    expect(toasts()[0]!.querySelector('[kp-toast-title]')!.textContent).toBe('Cash box');

    vi.advanceTimersByTime(60);
    expect(region.querySelector('[aria-live="polite"]')!.textContent).toBe('Cash box. Saved');
  });

  it('announces danger toasts assertively', () => {
    toast.danger('Failed');
    vi.advanceTimersByTime(60);
    expect(document.querySelector('[aria-live="assertive"]')!.textContent).toBe('Failed');
  });

  it('closes after its duration, but not while hovered', async () => {
    const ref = toast.show({ message: 'Hi', duration: 1000 });
    vi.advanceTimersByTime(600);
    ref.element.dispatchEvent(new Event('pointerenter'));
    vi.advanceTimersByTime(5000);
    expect(ref.element.isConnected).toBe(true);

    ref.element.dispatchEvent(new Event('pointerleave'));
    vi.advanceTimersByTime(400);
    await ref.dismissed;
    expect(ref.element.isConnected).toBe(false);
  });

  it('shows a countdown bar that pauses with the timer', () => {
    const ref = toast.show({ message: 'Hi', duration: 3000 });
    const bar = ref.element.querySelector('[kp-toast-progress]')!;
    expect(bar.getAttribute('aria-hidden')).toBe('true');
    expect(ref.element.style.getPropertyValue('--kp-toast-duration')).toBe('3000ms');
    ref.element.dispatchEvent(new Event('pointerenter'));
    expect(ref.element.hasAttribute('data-paused')).toBe(true);
    ref.element.dispatchEvent(new Event('pointerleave'));
    expect(ref.element.hasAttribute('data-paused')).toBe(false);

    expect(toast.show({ message: 'Stays', duration: 0 }).element.querySelector('[kp-toast-progress]')).toBeNull();
    expect(toast.show({ message: 'No bar', progress: false }).element.querySelector('[kp-toast-progress]')).toBeNull();
  });

  it('takes its default duration from the region, then from toast.configure()', async () => {
    try {
      expect(toast.configure({ duration: 2000 })).toEqual({ duration: 2000, progress: true });
      const first = toast.show('A');
      vi.advanceTimersByTime(2000);
      await first.dismissed;

      document.querySelector('[kp-toast-region]')!.setAttribute('duration', '500');
      const second = toast.show('B');
      expect(second.element.style.getPropertyValue('--kp-toast-duration')).toBe('500ms');
      vi.advanceTimersByTime(500);
      await second.dismissed;
    } finally {
      toast.configure({ duration: 5000 });
    }
  });

  it('keeps a toast with duration 0, runs its action and dismisses on ×', async () => {
    const undo = vi.fn();
    const ref = toast.show({ message: 'Deleted', duration: 0, action: { label: 'Undo', run: undo } });
    vi.advanceTimersByTime(60_000);
    expect(ref.element.isConnected).toBe(true);

    ref.element.querySelector<HTMLButtonElement>('[kp-toast-action]')!.click();
    expect(undo).toHaveBeenCalledOnce();
    await ref.dismissed;

    const other = toast.info('Note', { duration: 0 });
    const close = other.element.querySelector<HTMLButtonElement>('[kp-toast-close]')!;
    expect(close.getAttribute('aria-label')).toBe(en.text.close);
    close.click();
    await other.dismissed;
    expect(toasts()).toHaveLength(0);
  });

  it('keeps at most five toasts', async () => {
    const first = toast.show({ message: '1', duration: 0 });
    for (let index = 2; index <= 6; index += 1) toast.show({ message: String(index), duration: 0 });
    await first.dismissed;
    expect(toasts().map(element => element.textContent)).toEqual(['2', '3', '4', '5', '6']);
    toast.dismissAll();
  });
});
