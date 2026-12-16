import {
  ProductPickerWindow, PRODUCT_PICKER_WINDOW_LIMIT, productPageNearEdge, samplePickerScroll, productPickerAnchor, productPickerInitialPosition,
} from '../src/features/clientOrders/lib/productPickerWindow';

type Row = {guid: string; photo?: string};
const page = (offset: number, size = 50): Row[] => Array.from({length: size}, (_, i) => ({ guid: String(offset + i) }));

test('scrolls through 10,000 products in both directions, retaining the visible row and bounded data', () => {
  const window = new ProductPickerWindow<Row>();
  let rows: Row[] = [];
  let highest = 0;
  const move = (offset: number, reverse: boolean) => {
    const anchor = reverse ? rows[1] : rows.at(-2);
    const updated = window.receive(reverse ? 'previous' : 'next', offset, page(offset), offset + 50 < 10000 ? offset + 50 : null)(rows);
    if (anchor && !updated.includes(anchor)) throw Error('evicted visible item');
    if (rows.length === updated.length) throw Error('equal-size shift breaks native anchoring');
    if (updated.length !== window.size) throw Error('inconsistent index');
    const head = Number(updated[0].guid);
    if (!updated.every((item, i) => Number(item.guid) === head + i)) throw Error('gap');
    highest = Math.max(highest, updated.length);
    rows = updated;
  };
  for (let i = 0; i < 10000; i += 50) move(i, false);
  expect(window.next).toBeNull();
  expect(rows.at(-1)?.guid).toBe('9999');
  for (let n = 0; n < 200 && window.previous !== undefined; n++) move(window.previous, true);
  expect(window.previous).toBeUndefined();
  expect(rows[0].guid).toBe('0');
  for (let n = 0; n < 200 && window.next !== null; n++) move(window.next, false);
  expect(rows.at(-1)?.guid).toBe('9999');
  expect(highest).toBe(PRODUCT_PICKER_WINDOW_LIMIT);
});

test('uses actual offsets for sparse pages, replaces the top page in place, and preserves row updates', () => {
  const window = new ProductPickerWindow<Row>();
  let rows: Row[] = [];
  for (let i = 0; i < 7; i++) rows = window.receive('next', i * 83, page(83*i), i === 6 ? null : 83*(i+1))(rows);
  expect(window.previous).toBe(83);
  const anchor = rows[0] = {...rows[0], photo: 'loaded'};
  rows = window.receive('previous', 83, page(83), 166)(rows);
  expect(window.next).toBeNull();
  expect(window.previous).toBe(0);
  rows = window.receive('previous', 83, page(84, 48), 166, true)(rows);
  expect(rows[0].guid).toBe('84');
  expect(rows[48]).toBe(anchor);
  expect(window.previous).toBe(0);
  rows = window.receive('previous', 0, page(0), 83)(rows);
  expect(window.next).toBe(415); // second eviction prevents an equal-size anchor swap
  expect(window.previous).toBeUndefined();
  expect(rows[98]).toBe(anchor);
  window.clear();
  expect([window.size, window.previous, window.next]).toEqual([0, undefined, null]);
});

test('deduplicates only incoming identities and pauses only the last pending page', () => {
  const window = new ProductPickerWindow<Row>();
  let accesses = 0;
  const first = page(0).map(({guid}) => ({get guid(){ accesses++; return guid; }}));
  let rows: Row[] = window.receive('next', 0, first, 50)([]);
  accesses = 0;
  const second = [...page(49, 3), ...page(51, 1)];
  const apply = window.receive('next', 50, second, 54);
  const updated = apply(rows);
  expect(accesses).toBe(0);
  expect(updated).toHaveLength(52);
  expect(apply(rows)).toEqual(updated);
  const pause = jest.fn((rows: Row[]) => rows);
  expect(window.pausePending(pause)(updated)).toBe(updated);
  expect(pause).toHaveBeenCalledWith(page(50, 2));
  rows = window.receive('next', 54, [], 71)(updated);
  expect(window.next).toBe(71);
  expect(rows).toBe(updated);
  rows = window.receive('next', 54, page(54), 54, true)(rows);
  expect(window.next).toBeNull();
  expect(rows).toHaveLength(102);
});

test('prefetches before either edge, never requesting the opposite page from a stale offset', () => {
  const cursors = {previous: 30, next: 450};
  expect(productPageNearEdge(cursors, 750, 7000, 900, true)).toEqual({offset: 30, prepend: true});
  expect(productPageNearEdge(cursors, 750, 7000, 900, false)).toBeUndefined();
  expect(productPageNearEdge(cursors, 5000, 7000, 900, false)).toEqual({offset: 450, prepend: false});
  expect(productPageNearEdge(cursors, 5000, 7000, 900, true)).toBeUndefined();
  expect(productPageNearEdge(cursors, 3000, 7000, 900, false)).toBeUndefined();
});

test('reopens a shifted product window at the same row, excluding FlashList header padding', () => {
  const list = {
    props: {data: page(100)},
    getFirstVisibleIndex: () => 12,
    getLayout: (index: number) => ({y: index * 80}),
    getAbsoluteLastScrollOffset: () => 120 + 12 * 80 + 17,
    getFirstItemOffset: () => 120,
  };
  const anchor = productPickerAnchor(list);
  expect(anchor).toEqual({ guid: '112', viewOffset: 17 });
  expect(productPickerInitialPosition(anchor, page(95))).toEqual({
    initialScrollIndex: 17, initialScrollIndexParams: {viewOffset: 17},
  });
  expect(productPickerInitialPosition(anchor, page(500))).toBeUndefined();
  expect(productPickerAnchor({...list, getAbsoluteLastScrollOffset: () => 0})).toBeUndefined();
  expect(productPickerAnchor({...list, getLayout: () => undefined, getFirstVisibleIndex: () => { throw Error("before layout"); }})).toBeUndefined();
  expect(productPickerAnchor(null)).toBeUndefined();
});

it('prefetches both edges earlier for fast flings without fetching from the middle', () => {
  const cursors = {previous: 0, next: 300};
  expect(productPageNearEdge(cursors, 2100, 10000, 900, true, 0)).toBeUndefined();
  expect(productPageNearEdge(cursors, 2100, 10000, 900, true, 5)).toEqual({offset: 0, prepend: true});
  expect(productPageNearEdge(cursors, 7000, 10000, 900, false, 5)).toEqual({offset: 300, prepend: false});
  expect(productPageNearEdge(cursors, 4500, 10000, 900, false, 100)).toBeUndefined();
});

it('reuses unchanged rows on commercial polling and refreshes only the changed row', () => {
  const window = new ProductPickerWindow<Row>();
  const original = window.receive('next', 0, page(0), 50)([]);
  expect(window.receive('next', 0, page(0), 50, true)(original)).toBe(original);
  const fresh = page(0);
  fresh[5].photo = 'new';
  const next = window.receive('next', 0, fresh, 50, true)(original);
  expect(next[5]).toBe(fresh[5]);
  expect(next[4]).toBe(original[4]);
  expect(original[5].photo).toBeUndefined();
});

it('adapts prefetch to slow reads in both directions then resets when a search changes', () => {
  const window = new ProductPickerWindow<Row>();
  for (let i = 0; i < 7; i++) window.receive('next', i * 50, page(50 * i), 50 * (i + 1));
  const near = (up: boolean) => productPageNearEdge(window, up ? 3000 : 6100, 10000, 900, up, 4);
  expect(near(false)).toBeUndefined();
  window.observePageLatency(720);
  expect(near(true)).toEqual({offset: 50, prepend: true});
  expect(near(false)).toEqual({offset: 350, prepend: false});
  window.observePageLatency(65000);
  expect(productPageNearEdge(window, 4100, 10000, 900, true, 100)).toBeUndefined();
  for (let i = 0; i < 4; i++) window.observePageLatency(20);
  expect(near(false)).toBeUndefined();
  window.observePageLatency(900);
  window.clear();
  expect(window.prefetchMs).toBe(500);
});

it('preserves unchanged references across reordering, shrink, expansion and empty edge refreshes', () => {
  const window = new ProductPickerWindow<Row>();
  const start = window.receive('next', 0, page(0, 3), 3)([]);
  const a = window.receive('next', 3, page(3, 3), 6)(start);
  const reorder = window.receive('next', 3, [{guid: '5'}, {guid: '3'}], 6, true);
  const b = reorder(a);
  expect(b[3]).toBe(a[5]);
  expect(b[4]).toBe(a[3]);
  expect(reorder(a)[4]).toBe(a[3]);
  const c = window.receive('next', 3, page(3, 4), 7, true)(b);
  expect(c[5]).toBe(a[5]);
  expect(c[3]).toBe(a[3]);
  expect(c[6].guid).toBe('6');
  const d = window.receive('next', 3, page(3, 2), 7, true)(c);
  expect(d).toHaveLength(5);
  expect(d[4]).toBe(c[4]);
  expect(window.receive('next', 3, [], null, true)(d)).toEqual(start);
});

test('a failed page blocks only its edge until success or eviction moves its cursor', () => {
  const w = new ProductPickerWindow<Row>();
  for (let i=0;i<7;i++) w.receive('next', i*50, page(i*50), (i+1)*50);
  w.fail(true, w.previous!);
  expect(w.failed(true)).toBe(true);
  expect(w.failed(false)).toBe(false);
  w.fail(false,w.next!);
  w.receive('next',350,page(350),400);
  expect(w.failed(false)).toBe(false);
  expect(w.failed(true)).toBe(true);
  w.receive('next',400,page(400),450);
  expect(w.failed(true)).toBe(false);
  w.fail(false,450);
  w.clear();
  expect(w.failed(false)).toBe(false);
});

test('a skipped frame can advance more than a screen while a prepend is ignored', () => {
  const sample = {at:0,speed:0};
  expect(samplePickerScroll(sample,100,1000,800,false)).toBe(0);
  expect(samplePickerScroll(sample,200,1000,800,false)).toBe(10);
  expect(samplePickerScroll(sample,300,1000,800,true)).toBe(0);
  expect(samplePickerScroll(sample,1200,300,800,false)).toBe(0);
});
