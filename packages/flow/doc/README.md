# @ketpsi-net/ui-flow

A canvas for flow diagrams, as an optional package on top of [@ketpsi-net/ui-core](../../core/doc/README.md): `kp-flow` places the app's own node elements, draws their connections, and lets the user pan, zoom, move nodes and connect ports, add a step after an open port ("+"), insert one into a connection, and see an overview (minimap), with a layered auto-layout. Ports can fan out to several nodes, and nodes can have named inputs. Workflow designers, approval chains and state machines are built on it. The nodes are the app's markup (or framework template), so the diagram stays the app's data; kp-flow writes a few attributes and reports what the user did. It follows the theme, light and dark, and the reading direction (flows run right to left in a right-to-left page). Its only runtime dependency is the core.

```ts
import { KetPsiUI } from '@ketpsi-net/ui-core';
import { kpFlow } from '@ketpsi-net/ui-flow';
import '@ketpsi-net/ui-flow/styles.css';

KetPsiUI.use(kpFlow);
```

```html
<div kp-flow aria-label="Leave request">
  <article kp-flow-node="start" data-kind="start" no-input>Start <span kp-flow-port="next" data-to="review">Next</span></article>
  <article kp-flow-node="review" aria-label="Manager review">
    Manager review
    <span kp-flow-port="approved" data-to="done">Approved</span>
    <span kp-flow-port="rejected">Rejected</span>
  </article>
  <article kp-flow-node="done" data-kind="end">Done</article>
</div>
```

## Rules
- The app owns the nodes: kp-flow never adds, removes or moves them in the DOM. It writes `data-x` / `data-y` when the user moves a node, `data-to` when the user connects a port, and asks the app (`kp-flow-delete`) to remove nodes.
- A port has one connection. Connections are named by their port, so a condition node has one port per exit.
- Every action has a keyboard path and is announced; errors are shown by more than color (a dashed connection, an outline, and the message as the element's description).

## Layout
| Folder | Contents |
|---|---|
| `src` | `flow.ts` (`kp-flow`), `layout.ts` (the layered layout), `styles.css`, `index.ts` |

## Files
| Doc | Summary |
|---|---|
| [index](index.md) | Public API list and the `kpFlow` plugin |
| [flow](flow.md) | `kp-flow`: markup, interaction, keyboard, events, methods, issues, read-only |
| [layout](layout.md) | `layoutFlow`: the layered auto-layout |
| [styles](styles.md) | `styles.css`: the flow tokens and the canvas styles |

Back to the [root README](../../../README.MD) · [Architecture](../../../docs/architecture.md).
