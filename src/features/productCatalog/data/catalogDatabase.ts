import { Platform } from 'react-native';
import { API_BASE_URL } from '@/utils/config';
import * as SQLite from 'expo-sqlite';
import { withSQLiteStatements, withSQLiteWriteTransaction } from '@/src/shared/storage/sqliteWriteQueue';
import { offlineSyncStage, reportOfflineSyncFailure } from '@/src/shared/storage/offlineSyncDiagnostics';
import { retrySQLiteBusy } from '@/src/shared/storage/sqliteBusy';
import { assertSQLiteAvailable, manageSQLiteConnection, withSQLiteActivity } from '@/src/shared/storage/sqliteLifecycle';
import type { ClientOrderProduct } from '@/utils/clientOrdersService';
import type { CatalogChange, CatalogProduct, CatalogSearchResult } from '../model/catalog.types';

const DATABASE_NAME = 'leader-product-catalog.db';
const DATABASE_VERSION = 6;

type CatalogMeta = {
  epoch: string | null;
  revision: string;
  schemaVersion: number;
  productCount: number;
  lastSyncedAt: string | null;
};

let databasePromise: Promise<SQLite.SQLiteDatabase | null> | null = null;
let initializationError: unknown = null;

function serialize(value: unknown) {
  return JSON.stringify(value ?? null);
}

function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

async function migrate(db: SQLite.SQLiteDatabase) {
  // A connection's busy handler must be installed BEFORE touching the file.
  await offlineSyncStage({ stage: 'sqlite.configure' }, () => db.execAsync(
    'PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;'
  ));
  await offlineSyncStage({ stage: 'sqlite.journal' }, () => retrySQLiteBusy(async () => {
    const mode = await db.getFirstAsync<{ journal_mode: string }>('PRAGMA journal_mode');
    // WAL is persistent. Do not acquire a journal/schema lock on every launch.
    if (mode?.journal_mode?.toLowerCase() !== 'wal') await db.execAsync('PRAGMA journal_mode = WAL;');
    await db.execAsync('PRAGMA synchronous = NORMAL;');
  }));
  const version = await offlineSyncStage({ stage: 'sqlite.schema-version' }, () => retrySQLiteBusy(
    () => db.getFirstAsync<{ user_version: number }>('PRAGMA user_version')
  ));
  // The old initializer executed DDL and wrote user_version on every open.
  // That fails even for a ready WAL database while another connection writes.
  if (Number(version?.user_version ?? 0) >= DATABASE_VERSION) return;
  await offlineSyncStage({ stage: 'sqlite.migrate' }, () => retrySQLiteBusy(
    () => withSQLiteWriteTransaction(db, async (tx) => {
      // Another runtime may have completed migration while we waited.
      const current = await tx.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
      if (Number(current?.user_version ?? 0) >= DATABASE_VERSION) return;
      await tx.execAsync(`
    CREATE TABLE IF NOT EXISTS catalog_meta (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS customer_purchase_snapshots (
      user_id TEXT NOT NULL, organization_guid TEXT NOT NULL, counterparty_guid TEXT NOT NULL,
      metadata_json TEXT NOT NULL,
      PRIMARY KEY(user_id, organization_guid, counterparty_guid)
    );
    CREATE TABLE IF NOT EXISTS customer_purchases (
      user_id TEXT NOT NULL, organization_guid TEXT NOT NULL, counterparty_guid TEXT NOT NULL,
      product_guid TEXT NOT NULL, last_purchased_date TEXT NOT NULL,
      PRIMARY KEY(user_id, organization_guid, counterparty_guid, product_guid)
    );
    CREATE TABLE IF NOT EXISTS catalog_products (
      guid TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      code TEXT,
      article TEXT,
      sku TEXT,
      is_weight INTEGER NOT NULL DEFAULT 0,
      is_service INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      group_json TEXT,
      base_unit_json TEXT,
      packages_json TEXT NOT NULL DEFAULT '[]',
      image_hash TEXT,
      revision TEXT NOT NULL DEFAULT '0',
      source_updated_at TEXT
    );
    CREATE INDEX IF NOT EXISTS catalog_products_name_idx ON catalog_products(name COLLATE NOCASE);
    CREATE INDEX IF NOT EXISTS catalog_products_code_idx ON catalog_products(code COLLATE NOCASE);
    CREATE INDEX IF NOT EXISTS catalog_products_article_idx ON catalog_products(article COLLATE NOCASE);
    CREATE INDEX IF NOT EXISTS catalog_products_sku_idx ON catalog_products(sku COLLATE NOCASE);
    CREATE VIRTUAL TABLE IF NOT EXISTS catalog_products_fts USING fts5(
      guid UNINDEXED,
      name,
      code,
      article,
      sku,
      barcodes,
      tokenize='unicode61 remove_diacritics 2'
    );
    CREATE TABLE IF NOT EXISTS offline_dataset_meta (
      user_id TEXT NOT NULL,
      entity TEXT NOT NULL,
      epoch TEXT NOT NULL,
      revision TEXT NOT NULL DEFAULT '0',
      schema_version INTEGER NOT NULL DEFAULT 1,
      item_count INTEGER NOT NULL DEFAULT 0,
      last_source_update_at TEXT,
      last_synced_at TEXT,
      PRIMARY KEY(user_id, entity)
    );
    CREATE TABLE IF NOT EXISTS offline_entities (
      user_id TEXT NOT NULL,
      entity TEXT NOT NULL,
      item_key TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      source_updated_at TEXT,
      PRIMARY KEY(user_id, entity, item_key)
    );
    CREATE INDEX IF NOT EXISTS offline_entities_lookup_idx ON offline_entities(user_id, entity);
    CREATE TABLE IF NOT EXISTS offline_selling_prices (
      user_id TEXT NOT NULL,
      item_key TEXT NOT NULL,
      product_guid TEXT NOT NULL,
      price_type_guid TEXT NOT NULL,
      price REAL NOT NULL,
      currency TEXT,
      package_guid TEXT,
      min_qty REAL,
      priority INTEGER NOT NULL DEFAULT 0,
      source_updated_at TEXT,
      PRIMARY KEY(user_id, item_key)
    );
    CREATE INDEX IF NOT EXISTS offline_selling_prices_lookup_idx
      ON offline_selling_prices(user_id, product_guid, price_type_guid, priority DESC);
    CREATE TABLE IF NOT EXISTS offline_stock (
      user_id TEXT NOT NULL,
      item_key TEXT NOT NULL,
      product_guid TEXT NOT NULL,
      warehouse_guid TEXT NOT NULL,
      organization_guid TEXT,
      quantity REAL NOT NULL DEFAULT 0,
      free_available REAL NOT NULL DEFAULT 0,
      own_reserve REAL NOT NULL DEFAULT 0,
      available REAL NOT NULL DEFAULT 0,
      receipt_price REAL,
      source_updated_at TEXT,
      PRIMARY KEY(user_id, item_key)
    );
    CREATE INDEX IF NOT EXISTS offline_stock_lookup_idx
      ON offline_stock(user_id, product_guid, warehouse_guid, organization_guid);
    CREATE TABLE IF NOT EXISTS offline_manager_stock (
      user_id TEXT NOT NULL,
      item_key TEXT NOT NULL,
      product_guid TEXT NOT NULL,
      warehouse_guid TEXT NOT NULL,
      organization_guid TEXT,
      reserved REAL NOT NULL DEFAULT 0,
      source_updated_at TEXT,
      PRIMARY KEY(user_id, item_key)
    );
    CREATE INDEX IF NOT EXISTS offline_manager_stock_lookup_idx
      ON offline_manager_stock(user_id, product_guid, warehouse_guid, organization_guid);
    CREATE TABLE IF NOT EXISTS offline_drafts (
      user_id TEXT NOT NULL,
      id TEXT NOT NULL,
      client_order_id TEXT NOT NULL,
      client_revision INTEGER NOT NULL,
      status TEXT NOT NULL,
      intent TEXT NOT NULL,
      server_guid TEXT,
      server_revision INTEGER,
      order_json TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      last_send_error TEXT,
      PRIMARY KEY(user_id, id),
      UNIQUE(user_id, client_order_id)
    );
    CREATE INDEX IF NOT EXISTS offline_drafts_status_idx ON offline_drafts(user_id, status, updated_at DESC);
    CREATE TABLE IF NOT EXISTS offline_draft_lines (
      user_id TEXT NOT NULL,
      draft_id TEXT NOT NULL,
      line_guid TEXT NOT NULL,
      product_guid TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      PRIMARY KEY(user_id, draft_id, line_guid),
      FOREIGN KEY(user_id, draft_id) REFERENCES offline_drafts(user_id, id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS offline_order_deliveries (
      api_scope TEXT NOT NULL, user_id TEXT NOT NULL, client_order_id TEXT NOT NULL, client_revision INTEGER NOT NULL,
      payload_hash TEXT NOT NULL, payload_json TEXT NOT NULL, state TEXT NOT NULL,
      lease_token TEXT, lease_until INTEGER, attempts INTEGER NOT NULL DEFAULT 0,
      next_attempt_at INTEGER NOT NULL DEFAULT 0, receipt_json TEXT, last_error TEXT,
      updated_at TEXT NOT NULL,
      PRIMARY KEY(api_scope, user_id, client_order_id, client_revision)
    );
    CREATE INDEX IF NOT EXISTS offline_order_deliveries_due_idx
      ON offline_order_deliveries(user_id, state, next_attempt_at);
    CREATE TABLE IF NOT EXISTS offline_order_mirrors (
      api_scope TEXT NOT NULL, user_id TEXT NOT NULL, client_order_id TEXT NOT NULL, client_revision INTEGER NOT NULL,
      order_json TEXT NOT NULL, updated_at TEXT NOT NULL,
      PRIMARY KEY(api_scope, user_id, client_order_id)
    );
    CREATE TABLE IF NOT EXISTS offline_order_draft_history (
      api_scope TEXT NOT NULL, user_id TEXT NOT NULL, order_guid TEXT NOT NULL, client_order_id TEXT NOT NULL,
      client_revision INTEGER NOT NULL, payload_hash TEXT NOT NULL,
      order_json TEXT NOT NULL, payload_json TEXT NOT NULL, archived_at TEXT NOT NULL,
      PRIMARY KEY(api_scope, user_id, order_guid, client_order_id, client_revision, payload_hash)
    );
    PRAGMA user_version = ${DATABASE_VERSION};
      `);
      await tx.runAsync(`INSERT INTO catalog_meta(key,value) VALUES ('offlineDraftLegacyApiScope',?) ON CONFLICT(key) DO NOTHING`, API_BASE_URL);
    })
  ));
}

export async function getCatalogDatabase() {
  if (Platform.OS === 'web') return null;
  assertSQLiteAvailable();
  if (!databasePromise) {
    databasePromise = withSQLiteActivity(() => SQLite.openDatabaseAsync(DATABASE_NAME, {
      // FTS owns internal statements that must only be finalized by SQLite.
      // Expo's blanket cleanup can finalize them twice and abort the process.
      // Exclusive transactions inherit these options. App-owned statements are
      // finalized by Expo's query helpers / withSQLiteStatements instead.
      // https://github.com/expo/expo/issues/38168
      finalizeUnusedStatementsBeforeClosing: false,
      // Do not inherit a cached handle/transaction from an older JS runtime.
      useNewConnection: true,
    }).then(async (db) => {
      try {
        await migrate(db);
        initializationError = null;
        manageSQLiteConnection(db, () => { databasePromise = null; initializationError = null; });
        return db;
      } catch (error) {
        // Do not leak/reuse a partially initialized connection on the next try.
        // Preserve the file (including offline drafts) and the original error.
        try {
          await db.closeAsync();
        } catch (closeError) {
          console.warn('[catalog] SQLite initialization cleanup failed', closeError);
        }
        throw error;
      }
    })).catch((error) => {
      databasePromise = null;
      initializationError = error;
      reportOfflineSyncFailure(error, { stage: 'sqlite.initialize' });
      console.warn('[catalog] SQLite initialization failed', error);
      return null;
    });
  }
  return databasePromise;
}

async function readMetaValue(db: SQLite.SQLiteDatabase, key: string) {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM catalog_meta WHERE key = ?', key);
  return row?.value ?? null;
}

export async function readCatalogMeta(): Promise<CatalogMeta> {
  const db = await getCatalogDatabase();
  // Do not redownload the catalog when opening its local storage has failed.
  if (!db && initializationError) throw initializationError;
  if (!db) return { epoch: null, revision: '0', schemaVersion: 0, productCount: 0, lastSyncedAt: null };
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    "SELECT key, value FROM catalog_meta WHERE key IN ('epoch', 'revision', 'schemaVersion', 'productCount', 'lastSyncedAt')"
  );
  const meta = new Map(rows.map((row) => [row.key, row.value]));
  return {
    epoch: meta.get('epoch') ?? null,
    revision: meta.get('revision') || '0',
    schemaVersion: Number(meta.get('schemaVersion') || 0),
    productCount: Number(meta.get('productCount') || 0),
    lastSyncedAt: meta.get('lastSyncedAt') ?? null,
  };
}

async function setMeta(tx: SQLite.SQLiteDatabase, key: string, value: string | number) {
  await tx.runAsync(
    'INSERT INTO catalog_meta(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    String(value)
  );
}

function productBarcodes(product: CatalogProduct) {
  return (product.packages || []).map((pack) => (pack as { barcode?: string | null }).barcode).filter(Boolean).join(' ');
}

const catalogColumns = `guid, name, code, article, sku, is_weight, is_service, is_active,
  group_json, base_unit_json, packages_json, image_hash, revision, source_updated_at`;

function productValues(product: CatalogProduct) {
  return [
    product.guid,
    product.name,
    product.code ?? null,
    product.article ?? null,
    product.sku ?? null,
    product.isWeight ? 1 : 0,
    product.isService ? 1 : 0,
    product.isActive === false ? 0 : 1,
    serialize(product.group),
    serialize(product.baseUnit),
    serialize(product.packages || []),
    product.imageHash ?? null,
    product.revision || '0',
    product.sourceUpdatedAt ?? null,
  ];
}

async function upsertProduct(
  upsertStatement: SQLite.SQLiteStatement,
  insertFtsStatement: SQLite.SQLiteStatement,
  product: CatalogProduct
) {
  await upsertStatement.executeAsync(productValues(product));
  await insertFtsStatement.executeAsync([
    product.guid,
    product.name,
    product.code ?? '',
    product.article ?? '',
    product.sku ?? '',
    productBarcodes(product),
  ]);
}

async function withCatalogStatements(
  tx: SQLite.SQLiteDatabase,
  callback: (statements: {
    upsert: SQLite.SQLiteStatement;
    deleteProduct: SQLite.SQLiteStatement;
    insertFts: SQLite.SQLiteStatement;
  }) => Promise<void>
) {
  await withSQLiteStatements(tx, async (prepare) => {
    const upsert = await prepare(`
      INSERT INTO catalog_products(${catalogColumns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(guid) DO UPDATE SET
        name=excluded.name, code=excluded.code, article=excluded.article, sku=excluded.sku,
        is_weight=excluded.is_weight, is_service=excluded.is_service, is_active=excluded.is_active,
        group_json=excluded.group_json, base_unit_json=excluded.base_unit_json,
        packages_json=excluded.packages_json, image_hash=excluded.image_hash,
        revision=excluded.revision, source_updated_at=excluded.source_updated_at
    `);
    const deleteProduct = await prepare('DELETE FROM catalog_products WHERE guid = ?');
    const insertFts = await prepare(
      'INSERT INTO catalog_products_fts(guid, name, code, article, sku, barcodes) VALUES (?, ?, ?, ?, ?, ?)'
    );
    await callback({ upsert, deleteProduct, insertFts });
  });
}

// Each row uses 15 bindings. Stay below the 999-variable SQLite minimum and
// release the shared draft/outbox writer between blocks, including within a page.
const SNAPSHOT_BATCH_SIZE = 48;

export async function replaceCatalog(input: {
  epoch: string;
  schemaVersion: number;
  revision: string;
  products: CatalogProduct[] | AsyncIterable<CatalogProduct[]>;
  expectedCount?: number;
  previous?: Pick<CatalogMeta, 'epoch' | 'revision'>;
  assertSession?: () => void;
}) {
  const db = await getCatalogDatabase();
  if (!db) return false;
  let generation = '';
  const assertCurrent = async (tx: SQLite.SQLiteDatabase) => {
    input.assertSession?.();
    if (await readMetaValue(tx, 'snapshotGeneration') !== generation) throw new Error('Загрузка каталога была заменена');
  };
  const assertBase = async (tx: SQLite.SQLiteDatabase) => {
    input.assertSession?.();
    if (input.previous && (await readMetaValue(tx, 'epoch') !== input.previous.epoch
      || (await readMetaValue(tx, 'revision') ?? '0') !== input.previous.revision)) {
      throw new Error('Локальная версия каталога изменилась во время загрузки');
    }
  };
  await withSQLiteWriteTransaction(db, async tx => {
    await assertBase(tx);
    const token = await tx.getFirstAsync<{ id: string }>('SELECT hex(randomblob(16)) AS id');
    if (!token) throw new Error('Не удалось начать загрузку каталога');
    generation = token.id;
    // Hidden staging is recreated on retry, including after a killed JS process.
    // No published table, FTS index, dataset epoch or draft is changed here.
    await tx.execAsync(`DROP TABLE IF EXISTS catalog_snapshot_stage;
      CREATE TABLE catalog_snapshot_stage AS SELECT ${catalogColumns}, '' AS barcodes FROM catalog_products WHERE 0;`);
    await setMeta(tx, 'snapshotGeneration', generation);
  });
  try {
    const pages = Array.isArray(input.products) ? [input.products] : input.products;
    let count = 0;
    for await (const page of pages) {
      for (let start = 0; start < page.length; start += SNAPSHOT_BATCH_SIZE) {
        const items = page.slice(start, start + SNAPSHOT_BATCH_SIZE).filter(product => product.isActive !== false);
        if (!items.length) continue;
        const rows = items.map(product => [...productValues(product), productBarcodes(product)]);
        const placeholders = rows.map(() => '(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').join(',');
        await withSQLiteWriteTransaction(db, async tx => {
          await assertCurrent(tx);
          await tx.runAsync(`INSERT INTO catalog_snapshot_stage VALUES ${placeholders}`, rows.flat());
        });
        count += items.length;
      }
    }
    if (input.expectedCount !== undefined && input.expectedCount !== count) {
      throw new Error('Количество товаров изменилось во время загрузки каталога');
    }
    await withSQLiteWriteTransaction(db, async tx => {
      await assertCurrent(tx);
      await assertBase(tx);
      // Publish products, FTS and metadata together. Building FTS in SQLite
      // avoids a full virtual-table GUID scan for each incoming product.
      await tx.execAsync(`DELETE FROM catalog_products_fts;
        DELETE FROM catalog_products;
        INSERT INTO catalog_products(${catalogColumns}) SELECT ${catalogColumns} FROM catalog_snapshot_stage;
        INSERT INTO catalog_products_fts(guid, name, code, article, sku, barcodes)
          SELECT guid, name, coalesce(code,''), coalesce(article,''), coalesce(sku,''), barcodes FROM catalog_snapshot_stage;
        DROP TABLE catalog_snapshot_stage;`);
      await setMeta(tx, 'epoch', input.epoch);
      await setMeta(tx, 'schemaVersion', input.schemaVersion);
      await setMeta(tx, 'revision', input.revision);
      await setMeta(tx, 'productCount', count);
      await setMeta(tx, 'lastSyncedAt', new Date().toISOString());
      await tx.runAsync("DELETE FROM catalog_meta WHERE key='snapshotGeneration'");
      input.assertSession?.();
    });
    return true;
  } catch (error) {
    // A replacement runtime may already own another stage. Never delete its work.
    await withSQLiteWriteTransaction(db, async tx => {
      if (await readMetaValue(tx, 'snapshotGeneration') === generation) {
        await tx.execAsync("DROP TABLE IF EXISTS catalog_snapshot_stage; DELETE FROM catalog_meta WHERE key='snapshotGeneration';");
      }
    }).catch(() => { /* Restart discards abandoned staging. */ });
    throw error;
  }
}

export async function applyCatalogChanges(input: {
  epoch: string;
  schemaVersion: number;
  revision: string;
  changes: CatalogChange[];
  fromRevision?: string;
  assertSession?: () => void;
}) {
  const db = await getCatalogDatabase();
  if (!db) return false;
  await withSQLiteWriteTransaction(db, async (tx) => {
    input.assertSession?.();
    if (input.fromRevision !== undefined && (await readMetaValue(tx, 'epoch') !== input.epoch
      || await readMetaValue(tx, 'revision') !== input.fromRevision)) {
      throw new Error('Локальная версия каталога изменилась во время обновления');
    }
    // FTS5's guid is UNINDEXED. Remove old entries in one scan per group
    // instead of scanning the whole index once for each incoming product.
    const latest = new Map<string, CatalogProduct | null>();
    for (const change of input.changes) {
      const item = change.operation === 'DELETE' ? null : change.item;
      latest.set(item?.guid ?? change.productGuid, item);
    }
    const guids = [...latest.keys()];
    for (let offset = 0; offset < guids.length; offset += 400) {
      const batch = guids.slice(offset, offset + 400);
      await tx.runAsync(`DELETE FROM catalog_products_fts WHERE guid IN (${batch.map(() => '?').join(',')})`, batch);
    }
    await withCatalogStatements(tx, async (statements) => {
      for (const [guid, item] of latest) {
        if (item) await upsertProduct(statements.upsert, statements.insertFts, item);
        else await statements.deleteProduct.executeAsync([guid]);
      }
    });
    const count = await tx.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM catalog_products');
    await setMeta(tx, 'epoch', input.epoch);
    await setMeta(tx, 'schemaVersion', input.schemaVersion);
    await setMeta(tx, 'revision', input.revision);
    await setMeta(tx, 'productCount', Number(count?.count || 0));
    await setMeta(tx, 'lastSyncedAt', new Date().toISOString());
    input.assertSession?.();
  });
  return true;
}

type ProductRow = {
  guid: string;
  name: string;
  code: string | null;
  article: string | null;
  sku: string | null;
  is_weight: number;
  base_unit_json: string | null;
  packages_json: string;
  image_hash: string | null;
};

function rowToProduct(row: ProductRow): ClientOrderProduct {
  return {
    guid: row.guid,
    name: row.name,
    code: row.code,
    article: row.article,
    sku: row.sku,
    isWeight: row.is_weight === 1,
    baseUnit: parseJson(row.base_unit_json, null),
    packages: parseJson(row.packages_json, []),
    imageHash: row.image_hash,
    basePrice: null,
    receiptPrice: null,
    stock: null,
  };
}

function buildFtsQuery(search: string) {
  const tokens = search
    .normalize('NFKC')
    .toLocaleLowerCase('ru')
    .replace(/[^\p{L}\p{N}_-]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 8);
  return tokens.map((token) => `"${token.replace(/"/g, '""')}"*`).join(' AND ');
}

export type CatalogCommercialContext = {
  historyUserId?: string;
  historyFetchedAt?: string;
  counterpartyGuid?: string;
  purchasedOnly?: boolean;
  priceTypeGuid?: string;
  warehouseGuid?: string;
  organizationGuid?: string;
  inStockOnly?: boolean;
};

// The same effective price must drive both sorting and the displayed value.
const OFFLINE_PRICE_ORDER = 'priority DESC, source_updated_at DESC, item_key';

function offlineStockScope(userId: string, context: CatalogCommercialContext) {
  const clauses = ['user_id = ?'];
  const args: string[] = [userId];
  if (context.warehouseGuid) {
    clauses.push('warehouse_guid = ?');
    args.push(context.warehouseGuid);
  }
  if (context.organizationGuid) {
    clauses.push('(organization_guid = ? OR organization_guid IS NULL)');
    args.push(context.organizationGuid);
  }
  return {
    where: clauses.join(' AND '), args,
    group: context.organizationGuid ? 'product_guid, organization_guid' : 'product_guid',
    // An exact organization's zero balance overrides the warehouse-wide fallback.
    order: context.organizationGuid ? 'CASE WHEN organization_guid = ? THEN 0 ELSE 1 END' : 'product_guid',
    orderArgs: context.organizationGuid ? [context.organizationGuid] : [],
  };
}

function availableStockQuery(userId: string, context: CatalogCommercialContext) {
  const scope = offlineStockScope(userId, context);
  const total = (table: string, column: string) => `COALESCE((
    SELECT SUM(${column}) FROM ${table}
    WHERE ${scope.where} AND product_guid = p.guid
    GROUP BY ${scope.group} ORDER BY ${scope.order} LIMIT 1
  ), 0)`;
  return {
    sql: `MAX(MIN(${total('offline_stock', 'quantity')}, ${total('offline_stock', 'free_available')} + MAX(${total('offline_manager_stock', 'reserved')}, 0)), 0)`,
    args: [...scope.args, ...scope.orderArgs, ...scope.args, ...scope.orderArgs, ...scope.args, ...scope.orderArgs],
  };
}

async function loadOfflineStockByProduct(
  db: SQLite.SQLiteDatabase,
  userId: string,
  productGuids: string[],
  context: CatalogCommercialContext
) {
  if (!productGuids.length) return new Map<string, any>();
  const placeholders = productGuids.map(() => '?').join(',');
  const scope = offlineStockScope(userId, context);
  const stockArgs = [...scope.args, ...productGuids, ...scope.orderArgs];
  const stocks = await db.getAllAsync<any>(`
    SELECT product_guid, organization_guid,
           SUM(quantity) AS quantity, SUM(free_available) AS free_available,
           MAX(receipt_price) AS receipt_price
    FROM offline_stock
    WHERE ${scope.where} AND product_guid IN (${placeholders})
    GROUP BY ${scope.group}
    ORDER BY product_guid, ${scope.order}
  `, ...stockArgs);
  const reserves = await db.getAllAsync<any>(`
    SELECT product_guid, organization_guid, SUM(reserved) AS own_reserve
    FROM offline_manager_stock
    WHERE ${scope.where} AND product_guid IN (${placeholders})
    GROUP BY ${scope.group}
    ORDER BY product_guid, ${scope.order}
  `, ...stockArgs);
  const stockByProduct = new Map<string, any>();
  stocks.forEach((item) => {
    if (!stockByProduct.has(item.product_guid)) stockByProduct.set(item.product_guid, item);
  });
  const reserveByProduct = new Map<string, number>();
  reserves.forEach((item) => {
    if (!reserveByProduct.has(item.product_guid)) {
      reserveByProduct.set(item.product_guid, Number(item.own_reserve || 0));
    }
  });
  productGuids.forEach((guid) => {
    const stock = stockByProduct.get(guid) ?? {};
    const freeAvailable = Number(stock.free_available || 0);
    const ownReserve = reserveByProduct.get(guid) ?? 0;
    stockByProduct.set(guid, {
      ...stock,
      quantity: Number(stock.quantity || 0),
      free_available: Math.max(freeAvailable, 0),
      own_reserve: ownReserve,
      available: Math.max(Math.min(Number(stock.quantity || 0), freeAvailable + Math.max(ownReserve, 0)), 0),
    });
  });
  return stockByProduct;
}

export async function searchCatalogProducts(
  search: string,
  limit: number,
  offset: number,
  context: CatalogCommercialContext = {}
): Promise<CatalogSearchResult | null> {
  const db = await getCatalogDatabase();
  if (!db) return null;
  const meta = await readCatalogMeta();
  if (!meta.epoch || meta.productCount <= 0) return null;
  const activeUserId = await readMetaValue(db, 'offlineActiveUserId');
  const filterStock = !!context.inStockOnly && !!context.warehouseGuid;
  // Do not combine the new user's history with the previous user's prices or
  // personal reserves while the account's offline datasets are switching.
  if (context.historyUserId && activeUserId && activeUserId !== context.historyUserId) return null;
  const historyScope = [context.historyUserId || '', context.organizationGuid || '', context.counterpartyGuid || ''];
  if (context.purchasedOnly) {
    if (historyScope.some(value => !value)) return null;
    const history = await db.getFirstAsync<{ metadata_json: string }>(
      'SELECT metadata_json FROM customer_purchase_snapshots WHERE user_id = ? AND organization_guid = ? AND counterparty_guid = ?', ...historyScope
    );
    if (!history || (context.historyFetchedAt && parseJson<any>(history.metadata_json, {}).fetchedAt !== context.historyFetchedAt)) return null;
  }
  const requiredDatasets = [
    ...(context.priceTypeGuid ? ['selling-prices'] : []),
    ...(filterStock ? ['stock', 'manager-stock'] : []),
  ];
  if (requiredDatasets.length) {
    if (!activeUserId) return null;
    const ready = await db.getAllAsync<{ entity: string }>(`
      SELECT entity FROM offline_dataset_meta
      WHERE user_id = ? AND entity IN (${requiredDatasets.map(() => '?').join(',')})
    `, activeUserId, ...requiredDatasets);
    // A downloaded catalog without commercial data must not replace a valid
    // online result with missing prices or an apparently empty warehouse.
    if (ready.length !== requiredDatasets.length) return null;
  }
  const pageSize = Math.max(1, Math.min(100, limit));
  const fetchSize = pageSize + 1;
  const fts = buildFtsQuery(search);
  const args: (string | number)[] = [];
  let pricePriority = '1';
  if (activeUserId && context.priceTypeGuid) {
    pricePriority = `CASE WHEN (
      SELECT price FROM offline_selling_prices
      WHERE user_id = ? AND product_guid = p.guid AND price_type_guid = ?
      ORDER BY ${OFFLINE_PRICE_ORDER} LIMIT 1
    ) > 0 THEN 0 ELSE 1 END`;
    args.push(activeUserId, context.priceTypeGuid);
  }
  const conditions = ['p.is_active = 1'];
  if (context.purchasedOnly) {
    conditions.push(`EXISTS (SELECT 1 FROM customer_purchases h WHERE h.user_id = ?
      AND h.organization_guid = ? AND h.counterparty_guid = ? AND h.product_guid = p.guid)`);
    args.push(...historyScope);
  }
  if (fts) {
    conditions.push('catalog_products_fts MATCH ?');
    args.push(fts);
  }
  if (filterStock && activeUserId) {
    const stock = availableStockQuery(activeUserId, context);
    conditions.push(`(${stock.sql}) > 0`);
    args.push(...stock.args);
  }
  // Filter and rank the entire matching set BEFORE LIMIT/OFFSET. Filtering or
  // sorting only a hydrated page skips products and can stop infinite scrolling.
  const rows = await db.getAllAsync<ProductRow>(`
    SELECT p.guid, p.name, p.code, p.article, p.sku, p.is_weight,
           p.base_unit_json, p.packages_json, p.image_hash,
           ${pricePriority} AS price_priority
    FROM ${fts ? 'catalog_products_fts f JOIN catalog_products p ON p.guid = f.guid' : 'catalog_products p'}
    WHERE ${conditions.join(' AND ')}
    ORDER BY ${fts ? 'bm25(catalog_products_fts), ' : ''}price_priority, p.name COLLATE NOCASE, p.guid
    LIMIT ? OFFSET ?
  `, ...args, fetchSize, Math.max(0, offset));
  const hasMore = rows.length > pageSize;
  const page = hasMore ? rows.slice(0, pageSize) : rows;
  const commercialByProduct = new Map<string, {
    basePrice: number | null;
    receiptPrice: number | null;
    currency: string | null;
    priceType: { guid: string; name: string } | null;
    stock: ClientOrderProduct['stock'];
  }>();
  if (activeUserId && page.length) {
    const placeholders = page.map(() => '?').join(',');
    const guids = page.map((row) => row.guid);
    const prices = context.priceTypeGuid
      ? await db.getAllAsync<any>(`
          SELECT product_guid, price, currency, price_type_guid
          FROM offline_selling_prices
          WHERE user_id = ? AND price_type_guid = ? AND product_guid IN (${placeholders})
          ORDER BY ${OFFLINE_PRICE_ORDER}
        `, activeUserId, context.priceTypeGuid, ...guids)
      : [];
    const priceByProduct = new Map<string, any>();
    prices.forEach((item) => { if (!priceByProduct.has(item.product_guid)) priceByProduct.set(item.product_guid, item); });
    const stockByProduct = await loadOfflineStockByProduct(db, activeUserId, guids, context);
    let priceTypeName = context.priceTypeGuid || '';
    if (context.priceTypeGuid) {
      const row = await db.getFirstAsync<{ payload_json: string }>(
        "SELECT payload_json FROM offline_entities WHERE user_id = ? AND entity = 'price-types' AND item_key = ?",
        activeUserId,
        context.priceTypeGuid
      );
      priceTypeName = parseJson<any>(row?.payload_json, {}).name || context.priceTypeGuid;
    }
    guids.forEach((guid) => {
      const price = priceByProduct.get(guid);
      const stock = stockByProduct.get(guid);
      commercialByProduct.set(guid, {
        basePrice: price ? Number(price.price) : null,
        receiptPrice: stock?.receipt_price == null ? null : Number(stock.receipt_price),
        currency: price?.currency ?? null,
        priceType: price ? { guid: price.price_type_guid, name: priceTypeName } : null,
        stock: stock ? {
          quantity: Number(stock.quantity || 0),
          freeAvailable: Number(stock.free_available || 0),
          myReserved: Number(stock.own_reserve || 0),
          available: Number(stock.available || 0),
        } : { quantity: 0, freeAvailable: 0, myReserved: 0, available: 0 },
      });
    });
  }
  return {
    items: page.map((row) => ({ ...rowToProduct(row), ...(commercialByProduct.get(row.guid) ?? {}) })),
    total: Math.max(0, offset) + page.length + (hasMore ? 1 : 0),
    hasMore,
  };
}

export async function getCatalogProductsByGuids(
  productGuids: string[],
  context: CatalogCommercialContext = {}
): Promise<ClientOrderProduct[]> {
  const db = await getCatalogDatabase();
  if (!db || !productGuids.length) return [];
  const guids = [...new Set(productGuids)];
  const placeholders = guids.map(() => '?').join(',');
  const rows = await db.getAllAsync<ProductRow>(`
    SELECT guid, name, code, article, sku, is_weight, base_unit_json, packages_json, image_hash
    FROM catalog_products
    WHERE is_active = 1 AND guid IN (${placeholders})
  `, ...guids);
  const activeUserId = await readMetaValue(db, 'offlineActiveUserId');
  if (!activeUserId) return rows.map(rowToProduct);
  const prices = context.priceTypeGuid
    ? await db.getAllAsync<any>(`
        SELECT product_guid, price, currency, price_type_guid
        FROM offline_selling_prices
        WHERE user_id = ? AND price_type_guid = ? AND product_guid IN (${placeholders})
        ORDER BY ${OFFLINE_PRICE_ORDER}
      `, activeUserId, context.priceTypeGuid, ...guids)
    : [];
  const priceByProduct = new Map<string, any>();
  prices.forEach((item) => { if (!priceByProduct.has(item.product_guid)) priceByProduct.set(item.product_guid, item); });
  const stockByProduct = await loadOfflineStockByProduct(db, activeUserId, guids, context);
  const byGuid = new Map(rows.map((row) => [row.guid, row]));
  return guids.flatMap((guid) => {
    const row = byGuid.get(guid);
    if (!row) return [];
    const price = priceByProduct.get(guid);
    const stock = stockByProduct.get(guid);
    return [{
      ...rowToProduct(row),
      basePrice: price ? Number(price.price) : null,
      receiptPrice: stock?.receipt_price == null ? null : Number(stock.receipt_price),
      currency: price?.currency ?? null,
      priceType: price ? { guid: price.price_type_guid, name: price.price_type_guid } : null,
      stock: stock ? {
        quantity: Number(stock.quantity || 0),
        freeAvailable: Number(stock.free_available || 0),
        myReserved: Number(stock.own_reserve || 0),
        available: Number(stock.available || 0),
      } : { quantity: 0, freeAvailable: 0, myReserved: 0, available: 0 },
    }];
  });
}
