import type { KpPlugin } from '@ketpsi/ui-core';
import { KpFlow } from './flow';

export {
  KpFlow,
  type KpFlowConnectCheck,
  type KpFlowEdge,
  type KpFlowGraph,
  type KpFlowIssue,
  type KpFlowMove,
  type KpFlowNodeData,
} from './flow';
export { layoutFlow, type KpLayoutEdge, type KpLayoutNode, type KpLayoutOptions, type KpLayoutPoint } from './layout';

/** Plugin that defines `kp-flow`: `KetPsiUI.use(kpFlow)`. Load `@ketpsi/ui-flow/styles.css` too. */
export const kpFlow: KpPlugin = {
  name: '@ketpsi/ui-flow',
  install: ui => {
    ui.define(KpFlow);
  },
};
