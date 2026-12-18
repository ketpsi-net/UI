import { defineBehavior, flushBehaviors, getBehavior } from '@ketpsi-net/ui-core';
import { KpFlow, type KpFlowEdge } from './flow';

beforeAll(() => defineBehavior(KpFlow));
afterEach(() => {
  document.body.replaceChildren();
  flushBehaviors();
});

const FLOW = `
  <div kp-flow aria-label="Leave">
    <article kp-flow-node="start" data-kind="start" no-input data-x="0" data-y="0">Start <span kp-flow-port="next" data-to="review">Next</span></article>
    <article kp-flow-node="review" aria-label="Review" data-x="240" data-y="0">
      <span kp-flow-port="approved" data-to="done" data-edge-label="yes">Approved</span>
      <span kp-flow-port="rejected">Rejected</span>
    </article>
    <article kp-flow-node="done" data-kind="end" data-x="480" data-y="0">Done</article>
  </div>`;

function render(html = FLOW) {
  document.body.innerHTML = html;
  flushBehaviors();
  const host = document.querySelector<HTMLElement>('[kp-flow]')!;
  return { host, flow: getBehavior(host, KpFlow)! };
}

const events = (host: HTMLElement, type: string) => {
  const seen: CustomEvent[] = [];
  host.addEventListener(type, event => seen.push(event as CustomEvent));
  return seen;
};

describe('kp-flow', () => {
  it('reads the graph from the markup and draws a connection per port', () => {
    const { host, flow } = render();
    expect(flow.graph).toEqual({
      nodes: [
        { id: 'start', kind: 'start', x: 0, y: 0, ports: ['next'] },
        { id: 'review', x: 240, y: 0, ports: ['approved', 'rejected'] },
        { id: 'done', kind: 'end', x: 480, y: 0, ports: [] },
      ],
      edges: [
        { from: { node: 'start', port: 'next' }, to: { node: 'review' } },
        { from: { node: 'review', port: 'approved' }, to: { node: 'done' }, label: 'yes' },
      ],
    });
    expect(host.querySelectorAll('[kp-flow-edge]')).toHaveLength(2);
    expect(host.querySelector('[kp-flow-edge] text')!.textContent).toBe('yes');
    // Handles: an output per port, an input on every node but the start.
    expect(host.querySelectorAll('[kp-flow-handle="output"]')).toHaveLength(3);
    expect(host.querySelectorAll('[kp-flow-handle="input"]')).toHaveLength(2);
    expect(host.querySelector('[kp-flow-node="review"] > [kp-flow-handle="input"]')!.getAttribute('aria-label')).toBe('Input of Review');
    expect(host.getAttribute('role')).toBe('application');
    expect(host.querySelectorAll('[kp-flow-controls] button')).toHaveLength(3);
  });

  it('connects a port, replacing its connection, and reports the change', () => {
    const { host, flow } = render();
    const connects = events(host, 'kp-flow-connect');
    const changes = events(host, 'kp-flow-change');
    expect(flow.connect({ from: { node: 'start', port: 'next' }, to: { node: 'done' } })).toBe(true);
    expect(host.querySelector('[kp-flow-port="next"]')!.getAttribute('data-to')).toBe('done');
    expect(connects[0]!.detail.replaces).toEqual({ from: { node: 'start', port: 'next' }, to: { node: 'review' } });
    expect(changes[0]!.detail).toEqual({
      added: [{ from: { node: 'start', port: 'next' }, to: { node: 'done' } }],
      removed: [{ from: { node: 'start', port: 'next' }, to: { node: 'review' } }],
    });
  });

  it('refuses connections to itself, to a node without input, and the ones the app refuses', () => {
    const { host, flow } = render();
    expect(flow.connect({ from: { node: 'review', port: 'rejected' }, to: { node: 'review' } })).toBe(false);
    expect(flow.connect({ from: { node: 'review', port: 'rejected' }, to: { node: 'start' } })).toBe(false);
    flow.canConnect = (edge: KpFlowEdge) => edge.to.node !== 'done' || 'Only one way to the end';
    expect(flow.connect({ from: { node: 'review', port: 'rejected' }, to: { node: 'done' } })).toBe(false);
    flow.canConnect = undefined;
    host.addEventListener('kp-flow-connect', event => event.preventDefault(), { once: true });
    expect(flow.connect({ from: { node: 'review', port: 'rejected' }, to: { node: 'done' } })).toBe(false);
    expect(host.querySelector('[kp-flow-port="rejected"]')!.hasAttribute('data-to')).toBe(false);
    host.setAttribute('readonly', '');
    expect(flow.connect({ from: { node: 'review', port: 'rejected' }, to: { node: 'done' } })).toBe(false);
  });

  it('deletes the selection: connections itself, nodes through the app', () => {
    const { host, flow } = render();
    const deletes = events(host, 'kp-flow-delete');
    flow.select(['review']);
    host.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
    expect(deletes[0]!.detail.nodes).toEqual(['review']);
    expect(deletes[0]!.detail.edges).toHaveLength(2); // into review and out of it
    expect(flow.edges).toEqual([]);
    expect(flow.selectedNodes).toEqual([]);
  });

  it('moves the selected nodes with the arrow keys, on the grid', () => {
    const { host, flow } = render();
    const moves = events(host, 'kp-flow-move');
    flow.select(['done']);
    host.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(host.querySelector('[kp-flow-node="done"]')!.getAttribute('data-y')).toBe('16');
    expect(moves[0]!.detail).toEqual({ moves: [{ id: 'done', from: { x: 480, y: 0 }, to: { x: 480, y: 16 } }], reason: 'keyboard' });
    host.setAttribute('readonly', '');
    host.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(host.querySelector('[kp-flow-node="done"]')!.getAttribute('data-y')).toBe('16');
  });

  it('asks the app to undo and redo', () => {
    const { host } = render();
    const undo = events(host, 'kp-flow-undo');
    const redo = events(host, 'kp-flow-redo');
    host.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
    host.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, shiftKey: true, bubbles: true }));
    host.dispatchEvent(new KeyboardEvent('keydown', { key: 'y', ctrlKey: true, bubbles: true }));
    expect(undo).toHaveLength(1);
    expect(redo).toHaveLength(2);
  });

  it('marks issues on nodes, ports and connections', () => {
    const { host, flow } = render();
    flow.setIssues([
      { node: 'review', message: 'No assignee' },
      { node: 'review', port: 'rejected', message: 'Not connected' },
      { node: 'start', port: 'next', edge: true, message: 'Loops back' },
    ]);
    const review = host.querySelector('[kp-flow-node="review"]')!;
    expect(review.getAttribute('data-error')).toBe('No assignee');
    expect(review.getAttribute('aria-description')).toBe('No assignee');
    expect(host.querySelector('[kp-flow-port="rejected"]')!.getAttribute('data-error')).toBe('Not connected');
    expect(host.querySelector('[kp-flow-edge][data-port="next"]')!.getAttribute('data-error')).toBe('Loops back');
    flow.setIssues([]);
    expect(host.querySelectorAll('[data-error]')).toHaveLength(0);
  });

  it('lays out nodes that have no positions, along the reading direction', () => {
    const { host } = render(`
      <div kp-flow dir="rtl" grid="0">
        <div kp-flow-node="b"><span kp-flow-port="out" data-to="c"></span></div>
        <div kp-flow-node="a" data-kind="start" no-input><span kp-flow-port="out" data-to="b"></span></div>
        <div kp-flow-node="c"></div>
      </div>`);
    const x = (id: string) => Number(host.querySelector(`[kp-flow-node="${id}"]`)!.getAttribute('data-x'));
    expect(x('a')).toBeGreaterThan(x('b'));
    expect(x('b')).toBeGreaterThan(x('c'));
  });

  it('sets the connections from data and leaves the app’s own elements alone on removal', () => {
    const { host, flow } = render();
    flow.edges = [{ from: { node: 'review', port: 'rejected' }, to: { node: 'start' }, label: 'back' }];
    expect(flow.edges).toEqual([{ from: { node: 'review', port: 'rejected' }, to: { node: 'start' }, label: 'back' }]);
    host.removeAttribute('kp-flow');
    flushBehaviors();
    expect(host.querySelector('[kp-flow-edges], [kp-flow-handle], [kp-flow-controls], [kp-flow-add], [kp-flow-edge-tools], [kp-flow-minimap]')).toBeNull();
    expect(host.querySelectorAll('[kp-flow-node]')).toHaveLength(3);
  });

  it('lets a multiple port connect to several nodes, and to named inputs', () => {
    const { host, flow } = render(`
      <div kp-flow>
        <div kp-flow-node="a" data-x="0" data-y="0"><span kp-flow-port="out" multiple data-to="b c:second"></span></div>
        <div kp-flow-node="b" data-x="200" data-y="0"></div>
        <div kp-flow-node="c" data-x="200" data-y="100"><span kp-flow-input="first"></span><span kp-flow-input="second"></span></div>
      </div>`);
    expect(flow.edges.map(edge => edge.to)).toEqual([{ node: 'b' }, { node: 'c', input: 'second' }]);
    expect(flow.graph.nodes[2]!.inputs).toEqual(['first', 'second']);
    // Named inputs get the handles, the node doesn't.
    expect(host.querySelectorAll('[kp-flow-node="c"] [kp-flow-handle="input"]')).toHaveLength(2);
    expect(host.querySelector('[kp-flow-node="c"] > [kp-flow-handle]')).toBeNull();
    const port = host.querySelector('[kp-flow-port="out"]')!;
    expect(flow.connect({ from: { node: 'a', port: 'out' }, to: { node: 'c', input: 'first' } })).toBe(true);
    expect(port.getAttribute('data-to')).toBe('b c:second c:first');
    expect(flow.connect({ from: { node: 'a', port: 'out' }, to: { node: 'c', input: 'missing' } })).toBe(false);
    expect(flow.connect({ from: { node: 'a', port: 'out' }, to: { node: 'b' } })).toBe(false); // already there
    flow.disconnect([{ from: { node: 'a', port: 'out' }, to: { node: 'c', input: 'second' } }]);
    expect(port.getAttribute('data-to')).toBe('b c:first');
    // A connection to a node with named inputs that names none goes to the first.
    port.setAttribute('data-to', 'c');
    expect(flow.edges[0]!.to).toEqual({ node: 'c', input: 'first' });
  });

  it('puts a "+" on open ports and places the step the app adds', async () => {
    const { host, flow } = render();
    const adds = events(host, 'kp-flow-add');
    const moves = events(host, 'kp-flow-move');
    // Only the open port gets one.
    expect([...host.querySelectorAll('[kp-flow-add]')].map(add => add.closest('[kp-flow-port]')!.getAttribute('kp-flow-port'))).toEqual(['rejected']);
    expect(host.querySelector('[kp-flow-add]')!.getAttribute('aria-label')).toBe('Add a step after Rejected');
    host.addEventListener('kp-flow-add', () => {
      host.insertAdjacentHTML('beforeend', '<article kp-flow-node="appeal"></article>');
      host.querySelector('[kp-flow-port="rejected"]')!.setAttribute('data-to', 'appeal');
    });
    host.querySelector<HTMLButtonElement>('[kp-flow-add]')!.click();
    expect(adds[0]!.detail.from).toEqual({ node: 'review', port: 'rejected' });
    flow.refresh();
    await Promise.resolve();
    expect(host.querySelector('[kp-flow-node="appeal"]')!.hasAttribute('data-x')).toBe(true);
    expect(moves.at(-1)!.detail.reason).toBe('place');
    expect(host.querySelector('[kp-flow-port="rejected"] [kp-flow-add]')).toBeNull();
    host.setAttribute('no-add', '');
    flow.refresh();
    expect(host.querySelector('[kp-flow-add]')).toBeNull();
  });

  it('offers to remove or insert into the selected connection', () => {
    const { host, flow } = render();
    const tools = host.querySelector<HTMLElement>('[kp-flow-edge-tools]')!;
    const inserts = events(host, 'kp-flow-insert');
    expect(tools.hidden).toBe(true);
    const edge = { from: { node: 'start', port: 'next' }, to: { node: 'review' } };
    flow.select([], [edge]);
    expect(tools.hidden).toBe(false);
    tools.querySelector<HTMLButtonElement>('[data-action="insert"]')!.click();
    expect(inserts[0]!.detail.edge).toEqual(edge);
    flow.select([], [edge]);
    tools.querySelector<HTMLButtonElement>('[data-action="remove"]')!.click();
    expect(host.querySelector('[kp-flow-port="next"]')!.hasAttribute('data-to')).toBe(false);
    expect(tools.hidden).toBe(true);
  });

  it('draws a minimap of the nodes and the view', () => {
    const { host, flow } = render();
    expect(host.querySelector('[kp-flow-minimap]')).toBeNull();
    host.setAttribute('minimap', '');
    flow.refresh();
    const map = host.querySelector('[kp-flow-minimap]')!;
    expect(map.getAttribute('aria-hidden')).toBe('true');
    expect(map.querySelectorAll('[data-part="node"]')).toHaveLength(3);
    expect(map.querySelectorAll('[data-part="view"]')).toHaveLength(1);
  });
});
