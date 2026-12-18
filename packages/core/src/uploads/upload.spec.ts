import { KetPsiUI } from '../plugins/ketpsi-ui';
import { defineUploader, getUploader, onUploaderRegistered, registerUploader } from './upload';

describe('uploader registry', () => {
  it('registers by name, replaces, and notifies listeners of that name only', () => {
    const controller = new AbortController();
    let calls = 0;
    onUploaderRegistered('docs', () => calls++, controller.signal);
    const first = defineUploader({ upload: async () => 'a' });
    registerUploader('docs', first);
    registerUploader('other', first);
    expect(getUploader('docs')).toBe(first);
    expect(calls).toBe(1);

    const second = { upload: async () => 'b' };
    KetPsiUI.uploader('docs', second);
    expect(getUploader('docs')).toBe(second);
    expect(calls).toBe(2);

    controller.abort();
    registerUploader('docs', first);
    expect(calls).toBe(2);
    expect(getUploader('missing')).toBeUndefined();
  });
});
