# index.ts
[Source](../src/index.ts) · Package: @ketpsi-net/ui-flow

## Purpose
The public API of `@ketpsi-net/ui-flow`, and the `kpFlow` plugin that defines its behavior. The package is ESM and depends only on `@ketpsi-net/ui-core`; its CSS is `@ketpsi-net/ui-flow/styles.css`.

## Public API
| Export | Kind | Documented in |
|---|---|---|
| `kpFlow` | plugin: `KetPsiUI.use(kpFlow)` defines `KpFlow` | this page |
| `KpFlow` | behavior (`kp-flow`) | [flow](flow.md) |
| `KpFlowEdge`, `KpFlowGraph`, `KpFlowNodeData`, `KpFlowMove`, `KpFlowIssue`, `KpFlowConnectCheck` | types | [flow](flow.md) |
| `layoutFlow` | function | [layout](layout.md) |
| `KpLayoutNode`, `KpLayoutEdge`, `KpLayoutOptions`, `KpLayoutPoint` | types | [layout](layout.md) |

## Decisions and why
- **A separate package, not part of `@ketpsi-net/ui`.** `@ketpsi-net/ui` holds the basic building blocks; a diagram canvas is a field of its own that most apps never need.
- **No layout library.** Workflow diagrams have tens of nodes; a layered layout of about 150 lines handles them without a dependency (graph layout libraries weigh hundreds of kilobytes).
- **Importing registers nothing.** `KetPsiUI.use(kpFlow)` defines the behavior; only the CSS import has side effects (`sideEffects: ["*.css"]`).
