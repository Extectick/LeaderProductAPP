import { draftReviewItemMessages, reviewFromError } from '../src/features/clientOrders/lib/draftReview';
import { emptyDraft } from '../src/features/clientOrders/clientOrdersShared';

const review: any = { code: 'STOCK_SHORTAGE', warehouseGuid: 'warehouse', details: { items: [{ productGuid: 'p', available: 9 }] } };
const line = (key: string, quantity: string, multiplier = 1): any => ({ key, productGuid: 'p', quantity,
  packageGuid: 'pack', packages: [{ guid: 'pack', multiplier }], isCancelled: false });
test('aggregates the same product across packages and highlights every affected line', () => {
  const draft = { ...emptyDraft(), warehouseGuid: 'warehouse', items: [line('a', '2', 3), line('b', '4')] };
  expect(draftReviewItemMessages(draft, review)).toEqual({ a: [expect.stringContaining('не хватает 1')], b: [expect.stringContaining('не хватает 1')] });
});
test('removes obsolete warnings after quantity correction or warehouse change; excludes cancelled lines', () => {
  const draft = { ...emptyDraft(), warehouseGuid: 'warehouse', items: [line('a', '9'), { ...line('b', '10'), isCancelled: true }] };
  expect(draftReviewItemMessages(draft, review)).toEqual({});
  expect(draftReviewItemMessages({ ...draft, warehouseGuid: 'other' }, review)).toEqual({});
});
test('reports only additional demand after the previously confirmed allocation', () => {
  const amendment = { ...review, details: { items: [{ productGuid: 'p', available: 1, acceptedInOrder: 2, requiredExtra: 2 }] } };
  const draft = { ...emptyDraft(), warehouseGuid: 'warehouse', items: [line('a', '2', 2)] };
  expect(draftReviewItemMessages(draft, amendment)).toEqual({ a: [expect.stringContaining('Нужно добавить 2, доступно 1')] });
  expect(draftReviewItemMessages({ ...draft, items: [line('a', '3')] }, amendment)).toEqual({});
});
test('tolerates malformed details and preserves structured backend errors', () => {
  const draft = { ...emptyDraft(), warehouseGuid: 'warehouse', items: [line('a', '12')] };
  expect(draftReviewItemMessages(draft, { ...review, details: { items: {} } })).toEqual({});
  expect(reviewFromError({ backendErrorCode: 'STOCK_SHORTAGE', message: 'Stock', errorDetails: review.details }, 'warehouse'))
    .toMatchObject({ code: 'STOCK_SHORTAGE', details: review.details, warehouseGuid: 'warehouse' });
});
