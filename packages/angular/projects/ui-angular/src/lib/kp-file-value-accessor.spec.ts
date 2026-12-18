import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { flushBehaviors } from '@ketpsi-net/ui-core';
import { KpFileValueAccessor } from './kp-file-value-accessor';
import { provideKetPsiUi } from './provide-ketpsi-ui';

interface Call {
  file: File;
  signal: AbortSignal;
  resolve(value: string): void;
}
const calls: Call[] = [];
const removed: string[] = [];

@Component({
  selector: 'section[kp-test-file-form]',
  imports: [ReactiveFormsModule, KpFileValueAccessor],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form">
      <input type="file" kp-file upload="ng-docs" formControlName="docs" multiple />
      <input type="file" kp-file upload="ng-docs" formControlName="single" />
    </form>
  `,
})
class FileForm {
  readonly form = new FormGroup({
    docs: new FormControl<string[]>(['saved-1'], { nonNullable: true }),
    single: new FormControl<string | null>(null),
  });
}

function choose(input: HTMLInputElement, files: File[]): void {
  Object.defineProperty(input, 'files', { value: files, configurable: true, writable: true });
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('KpFileValueAccessor', () => {
  beforeEach(() => {
    calls.length = 0;
    removed.length = 0;
    TestBed.configureTestingModule({
      providers: [
        provideKetPsiUi({
          uploaders: {
            'ng-docs': () => ({
              upload: (file, { signal }) => new Promise<string>(resolve => calls.push({ file, signal, resolve })),
              remove: reference => {
                removed.push(reference);
              },
            }),
          },
        }),
      ],
    });
  });

  async function render() {
    const fixture = TestBed.createComponent(FileForm);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    flushBehaviors();
    const element: HTMLElement = fixture.nativeElement;
    const inputs = element.querySelectorAll<HTMLInputElement>('input[kp-file]');
    return { fixture, element, multiple: inputs[0]!, single: inputs[1]!, form: fixture.componentInstance.form };
  }

  afterEach(() => document.body.replaceChildren());

  it('shows the written references as done chips', async () => {
    const { element, form } = await render();
    expect([...element.querySelectorAll('[kp-file-name]')].map(name => name.textContent)).toEqual(['saved-1']);
    form.controls.docs.setValue(['a', 'b']);
    expect([...element.querySelectorAll('[kp-file-name]')].map(name => name.textContent)).toEqual(['a', 'b']);
    form.controls.docs.reset([]);
    expect(element.querySelectorAll('[kp-file-item]')).toHaveLength(0);
  });

  it('gives Angular the references (string[] and string), and is invalid while uploading or after a failure', async () => {
    const { multiple, single, form } = await render();
    choose(multiple, [new File(['x'], 'a.pdf', { lastModified: 1 })]);
    choose(single, [new File(['y'], 'b.pdf', { lastModified: 1 })]);
    expect(form.controls.docs.invalid).toBe(true);
    expect(form.controls.docs.errors).toEqual({ upload: 'Wait for the upload to finish' });
    expect(form.controls.single.invalid).toBe(true);
    expect(form.valid).toBe(false);

    calls[0]!.resolve('ref-a');
    calls[1]!.resolve('ref-b');
    await new Promise(resolve => setTimeout(resolve));
    expect(form.value).toEqual({ docs: ['saved-1', 'ref-a'], single: 'ref-b' });
    expect(form.valid).toBe(true);
  });

  it('cancels a running upload when the control is reset, and removes through the uploader', async () => {
    const { element, multiple, form } = await render();
    choose(multiple, [new File(['x'], 'a.pdf', { lastModified: 1 })]);
    form.controls.docs.reset([]);
    expect(calls[0]!.signal.aborted).toBe(true);
    expect(form.controls.docs.valid).toBe(true);

    form.controls.docs.setValue(['keep']);
    element.querySelector<HTMLElement>('[kp-file-remove]')!.click();
    expect(removed).toEqual(['keep']);
    expect(form.value.docs).toEqual([]);
  });

  it('is marked touched when focus leaves the field, and disables the input', async () => {
    const { multiple, form } = await render();
    expect(form.controls.docs.touched).toBe(false);
    multiple.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    expect(form.controls.docs.touched).toBe(true);
    form.controls.docs.disable();
    await new Promise(resolve => setTimeout(resolve));
    expect(multiple.disabled).toBe(true);
  });
});
