import { defineBehavior, flushBehaviors, getBehavior } from '@ketpsi-net/ui-core';
import { KpField, KpForm, KpNumber } from '@ketpsi-net/ui';
import { defineFormModule, registerFormModule } from './form-module';
import { KpFormRuntime } from './form-runtime';
import { configureFormRequests } from './request';

beforeAll(() => {
  defineBehavior(KpForm);
  defineBehavior(KpField);
  defineBehavior(KpNumber);
  defineBehavior(KpFormRuntime);
});
afterEach(() => {
  document.body.replaceChildren();
  flushBehaviors();
  configureFormRequests({ fetch: globalThis.fetch, baseUrl: '', headers: {} });
});

function render(html: string) {
  document.body.innerHTML = html;
  flushBehaviors();
  const form = document.querySelector('form')!;
  return { form, runtime: getBehavior(form, KpFormRuntime)!, field: (name: string) => form.elements.namedItem(name) as HTMLInputElement };
}

function type(input: HTMLInputElement | HTMLSelectElement, value: string) {
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

/** A fake server: answers by method and URL, and records what was sent. */
function server(answers: Record<string, { status?: number; body: unknown }>) {
  const calls: { method: string; url: string; body: unknown }[] = [];
  configureFormRequests({
    fetch: (async (url: string, init: RequestInit) => {
      const method = init.method ?? 'GET';
      calls.push({ method, url, body: typeof init.body === 'string' ? JSON.parse(init.body) : init.body });
      const answer = answers[`${method} ${url}`] ?? { status: 404, body: { title: 'Not found' } };
      return new Response(JSON.stringify(answer.body), { status: answer.status ?? 200, headers: { 'Content-Type': 'application/json' } });
    }) as typeof fetch,
  });
  return calls;
}

const settle = () => new Promise(resolve => setTimeout(resolve, 0));

describe('kp-form-module markup', () => {
  it('keeps a computed field equal to its expression, through chains', () => {
    const { field } = render(`
      <form kp-form-module>
        <input name="amount" value="10" />
        <input name="rate" value="3" />
        <input name="subtotal" data-compute="amount * rate" readonly />
        <input name="total" data-compute="round(subtotal * 1.1, 2)" readonly />
      </form>`);
    expect(field('subtotal').value).toBe('30');
    expect(field('total').value).toBe('33');
    type(field('amount'), '20');
    expect(field('subtotal').value).toBe('60');
    expect(field('total').value).toBe('66');
  });

  it('writes a computed number through its component, so it is grouped and typed', () => {
    const { form, field } = render(`
      <form kp-form kp-form-module>
        <input name="a" value="1500" />
        <input type="text" kp-number group-separator name="b" data-compute="a * 1000" readonly />
      </form>`);
    expect(field('b').value).toBe('1,500,000');
    expect(getBehavior(form, KpForm)!.formValue['b']).toBe(1500000);
  });

  it('shows, enables and requires from conditions, and leaves hidden fields out of the value', () => {
    const { form, field } = render(`
      <form kp-form kp-form-module>
        <select name="kind"><option value="receipt">Receipt</option><option value="payment">Payment</option></select>
        <div kp-field data-show-if="kind == 'payment'"><label>Payee</label><input name="payee" /></div>
        <input name="note" data-enable-if="kind == 'payment'" />
        <input name="reason" data-required-if="kind == 'payment'" />
      </form>`);
    const section = field('payee').closest<HTMLElement>('[kp-field]')!;
    expect(section.hidden).toBe(true);
    expect(field('payee').disabled).toBe(true);
    expect(field('note').disabled).toBe(true);
    expect(field('reason').required).toBe(false);
    expect('payee' in getBehavior(form, KpForm)!.formValue).toBe(false);

    type(form.elements.namedItem('kind') as unknown as HTMLInputElement, 'payment');
    expect(section.hidden).toBe(false);
    expect(field('payee').disabled).toBe(false);
    expect(field('note').disabled).toBe(false);
    expect(field('reason').required).toBe(true);
  });

  it('does not enable a field the author disabled', () => {
    const { field } = render(`
      <form kp-form-module>
        <input name="flag" value="1" />
        <div data-show-if="flag == 1"><input name="locked" disabled /></div>
      </form>`);
    expect(field('locked').disabled).toBe(true);
  });

  it('checks data-valid-if with its message, and clears dependent fields', () => {
    const { field } = render(`
      <form kp-form-module>
        <input name="start" value="5" />
        <input name="end" value="3" data-valid-if="end >= start" data-message="The end comes after the start" />
        <input name="currency" value="USD" />
        <input name="rate" value="42" data-clear-on="currency" />
      </form>`);
    expect(field('end').validationMessage).toBe('The end comes after the start');
    type(field('end'), '9');
    expect(field('end').validity.valid).toBe(true);
    type(field('currency'), 'EUR');
    expect(field('rate').value).toBe('');
  });
});

describe('kp-form-module actions', () => {
  it('calls a web API when a field changes and writes fields from the answer', async () => {
    const calls = server({ 'GET /api/rates/EUR': { body: { rate: 1.1, on: '2026-12-12' } } });
    const { field } = render(`
      <form kp-form-module>
        <input name="currency" data-action="kp.request" data-url="/api/rates/{currency}" data-set="rate = response.rate; rateDate = response.on" />
        <input name="rate" />
        <input name="rateDate" />
        <input name="amount" value="100" />
        <input name="local" data-compute="amount * rate" />
      </form>`);
    type(field('currency'), 'EUR');
    await settle();
    await settle();
    expect(calls).toEqual([{ method: 'GET', url: '/api/rates/EUR', body: undefined }]);
    expect(field('rate').value).toBe('1.1');
    expect(field('rateDate').value).toBe('2026-12-12');
    expect(Number(field('local').value)).toBeCloseTo(110);
  });

  it('submits the form as JSON, and shows the server field errors under their fields', async () => {
    const calls = server({ 'POST /api/invoices': { status: 400, body: { title: 'Invalid', errors: { Amount: ['Too large'] } } } });
    const { form, field } = render(`
      <form kp-form kp-form-module data-submit-url="/api/invoices">
        <input name="amount" value="5" />
        <button type="submit" data-error="none">Save</button>
      </form>`);
    form.querySelector('button')!.click();
    await settle();
    await settle();
    expect(calls[0]).toMatchObject({ method: 'POST', url: '/api/invoices', body: { amount: '5' } });
    expect(field('amount').validationMessage).toBe('Too large');
    // The server's message holds until the field changes.
    type(field('amount'), '4');
    expect(field('amount').validity.valid).toBe(true);
  });

  it('loads the form from data-load-url with the page query, and sends kp-form-submitted after a save', async () => {
    const calls = server({
      'GET /api/invoices/': { body: { amount: 7, note: 'Hello' } },
      'PUT /api/invoices/7': { body: { id: 7 } },
    });
    const { form, field } = render(`
      <form kp-form-module data-load-url="/api/invoices/{query.id}" data-submit-url="/api/invoices/{amount}" data-submit-method="PUT">
        <input name="amount" />
        <input name="note" />
        <button type="submit">Save</button>
      </form>`);
    await settle();
    await settle();
    expect(field('amount').value).toBe('7');
    expect(field('note').value).toBe('Hello');
    const submitted = vi.fn();
    form.addEventListener('kp-form-submitted', event => submitted((event as CustomEvent).detail.response));
    form.querySelector('button')!.click();
    await settle();
    await settle();
    expect(calls[1]).toMatchObject({ method: 'PUT', url: '/api/invoices/7', body: { amount: '7', note: 'Hello' } });
    expect(submitted).toHaveBeenCalledWith({ id: 7 });
  });

  it('runs the module: setup, its actions and rules, and data-then after an action', async () => {
    const order: string[] = [];
    registerFormModule(
      'test-invoice',
      defineFormModule({
        setup: context => {
          order.push('setup');
          context.set('amount', 2);
        },
        actions: {
          double: context => {
            order.push('double');
            context.set('amount', Number(context.get('amount')) * 2);
          },
          later: async () => {
            order.push('later');
          },
        },
        rules: { even: context => (Number(context.get('amount')) % 2 ? 'Must be even' : '') },
      }),
    );
    const { form, field } = render(`
      <form kp-form-module="test-invoice">
        <input name="amount" data-validate="even" />
        <button type="button" data-action="double" data-then="later">Double</button>
      </form>`);
    expect(field('amount').value).toBe('2');
    form.querySelector('button')!.click();
    await settle();
    expect(field('amount').value).toBe('4');
    expect(order).toEqual(['setup', 'double', 'later']);
    type(field('amount'), '5');
    expect(field('amount').validationMessage).toBe('Must be even');
  });

  it('starts a form whose module is registered later', () => {
    const { field } = render(`<form kp-form-module="test-late"><input name="x" /></form>`);
    registerFormModule('test-late', { setup: context => context.set('x', 'ready') });
    expect(field('x').value).toBe('ready');
  });
});
