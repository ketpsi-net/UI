# navigation.ts / navigation.css
[Source (ts)](../../src/navigation/navigation.ts) · [Source (css)](../../src/navigation/navigation.css) · Package: @ketpsi/ui

## Purpose
Three navigation components in one file: `KpBreadcrumb` (`<nav kp-breadcrumb>`), `KpPagination` (`<nav kp-pagination>`) and `KpStepper` (`<ol kp-stepper>`), plus the exported helper `pageList`.

```html
<nav kp-breadcrumb><ol><li><a href="/">Home</a></li><li><a href="/cash">Cash</a></li><li>Edit</li></ol></nav>
<nav kp-pagination page="3" pages="12"></nav>
<ol kp-stepper current="2"><li>Details</li><li>Accounts</li><li>Confirm</li></ol>
```

## How it works
### `KpBreadcrumb`
`hosts = ['nav']`. When the nav has no `aria-label` or `aria-labelledby`, it gets the localized `breadcrumb` text (kept in sync with the locale, removed on disconnect). Unless an element already has `aria-current`, the last item of the nav's own list (`:scope > ol > li:last-child`, or `ul`; its `a` or `span`, else the `li`) gets `aria-current="page"`.

### `KpPagination`
`hosts = ['nav']`, `observedAttributes = ['page', 'pages', 'siblings']`. Attributes: `page` (from 1, clamped), `pages` (at least 1), `siblings` (pages on each side of the current one, default 1).
- It appends a `ul[kp-pagination-list]` and renders: Previous (`kp-page-step="previous"`, disabled on page 1), the pages from `pageList`, Next. Page buttons carry `data-page` and a localized label `page` (`{page}`); the current one has `aria-current="page"`; gaps are `li[kp-pagination-gap][aria-hidden]` with `…`. Numbers use the locale's digits. The nav gets `aria-label` = `pagination` when it has none. It re-renders on attribute and locale changes.
- Choosing a page dispatches a cancelable, bubbling `kp-page-change` (`detail: { page }`); when not canceled it sets `page`. Cancel it to load the data first, then set `page` yourself. Whenever the buttons are rebuilt with focus inside them (a click, or `page` set later after a canceled change), focus returns to the same step button, or to the current page button when that step is disabled or focus was on a page.
- `page` and `pages` are also properties.

### `pageList(page, pages, siblings)` (exported)
Returns `(number | 'gap')[]`: always the first and last page, the current page with `siblings` on each side, and `'gap'` where pages are left out. A gap that would hide only one page shows that page instead (`1 2 3 … 12`, not `1 … 3`).

### `KpStepper`
`hosts = ['ol']`, `observedAttributes = ['current']`. Each child is a step. Steps before `current` (from 1) get `data-state="complete"`, the current one `"current"` and `aria-current="step"`, the rest `"upcoming"`. A `MutationObserver` on the child list re-syncs. `orientation="vertical"` stacks the steps (CSS).

## Decisions and why
- **`kp-page-change` is cancelable and the component sets `page` itself otherwise.** The component works without code, and an app that loads data first can cancel and set `page` when the data arrived (source comment).
- **`pageList` is exported and pure.** It can be unit-tested on its own (the specs do).
- **Texts come from the locale, digits from the page.** No text in components; Persian shows Persian digits unless a `digits` attribute on the pager or above says otherwise (`digitsFor`) ([locale](../../../core/doc/locale/locale.md)).
- **The gap rule replaces a one-page gap with the page.** The list keeps a constant length near the ends (the code implements it; no reason is written).
- **The last breadcrumb item is marked as the current page unless the author marked one.** An explicit `aria-current` wins.

## Pitfalls
- `KpPagination` owns the `ul` it appends; do not put your own list in the nav.
- The `siblings` attribute is read at render time; a non-numeric value counts as 0.

## Related
[locale](../../../core/doc/locale/locale.md) · [tabs](../tabs/tabs.md) · [index](../index.md)
