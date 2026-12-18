/**
 * A layered layout for flow diagrams that have no positions: every node goes in a column (a row when vertical) by its
 * longest distance from the start, nodes in a column are ordered to cross fewer connections, and columns are spaced by
 * their widest node. Enough for workflow-sized graphs (tens of nodes); loops are allowed and drawn back.
 */

export interface KpLayoutNode {
  readonly id: string;
  readonly width: number;
  readonly height: number;
  /** `start` nodes become the first column. Without one, nodes nothing connects to do. */
  readonly kind?: string;
}

export interface KpLayoutEdge {
  readonly from: string;
  readonly to: string;
}

export interface KpLayoutOptions {
  /** `horizontal` (default): columns along the reading direction. `vertical`: rows from top to bottom. */
  readonly direction?: 'horizontal' | 'vertical';
  /** Right to left: the first column on the right. Only for `horizontal`. */
  readonly rtl?: boolean;
  /** Space between columns (rows when vertical). Default 64. */
  readonly layerGap?: number;
  /** Space between nodes in a column. Default 32. */
  readonly nodeGap?: number;
}

export interface KpLayoutPoint {
  readonly x: number;
  readonly y: number;
}

/** Positions (top-left corners) for every node, starting at 0, 0. */
export function layoutFlow(nodes: readonly KpLayoutNode[], edges: readonly KpLayoutEdge[], options: KpLayoutOptions = {}): Map<string, KpLayoutPoint> {
  const vertical = options.direction === 'vertical';
  const layerGap = options.layerGap ?? 64;
  const nodeGap = options.nodeGap ?? 32;
  const byId = new Map(nodes.map(node => [node.id, node]));
  const outgoing = new Map<string, string[]>(nodes.map(node => [node.id, []]));
  const incoming = new Map<string, string[]>(nodes.map(node => [node.id, []]));
  for (const edge of edges) {
    if (!byId.has(edge.from) || !byId.has(edge.to) || edge.from === edge.to) continue;
    outgoing.get(edge.from)!.push(edge.to);
    incoming.get(edge.to)!.push(edge.from);
  }

  // Roots: the start nodes, else the nodes nothing connects to, else the first node. Nodes no root reaches become
  // roots of their own, in document order.
  let roots = nodes.filter(node => node.kind === 'start').map(node => node.id);
  if (!roots.length) roots = nodes.filter(node => !incoming.get(node.id)!.length).map(node => node.id);
  if (!roots.length && nodes.length) roots = [nodes[0]!.id];

  // A depth-first walk marks the connections that go back (loops); the layering ignores them.
  const back = new Set<string>();
  const state = new Map<string, 'open' | 'done'>();
  const order: string[] = [];
  const visit = (id: string) => {
    state.set(id, 'open');
    order.push(id);
    for (const next of outgoing.get(id)!) {
      const seen = state.get(next);
      if (seen === 'open') back.add(`${id}\u0000${next}`);
      else if (!seen) visit(next);
    }
    state.set(id, 'done');
  };
  for (const root of roots) if (!state.has(root)) visit(root);
  for (const node of nodes) if (!state.has(node.id)) visit(node.id);

  // Longest path from a root, over the forward connections, in topological order.
  const forward = (id: string) => outgoing.get(id)!.filter(next => !back.has(`${id}\u0000${next}`));
  const indegree = new Map(nodes.map(node => [node.id, 0]));
  for (const node of nodes) for (const next of forward(node.id)) indegree.set(next, indegree.get(next)! + 1);
  const rank = new Map<string, number>(nodes.map(node => [node.id, 0]));
  const queue = order.filter(id => indegree.get(id) === 0);
  while (queue.length) {
    const id = queue.shift()!;
    for (const next of forward(id)) {
      rank.set(next, Math.max(rank.get(next)!, rank.get(id)! + 1));
      indegree.set(next, indegree.get(next)! - 1);
      if (indegree.get(next) === 0) queue.push(next);
    }
  }

  const layers: string[][] = [];
  for (const id of order) (layers[rank.get(id)!] ??= []).push(id);
  for (let index = 0; index < layers.length; index++) layers[index] ??= [];

  // Fewer crossings: each node moves to the average position of its neighbors in the layer before (then after),
  // a few sweeps each way.
  const position = new Map<string, number>();
  const number = () => layers.forEach(layer => layer.forEach((id, index) => position.set(id, index)));
  number();
  const sweep = (layer: string[], neighbors: (id: string) => string[]) => {
    const keyed = layer.map((id, index) => {
      const around = neighbors(id).filter(other => position.has(other));
      const key = around.length ? around.reduce((sum, other) => sum + position.get(other)!, 0) / around.length : index;
      return { id, key, index };
    });
    keyed.sort((a, b) => a.key - b.key || a.index - b.index);
    layer.splice(0, layer.length, ...keyed.map(item => item.id));
    layer.forEach((id, index) => position.set(id, index));
  };
  for (let pass = 0; pass < 4; pass++) {
    for (let index = 1; index < layers.length; index++) sweep(layers[index]!, id => incoming.get(id)!.filter(other => rank.get(other)! < rank.get(id)!));
    for (let index = layers.length - 2; index >= 0; index--) sweep(layers[index]!, id => outgoing.get(id)!.filter(other => rank.get(other)! > rank.get(id)!));
  }

  // Sizes along the layers (main) and across them (cross).
  const main = (node: KpLayoutNode) => (vertical ? node.height : node.width);
  const cross = (node: KpLayoutNode) => (vertical ? node.width : node.height);
  const layerSize = layers.map(layer => Math.max(0, ...layer.map(id => main(byId.get(id)!))));
  const layerSpan = layers.map(layer => layer.reduce((sum, id) => sum + cross(byId.get(id)!), 0) + Math.max(0, layer.length - 1) * nodeGap);
  const widest = Math.max(0, ...layerSpan);

  const result = new Map<string, KpLayoutPoint>();
  let along = 0;
  layers.forEach((layer, index) => {
    // Each layer centered across, and each node centered in its layer's band.
    let across = (widest - layerSpan[index]!) / 2;
    for (const id of layer) {
      const node = byId.get(id)!;
      const mainOffset = along + (layerSize[index]! - main(node)) / 2;
      result.set(id, vertical ? { x: across, y: mainOffset } : { x: mainOffset, y: across });
      across += cross(node) + nodeGap;
    }
    along += layerSize[index]! + layerGap;
  });

  if (!vertical && options.rtl) {
    const total = along - layerGap;
    for (const [id, point] of result) result.set(id, { x: total - point.x - byId.get(id)!.width, y: point.y });
  }
  return result;
}
