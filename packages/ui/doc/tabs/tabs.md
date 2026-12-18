# tabs.ts / tabs.css
[Source (ts)](../../src/tabs/tabs.ts) · [Source (css)](../../src/tabs/tabs.css) · Package: @ketpsi-net/ui

## Purpose
`<div kp-tabs>` (`KpTabs`): tabs over panels with the ARIA tabs roles, roving focus and arrow keys that respect RTL.

```html
<div kp-tabs>
  <div kp-tab-list><button kp-tab>General</button><button kp-tab>Accounts</button></div>
  <section kp-tab-panel>…</section>
  <section kp-tab-panel>…</section>
</div>
```

## How it works
`attribute = 'kp-tabs'`, `observedAttributes = ['orientation']`. Tabs are `[kp-tab]` (buttons), panels `[kp-tab-panel]`, paired **by order**. The tab list is `[kp-tab-list]`, or the first tab's parent. Tabs and panels of a nested `kp-tabs` are not counted (`closest('[kp-tabs]')`).
- Initial tab: the one with `aria-selected="true"` or `selected`, else the first enabled tab.
- `#sync()` sets roles (`tablist`, `tab`, `tabpanel`), `aria-orientation`, `aria-selected`, `tabindex` (0 on the selected tab, -1 on others), `type="button"` on buttons without a type, `aria-controls` / `aria-labelledby` (ids from `ensureId`), `hidden` on unselected panels and `tabindex=0` on panels. A `MutationObserver` on the host re-runs it when tabs or panels are added or removed.
- `select(index, focus = false)` returns `false` when the index is invalid, the tab is disabled (`disabled` or `aria-disabled="true"`), or the cancelable, bubbling `kp-tab-change` event (`detail: { index, tab, panel }`) was canceled. Selecting the current tab fires no event. `selectedIndex` gets and sets the index; `tabs` and `panels` list the elements.
- Click on a tab selects it and focuses it. Keys use `nextRovingIndex` ([roving](../../../core/doc/dom/roving.md)) with the host's computed direction and `orientation` (`vertical` uses up/down and a side layout). Default `activation` selects on arrow; `activation="manual"` only moves focus, and Enter or Space (the button's click) selects.

## Decisions and why
- **Roving tabindex, automatic activation by default, manual on request.** Only the selected tab is a Tab stop and arrows move between tabs (the ARIA tabs roles are set). The code gives no reason for offering `activation="manual"`.
- **Panels are paired by order, not by id.** Markup stays short; the ids are generated.
- **`kp-tab-change` is cancelable.** An app can block a change of tab.
- **The observer is disconnected while `#sync` writes and observed again after.** The component's own changes then do not trigger it again.

## Pitfalls
- Tabs and panels must be in the same order and count; an extra tab has no panel.
- Panels are hidden with `hidden`, so their content stays in the DOM.
- Moving the selection with a canceled event leaves the previous tab selected.

## Related
[roving](../../../core/doc/dom/roving.md) · [toolbar](../toolbar/toolbar.md) · [index](../index.md)
