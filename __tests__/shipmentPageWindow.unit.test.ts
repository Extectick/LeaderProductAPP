import { OrderPageIndex } from '../src/features/clientOrders/lib/orderPageIndex';
import { rollShipmentWindow, type ShipmentWindow } from '../src/features/clientOrders/lib/shipmentPageWindow';
import type { ClientOrder } from '../utils/clientOrdersService';

test('retains at most eight full pages of 9,984 orders and releases evicted aliases while scrolling both ways', () => {
  const start = { offset: 0, frontier: '', buffered: [], hasMore: true };
  let window: ShipmentWindow = { scope: 'test', day: '', older: start, newer: { ...start, hasMore: false } };
  const index = new OrderPageIndex<ClientOrder>([]);
  const count = 9984;
  const size = 32;
  let maxRows = 0;
  const page = (offset: number) => Array.from({ length: size }, (_, i) => ({
    guid: String(i + offset), appGuid: 'app-' + (i + offset),
  } as ClientOrder));
  for (let offset = 0; offset < count; offset += size) {
    const request = { side: 'older' as const, limit: size, start: window.older };
    const next = { ...start, offset: offset + size, hasMore: offset + size < count };
    const result = rollShipmentWindow({ ...window, older: next }, index.appendHeadPage(page(offset)), 'older', request, size);
    window = result.window;
    maxRows = Math.max(maxRows, result.rows.length);
    expect(index.retainRange(result.rows, true)).toBe(true);
    if (offset >= 256) expect(index.findLast({ guid: 'app-' + (offset - 256) })).toBeUndefined();
  }
  expect(index.rows.at(-1)?.guid).toBe('9983');
  let reads = 0;
  while (window.newer.replay && reads++ < count / size) {
    const { request, resume } = window.newer.replay;
    expect(Number(index.rows[0].guid)).toBe(request.start.offset + size);
    const restored = index.mergeShipmentPage(page(request.start.offset).reverse(), true, order => order);
    const result = rollShipmentWindow({ ...window, newer: resume }, restored, 'newer', request, size);
    window = result.window;
    maxRows = Math.max(maxRows, result.rows.length);
    expect(index.retainRange(result.rows, false)).toBe(true);
    expect(index.findLast({ guid: 'app-' + (request.start.offset + 256) })).toBeUndefined();
  }
  expect(maxRows).toBe(256);
  expect(index.rows[0].guid).toBe('0');
  expect(window.newer.hasMore).toBe(false);
  expect(window.older.hasMore).toBe(true);
});
