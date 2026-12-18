import { defineBehavior, en, flushBehaviors, getBehavior, getFormValue, setLocale } from '@ketpsi-net/ui-core';
import { fa } from '@ketpsi-net/ui-locale-fa';
import { KpField } from '../field/field';
import { accepts, formatFileSize, KpFile, parseSize } from './file';

beforeAll(() => {
  defineBehavior(KpFile);
  defineBehavior(KpField);
});
afterEach(() => {
  setLocale(en);
  document.body.replaceChildren();
  flushBehaviors();
});

function render(html: string) {
  document.body.innerHTML = html;
  flushBehaviors();
  const input = document.querySelector<HTMLInputElement>('input[kp-file]')!;
  return {
    input,
    file: getBehavior(input, KpFile)!,
    box: () => document.querySelector<HTMLElement>('[kp-file-box]')!,
    names: () => [...document.querySelectorAll('[kp-file-name]')].map(name => name.textContent),
  };
}

function file(name: string, size = 10, type = ''): File {
  return new File([new Uint8Array(size)], name, { type, lastModified: 1 });
}

/** What the browser does when the user picks files in the dialog: `files` changes, then `input` and `change`. */
function choose(input: HTMLInputElement, files: File[]): void {
  Object.defineProperty(input, 'files', { value: files, configurable: true, writable: true });
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('kp-file', () => {
  it('hides the input and shows a box with the choose button and a placeholder, for one file or several', () => {
    const { input, box } = render('<input type="file" kp-file>');
    expect(input.hasAttribute('data-kp-enhanced')).toBe(true);
    expect(input.nextElementSibling).toBe(box());
    expect(box().querySelector('[kp-file-choose]')!.textContent).toBe(en.text.chooseFile);
    expect(box().querySelector('[kp-file-placeholder]')!.textContent).toBe(en.text.dropFile);

    input.multiple = true;
    input.setAttribute('multiple', '');
    flushBehaviors();
    expect(box().querySelector('[kp-file-choose]')!.textContent).toBe(en.text.chooseFiles);

    setLocale(fa);
    expect(box().querySelector('[kp-file-choose]')!.textContent).toBe(fa.text.chooseFiles);
  });

  it('shows a chosen file with its size, gives it as the form value, and replaces it on the next choice', () => {
    const { input, file: behavior, names, box } = render('<form><input type="file" kp-file name="receipt"></form>');
    const first = file('receipt.pdf', 2048);
    choose(input, [first]);
    expect(names()).toEqual(['receipt.pdf']);
    expect(document.querySelector('[kp-file-size]')!.textContent).toBe(formatFileSize(2048, en));
    expect(box().querySelector<HTMLElement>('[kp-file-placeholder]')!.hidden).toBe(true);
    expect(behavior.formValue).toBe(first);
    expect(getFormValue(document.querySelector('form')!)).toEqual({ receipt: first });

    choose(input, [file('other.pdf')]);
    expect(names()).toEqual(['other.pdf']);
  });

  it('adds to the list with multiple, without the same file twice, and gives an array', () => {
    const { input, file: behavior, names } = render('<input type="file" kp-file multiple>');
    const a = file('a.png');
    choose(input, [a, file('b.png')]);
    choose(input, [file('a.png'), file('c.png')]);
    expect(names()).toEqual(['a.png', 'b.png', 'c.png']);
    expect(behavior.formValue).toHaveLength(3);
    expect((behavior.formValue as File[])[0]).toBe(a);
  });

  it('removes a file with its button and fires input and change', () => {
    const { input, file: behavior, names } = render('<input type="file" kp-file multiple>');
    choose(input, [file('a.png'), file('b.png')]);
    const events: string[] = [];
    input.addEventListener('input', () => events.push('input'));
    input.addEventListener('change', () => events.push('change'));

    const remove = document.querySelectorAll<HTMLButtonElement>('[kp-file-remove]')[0]!;
    expect(remove.getAttribute('aria-label')).toBe('Remove a.png');
    remove.click();
    expect(names()).toEqual(['b.png']);
    expect(events).toEqual(['input', 'change']);
    expect(behavior.files).toHaveLength(1);
  });

  it('marks a file of a type not in accept or larger than max-size, and reports it as the error', () => {
    const { input, file: behavior } = render('<input type="file" kp-file multiple accept="image/*,.pdf" max-size="1KB">');
    choose(input, [file('photo.png', 100, 'image/png'), file('notes.txt', 100, 'text/plain')]);
    const items = document.querySelectorAll('[kp-file-item]');
    expect(items[0]!.hasAttribute('data-invalid')).toBe(false);
    expect(items[1]!.hasAttribute('data-invalid')).toBe(true);
    expect(input.validationMessage).toBe('notes.txt is not an allowed file type');

    behavior.setFiles([file('scan.pdf', 4096, 'application/pdf')]);
    expect(input.validationMessage).toBe(`scan.pdf is larger than ${formatFileSize(1024, en)}`);

    behavior.clear();
    expect(input.validationMessage).toBe('');
  });

  it('limits how many files with max-files', () => {
    const { input } = render('<input type="file" kp-file multiple max-files="2">');
    choose(input, [file('a'), file('b'), file('c')]);
    expect(input.validationMessage).toBe('Choose at most 2 files');
  });

  it('takes files dropped on the box, only the first without multiple', () => {
    const { names, box } = render('<input type="file" kp-file>');
    const over = new Event('dragover', { bubbles: true, cancelable: true });
    Object.defineProperty(over, 'dataTransfer', { value: { types: ['Files'], dropEffect: 'none' } });
    box().dispatchEvent(over);
    expect(over.defaultPrevented).toBe(true);
    expect(box().hasAttribute('data-dragover')).toBe(true);

    const drop = new Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(drop, 'dataTransfer', { value: { types: ['Files'], files: [file('a.pdf'), file('b.pdf')] } });
    box().dispatchEvent(drop);
    expect(drop.defaultPrevented).toBe(true);
    expect(box().hasAttribute('data-dragover')).toBe(false);
    expect(names()).toEqual(['a.pdf']);
  });

  it('ignores drops and disables remove buttons while disabled', () => {
    const { input, names, box } = render('<input type="file" kp-file multiple>');
    choose(input, [file('a.pdf')]);
    input.setAttribute('disabled', '');
    flushBehaviors();
    expect(box().hasAttribute('data-disabled')).toBe(true);
    expect(document.querySelector<HTMLButtonElement>('[kp-file-remove]')!.disabled).toBe(true);
    const drop = new Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(drop, 'dataTransfer', { value: { types: ['Files'], files: [file('b.pdf')] } });
    box().dispatchEvent(drop);
    expect(names()).toEqual(['a.pdf']);
  });

  it('shows its error in kp-field after a choice, and cleans up when removed', () => {
    document.body.innerHTML = '<div kp-field><label>Receipt</label><input type="file" kp-file accept=".pdf"></div>';
    flushBehaviors();
    const input = document.querySelector<HTMLInputElement>('input')!;
    choose(input, [file('photo.png', 10, 'image/png')]);
    expect(document.querySelector('[kp-error]')!.textContent).toBe('photo.png is not an allowed file type');

    input.removeAttribute('kp-file');
    flushBehaviors();
    expect(document.querySelector('[kp-file-box]')).toBeNull();
    expect(input.hasAttribute('data-kp-enhanced')).toBe(false);
    expect(input.validationMessage).toBe('');
  });
});

describe('file helpers', () => {
  it('reads sizes in bytes or with a unit', () => {
    expect(parseSize('2048')).toBe(2048);
    expect(parseSize('500KB')).toBe(500 * 1024);
    expect(parseSize('1.5 mb')).toBe(1.5 * 1024 * 1024);
    expect(parseSize('1GB')).toBe(1024 ** 3);
    expect(parseSize('big')).toBeNull();
    expect(parseSize(null)).toBeNull();
  });

  it('writes sizes in the right unit, with the locale digits', () => {
    expect(formatFileSize(512, en)).toMatch(/^512\s?byte/);
    expect(formatFileSize(1536, en)).toBe('1.5 kB');
    expect(formatFileSize(5 * 1024 * 1024, en)).toBe('5 MB');
    expect(formatFileSize(1536, fa)).toMatch(/۱٫۵/);
  });

  it('matches files against accept', () => {
    const png = file('Photo.PNG', 1, 'image/png');
    expect(accepts('', png)).toBe(true);
    expect(accepts('image/*', png)).toBe(true);
    expect(accepts('.png', png)).toBe(true);
    expect(accepts('image/png', png)).toBe(true);
    expect(accepts('.pdf, application/pdf', png)).toBe(false);
  });
});
