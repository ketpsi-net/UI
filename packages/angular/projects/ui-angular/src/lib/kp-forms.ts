import { KpFieldValidation } from './kp-field-validation';
import { KpListValueAccessor } from './kp-list-value-accessor';
import { KpRatingValueAccessor } from './kp-rating-value-accessor';
import { KpSegmentedValueAccessor } from './kp-segmented-value-accessor';
import { KpTagsValueAccessor } from './kp-tags-value-accessor';
import { KpFileValueAccessor } from './kp-file-value-accessor';
import { KpTriStateValueAccessor } from './kp-tristate-value-accessor';
import { KpTextValueAccessor } from './kp-text-value-accessor';
import { KpValueAccessor } from './kp-value-accessor';

/**
 * Every form directive of `@ketpsi-net/ui-angular`, for a component's `imports`: typed values for `kp-number`, `kp-date`
 * and `kp-lookup` (`KpValueAccessor`), for `kp-list` (`KpListValueAccessor`), a `string[]` for `kp-tags` (`KpTagsValueAccessor`), upload references for `kp-file upload` (`KpFileValueAccessor`), `true` / `false` / `null` for `kp-tristate` (`KpTriStateValueAccessor`), Latin digits from plain text inputs that
 * show local digits (`KpTextValueAccessor`), and Angular validator messages in `kp-field` (`KpFieldValidation`).
 *
 * ```ts
 * @Component({ imports: [ReactiveFormsModule, KpForms], … })
 * ```
 */
export const KpForms = [KpValueAccessor, KpListValueAccessor, KpRatingValueAccessor, KpSegmentedValueAccessor, KpTagsValueAccessor, KpFileValueAccessor, KpTriStateValueAccessor, KpTextValueAccessor, KpFieldValidation] as const;
