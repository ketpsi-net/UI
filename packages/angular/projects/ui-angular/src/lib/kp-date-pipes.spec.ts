import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { en, setLocale } from '@ketpsi-net/ui-core';
import { fa } from '@ketpsi-net/ui-locale-fa';
import { KpDatePipe, KpRelativeTimePipe } from './kp-date-pipes';

@Component({
  selector: 'section[kp-test-dates]',
  imports: [KpDatePipe, KpRelativeTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<time>{{ date() | kpDate: { time: true } }}</time> <span>{{ date() | kpRelativeTime: { now: now() } }}</span>`,
})
class Dates {
  readonly date = signal<string | null>('2024-08-02T09:00');
  readonly now = signal(new Date(2024, 7, 2, 12, 0));
}

describe('kpDate and kpRelativeTime', () => {
  afterEach(() => setLocale(en));

  it('format in the active locale and follow a locale change without zone.js', async () => {
    const fixture = TestBed.createComponent(Dates);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('time')!.textContent).toBe('2024/08/02 09:00');
    expect(element.querySelector('span')!.textContent).toBe('3 hours ago');

    setLocale(fa);
    await fixture.whenStable();
    expect(element.querySelector('time')!.textContent).toBe('۱۴۰۳/۰۵/۱۲ ۰۹:۰۰');
    expect(element.querySelector('span')!.textContent).toBe('۳ ساعت پیش');

    fixture.componentInstance.now.set(new Date(2024, 7, 3, 12, 0));
    fixture.componentInstance.date.set(null);
    await fixture.whenStable();
    expect(element.querySelector('time')!.textContent).toBe('');
  });
});
