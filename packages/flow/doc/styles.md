# styles.css
[Source](../src/styles.css) · Package: @ketpsi-net/ui-flow

## Purpose
The flow tokens and the canvas styles, in the same cascade layers as `@ketpsi-net/ui` (`kp.tokens`, `kp.components`, `kp.theme`), so a theme can override the tokens. Import it as `@ketpsi-net/ui-flow/styles.css`, after `@ketpsi-net/ui/styles.css`. Node styles are the app's: only their placement, focus, selection, drop target and error marks are set here.

## Tokens
| Token | Default | Use |
|---|---|---|
| `--kp-flow-background` | `--kp-color-surface-variant` | The canvas |
| `--kp-flow-grid-color` | light `#d5d8dd`, dark `#34373d` | The dot grid |
| `--kp-flow-edge-color` | `--kp-color-on-surface-variant` | Connections, arrows, handle borders |
| `--kp-flow-edge-width` | `1.5px` | Connection lines |
| `--kp-flow-selected-color` | `--kp-color-primary` | Selected nodes and connections, the drop target, the connection being drawn |
| `--kp-flow-error-color` | `--kp-color-danger` | Nodes, ports and connections with an issue |
| `--kp-flow-handle-size` | `12px` | Port handles, and the length of input marks |
| `--kp-flow-handle-hit` | `10px` | How far past a port handle a press still starts a connection |
| `--kp-flow-input-size` | `6px` | The thickness of an input mark |
| `--kp-flow-minimap-width`, `--kp-flow-minimap-height` | `160px`, `100px` | The minimap |

## Parts
| Selector | Element |
|---|---|
| `[kp-flow-edges]` | The SVG with the connections, under the nodes |
| `[kp-flow-edge]` | One connection: `[data-part=hit]` (a wide invisible stroke to click), `line`, `arrow`, `label`; `data-selected`, `data-error` |
| `[data-part=preview]` | The connection being drawn |
| `[kp-flow-handle=output]` / `[kp-flow-handle=input]` | The circle on a port / the flat mark on an input |
| `[kp-flow-add]` | The "+" after an open port |
| `[kp-flow-edge-tools]` | The insert and remove buttons on a connection |
| `[kp-flow-minimap]` | The overview: `[data-part=node]` and `[data-part=view]` rectangles |
| `[kp-flow-controls]` | The zoom in, zoom out and fit buttons |

## Decisions and why
- **Selection and errors are outlines**, which an app's own node styles rarely set, so they show on any card design; a connection's error is dashed as well as red.
- **Inputs are flat marks, outputs circles,** so only what can be dragged from looks like it; and a press up to `--kp-flow-handle-hit` past an output circle still starts a connection, not a node drag.
- **Handles use logical insets**, so they move to the other side in a right-to-left page, and to the top and bottom with `direction="vertical"`.
- **In forced colors** connections and handles use `CanvasText`, and selection `Highlight`.
