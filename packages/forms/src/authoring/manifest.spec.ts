import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { checkFormTree, formManifest, parseFormHtml } from './index';

const manifestOf = (html: string) => formManifest(parseFormHtml(html).nodes);
const field = (html: string, name: string) => manifestOf(html).fields.find(entry => entry.name === name)!;

describe('formManifest', () => {
  it('gives each field its value type, fixed rules and lookup', () => {
    const { fields } = manifestOf(`<form kp-form-module="t">
      <input name="title" required minlength="3" maxlength="80" pattern="[A-Z].*">
      <input name="amount" kp-number min="0" max="5000" required>
      <input name="due" kp-date min="2024-01-01">
      <input name="at" kp-date time>
      <input name="opens" kp-time>
      <select name="assignee" kp-lookup="users" server-search required></select>
      <select name="branches" kp-lookup="branches" multiple></select>
      <select name="priority"><option value=""></option><option value="low">Low</option><option>High</option></select>
      <input type="checkbox" name="urgent">
      <input type="checkbox" name="changed" kp-checkbox kp-tristate>
      <input type="checkbox" name="tags" value="a"><input type="checkbox" name="tags" value="b">
      <input type="radio" name="kind" value="in" required><input type="radio" name="kind" value="out">
      <input type="text" name="labels" kp-tags>
      <input type="text" name="card" kp-mask="card">
      <input type="file" name="docs" kp-file upload="documents" multiple accept=".pdf" max-size="5MB" max-files="3">
      <input name="ref" readonly><input name="old" disabled>
      <button name="go" type="submit">Go</button>
    </form>`);
    const byName = Object.fromEntries(fields.map(entry => [entry.name, entry]));
    expect(fields.map(entry => entry.name)).not.toContain('go');
    expect(byName['title']).toEqual({ name: 'title', type: 'string', multiple: false, required: true, minLength: 3, maxLength: 80, pattern: '[A-Z].*', conditions: [] });
    expect(byName['amount']).toMatchObject({ type: 'number', required: true, min: 0, max: 5000 });
    expect(byName['due']).toMatchObject({ type: 'date', min: '2024-01-01' });
    expect([byName['at']!.type, byName['opens']!.type]).toEqual(['datetime', 'time']);
    expect(byName['assignee']).toMatchObject({ type: 'lookup', lookup: 'users', multiple: false, required: true });
    expect(byName['branches']).toMatchObject({ type: 'lookup', lookup: 'branches', multiple: true });
    expect(byName['priority']).toMatchObject({ type: 'string', options: ['low', 'High'] });
    expect(byName['urgent']).toMatchObject({ type: 'boolean', multiple: false });
    expect(byName['changed']).toMatchObject({ type: 'boolean', nullable: true });
    expect(byName['tags']).toMatchObject({ type: 'string', multiple: true, options: ['a', 'b'] });
    expect(byName['kind']).toMatchObject({ type: 'string', required: true, options: ['in', 'out'] });
    expect(byName['labels']).toMatchObject({ multiple: true });
    expect(byName['card']).toMatchObject({ type: 'string', mask: 'card' });
    expect(byName['docs']).toMatchObject({ type: 'file', multiple: true, accept: '.pdf', maxSize: '5MB', maxFiles: 3 });
    expect([byName['ref']!.readonly, byName['old']!.disabled]).toEqual([true, true]);
  });

  it('lists the rules it cannot state, and a required field that can be hidden is not plainly required', () => {
    const html = `<form kp-form-module="t">
      <select name="kind"><option>payment</option><option>receipt</option></select>
      <fieldset data-show-if="kind == 'payment'">
        <div kp-field data-enable-if="!empty(kind)"><label for="p">Payee</label><input id="p" name="payee" required></div>
      </fieldset>
      <input name="note" data-required-if="amount > 100" data-valid-if="len(note) < 200" data-message="Too long" data-validate="noBadWords">
      <input name="amount" kp-number data-compute="round(rate * 2)" readonly>
    </form>`;
    expect(field(html, 'payee')).toMatchObject({
      required: false,
      requiredWhenShown: true,
      conditions: [
        { rule: 'enable-if', expression: '!empty(kind)', from: 'section' },
        { rule: 'show-if', expression: "kind == 'payment'", from: 'section' },
      ],
    });
    expect(field(html, 'note').conditions).toEqual([
      { rule: 'required-if', expression: 'amount > 100', from: 'field' },
      { rule: 'valid-if', expression: 'len(note) < 200', message: 'Too long', from: 'field' },
      { rule: 'validate', expression: 'noBadWords', from: 'field' },
    ]);
    expect(field(html, 'amount')).toMatchObject({ readonly: true, conditions: [{ rule: 'compute', expression: 'round(rate * 2)', from: 'field' }] });
  });

  it('describes the sample invoice form, which passes the checker, as plain JSON', () => {
    const nodes = parseFormHtml(readFileSync(resolve('packages/forms/src/authoring/fixtures/invoice-form.html'), 'utf8')).nodes;
    expect(checkFormTree(nodes).ok).toBe(true);
    const manifest = formManifest(nodes);
    expect(manifest.fields.length).toBeGreaterThan(3);
    expect(JSON.parse(JSON.stringify(manifest))).toEqual(manifest);
  });

  it('marks a field read-only from its group, its field or a section, as the runtime does', () => {
    const html = `<form>
      <fieldset kp-field readonly><legend>Kind</legend><label><input type="radio" name="kind" value="a"> A</label><label><input type="radio" name="kind" value="b"> B</label></fieldset>
      <fieldset kp-fieldset kp-date-range readonly><div kp-field><input kp-date name="d_from"></div></fieldset>
      <div kp-field><label>S</label><select name="status" readonly><option>1</option></select></div>
      <fieldset kp-field><legend>Mixed</legend><label><input type="radio" name="mixed" value="a" readonly> A</label><label><input type="radio" name="mixed" value="b"> B</label></fieldset>
    </form>`;
    expect(field(html, 'kind').readonly).toBe(true);
    expect(field(html, 'd_from').readonly).toBe(true);
    expect(field(html, 'status').readonly).toBe(true);
    expect(field(html, 'mixed').readonly).toBeUndefined();
  });
});
