/**
 * What a clicked element is, for a designer's selection and properties panel. A field is several elements (a
 * `kp-field` wrapper, its label, its control, the options inside a select), so a click on any of them selects the
 * whole field, and the panel shows the wrapper's settings (`span`) next to the control's (`min`, `required`).
 */
import { actionProperties, behaviorProperties, findCatalogItem, formCatalog, formProperties, type KpCatalogItem, type KpCatalogMatch, type KpPropertySpec } from './catalog';
import { ancestorsOf } from './edit';
import { attributeMap, walkElements, type KpHtmlElement, type KpHtmlNode } from './tree';

export interface KpElementDescription {
  /** The catalog item, when the element is part of one the catalog knows. */
  readonly item?: KpCatalogItem;
  /** The element to select and move: the item's root (a field's `kp-field` wrapper), or the element itself. */
  readonly root: KpHtmlElement;
  /** For a field: its control (the input, select, …). */
  readonly control?: KpHtmlElement;
  /** The settings of `root`. */
  readonly rootProperties: readonly KpPropertySpec[];
  /** The settings of `control`; empty when there is none. */
  readonly controlProperties: readonly KpPropertySpec[];
}

function fits(match: KpCatalogMatch, element: KpHtmlElement): boolean {
  if (match.element !== element.tag) return false;
  if (match.attribute && !element.attributes.some(item => item.name === match.attribute)) return false;
  const type = (element.attributes.find(item => item.name === 'type')?.value ?? 'text').toLowerCase();
  return !match.type || type === match.type;
}

/** The item `element` is the root or control of, with both parts, or `undefined`. */
function itemAt(element: KpHtmlElement, ancestors: readonly KpHtmlElement[]): { item: KpCatalogItem; root: KpHtmlElement; control?: KpHtmlElement } | undefined {
  // A wrapper first, such as a kp-field: the item is that of the first control inside it whose root it is. (A kp-field
  // with a span would otherwise read as a plain grid cell.)
  for (const { element: inner } of walkElements(element.children)) {
    const item = findCatalogItem({ tag: inner.tag, attributes: attributeMap(inner) });
    if (item?.control && fits(item.control, inner) && fits(item.match, element)) return { item, root: element, control: inner };
  }
  const direct = findCatalogItem({ tag: element.tag, attributes: attributeMap(element) });
  if (!direct) return undefined;
  if (direct.control && fits(direct.control, element)) {
    // The control: its root is the nearest ancestor that fits the item's root (a label around a checkbox, a kp-field).
    const root = ancestors.find(ancestor => fits(direct.match, ancestor));
    return root ? { item: direct, root, control: element } : { item: direct, root: element, control: element };
  }
  return { item: direct, root: element };
}

/** Where a property goes: `control` settings to the control, the rest to the root (everything, for an item without one). */
function split(specs: readonly KpPropertySpec[], hasControl: boolean): { root: KpPropertySpec[]; control: KpPropertySpec[] } {
  const root: KpPropertySpec[] = [];
  const control: KpPropertySpec[] = [];
  for (const spec of specs) (hasControl && spec.on === 'control' ? control : root).push(spec);
  return { root, control };
}

/**
 * Describes the element a designer clicked: which catalog item it belongs to, what to select, and the settings to show.
 * Walks up from the element, so a click on a field's label or on an option selects the field; layout items (a grid, a
 * card) are not walked up into, so what they hold is selected on its own. The form itself gets the
 * form's settings; an element no item knows is described on its own, with only the runtime's settings for a section.
 */
export function describeElement(tree: KpHtmlNode[], element: KpHtmlElement): KpElementDescription {
  if (element.tag === 'form') return { root: element, rootProperties: formProperties, controlProperties: [] };
  const ancestors = ancestorsOf(tree, element);
  const chain = [element, ...ancestors];
  for (let index = 0; index < chain.length; index++) {
    const candidate = chain[index]!;
    if (candidate.tag === 'form') break;
    const found = itemAt(candidate, chain.slice(index + 1));
    // A layout item (grid, card, tabs) does not take clicks on what it holds: a section inside a grid is the section.
    if (!found || (index > 0 && found.item.category === 'layout')) continue;
    const isField = !!found.control && found.control !== found.root;
    const own = split(found.item.properties, !!found.control);
    // Behavior settings: on a field, `control` ones go to the control and the rest (show/enable) to the wrapper.
    const behavior = split(found.item.category === 'action' ? actionProperties('host') : behaviorProperties, isField);
    return {
      item: found.item,
      root: found.root,
      ...(found.control ? { control: found.control } : {}),
      rootProperties: [...own.root, ...behavior.root.filter(spec => !own.root.some(mine => mine.attribute === spec.attribute))],
      controlProperties: isField ? [...own.control, ...behavior.control] : [],
    };
  }
  // Not a catalog item: a section can still be shown or enabled by a condition.
  const sectionProperties = behaviorProperties.filter(spec => spec.attribute === 'data-show-if' || spec.attribute === 'data-enable-if');
  return { root: element, rootProperties: sectionProperties, controlProperties: [] };
}

/** The catalog items of a category, in palette order (for a palette's groups). */
export function catalogByCategory(): ReadonlyMap<KpCatalogItem['category'], readonly KpCatalogItem[]> {
  const groups = new Map<KpCatalogItem['category'], KpCatalogItem[]>();
  for (const item of formCatalog) groups.set(item.category, [...(groups.get(item.category) ?? []), item]);
  return groups;
}
