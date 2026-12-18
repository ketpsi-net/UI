/**
 * Turns a catalog item's snippet into tree nodes ready to insert: `{name}`, `{id}` and `{label}` are filled in, and the
 * name and id are made unique against the form they go into.
 */
import type { KpCatalogItem } from './catalog';
import { parseFormHtml } from './parse';
import { uniqueName, usedNames, type KpHtmlNode } from './tree';

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * The item's markup as nodes. `name` defaults to the item's id without its dashes (`date-range` → `daterange`, since a
 * formula cannot read a name with a dash); it and the id get a number when the form already uses
 * them (`amount`, `amount2`). `label` defaults to the item's label.
 */
export function fillSnippet(item: KpCatalogItem, form: readonly KpHtmlNode[] = [], values: { name?: string; label?: string } = {}): KpHtmlNode[] {
  const used = usedNames(form);
  const name = uniqueName(values.name ?? item.id.replace(/[^a-zA-Z0-9_$]/g, ''), used.names);
  const id = uniqueName(`field-${name}`, used.ids);
  const html = item.snippet.replace(/\{(name|id|label)\}/g, (_, key: string) => escape(key === 'name' ? name : key === 'id' ? id : (values.label ?? item.label)));
  return parseFormHtml(html).nodes.filter(node => node.type !== 'text' || node.text.trim());
}
