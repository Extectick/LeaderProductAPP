import { getAnchoredOrdersBottomPadding, isNearOrdersPageEdge } from '../src/features/clientOrders/lib/orderListPagination';

test('starts both reads with two and a half viewports of orders remaining', () => {
  const viewport = 720;
  const content = 7200;

  expect(isNearOrdersPageEdge('newer', 1800, viewport, content)).toBe(true);
  expect(isNearOrdersPageEdge('newer', 1801, viewport, content)).toBe(false);
  expect(isNearOrdersPageEdge('older', 4680, viewport, content)).toBe(true);
  expect(isNearOrdersPageEdge('older', 4679, viewport, content)).toBe(false);
});

test('allows both reads for a short window and bounds the lookahead on large screens', () => {
  expect(isNearOrdersPageEdge('newer', 0, 720, 500)).toBe(true);
  expect(isNearOrdersPageEdge('older', 0, 720, 500)).toBe(true);
  expect(isNearOrdersPageEdge('newer', 2201, 1200, 6000)).toBe(false);
  expect(isNearOrdersPageEdge('older', 0, 0, 500)).toBe(false);
});

test('gives a final short shipment group room to reach the header', () => {
  expect(getAnchoredOrdersBottomPadding(720, 110, 120, 1, 52)).toBe(558);
  expect(getAnchoredOrdersBottomPadding(720, 110, 120, 12, 52)).toBe(120);
});
