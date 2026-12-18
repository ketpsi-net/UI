# date-range.ts
[Source](../../src/date/date-range.ts) · Package: @ketpsi-net/ui

## Purpose
`kp-date-range` ties two `kp-date` inputs ([date](date.md)) into a from–to pair: "از تاریخ … تا تاریخ" in report filters and searches. The end can't be before the start, both calendars show the range, picking the start moves on to the end, and optional quick picks fill both dates (today, this week, this month, last month, this year) in the calendar of the page.

```html
<fieldset kp-fieldset kp-date-range presets>
  <legend>تاریخ سند</legend>
  <div kp-field><label>از تاریخ</label><input type="text" kp-date name="from"></div>
  <div kp-field><label>تا تاریخ</label><input type="text" kp-date name="to"></div>
</fieldset>
```

Each input keeps its own name, value and validation, so `getFormValue` gives `{ from, to }` (ISO dates), a native submit sends both, and Angular binds each with `formControlName` as usual.

## Attributes
| Attribute | Meaning |
|---|---|
| `kp-date-range` | On any element. The first two `input[kp-date]` inside it are the start and the end; with fewer it warns and does nothing |
| `presets` | Shows quick picks after the inputs. Empty: all of `today week month last-month year`; a list such as `presets="month last-month"` shows only those, always in that order |

## How it works
- `connected()`: finds the inputs. It listens to `input` on both (after `kp-date` has read the text, which it does in the capture phase), to values assigned from code (`observeProperty`) and to form resets (`onFormReset`), and then calls `#sync()`. Code assignments and resets are synced in a microtask, after `kp-date`'s own listeners. The first sync is in a microtask too, because the inputs' `kp-date` behaviors attach after this one.
- `#sync()`: calls `linkRange` on both dates ([date](date.md)) with their role and the other's value: `{ role: 'start', other: end }` and `{ role: 'end', other: start }`.
  - The start then has the end as its `max` and the end has the start as its `min`, combined with their own `min`/`max` attributes (the tighter one wins). The calendar disables the days outside, and a typed day out of order gets the localized `rangeUnderflow` / `rangeOverflow` message with the other date. When the pair is out of order both dates are invalid, each naming the other.
  - Without `time` only the other's day counts, so a range of one day is allowed. With `time` the moments are compared.
  - Both popups mark the range ([date-picker](date-picker.md)).
- **Moving on:** a `change` on the start while its calendar is open (a day picked there, not typed) focuses the end and opens its calendar, in a microtask, if the end is empty or before the new start. This doesn't happen with `time`, because the start's popup stays open for its time.
- **Quick picks:** `div[kp-date-range-presets][role=group]` (named `text.datePresets`) is appended to the host. It holds one outlined small `kp-button` per preset, with the texts `today`, `thisWeek`, `thisMonth`, `lastMonth` and `thisYear`.
  - A click calls `applyPreset`. The button whose range equals the current days gets `aria-pressed="true"`; the others get `false`.
  - The buttons are disabled while either input is disabled or read-only. They are written again when the locale or `presets` changes.
- `disconnected()`: unlinks both dates and removes the quick picks.

## API
- `start` / `end`: the `KpDate` of each input (`null` before they attach).
- `value`: `{ start, end }`, each an ISO date (or date-time) or `null`.
- `presets`: the quick picks shown, as `KpDateRangePreset[]`.
- `setRange(start, end)`: sets both (ISO text, `Date` or `null`), then fires `input` and `change` on both inputs. With `time`, a date alone starts at 00:00 and ends at 23:59 (23:59:59 with `time="seconds"`).
- `applyPreset(preset)`: `setRange` with the days of a preset, in the start input's calendar.
- `presetRange(preset, calendar, day = today())`: the `{ start, end }` day numbers of a preset.
  - `week` starts on the locale's `firstDayOfWeek` (Saturday in Persian).
  - `month`, `last-month` and `year` use `calendar`, so in Persian "this month" is the Jalali month and "this year" runs from 1 Farvardin to the end of Esfand.
- `DATE_RANGE_PRESETS`: the preset names in display order.

## Styles
In `date.css`:
- `[kp-date-range-presets]` is a wrapping flex row that spans a grid host (`grid-column: 1 / -1`).
- A pressed quick pick has the primary border, tint and text color.
- The range in the grid: `td[data-range]` gets a primary tint. Its ends (`start`, `end`, `single`) are rounded on the outside and their buttons are filled like the selected day.
- The host's own layout (two columns, gaps) is the app's.

## Decisions and why
- **Two native inputs rather than one range input.** Each date stays a normal `kp-date`, with its label, typing, validation and form value. Forms and Angular need nothing new, and the server gets the two fields it already expects.
- **The other date acts as `min`/`max`.** The calendar's disabled days and the localized range messages already exist for limits, so a range is two limits that follow each other.
- **Quick picks in the page's calendar.** "This month" means the Jalali month in a Persian app, which is what treasury and accounting reports filter on.
- **Both dates are invalid when out of order.** Whichever one the user edits, the pair is wrong, and each message names the date to change.

## Pitfalls
- Only the first two `kp-date` inputs count. Put one range per element.
- The quick picks are appended to the host: give the host a layout where a full-width row fits (a grid, a wrapping flex, or block).
- With `time`, picking the start doesn't open the end's calendar, because the start's popup stays open for its time.

## Related
[date](date.md) · [date-picker](date-picker.md) · [locale](../../../core/doc/locale/locale.md) · [index](../index.md)
