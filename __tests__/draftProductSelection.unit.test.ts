import { DraftProductSelection, draftSelectionKey, remainingSelection } from '../src/features/clientOrders/lib/draftProductSelection';
import { resolveProductPickerPressAction } from '../src/features/clientOrders/lib/clientOrdersUi';

const draft = { clientOrderId: 'draft-1', organizationGuid: 'org-1', counterpartyGuid: 'client-1' };
const scope = draftSelectionKey('dev', '42', draft)!;
const products = Array.from({length: 19}, (_, i) => ({guid: 'id-' + i, name: 'Product ' + i, basePrice: 123}));
function storage() {
  const rows = new Map<string, string>();
  return {
    rows,
    getItem: jest.fn(async (key: string) => rows.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => { rows.set(key, value); }),
    removeItem: jest.fn(async (key: string) => { rows.delete(key); }),
  };
}

it('keeps 19 selected products across search, editor navigation and restart, and recovers a transfer interrupted before autosave', async () => {
  const db = storage();
  const initialRows = [{productGuid: 'already-in-order'}];
  const picker = new DraftProductSelection(scope, db, jest.fn());
  await picker.restore();
  products.forEach(product => picker.toggle(product));
  picker.hydratePage([products[8]]);
  picker.hydratePage([]);
  expect(resolveProductPickerPressAction({product: products[8], orderItems: initialRows, selectedCount: 19})).toBe('toggleSelection');
  expect(picker.snapshot().size).toBe(19);
  expect(await picker.checkpoint()).toBe(true);
  expect(db.rows.get(scope)).toBe(JSON.stringify(products.map(p => p.guid)));
  expect(db.setItem.mock.calls.length).toBeLessThan(5);
  const afterRestart = new DraftProductSelection(scope, db, jest.fn());
  await afterRestart.restore();
  expect([...afterRestart.snapshot().values()]).toEqual(products.map(() => null));
  afterRestart.hydratePage(products);
  expect([...remainingSelection(afterRestart.snapshot(), initialRows).keys()]).toEqual(products.map(p => p.guid));

  const pendingRows = [...initialRows, ...products.map(product => ({productGuid: product.guid}))];
  expect(remainingSelection(afterRestart.snapshot(), pendingRows).size).toBe(0);
  // The app exits after the UI updates and before SQLite saves the 19 new rows.
  const crashed = new DraftProductSelection(scope, db, jest.fn());
  await crashed.restore();
  expect(remainingSelection(crashed.snapshot(), initialRows).size).toBe(19);
  expect(remainingSelection(crashed.snapshot(), pendingRows).size).toBe(0);
  crashed.remove(pendingRows.map(row => row.productGuid));
  const confirmed = new DraftProductSelection(scope, db, jest.fn());
  await confirmed.restore();
  expect(confirmed.snapshot().size).toBe(0);
});

it('never restores a selection across document, customer, API or employee changes', async () => {
  const db = storage();
  const first = new DraftProductSelection(scope, db, jest.fn());
  await first.restore(); first.toggle(products[0]);
  for (const key of [
    draftSelectionKey('dev','42',{...draft,clientOrderId:'other'}),
    draftSelectionKey('dev','42',{...draft,counterpartyGuid:'other'}),
    draftSelectionKey('prod','42',draft), draftSelectionKey('dev','43',draft),
    draftSelectionKey('dev','anonymous',draft),
  ]) {
    const other = new DraftProductSelection(key, db, jest.fn());
    await other.restore(); expect(other.snapshot().size).toBe(0);
  }
});

it('serializes restoration, rapid taps, a remount and clearing before restore completes', async () => {
  const db = storage();
  db.rows.set(scope, JSON.stringify(['old']));
  let finish!: (value: string) => void;
  db.getItem.mockImplementationOnce(() => new Promise<string>(resolve => { finish = resolve; }));
  const first = new DraftProductSelection(scope, db, jest.fn());
  const load = first.restore();
  first.toggle(products[0]); first.toggle(products[1]); first.toggle(products[0]);
  const next = new DraftProductSelection(scope, db, jest.fn());
  const reload = next.restore();
  await Promise.resolve(); finish(JSON.stringify(['old']));
  await Promise.all([load, reload]);
  expect([...next.snapshot().keys()]).toEqual(['old',products[1].guid]);
  const denied = new DraftProductSelection(scope, db, jest.fn());
  const read = denied.restore(); denied.clear(); await read;
  expect(denied.snapshot().size).toBe(0);
  expect(db.rows.has(scope)).toBe(false);
});

it('retains edits on a storage error and requires a successful checkpoint before transfer', async () => {
  const db = storage(), error = jest.fn();
  db.getItem.mockRejectedValueOnce(new Error('read'));
  const picker = new DraftProductSelection(scope, db, error);
  await picker.restore();
  picker.toggle(products[0]);
  expect(error).toHaveBeenCalledTimes(1);
  await picker.restore();
  db.setItem.mockRejectedValueOnce(new Error('write'));
  expect(await picker.checkpoint()).toBe(false);
  expect(picker.snapshot().has(products[0].guid)).toBe(true);
  expect(await picker.checkpoint()).toBe(true);
});

it('preserves identifiers when the warehouse/pricing context changes and drops commercial data from the previous context', async () => {
  const db = storage();
  const source = {...draft, warehouseGuid: 'warehouse-A', priceTypeGuid: 'retail'};
  const target = {...draft, warehouseGuid: 'warehouse-B', priceTypeGuid: 'wholesale'};
  const old = new DraftProductSelection(draftSelectionKey('dev', '42', source), db, jest.fn());
  await old.restore(); old.toggle(products[0]);
  const changed = new DraftProductSelection(draftSelectionKey('dev', '42', target), db, jest.fn());
  await changed.restore();
  expect(changed.snapshot().get(products[0].guid)).toBeNull();
  changed.hydratePage([{...products[0], basePrice: 42}]);
  expect(changed.snapshot().get(products[0].guid)?.basePrice).toBe(42);
  changed.hydratePage([], new Set([products[0].guid]));
  expect(changed.snapshot().get(products[0].guid)).toBeNull();
});
