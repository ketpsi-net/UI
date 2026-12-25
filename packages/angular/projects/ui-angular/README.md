# @ketpsi/ui-angular

Angular support for KetPsi.UI. KetPsi.UI components are attributes on native elements, so they already work in Angular templates; this package adds:

- `provideKetPsiUi()` for `app.config.ts`: installs the components, plugins, the locale, the theme and your lookups.
- `KpValueAccessor`: binds `formControlName`, `formControl` and `ngModel` to `<input kp-number>`, `<input kp-date>` and `<select kp-lookup>` with typed values (a number, an ISO date string, a lookup's id) instead of strings.
- `KpListValueAccessor`: binds `formControlName`, `formControl` and `ngModel` to `<ul kp-list>`: a `string | null` for a single list, a `string[]` for `multiple`. Also `<ul kp-tree checkboxes>`: the checked leaves as a `string[]`.
- `KpFieldValidation`: shows the errors of Angular validators (`Validators.required`, `Validators.min`, your own) in `kp-field`. Import all three with `KpForms`.

- `KpToast` and `KpMessageBox`: injectable wrappers of the `toast` and `messageBox` services of `@ketpsi/ui`.
- `KpModal`: opens a standalone component in a modal dialog and returns its result.

Peer dependencies: `@angular/core` and `@angular/forms` 22, `@ketpsi/ui` and `@ketpsi/ui-core`. Languages and themes are separate packages you add when you use them (`@ketpsi/ui-locale-fa`, `@ketpsi/ui-theme-material`, …).

## Setup

Load the styles (for example in `angular.json` `styles`, or in `styles.css`). The components carry default tokens; pick a theme with the `theme` option below, or load a theme's `theme.css` here instead:

```css
@import '@ketpsi/ui/styles.css';
```

Register KetPsi.UI in `app.config.ts`:

```ts
import { inject, type ApplicationConfig } from '@angular/core';
import { HttpClient, provideHttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { defineLookup } from '@ketpsi/ui-core';
import { fa } from '@ketpsi/ui-locale-fa';
import { materialTheme } from '@ketpsi/ui-theme-material';
import { provideKetPsiUi } from '@ketpsi/ui-angular';

interface Currency { code: number; name: string }

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(),
    provideKetPsiUi({
      locale: fa, // also sets lang and dir on <html>; applyLocaleToDocument: false to skip
      theme: materialTheme, // optional; without one the default tokens apply
      lookups: {
        // Factories run in an injection context, so they can inject services.
        currency: () => {
          const http = inject(HttpClient);
          return defineLookup({
            load: () => firstValueFrom(http.get<Currency[]>('/api/currencies')),
            value: currency => currency.code,
            display: currency => `${currency.code} - ${currency.name}`,
            search: [currency => currency.code, currency => currency.name],
          });
        },
      },
    }),
  ],
};
```

Options: `plugins` (extra `KpPlugin`s, such as locales and themes to switch between), `locale` (a locale or a registered code), `theme`, `applyLocaleToDocument`, `lookups`. The `@ketpsi/ui` components are always installed.

## Use in a template

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { KpForms } from '@ketpsi/ui-angular';

@Component({
  selector: 'section[app-cash-form]',
  imports: [ReactiveFormsModule, KpForms],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form kp-form [formGroup]="form" (ngSubmit)="save()">
      <div kp-field>
        <label>Amount</label>
        <input type="text" kp-number formControlName="amount" precision="2" group-separator="," min="0" required>
      </div>
      <div kp-field>
        <label>Currency</label>
        <select kp-lookup="currency" formControlName="currency" required></select>
      </div>
      <button kp-button type="submit">Save</button>
    </form>
  `,
})
export class CashForm {
  readonly form = new FormGroup({
    amount: new FormControl<number | null>(null),
    currency: new FormControl<number | null>(null),
  });

  save(): void {
    console.log(this.form.value); // { amount: 1250.5, currency: 2 }: numbers, not strings
  }
}
```

`kp-number` needs `type="text"`. A value written to the control before the lookup's items arrive is kept and selected after loading.

For a `kp-list`, import `KpListValueAccessor` and bind the list itself; the control holds the selected `data-value` strings:

```html
<ul kp-list multiple formControlName="branches" aria-label="Branches">
  <li data-value="10">Central</li><li data-value="20">Vanak</li>
</ul>
```

A single list gives `string | null`, a `multiple` list gives `string[]`. A disabled control sets `aria-disabled` on the list, and a value written before the items are rendered (for example by `@for`) is applied when they arrive. See [kp-list-value-accessor](doc/lib/kp-list-value-accessor.md).

## Validation messages

`kp-field` shows the browser's validation messages, in the app's language. With `KpForms` (or `KpFieldValidation`) imported, validators set in code show there too:

```ts
readonly form = new FormGroup({
  amount: new FormControl<number | null>(null, [Validators.required, Validators.min(1)]),
  code: new FormControl('', control => (control.value === 'taken' ? { taken: 'This code is already used' } : null)),
});

save(): void {
  if (this.form.invalid) {
    this.form.markAllAsTouched(); // every kp-field shows its message
    return;
  }
}
```

Built-in validators get the locale's messages; a custom validator's message is its error value when that is a string (or its `message`). Errors show once the control is touched (the user left it, or `markAsTouched` / `markAllAsTouched`) and hide on `reset()`. `kp-form` also refuses to submit while a control is invalid in Angular. See [kp-field-validation](doc/lib/kp-field-validation.md).

## Feedback: toast, message box, dialog

```ts
import { Component, inject, input } from '@angular/core';
import { injectDialogRef, KpMessageBox, KpModal, KpToast } from '@ketpsi/ui-angular';

@Component({ selector: 'cash-edit', template: `<button kp-button (click)="save()">Save</button>` })
export class CashEdit {
  readonly id = input.required<number>();
  readonly #dialog = injectDialogRef<{ id: number }>();
  save() { this.#dialog.close({ id: this.id() }); }
}

@Component({ selector: 'section[app-cash-list]', template: `<button kp-button (click)="edit()">Edit</button>` })
export class CashList {
  readonly #modal = inject(KpModal);
  readonly #toast = inject(KpToast);
  readonly #messageBox = inject(KpMessageBox);

  async edit() {
    const ref = this.#modal.open<CashEdit, { id: number }>(CashEdit, { title: 'Edit cash box', inputs: { id: 5 } });
    if (await ref.closed) this.#toast.success('Saved');
  }

  async remove() {
    if (await this.#messageBox.confirm('Delete this cash box?', { type: 'danger' })) this.#toast.info('Deleted');
  }
}
```

`KpModal.open` creates the component with its inputs, destroys it when the dialog closes, and resolves `closed` with the value passed to `close` (`undefined` when dismissed). The services define their own behavior, so they work without `provideKetPsiUi()`, but the app still needs the theme and `styles.css`. See [kp-modal](doc/lib/kp-modal.md) and [feedback](doc/lib/feedback.md).

## Commands

From the repository root (the Angular workspace links `@ketpsi/ui` and `@ketpsi/ui-core` from `packages/ui` and `packages/core`, so build the root first):

```bash
npm run build           # root packages
npm run build:angular   # builds @ketpsi/ui-angular with ng-packagr
npm run test:angular    # runs the library tests
```

The Angular workspace is separate from the root npm workspaces because Angular's compiler needs TypeScript 6.0 and the root uses TypeScript 7.

## Documentation

[doc/README.md](doc/README.md) has one doc per source file. See also the [roadmap](../../../../docs/roadmap.md).
