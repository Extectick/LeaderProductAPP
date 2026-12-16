import { OrderPageIndex } from '../src/features/clientOrders/lib/orderPageIndex';

type Row = {
  guid: string;
  appGuid?: string;
  documentGuid?: string;
  clientOrderId?: string;
  revision: number;
};

function newest(current: Row, incoming: Row) {
  return incoming.revision > current.revision ? incoming : current;
}

test('preserves order and identity while prepending, appending and resolving a newly linked document', () => {
  const old: Row = { guid: 'app-42', revision: 3 };
  const untouched: Row = { guid: 'earlier', revision: 1 };
  const original = [old, untouched];
  const index = new OrderPageIndex(original);
  const firstNewer: Row = { guid: 'newer', appGuid: 'newer', revision: 1 };
  const newestRow: Row = { guid: 'newest', revision: 1 };
  const linked: Row = { guid: 'oneC-42', appGuid: 'APP-42', revision: 4 };
  expect(index.mergeShipmentPage([linked, firstNewer, newestRow], true, newest))
    .toEqual([newestRow, firstNewer, linked, untouched]);
  expect(original).toEqual([old, untouched]);

  const serverOnly: Row = { guid: ' onec-42 ', revision: 5 };
  const oldest: Row = { guid: 'oldest', revision: 1 };
  const after = index.mergeShipmentPage([serverOnly, oldest], false, newest);
  expect(after).toEqual([newestRow, firstNewer, serverOnly, untouched, oldest]);
  expect(after[3]).toBe(untouched);
  expect(index.mergeShipmentPage([linked], false, newest)).toBe(after);
  expect(index.findLast({ guid: 'app-42' })).toBeUndefined();
});

test('keeps alias namespaces and processes aliases of skipped candidates within one shipment page', () => {
  const server: Row = { guid: 'server-id', clientOrderId: 'client-value', revision: 1 };
  const index = new OrderPageIndex([server]);
  const sameClient: Row = { guid: 'alternate-guid', clientOrderId: 'CLIENT-VALUE', revision: 1 };
  const aliasOfSkippedCandidate: Row = { guid: 'another-guid', appGuid: 'alternate-guid', revision: 1 };
  const differentNamespace: Row = { guid: 'client-value', revision: 1 };
  expect(index.mergeShipmentPage([sameClient, aliasOfSkippedCandidate, differentNamespace], false, newest))
    .toEqual([server, differentNamespace]);
});

test('keeps head endpoint rows within a page and resolves shared aliases after row replacement', () => {
  const first: Row = { guid: 'first', appGuid: 'shared', revision: 1 };
  const second: Row = { guid: 'second', appGuid: 'shared', revision: 2 };
  const index = new OrderPageIndex<Row>([]);
  expect(index.appendHeadPage([first, second])).toEqual([first, second]);
  expect(index.findLast({ guid: 'SHARED' })).toBe(second);
  const next: Row = { guid: 'second', documentGuid: 'published', revision: 3 };
  expect(index.appendHeadPage([next])).toEqual([first, next]);
  expect(index.findLast({ guid: 'shared' })).toBe(first);
  expect(index.findLast({ guid: 'published' })).toBe(next);
});

test('does not revisit unrelated old aliases after building the index', () => {
  const readAlias = jest.fn(() => 'untouched');
  const untouched = { get guid() { return readAlias(); }, revision: 1 };
  const index = new OrderPageIndex([untouched, { guid: 'active', revision: 1 }]);
  readAlias.mockClear();
  const recent = { guid: 'recent', revision: 1 };
  const active = { guid: 'active', revision: 3 };
  expect(index.mergeShipmentPage([recent], true, newest)[1]).toBe(untouched);
  expect(index.mergeShipmentPage([active], false, newest)[2]).toBe(active);
  expect(readAlias).not.toHaveBeenCalled();
});

test('a saved row retains the scroll position and resolves all aliases after a prepend', () => {
  const row = { guid: 'temporary', clientOrderId: 'client1', revision: 2 };
  const index = new OrderPageIndex<Row>([row, { guid: 'old', revision: 1 }]);
  const before = index.mergeShipmentPage([{ guid: 'newer', revision: 3 }], true, newest);
  const linked = { guid: 'server', clientOrderId: 'CLIENT1', revision: 2 };
  const byRevision = (a: Row, b: Row) => b.revision - a.revision;
  const after = index.replaceMatching(linked, true, byRevision);
  expect(before[1]).toBe(row);
  expect(after[1]).toBe(linked);
  expect(after[0]).toBe(before[0]);
  expect(index.findLast({ guid: 'temporary' })).toBeUndefined();
  expect(index.findLast(row)).toBe(linked);
  expect(index.replaceMatching(linked, true, byRevision)).toBe(after);
  const moved = { ...linked, revision: 4 };
  expect(index.replaceMatching(moved, true, byRevision)[0]).toBe(moved);
  expect(index.replaceMatching(moved, false, byRevision)).toEqual([before[0], before[2]]);
  expect(index.findLast(linked)).toBeUndefined();
});

test('saving resolves separate app and 1C rows to a single identity', () => {
  const index = new OrderPageIndex<Row>([{guid: 'app', revision: 1}, {guid: 'doc', revision: 1}]);
  const saved = {guid: 'doc', appGuid: 'app', revision: 2};
  expect(index.replaceMatching(saved, true, () => 0)).toEqual([saved]);
  expect(index.findLast({guid: 'app'})).toBe(saved);
});
