import { ChangeDetectionStrategy, Component, inject, Injectable, Injector, input, OnDestroy } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { injectDialogRef, KpModal } from './kp-modal';
import { KpMessageBox, KpToast } from './feedback';

@Injectable()
class Greeter {
  greet(name: string): string {
    return `Hello ${name}`;
  }
}

const destroyed: string[] = [];

@Component({
  selector: 'section[kp-test-greeting]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<p>{{ greeting() }}</p><button type="button" (click)="accept()">Accept</button>`,
})
class Greeting implements OnDestroy {
  readonly name = input.required<string>();
  readonly #greeter = inject(Greeter);
  readonly #dialog = injectDialogRef<string>();

  greeting() {
    return this.#greeter.greet(this.name());
  }

  accept(): void {
    this.#dialog.close(this.name().toUpperCase());
  }

  ngOnDestroy(): void {
    destroyed.push(this.name());
  }
}

describe('KpModal', () => {
  beforeAll(() => {
    // jsdom has no showModal; the library tests use the same stand-in.
    if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
      Object.assign(HTMLDialogElement.prototype, {
        showModal(this: HTMLDialogElement) {
          this.open = true;
        },
        close(this: HTMLDialogElement) {
          if (!this.open) return;
          this.open = false;
          this.dispatchEvent(new Event('close'));
        },
      });
    }
  });

  it('renders a component with inputs and the caller injector, and returns what it closes with', async () => {
    // Greeter is not in the root injector: it comes from the injector passed in, like a component's own providers.
    const injector = Injector.create({ providers: [Greeter], parent: TestBed.inject(Injector) });
    const ref = TestBed.inject(KpModal).open<Greeting, string>(Greeting, { title: 'Greet', inputs: { name: 'Ali' }, injector });

    expect(ref.element.open).toBe(true);
    expect(ref.body.querySelector('p')!.textContent).toBe('Hello Ali');

    ref.body.querySelector('button')!.click();
    await expect(ref.closed).resolves.toBe('ALI');
    expect(destroyed).toEqual(['Ali']);
    expect(ref.element.isConnected).toBe(false);
  });

  it('exposes toast and messageBox as injectables', () => {
    const toast = TestBed.inject(KpToast);
    const ref = toast.info('Hi', { duration: 0 });
    expect(ref.element.textContent).toContain('Hi');
    toast.dismissAll();
    expect(typeof TestBed.inject(KpMessageBox).confirm).toBe('function');
  });
});
