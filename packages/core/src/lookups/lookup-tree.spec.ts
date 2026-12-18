import {
  buildLookupTree,
  isHierarchical,
  lookupCheckState,
  lookupDescendants,
  lookupPath,
  lookupSetChecked,
  lookupTopmost,
  lookupTreeRows,
} from './lookup-tree';

interface Account {
  id: number;
  parent: number | null;
  name: string;
}

const flat: Account[] = [
  { id: 11, parent: 1, name: 'Cash' },
  { id: 1, parent: null, name: 'Assets' },
  { id: 2, parent: null, name: 'Liabilities' },
  { id: 12, parent: 1, name: 'Banks' },
  { id: 121, parent: 12, name: 'Checking' },
  { id: 21, parent: 2, name: 'Loans' },
];
const source = { value: (item: Account) => item.id, parent: (item: Account) => item.parent };

describe('buildLookupTree', () => {
  it('builds the tree from parent keys, in tree order, whatever the order of the items', () => {
    const tree = buildLookupTree(flat, source);
    expect([...tree.nodes.keys()]).toEqual(['1', '11', '12', '121', '2', '21']);
    expect(tree.items.map(item => item.name)).toEqual(['Assets', 'Cash', 'Banks', 'Checking', 'Liabilities', 'Loans']);
    expect(tree.roots.map(node => node.key)).toEqual(['1', '2']);
    expect(tree.nodes.get('121')!.level).toBe(3);
    expect(tree.nodes.get('121')!.parent!.key).toBe('12');
    expect(lookupPath(tree.nodes.get('121')!).map(node => node.key)).toEqual(['1', '12', '121']);
  });

  it('builds the tree from nested children', () => {
    interface Nested {
      id: number;
      kids?: Nested[];
    }
    const data: Nested[] = [{ id: 1, kids: [{ id: 2, kids: [{ id: 3 }] }, { id: 4 }] }, { id: 5 }];
    const tree = buildLookupTree(data, { value: (item: Nested) => item.id, children: (item: Nested) => item.kids });
    expect([...tree.nodes.keys()]).toEqual(['1', '2', '3', '4', '5']);
    expect(tree.nodes.get('3')!.level).toBe(3);
    expect(tree.nodes.get('4')!.parent!.key).toBe('1');
  });

  it('makes an item with a missing parent a root, and cuts a cycle', () => {
    const tree = buildLookupTree(
      [
        { id: 1, parent: 99, name: 'Orphan' },
        { id: 2, parent: 3, name: 'A' },
        { id: 3, parent: 2, name: 'B' },
        { id: 4, parent: 4, name: 'Self' },
      ],
      source,
    );
    expect(tree.nodes.size).toBe(4);
    expect(tree.roots.map(node => node.key).sort()).toEqual(['1', '2', '4']);
    expect(tree.nodes.get('3')!.parent!.key).toBe('2');
  });

  it('keeps the first of two items with one key, and a parent of 0', () => {
    const tree = buildLookupTree(
      [
        { id: 0, parent: null, name: 'Zero' },
        { id: 1, parent: 0, name: 'One' },
        { id: 1, parent: null, name: 'Again' },
      ],
      source,
    );
    expect(tree.nodes.size).toBe(2);
    expect(tree.nodes.get('1')!.item.name).toBe('One');
    expect(tree.nodes.get('1')!.parent!.key).toBe('0');
  });

  it('does not overflow the stack on a very deep chain', () => {
    const chain = Array.from({ length: 20_000 }, (_, index) => ({ id: index, parent: index === 0 ? null : index - 1, name: '' }));
    const tree = buildLookupTree(chain, source);
    expect(tree.nodes.get('19999')!.level).toBe(20_000);
  });

  it('knows whether a definition is hierarchical', () => {
    expect(isHierarchical({})).toBe(false);
    expect(isHierarchical(source)).toBe(true);
    expect(isHierarchical({ children: () => [] })).toBe(true);
  });
});

describe('lookupTreeRows', () => {
  const tree = buildLookupTree(flat, source);

  it('shows only the roots until a parent is opened', () => {
    const rows = lookupTreeRows(tree, { expanded: new Set() });
    expect(rows.map(row => row.node.key)).toEqual(['1', '2']);
    expect(rows[0]).toMatchObject({ level: 1, setSize: 2, posInSet: 1, expandable: true, expanded: false });
  });

  it('shows the children of opened parents with their level and place among siblings', () => {
    const rows = lookupTreeRows(tree, { expanded: new Set(['1', '12']) });
    expect(rows.map(row => row.node.key)).toEqual(['1', '11', '12', '121', '2']);
    expect(rows[2]).toMatchObject({ level: 2, setSize: 2, posInSet: 2, expanded: true });
    expect(rows[3]).toMatchObject({ level: 3, setSize: 1, posInSet: 1, expandable: false });
  });

  it('shows matches with their ancestors, open, and nothing else', () => {
    const rows = lookupTreeRows(tree, { expanded: new Set(), matches: new Set(['121', '21']) });
    expect(rows.map(row => row.node.key)).toEqual(['1', '12', '121', '2', '21']);
    expect(rows[0]).toMatchObject({ expanded: true, setSize: 2 });
    expect(rows[1]).toMatchObject({ setSize: 1 });
    expect(rows[2]).toMatchObject({ expandable: false });
  });

  it('lets the user close an opened ancestor while searching', () => {
    const rows = lookupTreeRows(tree, { expanded: new Set(), matches: new Set(['121']), collapsed: new Set(['1']) });
    expect(rows.map(row => row.node.key)).toEqual(['1']);
    expect(rows[0]).toMatchObject({ expandable: true, expanded: false });
  });

  it('shows no rows when nothing matches', () => {
    expect(lookupTreeRows(tree, { expanded: new Set(), matches: new Set() })).toEqual([]);
  });
});

describe('check states', () => {
  const tree = buildLookupTree(flat, source);
  const node = (key: string) => tree.nodes.get(key)!;

  it('with any: a chosen parent is checked, one with only some chosen below it is mixed', () => {
    expect(lookupCheckState(node('1'), new Set(['1', '11', '12', '121']), 'any')).toBe('true');
    expect(lookupCheckState(node('1'), new Set(['11']), 'any')).toBe('mixed');
    expect(lookupCheckState(node('1'), new Set(), 'any')).toBe('false');
    expect(lookupCheckState(node('1'), new Set(['11', '121']), 'any')).toBe('mixed'); // Banks itself is not chosen
    expect(lookupCheckState(node('11'), new Set(['11']), 'any')).toBe('true');
  });

  it('with leaf: a parent follows its leaves', () => {
    expect(lookupCheckState(node('1'), new Set(['11', '121']), 'leaf')).toBe('true');
    expect(lookupCheckState(node('1'), new Set(['11']), 'leaf')).toBe('mixed');
    expect(lookupCheckState(node('1'), new Set(['1']), 'leaf')).toBe('false');
  });

  it('with any: checking a parent chooses it and everything below it', () => {
    const next = lookupSetChecked(node('1'), true, new Set(), 'any');
    expect([...next].sort()).toEqual(['1', '11', '12', '121']);
  });

  it('with any: unchecking a child takes its ancestors out, and checking the last one puts them back', () => {
    const all = new Set(['1', '11', '12', '121']);
    const some = lookupSetChecked(node('121'), false, all, 'any');
    expect([...some].sort()).toEqual(['11']);
    const again = lookupSetChecked(node('121'), true, some, 'any');
    expect([...again].sort()).toEqual(['1', '11', '12', '121']); // Banks has only Checking, so it is all of it again
    expect([...lookupSetChecked(node('12'), true, new Set(['11']), 'any')].sort()).toEqual(['1', '11', '12', '121']);
  });

  it('with leaf: only the leaves under the parent are set', () => {
    const next = lookupSetChecked(node('1'), true, new Set(['21']), 'leaf');
    expect([...next].sort()).toEqual(['11', '121', '21']);
    expect([...lookupSetChecked(node('1'), false, next, 'leaf')]).toEqual(['21']);
  });

  it('lists the chosen nodes that have no chosen ancestor, in tree order, and the descendants of a node', () => {
    expect(lookupTopmost(tree, new Set(['121', '1', '12', '21'])).map(n => n.key)).toEqual(['1', '21']);
    expect(lookupDescendants(node('1')).map(n => n.key)).toEqual(['11', '12', '121']);
  });
});
