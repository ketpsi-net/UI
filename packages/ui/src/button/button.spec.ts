import { defineBehavior, flushBehaviors, getBehavior } from '@ketpsi-net/ui-core';
import { KpButton } from './button';

beforeAll(() => defineBehavior(KpButton));
afterEach(() => {
  document.body.replaceChildren();
  flushBehaviors();
});

function render(html: string) {
  document.body.innerHTML = html;
  flushBehaviors();
  return document.body.firstElementChild as HTMLButtonElement | HTMLAnchorElement;
}

describe('kp-button', () => {
  it('attaches to buttons and links', () => {
    expect(getBehavior(render('<button kp-button>Save</button>'), KpButton)).toBeInstanceOf(KpButton);
    expect(getBehavior(render('<a kp-button href="#">Open</a>'), KpButton)).toBeInstanceOf(KpButton);
  });

  it('disables the button and runs the busy ring around it while loading', () => {
    const button = render('<button kp-button>Save</button>') as HTMLButtonElement;

    button.setAttribute('loading', '');
    flushBehaviors();
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('');
    expect(button.hasAttribute('kp-busy')).toBe(true);
    expect(button.querySelector('[kp-button-spinner]')).toBeNull();

    button.removeAttribute('loading');
    flushBehaviors();
    expect(button.disabled).toBe(false);
    expect(button.hasAttribute('aria-busy')).toBe(false);
    expect(button.hasAttribute('kp-busy')).toBe(false);
  });

  it('shows a spinner inside instead with loading="spinner", and switches between the two', () => {
    const button = render('<button kp-button>Save</button>') as HTMLButtonElement;

    button.setAttribute('loading', 'spinner');
    flushBehaviors();
    expect(button.querySelector('[kp-button-spinner]')).not.toBeNull();
    expect(button.hasAttribute('kp-busy')).toBe(false);

    button.setAttribute('loading', '');
    flushBehaviors();
    expect(button.querySelector('[kp-button-spinner]')).toBeNull();
    expect(button.hasAttribute('kp-busy')).toBe(true);

    button.removeAttribute('loading');
    flushBehaviors();
    expect(button.hasAttribute('kp-busy')).toBe(false);
    expect(button.disabled).toBe(false);
  });

  it('leaves a kp-busy the author set', () => {
    const button = render('<button kp-button kp-busy="40">Upload</button>') as HTMLButtonElement;
    button.setAttribute('loading', '');
    flushBehaviors();
    button.removeAttribute('loading');
    flushBehaviors();
    expect(button.getAttribute('kp-busy')).toBe('40');
  });

  it('keeps a button disabled when it was disabled before loading', () => {
    const button = render('<button kp-button disabled loading>Save</button>') as HTMLButtonElement;

    button.removeAttribute('loading');
    flushBehaviors();

    expect(button.disabled).toBe(true);
  });

  it('blocks clicks on a loading link', () => {
    const link = render('<a kp-button href="#target" loading>Open</a>');
    const onClick = vi.fn();
    document.body.addEventListener('click', onClick);

    link.click();

    expect(link.getAttribute('aria-disabled')).toBe('true');
    expect(onClick).not.toHaveBeenCalled();
    document.body.removeEventListener('click', onClick);
  });
});
