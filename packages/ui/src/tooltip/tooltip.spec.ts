import { defineBehavior, flushBehaviors, getBehavior } from '@ketpsi/ui-core';
import { KpTooltip } from './tooltip';

beforeAll(() => defineBehavior(KpTooltip));
afterEach(() => {
  document.body.replaceChildren();
  flushBehaviors();
  vi.useRealTimers();
});

function render(html: string) {
  document.body.innerHTML = html;
  flushBehaviors();
  const host = document.querySelector<HTMLElement>('[kp-tooltip]')!;
  const tooltip = getBehavior(host, KpTooltip)!;
  const popup = () => document.querySelector<HTMLElement>('[kp-tooltip-popup]')!;
  return { host, tooltip, popup };
}

const pointer = (type: string) => Object.assign(new Event(type), { pointerType: 'mouse' });

describe('kp-tooltip', () => {
  it('describes its element, or names it when it has no text', () => {
    const { host, popup } = render('<button kp-tooltip="Saves and closes">Save</button>');
    expect(host.getAttribute('aria-describedby')).toBe(popup().id);
    expect(popup().getAttribute('role')).toBe('tooltip');

    const icon = render('<button kp-tooltip="Delete"><span aria-hidden="true">x</span></button>');
    expect(icon.host.getAttribute('aria-labelledby')).toBe(icon.popup().id);
  });

  it('shows a copy of a template as rich content', () => {
    const { tooltip, popup } = render(`
      <span kp-tooltip tooltip-content="help">Rate</span>
      <template id="help"><strong>Daily rate</strong><p>Set at 10:00.</p></template>`);
    expect(popup().hasAttribute('data-rich')).toBe(true);
    expect(popup().querySelector('strong')!.textContent).toBe('Daily rate');
    tooltip.show();
    expect(tooltip.isOpen).toBe(true);
  });

  it('shows the children of a template that a framework filled without its content', () => {
    const { host, popup } = render('<span kp-tooltip>Rate</span><template id="help"></template>');
    const strong = document.createElement('strong');
    strong.textContent = 'Daily rate';
    document.getElementById('help')!.append(strong); // what React and Vue do
    host.setAttribute('tooltip-content', 'help');
    flushBehaviors();
    expect(popup().querySelector('strong')!.textContent).toBe('Daily rate');
  });

  it('copies its color, size and arrow onto the popup', () => {
    const { host, popup } = render('<span kp-tooltip="x" tooltip-color="danger" tooltip-size="lg">y</span>');
    expect(popup().getAttribute('color')).toBe('danger');
    expect(popup().getAttribute('size')).toBe('lg');
    host.setAttribute('tooltip-arrow', 'none');
    host.removeAttribute('tooltip-color');
    flushBehaviors();
    expect(popup().getAttribute('arrow')).toBe('none');
    expect(popup().hasAttribute('color')).toBe(false);
  });

  it('shows on hover after tooltip-delay', () => {
    vi.useFakeTimers();
    const { host, tooltip } = render('<button kp-tooltip="Save" tooltip-delay="50">S</button>');
    host.dispatchEvent(pointer('pointerenter'));
    vi.advanceTimersByTime(40);
    expect(tooltip.isOpen).toBe(false);
    vi.advanceTimersByTime(20);
    expect(tooltip.isOpen).toBe(true);
  });

  it('toggles on click with tooltip-trigger="click", and closes on a click elsewhere', () => {
    const { host, tooltip } = render('<button kp-tooltip="Help" tooltip-trigger="click">?</button><p>out</p>');
    host.dispatchEvent(pointer('pointerenter'));
    host.click();
    expect(tooltip.isOpen).toBe(true);
    document.querySelector('p')!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(tooltip.isOpen).toBe(false);
    host.click();
    host.click();
    expect(tooltip.isOpen).toBe(false);
  });

  it('opens only from code with tooltip-trigger="manual"', () => {
    vi.useFakeTimers();
    const { host, tooltip } = render('<button kp-tooltip="Saved" tooltip-trigger="manual">S</button>');
    host.dispatchEvent(pointer('pointerenter'));
    host.click();
    vi.advanceTimersByTime(1000);
    expect(tooltip.isOpen).toBe(false);
    tooltip.toggle();
    expect(tooltip.isOpen).toBe(true);
    tooltip.hide();
    expect(tooltip.isOpen).toBe(false);
  });
});
