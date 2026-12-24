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

const priceReview: any = { code: 'PRICE_REVIEW_REQUIRED', details: { items: [
  { productGuid: 'p', lineGuid: 'changed', oldPrice: 110, currentPrice: 120 },
] } };
test('highlights only the exact price-changed line, not every copy of its product', () => {
  const draft = { ...emptyDraft(), items: [
    { ...line('changed', '1'), lineGuid: 'CHANGED', basePrice: 110 },
    { ...line('other', '1'), lineGuid: 'other', basePrice: 110 },
  ] };
  expect(draftReviewItemMessages(draft, priceReview)).toEqual({ changed: ['Цена изменилась: 110 ₽ → 120 ₽'] });
});

test.each([null, 0])('explains a missing price without showing a zero-price replacement: %s', currentPrice => {
  const draft = { ...emptyDraft(), items: [{ ...line('changed', '1'), lineGuid: 'changed', basePrice: 110 }] };
  const details = { ...priceReview, details: { items: [{ productGuid: 'p', lineGuid: 'changed', oldPrice: 110,
    currentPrice, priceAvailable: false }] } };
  expect(draftReviewItemMessages(draft, details)).toEqual({ changed: ['Актуальная цена не получена. Цена заказа: 110 ₽.'] });
});
test('matches legacy product-only price details and displays prices for the selected package', () => {
  const draft = { ...emptyDraft(), items: [{ ...line('pack', '1', 5), basePrice: 110 }] };
  const details = { ...priceReview, details: { items: [{ productGuid: 'P', oldPrice: 110, currentPrice: 120 }] } };
  expect(draftReviewItemMessages(draft, details)).toEqual({ pack: ['Цена изменилась: 550 ₽ → 600 ₽'] });
});
test.each([{ manualPrice: '115' }, { isCancelled: true }, { basePrice: 120 }, { basePrice: null }])(
  'does not highlight cancelled, manually priced, or already corrected rows: %j', patch => {
    const draft = { ...emptyDraft(), items: [{ ...line('changed', '1'), lineGuid: 'changed', basePrice: 110, ...patch }] };
    expect(draftReviewItemMessages(draft, priceReview)).toEqual({});
  });
test.each([null, {}, { productGuid: 'p', oldPrice: 'bad', currentPrice: 120 },
  { productGuid: 'p', oldPrice: 110, currentPrice: 110 }])('ignores invalid price details: %j', change => {
  const draft = { ...emptyDraft(), items: [{ ...line('a', '1'), basePrice: 110 }] };
  expect(draftReviewItemMessages(draft, { ...priceReview, details: { items: [change] } })).toEqual({});
});

it('matches stale rows by product even after reordering and clears on replacement', () => {
  const draft = { ...emptyDraft(), items: [{ ...line('b','1'), productGuid: 'new' }, line('a','1'),
    { ...line('gone','3'), isCancelled: true }, line('duplicate','2')] };
  const stale = reviewFromError({ backendErrorCode: 'REFERENCE_STALE', message: 'Строка 1',
    errorDetails: { kind: 'Товар', guid: 'P', lineGuid: 'a' } });
  expect(Object.keys(draftReviewItemMessages(draft, stale))).toEqual(['a','duplicate']);
  expect(draftReviewItemMessages({ ...draft, items: [{ ...line('a','1'), productGuid: 'replacement' }] }, stale)).toEqual({});
  expect(draftReviewItemMessages(draft, { ...stale!, details: { kind: 'Склад', guid: 'P' } })).toEqual({});
});
