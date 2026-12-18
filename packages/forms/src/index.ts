import type { KpPlugin } from '@ketpsi-net/ui-core';
import { KpFormRuntime } from './form-runtime';

export { compileAssignments, compileExpression, expressionFunctions, fillTemplate, KpExpressionError, type KpExpression } from './expression';
export {
  defineFormModule,
  getFormModule,
  registerFormModule,
  type KpFormAction,
  type KpFormContext,
  type KpFormModule,
  type KpFormRule,
} from './form-module';
export { KpFormRuntime } from './form-runtime';
export { configureFormRequests, formRequest, KpRequestError, type KpFormRequest, type KpFormRequestOptions } from './request';
export { readValues, writeValue, writeValues } from './values';

/** Adds `kp-form-module` to KetPsi.UI: `KetPsiUI.use(kpForms)`. */
export const kpForms: KpPlugin = {
  name: '@ketpsi-net/ui-forms',
  install(ui) {
    ui.define(KpFormRuntime);
  },
};
