# catalog.ts
[Source](../../src/authoring/catalog.ts) · Package: @ketpsi-net/ui-forms

## Purpose
What a form designer offers: the components it can place (its palette), the markup each one adds, and the settings each one has (its properties panel). The checker uses the same list to know which attributes are expected, so the designer and the checker always agree.

## API
| Member | Meaning |
|---|---|
| `formCatalog` | The `KpCatalogItem`s in palette order (see below) |
| `findCatalogItem({ tag, attributes })` | The item an element is, if any. Takes the tag and a `Map` of attributes (`attributeMap` from [tree](tree.md) makes one). The most specific match wins: an item that names an attribute scores 2 and one that names a type 1, so `input kp-number` is `number`, a bare `input` is `text` |
| `behaviorProperties` | Settings of a field or section from the forms runtime: `data-show-if`, `data-enable-if`, `data-required-if`, `data-compute`, `data-valid-if`, `data-message`, `data-validate`, `data-clear-on`, and the action settings on the control |
| `actionProperties(on)` | Settings of anything that runs an action: `data-action`, `data-action-on`, `data-url`, `data-method`, `data-body`, `data-set`, `data-then`, `data-success`, `data-error`; `on` is `host` or `control` |
| `formProperties` | Settings of the form: `kp-form-module`, `aria-label`, `data-load-url`, `data-load-set`, `data-submit-url`, `data-submit-method` |

## Types
| Type | Meaning |
|---|---|
| `KpCatalogItem` | `id`, `label` (English), `category`, `description`, `snippet`, `match`, optional `control`, `properties` |
| `KpCatalogCategory` | `field`, `choice`, `layout`, `action`, `display` |
| `KpCatalogMatch` | Which element an item is: `element`, optional `attribute` it must have, optional `type` (for `input`; a missing `type` counts as `text`) |
| `KpPropertySpec` | `attribute`, `label`, `kind`, and optionally `choices`, `default`, `description`, `on` (`host`, the item's root, or `control`, the input inside a field; default `host`) |
| `KpPropertyKind` | `text`, `number`, `boolean`, `choice`, `expression`, `assignments`, `url`, `field`, `fields`, `action`, `actions`, `rule`, `icon`, `lookup`, `mask`; it says how a designer edits the value and how it is checked |

`snippet` is the markup a designer inserts, with `{name}`, `{id}` and `{label}` placeholders that [snippet](snippet.md) fills. Field items are a `kp-field` wrapper around a `<label for="{id}">` and a control; `match` is the wrapper and `control` is the control inside it.

## The items
| Category | Items |
|---|---|
| field | `text`, `textarea`, `number`, `date`, `date-range`, `time`, `mask`, `password`, `lookup`, `select`, `tags`, `file`, `otp`, `autocomplete`, `slider`, `range-slider` |
| choice | `checkbox`, `switch`, `tristate`, `radio-group`, `checkbox-group`, `segmented`, `rating`, `list`, `pick-list`, `order-list` |
| layout | `grid`, `grid-cell`, `fieldset`, `card`, `tabs`, `divider` |
| action | `button`, `split-button` |
| display | `alert`, `badge`, `heading`, `subheading`, `paragraph`, `icon`, `progress`, `avatar` |

The properties of a field item are its control's own (with the `name` added) and the settings of the `kp-field` wrapper: `text-align` (`start|center|end`, inside the box), its place in a grid, `hint-display`, `error-display` and `label-position`.

Its place in a grid is the same set on every item that can be a grid child (fields and groups, `grid`, `grid-cell`, `fieldset`, `card`): columns (`span`, `span-sm` to `span-xl`, `start`), rows (`row`, `row-span`, 1 to 12) and its own alignment in its cell (`justify-self`, `align-self`: `start|center|end|stretch`). The `grid` item adds `kp-grid` (columns), `gap`, `rows` (1 to 12) and the alignment of all its children (`justify-items`, `align-items`).

`readonly` ("Read only": shown and sent, but the user can't reach or change it) is on every item the runtime honors it on. On the control for text, number, date, time, mask, password, autocomplete, select, lookup, tags, file, one-time code, slider, list, pick list, checkbox, switch and tri-state. On the host for the date range (its fieldset), the radio, checkbox and segmented groups (the `fieldset[kp-field]`), the rating, and the range slider (its `kp-field`, because its control is the wrapper of its two inputs).

The `fieldset` item is the group box: its snippet is a `fieldset[kp-fieldset]` that takes the whole row (`span="full"`), its `legend` (the title, from `{label}`; a designer edits it as the legend's text) and a `kp-grid` inside for its fields.

## Decisions and why
- **One list for the palette, the panel and the checker.** The module comment: so the designer and the checker always agree.
- **Date range is a `fieldset` of two fields** (`<name>_from` and `<name>_to`, each a `kp-date` field inside a `kp-fieldset kp-date-range`), not one control. The two inputs are ordinary named fields. (Stated as the design; no code comment gives a further reason.)
- **Checkbox, switch and tri-state are a `<label>` around the `<input>`**, with the label text after it, not a `kp-field` wrapper. Their `match` is the `label` and their `control` the input.
- **Groups (radio group, checkbox group, segmented, rating) are a `fieldset`** with a `legend` and `kp-field` on the fieldset itself.
- **Tree is not in the catalog**, because it has no form value.
- **Settings split between `host` and `control`.** `variant` means one thing on a button and another on a card, and a field's settings belong to either its wrapper or its control, so a spec says which element carries it (`on`). The checker uses this to check values per component (see [check](check.md)).
- **`choice` specs are tested.** `catalog.spec.ts` requires every `choice` spec to list its choices, a default to be one of them, property attributes to be lower case, ids to be unique and categories to be in palette order.

## Limits
- Labels and descriptions are English only; "a designer may translate them" (code comment).
- A `kp-mask` value is a mask name or a pattern and is not checked.
- Not every attribute of every component is listed; the checker accepts a few child-part attributes by a fixed list instead (see [check](check.md)).

## Related
[snippet](snippet.md) · [check](check.md) · [tree](tree.md) · [Authoring README](README.md)
