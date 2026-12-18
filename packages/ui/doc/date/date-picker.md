# date-picker.ts / date.html
[Source (ts)](../../src/date/date-picker.ts) · [Source (html)](../../src/date/date.html) · [Source (css)](../../src/date/date.css) · Package: @ketpsi-net/ui

## Purpose
The calendar popup of a [kp-date](date.md) input. The `DatePicker` class (not exported from the package) adds a calendar button after the input and a popup with a month grid. It is created and destroyed by `KpDate`.

## How it works
`DatePickerOwner` is what the picker needs from the input: `host`, `calendar`, `day`, `minDay`, `maxDay`, `time`, `seconds`, `choose(day)`, `chooseTime(seconds)` and `chooseNow()`.

Structure (from `date.html`): `button[kp-date-trigger]` (`aria-haspopup="dialog"`, `aria-expanded`) and `div[kp-date-popup][role=dialog][popover=manual][hidden]` with a header (`kp-date-nav` buttons for -12, -1, +1, +12 months, and the title as an `aria-live` span), a `table[role=grid]`, the time row `div[kp-date-time][role=group]` (hidden without `time`) and a footer with the `kp-date-today` button and the `kp-date-done` button (hidden without `time`). The trigger goes right after the input; the popup is appended to `<body>`. Texts (`chooseDate`, `today`, `previousMonth`, ...) come from the locale and are set again by `relabel()` on locale, calendar, `min`/`max`, `disabled` or `readonly` changes.

- `open()`: does nothing when open, disabled or read-only. It sets the focused day to the value (or today), clamped to `min`/`max`; copies the computed `direction` of the input's parent to the popup `dir`; shows the popup as a popover, renders the month, places it under the input and focuses the day. While open it closes on a `pointerdown` outside the popup, the trigger and the input, and re-places on scroll and resize.
- `close(returnFocus = true)`: hides the popup and focuses the input. A `focusout` to an element outside the popup, trigger and input closes it without returning focus.
- Month grid: weekday headers start at `locale.firstDayOfWeek` (narrow text, long name in `abbr`); month name from `monthName` and the weekday names from `weekdayNames`, both read from the locale's `monthNames` and `weekdayNames` (no `Intl`, so they are the same on every browser; `calendar="islamic"` shows the Hijri month names), digits from the owner's `calendarDigits`, the same as the input's ([date](date.md)). Each day is a `<button data-day>` in a `gridcell`; the focused day has `tabindex=0`, the others `-1`; `aria-selected` marks the value, `aria-current="date"` today, `aria-disabled` an out-of-range day. When the owner gives `rangeStart` and `rangeEnd` (a [kp-date-range](date-range.md)), the cells from one to the other get `data-range`: `start`, `end`, `inside`, or `single` (both ends on one day, or only one end set).
- Keyboard in the grid: arrows move by day and week (left/right reversed in RTL), Home/End go to the start/end of the week, PageUp/PageDown by month (Shift: by year). The target is clamped to `min`/`max`; the month is re-rendered when it changes. Escape closes the popup and stops the event, so a dialog around the input stays open.
- The header buttons move by a month or a year in the input's calendar; "Today" chooses today, or moves to the nearest allowed day when today is outside the range.
- Choosing a day calls `owner.choose(day)`; a day with `aria-disabled="true"` is ignored. With `time` the input keeps the popup open, so `relabel()` renders the grid again and puts focus back on the day when it was there.
- `rebuild()` shows or hides the time row, the Done button and the seconds field after `time` changes, then calls `relabel()`.
- Time row (with `time`): a label (`time`) and `input[kp-date-time-part]` fields for hour, minute and (with `time="seconds"`) second, in a `dir="ltr"` span so they read `14:30` in RTL too. Each is `role="spinbutton"` with `aria-label` (`hour`, `minute`, `second`), `aria-valuemin`, `aria-valuemax` and `aria-valuenow`; `relabel()` writes the value's time into them.
  - Shown in the owner's `digits` (the input's). Typing: digits only, Latin, Persian or Arabic. A complete entry is set (capped at 23 or 59) and focus moves on: two digits, or one that can't start a two-digit value (an hour of 3 to 9, a minute or second of 6 to 9, which become `03` or `07`). Hour moves to minute, minute to second (with seconds), and the last field to the OK button. The move waits until the keystroke is done (`setTimeout`), because a browser that is still handling the key puts focus back on the field. A shorter entry is set on `change`.
  - ArrowUp/ArrowDown step by one and wrap, PageUp/PageDown by ten, Home/End go to 0 and the largest value; the wheel steps while the field has focus. Enter sets what was typed and closes the popup.
  - Every change calls `owner.chooseTime(seconds)`.
- With `time` the footer button says `now` and calls `owner.chooseNow()`; the Done button (`ok`) closes the popup and returns focus to the input.

## Decisions and why
- **A popover plus `placeFloating`, `role="dialog"` and a `role="grid"` month.** The popup then is in the top layer (above a modal dialog the input may be in) and follows the ARIA date-picker pattern named in the source header ([floating](../../../core/doc/dom/floating.md)).
- **The popup copies the direction around the input.** The popup is in `<body>` and would otherwise take the page's direction, which can differ from the form's. It reads the input's parent, not the input, because kp-date's CSS makes the input itself LTR so the digits read in order (code comment).
- **Disabled days stay focusable (`aria-disabled`, not `disabled`), and keyboard moves are clamped.** The code clamps to the range so focus never leaves the selectable days; the reason for `aria-disabled` over `disabled` is not stated.
- **Escape stops propagation.** It must not also close a dialog containing the input (code comment).
- **`firstDayOfWeek` comes from the locale** ([locale](../../../core/doc/locale/locale.md)).

## Pitfalls
- The popup is not inside the input's container: CSS scoped to the field does not reach it.
- Positions are re-placed only on `scroll` and `resize` while open; on scroll (any scrolling element, in the capture phase) it follows its input while some of it can be seen and closes once it is scrolled out of sight (`isAnchorInView`, [floating](../../../core/doc/dom/floating.md)), instead of staying pinned to the window's edge.

## Related
[date](date.md) · [floating](../../../core/doc/dom/floating.md) · [calendar](../../../core/doc/dates/calendar.md) · [format](../../../core/doc/dates/format.md) · [locale](../../../core/doc/locale/locale.md) · [index](../index.md)
