import { KpBehavior } from './behavior';
import { defineBehavior, flushBehaviors, getBehavior, isBehaviorDefined, upgrade } from './registry';

type Call = [event: string, ...details: (string | null)[]];

/** Each test defines its own attribute, because definitions are global and can't be removed. */
function createRecorder(attribute: string, options: { hosts?: string[]; observed?: string[] } = {}) {
  const calls: Call[] = [];
  class Recorder extends KpBehavior<HTMLElement> {
    static readonly attribute = attribute;
    static readonly hosts = options.hosts;
    static readonly observedAttributes = options.observed;
    override connected() {
      calls.push(['connected']);
      this.host.addEventListener('click', () => calls.push(['click']), { signal: this.signal });
    }
    override disconnected() {
      calls.push(['disconnected']);
    }
    override attributeChanged(name: string, oldValue: string | null, newValue: string | null) {
      calls.push(['attribute', name, oldValue, newValue]);
    }
  }
  return { Recorder, calls };
}

const mount = (html: string) => {
  const container = document.createElement('div');
  container.innerHTML = html;
  document.body.append(container);
  return container;
};

afterEach(() => {
  document.body.replaceChildren();
  flushBehaviors();
});

describe('behavior registry', () => {
  it('upgrades elements that are already in the document when a behavior is defined', () => {
    const container = mount('<button kp-existing="a"></button>');
    const { Recorder, calls } = createRecorder('kp-existing');

    defineBehavior(Recorder);

    expect(calls).toEqual([['attribute', 'kp-existing', null, 'a'], ['connected']]);
    expect(getBehavior(container.firstElementChild!, Recorder)).toBeInstanceOf(Recorder);
    expect(isBehaviorDefined('kp-existing')).toBe(true);
  });

  it('attaches to elements added later and detaches when they are removed', () => {
    const { Recorder, calls } = createRecorder('kp-added');
    defineBehavior(Recorder);

    const container = mount('<span><button kp-added></button></span>');
    flushBehaviors();
    expect(calls).toEqual([['attribute', 'kp-added', null, ''], ['connected']]);

    container.remove();
    flushBehaviors();
    expect(calls.at(-1)).toEqual(['disconnected']);
  });

  it('removes listeners added with the behavior signal when it detaches', () => {
    const { Recorder, calls } = createRecorder('kp-signal');
    defineBehavior(Recorder);
    const button = mount('<button kp-signal></button>').querySelector('button')!;
    flushBehaviors();

    button.click();
    button.removeAttribute('kp-signal');
    flushBehaviors();
    button.click();

    expect(calls.filter(([event]) => event === 'click')).toHaveLength(1);
    expect(getBehavior(button, Recorder)).toBeUndefined();
  });

  it('keeps the behavior when an element is moved inside the document', () => {
    const { Recorder, calls } = createRecorder('kp-moved');
    defineBehavior(Recorder);
    const container = mount('<button kp-moved></button><section></section>');
    flushBehaviors();
    const button = container.querySelector('button')!;
    const before = getBehavior(button, Recorder);

    container.querySelector('section')!.append(button);
    flushBehaviors();

    expect(getBehavior(button, Recorder)).toBe(before);
    expect(calls.filter(([event]) => event === 'disconnected')).toHaveLength(0);
  });

  it('reports changes of its own attribute and of observed attributes', () => {
    const { Recorder, calls } = createRecorder('kp-observed', { observed: ['loading'] });
    defineBehavior(Recorder);
    const button = mount('<button kp-observed="x" loading></button>').querySelector('button')!;
    flushBehaviors();
    calls.length = 0;

    button.setAttribute('kp-observed', 'y');
    button.removeAttribute('loading');
    button.setAttribute('title', 'not observed');
    flushBehaviors();

    expect(calls).toEqual([
      ['attribute', 'kp-observed', 'x', 'y'],
      ['attribute', 'loading', '', null],
    ]);
  });

  it('refuses elements that are not in hosts and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { Recorder, calls } = createRecorder('kp-hosted', { hosts: ['button'] });
    defineBehavior(Recorder);

    mount('<div kp-hosted></div><div kp-hosted></div><button kp-hosted></button>');
    flushBehaviors();

    expect(calls.filter(([event]) => event === 'connected')).toHaveLength(1);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  it('upgrades detached content on demand', () => {
    const { Recorder } = createRecorder('kp-detached');
    defineBehavior(Recorder);
    const fragment = document.createElement('div');
    fragment.innerHTML = '<button kp-detached></button>';

    upgrade(fragment);

    expect(getBehavior(fragment.firstElementChild!, Recorder)).toBeInstanceOf(Recorder);
  });

  it('rejects invalid and duplicate attributes', () => {
    const { Recorder: Invalid } = createRecorder('button');
    expect(() => defineBehavior(Invalid)).toThrow(/not a valid behavior attribute/);

    const { Recorder: First } = createRecorder('kp-duplicate');
    const { Recorder: Second } = createRecorder('kp-duplicate');
    defineBehavior(First);
    expect(() => defineBehavior(First)).not.toThrow();
    expect(() => defineBehavior(Second)).toThrow(/already defined/);
  });
});
