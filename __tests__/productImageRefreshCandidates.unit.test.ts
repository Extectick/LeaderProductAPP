import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { hasProductImage, useProductImageRefreshCandidates } from '../src/features/clientOrders/lib/useProductImageRefreshCandidates';
import { getProductGalleryImages } from '../src/features/clientOrders/screen/mobile/ProductImageGalleryModal';

type Props = Parameters<typeof useProductImageRefreshCandidates>;
type Row = Props[1][number];

// Comparison with the previous mobile screen, including gallery construction and ID precedence.
function previousCandidates([picker, search, pending, lines]: Props) {
  const ids = new Set<string>();
  function add(item: Row, preferred?: string | null) {
    const id = preferred || item.guid || item.productGuid;
    if (id && !getProductGalleryImages(item).length) ids.add(id);
  }
  picker?.forEach(row => add(row, row.guid));
  search.forEach(row => add(row, row.guid));
  if (pending) add(pending, pending.productGuid);
  lines.forEach(row => add(row, row.productGuid));
  return [...ids].slice(0, 18);
}

let result: string[];
let view: TestRenderer.ReactTestRenderer | undefined;
function Harness({ args }: { args: Props }) {
  result = useProductImageRefreshCandidates(...args);
  return null;
}
async function render(args: Props) {
  await act(async () => {
    const tree = React.createElement(Harness, {args});
    if (view) view.update(tree);
    else view = TestRenderer.create(tree);
  });
}
afterEach(async () => { await act(async () => view?.unmount()); view = undefined; });

test('500 product rows, initial selection plus 20 quantity edits preserve the same results without rescanning the catalog', async () => {
  const before = { reads: 0 };
  const after = { reads: 0 };
  const products = (counter: typeof before) => Array.from({length: 500}, (_, index) => ({
    get guid() { counter.reads++; return 'p' + index; },
    imageHash: 'stable',
    imageThumbUrl: index < 484 ? 'photo' : null,
  }));
  const original = products(before);
  const optimized = products(after);
  const search = [{guid: 'p499'}, { guid: 'search' }];
  for (let quantity = 0; quantity <= 20; quantity++) {
    const lines = [{productGuid: 'draft', quantity}];
    const expected = previousCandidates([original, search, null, lines]);
    await render([optimized, search, null, lines]);
    expect(result).toEqual(expected);
    expect(result.at(-1)).toBe('draft');
  }
  expect(before.reads).toBe(10500);
  expect(after.reads).toBe(500);
});

test('retains order and ID precedence across duplicate rows, enrichment, a new page and closing the picker', async () => {
  const picker = [{guid:'a', imageThumbUrl:'present'}, {guid:'b', productGuid:'ignore'}, {guid:'a'}, {guid:'a'}];
  const search = [{guid:'b'}, {guid:'s'}];
  const pending = {guid:'pending-line', productGuid:'pending'};
  const lines = [{guid:'line', productGuid:'draft'}, {productGuid:'pending'}];
  async function check(page: Props[0], history: Props[1], expected: string[]) {
    const args: Props = [page, history, pending, lines];
    await render(args);
    expect(result).toEqual(previousCandidates(args));
    expect(result).toEqual(expected);
  }
  await check(picker, search, ['b', 'a', 's', 'pending', 'draft']);
  const enriched = picker.map(row => ({...row, imagePreviewUrl:'loaded'}));
  await check(enriched, search, ['b', 's', 'pending', 'draft']);
  const full = Array.from({length: 30}, (_, i) => ({guid:'new-' + i}));
  await check(full, search, full.slice(0,18).map(row => row.guid));
  await check(null, search, ['b', 's', 'pending', 'draft']);
});

test('fast existence predicate agrees with the gallery for every displayable image source', () => {
  const samples: (Row | null)[] = [null, {}, {images: [null, {}]}, {images:[{previewUrl:'preview'}]},
    {images:[{thumbUrl:'thumb'}]}, {images:[], imageThumbUrl:'main'}, {thumbnailUrl:'thumb'},
    {photoUrl:'photo'}, {imageUrl:'main'}, {pictureUrl:'pic'}, {imagePreviewUrl:'preview'}];
  for (const value of samples) expect(hasProductImage(value)).toBe(getProductGalleryImages(value).length > 0);
});
