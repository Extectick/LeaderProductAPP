import { measureOrderDraftRead } from '@/src/shared/monitoring/orderPerformance';
import { emitOrderOutboxChange } from './orderOutboxEvents';
import { ORDER_API_SCOPE, legacyOrderApiScope, localOrderApiScope, initializeOrderApiScope } from './orderOutboxScope';
import { directoryRows, distanceToAddress, type OfflineDirectoryMode } from './offlineDirectorySearch';
import { customerEntities, customerKey } from '@/src/features/productCatalog/data/offlineSearchSql';
import type { SQLiteDatabase } from 'expo-sqlite';
import { getCatalogDatabase } from '@/src/features/productCatalog/data/catalogDatabase';
import { withSQLiteWriteTransaction } from '@/src/shared/storage/sqliteWriteQueue';
import type { ClientOrderDeliveryAddressOption } from '@/utils/clientOrdersService';

export const OFFLINE_ENTITIES = [
  'organizations',
  'warehouses',
  'counterparties',
  'agreements',
  'contracts',
  'delivery-addresses',
  'price-types',
  'order-options',
  'selling-prices',
  'stock',
  'manager-stock',
] as const;

export type OfflineEntity = typeof OFFLINE_ENTITIES[number];
export type OfflineDraftStatus =
  | 'ON_DEVICE'
  | 'READY_TO_SEND'
  | 'PRICE_REVIEW'
  | 'NEEDS_EDIT'
  | 'SENDING'
  | 'API_ACCEPTED'
  | 'SEND_ERROR';

export type StoredOfflineDraft = {
  id: string;
  clientOrderId: string;
  clientRevision: number;
  status: OfflineDraftStatus;
  intent: 'SAVE' | 'SUBMIT';
  serverGuid: string | null;
  serverRevision: number | null;
  order: any;
  payload: any;
  createdAt: string;
  updatedAt: string;
  lastSendError: string | null;
};

export type OfflineDatasetMeta = {
  entity: OfflineEntity;
  epoch: string;
  revision: string;
  schemaVersion: number;
  itemCount: number;
  lastSourceUpdateAt: string | null;
  lastSyncedAt: string | null;
};

const text = (value: unknown) => value === null || value === undefined ? null : String(value);
const number = (value: unknown, fallback = 0) => {
  const result = Number(value);
  return Number.isFinite(result) ? result : fallback;
};

function nestedGuid(item: any, field: string, fallback?: string) {
  return text(item?.[field]?.guid ?? item?.[fallback ?? `${field}Guid`]);
}

export function offlineItemKey(entity: OfflineEntity, item: any) {
  // One partner address may be selectable for more than one counterparty.
  if (entity === 'delivery-addresses') return JSON.stringify([nestedGuid(item, 'counterparty') ?? '', item?.guid ?? '']);
  if (entity === 'selling-prices') return text(item?.syncKey) || '';
  if (entity === 'manager-stock') return text(item?.syncKey) || '';
  if (entity === 'stock') {
    return `${nestedGuid(item, 'product') ?? ''}|${nestedGuid(item, 'warehouse') ?? ''}|${nestedGuid(item, 'organization') ?? ''}|${text(item?.seriesGuid) ?? ''}`;
  }
  return text(item?.guid) || '';
}

async function setMeta(db: SQLiteDatabase, userId: string, meta: OfflineDatasetMeta) {
  await db.runAsync(`
    INSERT INTO offline_dataset_meta(
      user_id, entity, epoch, revision, schema_version, item_count,
      last_source_update_at, last_synced_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, entity) DO UPDATE SET
      epoch=excluded.epoch,
      revision=excluded.revision,
      schema_version=excluded.schema_version,
      item_count=excluded.item_count,
      last_source_update_at=excluded.last_source_update_at,
      last_synced_at=excluded.last_synced_at
  `, userId, meta.entity, meta.epoch, meta.revision, meta.schemaVersion, meta.itemCount,
  meta.lastSourceUpdateAt, meta.lastSyncedAt);
}

async function upsertEntityItem(db: SQLiteDatabase, userId: string, entity: OfflineEntity, item: any) {
  const itemKey = offlineItemKey(entity, item);
  if (!itemKey) return;
  await db.runAsync(`
    INSERT INTO offline_entities(user_id, entity, item_key, payload_json, source_updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(user_id, entity, item_key) DO UPDATE SET
      payload_json=excluded.payload_json,
      source_updated_at=excluded.source_updated_at
  `, userId, entity, itemKey, JSON.stringify(item), text(item?.sourceUpdatedAt));

  if (entity === 'selling-prices') {
    await db.runAsync(`
      INSERT INTO offline_selling_prices(
        user_id, item_key, product_guid, price_type_guid, price, currency,
        package_guid, min_qty, priority, source_updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, item_key) DO UPDATE SET
        product_guid=excluded.product_guid,
        price_type_guid=excluded.price_type_guid,
        price=excluded.price,
        currency=excluded.currency,
        package_guid=excluded.package_guid,
        min_qty=excluded.min_qty,
        priority=excluded.priority,
        source_updated_at=excluded.source_updated_at
    `, userId, itemKey, nestedGuid(item, 'product'), nestedGuid(item, 'priceType'), number(item?.price),
    text(item?.currency), text(item?.packageGuid), item?.minQty == null ? null : number(item.minQty),
    number(item?.priority), text(item?.sourceUpdatedAt));
  }

  if (entity === 'stock') {
    await db.runAsync(`
      INSERT INTO offline_stock(
        user_id, item_key, product_guid, warehouse_guid, organization_guid,
        quantity, free_available, own_reserve, available, receipt_price, source_updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, item_key) DO UPDATE SET
        product_guid=excluded.product_guid,
        warehouse_guid=excluded.warehouse_guid,
        organization_guid=excluded.organization_guid,
        quantity=excluded.quantity,
        free_available=excluded.free_available,
        own_reserve=excluded.own_reserve,
        available=excluded.available,
        receipt_price=excluded.receipt_price,
        source_updated_at=excluded.source_updated_at
    `, userId, itemKey, nestedGuid(item, 'product'), nestedGuid(item, 'warehouse'), nestedGuid(item, 'organization'),
    // Signed balance is stored in the existing column; no SQLite schema migration.
    number(item?.quantity), number(item?.freeAvailableRaw ?? item?.freeAvailable), number(item?.ownReserve), number(item?.available),
    item?.receiptPrice == null ? null : number(item.receiptPrice), text(item?.sourceUpdatedAt ?? item?.updatedAt));
  }

  if (entity === 'manager-stock') {
    await db.runAsync(`
      INSERT INTO offline_manager_stock(
        user_id, item_key, product_guid, warehouse_guid, organization_guid, reserved, source_updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, item_key) DO UPDATE SET
        product_guid=excluded.product_guid,
        warehouse_guid=excluded.warehouse_guid,
        organization_guid=excluded.organization_guid,
        reserved=excluded.reserved,
        source_updated_at=excluded.source_updated_at
    `, userId, itemKey, nestedGuid(item, 'product'), nestedGuid(item, 'warehouse'), nestedGuid(item, 'organization'),
    number(item?.reserved), text(item?.sourceUpdatedAt));
  }
}

async function deleteEntityItem(db: SQLiteDatabase, userId: string, entity: OfflineEntity, itemKey: string) {
  await db.runAsync('DELETE FROM offline_entities WHERE user_id = ? AND entity = ? AND item_key = ?', userId, entity, itemKey);
  if (entity === 'selling-prices') {
    await db.runAsync('DELETE FROM offline_selling_prices WHERE user_id = ? AND item_key = ?', userId, itemKey);
  } else if (entity === 'stock') {
    await db.runAsync('DELETE FROM offline_stock WHERE user_id = ? AND item_key = ?', userId, itemKey);
  } else if (entity === 'manager-stock') {
    await db.runAsync('DELETE FROM offline_manager_stock WHERE user_id = ? AND item_key = ?', userId, itemKey);
  }
}

export async function replaceOfflineEntity(
  userId: string,
  meta: OfflineDatasetMeta,
  items: any[]
) {
  const db = await getCatalogDatabase();
  if (!db) return false;
  await withSQLiteWriteTransaction(db, async (tx) => {
    await tx.runAsync('DELETE FROM offline_entities WHERE user_id = ? AND entity = ?', userId, meta.entity);
    if (meta.entity === 'selling-prices') {
      await tx.runAsync('DELETE FROM offline_selling_prices WHERE user_id = ?', userId);
    } else if (meta.entity === 'stock') {
      await tx.runAsync('DELETE FROM offline_stock WHERE user_id = ?', userId);
    } else if (meta.entity === 'manager-stock') {
      await tx.runAsync('DELETE FROM offline_manager_stock WHERE user_id = ?', userId);
    }
    for (const item of items) await upsertEntityItem(tx, userId, meta.entity, item);
    await setMeta(tx, userId, { ...meta, itemCount: items.length, lastSyncedAt: new Date().toISOString() });
    await tx.runAsync(
      `INSERT INTO catalog_meta(key, value) VALUES ('offlineActiveUserId', ?)
       ON CONFLICT(key) DO UPDATE SET value=excluded.value`,
      userId
    );
  });
  return true;
}

function snapshotUserId(userId: string, entity: OfflineEntity) {
  return `${userId}::offline-snapshot::${entity}`;
}

async function clearEntityRows(db: SQLiteDatabase, userId: string, entity: OfflineEntity) {
  await db.runAsync('DELETE FROM offline_entities WHERE user_id = ? AND entity = ?', userId, entity);
  if (entity === 'selling-prices') {
    await db.runAsync('DELETE FROM offline_selling_prices WHERE user_id = ?', userId);
  } else if (entity === 'stock') {
    await db.runAsync('DELETE FROM offline_stock WHERE user_id = ?', userId);
  } else if (entity === 'manager-stock') {
    await db.runAsync('DELETE FROM offline_manager_stock WHERE user_id = ?', userId);
  }
}

export async function beginOfflineEntitySnapshot(userId: string, entity: OfflineEntity) {
  const db = await getCatalogDatabase();
  if (!db) return null;
  const stagingUserId = snapshotUserId(userId, entity);
  await withSQLiteWriteTransaction(db, async (tx) => {
    await clearEntityRows(tx, stagingUserId, entity);
  });
  return stagingUserId;
}

export async function appendOfflineEntitySnapshot(
  stagingUserId: string,
  entity: OfflineEntity,
  items: any[]
) {
  const db = await getCatalogDatabase();
  if (!db) return false;
  // Staged rows are invisible until commit. Yield the shared SQLite writer
  // between chunks so a draft checkpoint needn't queue behind a whole page.
  const chunkSize = 50;
  for (let offset = 0; offset < items.length; offset += chunkSize) {
    await withSQLiteWriteTransaction(db, async tx => {
      for (const item of items.slice(offset, offset + chunkSize)) await upsertEntityItem(tx, stagingUserId, entity, item);
    });
  }
  return true;
}

export async function abortOfflineEntitySnapshot(userId: string, entity: OfflineEntity) {
  const db = await getCatalogDatabase();
  if (!db) return false;
  await withSQLiteWriteTransaction(db, async (tx) => {
    await clearEntityRows(tx, snapshotUserId(userId, entity), entity);
  });
  return true;
}

export async function commitOfflineEntitySnapshot(
  userId: string,
  meta: OfflineDatasetMeta
) {
  const db = await getCatalogDatabase();
  if (!db) return false;
  const stagingUserId = snapshotUserId(userId, meta.entity);
  await withSQLiteWriteTransaction(db, async (tx) => {
    const staged = await tx.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) AS count FROM offline_entities WHERE user_id = ? AND entity = ?',
      stagingUserId,
      meta.entity
    );
    await clearEntityRows(tx, userId, meta.entity);
    await tx.runAsync(
      'UPDATE offline_entities SET user_id = ? WHERE user_id = ? AND entity = ?',
      userId,
      stagingUserId,
      meta.entity
    );
    if (meta.entity === 'selling-prices') {
      await tx.runAsync('UPDATE offline_selling_prices SET user_id = ? WHERE user_id = ?', userId, stagingUserId);
    } else if (meta.entity === 'stock') {
      await tx.runAsync('UPDATE offline_stock SET user_id = ? WHERE user_id = ?', userId, stagingUserId);
    } else if (meta.entity === 'manager-stock') {
      await tx.runAsync('UPDATE offline_manager_stock SET user_id = ? WHERE user_id = ?', userId, stagingUserId);
    }
    await setMeta(tx, userId, {
      ...meta,
      itemCount: number(staged?.count),
      lastSyncedAt: new Date().toISOString(),
    });
    await tx.runAsync(
      `INSERT INTO catalog_meta(key, value) VALUES ('offlineActiveUserId', ?)
       ON CONFLICT(key) DO UPDATE SET value=excluded.value`,
      userId
    );
  });
  return true;
}

export async function applyOfflineChanges(
  userId: string,
  meta: OfflineDatasetMeta,
  changes: Array<{ itemKey: string; operation: 'UPSERT' | 'DELETE'; item: any | null }>
) {
  const db = await getCatalogDatabase();
  if (!db) return false;
  await withSQLiteWriteTransaction(db, async (tx) => {
    for (const change of changes) {
      if (change.operation === 'DELETE' || !change.item) {
        await deleteEntityItem(tx, userId, meta.entity, change.itemKey);
      } else {
        await upsertEntityItem(tx, userId, meta.entity, change.item);
      }
    }
    const row = await tx.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) AS count FROM offline_entities WHERE user_id = ? AND entity = ?',
      userId,
      meta.entity
    );
    await setMeta(tx, userId, { ...meta, itemCount: number(row?.count), lastSyncedAt: new Date().toISOString() });
  });
  return true;
}

export async function applyConfirmedOfflineDeliveryAddress(userId: string, change: {
  counterpartyGuid: string;
  previousId?: string;
  address?: ClientOrderDeliveryAddressOption;
}) {
  const db = await getCatalogDatabase();
  if (!db) return;
  const entity = 'delivery-addresses';
  await withSQLiteWriteTransaction(db, async tx => {
    if (!await tx.getFirstAsync('SELECT 1 FROM offline_dataset_meta WHERE user_id = ? AND entity = ?', userId, entity)) return;
    const rows = await tx.getAllAsync<{ item_key: string; payload_json: string }>(`
      SELECT item_key, payload_json FROM offline_entities
      WHERE user_id = ? AND entity = ?
        AND COALESCE(json_extract(payload_json, '$.counterparty.guid'), json_extract(payload_json, '$.counterpartyGuid')) = ?
        AND (
          json_extract(payload_json, '$.guid') IN (?, ?)
          OR json_extract(payload_json, '$.addressId') IN (?, ?)
        )
    `, userId, entity, change.counterpartyGuid, change.previousId ?? '', change.address?.guid ?? '',
    change.previousId ?? '', change.address?.addressId ?? '');
    if (change.address && rows.some(row => {
      const stored = JSON.parse(row.payload_json) as ClientOrderDeliveryAddressOption;
      return (stored.version ?? 0) > (change.address?.version ?? 0);
    })) return;
    for (const row of rows) await deleteEntityItem(tx, userId, entity, row.item_key);
    if (change.address) {
      await upsertEntityItem(tx, userId, entity, {
        ...change.address, counterpartyGuid: change.counterpartyGuid, canManage: false,
      });
    }
    // The normal offline feed still owns dataset revision and coverage.
  });
}

export async function refreshOfflineDatasetMeta(userId: string, meta: OfflineDatasetMeta) {
  const db = await getCatalogDatabase();
  if (!db) throw new Error('SQLite unavailable while refreshing offline metadata');
  await withSQLiteWriteTransaction(db, tx => setMeta(tx, userId, meta));
}

export async function readOfflineDatasetMeta(userId: string, entity: OfflineEntity) {
  const db = await getCatalogDatabase();
  if (!db) return null;
  const row = await db.getFirstAsync<any>(
    'SELECT * FROM offline_dataset_meta WHERE user_id = ? AND entity = ?', userId, entity
  );
  if (!row) return null;
  // An older APK may have downloaded schema v2 while still keying by guid only.
  // Force a complete refresh after OTA, but retain the usable cached addresses
  // until that refresh commits successfully.
  const legacyAddressKey = entity === 'delivery-addresses' && await db.getFirstAsync<{ item_key: string }>(
    "SELECT item_key FROM offline_entities WHERE user_id = ? AND entity = ? AND item_key NOT LIKE '[%' LIMIT 1",
    userId, entity
  );
  return {
    entity,
    epoch: row.epoch,
    revision: row.revision,
    schemaVersion: legacyAddressKey ? 0 : number(row.schema_version),
    itemCount: number(row.item_count),
    lastSourceUpdateAt: row.last_source_update_at,
    lastSyncedAt: row.last_synced_at,
  } satisfies OfflineDatasetMeta;
}

type OfflineEntityFilter = { itemKey: string } | { counterpartyGuid: string };

/** One scoped page crosses the SQLite bridge, even for a catalog with thousands of customers. */
export async function readOfflineCustomerPage<T>(userId: number, search: string, limit: number, offset: number, signal?: AbortSignal, organizationGuid?: string,
  searchMode: OfflineDirectoryMode = 'counterparties') {
  if (signal?.aborted) return null;
  const db = await getCatalogDatabase();
  if (!db || signal?.aborted) return null;
  const page = await directoryRows(db,String(userId),search,limit,offset,organizationGuid,searchMode,signal);
  if (!page?.rows.length || signal?.aborted) return null;
  const {rows,point} = page;
  return {
    total: Number(rows[0].total),
    items: rows.flatMap(row => {
      if (!row.payload_json) return [];
      const item = JSON.parse(row.payload_json);
      if (row.address_json) {
        item.deliveryAddress = {...JSON.parse(row.address_json),counterpartyGuid:item.guid,canManage:false};
        if (point) item.distanceMeters = distanceToAddress(point,item.deliveryAddress.latitude,item.deliveryAddress.longitude);
      }
      return [item as T];
    }),
  };
}

export async function readOfflineEntityItems<T = any>(userId: string, entity: OfflineEntity, filter?: OfflineEntityFilter): Promise<T[]> {
  const db = await getCatalogDatabase();
  if (!db) return [];
  let condition = '';
  const values: string[] = [userId, entity];
  if (filter && 'itemKey' in filter) {
    condition = 'AND item_key = ?';
    values.push(filter.itemKey);
  } else if (filter?.counterpartyGuid) {
    // Generic agreements may still be selected through a customer's source defaults.
    condition = `AND ${customerEntities} AND ${customerKey} ${entity === 'agreements' ? "IN (?, '')" : '= ?'}`;
    values.push(filter.counterpartyGuid);
  }
  const rows = await db.getAllAsync<{ payload_json: string }>(
    `SELECT payload_json FROM offline_entities WHERE user_id = ? AND entity = ? ${condition} ORDER BY item_key`,
    ...values
  );
  return rows.flatMap((row) => {
    try { return [JSON.parse(row.payload_json) as T]; } catch { return []; }
  });
}

export async function readActiveOfflineEntityItems<T = any>(entity: OfflineEntity, expectedUserId?: string | number, filter?: OfflineEntityFilter): Promise<T[]> {
  const db = await getCatalogDatabase();
  if (!db) return [];
  const active = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM catalog_meta WHERE key = 'offlineActiveUserId'"
  );
  if (!active?.value || (expectedUserId !== undefined && active.value !== String(expectedUserId))) return [];
  const items = await readOfflineEntityItems<T>(active.value, entity, filter);
  const current = await db.getFirstAsync<{value: string}>("SELECT value FROM catalog_meta WHERE key = 'offlineActiveUserId'");
  return current?.value === active.value ? items : [];
}

export async function hasActiveOfflineEntity(entity: OfflineEntity, expectedUserId?: string | number) {
  const db = await getCatalogDatabase();
  if (!db) return false;
  const active = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM catalog_meta WHERE key = 'offlineActiveUserId'"
  );
  if (!active?.value || (expectedUserId !== undefined && active.value !== String(expectedUserId))) return false;
  const meta = await db.getFirstAsync<{ entity: string }>(
    'SELECT entity FROM offline_dataset_meta WHERE user_id = ? AND entity = ?',
    active.value,
    entity
  );
  return !!meta;
}

export async function isOfflineDataReady(userId: string) {
  const db = await getCatalogDatabase();
  if (!db) return false;
  // Only sync needs legacy address key detection. Readiness requires the
  // presence of all datasets and non-empty core directories in one snapshot.
  const row = await db.getFirstAsync<{ datasets: number; populated: number; productCount: string | null }>(
    `SELECT COUNT(*) AS datasets,
            COUNT(CASE WHEN entity IN ('organizations','warehouses') AND item_count > 0 THEN 1 END) AS populated,
            (SELECT value FROM catalog_meta WHERE key = 'productCount') AS productCount
       FROM offline_dataset_meta
      WHERE user_id = ? AND entity IN (${OFFLINE_ENTITIES.map(() => '?').join(',')})`,
    userId, ...OFFLINE_ENTITIES
  );
  return row?.datasets === OFFLINE_ENTITIES.length && row.populated === 2 && number(row.productCount) > 0;
}

// One timestamp for a completely checked local dataset, not a partially loaded page.
export async function readOfflineDataSyncTime(userId: string) {
  const db = await getCatalogDatabase();
  if (!db) return null;
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM catalog_meta WHERE key = ?', `offlineLastSyncedAt:${userId}`
  );
  return row?.value ?? null;
}

export async function markOfflineDataSynced(userId: string) {
  const db = await getCatalogDatabase();
  if (!db) return false;
  await withSQLiteWriteTransaction(db, async (tx) => {
    await tx.runAsync(
      'INSERT INTO catalog_meta(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
      `offlineLastSyncedAt:${userId}`, new Date().toISOString()
    );
  });
  return true;
}

export type DraftStamp = Pick<StoredOfflineDraft, 'id' | 'clientOrderId' | 'clientRevision' | 'updatedAt' | 'status'>;

/** Lightweight inventory used to notice writes by a background JS runtime. */
export async function readOfflineDraftStamps(userId: string): Promise<DraftStamp[]> {
  const db = await getCatalogDatabase();
  if (!db) throw new Error('SQLite draft storage is unavailable');
  return db.getAllAsync<DraftStamp>(`SELECT id, client_order_id AS clientOrderId, client_revision AS clientRevision,
    updated_at AS updatedAt, status FROM offline_drafts WHERE user_id=?`, userId);
}

export async function readOfflineDrafts(userId: string, ids?: readonly string[], signal?: AbortSignal): Promise<StoredOfflineDraft[]> {
  return measureOrderDraftRead(userId, ids ? 'draft_read_changed' : 'draft_read_all', () => loadOfflineDrafts(userId, ids, signal));
}

async function loadOfflineDrafts(userId: string, ids?: readonly string[], signal?: AbortSignal): Promise<StoredOfflineDraft[]> {
  const db = await getCatalogDatabase();
  if (!db) throw new Error('SQLite draft storage is unavailable');
  if (signal?.aborted) throw new Error('Draft read cancelled');
  // SQLite evaluates the uncorrelated lookup once per statement, alongside the draft rows.
  const selectDrafts = `SELECT offline_drafts.*,
    (SELECT value FROM catalog_meta WHERE key='offlineDraftLegacyApiScope') AS legacy_scope
    FROM offline_drafts WHERE user_id=?`;
  const drafts: StoredOfflineDraft[] = [];
  function decode(row: any) {
    // A stopped reader exits the async iterator, finalizing its SQLite statement.
    if (signal?.aborted) throw new Error('Draft read cancelled');
    try {
      const { _deviceApiBaseUrl, ...order } = JSON.parse(row.order_json);
      if (localOrderApiScope({ _deviceApiBaseUrl }, row.legacy_scope ?? ORDER_API_SCOPE) !== ORDER_API_SCOPE) return;
      drafts.push({
        id: row.id,
        clientOrderId: row.client_order_id,
        clientRevision: number(row.client_revision, 1),
        status: row.status,
        intent: row.intent,
        serverGuid: row.server_guid,
        serverRevision: row.server_revision == null ? null : number(row.server_revision),
        order,
        payload: JSON.parse(row.payload_json),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        lastSendError: row.last_send_error,
      });
    } catch { /* Preserve unreadable drafts in SQLite. */ }
  }
  if (ids?.length === 1) {
    const row = await db.getFirstAsync(selectDrafts + ' AND client_order_id=?', userId, ids[0]);
    if (row) decode(row);
  } else if (ids) {
    const unique = [...new Set(ids)];
    for (let offset = 0; offset < unique.length; offset += 400) {
      const batch = unique.slice(offset, offset + 400);
      const sql = `${selectDrafts} AND client_order_id IN (${batch.map(() => '?').join(',')})`;
      for await (const row of db.getEachAsync(sql, userId, ...batch)) decode(row);
    }
  } else {
    // A native cursor transfers one document per turn. Sorting the decoded
    // references also avoids SQLite sorting multi-MB order/payload strings.
    for await (const row of db.getEachAsync(selectDrafts, userId)) decode(row);
    drafts.sort((a, b) => a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0);
  }
  return drafts;
}

export async function canAdoptLegacyOfflineDrafts() {
  const db = await getCatalogDatabase();
  if (!db) return false;
  await initializeOrderApiScope(db);
  return await legacyOrderApiScope(db) === ORDER_API_SCOPE;
}

async function writeDraft(tx: SQLiteDatabase, userId: string, draft: StoredOfflineDraft) {
  const delivery = await tx.getFirstAsync<{ state: string }>(`SELECT state FROM offline_order_deliveries
    WHERE user_id = ? AND client_order_id = ? AND api_scope=? AND state IN ('PENDING','UPLOADING','ACCEPTED') LIMIT 1`, userId, draft.clientOrderId, ORDER_API_SCOPE);
  if (delivery) throw new Error('Этот заказ уже отправляется. Дождитесь подтверждения API. Другие заказы можно редактировать.');
  // The editor's UI guid can still be null while its first save is finishing.
  // The client identity, not the temporary row id, identifies the document.
  const existing = await tx.getFirstAsync<{ id: string; client_revision: number; created_at: string; apiScope: string | null }>(
    `SELECT id, client_revision, created_at, CASE WHEN json_type(order_json,'$._deviceApiBaseUrl')='text'
      THEN json_extract(order_json,'$._deviceApiBaseUrl') END AS apiScope
      FROM offline_drafts WHERE user_id = ? AND client_order_id = ?`,
    userId, draft.clientOrderId
  );
  if (existing && (existing.apiScope ?? await legacyOrderApiScope(tx)) !== ORDER_API_SCOPE) {
    throw new Error('Этот черновик принадлежит другому API. Он сохранён и не будет отправлен сюда.');
  }
  if (existing && existing.client_revision > draft.clientRevision) {
    throw new Error('На устройстве уже сохранена более новая версия заказа. Откройте его заново.');
  }
  const id = existing?.id ?? draft.id;
  await tx.runAsync(`
    INSERT INTO offline_drafts(
      user_id, id, client_order_id, client_revision, status, intent,
      server_guid, server_revision, order_json, payload_json,
      created_at, updated_at, last_send_error
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, id) DO UPDATE SET
      client_order_id=excluded.client_order_id,
      client_revision=excluded.client_revision,
      status=excluded.status,
      intent=excluded.intent,
      server_guid=excluded.server_guid,
      server_revision=excluded.server_revision,
      order_json=excluded.order_json,
      payload_json=excluded.payload_json,
      updated_at=excluded.updated_at,
      last_send_error=excluded.last_send_error
  `, userId, id, draft.clientOrderId, draft.clientRevision, draft.status, draft.intent,
  draft.serverGuid, draft.serverRevision, JSON.stringify({ ...draft.order, _deviceApiBaseUrl: ORDER_API_SCOPE }), JSON.stringify(draft.payload),
  draft.createdAt, draft.updatedAt, draft.lastSendError);
  await tx.runAsync('DELETE FROM offline_draft_lines WHERE user_id = ? AND draft_id = ?', userId, id);
  const items = Array.isArray(draft.payload?.items) ? draft.payload.items : [];
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    await tx.runAsync(`
      INSERT INTO offline_draft_lines(user_id, draft_id, line_guid, product_guid, payload_json)
      VALUES (?, ?, ?, ?, ?)
    `, userId, id, text(item?.lineGuid) || `line-${index}`, text(item?.productGuid) || '', JSON.stringify(item));
  }
  // ON CONFLICT preserves the stored id and creation time. Only the editor
  // that updated a known row with both matching may reuse its in-memory copy.
  return existing?.id === draft.id && existing.created_at === draft.createdAt;
}

/** Persist only the intended changes, never replace another workspace's drafts. */
export async function applyOfflineDraftChanges(
  userId: string,
  upserts: StoredOfflineDraft[],
  removals: Pick<StoredOfflineDraft, 'clientOrderId' | 'clientRevision'>[] = [],
  writer?: symbol,
) {
  const db = await getCatalogDatabase();
  if (!db) throw new Error('SQLite draft storage is unavailable');
  let verifiedWriter = writer;
  await withSQLiteWriteTransaction(db, async (tx) => {
    for (const draft of upserts) {
      if (!await writeDraft(tx, userId, draft)) verifiedWriter = undefined;
    }
    for (const removed of removals) {
      const candidate = await tx.getFirstAsync<{ order_json: string }>(`SELECT order_json FROM offline_drafts WHERE user_id=? AND client_order_id=? AND client_revision=?`,
      userId, removed.clientOrderId, removed.clientRevision);
      if (candidate && localOrderApiScope(JSON.parse(candidate.order_json), await legacyOrderApiScope(tx)) !== ORDER_API_SCOPE) continue;
      const active = await tx.getFirstAsync(`SELECT 1 FROM offline_order_deliveries WHERE user_id = ?
        AND client_order_id = ? AND client_revision = ? AND state IN ('PENDING','UPLOADING','ACCEPTED')`,
      userId, removed.clientOrderId, removed.clientRevision);
      if (active) throw new Error('Этот заказ ещё отправляется. Локальная копия сохранена.');
      const args = [userId, removed.clientOrderId, removed.clientRevision] as const;
      // Exclusive connections do not inherit foreign_keys. Delete lines explicitly,
      // with the same revision guard as the parent, inside the same transaction.
      await tx.runAsync(`DELETE FROM offline_draft_lines WHERE user_id = ? AND draft_id IN (
        SELECT id FROM offline_drafts WHERE user_id = ? AND client_order_id = ? AND client_revision = ?
      )`, userId, ...args);
      await tx.runAsync('DELETE FROM offline_drafts WHERE user_id = ? AND client_order_id = ? AND client_revision = ?', ...args);
    }
  });
  const draftIds = [...new Set([...upserts, ...removals].map(draft => draft.clientOrderId))];
  if (draftIds.length) emitOrderOutboxChange({
    userId, draftIds, ...(verifiedWriter && !removals.length && { writer: verifiedWriter }),
  });
  return true;
}

export async function upsertOfflineDraft(userId: string, draft: StoredOfflineDraft) {
  return applyOfflineDraftChanges(userId, [draft]);
}

export async function deleteOfflineDraft(userId: string, id: string) {
  const db = await getCatalogDatabase();
  if (!db) return false;
  let removedId: string | undefined;
  await withSQLiteWriteTransaction(db, async (tx) => {
    const candidate = await tx.getFirstAsync<{ order_json: string; client_order_id: string }>('SELECT order_json,client_order_id FROM offline_drafts WHERE user_id=? AND id=?', userId, id);
    if (candidate && localOrderApiScope(JSON.parse(candidate.order_json), await legacyOrderApiScope(tx)) !== ORDER_API_SCOPE) throw new Error('Черновик принадлежит другому API.');
    const active = await tx.getFirstAsync(`SELECT 1 FROM offline_order_deliveries x JOIN offline_drafts d
      ON d.user_id=x.user_id AND d.client_order_id=x.client_order_id WHERE d.user_id=? AND d.id=?
      AND x.state IN ('PENDING','UPLOADING','ACCEPTED')`, userId, id);
    if (active) throw new Error('Отправляемый заказ нельзя удалить до подтверждения API.');
    await tx.runAsync('DELETE FROM offline_drafts WHERE user_id = ? AND id = ?', userId, id);
    removedId = candidate?.client_order_id;
  });
  if (removedId) emitOrderOutboxChange({ userId, draftIds: [removedId] });
  return true;
}

export async function replaceOfflineDrafts(userId: string, drafts: StoredOfflineDraft[]) {
  const db = await getCatalogDatabase();
  if (!db) return false;
  await withSQLiteWriteTransaction(db, async (tx) => {
    if (await tx.getFirstAsync(`SELECT 1 FROM offline_order_deliveries WHERE user_id=? AND state IN ('PENDING','UPLOADING','ACCEPTED') LIMIT 1`, userId)) {
      throw new Error('Нельзя заменить черновики во время отправки.');
    }
    const legacyScope = await legacyOrderApiScope(tx);
    const existing = await tx.getAllAsync<{ id: string; order_json: string }>('SELECT id,order_json FROM offline_drafts WHERE user_id=?', userId);
    for (const row of existing) {
      if (localOrderApiScope(JSON.parse(row.order_json), legacyScope) !== ORDER_API_SCOPE) continue;
      await tx.runAsync('DELETE FROM offline_draft_lines WHERE user_id=? AND draft_id=?', userId, row.id);
      await tx.runAsync('DELETE FROM offline_drafts WHERE user_id=? AND id=?', userId, row.id);
    }
    for (const draft of drafts) {
      await tx.runAsync(`
        INSERT INTO offline_drafts(
          user_id, id, client_order_id, client_revision, status, intent,
          server_guid, server_revision, order_json, payload_json,
          created_at, updated_at, last_send_error
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, userId, draft.id, draft.clientOrderId, draft.clientRevision, draft.status, draft.intent,
      draft.serverGuid, draft.serverRevision, JSON.stringify({ ...draft.order, _deviceApiBaseUrl: ORDER_API_SCOPE }), JSON.stringify(draft.payload),
      draft.createdAt, draft.updatedAt, draft.lastSendError);
      const items = Array.isArray(draft.payload?.items) ? draft.payload.items : [];
      for (let index = 0; index < items.length; index += 1) {
        const item = items[index];
        await tx.runAsync(
          'INSERT INTO offline_draft_lines(user_id, draft_id, line_guid, product_guid, payload_json) VALUES (?, ?, ?, ?, ?)',
          userId, draft.id, text(item?.lineGuid) || `line-${index}`, text(item?.productGuid) || '', JSON.stringify(item)
        );
      }
    }
  });
  emitOrderOutboxChange({ userId });
  return true;
}
