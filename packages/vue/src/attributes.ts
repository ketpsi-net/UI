/**
 * A value of a component attribute in a Vue template. A flag such as `collapsed` or `searchable` is on with `''` or
 * `true` and off with `null` (`:collapsed="open ? '' : null"`). `false` is not allowed: Vue writes it as
 * `collapsed="false"`, which still turns the flag on.
 */
export type KpAttributeValue = string | number | true | null | undefined;

/** `multiple`, `required`, `disabled` and `readonly`: attributes Vue knows as boolean, so `false` removes them. */
export type KpBooleanAttribute = boolean | 'true' | 'false' | '' | null | undefined;

/**
 * The attributes without a hyphen that the KetPsi.UI components read, so templates with strict type checking (and TSX)
 * accept them on native elements: `<nav kp-pagination pages="12">`, `<button kp-button variant="outlined" size="sm">`.
 *
 * Left out on purpose: attributes Vue already types on every element (`color`, `hidden`, `role`, ...).
 */
export interface KpTemplateAttributes {
  /** kp-tabs: `manual` to select a tab with Enter or Space only. */
  activation?: KpAttributeValue;
  /** kp-divider: where its label sits. */
  align?: KpAttributeValue;
  /** kp-tooltip: show the arrow. */
  arrow?: KpAttributeValue;
  /** kp-date: `persian` or `gregory`, instead of the locale's calendar. */
  calendar?: KpAttributeValue;
  /** kp-app-shell: the navigation is collapsed to a rail. */
  collapsed?: KpAttributeValue;
  /** kp-tree: the items have checkboxes. */
  checkboxes?: KpAttributeValue;
  /** kp-splitter: Enter on a handle collapses the pane. */
  collapsible?: KpAttributeValue;
  /** kp-list and the navigation components: the current item. */
  current?: KpAttributeValue;
  /** kp-number, kp-date, kp-time and others: the numbering system of the digits shown (`latn`, `arabext`, ...). */
  digits?: KpAttributeValue;
  /** kp-flow: the layout direction. */
  direction?: KpAttributeValue;
  /** kp-alert: adds a × button. */
  dismissible?: KpAttributeValue;
  /** kp-badge: a dot. */
  dot?: KpAttributeValue;
  /** kp-dialog: opens as a drawer from an edge. */
  drawer?: KpAttributeValue;
  /** kp-tags: allow the same tag twice. */
  duplicates?: KpAttributeValue;
  /** kp-toast host: milliseconds before toasts close by themselves. */
  duration?: KpAttributeValue;
  /** kp-pick-list: shows a filter box. kp-filter-bar uses it too. */
  filter?: KpAttributeValue;
  /** kp-grid: the gap. */
  gap?: KpAttributeValue;
  /** kp-filter-bar: the id of the table it filters. */
  for?: string | undefined;
  /** kp-flow: the snapping grid. */
  grid?: KpAttributeValue;
  /** kp-chart: the drawing height. */
  height?: KpAttributeValue;
  /** kp-otp: `numeric`, `alphanumeric` or `letters`. */
  kind?: KpAttributeValue;
  /** kp-code: the language of the code. */
  language?: KpAttributeValue;
  /** kp-otp: how many characters. */
  length?: KpAttributeValue;
  /** kp-button, kp-lookup, kp-autocomplete, kp-skeleton: loading. */
  loading?: KpAttributeValue;
  /** kp-number, kp-slider, kp-rating: the largest value. */
  max?: KpAttributeValue;
  /** kp-split-button: its menu. */
  menu?: KpAttributeValue;
  /** kp-timeline: the item's marker. */
  marker?: KpAttributeValue;
  /** kp-number, kp-slider: the smallest value. */
  min?: KpAttributeValue;
  /** kp-flow: shows the minimap. */
  minimap?: KpAttributeValue;
  /** kp-list, kp-tree: several items can be selected. */
  multiple?: KpBooleanAttribute;
  /** kp-rating, kp-segmented: the form name of the group. */
  name?: string | undefined;
  /** kp-number: negative numbers allowed. */
  negative?: KpAttributeValue;
  /** kp-timeline: content on the other side. */
  opposite?: KpAttributeValue;
  /** kp-pick-list: the chosen options keep the order the user gives them. */
  ordered?: KpAttributeValue;
  /** kp-tabs, kp-toolbar, kp-splitter, kp-divider and others: `horizontal` or `vertical`. */
  orientation?: KpAttributeValue;
  /** kp-pagination: the current page. */
  page?: KpAttributeValue;
  /** kp-pagination: the number of pages. */
  pages?: KpAttributeValue;
  /** kp-tags on a select: what a tag must match. */
  pattern?: string | undefined;
  /** kp-dialog: Escape and the backdrop don't close it. */
  persistent?: KpAttributeValue;
  /** kp-tags on a select: the text box's placeholder. */
  placeholder?: string | undefined;
  /** kp-number: allowed fraction digits. */
  precision?: KpAttributeValue;
  /** kp-date-range: adds quick picks after the inputs. */
  presets?: KpAttributeValue;
  /** kp-file: shows image previews. */
  preview?: KpAttributeValue;
  /** kp-list, kp-rating: read-only. */
  readonly?: KpBooleanAttribute;
  /** kp-list, kp-rating, kp-segmented: a value is required. */
  required?: KpBooleanAttribute;
  /** kp-list, kp-rating, kp-segmented, kp-tabs: disabled. */
  disabled?: KpBooleanAttribute;
  /** kp-grid: a row placement. */
  row?: KpAttributeValue;
  /** kp-grid: the rows. */
  rows?: KpAttributeValue;
  /** kp-lookup: always use the search popup. */
  searchable?: KpAttributeValue;
  /** kp-time: `HH:mm:ss`. */
  seconds?: KpAttributeValue;
  /** kp-tabs: the tab selected first (or `aria-selected="true"`). */
  selected?: KpBooleanAttribute;
  /** kp-lookup: `any` or `leaf`, the items that can be chosen. */
  selectable?: KpAttributeValue;
  /** kp-tags: the characters that end a tag. */
  separator?: KpAttributeValue;
  /** kp-avatar: its shape. */
  shape?: KpAttributeValue;
  /** kp-pagination: pages shown beside the current one. */
  siblings?: KpAttributeValue;
  /** kp-button, kp-icon, kp-avatar, kp-dialog and other components: their size; kp-splitter: a pane's size. */
  size?: KpAttributeValue;
  /** kp-grid: the columns an item spans. */
  span?: KpAttributeValue;
  /** kp-grid: the column an item starts at. */
  start?: KpAttributeValue;
  /** kp-tristate: the starting state. */
  state?: KpAttributeValue;
  /** kp-number, kp-slider: the step. */
  step?: KpAttributeValue;
  /** kp-segmented: fills the width. */
  stretch?: KpAttributeValue;
  /** kp-tags: the suggested tags. */
  suggestions?: KpAttributeValue;
  /** kp-slider, kp-range-slider: marks at every step. */
  ticks?: KpAttributeValue;
  /** kp-date: a date and time (`seconds` for seconds too). */
  time?: KpAttributeValue;
  /** kp-empty: its tone. */
  tone?: KpAttributeValue;
  /** kp-mask, kp-otp, kp-tags: changes the letters typed (`upper`, `lower`). */
  transform?: string | undefined;
  /** kp-alert: `info`, `success`, `warning` or `danger`. */
  type?: string | undefined;
  /** kp-file: the registered uploader's name. */
  upload?: KpAttributeValue;
  /** kp-rating: the starting value. */
  value?: any; // eslint-disable-line @typescript-eslint/no-explicit-any -- as Vue types it on inputs
  /** kp-sparkline: the values. */
  values?: KpAttributeValue;
  /** kp-button, kp-badge, kp-divider and other components: their style variant. */
  variant?: KpAttributeValue;
  /** kp-chart: the chart type. */
  view?: KpAttributeValue;
  /** kp-list, kp-lookup: draw only the items on screen (`off` to never). */
  virtual?: KpAttributeValue;
  /** kp-code: wraps long lines. */
  wrap?: string | undefined;
}

/** A listener of a component's event: `@kp-page-change="load($event.detail.page)"`. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the detail depends on the event; a handler may type it
export type KpEventListener = (event: CustomEvent<any>) => unknown;

/** What strict templates check by pattern: the components' events, and attributes with a hyphen. */
export interface KpTemplatePatterns {
  /** The components' events: `@kp-page-change`, `@kp-row-activate`. */
  [listener: `onKp${string}`]: KpEventListener | KpEventListener[] | undefined;
  /** Attributes with a hyphen (`kp-button`, `group-separator`, `span-md`), which TSX never checks either. */
  [attribute: `${string}-${string}`]: unknown;
}

declare module 'vue' {
  interface HTMLAttributes extends KpTemplateAttributes, KpTemplatePatterns {}
}
