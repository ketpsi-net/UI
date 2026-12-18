# layout.ts
[Source](../src/layout.ts) · Package: @ketpsi-net/ui-flow

## Purpose
`layoutFlow(nodes, edges, options)` places the nodes of a directed graph in layers and returns each node's top-left corner. `kp-flow` uses it for flows without positions and for `layout()`; it also runs on its own (on a server, or in a test).

## API
| Member | Description |
|---|---|
| `layoutFlow(nodes: KpLayoutNode[], edges: KpLayoutEdge[], options?: KpLayoutOptions): Map<string, KpLayoutPoint>` | The position of every node, by id |
| `KpLayoutNode` | `{ id, width, height, kind? }`; `kind: 'start'` marks where the flow begins |
| `KpLayoutEdge` | `{ from, to }`: node ids |
| `KpLayoutOptions` | `direction` (`'horizontal'`, the default, or `'vertical'`), `rtl` (mirror a horizontal layout), `layerGap` (between layers, default 64), `nodeGap` (between nodes of a layer, default 32) |
| `KpLayoutPoint` | `{ x, y }` |

## How it works
1. **Roots**: the `start` nodes; without any, the nodes nothing connects to; without those, the first node.
2. **Loops**: a depth-first walk from the roots marks the connections that go back (a "send back for changes" path), and ranking ignores them, so a loop never pushes its target forward.
3. **Layers**: each node's layer is its longest distance from a root, so a node comes after everything that leads to it.
4. **Order**: four sweeps sort each layer by the average position of its neighbors in the layer before (then after), which removes most crossings.
5. **Place**: layers sit one after another along the flow, each as wide as its widest node; nodes are centered in their layer, and each layer is centered across the others. In a right-to-left horizontal layout, x is mirrored.

## Decisions and why
- **Longest path, not the shortest.** A step that both the start and a later step lead to belongs after the later step; that matches how people read a process.
