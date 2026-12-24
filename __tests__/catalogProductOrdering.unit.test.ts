import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, basename } from 'node:path';
import { SQLiteTestDatabase } from './helpers/sqliteTestDatabase';
import type { OfflineDatasetMeta } from '../src/features/clientOrders/offline/offlineOrdersDatabase';
import type { CustomerPurchaseHistory } from '../src/features/clientOrders/lib/customerPurchaseHistory';

jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('../src/shared/monitoring', () => ({ captureException: jest.fn() }));
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

let directory: string;
let db: SQLiteTestDatabase;
let catalog: typeof import('../src/features/productCatalog/data/catalogDatabase');
let offline: typeof import('../src/features/clientOrders/offline/offlineOrdersDatabase');
const meta = (entity: OfflineDatasetMeta['entity']): OfflineDatasetMeta => ({
  entity, epoch: 'test', revision: '1', schemaVersion: 1, itemCount: 0,
  lastSourceUpdateAt: '2026-10-08T00:00:00Z', lastSyncedAt: '2026-10-08T00:00:00Z',
});
const product = (guid: string, name = guid) => ({ guid, name, isActive: true, revision: '1', packages: [] });
const price = (guid: string, value = 100, type = 'client-price') => ({
  syncKey: `${guid}:${type}`, productGuid: guid, priceTypeGuid: type, price: value, priority: 10,
});
const stock = (guid: string, freeAvailable = 1, warehouseGuid = 'warehouse', organizationGuid: string | null = null) => ({
  productGuid: guid, warehouseGuid, organizationGuid, freeAvailable, quantity: freeAvailable,
});
const reserve = (guid: string, reserved = 1, warehouseGuid = 'warehouse', organizationGuid: string | null = null) => ({
  syncKey: `${guid}:${warehouseGuid}:${organizationGuid}`, productGuid: guid, warehouseGuid, organizationGuid, reserved,
});
const context = { priceTypeGuid: 'client-price', warehouseGuid: 'warehouse', inStockOnly: true };
const ids = (result: Awaited<ReturnType<typeof catalog.searchCatalogProducts>>) => result?.items.map(item => item.guid);
test.each([
  [3, -22, 25, 3],
  [9, 3, 6, 9],
  [9, -2, 6, 4],
  [0, -25, 25, 0],
  [3, -30, 25, 0],
  [3, 0, 25, 3], // old snapshots are at least bounded by physical stock
])('offline quantity=%s rawFree=%s personal=%s -> %s', async (quantity, freeAvailableRaw, own, expected) => {
  await products([product('rice')]);
  await dataset('selling-prices', []);
  await dataset('stock', [{ ...stock('rice', Math.max(freeAvailableRaw, 0)), quantity, freeAvailableRaw }]);
  await dataset('manager-stock', [reserve('rice', own)]);
  const all = await catalog.searchCatalogProducts('', 50, 0, { ...context, inStockOnly: false });
  expect(all?.items[0].stock).toMatchObject({ available: expected, myReserved: own, freeAvailable: Math.max(freeAvailableRaw, 0) });
  const filtered = await catalog.searchCatalogProducts('', 50, 0, context);
  expect(ids(filtered)).toEqual(expected > 0 ? ['rice'] : []);
});
async function products(rows: ReturnType<typeof product>[]) {
  await catalog.replaceCatalog({ epoch: 'catalog', revision: '1', schemaVersion: 1, products: rows });
}
async function dataset(entity: OfflineDatasetMeta['entity'], rows: any[], user = 'u1') {
  await offline.replaceOfflineEntity(user, meta(entity), rows);
}

async function openCatalog() {
  jest.resetModules();
  require('expo-sqlite').openDatabaseAsync.mockResolvedValue(db);
  catalog = require('../src/features/productCatalog/data/catalogDatabase');
  offline = require('../src/features/clientOrders/offline/offlineOrdersDatabase');
  expect(await catalog.getCatalogDatabase()).toBe(db);
}
beforeEach(async () => {
  directory = mkdtempSync(join(tmpdir(), 'leader-picker-ordering-'));
  db = new SQLiteTestDatabase(join(directory, 'catalog.db'));
  await openCatalog();
});
afterEach(async () => {
  await db.closeAsync();
  if (dirname(directory) !== tmpdir() || !basename(directory).startsWith('leader-picker-ordering-')) {
    throw new Error('Unsafe SQLite fixture cleanup path');
  }
  rmSync(directory, { recursive: true, force: true });
});

const history = (ids: string[], organizationGuid = 'org', counterpartyGuid = 'client'): CustomerPurchaseHistory => ({
  version: 'customer-purchases-v1', organizationGuid, counterpartyGuid, coverageFrom: '2026-03-31',
  asOf: '2026-10-09T12:00:00', fetchedAt: '2026-10-09T06:00:00Z',
  items: ids.map(productGuid => ({ productGuid, lastPurchasedDate: '2026-10-08' })),
});
const historyContext = { historyUserId: 'u1', organizationGuid: 'org', counterpartyGuid: 'client', purchasedOnly: true };

it('filters purchases across the full catalog before FTS, stock and pagination while retaining price priority', async () => {
  const store = require('../src/features/clientOrders/offline/customerPurchaseHistoryDatabase');
  await products(Array.from({ length: 110 }, (_, i) => product(`p${String(i).padStart(3, '0')}`, `Молоко ${i}`)));
  await dataset('selling-prices', [price('p109')]);
  await dataset('stock', [stock('p090'), stock('p100'), stock('p109')]);
  await dataset('manager-stock', []);
  await store.writeCustomerPurchaseHistory('u1', history(['p090', 'p095', 'p100', 'p109']));
  const c = { ...context, ...historyContext };
  const first = await catalog.searchCatalogProducts('мол', 2, 0, c);
  const second = await catalog.searchCatalogProducts('мол', 2, 2, c);
  expect(ids(first)).toEqual(['p109', 'p100']);
  expect(ids(second)).toEqual(['p090']);
  expect(first?.hasMore).toBe(true);
  expect(second?.hasMore).toBe(false);
  expect(ids(await catalog.searchCatalogProducts('мол', 10, 0, { ...c, inStockOnly: false }))).toHaveLength(4);
  expect(await catalog.searchCatalogProducts('мол', 10, 0, { ...c, historyUserId: 'another-user' })).toBeNull();
});

it('isolates users, customers and organizations and distinguishes unknown history from empty history', async () => {
  const store = require('../src/features/clientOrders/offline/customerPurchaseHistoryDatabase');
  await products([product('a'), product('b')]);
  expect(await catalog.searchCatalogProducts('', 10, 0, historyContext)).toBeNull();
  await store.writeCustomerPurchaseHistory('u1', history(['a']));
  await store.writeCustomerPurchaseHistory('u2', history(['b']));
  await store.writeCustomerPurchaseHistory('u1', history(['b'], 'org2'));
  await store.writeCustomerPurchaseHistory('u1', history([], 'org', 'client2'));
  expect(ids(await catalog.searchCatalogProducts('', 10, 0, historyContext))).toEqual(['a']);
  expect(await catalog.searchCatalogProducts('', 10, 0, { ...historyContext, historyFetchedAt: 'newer-unpersisted-snapshot' })).toBeNull();
  expect(ids(await catalog.searchCatalogProducts('', 10, 0, { ...historyContext, historyUserId: 'u2' }))).toEqual(['b']);
  expect(ids(await catalog.searchCatalogProducts('', 10, 0, { ...historyContext, organizationGuid: 'org2' }))).toEqual(['b']);
  expect(ids(await catalog.searchCatalogProducts('', 10, 0, { ...historyContext, counterpartyGuid: 'client2' }))).toEqual([]);
  expect((await store.readCustomerPurchaseHistory('u1', 'org', 'client')).items).toEqual(history(['a']).items);
  await expect(store.writeCustomerPurchaseHistory('u1', { ...history(['b']), version: 'old' })).rejects.toThrow();
  expect(ids(await catalog.searchCatalogProducts('', 10, 0, historyContext))).toEqual(['a']);
  await store.writeCustomerPurchaseHistory('u1', history([]));
  expect((await store.readCustomerPurchaseHistory('u1', 'org', 'client')).items).toEqual([]);
  expect(ids(await catalog.searchCatalogProducts('', 10, 0, historyContext))).toEqual([]);
});

it('ranks client-priced products across the entire catalog before pagination, without duplicates', async () => {
  await products([product('a'), product('b'), product('z1'), product('z2'), product('z3')]);
  await dataset('selling-prices', [price('z1'), price('z2'), price('z3'), { ...price('z1'), syncKey: 'second-price', priority: 1 }]);
  const c = { priceTypeGuid: 'client-price' };
  const first = await catalog.searchCatalogProducts('', 2, 0, c);
  const second = await catalog.searchCatalogProducts('', 2, 2, c);
  const third = await catalog.searchCatalogProducts('', 2, 4, c);
  expect(ids(first)).toEqual(['z1', 'z2']);
  expect(ids(second)).toEqual(['z3', 'a']);
  expect(ids(third)).toEqual(['b']);
  expect(first).toMatchObject({ hasMore: true, total: 3 });
  expect(second).toMatchObject({ hasMore: true, total: 5 });
  expect(third).toMatchObject({ hasMore: false, total: 5 });
  expect(await catalog.searchCatalogProducts('', 2, 5, c)).toMatchObject({ items: [], hasMore: false });
});

it('uses the effective price: register priority, recency and stable tie-breaker, not any positive price', async () => {
  await products([product('a-zero'), product('b-negative'), product('z-priced'), product('z-zero')]);
  await dataset('selling-prices', [price('a-zero', 0), price('b-negative', -10), price('z-priced'),
    price('z-zero', 0), { ...price('z-zero'), syncKey: 'lower-priority', priority: 1 },
    { ...price('z-priced', 0), syncKey: 'old', sourceUpdatedAt: '2026-09-01' },
    { ...price('z-priced', 200), syncKey: 'new-a', sourceUpdatedAt: '2026-10-01' },
    { ...price('z-priced', 300), syncKey: 'new-b', sourceUpdatedAt: '2026-10-01' },
  ]);
  const result = await catalog.searchCatalogProducts('', 10, 0, { priceTypeGuid: 'client-price' });
  expect(ids(result)).toEqual(['z-priced', 'a-zero', 'b-negative', 'z-zero']);
  expect(result?.items[0].basePrice).toBe(200);
  expect(result?.items.find(item => item.guid === 'z-zero')?.basePrice).toBe(0);
  expect((await catalog.getCatalogProductsByGuids(['z-priced'], { priceTypeGuid: 'client-price' }))[0].basePrice).toBe(200);
});

it('changes ranking immediately with the selected price type or active user', async () => {
  await products([product('a'), product('z-client'), product('z-other')]);
  await dataset('selling-prices', [price('z-client'), price('z-other', 100, 'other-price')]);
  expect(ids(await catalog.searchCatalogProducts('', 10, 0, { priceTypeGuid: 'client-price' }))).toEqual(['z-client', 'a', 'z-other']);
  expect(ids(await catalog.searchCatalogProducts('', 10, 0, { priceTypeGuid: 'other-price' }))).toEqual(['z-other', 'a', 'z-client']);
  await dataset('selling-prices', [price('a')], 'u2');
  expect(ids(await catalog.searchCatalogProducts('', 10, 0, { priceTypeGuid: 'client-price' }))).toEqual(['a', 'z-client', 'z-other']);
  await db.runAsync("UPDATE catalog_meta SET value = ? WHERE key = 'offlineActiveUserId'", 'u1');
  expect(ids(await catalog.searchCatalogProducts('', 10, 0, { priceTypeGuid: 'client-price' }))).toEqual(['z-client', 'a', 'z-other']);
});

it('filters warehouse balances and own reserves BEFORE paging, including sparse catalogs', async () => {
  await products([...Array.from({ length: 60 }, (_, i) => product(`a${i}`)), product('z1'), product('z2'), product('z3')]);
  await dataset('selling-prices', [price('z2')]);
  await dataset('stock', [{ ...stock('z1', 3), quantity: 9 }, { ...stock('z2', 0), quantity: 4 }, stock('z3', 2), stock('a1', 100, 'other')]);
  await dataset('manager-stock', [reserve('z1', 6), reserve('z2', 4), reserve('a2', 100, 'other')]);
  const first = await catalog.searchCatalogProducts('', 2, 0, context);
  const second = await catalog.searchCatalogProducts('', 2, 2, context);
  expect(ids(first)).toEqual(['z2', 'z1']);
  expect(first).toMatchObject({ hasMore: true, total: 3 });
  expect(first?.items[1].stock).toMatchObject({ freeAvailable: 3, myReserved: 6, available: 9 });
  expect(ids(second)).toEqual(['z3']);
  expect(second).toMatchObject({ hasMore: false, total: 3 });
});

it('uses exact organization stock before fallback and sums series, matching displayed stock', async () => {
  await products(['a-exact-zero', 'b-fallback', 'c-series', 'd-reserve', 'e-foreign', 'f-negative'].map(g => product(g)));
  await dataset('selling-prices', []);
  await dataset('stock', [stock('a-exact-zero', 20), stock('a-exact-zero', 0, 'warehouse', 'org'),
    stock('b-fallback', 7), stock('c-series', 2, 'warehouse', 'org'),
    { ...stock('c-series', 3, 'warehouse', 'org'), seriesGuid: 'second' },
    stock('e-foreign', 100, 'warehouse', 'other'), stock('f-negative', -5)]);
  await dataset('manager-stock', [reserve('d-reserve', 3), reserve('f-negative', 2)]);
  const result = await catalog.searchCatalogProducts('', 10, 0, { ...context, organizationGuid: 'org' });
  // A personal reserve without physical stock must not invent availability.
  expect(ids(result)).toEqual(['b-fallback', 'c-series']);
  expect(result?.items.map(item => item.stock?.available)).toEqual([7, 5]);
  // Without organization, preserve the existing aggregate warehouse semantics.
  const allOrganizations = await catalog.searchCatalogProducts('', 10, 0, context);
  expect(ids(allOrganizations)).toContain('a-exact-zero');
});

it('never borrows balances or prices from another user or a staging snapshot', async () => {
  await products([product('a'), product('b'), product('c')]);
  await dataset('selling-prices', [price('b')], 'u2');
  await dataset('stock', [stock('b', 100)], 'u2');
  await dataset('manager-stock', [reserve('c', 100)], 'u2');
  await dataset('selling-prices', [price('a')]);
  await dataset('stock', [stock('a')]);
  await dataset('manager-stock', []);
  const staging = await offline.beginOfflineEntitySnapshot('u1', 'stock');
  await offline.appendOfflineEntitySnapshot(staging!, 'stock', [stock('b', 100)]);
  expect(ids(await catalog.searchCatalogProducts('', 10, 0, context))).toEqual(['a']);
});

it('honors FTS relevance, code and barcode search with warehouse filtering and stable pages', async () => {
  await products([product('a', 'Молоко сухое'), product('b', 'Молоко'),
    { ...product('c', 'Сыр'), code: 'ТЕСТ-0042', packages: [{ guid: 'pack', name: 'шт', multiplier: 1, barcode: '4601234567890' }] } as any,
    { ...product('d', 'Молоко'), isActive: false }]);
  await dataset('selling-prices', [price('a'), price('d')]);
  await dataset('stock', ['a', 'b', 'c', 'd'].map(g => stock(g)));
  await dataset('manager-stock', []);
  // Stronger text relevance beats a priced but less relevant hit.
  expect(ids(await catalog.searchCatalogProducts('молоко', 1, 0, context))).toEqual(['b']);
  expect(ids(await catalog.searchCatalogProducts('молоко', 1, 1, context))).toEqual(['a']);
  expect(ids(await catalog.searchCatalogProducts('ТЕСТ-0042', 10, 0, context))).toEqual(['c']);
  expect(ids(await catalog.searchCatalogProducts('4601234567890', 10, 0, context))).toEqual(['c']);
  expect(ids(await catalog.searchCatalogProducts('"; DROP TABLE catalog_products; --', 10, 0, context))).toEqual([]);
});

it('uses price priority for equally relevant text matches and stable GUID ties', async () => {
  await products([product('a', 'Сыр'), product('b', 'Сыр'), product('c', 'Сыр')]);
  await dataset('selling-prices', [price('c')]);
  expect(ids(await catalog.searchCatalogProducts('сыр', 10, 0, { priceTypeGuid: 'client-price' }))).toEqual(['c', 'a', 'b']);
});

it('falls back to online selection until required snapshots are complete; an empty completed snapshot is valid', async () => {
  await products([product('a')]);
  expect(await catalog.searchCatalogProducts('', 10, 0, context)).toBeNull();
  expect(ids(await catalog.searchCatalogProducts('', 10, 0))).toEqual(['a']);
  await dataset('selling-prices', []);
  await dataset('stock', [stock('a')]);
  expect(await catalog.searchCatalogProducts('', 10, 0, context)).toBeNull();
  await dataset('manager-stock', []);
  expect(ids(await catalog.searchCatalogProducts('', 10, 0, context))).toEqual(['a']);
  await dataset('stock', []);
  expect(await catalog.searchCatalogProducts('', 10, 0, context)).toMatchObject({ items: [], hasMore: false, total: 0 });
});

it('matches online semantics without a warehouse: no accidental all-warehouse stock filter', async () => {
  await products([product('a'), product('b')]);
  expect(ids(await catalog.searchCatalogProducts('', 10, 0, { inStockOnly: true }))).toEqual(['a', 'b']);
});

it('reflects incremental price/stock/catalog changes without rebuilding the catalog', async () => {
  await products([product('a'), product('z')]);
  await dataset('selling-prices', [price('z')]);
  await dataset('stock', [stock('a'), stock('z')]);
  await dataset('manager-stock', []);
  expect(ids(await catalog.searchCatalogProducts('', 10, 0, context))).toEqual(['z', 'a']);
  await offline.applyOfflineChanges('u1', { ...meta('selling-prices'), revision: '2' }, [
    { itemKey: price('z').syncKey, operation: 'DELETE', item: null },
  ]);
  expect(ids(await catalog.searchCatalogProducts('', 10, 0, context))).toEqual(['a', 'z']);
  await offline.applyOfflineChanges('u1', { ...meta('stock'), revision: '2' }, [
    { itemKey: offline.offlineItemKey('stock', stock('a')), operation: 'DELETE', item: null },
  ]);
  expect(ids(await catalog.searchCatalogProducts('', 10, 0, context))).toEqual(['z']);
  await catalog.applyCatalogChanges({ epoch: 'catalog', revision: '2', schemaVersion: 1, changes: [
    { productGuid: 'z', revision: '2', operation: 'DELETE', item: null },
  ] });
  expect(ids(await catalog.searchCatalogProducts('', 10, 0, context))).toEqual([]);
});

it('uses existing lookup indexes with a large catalog and hydrates only one page', async () => {
  const rows = Array.from({ length: 5000 }, (_, i) => product(`p${String(i).padStart(5, '0')}`));
  await products(rows);
  await dataset('selling-prices', rows.filter((_, i) => i % 3 === 0).map(p => price(p.guid)));
  await dataset('stock', rows.map((p, i) => stock(p.guid, i % 2)));
  await dataset('manager-stock', rows.filter((_, i) => i % 7 === 0).map(p => reserve(p.guid)));
  const reads = jest.spyOn(db, 'getAllAsync');
  const started = performance.now();
  const result = await catalog.searchCatalogProducts('', 50, 0, context);
  const elapsedMs = performance.now() - started;
  expect(result?.items).toHaveLength(50);
  expect(result?.items.every(item => Number(item.basePrice) > 0 && Number(item.stock?.available) > 0)).toBe(true);
  const calls = [...reads.mock.calls];
  const pageQuery = calls.find(([sql]) => sql.includes('FROM catalog_products p') && sql.includes('LIMIT ? OFFSET ?'))!;
  expect(pageQuery).toBeDefined();
  const plan = await db.getAllAsync<{ detail: string }>('EXPLAIN QUERY PLAN ' + pageQuery[0], ...pageQuery.slice(1));
  const details = plan.map(p => p.detail).join('\n');
  expect(details).toContain('offline_selling_prices_lookup_idx');
  expect(details).toContain('offline_stock_lookup_idx');
  expect(details).toContain('offline_manager_stock_lookup_idx');
  expect(calls.length).toBeLessThanOrEqual(6);
  expect(calls.filter(([sql]) => sql.includes('product_guid IN'))).toHaveLength(3);
  console.info(`[picker-sqlite] 5000 products, first 50 rows: ${elapsedMs.toFixed(1)} ms (desktop SQLite, not Android)`);
});

it('seeks consecutive pages within and across price groups with equal names', async () => {
  const keys = ['a','b','c','d','e','f','g','h','i'];
  await products(keys.map((key, i) => product(key, i % 2 ? 'milk' : 'Milk')));
  await dataset('selling-prices', [price('b'), price('e'), price('h')]);
  const c = { priceTypeGuid: 'client-price' };
  const reads = jest.spyOn(db, 'getAllAsync');
  const result = [];
  for (let offset = 0; offset < keys.length; offset += 2) {
    result.push(...ids(await catalog.searchCatalogProducts('', 2, offset, c))!);
  }
  expect(result).toEqual(['b','e','h','a','c','d','f','g','i']);
  const seeks = reads.mock.calls.filter(([sql]) => sql.includes('p.name COLLATE NOCASE >= ?'));
  expect(seeks).toHaveLength(4);
  const plan = await db.getAllAsync<{detail: string}>('EXPLAIN QUERY PLAN ' + seeks[0][0], ...seeks[0].slice(1));
  expect(plan.some(row => row.detail.includes('SEARCH p USING INDEX catalog_products_name_idx'))).toBe(true);
  expect(ids(await catalog.searchCatalogProducts('', 2, 0, c))).toEqual(['b', 'e']);
  expect(ids(await catalog.searchCatalogProducts('', 2, 2, {priceTypeGuid: 'different'}))).toEqual(['c', 'd']);
});

it('invalidates page boundaries on same-connection edits and separate sync commits', async () => {
  await products(['a','b','c','d'].map(key => product(key)));
  await dataset('selling-prices', [price('d')]);
  const c = { priceTypeGuid: 'client-price' };
  expect(ids(await catalog.searchCatalogProducts('', 1, 0, c))).toEqual(['d']);
  await db.runAsync('UPDATE offline_selling_prices SET price = 0');
  expect(ids(await catalog.searchCatalogProducts('', 1, 1, c))).toEqual(['b']);
  await dataset('selling-prices', [price('c')]);
  expect(ids(await catalog.searchCatalogProducts('', 1, 2, c))).toEqual(['b']);
});

it('falls back to offsets when a writer commits during a seek', async () => {
  await products(['a','b','c','d'].map(key => product(key)));
  await dataset('selling-prices', [price('d')]);
  const c = { priceTypeGuid: 'client-price' };
  expect(ids(await catalog.searchCatalogProducts('', 1, 0, c))).toEqual(['d']);
  const read = db.getAllAsync.bind(db);
  jest.spyOn(db, 'getAllAsync').mockImplementation(async (sql, ...args) => {
    if (sql.includes('p.name COLLATE NOCASE >= ?')) await db.runAsync('UPDATE offline_selling_prices SET price = 0');
    return read(sql, ...args);
  });
  expect(ids(await catalog.searchCatalogProducts('', 1, 1, c))).toEqual(['b']);
});

it('does not expose the old account’s prices when switching users during a batch read', async () => {
  await products([product('a')]);
  await dataset('selling-prices', [price('a')]);
  const read = db.getAllAsync.bind(db);
  jest.spyOn(db, 'getAllAsync').mockImplementation(async (sql, ...args) => {
    if (sql.includes('FROM offline_stock')) {
      await db.runAsync("UPDATE catalog_meta SET value = 'u2' WHERE key = 'offlineActiveUserId'");
    }
    return read(sql, ...args);
  });
  expect(await catalog.getCatalogProductsByGuids(['a'], { historyUserId: 'u1', priceTypeGuid: 'client-price' })).toEqual([]);
});

it('reads beyond the first ranked window when a warehouse has only distant matches', async () => {
  const rows = Array.from({ length: 50 }, (_, i) => product('p' + String(i).padStart(2, '0'), 'Молоко'));
  await products(rows);
  await dataset('selling-prices', [price('p45')]);
  await dataset('stock', [stock('p42'), stock('p43'), stock('p45')]);
  await dataset('manager-stock', []);
  const noPrice = { ...context, priceTypeGuid: undefined };
  expect(ids(await catalog.searchCatalogProducts('мо', 1, 0, noPrice))).toEqual(['p42']);
  const first = await catalog.searchCatalogProducts('МОЛ', 2, 0, context);
  expect(ids(first)).toEqual(['p45', 'p42']);
  expect(first?.hasMore).toBe(true);
  expect(ids(await catalog.searchCatalogProducts('МОЛ', 2, 2, context))).toEqual(['p43']);
  expect(ids(await catalog.searchCatalogProducts('МОЛ', 2, 3, context))).toEqual([]);
});

it('rebuilds v6 FTS from products and maintains one searchable row per GUID through delta replays', async () => {
  const withBarcode = { ...product('a', 'Молоко'), packages: [{ barcode: '4601234567890' }] } as any;
  await products([withBarcode, product('b', 'Сыр')]);
  await db.execAsync(`
    DROP TABLE catalog_products_fts;
    CREATE VIRTUAL TABLE catalog_products_fts USING fts5(guid UNINDEXED, name, code, article, sku, barcodes);
    INSERT INTO catalog_products_fts(guid, name) VALUES ('old', 'Старая запись');
    PRAGMA user_version = 6;
  `);
  await openCatalog();
  expect(ids(await catalog.searchCatalogProducts('460123', 5, 0))).toEqual(['a']);
  expect(ids(await catalog.searchCatalogProducts('СЫ', 5, 0))).toEqual(['b']);
  expect(await db.getFirstAsync("SELECT sql FROM sqlite_master WHERE name = 'catalog_products_fts'"))
    .toEqual({ sql: expect.stringContaining("prefix='2 3'") });
  const delta = { epoch: 'catalog', revision: '5', schemaVersion: 1, changes: [
    { operation: 'DELETE' as const, revision: '2', productGuid: 'a', item: null },
    { operation: 'UPSERT' as const, revision: '3', productGuid: 'a', item: product('a', 'Хлеб') },
    { operation: 'UPSERT' as const, revision: '4', productGuid: 'a', item: product('a', 'Кефир') },
    { operation: 'DELETE' as const, revision: '5', productGuid: 'b', item: null },
  ] };
  await catalog.applyCatalogChanges(delta);
  await catalog.applyCatalogChanges(delta);
  expect(ids(await catalog.searchCatalogProducts('КЕФ', 5, 0))).toEqual(['a']);
  expect(ids(await catalog.searchCatalogProducts('460123', 5, 0))).toEqual([]);
  expect(await db.getFirstAsync('SELECT COUNT(*) AS count FROM catalog_products_fts')).toEqual({ count: 1 });
});

it('retains purchase history but drops archived products from picker and flags copied lines until restored', async () => {
  const store = require('../src/features/clientOrders/offline/customerPurchaseHistoryDatabase');
  const changes = require('../src/features/productCatalog/catalogRevision');
  expect(await catalog.missingCatalogProducts(['old'])).toEqual(new Set());
  await products([product('old'), product('new')]);
  await dataset('selling-prices', [price('old')]);
  await dataset('stock', [stock('old')]);
  await dataset('manager-stock', []);
  await store.writeCustomerPurchaseHistory('u1', history(['old']));
  expect(ids(await catalog.searchCatalogProducts('', 10, 0, historyContext))).toEqual(['old']);
  const notify = jest.fn();
  const unsubscribe = changes.subscribeCatalog(notify);
  await catalog.applyCatalogChanges({ epoch: 'catalog', revision: '2', schemaVersion: 1, changes: [
    { operation: 'UPSERT', revision: '2', productGuid: 'old', item: { ...product('old'), isActive: false } },
  ] });
  expect(notify).toHaveBeenCalledTimes(1);
  unsubscribe();
  expect(ids(await catalog.searchCatalogProducts('', 10, 0, historyContext))).toEqual([]);
  expect(await catalog.missingCatalogProducts(['old', 'new'])).toEqual(new Set(['old']));
  expect((await store.readCustomerPurchaseHistory('u1', 'org', 'client')).items).toEqual(history(['old']).items);
  await catalog.applyCatalogChanges({ epoch: 'catalog', revision: '3', schemaVersion: 1, changes: [
    { operation: 'UPSERT', revision: '3', productGuid: 'old', item: product('old') },
  ] });
  expect(await catalog.missingCatalogProducts(['old', 'new'])).toEqual(new Set());
  expect(notify).toHaveBeenCalledTimes(1);
});
