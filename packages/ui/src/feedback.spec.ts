import { defineBehavior, en, flushBehaviors, getBehavior, setLocale } from '@ketpsi/ui-core';
import { fa } from '@ketpsi/ui-locale-fa';
import { KpAlert } from './alert/alert';
import { KpLoading, withLoading } from './loading/loading';
import { KpSpinner } from './spinner/spinner';
import { KpTooltip } from './tooltip/tooltip';

beforeAll(() => {
  defineBehavior(KpAlert);
  defineBehavior(KpSpinner);
  defineBehavior(KpTooltip);
  defineBehavior(KpLoading);
});
afterEach(() => {
  setLocale(en);
  document.body.replaceChildren();
  flushBehaviors();
});

function render(html: string) {
  document.body.innerHTML = html;
  flushBehaviors();
  return document.body.firstElementChild as HTMLElement;
}

describe('kp-tooltip', () => {
  it('describes a labelled element and names an empty one', () => {
    const save = render('<button kp-tooltip="Saves and closes">Save</button>');
    const popup = document.getElementById(save.getAttribute('aria-describedby')!)!;
    expect(popup.getAttribute('role')).toBe('tooltip');
    expect(popup.textContent).toBe('Saves and closes');

    const icon = render('<button kp-tooltip="Delete"><span aria-hidden="true">🗑</span></button>');
    expect(document.getElementById(icon.getAttribute('aria-labelledby')!)!.textContent).toBe('Delete');
  });

  it('shows after a hover delay, hides on Escape, follows text changes and cleans up', () => {
    vi.useFakeTimers();
    const button = render('<button kp-tooltip="Hello">x</button>');
    const tooltip = getBehavior(button, KpTooltip)!;
    const popup = document.querySelector<HTMLElement>('[kp-tooltip-popup]')!;

    button.dispatchEvent(Object.assign(new Event('pointerenter'), { pointerType: 'mouse' }));
    expect(tooltip.isOpen).toBe(false);
    vi.advanceTimersByTime(400);
    expect(tooltip.isOpen).toBe(true);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(tooltip.isOpen).toBe(false);

    button.setAttribute('kp-tooltip', 'Changed');
    flushBehaviors();
    expect(popup.textContent).toBe('Changed');

    button.removeAttribute('kp-tooltip');
    flushBehaviors();
    expect(popup.isConnected).toBe(false);
    expect(button.hasAttribute('aria-describedby')).toBe(false);
    vi.useRealTimers();
  });
});

describe('kp-spinner', () => {
  it('is a localized progress bar unless hidden or labelled', () => {
    const spinner = render('<span kp-spinner></span>');
    expect(spinner.getAttribute('role')).toBe('progressbar');
    expect(spinner.getAttribute('aria-label')).toBe(en.text.loading);
    setLocale(fa);
    expect(spinner.getAttribute('aria-label')).toBe(fa.text.loading);

    expect(render('<span kp-spinner aria-hidden="true"></span>').hasAttribute('role')).toBe(false);
    expect(render('<span kp-spinner aria-label="Saving"></span>').getAttribute('aria-label')).toBe('Saving');
  });
});

describe('kp-alert', () => {
  it('adds a dismiss button that hides the alert unless kp-dismiss is canceled', () => {
    const alert = render('<div kp-alert type="warning" dismissible>Careful</div>');
    const close = alert.querySelector<HTMLButtonElement>('[kp-alert-close]')!;
    expect(close.getAttribute('aria-label')).toBe(en.text.close);

    const keep = (event: Event) => event.preventDefault();
    alert.addEventListener('kp-dismiss', keep);
    close.click();
    expect(alert.hidden).toBe(false);

    alert.removeEventListener('kp-dismiss', keep);
    close.click();
    expect(alert.hidden).toBe(true);

    alert.removeAttribute('dismissible');
    flushBehaviors();
    expect(alert.querySelector('[kp-alert-close]')).toBeNull();
  });
});

describe('kp-loading', () => {
  it('covers and blocks the element, then restores it', () => {
    const section = render('<section kp-loading="Saving…"><button>Go</button></section>');
    expect(section.inert).toBe(true);
    expect(section.getAttribute('aria-busy')).toBe('true');
    expect(section.querySelector('[kp-loading-text]')!.textContent).toBe('Saving…');
    expect(section.style.position).toBe('relative');

    section.removeAttribute('kp-loading');
    flushBehaviors();
    expect(section.inert).toBe(false);
    expect(section.hasAttribute('aria-busy')).toBe(false);
    expect(section.querySelector('[kp-loading-overlay]')).toBeNull();
    expect(section.style.position).toBe('');
  });

  it('withLoading keeps the overlay until the last overlapping call ends and returns the result', async () => {
    const section = render('<section></section>');
    let finishFirst!: (value: number) => void;
    const first = withLoading(new Promise<number>(resolve => (finishFirst = resolve)), section);
    const second = withLoading(async () => 2, section);

    await expect(second).resolves.toBe(2);
    expect(section.hasAttribute('kp-loading')).toBe(true);
    expect(section.querySelector('[kp-loading-text]')!.textContent).toBe(en.text.loading);

    finishFirst(1);
    await expect(first).resolves.toBe(1);
    expect(section.hasAttribute('kp-loading')).toBe(false);
  });

  it('withLoading leaves a kp-loading the page had set itself', async () => {
    const section = render('<section kp-loading="Saving"></section>');
    await expect(withLoading(async () => 1, section)).resolves.toBe(1);
    expect(section.getAttribute('kp-loading')).toBe('Saving');
  });

  it('withLoading removes the overlay when the work fails', async () => {
    const section = render('<section></section>');
    await expect(withLoading(Promise.reject(new Error('no')), section)).rejects.toThrow('no');
    expect(section.hasAttribute('kp-loading')).toBe(false);
  });
});
