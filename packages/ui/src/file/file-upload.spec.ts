import { defineBehavior, defineUploader, en, flushBehaviors, getBehavior, getFormValue, KetPsiUI, setLocale, type KpUploadContext } from '@ketpsi-net/ui-core';
import { KpField } from '../field/field';
import { KpFile } from './file';

beforeAll(() => {
  defineBehavior(KpFile);
  defineBehavior(KpField);
});
afterEach(() => {
  setLocale(en);
  document.body.replaceChildren();
  flushBehaviors();
});

interface Call {
  file: File;
  context: KpUploadContext;
  resolve(value: string | { id: string; name?: string; size?: number }): void;
  reject(error: unknown): void;
}

/** An uploader whose uploads finish when the test says so. */
function fakeUploader(name: string, withRemove = true) {
  const calls: Call[] = [];
  const removed: string[] = [];
  const removeSignals: AbortSignal[] = [];
  KetPsiUI.uploader(
    name,
    defineUploader({
      upload: (file, context) =>
        new Promise((resolve, reject) => {
          calls.push({ file, context, resolve, reject });
        }),
      ...(withRemove
        ? {
            remove: (reference: string, { signal }: { signal: AbortSignal }) => {
              removed.push(reference);
              removeSignals.push(signal);
            },
          }
        : {}),
    }),
  );
  return { calls, removed, removeSignals };
}

function render(html: string) {
  document.body.innerHTML = html;
  flushBehaviors();
  const input = document.querySelector<HTMLInputElement>('input[kp-file]')!;
  return {
    input,
    file: getBehavior(input, KpFile)!,
    items: () => [...document.querySelectorAll<HTMLElement>('[kp-file-item]')],
    statuses: () => [...document.querySelectorAll<HTMLElement>('[kp-file-item]')].map(item => item.dataset['status']),
    bar: () => document.querySelector<HTMLProgressElement>('[kp-file-progress]'),
    click: (selector: string, index = 0) => document.querySelectorAll<HTMLElement>(selector)[index]!.click(),
  };
}

function file(name: string, size = 10, type = ''): File {
  return new File([new Uint8Array(size)], name, { type, lastModified: 1 });
}

function choose(input: HTMLInputElement, files: File[]): void {
  Object.defineProperty(input, 'files', { value: files, configurable: true, writable: true });
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

/**
 * `new FormData(form)`, then the `formdata` event a browser fires at the form while it builds the data (jsdom
 * does not fire it), so listeners can change the entries.
 */
function formData(form: HTMLFormElement): FormData {
  const data = new FormData(form);
  form.dispatchEvent(Object.assign(new Event('formdata', { bubbles: true }), { formData: data }));
  return data;
}

const settle = () => new Promise(resolve => setTimeout(resolve));

describe('kp-file upload', () => {
  it('starts uploading a chosen file at once and shows indeterminate, then determinate progress', () => {
    const { calls } = fakeUploader('u1');
    const { input, bar, statuses } = render('<input type="file" kp-file upload="u1" name="doc">');
    const a = file('a.pdf');
    choose(input, [a]);
    expect(calls).toHaveLength(1); // the second event of one choice does not upload again
    expect(calls[0]!.file).toBe(a);
    expect(statuses()).toEqual(['uploading']);
    expect(bar()!.hasAttribute('value')).toBe(false);
    expect(bar()!.getAttribute('aria-label')).toBe('a.pdf');

    calls[0]!.context.progress(0.4);
    expect(bar()!.value).toBe(0.4);
    calls[0]!.context.progress(7);
    expect(bar()!.value).toBe(1);
  });

  it('gives the reference as the value, with name and size from the uploader, and fires input and change', async () => {
    const { calls } = fakeUploader('u2');
    const { input, file: behavior, statuses } = render('<form><input type="file" kp-file upload="u2" name="doc"></form>');
    const events: string[] = [];
    input.addEventListener('input', () => events.push('input'));
    input.addEventListener('change', () => events.push('change'));
    choose(input, [file('a.pdf', 100)]);
    expect(behavior.formValue).toBeNull();
    events.length = 0;

    calls[0]!.resolve({ id: 'ref-1', name: 'Contract.pdf', size: 2048 });
    await settle();
    expect(statuses()).toEqual(['done']);
    expect(behavior.formValue).toBe('ref-1');
    expect(getFormValue(input.form!)).toEqual({ doc: 'ref-1' });
    expect(events).toEqual(['input', 'change']);
    expect(document.querySelector('[kp-file-name]')!.textContent).toBe('Contract.pdf');
    expect(document.querySelector('[kp-file-size]')!.textContent).toBe('2 kB');
    expect(document.querySelector('[kp-file-live]')!.textContent).toBe('Contract.pdf uploaded');
  });

  it('gives a string[] with multiple, in order, and only the uploaded references', async () => {
    const { calls } = fakeUploader('u3');
    const { input, file: behavior } = render('<form><input type="file" kp-file upload="u3" name="docs" multiple></form>');
    expect(behavior.formValue).toEqual([]);
    choose(input, [file('a.pdf'), file('b.pdf', 20)]);
    expect(calls).toHaveLength(2);
    calls[1]!.resolve('B');
    await settle();
    expect(behavior.formValue).toEqual(['B']);
    calls[0]!.resolve('A');
    await settle();
    expect(behavior.formValue).toEqual(['A', 'B']);
    expect(getFormValue(input.form!)).toEqual({ docs: ['A', 'B'] });
  });

  it('is invalid while uploading and after a failure, with a localized message that kp-field shows', async () => {
    const { calls } = fakeUploader('u4');
    const { input } = render('<div kp-field><input type="file" kp-file upload="u4" name="doc"></div>');
    expect(input.validity.valid).toBe(true);
    choose(input, [file('a.pdf')]);
    expect(input.validity.valid).toBe(false);
    expect(input.validationMessage).toBe(en.text.uploadWaiting);
    expect(document.querySelector('[kp-field]')!.hasAttribute('data-invalid')).toBe(true);

    calls[0]!.reject(new Error('Disk full'));
    await settle();
    expect(input.validity.valid).toBe(false);
    expect(input.validationMessage).toBe(en.text.uploadFailed);
    expect(document.querySelector('[kp-file-error]')!.textContent).toBe('Disk full');
    expect(document.querySelector('[kp-file-item]')!.hasAttribute('data-invalid')).toBe(true);
    expect(document.querySelector('[kp-file-live]')!.textContent).toBe('a.pdf: Disk full');

    document.querySelector<HTMLElement>('[kp-file-retry]')!.click();
    expect(calls).toHaveLength(2);
    expect(input.validationMessage).toBe(en.text.uploadWaiting);
    calls[1]!.resolve('R');
    await settle();
    expect(input.validity.valid).toBe(true);
  });

  it('uses the general message on a failed chip when the uploader gave none, and names the buttons', async () => {
    const { calls } = fakeUploader('u5');
    const { input } = render('<input type="file" kp-file upload="u5">');
    choose(input, [file('a.pdf')]);
    expect(document.querySelector('[kp-file-remove]')!.getAttribute('aria-label')).toBe('Cancel upload of a.pdf');
    calls[0]!.reject(undefined);
    await settle();
    expect(document.querySelector('[kp-file-error]')!.textContent).toBe(en.text.uploadFailed);
    expect(document.querySelector('[kp-file-retry]')!.getAttribute('aria-label')).toBe('Retry a.pdf');
    expect(document.querySelector('[kp-file-remove]')!.getAttribute('aria-label')).toBe('Remove a.pdf');
  });

  it('retry() starts every failed upload again', async () => {
    const { calls } = fakeUploader('u6');
    const { input, file: behavior } = render('<input type="file" kp-file upload="u6" multiple>');
    choose(input, [file('a.pdf'), file('b.pdf')]);
    calls[0]!.reject(new Error('x'));
    calls[1]!.reject(new Error('y'));
    await settle();
    expect(behavior.failed).toBe(true);
    behavior.retry();
    expect(calls).toHaveLength(4);
    expect(behavior.uploading).toBe(true);
    expect(behavior.failed).toBe(false);
  });

  it('cancelling an upload aborts its signal and removes the chip; remove() is not called', async () => {
    const { calls, removed } = fakeUploader('u7');
    const { input, items, click, file: behavior } = render('<input type="file" kp-file upload="u7">');
    choose(input, [file('a.pdf')]);
    expect(calls[0]!.context.signal.aborted).toBe(false);
    click('[kp-file-remove]');
    expect(calls[0]!.context.signal.aborted).toBe(true);
    expect(items()).toHaveLength(0);
    expect(removed).toEqual([]);
    expect(input.validity.valid).toBe(true);

    calls[0]!.resolve('late'); // an answer that arrives after the cancel is ignored
    await settle();
    expect(behavior.formValue).toBeNull();
    expect(items()).toHaveLength(0);
  });

  it('removing an uploaded file calls the uploader remove with the reference; without remove it is only forgotten', async () => {
    const { calls, removed } = fakeUploader('u8');
    const { input, items, click, file: behavior } = render('<input type="file" kp-file upload="u8" multiple>');
    choose(input, [file('a.pdf'), file('b.pdf', 5)]);
    calls[0]!.resolve('A');
    calls[1]!.resolve('B');
    await settle();
    click('[kp-file-remove]', 0);
    expect(removed).toEqual(['A']);
    expect(items()).toHaveLength(1);
    expect(behavior.formValue).toEqual(['B']);
  });

  it('works when the uploader has no remove', async () => {
    const { calls } = fakeUploader('u9', false);
    const { input, items, click } = render('<input type="file" kp-file upload="u9">');
    choose(input, [file('a.pdf')]);
    calls[0]!.resolve('A');
    await settle();
    click('[kp-file-remove]');
    expect(items()).toHaveLength(0);
  });

  it('a form reset aborts running uploads and empties the field without calling remove', async () => {
    const { calls, removed } = fakeUploader('u10');
    const { input, items, file: behavior } = render('<form><input type="file" kp-file upload="u10" multiple><button type="reset">r</button></form>');
    choose(input, [file('a.pdf'), file('b.pdf', 5)]);
    calls[0]!.resolve('A');
    await settle();
    input.form!.reset();
    await settle();
    expect(calls[1]!.context.signal.aborted).toBe(true);
    expect(items()).toHaveLength(0);
    expect(behavior.formValue).toEqual([]);
    expect(removed).toEqual([]);
    expect(input.validity.valid).toBe(true);
  });

  it('aborts uploads when the field goes away', () => {
    const { calls } = fakeUploader('u11');
    const { input } = render('<input type="file" kp-file upload="u11">');
    choose(input, [file('a.pdf')]);
    input.remove();
    flushBehaviors();
    expect(calls[0]!.context.signal.aborted).toBe(true);
  });

  it('setValue shows references as done chips, using name and size when given, and fires no events', () => {
    fakeUploader('u12');
    const { input, file: behavior, statuses } = render('<form><input type="file" kp-file upload="u12" name="docs" multiple></form>');
    let events = 0;
    input.addEventListener('input', () => events++);
    input.addEventListener('change', () => events++);
    behavior.setValue(['r1', { id: 'r2', name: 'Invoice.pdf', size: 1536 }]);
    expect(statuses()).toEqual(['done', 'done']);
    expect([...document.querySelectorAll('[kp-file-name]')].map(name => name.textContent)).toEqual(['r1', 'Invoice.pdf']);
    expect([...document.querySelectorAll('[kp-file-size]')].map(size => size.textContent)).toEqual(['1.5 kB']);
    expect(behavior.formValue).toEqual(['r1', 'r2']);
    expect(getFormValue(input.form!)).toEqual({ docs: ['r1', 'r2'] });
    expect(events).toBe(0);
    expect(input.validity.valid).toBe(true);

    behavior.setValue(null);
    expect(statuses()).toEqual([]);
    expect(behavior.formValue).toEqual([]);
  });

  it('setValue on a single field keeps one reference, takes a bare string, and removing it calls remove', () => {
    const { removed } = fakeUploader('u13');
    const { file: behavior, click } = render('<input type="file" kp-file upload="u13" name="doc">');
    behavior.setValue('only');
    expect(behavior.formValue).toBe('only');
    behavior.setValue(['a', 'b']);
    expect(behavior.formValue).toBe('a');
    click('[kp-file-remove]');
    expect(removed).toEqual(['a']);
    expect(behavior.formValue).toBeNull();
  });

  it('a new choice replaces the file of a single field and cancels its running upload', () => {
    const { calls } = fakeUploader('u14');
    const { input, items } = render('<input type="file" kp-file upload="u14">');
    choose(input, [file('a.pdf')]);
    choose(input, [file('b.pdf')]);
    expect(calls[0]!.context.signal.aborted).toBe(true);
    expect(calls).toHaveLength(2);
    expect(items()).toHaveLength(1);
  });

  it('FormData holds the references and not the files; a disabled or unnamed field adds nothing', async () => {
    const { calls } = fakeUploader('u15');
    const { input } = render('<form><input type="file" kp-file upload="u15" name="docs" multiple><input name="title" value="T"></form>');
    choose(input, [file('a.pdf'), file('b.pdf', 5)]);
    calls[0]!.resolve('A');
    calls[1]!.resolve('B');
    await settle();
    const data = formData(input.form!);
    expect(data.getAll('docs')).toEqual(['A', 'B']);
    expect(data.get('title')).toBe('T');

    input.disabled = true;
    expect(formData(input.form!).has('docs')).toBe(false);
  });

  it('FormData has no entry for an empty upload field', () => {
    fakeUploader('u16');
    const { input } = render('<form><input type="file" kp-file upload="u16" name="doc"></form>');
    expect(formData(input.form!).has('doc')).toBe(false);
    expect(getFormValue(input.form!)).toEqual({ doc: null });
  });

  it('does not upload a file that breaks accept, max-size or max-files; it stays marked with the check message', () => {
    const { calls } = fakeUploader('u17');
    const { input, statuses } = render('<input type="file" kp-file upload="u17" accept=".pdf" max-size="100" multiple max-files="3">');
    choose(input, [file('a.txt'), file('big.pdf', 500), file('ok.pdf', 5), file('ok2.pdf', 6), file('ok3.pdf', 7)]);
    expect(calls.map(call => call.file.name)).toEqual(['ok.pdf']);
    expect(statuses()).toEqual(['invalid', 'invalid', 'uploading', 'invalid', 'invalid']);
    expect(input.validationMessage).toContain('a.txt');
  });

  it('waits for an uploader that is registered after the field, then uploads', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { input, statuses } = render('<input type="file" kp-file upload="late-one">');
    choose(input, [file('a.pdf')]);
    expect(statuses()).toEqual(['uploading']);
    const { calls } = fakeUploader('late-one');
    expect(calls).toHaveLength(1);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('a throwing uploader is a failed upload', async () => {
    KetPsiUI.uploader('u18', {
      upload: () => {
        throw new Error('sync boom');
      },
    });
    const { input, statuses } = render('<input type="file" kp-file upload="u18">');
    choose(input, [file('a.pdf')]);
    await settle();
    expect(statuses()).toEqual(['failed']);
    expect(document.querySelector('[kp-file-error]')!.textContent).toBe('sync boom');
  });

  it('input.value = "" clears the chips and cancels uploads', () => {
    const { calls } = fakeUploader('u19');
    const { input, items } = render('<input type="file" kp-file upload="u19">');
    choose(input, [file('a.pdf')]);
    input.value = '';
    expect(items()).toHaveLength(0);
    expect(calls[0]!.context.signal.aborted).toBe(true);
  });

  it('without upload nothing changes: the files are the value and nothing is sent', () => {
    const { calls } = fakeUploader('u20');
    const { input, file: behavior, items } = render('<form><input type="file" kp-file name="doc"></form>');
    const a = file('a.pdf');
    choose(input, [a]);
    expect(behavior.formValue).toBe(a);
    expect(behavior.uploader).toBeNull();
    expect(calls).toHaveLength(0);
    expect(items()[0]!.dataset['status']).toBeUndefined();
    expect(getFormValue(input.form!)).toEqual({ doc: a });
    expect(input.validity.valid).toBe(true);
  });

  it('adding the upload attribute later switches the field to uploads, removing it switches back', () => {
    const { calls } = fakeUploader('u21');
    const { input, file: behavior } = render('<input type="file" kp-file name="doc">');
    input.setAttribute('upload', 'u21');
    flushBehaviors();
    expect(behavior.uploader).toBe('u21');
    choose(input, [file('a.pdf')]);
    expect(calls).toHaveLength(1);
    input.removeAttribute('upload');
    flushBehaviors();
    expect(behavior.formValue).toBeNull();
    expect(calls[0]!.context.signal.aborted).toBe(true);
  });
});
