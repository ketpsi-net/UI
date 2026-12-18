import { formatText, getLocale, KpBehavior, onLocaleChange } from '@ketpsi-net/ui-core';
import { layoutFlow, type KpLayoutOptions } from './layout';

const SVG = 'http://www.w3.org/2000/svg';
const NODE = 'kp-flow-node';
const PORT = 'kp-flow-port';
const INPUT = 'kp-flow-input';
const HANDLE = 'kp-flow-handle';
const ADD = 'kp-flow-add';
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2;
/** The space between a step and the one placed after it, in canvas pixels. */
const GAP = 64;
/** How far the pointer moves before a press on a node becomes a drag. */
const DRAG_START = 3;
/** Controls inside a node that keep their own clicks and keys. */
const INTERACTIVE = 'input, select, textarea, button, a[href], [contenteditable], [kp-flow-no-drag]';

type Point = { x: number; y: number };

/** A connection: from a node's output port to another node's input (or one of its named inputs). */
export interface KpFlowEdge {
  readonly from: { readonly node: string; readonly port: string };
  readonly to: { readonly node: string; readonly input?: string };
  readonly label?: string;
}

export interface KpFlowNodeData {
  readonly id: string;
  /** The node's `data-kind`. */
  readonly kind?: string;
  readonly x: number;
  readonly y: number;
  /** Its output ports, by name, in order. */
  readonly ports: readonly string[];
  /** Its named inputs, when it has any. */
  readonly inputs?: readonly string[];
}

/** The whole diagram as plain data. */
export interface KpFlowGraph {
  readonly nodes: readonly KpFlowNodeData[];
  readonly edges: readonly KpFlowEdge[];
}

export interface KpFlowMove {
  readonly id: string;
  readonly from: Point;
  readonly to: Point;
}

/** A problem to show on a node, one of its ports, or the connections leaving a port. */
export interface KpFlowIssue {
  readonly node: string;
  /** With `port`: the port. With `edge: true` too: the connections leaving that port. */
  readonly port?: string;
  readonly edge?: boolean;
  readonly message: string;
}

/** Answers whether a connection may be made: `true`, or `false` / a message saying why not. */
export type KpFlowConnectCheck = (edge: KpFlowEdge) => boolean | string;

const edgeKey = (edge: KpFlowEdge) => [edge.from.node, edge.from.port, edge.to.node, edge.to.input ?? ''].join('\u0000');
const nodeId = (node: Element) => node.getAttribute(NODE) ?? '';
const portName = (port: Element) => port.getAttribute(PORT) ?? '';
const number = (value: string | null) => {
  const parsed = value === null || value.trim() === '' ? NaN : Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};
/** A port's `data-to`: space-separated targets, each `node` or `node:input`. */
const targets = (port: Element) => (port.getAttribute('data-to') ?? '').split(/\s+/).filter(Boolean);
const parseTarget = (token: string) => {
  const colon = token.indexOf(':');
  return colon < 0 ? { node: token } : { node: token.slice(0, colon), input: token.slice(colon + 1) };
};
const targetToken = (to: KpFlowEdge['to']) => (to.input ? `${to.node}:${to.input}` : to.node);

/**
 * `kp-flow` on a `div` is a canvas for a flow diagram. The nodes are the app's own elements inside it, each marked
 * `kp-flow-node="id"` and placed by `data-x` / `data-y` (canvas pixels); their output ports are elements marked
 * `kp-flow-port="name"`, and a port's `data-to="id"` connects it to another node's input. So the app draws the
 * nodes with any markup or framework template, and the diagram is its own data: kp-flow only reports what the user
 * does (`kp-flow-move`, `kp-flow-change`, `kp-flow-select`, `kp-flow-delete`, `kp-flow-add`, `kp-flow-insert`) and
 * writes the attributes.
 *
 * ```html
 * <div kp-flow aria-label="Leave request" minimap>
 *   <article kp-flow-node="start" data-kind="start" no-input data-x="0" data-y="80">
 *     Start <span kp-flow-port="next" data-to="review">Next</span>
 *   </article>
 *   <article kp-flow-node="review" data-x="240" data-y="40">
 *     Manager review
 *     <span kp-flow-port="approved" data-to="done">Approved</span>
 *     <span kp-flow-port="rejected">Rejected</span>
 *   </article>
 *   <article kp-flow-node="done" data-kind="end" data-x="480" data-y="80">Done</article>
 * </div>
 * ```
 *
 * The user pans by dragging the background (or the minimap), zooms with the wheel or the zoom buttons, moves nodes by
 * dragging them (snapped to `grid`, default 16), and connects by dragging from a port's handle to another node, or to
 * one of its named inputs (`kp-flow-input="name"`). A port has one connection, which dragging again replaces, unless it
 * is `multiple`: then `data-to` lists several. A "+" on each open port asks the app to add a step after it, and a
 * connection under the pointer offers to remove it or to insert a step into it. Nodes added without a position are
 * placed by kp-flow. Flows run along the reading direction: right to left in a right-to-left page.
 */
export class KpFlow extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-flow';
  static readonly hosts = ['div'];
  static readonly observedAttributes = ['grid', 'readonly', 'direction', 'no-controls', 'no-add', 'minimap'];

  /** Refuses connections the app doesn't allow; see also the cancelable `kp-flow-connect` event. */
  canConnect: KpFlowConnectCheck | undefined;

  #x = 0;
  #y = 0;
  #zoom = 1;
  #svg!: SVGSVGElement;
  #layer!: SVGGElement;
  #preview!: SVGPathElement;
  #controls: HTMLElement | undefined;
  #tools!: HTMLElement;
  #minimap: SVGSVGElement | undefined;
  #miniBounds: { x: number; y: number; width: number; height: number } | undefined;
  #live!: HTMLElement;
  #selectedNodes = new Set<string>();
  #selectedEdges = new Set<string>();
  #hoverEdge: string | undefined;
  #drawn = new Map<string, { edge: KpFlowEdge; name: string; middle: Point }>();
  #drag: { cancel(): void } | undefined;
  #frame = 0;
  #placed = false;
  /** Where the next node added without a position goes, after a "+" or an insert. */
  #pending: { point: Point; mode: 'after' | 'center' } | undefined;
  #roleDescription = '';

  override connected(): void {
    const host = this.host;
    const signal = this.signal;
    if (!host.hasAttribute('role')) host.setAttribute('role', 'application');
    if (!host.hasAttribute('tabindex')) host.tabIndex = 0;

    this.#svg = document.createElementNS(SVG, 'svg');
    this.#svg.setAttribute('kp-flow-edges', '');
    this.#layer = document.createElementNS(SVG, 'g');
    this.#preview = document.createElementNS(SVG, 'path');
    this.#preview.setAttribute('data-part', 'preview');
    this.#preview.setAttribute('hidden', '');
    this.#layer.append(this.#preview);
    this.#svg.append(this.#layer);
    host.prepend(this.#svg);

    this.#tools = document.createElement('div');
    this.#tools.setAttribute('kp-flow-edge-tools', '');
    this.#tools.hidden = true;
    host.append(this.#tools);
    this.#live = document.createElement('span');
    this.#live.setAttribute('kp-flow-live', '');
    this.#live.setAttribute('aria-live', 'polite');
    host.append(this.#live);
    this.#renderControls();
    this.#renderTools();
    this.#texts();

    host.addEventListener('pointerdown', event => this.#pointerDown(event), { signal });
    host.addEventListener('pointerover', event => this.#pointerOver(event), { signal });
    host.addEventListener('pointerleave', () => this.#hover(undefined), { signal });
    host.addEventListener('click', event => this.#click(event), { signal });
    host.addEventListener('wheel', event => this.#wheel(event), { signal, passive: false });
    host.addEventListener('keydown', event => this.#keyDown(event), { signal });
    host.addEventListener('focusin', event => this.#focusIn(event), { signal });

    const observer = new MutationObserver(records => {
      if (records.some(record => !this.#ownRecord(record))) this.#schedule();
    });
    observer.observe(host, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        NODE,
        PORT,
        INPUT,
        'data-x',
        'data-y',
        'data-to',
        'data-edge-label',
        'data-edge-error',
        'no-input',
        'multiple',
        'data-error',
      ],
    });
    signal.addEventListener('abort', () => observer.disconnect(), { once: true });
    if (typeof ResizeObserver === 'function') {
      const resize = new ResizeObserver(() => this.#schedule());
      resize.observe(host);
      signal.addEventListener('abort', () => resize.disconnect(), { once: true });
    }
    onLocaleChange(() => {
      this.#texts();
      this.#renderControls();
      this.#renderTools();
      queueMicrotask(() => this.refresh());
    }, signal);
    this.refresh();
  }

  override disconnected(): void {
    cancelAnimationFrame(this.#frame);
    this.#drag?.cancel();
    this.#svg?.remove();
    this.#live?.remove();
    this.#controls?.remove();
    this.#tools?.remove();
    this.#minimap?.remove();
    this.#minimap = undefined;
    for (const own of this.host.querySelectorAll(`[${HANDLE}], [${ADD}]`)) own.remove();
  }

  override attributeChanged(name: string): void {
    if (!this.#svg) return;
    if (name === 'no-controls') this.#renderControls();
    this.#schedule();
  }

  // ---- reading the diagram ------------------------------------------------------------------------------------

  /** The node elements, in document order. */
  get nodes(): HTMLElement[] {
    return [...this.host.querySelectorAll<HTMLElement>(`[${NODE}]`)].filter(
      node => node.closest(`[${KpFlow.attribute}]`) === this.host,
    );
  }

  /** The node element with this id. */
  node(id: string): HTMLElement | undefined {
    return this.nodes.find(node => nodeId(node) === id);
  }

  /** The output port elements of a node. */
  ports(node: HTMLElement): HTMLElement[] {
    return [...node.querySelectorAll<HTMLElement>(`[${PORT}]`)].filter(port => port.closest(`[${NODE}]`) === node);
  }

  /** The named input elements of a node (none when the node has one plain input). */
  inputs(node: HTMLElement): HTMLElement[] {
    return [...node.querySelectorAll<HTMLElement>(`[${INPUT}]`)].filter(input => input.closest(`[${NODE}]`) === node);
  }

  /**
   * The connections, from the ports' `data-to`. Connections to a node or a named input that isn't there are left out;
   * a connection to a node with named inputs that names none goes to its first input.
   */
  get edges(): KpFlowEdge[] {
    const nodes = new Map(this.nodes.map(node => [nodeId(node), node]));
    const edges: KpFlowEdge[] = [];
    for (const node of nodes.values()) {
      for (const port of this.ports(node)) {
        const label = port.getAttribute('data-edge-label');
        const tokens = targets(port);
        for (const token of port.hasAttribute('multiple') ? tokens : tokens.slice(0, 1)) {
          const to = this.#resolve(parseTarget(token), nodes.get(parseTarget(token).node));
          if (!to) continue;
          edges.push({ from: { node: nodeId(node), port: portName(port) }, to, ...(label ? { label } : {}) });
        }
      }
    }
    return edges;
  }

  /** Replaces every connection (rewrites each port's `data-to`). Fires no events. */
  set edges(edges: readonly KpFlowEdge[]) {
    for (const node of this.nodes) {
      for (const port of this.ports(node)) {
        const mine = edges.filter(edge => edge.from.node === nodeId(node) && edge.from.port === portName(port));
        if (mine.length) port.setAttribute('data-to', mine.map(edge => targetToken(edge.to)).join(' '));
        else port.removeAttribute('data-to');
        const label = mine.find(edge => edge.label)?.label;
        if (label) port.setAttribute('data-edge-label', label);
        else if (mine.length) port.removeAttribute('data-edge-label');
      }
    }
    this.refresh();
  }

  /** The whole diagram as plain data: nodes with their kind, position, ports and inputs, and the connections. */
  get graph(): KpFlowGraph {
    return {
      nodes: this.nodes.map(node => {
        const kind = node.getAttribute('data-kind');
        const point = this.#position(node);
        const inputs = this.inputs(node).map(input => input.getAttribute(INPUT) ?? '');
        return {
          id: nodeId(node),
          ...(kind ? { kind } : {}),
          x: point.x,
          y: point.y,
          ports: this.ports(node).map(portName),
          ...(inputs.length ? { inputs } : {}),
        };
      }),
      edges: this.edges,
    };
  }

  // ---- selection ----------------------------------------------------------------------------------------------

  /** The ids of the selected nodes. */
  get selectedNodes(): string[] {
    return [...this.#selectedNodes];
  }

  /** The selected connections. */
  get selectedEdges(): KpFlowEdge[] {
    return this.edges.filter(edge => this.#selectedEdges.has(edgeKey(edge)));
  }

  /** Selects these nodes and connections (and nothing else). Fires `kp-flow-select`. */
  select(nodes: readonly string[] = [], edges: readonly KpFlowEdge[] = []): void {
    this.#selectedNodes = new Set(nodes);
    this.#selectedEdges = new Set(edges.map(edgeKey));
    this.#selectionChanged();
  }

  // ---- connections --------------------------------------------------------------------------------------------

  /**
   * Connects a port to a node (or one of its named inputs), as if the user had: checks `canConnect` and the
   * cancelable `kp-flow-connect` event, replaces the port's connection unless the port is `multiple`, and fires
   * `kp-flow-change`. Returns whether it connected.
   */
  connect(edge: KpFlowEdge): boolean {
    const port = this.#port(edge.from.node, edge.from.port);
    const target = this.node(edge.to.node);
    if (!port || !target || this.host.hasAttribute('readonly')) return false;
    if (target.hasAttribute('no-input') || edge.to.node === edge.from.node) return false;
    const to = this.#resolve(edge.to, target);
    if (!to) return false;
    const wanted: KpFlowEdge = { ...edge, to };
    const current = this.edges.filter(other => other.from.node === edge.from.node && other.from.port === edge.from.port);
    if (current.some(other => edgeKey(other) === edgeKey(wanted))) return false;
    const multiple = port.hasAttribute('multiple');
    const replaces = multiple ? undefined : current[0];
    const answer = this.canConnect?.(wanted) ?? true;
    if (answer !== true) {
      if (typeof answer === 'string') this.#announce(answer);
      return false;
    }
    const detail = { edge: wanted, replaces };
    if (!this.host.dispatchEvent(new CustomEvent('kp-flow-connect', { bubbles: true, cancelable: true, detail }))) {
      return false;
    }
    const token = targetToken(to);
    port.setAttribute('data-to', multiple ? [...current.map(other => targetToken(other.to)), token].join(' ') : token);
    if (edge.label) port.setAttribute('data-edge-label', edge.label);
    this.refresh();
    this.#announce(formatText(getLocale().text.flowConnected, this.#names(wanted)));
    this.#changed(replaces ? [replaces] : [], [wanted]);
    return true;
  }

  /** Removes connections and fires `kp-flow-change`. */
  disconnect(edges: readonly KpFlowEdge[]): void {
    const removed: KpFlowEdge[] = [];
    for (const edge of edges) {
      const port = this.#port(edge.from.node, edge.from.port);
      if (!port) continue;
      const key = edgeKey(edge);
      const left = this.edges.filter(other => other.from.node === edge.from.node && other.from.port === edge.from.port);
      if (!left.some(other => edgeKey(other) === key)) continue;
      const rest = left.filter(other => edgeKey(other) !== key).map(other => targetToken(other.to));
      if (rest.length) port.setAttribute('data-to', rest.join(' '));
      else port.removeAttribute('data-to');
      removed.push(edge);
      this.#selectedEdges.delete(key);
    }
    if (!removed.length) return;
    this.refresh();
    this.#announce(formatText(getLocale().text.flowDisconnected, this.#names(removed[0]!)));
    this.#changed(removed, []);
  }

  /**
   * Removes the selection, as the Delete key does: fires the cancelable `kp-flow-delete` with the selected nodes and
   * connections (and the connections touching those nodes). Unless canceled, the connections are removed; the app
   * removes the nodes, which are its own elements.
   */
  deleteSelection(): void {
    if (this.host.hasAttribute('readonly')) return;
    const nodes = this.selectedNodes;
    const gone = new Set(nodes);
    const edges = this.edges.filter(
      edge => this.#selectedEdges.has(edgeKey(edge)) || gone.has(edge.from.node) || gone.has(edge.to.node),
    );
    if (!nodes.length && !edges.length) return;
    const detail = { nodes, edges };
    if (!this.host.dispatchEvent(new CustomEvent('kp-flow-delete', { bubbles: true, cancelable: true, detail }))) return;
    this.disconnect(edges);
    this.select([], []);
  }

  /**
   * Asks the app for a new step after a port, as its "+" does: fires `kp-flow-add` with the port and the point where
   * the step's input would go. A node the app then adds without `data-x` / `data-y` is placed there.
   */
  requestAdd(node: string, port: string): void {
    const element = this.#port(node, port);
    const handle = element && this.#handleOf(element, 'output');
    if (!handle || this.host.hasAttribute('readonly')) return;
    const anchor = this.#anchor(handle);
    const out = this.#out;
    const point = { x: anchor.x + out.x * GAP, y: anchor.y + out.y * GAP };
    this.#pending = { point, mode: 'after' };
    this.host.dispatchEvent(new CustomEvent('kp-flow-add', { bubbles: true, detail: { from: { node, port }, point } }));
  }

  /**
   * Asks the app to insert a step into a connection, as the connection's tools do: fires `kp-flow-insert` with the
   * connection and its middle. A node the app then adds without `data-x` / `data-y` is centered there; the app
   * rewires the ports.
   */
  requestInsert(edge: KpFlowEdge): void {
    const drawn = this.#drawn.get(edgeKey(edge));
    if (!drawn || this.host.hasAttribute('readonly')) return;
    this.#pending = { point: drawn.middle, mode: 'center' };
    this.host.dispatchEvent(new CustomEvent('kp-flow-insert', { bubbles: true, detail: { edge, point: drawn.middle } }));
  }

  // ---- issues -------------------------------------------------------------------------------------------------

  /**
   * Shows problems on nodes, ports and connections (replacing the ones shown before): they get `data-error` (a
   * port's connections `data-edge-error`) with the message, which is shown as their title and read with them.
   */
  setIssues(issues: readonly KpFlowIssue[]): void {
    for (const element of this.host.querySelectorAll('[data-error], [data-edge-error]')) {
      element.removeAttribute('data-error');
      element.removeAttribute('data-edge-error');
    }
    const add = (element: Element, attribute: string, message: string) => {
      const before = element.getAttribute(attribute);
      element.setAttribute(attribute, before ? `${before}\n${message}` : message);
    };
    for (const issue of issues) {
      const node = this.node(issue.node);
      if (!node) continue;
      const port = issue.port ? this.#port(issue.node, issue.port) : undefined;
      if (issue.port && !port) continue;
      if (port && issue.edge) add(port, 'data-edge-error', issue.message);
      else add(port ?? node, 'data-error', issue.message);
    }
    this.refresh();
  }

  // ---- view ---------------------------------------------------------------------------------------------------

  /** The zoom factor, 0.25 to 2. */
  get zoom(): number {
    return this.#zoom;
  }

  set zoom(value: number) {
    this.zoomTo(value);
  }

  /** Zooms to `value`, keeping the canvas point under `center` (host-relative pixels; default the middle) in place. */
  zoomTo(value: number, center?: Point): void {
    const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
    const point = center ?? { x: this.host.clientWidth / 2, y: this.host.clientHeight / 2 };
    this.#x = point.x - ((point.x - this.#x) / this.#zoom) * zoom;
    this.#y = point.y - ((point.y - this.#y) / this.#zoom) * zoom;
    this.#zoom = zoom;
    this.#applyView();
  }

  zoomIn(): void {
    this.zoomTo(this.#zoom * 1.25);
  }

  zoomOut(): void {
    this.zoomTo(this.#zoom / 1.25);
  }

  /** Pans so this canvas point is in the middle of the view. */
  centerOn(point: Point): void {
    this.#x = this.host.clientWidth / 2 - point.x * this.#zoom;
    this.#y = this.host.clientHeight / 2 - point.y * this.#zoom;
    this.#applyView();
  }

  /** Pans and zooms so every node is in view (never zooming in past 1). */
  fit(): void {
    const box = this.#bounds();
    const width = this.host.clientWidth;
    const height = this.host.clientHeight;
    if (!box || !width || !height) return;
    const pad = 32;
    const fitted = Math.min((width - 2 * pad) / Math.max(1, box.width), (height - 2 * pad) / Math.max(1, box.height));
    const zoom = Math.min(1, Math.max(MIN_ZOOM, fitted));
    this.#zoom = zoom;
    this.#x = (width - box.width * zoom) / 2 - box.x * zoom;
    this.#y = (height - box.height * zoom) / 2 - box.y * zoom;
    this.#applyView();
  }

  /**
   * Lays the nodes out in layers from the start node (`data-kind="start"`), along the reading direction or top to
   * bottom with `direction="vertical"`, writes their `data-x` / `data-y`, fires `kp-flow-move` with reason `layout`,
   * and fits the view.
   */
  layout(options: Omit<KpLayoutOptions, 'direction' | 'rtl'> = {}): void {
    const nodes = this.nodes;
    const points = layoutFlow(
      nodes.map(node => ({
        id: nodeId(node),
        width: node.offsetWidth || 160,
        height: node.offsetHeight || 64,
        ...(node.dataset['kind'] ? { kind: node.dataset['kind'] } : {}),
      })),
      this.edges.map(edge => ({ from: edge.from.node, to: edge.to.node })),
      { ...options, direction: this.#vertical ? 'vertical' : 'horizontal', rtl: this.#rtl },
    );
    const grid = this.#grid;
    const moves: KpFlowMove[] = [];
    for (const node of nodes) {
      const point = points.get(nodeId(node));
      if (!point) continue;
      const to = { x: snap(point.x, grid), y: snap(point.y, grid) };
      const from = this.#position(node);
      this.#write(node, to);
      moves.push({ id: nodeId(node), from, to });
    }
    this.refresh();
    this.fit();
    if (moves.length) this.#moved(moves, 'layout');
  }

  /** Draws again now (positions, handles and connections). Changes to the nodes are picked up by themselves. */
  refresh(): void {
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    this.#ensureHandles();
    const nodes = this.nodes;
    const unplaced = nodes.filter(node => !this.#hasPosition(node));
    if (!this.#placed && nodes.length) {
      this.#placed = true;
      if (unplaced.length === nodes.length) {
        this.layout();
        return;
      }
      queueMicrotask(() => this.fit());
    }
    if (unplaced.length) this.#placeNew(unplaced);
    this.#applyView();
  }

  // ---- placing new nodes --------------------------------------------------------------------------------------

  #hasPosition(node: HTMLElement): boolean {
    return number(node.getAttribute('data-x')) !== undefined || number(node.getAttribute('data-y')) !== undefined;
  }

  /**
   * Places nodes the app added without a position: where a "+" or an insert asked for one, else after the node that
   * connects to it, else in the middle of the view; then clear of the other nodes. Fires `kp-flow-move` (`place`).
   */
  #placeNew(nodes: HTMLElement[]): void {
    const grid = this.#grid;
    const out = this.#out;
    const edges = this.edges;
    const moves: KpFlowMove[] = [];
    for (const node of nodes) {
      const width = node.offsetWidth;
      const height = node.offsetHeight;
      let point: Point;
      let mode: 'after' | 'center';
      const incoming = edges.find(edge => edge.to.node === nodeId(node));
      const source = incoming && this.#port(incoming.from.node, incoming.from.port);
      const sourceHandle = source && this.#handleOf(source, 'output');
      if (this.#pending) {
        ({ point, mode } = this.#pending);
        this.#pending = undefined;
      } else if (sourceHandle && this.#hasPosition(this.node(incoming!.from.node)!)) {
        const anchor = this.#anchor(sourceHandle);
        point = { x: anchor.x + out.x * GAP, y: anchor.y + out.y * GAP };
        mode = 'after';
      } else {
        point = { x: (this.host.clientWidth / 2 - this.#x) / this.#zoom, y: (this.host.clientHeight / 2 - this.#y) / this.#zoom };
        mode = 'center';
      }
      let place: Point;
      if (mode === 'center') place = { x: point.x - width / 2, y: point.y - height / 2 };
      else if (this.#vertical) place = { x: point.x - width / 2, y: point.y };
      else place = { x: this.#rtl ? point.x - width : point.x, y: point.y - height / 2 };
      place = this.#clear(node, { x: snap(place.x, grid), y: snap(place.y, grid) }, width, height);
      const from = this.#position(node);
      this.#write(node, place);
      moves.push({ id: nodeId(node), from, to: place });
    }
    this.#ensureHandles();
    if (moves.length) queueMicrotask(() => this.#moved(moves, 'place'));
  }

  /** Moves a box across the flow until it overlaps no other placed node. */
  #clear(self: HTMLElement, place: Point, width: number, height: number): Point {
    const others = this.nodes
      .filter(node => node !== self && this.#hasPosition(node))
      .map(node => ({ ...this.#position(node), width: node.offsetWidth, height: node.offsetHeight }));
    const grid = this.#grid || 1;
    const step = Math.ceil(((this.#vertical ? width : height) + 16) / grid) * grid;
    const overlaps = (at: Point) =>
      others.some(o => at.x < o.x + o.width && at.x + width > o.x && at.y < o.y + o.height && at.y + height > o.y);
    for (let tries = 0; tries < 40 && overlaps(place); tries++) {
      place = this.#vertical ? { x: place.x + step, y: place.y } : { x: place.x, y: place.y + step };
    }
    return place;
  }

  // ---- drawing ------------------------------------------------------------------------------------------------

  #schedule(): void {
    if (this.#frame) return;
    this.#frame =
      typeof requestAnimationFrame === 'function'
        ? requestAnimationFrame(() => this.refresh())
        : (setTimeout(() => this.refresh()) as unknown as number);
  }

  /** Our own handles, buttons and texts don't need a redraw. */
  #ownRecord(record: MutationRecord): boolean {
    if (record.type !== 'childList') return false;
    const parts = [this.#svg, this.#live, this.#controls, this.#tools, this.#minimap];
    const own = (node: Node) =>
      node instanceof Element && (node.hasAttribute(HANDLE) || node.hasAttribute(ADD) || parts.includes(node as never));
    const inside = parts.some(part => part?.contains(record.target));
    return inside || [...record.addedNodes, ...record.removedNodes].every(own);
  }

  get #rtl(): boolean {
    return getComputedStyle(this.host).direction === 'rtl';
  }

  get #vertical(): boolean {
    return this.host.getAttribute('direction') === 'vertical';
  }

  get #grid(): number {
    const value = number(this.host.getAttribute('grid'));
    return value === undefined ? 16 : Math.max(0, value);
  }

  get #canAdd(): boolean {
    return !this.host.hasAttribute('readonly') && !this.host.hasAttribute('no-add');
  }

  #position(node: HTMLElement): Point {
    return { x: number(node.getAttribute('data-x')) ?? 0, y: number(node.getAttribute('data-y')) ?? 0 };
  }

  #write(node: HTMLElement, point: Point): void {
    node.setAttribute('data-x', String(Math.round(point.x)));
    node.setAttribute('data-y', String(Math.round(point.y)));
  }

  #port(node: string, port: string): HTMLElement | undefined {
    const element = this.node(node);
    return element ? this.ports(element).find(item => portName(item) === port) : undefined;
  }

  #handleOf(element: Element, kind: 'input' | 'output'): Element | undefined {
    return [...element.children].find(child => child.getAttribute(HANDLE) === kind);
  }

  /** A connection's target as kp-flow draws it: a node with named inputs gets its first one when none is named. */
  #resolve(to: KpFlowEdge['to'], node: HTMLElement | undefined): KpFlowEdge['to'] | undefined {
    if (!node) return undefined;
    const names = this.inputs(node).map(input => input.getAttribute(INPUT) ?? '');
    if (!names.length) return { node: to.node };
    if (to.input === undefined) return { node: to.node, input: names[0]! };
    return names.includes(to.input) ? { node: to.node, input: to.input } : undefined;
  }

  /** The element whose input handle a connection ends at. */
  #inputElement(to: KpFlowEdge['to']): Element | undefined {
    const node = this.node(to.node);
    if (!node) return undefined;
    const input = to.input === undefined ? undefined : this.inputs(node).find(item => item.getAttribute(INPUT) === to.input);
    return input ?? node;
  }

  #ensureHandles(): void {
    const text = getLocale().text;
    const canAdd = this.#canAdd;
    for (const node of this.nodes) {
      if (!node.hasAttribute('tabindex')) node.tabIndex = 0;
      const name = this.#nodeName(node);
      const inputs = this.inputs(node);
      const own = this.#handleOf(node, 'input');
      if (node.hasAttribute('no-input') || inputs.length) own?.remove();
      else this.#handle(node, 'input', formatText(text.flowInput, { node: name }));
      for (const input of inputs) {
        const label = input.getAttribute('aria-label') ?? (input.textContent?.trim() || input.getAttribute(INPUT) || '');
        this.#handle(input, 'input', formatText(text.flowInput, { node: `${name} (${label})` }));
      }
      node.toggleAttribute('data-selected', this.#selectedNodes.has(nodeId(node)));
      const nodeError = node.getAttribute('data-error');
      if (nodeError) node.setAttribute('aria-description', nodeError);
      else node.removeAttribute('aria-description');
      for (const port of this.ports(node)) {
        const label = this.#portName(port);
        this.#handle(port, 'output', formatText(text.flowConnect, { port: label }));
        const open = port.hasAttribute('multiple') || !targets(port).length;
        let add = [...port.children].find(child => child.hasAttribute(ADD)) as HTMLButtonElement | undefined;
        if (canAdd && open) {
          if (!add) {
            add = document.createElement('button');
            add.type = 'button';
            add.setAttribute(ADD, '');
            add.textContent = '+';
            port.append(add);
          }
          const addLabel = formatText(text.flowAddAfter, { port: label });
          add.setAttribute('aria-label', addLabel);
          add.title = addLabel;
        } else {
          add?.remove();
        }
        const portError = port.getAttribute('data-error');
        if (portError) port.setAttribute('aria-description', portError);
        else port.removeAttribute('aria-description');
      }
    }
  }

  #handle(parent: Element, kind: 'input' | 'output', label: string): void {
    let handle = this.#handleOf(parent, kind);
    if (!handle) {
      handle = document.createElement('span');
      handle.setAttribute(HANDLE, kind);
      parent.append(handle);
    }
    handle.setAttribute('aria-label', label);
  }

  #applyView(): void {
    const zoom = this.#zoom;
    for (const node of this.nodes) {
      const point = this.#position(node);
      node.style.transform = `translate(${this.#x + point.x * zoom}px, ${this.#y + point.y * zoom}px) scale(${zoom})`;
    }
    this.#layer.setAttribute('transform', `translate(${this.#x} ${this.#y}) scale(${zoom})`);
    const grid = this.#grid;
    const style = this.host.style;
    style.setProperty('--kp-flow-grid-size', grid ? `${grid * zoom}px` : '0px');
    style.setProperty('--kp-flow-pan', `${this.#x}px ${this.#y}px`);
    this.host.toggleAttribute('data-grid', grid > 0);
    this.#drawEdges();
    this.#drawMinimap();
    this.host.dispatchEvent(new CustomEvent('kp-flow-view', { detail: { zoom, x: this.#x, y: this.#y } }));
  }

  /** A point on the canvas, from a pointer position. */
  #toCanvas(clientX: number, clientY: number): Point {
    const box = this.host.getBoundingClientRect();
    return {
      x: (clientX - box.left - this.host.clientLeft - this.#x) / this.#zoom,
      y: (clientY - box.top - this.host.clientTop - this.#y) / this.#zoom,
    };
  }

  /** The canvas point at the middle of a handle. */
  #anchor(handle: Element): Point {
    const box = handle.getBoundingClientRect();
    return this.#toCanvas(box.left + box.width / 2, box.top + box.height / 2);
  }

  /** The box around every node, in canvas pixels. */
  #bounds(): { x: number; y: number; width: number; height: number } | undefined {
    const nodes = this.nodes;
    if (!nodes.length) return undefined;
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (const node of nodes) {
      const point = this.#position(node);
      left = Math.min(left, point.x);
      top = Math.min(top, point.y);
      right = Math.max(right, point.x + node.offsetWidth);
      bottom = Math.max(bottom, point.y + node.offsetHeight);
    }
    return { x: left, y: top, width: right - left, height: bottom - top };
  }

  /** The unit direction connections leave an output port (and enter an input). */
  get #out(): Point {
    if (this.#vertical) return { x: 0, y: 1 };
    return { x: this.#rtl ? -1 : 1, y: 0 };
  }

  /** The control points of a connection's curve. */
  #controlPoints(from: Point, to: Point): [Point, Point] {
    const out = this.#out;
    const distance = Math.abs(out.x ? to.x - from.x : to.y - from.y);
    const pull = Math.max(40, distance / 2);
    return [
      { x: from.x + out.x * pull, y: from.y + out.y * pull },
      { x: to.x - out.x * pull, y: to.y - out.y * pull },
    ];
  }

  #curve(from: Point, to: Point): string {
    const [c1, c2] = this.#controlPoints(from, to);
    return `M ${from.x} ${from.y} C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${to.x} ${to.y}`;
  }

  /** The point halfway along a connection's curve. */
  #middle(from: Point, to: Point): Point {
    const [c1, c2] = this.#controlPoints(from, to);
    return { x: (from.x + 3 * c1.x + 3 * c2.x + to.x) / 8, y: (from.y + 3 * c1.y + 3 * c2.y + to.y) / 8 };
  }

  #arrow(to: Point): string {
    const out = this.#out;
    const size = 7;
    const back = { x: to.x - out.x * size, y: to.y - out.y * size };
    const side = { x: -out.y * (size * 0.6), y: out.x * (size * 0.6) };
    return `M ${to.x} ${to.y} L ${back.x + side.x} ${back.y + side.y} L ${back.x - side.x} ${back.y - side.y} Z`;
  }

  #drawEdges(): void {
    for (const old of this.#layer.querySelectorAll('[kp-flow-edge]')) old.remove();
    this.#drawn.clear();
    const text = getLocale().text;
    for (const edge of this.edges) {
      const port = this.#port(edge.from.node, edge.from.port)!;
      const target = this.#inputElement(edge.to);
      const start = this.#handleOf(port, 'output');
      const end = target && this.#handleOf(target, 'input');
      if (!start || !end) continue;
      const from = this.#anchor(start);
      const to = this.#anchor(end);
      const key = edgeKey(edge);
      const group = document.createElementNS(SVG, 'g');
      group.setAttribute('kp-flow-edge', '');
      group.setAttribute('data-from', edge.from.node);
      group.setAttribute('data-port', edge.from.port);
      group.setAttribute('data-to', edge.to.node);
      if (edge.to.input !== undefined) group.setAttribute('data-input', edge.to.input);
      group.toggleAttribute('data-selected', this.#selectedEdges.has(key));
      const error = port.getAttribute('data-edge-error');
      if (error) group.setAttribute('data-error', error);
      const curve = this.#curve(from, to);
      const middle = this.#middle(from, to);
      const hit = document.createElementNS(SVG, 'path');
      hit.setAttribute('data-part', 'hit');
      hit.setAttribute('d', curve);
      const line = document.createElementNS(SVG, 'path');
      line.setAttribute('data-part', 'line');
      line.setAttribute('d', curve);
      const arrow = document.createElementNS(SVG, 'path');
      arrow.setAttribute('data-part', 'arrow');
      arrow.setAttribute('d', this.#arrow(to));
      const title = document.createElementNS(SVG, 'title');
      const name = formatText(text.flowConnection, this.#names(edge));
      title.textContent = error ? `${name}\n${error}` : name;
      this.#drawn.set(key, { edge, name, middle });
      group.append(title, hit, line, arrow);
      if (edge.label) {
        const label = document.createElementNS(SVG, 'text');
        label.setAttribute('data-part', 'label');
        label.setAttribute('x', String(middle.x));
        label.setAttribute('y', String(middle.y));
        label.textContent = edge.label;
        group.append(label);
      }
      this.#layer.insertBefore(group, this.#preview);
    }
    this.#placeTools();
  }

  // ---- connection tools ---------------------------------------------------------------------------------------

  #renderTools(): void {
    const text = getLocale().text;
    this.#tools.replaceChildren();
    const button = (action: string, label: string, symbol: string) => {
      const element = document.createElement('button');
      element.type = 'button';
      element.dataset['action'] = action;
      element.setAttribute('aria-label', label);
      element.title = label;
      element.textContent = symbol;
      return element;
    };
    this.#tools.append(button('insert', text.flowInsert, '+'), button('remove', text.flowRemoveConnection, '×'));
  }

  /** The connection the tools act on: the one under the pointer, else the only selected one. */
  get #toolEdge(): string | undefined {
    if (this.#hoverEdge && this.#drawn.has(this.#hoverEdge)) return this.#hoverEdge;
    if (this.#selectedEdges.size === 1 && !this.#selectedNodes.size) {
      const [key] = this.#selectedEdges;
      if (this.#drawn.has(key!)) return key;
    }
    return undefined;
  }

  #placeTools(): void {
    const key = this.#toolEdge;
    const tools = this.#tools;
    if (!key || this.#drag || this.host.hasAttribute('readonly')) {
      tools.hidden = true;
      return;
    }
    const { middle } = this.#drawn.get(key)!;
    tools.hidden = false;
    tools.dataset['edge'] = key;
    (tools.querySelector('[data-action="insert"]') as HTMLElement).hidden = this.host.hasAttribute('no-add');
    tools.style.left = `${this.#x + middle.x * this.#zoom}px`;
    tools.style.top = `${this.#y + middle.y * this.#zoom}px`;
  }

  #hover(key: string | undefined): void {
    if (this.#hoverEdge === key) return;
    this.#hoverEdge = key;
    this.#placeTools();
  }

  #pointerOver(event: PointerEvent): void {
    if (this.#drag) return;
    const target = event.target as Element;
    if (this.#tools.contains(target)) return;
    const group = target.closest('[kp-flow-edge]');
    this.#hover(group ? this.#groupKey(group) : undefined);
  }

  #groupKey(group: Element): string {
    const input = group.getAttribute('data-input');
    return edgeKey({
      from: { node: group.getAttribute('data-from') ?? '', port: group.getAttribute('data-port') ?? '' },
      to: { node: group.getAttribute('data-to') ?? '', ...(input === null ? {} : { input }) },
    });
  }

  #click(event: MouseEvent): void {
    const target = event.target as Element;
    const add = target.closest(`[${ADD}]`);
    if (add) {
      const port = add.closest<HTMLElement>(`[${PORT}]`);
      const node = port?.closest<HTMLElement>(`[${NODE}]`);
      if (port && node) this.requestAdd(nodeId(node), portName(port));
      return;
    }
    const action = target.closest<HTMLElement>('[kp-flow-edge-tools] button')?.dataset['action'];
    const drawn = action && this.#drawn.get(this.#tools.dataset['edge'] ?? '');
    if (!drawn) return;
    this.#hoverEdge = undefined;
    if (action === 'remove') this.disconnect([drawn.edge]);
    else this.requestInsert(drawn.edge);
    this.host.focus({ preventScroll: true });
  }

  // ---- minimap ------------------------------------------------------------------------------------------------

  #drawMinimap(): void {
    if (!this.host.hasAttribute('minimap')) {
      this.#minimap?.remove();
      this.#minimap = undefined;
      return;
    }
    let map = this.#minimap;
    if (!map) {
      map = document.createElementNS(SVG, 'svg');
      map.setAttribute('kp-flow-minimap', '');
      map.setAttribute('aria-hidden', 'true');
      map.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      map.addEventListener('pointerdown', event => this.#minimapDrag(event));
      this.host.append(map);
      this.#minimap = map;
    }
    const width = this.host.clientWidth / this.#zoom;
    const height = this.host.clientHeight / this.#zoom;
    const view = { x: -this.#x / this.#zoom, y: -this.#y / this.#zoom, width, height };
    let box = this.#miniBounds;
    if (!box) {
      const nodes = this.#bounds() ?? view;
      const x = Math.min(nodes.x, view.x);
      const y = Math.min(nodes.y, view.y);
      const pad = 24;
      box = {
        x: x - pad,
        y: y - pad,
        width: Math.max(nodes.x + nodes.width, view.x + view.width) - x + 2 * pad,
        height: Math.max(nodes.y + nodes.height, view.y + view.height) - y + 2 * pad,
      };
    }
    map.setAttribute('viewBox', `${box.x} ${box.y} ${box.width} ${box.height}`);
    map.replaceChildren();
    const rect = (x: number, y: number, w: number, h: number, part: string) => {
      const element = document.createElementNS(SVG, 'rect');
      element.setAttribute('x', String(x));
      element.setAttribute('y', String(y));
      element.setAttribute('width', String(Math.max(1, w)));
      element.setAttribute('height', String(Math.max(1, h)));
      element.setAttribute('data-part', part);
      return element;
    };
    for (const node of this.nodes) {
      const point = this.#position(node);
      const mark = rect(point.x, point.y, node.offsetWidth, node.offsetHeight, 'node');
      if (node.hasAttribute('data-selected')) mark.setAttribute('data-selected', '');
      if (node.hasAttribute('data-error')) mark.setAttribute('data-error', '');
      map.append(mark);
    }
    map.append(rect(view.x, view.y, view.width, view.height, 'view'));
  }

  /** Dragging on the minimap pans the view to the point under the pointer. */
  #minimapDrag(event: PointerEvent): void {
    const map = this.#minimap;
    if (!map || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    this.#miniBounds = (({ x, y, width, height }) => ({ x, y, width, height }))(map.viewBox.baseVal);
    const go = (clientX: number, clientY: number) => {
      const matrix = map.getScreenCTM?.();
      if (!matrix) return;
      const point = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
      this.centerOn({ x: point.x, y: point.y });
    };
    go(event.clientX, event.clientY);
    const controller = new AbortController();
    const options = { signal: controller.signal };
    try {
      map.setPointerCapture(event.pointerId);
    } catch {
      // The pointer may be gone already.
    }
    const end = () => {
      controller.abort();
      this.#miniBounds = undefined;
      this.#drawMinimap();
    };
    map.addEventListener('pointermove', move => go(move.clientX, move.clientY), options);
    map.addEventListener('pointerup', end, options);
    map.addEventListener('pointercancel', end, options);
  }

  // ---- names --------------------------------------------------------------------------------------------------

  #nodeName(node: HTMLElement): string {
    return node.getAttribute('aria-label') ?? node.getAttribute('data-name') ?? nodeId(node);
  }

  #portName(port: HTMLElement): string {
    const own = [...port.childNodes]
      .filter(child => !(child instanceof Element && (child.hasAttribute(HANDLE) || child.hasAttribute(ADD))))
      .map(child => child.textContent ?? '')
      .join('')
      .trim();
    return port.getAttribute('aria-label') ?? (own || portName(port));
  }

  #names(edge: KpFlowEdge): { from: string; to: string } {
    const node = this.node(edge.from.node);
    const port = this.#port(edge.from.node, edge.from.port);
    const target = this.node(edge.to.node);
    const from = node ? `${this.#nodeName(node)} (${port ? this.#portName(port) : edge.from.port})` : edge.from.node;
    return { from, to: target ? this.#nodeName(target) : edge.to.node };
  }

  /** The role description follows the locale, unless the page set its own. */
  #texts(): void {
    const own = this.host.getAttribute('aria-roledescription');
    if (own === null || own === this.#roleDescription) {
      this.#roleDescription = getLocale().text.flowDiagram;
      this.host.setAttribute('aria-roledescription', this.#roleDescription);
    }
  }

  #renderControls(): void {
    this.#controls?.remove();
    this.#controls = undefined;
    if (this.host.hasAttribute('no-controls')) return;
    const text = getLocale().text;
    const controls = document.createElement('div');
    controls.setAttribute('kp-flow-controls', '');
    controls.setAttribute('role', 'toolbar');
    const button = (label: string, symbol: string, action: () => void) => {
      const element = document.createElement('button');
      element.type = 'button';
      element.setAttribute('aria-label', label);
      element.title = label;
      element.textContent = symbol;
      element.addEventListener('click', action);
      return element;
    };
    controls.append(
      button(text.zoomIn, '+', () => this.zoomIn()),
      button(text.zoomOut, '−', () => this.zoomOut()),
      button(text.fitToView, '⤢', () => this.fit()),
    );
    this.host.append(controls);
    this.#controls = controls;
  }

  #announce(message: string): void {
    this.#live.textContent = '';
    queueMicrotask(() => (this.#live.textContent = message));
  }

  // ---- events -------------------------------------------------------------------------------------------------

  #selectionChanged(): void {
    this.#ensureHandles();
    this.#drawEdges();
    this.#drawMinimap();
    const detail = { nodes: this.selectedNodes, edges: this.selectedEdges };
    this.host.dispatchEvent(new CustomEvent('kp-flow-select', { bubbles: true, detail }));
  }

  #changed(removed: KpFlowEdge[], added: KpFlowEdge[]): void {
    this.host.dispatchEvent(new CustomEvent('kp-flow-change', { bubbles: true, detail: { added, removed } }));
  }

  #moved(moves: KpFlowMove[], reason: 'drag' | 'keyboard' | 'layout' | 'place'): void {
    this.host.dispatchEvent(new CustomEvent('kp-flow-move', { bubbles: true, detail: { moves, reason } }));
  }

  // ---- pointer --------------------------------------------------------------------------------------------------

  #pointerDown(event: PointerEvent): void {
    if (event.button !== 0 || this.#drag) return;
    const target = event.target as Element;
    if (this.#controls?.contains(target) || this.#tools.contains(target) || this.#minimap?.contains(target)) return;
    if (target.closest(`[${ADD}]`)) return;
    this.#pending = undefined;
    const readonly = this.host.hasAttribute('readonly');
    const handle = target.closest(`[${HANDLE}="output"]`);
    if (handle && !readonly) {
      event.preventDefault();
      this.#connectDrag(event, handle);
      return;
    }
    const node = target.closest<HTMLElement>(`[${NODE}]`);
    if (node && this.nodes.includes(node)) {
      const control = target.closest(INTERACTIVE);
      if (control && node.contains(control)) return;
      const id = nodeId(node);
      const toggle = event.ctrlKey || event.metaKey || event.shiftKey;
      if (toggle) {
        if (this.#selectedNodes.has(id)) this.#selectedNodes.delete(id);
        else this.#selectedNodes.add(id);
        this.#selectionChanged();
      } else if (!this.#selectedNodes.has(id)) {
        this.select([id]);
      }
      node.focus({ preventScroll: true });
      if (!readonly && this.#selectedNodes.has(id)) this.#moveDrag(event);
      return;
    }
    const group = target.closest('[kp-flow-edge]');
    if (group) {
      const key = this.#groupKey(group);
      if (event.ctrlKey || event.metaKey || event.shiftKey) {
        if (this.#selectedEdges.has(key)) this.#selectedEdges.delete(key);
        else this.#selectedEdges.add(key);
      } else {
        this.#selectedNodes.clear();
        this.#selectedEdges = new Set([key]);
      }
      this.#selectionChanged();
      this.host.focus({ preventScroll: true });
      const name = this.#drawn.get(key)?.name;
      if (name) this.#announce(name);
      return;
    }
    // The background: clear the selection and pan.
    const toggle = event.ctrlKey || event.metaKey || event.shiftKey;
    if (!toggle && (this.#selectedNodes.size || this.#selectedEdges.size)) this.select([], []);
    this.host.focus({ preventScroll: true });
    this.#panDrag(event);
  }

  /** Follows the pointer until it is released; Escape (or `cancel`) undoes the drag. */
  #track(
    event: PointerEvent,
    move: (event: PointerEvent) => void,
    end: (event: PointerEvent) => void,
    cancel: () => void,
  ): void {
    const host = this.host;
    const controller = new AbortController();
    const options = { signal: controller.signal };
    try {
      host.setPointerCapture(event.pointerId);
    } catch {
      // The pointer may be gone already.
    }
    const finish = () => {
      controller.abort();
      this.#drag = undefined;
      host.removeAttribute('data-dragging');
      try {
        host.releasePointerCapture(event.pointerId);
      } catch {
        // Already released.
      }
      this.#placeTools();
    };
    this.#drag = {
      cancel: () => {
        finish();
        cancel();
      },
    };
    this.#hoverEdge = undefined;
    this.#placeTools();
    host.addEventListener('pointermove', move, options);
    host.addEventListener(
      'pointerup',
      upEvent => {
        finish();
        end(upEvent);
      },
      options,
    );
    host.addEventListener('pointercancel', () => this.#drag?.cancel(), options);
    host.addEventListener('lostpointercapture', () => this.#drag?.cancel(), options);
  }

  #panDrag(event: PointerEvent): void {
    const start = { x: event.clientX, y: event.clientY, panX: this.#x, panY: this.#y };
    this.host.setAttribute('data-dragging', 'pan');
    this.#track(
      event,
      move => {
        this.#x = start.panX + move.clientX - start.x;
        this.#y = start.panY + move.clientY - start.y;
        this.#applyView();
      },
      () => {},
      () => {
        this.#x = start.panX;
        this.#y = start.panY;
        this.#applyView();
      },
    );
  }

  #moveDrag(event: PointerEvent): void {
    const grid = this.#grid;
    const nodes = this.nodes.filter(node => this.#selectedNodes.has(nodeId(node)));
    const starts = new Map(nodes.map(node => [node, this.#position(node)]));
    const origin = { x: event.clientX, y: event.clientY };
    let moving = false;
    const place = (dx: number, dy: number) => {
      for (const [node, point] of starts) {
        this.#write(node, { x: snap(point.x + dx / this.#zoom, grid), y: snap(point.y + dy / this.#zoom, grid) });
      }
      this.#applyView();
    };
    this.#track(
      event,
      move => {
        const dx = move.clientX - origin.x;
        const dy = move.clientY - origin.y;
        if (!moving && Math.hypot(dx, dy) < DRAG_START) return;
        moving = true;
        this.host.setAttribute('data-dragging', 'node');
        place(dx, dy);
      },
      () => {
        if (!moving) return;
        const moves = [...starts]
          .map(([node, from]) => ({ id: nodeId(node), from, to: this.#position(node) }))
          .filter(move => move.from.x !== move.to.x || move.from.y !== move.to.y);
        if (moves.length) this.#moved(moves, 'drag');
      },
      () => {
        for (const [node, point] of starts) this.#write(node, point);
        this.#applyView();
      },
    );
  }

  #connectDrag(event: PointerEvent, handle: Element): void {
    const port = handle.closest<HTMLElement>(`[${PORT}]`)!;
    const node = port.closest<HTMLElement>(`[${NODE}]`)!;
    const from = this.#anchor(handle);
    const preview = this.#preview;
    let over: Element | undefined;
    const mark = (target: Element | undefined) => {
      if (over === target) return;
      over?.removeAttribute('data-drop-target');
      over = target;
      over?.setAttribute('data-drop-target', '');
    };
    /** The node (and named input) under the pointer, if a connection may end there. */
    const targetAt = (clientX: number, clientY: number) => {
      const element = document.elementFromPoint(clientX, clientY);
      const target = element?.closest<HTMLElement>(`[${NODE}]`);
      if (!target || target === node || !this.nodes.includes(target) || target.hasAttribute('no-input')) return undefined;
      const inputs = this.inputs(target);
      const input = (inputs.find(item => item.contains(element!)) ?? inputs[0]) as HTMLElement | undefined;
      return { node: target, input };
    };
    this.host.setAttribute('data-dragging', 'connect');
    preview.removeAttribute('hidden');
    preview.setAttribute('d', this.#curve(from, from));
    this.#track(
      event,
      move => {
        const target = targetAt(move.clientX, move.clientY);
        mark(target?.input ?? target?.node);
        const end = target && this.#handleOf(target.input ?? target.node, 'input');
        const to = end ? this.#anchor(end) : this.#toCanvas(move.clientX, move.clientY);
        preview.setAttribute('d', this.#curve(from, to));
      },
      up => {
        preview.setAttribute('hidden', '');
        mark(undefined);
        const target = targetAt(up.clientX, up.clientY);
        if (!target) return;
        const input = target.input?.getAttribute(INPUT);
        this.connect({
          from: { node: nodeId(node), port: portName(port) },
          to: { node: nodeId(target.node), ...(input ? { input } : {}) },
        });
      },
      () => {
        preview.setAttribute('hidden', '');
        mark(undefined);
      },
    );
  }

  #wheel(event: WheelEvent): void {
    event.preventDefault();
    const box = this.host.getBoundingClientRect();
    const factor = Math.exp(-event.deltaY * (event.deltaMode === 1 ? 0.05 : 0.0015));
    const center = { x: event.clientX - box.left - this.host.clientLeft, y: event.clientY - box.top - this.host.clientTop };
    this.zoomTo(this.#zoom * factor, center);
  }

  // ---- keyboard -------------------------------------------------------------------------------------------------

  #focusIn(event: FocusEvent): void {
    const node = (event.target as Element).closest<HTMLElement>(`[${NODE}]`);
    if (!node || node !== event.target || !this.nodes.includes(node)) return;
    const id = nodeId(node);
    if (!this.#selectedNodes.has(id)) this.select([id]);
  }

  #keyDown(event: KeyboardEvent): void {
    const target = event.target as Element;
    const inControl = target !== this.host && !target.hasAttribute(NODE) && target.closest(INTERACTIVE);
    if (inControl) return;
    const readonly = this.host.hasAttribute('readonly');
    const key = event.key;
    const mod = event.ctrlKey || event.metaKey;
    if (key === 'Escape') {
      if (this.#drag) this.#drag.cancel();
      else if (this.#selectedNodes.size || this.#selectedEdges.size) this.select([], []);
      else return;
    } else if ((key === 'Delete' || key === 'Backspace') && !readonly) {
      this.deleteSelection();
    } else if (key === 'Insert' && this.#toolEdge && this.#canAdd) {
      this.requestInsert(this.#drawn.get(this.#toolEdge)!.edge);
    } else if (key.startsWith('Arrow') && this.#selectedNodes.size && !readonly) {
      const step = (this.#grid || 8) * (event.shiftKey ? 4 : 1);
      const dx = key === 'ArrowLeft' ? -step : key === 'ArrowRight' ? step : 0;
      const dy = key === 'ArrowUp' ? -step : key === 'ArrowDown' ? step : 0;
      const moves: KpFlowMove[] = [];
      for (const node of this.nodes.filter(item => this.#selectedNodes.has(nodeId(item)))) {
        const from = this.#position(node);
        const to = { x: from.x + dx, y: from.y + dy };
        this.#write(node, to);
        moves.push({ id: nodeId(node), from, to });
      }
      this.#applyView();
      this.#moved(moves, 'keyboard');
    } else if (mod && (key === 'z' || key === 'Z') && !readonly) {
      this.host.dispatchEvent(new CustomEvent(event.shiftKey ? 'kp-flow-redo' : 'kp-flow-undo', { bubbles: true }));
    } else if (mod && (key === 'y' || key === 'Y') && !readonly) {
      this.host.dispatchEvent(new CustomEvent('kp-flow-redo', { bubbles: true }));
    } else if (key === '+' || key === '=') {
      this.zoomIn();
    } else if (key === '-') {
      this.zoomOut();
    } else if (key === '0' && !mod) {
      this.fit();
    } else {
      return;
    }
    event.preventDefault();
  }
}

function snap(value: number, grid: number): number {
  return grid ? Math.round(value / grid) * grid : Math.round(value);
}
