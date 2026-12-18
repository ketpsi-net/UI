import { Pipe, type PipeTransform, signal } from '@angular/core';
import { formatDate, formatRelativeTime, type KpDateInput, type KpFormatDateOptions, type KpRelativeTimeOptions, onLocaleChange } from '@ketpsi-net/ui-core';

/**
 * Counts locale changes, so templates that show dates are drawn again in the new language. Read inside the pipes,
 * whose template then depends on it, which works without zone.js.
 */
const localeVersion = signal(0);
onLocaleChange(() => localeVersion.update(version => version + 1));

/**
 * `{{ value | kpDate }}`: a date in the active locale's calendar and digits, `۱۴۰۳/۰۵/۱۲` in Persian. Options as in
 * `formatDate`: `{{ value | kpDate: { time: true } }}`, `{{ value | kpDate: { month: 'long' } }}`. Reads a `Date`, epoch
 * milliseconds or an ISO text; empty for `null`.
 *
 * Not pure, so a locale change shows at once; the result is kept until the value, the options or the locale change.
 */
@Pipe({ name: 'kpDate', pure: false })
export class KpDatePipe implements PipeTransform {
  #last: { value: KpDateInput; options: KpFormatDateOptions | undefined; version: number; text: string } | undefined;

  transform(value: KpDateInput, options?: KpFormatDateOptions): string {
    const version = localeVersion();
    const last = this.#last;
    if (last && last.value === value && last.options === options && last.version === version) return last.text;
    const text = formatDate(value, options);
    this.#last = { value, options, version, text };
    return text;
  }
}

/**
 * `{{ value | kpRelativeTime }}`: how long ago a date is in the active locale, `۳ ساعت پیش`. Options as in
 * `formatRelativeTime`, e.g. `{ absoluteAfterDays: 7 }`; pass `now` (a signal's value that a timer updates) to keep the text
 * fresh: it is recomputed only when the value, the options or the locale change.
 */
@Pipe({ name: 'kpRelativeTime', pure: false })
export class KpRelativeTimePipe implements PipeTransform {
  #last: { value: KpDateInput; options: KpRelativeTimeOptions | undefined; now: KpDateInput; version: number; text: string } | undefined;

  transform(value: KpDateInput, options?: KpRelativeTimeOptions): string {
    const version = localeVersion();
    const last = this.#last;
    const now = options?.now;
    if (last && last.value === value && last.options === options && last.now === now && last.version === version) return last.text;
    const text = formatRelativeTime(value, options);
    this.#last = { value, options, now, version, text };
    return text;
  }
}
