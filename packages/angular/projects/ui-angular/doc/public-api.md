# public-api.ts
[Source](../src/public-api.ts) · Package: @ketpsi-net/ui-angular

## Purpose
The entry point of the library (what `ng-packagr` publishes). It only re-exports.

## Public API
| Export | Kind | Documented in |
|---|---|---|
| `provideKetPsiUi`, `KetPsiUiOptions` | function, interface | [provide-ketpsi-ui](lib/provide-ketpsi-ui.md) |
| `KpValueAccessor` | directive | [kp-value-accessor](lib/kp-value-accessor.md) |
| `KpListValueAccessor` | directive | [kp-list-value-accessor](lib/kp-list-value-accessor.md) |
| `KpSegmentedValueAccessor` | directive | [kp-segmented-value-accessor](lib/kp-segmented-value-accessor.md) |
| `KpTagsValueAccessor` | directive | [kp-tags-value-accessor](lib/kp-tags-value-accessor.md) |
| `KpTriStateValueAccessor` | directive | [kp-tristate-value-accessor](lib/kp-tristate-value-accessor.md) |
| `KpTextValueAccessor` | directive | [kp-text-value-accessor](lib/kp-text-value-accessor.md) |
| `KpFieldValidation` | directive | [kp-field-validation](lib/kp-field-validation.md) |
| `KpForms` | array of directives | [kp-forms](lib/kp-forms.md) |
| `KpToast`, `KpMessageBox` | injectable services | [feedback](lib/feedback.md) |
| `KpDatePipe`, `KpRelativeTimePipe` | pipes (`kpDate`, `kpRelativeTime`) | [kp-date-pipes](lib/kp-date-pipes.md) |
| `KpModal`, `KP_DIALOG_REF`, `injectDialogRef`, `KpModalOptions` | injectable, token, function, interface | [kp-modal](lib/kp-modal.md) |

## Decisions and why
- **The public API is the provider, the value accessors, the validation directive (with `KpForms`), the feedback services and the modal service.** The modal service is named `KpModal` because `KpDialog` is the behavior class in `@ketpsi-net/ui` ([kp-modal](lib/kp-modal.md)).

## Related
[provide-ketpsi-ui](lib/provide-ketpsi-ui.md) · [kp-list-value-accessor](lib/kp-list-value-accessor.md) · [Package README](README.md)
