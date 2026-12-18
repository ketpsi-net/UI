# kp-forms.ts
[Source](../../src/lib/kp-forms.ts) · Package: @ketpsi-net/ui-angular

## Purpose
`KpForms` is every form directive of the adapter in one array, for a component's `imports`: `KpValueAccessor` ([kp-value-accessor](kp-value-accessor.md)), `KpListValueAccessor` ([kp-list-value-accessor](kp-list-value-accessor.md)), `KpSegmentedValueAccessor` ([kp-segmented-value-accessor](kp-segmented-value-accessor.md)), `KpTagsValueAccessor` ([kp-tags-value-accessor](kp-tags-value-accessor.md)), `KpTriStateValueAccessor` ([kp-tristate-value-accessor](kp-tristate-value-accessor.md)), `KpTextValueAccessor` ([kp-text-value-accessor](kp-text-value-accessor.md)) and `KpFieldValidation` ([kp-field-validation](kp-field-validation.md)).

```ts
@Component({ imports: [ReactiveFormsModule, KpForms], … })
```

## Decisions and why
- **One import instead of five.** Forgetting `KpFieldValidation` would silently hide validator errors; importing the array gets all of them. The directives stay exported one by one for apps that want only some.

## Related
Back to the [adapter docs](../README.md)
