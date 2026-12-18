# flow.ts
[Source](../src/flow.ts) · Package: @ketpsi-net/ui-flow

## Purpose
`kp-flow` on a `div` is a canvas for a flow diagram. The nodes are the app's own elements inside it; kp-flow places them, draws the connections between their ports, and handles panning, zooming, moving, connecting, selecting and deleting. It reports every change as an event and writes the result to a few attributes, so the app keeps the diagram as its own data.

## Markup
| Attribute | On | Meaning |
|---|---|---|
| `kp-flow` | `div` | The canvas. Give it a size (it is `20rem` tall by default) and an `aria-label` |
| `grid="16"` | canvas | Snap moves to this many canvas pixels; `0` turns snapping and the dot grid off |
| `direction="vertical"` | canvas | Flows run top to bottom: inputs on top, outputs at the bottom, and so does `layout()` |
| `readonly` | canvas | Pan, zoom and select only |
| `no-controls` | canvas | Leaves out the zoom buttons |
| `no-add` | canvas | Leaves out the "+" on open ports and the insert button on connections |
| `minimap` | canvas | Shows an overview in the start corner; dragging on it pans |
| `kp-flow-node="id"` | any element, a direct child of the canvas | A node |
| `data-x`, `data-y` | node | Its top-left corner in canvas pixels. When no node has either, the nodes are laid out once |
| `data-kind` | node | The app's kind (`start`, `human`, `form`, `condition`, `end`, …); `start` nodes begin the layout |
| `no-input` | node | Nothing can connect to it (a start node) |
| `aria-label` | node, port | The name used in announcements (a node falls back to `data-name`, then its id; a port to its text) |
| `kp-flow-port="name"` | any element inside a node | An output port; it gets a handle the user drags from |
| `data-to="id"` | port | Its connection, to that node's input; `id:input` to one of its named inputs |
| `multiple` | port | It may have several connections: `data-to` lists them, separated by spaces |
| `kp-flow-input="name"` | any element inside a node | A named input; a node with any takes connections only on them (a connection that names none goes to the first) |
| `data-edge-label` | port | A label drawn on the connection |
| `data-error`, `data-edge-error` | node, port | An issue to show; see `setIssues` |

kp-flow adds `tabindex="0"` to nodes, a `[kp-flow-handle]` span to each port and to each input (a node's own, or each named one), a `[kp-flow-add]` button to each open port, one SVG before the nodes, the connection tools, the zoom buttons, the minimap and a live region; it removes them when the attribute goes. Leave room for the "+" past a node's outgoing edge, and don't clip a node's overflow.

## Interaction
| User does | kp-flow does |
|---|---|
| Drags the background | Pans, and clears the selection |
| Turns the wheel | Zooms around the pointer (25% to 200%) |
| Clicks or focuses a node; Ctrl/Shift-click | Selects it; adds it to or removes it from the selection |
| Drags a selected node | Moves every selected node, snapped to the grid; `kp-flow-move` when released |
| Drags from a port's handle onto another node (or one of its named inputs) | Connects them, replacing the port's connection unless it is `multiple` (`kp-flow-connect`, then `kp-flow-change`) |
| Clicks the "+" after an open port | `kp-flow-add`: the app adds a step and connects the port to it |
| Points at a connection | Shows insert and remove buttons at its middle; insert fires `kp-flow-insert`, remove disconnects |
| Drags on the minimap | Pans to the point under the pointer |
| Clicks a connection | Selects it |
| Clicks a control inside a node (`input`, `button`, `a`, `[kp-flow-no-drag]` …) | Nothing: the control keeps its click |

## Keyboard
| Key | Does |
|---|---|
| Tab | Moves through the nodes (focus selects) |
| Delete, Backspace | `deleteSelection()` |
| Insert | With one connection selected: `requestInsert()` |
| Arrow keys | Move the selected nodes one grid step (Shift: four) |
| Escape | Cancels a drag; otherwise clears the selection |
| `+`, `-`, `0` | Zoom in, zoom out, fit |
| Ctrl+Z; Ctrl+Y or Ctrl+Shift+Z | Fire `kp-flow-undo`; `kp-flow-redo` |

## Events
All bubble.

| Event | Detail | When |
|---|---|---|
| `kp-flow-select` | `{ nodes: string[], edges: KpFlowEdge[] }` | The selection changed |
| `kp-flow-move` | `{ moves: KpFlowMove[], reason: 'drag' \| 'keyboard' \| 'layout' \| 'place' }` | Nodes moved; `data-x` / `data-y` are already written. `place`: kp-flow placed nodes the app added without a position |
| `kp-flow-connect` | `{ edge, replaces? }` | Before connecting; cancelable |
| `kp-flow-change` | `{ added: KpFlowEdge[], removed: KpFlowEdge[] }` | Connections changed; `data-to` is already written |
| `kp-flow-delete` | `{ nodes: string[], edges: KpFlowEdge[] }` | The user deletes the selection; cancelable. Unless canceled, the connections are removed; the app removes the nodes |
| `kp-flow-add` | `{ from: { node, port }, point }` | The "+" was clicked. Add a node (without `data-x` / `data-y`, so kp-flow places it at `point`) and connect the port to it |
| `kp-flow-insert` | `{ edge, point }` | Insert was chosen. Add a node (without a position: it is centered at `point`), point the edge's port at it and its port at the edge's old target |
| `kp-flow-undo`, `kp-flow-redo` | none | The keys were pressed: kp-flow keeps no history, the app does |
| `kp-flow-view` | `{ zoom, x, y }` | Panned or zoomed (not bubbling) |

## Members
| Member | Description |
|---|---|
| `canConnect?: (edge) => boolean \| string` | Refuses a connection; a string is announced as the reason |
| `nodes`, `node(id)`, `ports(node)`, `inputs(node)` | The node elements; one by id; a node's port elements; its named input elements |
| `edges` | The connections, from the ports' `data-to`; setting it rewrites every `data-to` and fires nothing |
| `graph` | `{ nodes: [{ id, kind?, x, y, ports }], edges }`: the whole diagram as plain data |
| `selectedNodes`, `selectedEdges`, `select(nodes, edges)` | The selection |
| `connect(edge)`, `disconnect(edges)`, `deleteSelection()`, `requestAdd(node, port)`, `requestInsert(edge)` | What the user can do, with the same checks and events |
| `setIssues(issues: KpFlowIssue[])` | Shows `{ node, port?, edge?, message }` problems, replacing the ones shown before |
| `zoom`, `zoomTo(value, center?)`, `zoomIn()`, `zoomOut()`, `fit()`, `centerOn(point)` | The view |
| `layout(options?)` | Lays the nodes out (see [layout](layout.md)), writes their positions, fires `kp-flow-move` (`layout`) and fits |
| `refresh()` | Draws now; changes to the nodes and their attributes are picked up by themselves |

## New nodes
A node the app adds without `data-x` and `data-y` is placed by kp-flow on its next draw: at the point a "+" or an insert asked for, else after the node that connects to it, else in the middle of the view; then moved across the flow until it overlaps no other node. kp-flow writes its position and fires `kp-flow-move` with reason `place`, so the app stores it. When no node has a position, all of them are laid out instead.

## In Angular
Nothing extra is needed: the canvas, nodes and ports are elements in the template, the attributes are bound (`[attr.data-x]`, `[attr.data-to]`), and the events are handled with `(kp-flow-move)` and friends. Keep the model as the source: on `kp-flow-move` and `kp-flow-change`, update it; on `kp-flow-delete`, remove the nodes from it.

```html
<div kp-flow #flow aria-label="Process" (kp-flow-move)="moved($event)" (kp-flow-change)="connected($event)" (kp-flow-delete)="deleted($event)">
  @for (step of steps(); track step.id) {
    <article [attr.kp-flow-node]="step.id" [attr.data-kind]="step.kind" [attr.data-x]="step.x" [attr.data-y]="step.y">
      {{ step.title }}
      @for (exit of step.exits; track exit.name) {
        <span [attr.kp-flow-port]="exit.name" [attr.data-to]="exit.to">{{ exit.label }}</span>
      }
    </article>
  }
</div>
```

## Decisions and why
- **The app draws the nodes.** Steps differ per product (an assignee, a form name, an SLA badge); a canvas that drew them from data would need an option for each. With app markup, any template works, and the canvas only adds handles.
- **Connections live on the ports (`data-to`).** A port has one exit, which is how process steps work (approve, reject, true, false); reading the graph needs no separate edge list, and a framework binds it like any attribute.
- **Nodes are placed by `transform`,** not by moving them in the DOM, so framework anchors stay where the framework put them, and moving is cheap.
- **The app adds the steps.** The "+" and insert only ask (`kp-flow-add`, `kp-flow-insert`); the app knows which kinds of step there are, opens its own picker if it has one, and keeps its model. kp-flow then places what it added.
- **One connection per port unless `multiple`.** Approval exits go one way; fan-out (notify several, run in parallel) is opted into per port.
- **No history inside.** The app already owns the model, so it snapshots it; kp-flow only turns Ctrl+Z / Ctrl+Y into events.
- **Positions are the app's data.** When the reading direction changes, nodes stay where they are; call `layout()` to lay them out again.
