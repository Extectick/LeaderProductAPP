import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, basename } from 'node:path';
import { SQLiteTestDatabase } from './helpers/sqliteTestDatabase';
import type { OfflineDatasetMeta, StoredOfflineDraft } from '../src/features/clientOrders/offline/offlineOrdersDatabase';

jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('../src/shared/monitoring', () => ({ captureException: jest.fn() }));
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

let directory: string;
let db: SQLiteTestDatabase;
let catalog: typeof import('../src/features/productCatalog/data/catalogDatabase');
let offline: typeof import('../src/features/clientOrders/offline/offlineOrdersDatabase');

const meta = (entity: OfflineDatasetMeta['entity'], revision = '1'): OfflineDatasetMeta => ({
  entity, epoch: 'test-epoch', revision, schemaVersion: 1, itemCount: 1,
  lastSourceUpdateAt: '2026-09-21T00:00:00Z', lastSyncedAt: '2026-09-21T00:00:00Z',
});
const draft: StoredOfflineDraft = {
  id: 'draft', clientOrderId: 'client-id', clientRevision: 1, status: 'ON_DEVICE', intent: 'SAVE',
  serverGuid: null, serverRevision: null, order: {}, payload: { items: [{ lineGuid: 'line', productGuid: 'p' }] },
  createdAt: '2026-09-21T00:00:00Z', updatedAt: '2026-09-21T00:00:00Z', lastSendError: null,
};

it('only identifies the writing workspace when its saved identities match SQLite', async () => {
  const { subscribeOrderOutboxChange } = require('../src/features/clientOrders/offline/orderOutboxEvents');
  const listener = jest.fn();
  const unsubscribe = subscribeOrderOutboxChange(listener);
  const writer = Symbol('editor');
  try {
    const save = async (row: StoredOfflineDraft) => {
      await offline.applyOfflineDraftChanges('u1', [row], [], writer);
      return listener.mock.lastCall![0].writer;
    };
    expect(await save(draft)).toBeUndefined();
    expect(await save({ ...draft, clientRevision: 2 })).toBe(writer);
    expect(await save({ ...draft, clientRevision: 3, id: 'stale-local-id' })).toBeUndefined();
    expect(await save({ ...draft, clientRevision: 4, createdAt: '2026-11-01T00:00:00Z' })).toBeUndefined();
    await offline.applyOfflineDraftChanges('u1', [], [draft], writer);
    expect(listener.mock.lastCall![0].writer).toBeUndefined();
    expect(await offline.readOfflineDrafts('u1')).toMatchObject([{ id: draft.id, createdAt: draft.createdAt, clientRevision: 4 }]);
  } finally { unsubscribe(); }
});

async function redundantSaveFixture() {
  const outbox = require('../src/features/clientOrders/offline/orderOutboxDatabase');
  const payload = { organizationGuid: 'org', counterpartyGuid: 'customer',
    items: [{ lineGuid: 'line', productGuid: 'product', quantity: 1, basePrice: 1350 }] };
  const local = { ...draft, clientRevision: 2, payload,
    order: { guid: 'api-guid', clientOrderId: draft.clientOrderId, origin: 'device', counterparty: { name: 'Customer' } } };
  await offline.upsertOfflineDraft('90', local);
  const state = { guid: 'api-guid', clientOrderId: draft.clientOrderId, clientRevision: 1, revision: 5, source: 'MANAGER_APP',
    createdByUser: { id: 90 }, status: 'CONFIRMED', syncState: 'SYNCED', isPostedIn1c: true, hasRealization: true,
    number1c: 'ИПУТ-011129', totalAmount: 1350, itemsCount: 2, updatedAt: '2026-10-26T06:00:00Z',
    lastExportError: null, last1cError: null, acceptedClientOperation: { clientRevision: 1, intent: 'SUBMIT', payload } };
  return { outbox, local, state };
}
it('atomically replaces a redundant SAVE by a canonical list mirror and survives a cold read', async () => {
  const { outbox, local, state } = await redundantSaveFixture();
  expect(await outbox.retireRedundantDeviceDraft('90', local, state)).toMatchObject({ origin: 'local', number1c: 'ИПУТ-011129' });
  expect(await offline.readOfflineDrafts('90')).toEqual([]);
  expect(await outbox.readOrderMirrors('90')).toEqual([expect.objectContaining({ status: 'CONFIRMED', isPostedIn1c: true })]);
  expect(await db.getFirstAsync('PRAGMA integrity_check')).toEqual({ integrity_check: 'ok' });
});
it('retains the SAVE and lines when the mirror cannot be committed', async () => {
  const { outbox, local, state } = await redundantSaveFixture();
  await db.execAsync("CREATE TRIGGER fail_reconcile BEFORE INSERT ON offline_order_mirrors BEGIN SELECT RAISE(ABORT,'disk full'); END;");
  await expect(outbox.retireRedundantDeviceDraft('90', local, state)).rejects.toThrow('disk full');
  expect(await offline.readOfflineDrafts('90')).toHaveLength(1);
  expect(await db.getAllAsync('SELECT * FROM offline_draft_lines')).toHaveLength(1);
});
it.each(['revision', 'quantity', 'user', 'scope'])('does not discard a changed/foreign local copy (%s)', async kind => {
  const { outbox, local, state } = await redundantSaveFixture();
  if (kind === 'revision') await db.runAsync("UPDATE offline_drafts SET client_revision=3 WHERE user_id='90'");
  if (kind === 'quantity') await db.runAsync("UPDATE offline_drafts SET payload_json=? WHERE user_id='90'", JSON.stringify({ ...local.payload, items: [{ ...local.payload.items[0], quantity: 3 }] }));
  if (kind === 'user') state.createdByUser.id = 91;
  if (kind === 'scope') await db.runAsync("UPDATE offline_drafts SET order_json=? WHERE user_id='90'", JSON.stringify({ ...local.order, _deviceApiBaseUrl: 'https://foreign.example' }));
  expect(await outbox.retireRedundantDeviceDraft('90', local, state)).toBeNull();
  expect(await offline.readOfflineDrafts('90')).toHaveLength(kind === 'scope' ? 0 : 1);
  expect(await db.getAllAsync('SELECT * FROM offline_drafts')).toHaveLength(1);
});
it('refreshes the persisted mirror but rejects a late stale state', async () => {
  const { outbox, local, state } = await redundantSaveFixture();
  await outbox.retireRedundantDeviceDraft('90', local, state);
  await outbox.refreshOrderMirrors('90', [{ ...state, revision: 6, totalAmount: 1500 }]);
  await outbox.refreshOrderMirrors('90', [{ ...state, revision: 1, syncState: 'QUEUED', number1c: null }]);
  expect((await outbox.readOrderMirrors('90'))[0]).toMatchObject({ revision: 6, totalAmount: 1500, syncState: 'SYNCED', number1c: 'ИПУТ-011129' });
});
it('only parses mirrors matching an owned polling state', async () => {
  const { outbox, state } = await redundantSaveFixture();
  const { ORDER_API_SCOPE } = require('../src/features/clientOrders/offline/orderOutboxScope');
  const identities = [
    { guid: state.guid },
    { appGuid: state.guid },
    { clientOrderId: state.clientOrderId },
    { clientOrderId: `legacy-server:${state.guid}` },
    { guid: 'unrelated' },
  ];
  const documents = identities.map(identity => JSON.stringify({ revision: 5, items: [], ...identity }));
  for (const [index, document] of documents.entries()) {
    await db.runAsync(`INSERT INTO offline_order_mirrors
      (api_scope,user_id,client_order_id,client_revision,order_json,updated_at) VALUES (?,?,?,?,?,?)`,
    ORDER_API_SCOPE, '90', String(index), 1, document, state.updatedAt);
  }
  const parse = jest.spyOn(JSON, 'parse');
  try {
    await outbox.refreshOrderMirrors('90', [
      { ...state, guid: 'unrelated', clientOrderId: null, createdByUser: { id: 91 }, revision: 7 },
      { ...state, revision: 6 },
    ]);
    expect(parse).not.toHaveBeenCalledWith(documents[4]);
  } finally {
    parse.mockRestore();
  }
  const rows = await db.getAllAsync<{ order_json: string }>(
    'SELECT order_json FROM offline_order_mirrors ORDER BY client_order_id');
  expect(rows.map(row => JSON.parse(row.order_json).revision)).toEqual([6, 6, 6, 6, 5]);
});

it('does not retire a local edit using proof older than the persisted server mirror', async () => {
  const { outbox, local, state } = await redundantSaveFixture();
  await outbox.retireRedundantDeviceDraft('90', local, state);
  await outbox.refreshOrderMirrors('90', [{ ...state, revision: 6 }]);
  await offline.upsertOfflineDraft('90', local);
  expect(await outbox.retireRedundantDeviceDraft('90', local, state)).toBeNull();
  expect(await offline.readOfflineDrafts('90')).toHaveLength(1);
  expect((await outbox.readOrderMirrors('90'))[0].revision).toBe(6);
});
it('does not retire a copy while its delivery is in flight', async () => {
  const { outbox, local, state } = await redundantSaveFixture();
  await offline.upsertOfflineDraft('90', { ...local, intent: 'SUBMIT', status: 'READY_TO_SEND' });
  const claimed = await outbox.claimOrderUploads('90', 10);
  expect(claimed).toHaveLength(1);
  await db.runAsync("UPDATE offline_drafts SET status='ON_DEVICE' WHERE user_id='90'");
  expect(await outbox.retireRedundantDeviceDraft('90', local, state)).toBeNull();
  expect(await offline.readOfflineDrafts('90')).toHaveLength(1);
});

it('retires the old original after 1C edits it even if the device regenerated the line ID', async () => {
  const { outbox, local, state } = await redundantSaveFixture();
  const previous = { ...local, clientRevision: 12, payload: { ...local.payload, deliveryDate: '2026-12-02',
    items: [{ ...local.payload.items[0], lineGuid: 'regenerated', quantity: 12 }] } };
  await offline.upsertOfflineDraft('90', previous);
  const initialPayload = { ...local.payload, deliveryDate: '2026-12-02T00:00:00.000Z',
    items: [{ ...local.payload.items[0], quantity: 12 }] };
  const published = { ...state, status: 'CLOSED', totalAmount: 32400,
    acceptedClientOperation: { ...state.acceptedClientOperation, payload: initialPayload },
    reconciliationInput: { version: 1, revision: state.revision, payload: { ...local.payload,
      items: [{ ...local.payload.items[0], quantity: 24, price: 1350 }] } } };
  expect(await outbox.retireRedundantDeviceDraft('90', previous, published)).toMatchObject({
    status: 'CLOSED', totalAmount: 32400, readOnly: true, items: [],
  });
  expect(await offline.readOfflineDrafts('90')).toEqual([]);
  expect(await outbox.claimOrderUploads('90')).toEqual([]);
  expect(await outbox.readReconciledOrderDrafts('90', state.guid)).toEqual([]);
});

it('automatically clears a conflicting quantity already reflected in the current revision', async () => {
  const { outbox, local, state } = await redundantSaveFixture();
  const corrected = { ...local, clientRevision: 32, status: 'NEEDS_EDIT' as const, intent: 'SUBMIT' as const,
    payload: { ...local.payload, currency: 'RUB', items: [{ ...local.payload.items[0], quantity: 6 }] } };
  await offline.upsertOfflineDraft('90', corrected);
  const published = { ...state, reconciliationInput: { version: 1, revision: state.revision, payload: {
    ...corrected.payload, currency: '', items: [{ ...corrected.payload.items[0], price: 1350,
      cancelReasonGuid: '00000000-0000-0000-0000-000000000000' }],
  } } };
  expect(await outbox.retireRedundantDeviceDraft('90', corrected, published)).toMatchObject({ readOnly: true });
  expect(await offline.readOfflineDrafts('90')).toEqual([]);
  expect(await outbox.claimOrderUploads('90')).toEqual([]);
  expect(await outbox.readReconciledOrderDrafts('90', state.guid)).toEqual([]);
});

it('preserves a divergent finalized draft independently of the visible document after a cold read', async () => {
  const { outbox, local, state } = await redundantSaveFixture();
  const changed = { ...local, clientRevision: 3, intent: 'SUBMIT' as const, status: 'NEEDS_EDIT' as const,
    order: { ...local.order, comment: 'local edit', clientRevision: 3 },
    payload: { ...local.payload, items: [{ ...local.payload.items[0], quantity: 9 }] } };
  await offline.upsertOfflineDraft('90', changed);
  const retired = await outbox.retireRedundantDeviceDraft('90', changed, state);
  expect(retired).toMatchObject({ guid: state.guid, origin: 'local', readOnly: true, items: [] });
  expect(retired).not.toHaveProperty('comment');
  expect(await offline.readOfflineDrafts('90')).toEqual([]);
  expect(await outbox.claimOrderUploads('90')).toEqual([]);
  expect(await outbox.readReconciledOrderDrafts('90', state.guid)).toMatchObject([{ comment: 'local edit' }]);
  expect(await outbox.readReconciledOrderDrafts('91', state.guid)).toEqual([]);
  expect(await outbox.readReconciledOrderDrafts('90', 'other')).toEqual([]);
  expect(await db.getFirstAsync('SELECT payload_json FROM offline_order_draft_history')).toMatchObject({
    payload_json: JSON.stringify(changed.payload),
  });
});

it('keeps the active draft when history creation fails or the local revision changed during the read', async () => {
  const { outbox, local, state } = await redundantSaveFixture();
  const changed = { ...local, payload: { ...local.payload, items: [{ ...local.payload.items[0], quantity: 9 }] } };
  await offline.upsertOfflineDraft('90', changed);
  await db.execAsync("CREATE TRIGGER fail_history BEFORE INSERT ON offline_order_draft_history BEGIN SELECT RAISE(ABORT,'disk full'); END;");
  await expect(outbox.retireRedundantDeviceDraft('90', changed, state)).rejects.toThrow('disk full');
  expect(await outbox.retireRedundantDeviceDraft('90', local, state)).toBeNull();
  expect(await outbox.readOrderMirrors('90')).toEqual([]);
  expect(await offline.readOfflineDrafts('90')).toHaveLength(1);
});

it('keeps verified details for the same server revision and drops stale detail lines on advancement', async () => {
  const { outbox, local, state } = await redundantSaveFixture();
  state.itemsCount = 1;
  const detail = { ...state, origin: 'local', items: [{ product: { guid: 'product' }, quantity: 24 }], events: [] };
  await outbox.cacheRealizedOrderDetail('90', { ...detail, itemsCount: 2 });
  expect(await outbox.readOrderMirror('90', { guid: state.guid })).toBeNull();
  await outbox.cacheRealizedOrderDetail('90', detail);
  expect(await outbox.retireRedundantDeviceDraft('90', local, state)).toMatchObject({
    items: [expect.objectContaining({ quantity: 24 })],
  });
  expect(await outbox.readOrderMirror('90', { guid: state.guid })).toMatchObject({ revision: 5, items: detail.items });
  expect(await outbox.readOrderMirror('90', { guid: 'device-order-legacy', clientOrderId: draft.clientOrderId })).toMatchObject({ guid: state.guid });
  expect(await outbox.readOrderMirror('90', { guid: 'another-order', clientOrderId: draft.clientOrderId })).toBeNull();
  expect(await outbox.readOrderMirror('91', { guid: 'device-order-legacy', clientOrderId: draft.clientOrderId })).toBeNull();
  await outbox.refreshOrderMirrors('90', [{ ...state, totalAmount: 1600 }]);
  expect(await outbox.readOrderMirror('90', { guid: state.guid })).toMatchObject({ revision: 5, totalAmount: 1600, items: [] });
  await outbox.refreshOrderMirrors('90', [{ ...state, revision: 6 }]);
  await outbox.cacheRealizedOrderDetail('90', detail);
  expect(await outbox.readOrderMirror('90', { guid: state.guid })).toMatchObject({ revision: 6, items: [] });
});
beforeEach(async () => {
  jest.resetModules();
  directory = mkdtempSync(join(tmpdir(), 'leader-offline-sqlite-'));
  db = new SQLiteTestDatabase(join(directory, 'catalog.db'));
  require('expo-sqlite').openDatabaseAsync.mockResolvedValue(db);
  catalog = require('../src/features/productCatalog/data/catalogDatabase');
  offline = require('../src/features/clientOrders/offline/offlineOrdersDatabase');
  expect(await catalog.getCatalogDatabase()).not.toBeNull();
});
afterEach(async () => {
  await db.closeAsync();
  // Remove only this test's generated database directory, never application data.
  if (dirname(directory) !== tmpdir() || !basename(directory).startsWith('leader-offline-sqlite-')) {
    throw new Error('Unsafe SQLite fixture cleanup path');
  }
  rmSync(directory, { recursive: true, force: true });
});

it('projects a confirmed address change without overwriting another account, customer or offline revision', async () => {
  const directoryMeta = meta('delivery-addresses', '12');
  const existing = { guid: 'old', addressId: 'stable', version: 3, counterparty: { guid: 'c1' } };
  const differentCustomer = { ...existing, counterparty: { guid: 'c2' } };
  await offline.replaceOfflineEntity('u1', directoryMeta, [existing, differentCustomer]);
  await offline.replaceOfflineEntity('u2', directoryMeta, [existing]);
  const confirmed = { guid: 'new', addressId: 'stable', version: 4, latitude: 55.03, longitude: 82.92 };
  await offline.applyConfirmedOfflineDeliveryAddress('u1', { counterpartyGuid: 'c1', previousId: 'stable', address: confirmed });
  expect(await offline.readOfflineEntityItems('u1', 'delivery-addresses')).toEqual([
    { ...confirmed, counterpartyGuid: 'c1', canManage: false }, differentCustomer,
  ]);
  expect(await offline.readOfflineEntityItems('u2', 'delivery-addresses')).toEqual([existing]);
  expect(await offline.readOfflineDatasetMeta('u1', 'delivery-addresses')).toMatchObject({ revision: '12' });

  await offline.applyConfirmedOfflineDeliveryAddress('u1', { counterpartyGuid: 'c1', previousId: 'old', address: existing });
  expect(await offline.readOfflineEntityItems('u1', 'delivery-addresses')).toHaveLength(2);
  await offline.applyConfirmedOfflineDeliveryAddress('u1', { counterpartyGuid: 'c1', previousId: 'stable' });
  expect(await offline.readOfflineEntityItems('u1', 'delivery-addresses')).toEqual([differentCustomer]);
  expect(await offline.readOfflineDatasetMeta('u1', 'delivery-addresses')).toMatchObject({ revision: '12' });
});

it('reproduces SQLite locking with unqueued Expo-style exclusive transactions', async () => {
  let release!: () => void;
  let started!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const ready = new Promise<void>((resolve) => { started = resolve; });
  const first = db.withExclusiveTransactionAsync(async (tx) => {
    await tx.runAsync("INSERT INTO catalog_meta VALUES ('lock-test', '1')");
    started();
    await gate;
  });
  await ready;
  try {
    await expect(db.withExclusiveTransactionAsync(async (tx) => {
      await tx.runAsync("INSERT INTO catalog_meta VALUES ('second', '2')");
    })).rejects.toThrow('database is locked');
  } finally {
    release();
    await first;
  }
});

const queuedDraft = (id = 'queued') => ({ ...draft, id, clientOrderId: `client-${id}`, intent: 'SUBMIT' as const,
  status: 'READY_TO_SEND' as const, order: { guid: `device-${id}`, items: [] },
  payload: { organizationGuid: 'org', counterpartyGuid: 'customer', items: [{ lineGuid: `line-${id}`, productGuid: 'p', quantity: 2 }] } });
const ack = (packet: any, state = 'ACCEPTED') => ({ userId: Number(packet.userId), clientOrderId: packet.clientOrderId,
  clientRevision: packet.clientRevision, payloadHash: packet.payloadHash, intent: 'SUBMIT', accepted: true,
  submissionId: `receipt-${packet.clientOrderId}`, receiptVersion: 'client-order-inbox-v1', acceptedAt: new Date().toISOString(), state,
  orderGuid: state === 'QUEUED' ? 'canonical-guid' : null });
it('leases a queued SUBMIT once across competing senders, never SAVE', async () => {
  const outbox = require('../src/features/clientOrders/offline/orderOutboxDatabase');
  await offline.applyOfflineDraftChanges('90', [draft, queuedDraft(), queuedDraft('other')]);
  const batches = await Promise.all([outbox.claimOrderUploads('90', 10), outbox.claimOrderUploads('90', 10)]);
  expect(batches.flat()).toHaveLength(2);
  expect(new Set(batches.flat().map(item => item.clientOrderId)).size).toBe(2);
  expect((await offline.readOfflineDrafts('90')).find(item => item.clientOrderId === draft.clientOrderId)?.intent).toBe('SAVE');
  expect(await outbox.claimOrderUploads('91', 10)).toEqual([]);
});
it('keeps an immutable packet after a crash; expired lease cannot consume a new lease', async () => {
  const outbox = require('../src/features/clientOrders/offline/orderOutboxDatabase');
  await offline.upsertOfflineDraft('90', queuedDraft());
  const [first] = await outbox.claimOrderUploads('90', 10, Date.now());
  const [second] = await outbox.claimOrderUploads('90', 10, Date.now() + 181_000);
  expect(first.payload).toEqual(second.payload); expect(first.payloadHash).toBe(second.payloadHash);
  expect(first.leaseToken).not.toBe(second.leaseToken);
  await outbox.acceptOrderUpload(first, ack(first));
  expect((await offline.readOfflineDrafts('90'))[0].status).toBe('SENDING');
  await outbox.acceptOrderUpload(second, ack(second));
  expect((await offline.readOfflineDrafts('90'))[0].status).toBe('API_ACCEPTED');
});
it('does not overwrite/delete an active operation, but allows independent documents', async () => {
  const outbox = require('../src/features/clientOrders/offline/orderOutboxDatabase');
  const queued = queuedDraft(); await offline.upsertOfflineDraft('90', queued); await outbox.claimOrderUploads('90');
  await expect(offline.upsertOfflineDraft('90', { ...queued, clientRevision: 2 })).rejects.toThrow('уже отправляется');
  await expect(offline.applyOfflineDraftChanges('90', [], [queued])).rejects.toThrow('ещё отправляется');
  await expect(offline.deleteOfflineDraft('90', queued.id)).rejects.toThrow('нельзя удалить');
  await offline.upsertOfflineDraft('90', draft);
  expect(await offline.readOfflineDrafts('90')).toHaveLength(2);
});
it('keeps payload and receipt when API accepted, until a canonical mirror commits', async () => {
  const outbox = require('../src/features/clientOrders/offline/orderOutboxDatabase');
  await offline.upsertOfflineDraft('90', queuedDraft()); const [packet] = await outbox.claimOrderUploads('90');
  await outbox.acceptOrderUpload(packet, ack(packet));
  expect(await offline.readOfflineDrafts('90')).toHaveLength(1);
  const accepted = (await outbox.readAcceptedUploads('90'))[0];
  const order = { guid: 'canonical-guid', clientOrderId: packet.clientOrderId, clientRevision: 1, revision: 1,
    createdByUser: { id: 90 }, status: 'QUEUED', syncState: 'QUEUED', items: [] };
  await outbox.completeOrderUpload(accepted, order);
  expect(await offline.readOfflineDrafts('90')).toEqual([]);
  expect(await outbox.readOrderMirrors('90')).toEqual([order]);
  expect(await db.getFirstAsync('PRAGMA integrity_check')).toEqual({ integrity_check: 'ok' });
});
it('rolls back ACK deletion if the canonical mirror cannot be saved', async () => {
  const outbox = require('../src/features/clientOrders/offline/orderOutboxDatabase');
  await offline.upsertOfflineDraft('90', queuedDraft()); const [packet] = await outbox.claimOrderUploads('90');
  await outbox.acceptOrderUpload(packet, ack(packet));
  await db.execAsync("CREATE TRIGGER fail_mirror BEFORE INSERT ON offline_order_mirrors BEGIN SELECT RAISE(ABORT,'disk full'); END;");
  await expect(outbox.completeOrderUpload((await outbox.readAcceptedUploads('90'))[0], { guid: 'canonical-guid',
    clientOrderId: packet.clientOrderId, clientRevision: 1, createdByUser: { id: 90 }, status: 'QUEUED', syncState: 'QUEUED' })).rejects.toThrow('disk full');
  expect(await offline.readOfflineDrafts('90')).toHaveLength(1);
  expect(await outbox.readAcceptedUploads('90')).toHaveLength(1);
});

async function acceptedLegacyFixture() {
  const outbox = require('../src/features/clientOrders/offline/orderOutboxDatabase');
  const queued = { ...queuedDraft('legacy'), clientOrderId: 'legacy-server:canonical-guid',
    serverGuid: 'canonical-guid', serverRevision: 3 };
  await offline.upsertOfflineDraft('90', queued);
  const [packet] = await outbox.claimOrderUploads('90');
  await outbox.acceptOrderUpload(packet, ack(packet));
  const accepted = { ...(await outbox.readAcceptedUploads('90'))[0], receipt: ack(packet, 'QUEUED') };
  const order = { guid: 'canonical-guid', createdByUser: { id: 90 }, revision: 6, status: 'CONFIRMED', syncState: 'SYNCED',
    deliveryMethod: 'ДоКлиента', paymentForm: 'Наличная', number1c: 'НОУТ-125596', items: [],
    acceptedSubmission: ack(packet, 'QUEUED') };
  return { outbox, accepted, order };
}
it('retires a legacy API-accepted copy against the exact receipt even after 1C enriched its header', async () => {
  const { outbox, accepted, order } = await acceptedLegacyFixture();
  await outbox.completeOrderUpload(accepted, order, true);
  expect(await offline.readOfflineDrafts('90')).toEqual([]);
  expect(await outbox.readOrderMirrors('90')).toEqual([order]);
  expect(await db.getFirstAsync('PRAGMA integrity_check')).toEqual({ integrity_check: 'ok' });
});
it('shows a proven API-side export error instead of keeping the device stuck on API acceptance', async () => {
  const { outbox, accepted, order } = await acceptedLegacyFixture();
  const failedOrder = { ...order, status: 'QUEUED', syncState: 'ERROR', lastExportError: 'Недостаточно остатка' };
  await outbox.completeOrderUpload(accepted, failedOrder, true);
  expect(await offline.readOfflineDrafts('90')).toEqual([]);
  expect(await outbox.readOrderMirrors('90')).toEqual([failedOrder]);
});
it.each([{ payloadHash: 'wrong' }, { userId: 91 }, { clientRevision: 2 }, { submissionId: 'another-receipt' },
  { orderGuid: 'another-guid' }, { state: 'PROCESSING' }])('retains the legacy copy for mismatched immutable proof %j', async change => {
  const { outbox, accepted, order } = await acceptedLegacyFixture();
  order.acceptedSubmission = { ...order.acceptedSubmission, ...change };
  await expect(outbox.completeOrderUpload(accepted, order, true)).rejects.toThrow('Исходный заказ');
  expect(await offline.readOfflineDrafts('90')).toHaveLength(1);
  expect(await outbox.readOrderMirrors('90')).toEqual([]);
});
it('does not discard a newer local revision on a late canonical receipt', async () => {
  const { outbox, accepted, order } = await acceptedLegacyFixture();
  await db.runAsync("UPDATE offline_drafts SET client_revision=2 WHERE user_id='90'");
  const before = (await offline.readOfflineDrafts('90'))[0];
  await outbox.completeOrderUpload(accepted, order, true);
  expect(await offline.readOfflineDrafts('90')).toHaveLength(1);
  const newer = (await offline.readOfflineDrafts('90'))[0];
  expect(newer.clientRevision).toBe(2);
  expect(newer.payload).toEqual(before.payload);
  expect(newer.order).toMatchObject({ ...before.order, submittedVersion: { number1c: 'НОУТ-125596' } });
  expect(await outbox.readOrderMirrors('90')).toEqual([order]);
  expect(await outbox.readAcceptedUploads('90')).toEqual([]);
});
it('retains review reasons across reopen and refreshes prior 1C facts without changing the rejected packet', async () => {
  const outbox = require('../src/features/clientOrders/offline/orderOutboxDatabase');
  await offline.upsertOfflineDraft('90', queuedDraft());
  const [packet] = await outbox.claimOrderUploads('90');
  await outbox.acceptOrderUpload(packet, ack(packet));
  const accepted = (await outbox.readAcceptedUploads('90'))[0];
  const rejected = { ...ack(packet, 'REJECTED'), errorCode: 'ORDER_CONTENT_CONFLICT', errorMessage: 'Версия изменилась',
    errorDetails: { kind: 'ORDER_CONTENT_CONFLICT' } };
  await outbox.updateSubmissionStatus(accepted, rejected);
  const first = (await offline.readOfflineDrafts('90'))[0];
  expect(first).toMatchObject({ status: 'NEEDS_EDIT', order: { submissionErrorDetails: { backendErrorCode: 'ORDER_CONTENT_CONFLICT' } } });
  await db.runAsync('UPDATE offline_order_deliveries SET next_attempt_at=0');
  const review = (await outbox.readAcceptedUploads('90'))[0];
  expect(review.receipt.state).toBe('REJECTED');
  await outbox.updateSubmissionStatus(review, { ...rejected, submittedVersion: { orderGuid: 'canonical-guid', clientRevision: 0,
    number1c: 'НОУТ-126165', isPostedIn1c: true, syncState: 'SYNCED', status: 'CONFIRMED', revision: 3, totalAmount: 36548, itemsCount: 16, updatedAt: new Date().toISOString() } });
  const reopened = (await offline.readOfflineDrafts('90'))[0];
  expect(reopened.payload).toEqual(first.payload);
  expect(reopened.clientRevision).toBe(first.clientRevision);
  expect(reopened.order).toMatchObject({ submittedVersion: { number1c: 'НОУТ-126165' },
    submissionErrorDetails: { backendErrorCode: 'ORDER_CONTENT_CONFLICT' }, readOnly: false });
  expect(await outbox.claimOrderUploads('90')).toEqual([]);
});
it.each([1, 2])('never deletes or modifies a foreign-API draft while completing receipt revision 1 (draft revision %i)', async revision => {
  const { outbox, accepted, order } = await acceptedLegacyFixture();
  const before: any = await db.getFirstAsync("SELECT order_json FROM offline_drafts WHERE user_id='90'");
  const foreign = JSON.stringify({ ...JSON.parse(before.order_json), _deviceApiBaseUrl: 'https://other-api.example' });
  await db.runAsync("UPDATE offline_drafts SET client_revision=?,order_json=? WHERE user_id='90'", revision, foreign);
  await outbox.completeOrderUpload(accepted, order, true);
  expect(await db.getFirstAsync("SELECT client_revision,order_json FROM offline_drafts WHERE user_id='90'"))
    .toEqual({ client_revision: revision, order_json: foreign });
});
it('unlocks a business-rejected order for correction with a higher immutable revision', async () => {
  const outbox = require('../src/features/clientOrders/offline/orderOutboxDatabase');
  const queued = queuedDraft(); await offline.upsertOfflineDraft('90', queued); const [packet] = await outbox.claimOrderUploads('90');
  await outbox.acceptOrderUpload(packet, ack(packet)); const accepted = (await outbox.readAcceptedUploads('90'))[0];
  await outbox.updateSubmissionStatus(accepted, { ...ack(packet, 'NEEDS_REVIEW'), errorCode: 'PRICE_REVIEW_REQUIRED', errorMessage: 'Цены изменились' });
  expect((await offline.readOfflineDrafts('90'))[0].status).toBe('PRICE_REVIEW');
  expect(await outbox.claimOrderUploads('90')).toEqual([]);
  await offline.upsertOfflineDraft('90', { ...queued, clientRevision: 2 });
  expect((await outbox.claimOrderUploads('90'))[0].clientRevision).toBe(2);
});
it('does not overwrite a new upload with a late review response for the old rejected revision', async () => {
  const outbox = require('../src/features/clientOrders/offline/orderOutboxDatabase');
  const original = queuedDraft('review-retry');
  await offline.upsertOfflineDraft('90', original);
  const [first] = await outbox.claimOrderUploads('90');
  await outbox.acceptOrderUpload(first, ack(first));
  const accepted = (await outbox.readAcceptedUploads('90'))[0];
  const rejection = { ...ack(first, 'NEEDS_REVIEW'), errorCode: 'ORDER_CONTENT_CONFLICT', errorMessage: 'Changed server version' };
  await outbox.updateSubmissionStatus(accepted, rejection);
  const evidence = await db.getFirstAsync('SELECT payload_hash,payload_json,state FROM offline_order_deliveries WHERE client_revision=1');
  const proposal = { ...original, clientRevision: 2,
    payload: { ...original.payload, integrity: { baseContentToken: 'a'.repeat(64), confirmationToken: 'fresh' } } };
  await offline.upsertOfflineDraft('90', proposal);
  await outbox.claimOrderUploads('90');
  await outbox.updateSubmissionStatus(accepted, rejection);
  expect((await offline.readOfflineDrafts('90'))[0]).toMatchObject({ clientRevision: 2, status: 'SENDING', payload: proposal.payload });
  expect(await db.getFirstAsync('SELECT payload_hash,payload_json,state FROM offline_order_deliveries WHERE client_revision=1')).toEqual(evidence);
});
it.each(['USE_CURRENT', 'KEEP_DRAFT'])('freezes the selected price policy %s durably without rewriting the rejected receipt', async pricePolicy => {
  const outbox = require('../src/features/clientOrders/offline/orderOutboxDatabase');
  const queued = queuedDraft(); await offline.upsertOfflineDraft('90', queued);
  const [packet] = await outbox.claimOrderUploads('90');
  await outbox.acceptOrderUpload(packet, ack(packet));
  const accepted = (await outbox.readAcceptedUploads('90'))[0];
  const details = { items: [{ productGuid: 'p', lineGuid: 'line-queued', oldPrice: 110, currentPrice: 120 }] };
  await outbox.updateSubmissionStatus(accepted, { ...ack(packet, 'NEEDS_REVIEW'), errorCode: 'PRICE_REVIEW_REQUIRED',
    errorMessage: 'Цены изменились', errorDetails: details });
  const before = await db.getFirstAsync('SELECT payload_hash,payload_json,receipt_json FROM offline_order_deliveries WHERE client_revision=1');
  expect((await offline.readOfflineDrafts('90'))[0].order.draftReview).toMatchObject({ code: 'PRICE_REVIEW_REQUIRED', details });
  await offline.upsertOfflineDraft('90', { ...queued, clientRevision: 2,
    payload: { ...queued.payload, offlineReview: { pricePolicy } } });
  const [next] = await outbox.claimOrderUploads('90');
  expect(next.clientRevision).toBe(2);
  expect(next.payload.offlineReview).toEqual({ pricePolicy });
  expect(next.payloadHash).not.toBe(packet.payloadHash);
  expect(await db.getFirstAsync('SELECT payload_hash,payload_json,receipt_json FROM offline_order_deliveries WHERE client_revision=1')).toEqual(before);
});
it('never accepts another user/revision/hash receipt or removes a newer local operation', async () => {
  const outbox = require('../src/features/clientOrders/offline/orderOutboxDatabase');
  await offline.upsertOfflineDraft('90', queuedDraft()); const [packet] = await outbox.claimOrderUploads('90');
  await expect(outbox.acceptOrderUpload(packet, { ...ack(packet), userId: 91 })).rejects.toThrow('точный пакет');
  expect((await offline.readOfflineDrafts('90'))[0].status).toBe('SENDING');
  await outbox.acceptOrderUpload(packet, ack(packet));
  await expect(outbox.completeOrderUpload((await outbox.readAcceptedUploads('90'))[0], { guid: 'canonical-guid',
    clientOrderId: packet.clientOrderId, clientRevision: 2, createdByUser: { id: 90 }, status: 'QUEUED', syncState: 'QUEUED' })).rejects.toThrow('версию');
  expect(await offline.readOfflineDrafts('90')).toHaveLength(1);
});
it('never uploads, displays or removes another API environment legacy queue', async () => {
  const outbox = require('../src/features/clientOrders/offline/orderOutboxDatabase');
  const { ORDER_API_SCOPE } = require('../src/features/clientOrders/offline/orderOutboxScope');
  const foreignScope = ORDER_API_SCOPE === 'https://api.leader-product.ru'
    ? 'https://dev.leader-product.ru' : 'https://api.leader-product.ru';
  const queued = queuedDraft(); await offline.upsertOfflineDraft('90', queued);
  await db.runAsync('UPDATE offline_drafts SET order_json=? WHERE user_id=? AND id=?', JSON.stringify(queued.order), '90', queued.id);
  await db.runAsync("UPDATE catalog_meta SET value=? WHERE key='offlineDraftLegacyApiScope'", foreignScope);
  expect(await offline.readOfflineDrafts('90')).toEqual([]);
  expect(await outbox.claimOrderUploads('90')).toEqual([]);
  expect(await outbox.hasPendingOrderUploads('90')).toBe(false);
  await offline.applyOfflineDraftChanges('90', [], [queued]);
  expect(await db.getFirstAsync('SELECT id FROM offline_drafts WHERE id=?', queued.id)).toEqual({ id: queued.id });
  await expect(offline.deleteOfflineDraft('90', queued.id)).rejects.toThrow('другому API');
  await offline.upsertOfflineDraft('90', queuedDraft('new-api'));
  expect((await outbox.claimOrderUploads('90'))[0].clientOrderId).toBe('client-new-api');
});
it('does not poll another API receipt even for the same numeric user id', async () => {
  const outbox = require('../src/features/clientOrders/offline/orderOutboxDatabase');
  await offline.upsertOfflineDraft('90', queuedDraft()); const [packet] = await outbox.claimOrderUploads('90');
  await outbox.acceptOrderUpload(packet, ack(packet));
  await db.runAsync("UPDATE offline_order_deliveries SET api_scope='https://another-api.example'");
  expect(await outbox.readAcceptedUploads('90')).toEqual([]);
});

it('upserts by client identity, preserves independent drafts and guards late acknowledgements', async () => {
  const other = { ...draft, id: 'other', clientOrderId: 'other-client' };
  await offline.upsertOfflineDraft('u1', draft);
  await offline.upsertOfflineDraft('u1', other);
  await offline.upsertOfflineDraft('u2', draft);
  const updated = { ...draft, id: 'accidental-new-ui-id', clientRevision: 2,
    payload: { items: [{ lineGuid: 'latest-line', productGuid: 'p', quantity: 5 }] } };
  await offline.applyOfflineDraftChanges('u1', [updated]);
  const rows = await offline.readOfflineDrafts('u1');
  expect(rows).toHaveLength(2);
  expect(rows.find(row => row.clientOrderId === draft.clientOrderId)).toMatchObject({
    id: draft.id, clientRevision: 2, payload: updated.payload,
  });
  expect(await db.getAllAsync('SELECT draft_id, line_guid FROM offline_draft_lines WHERE user_id = ? AND draft_id = ?', 'u1', draft.id))
    .toEqual([{ draft_id: draft.id, line_guid: 'latest-line' }]);
  await expect(offline.upsertOfflineDraft('u1', draft)).rejects.toThrow('более новая версия');
  await offline.applyOfflineDraftChanges('u1', [], [draft]); // Late success for revision 1.
  expect(await offline.readOfflineDrafts('u1')).toHaveLength(2);
  await offline.applyOfflineDraftChanges('u1', [], [updated]);
  expect(await offline.readOfflineDrafts('u1')).toEqual([other]);
  expect(await offline.readOfflineDrafts('u2')).toEqual([draft]);
  expect(await db.getAllAsync('SELECT * FROM offline_draft_lines WHERE user_id = ? AND draft_id = ?', 'u1', draft.id)).toEqual([]);
});

it('reads the legacy API scope and draft in one query for full, single and multi-ID reads', async () => {
  const { ORDER_API_SCOPE } = require('../src/features/clientOrders/offline/orderOutboxScope');
  for (const id of ['legacy', 'current', 'foreign', 'damaged']) {
    await offline.upsertOfflineDraft('scoped', { ...draft, id, clientOrderId: id });
  }
  await db.runAsync("UPDATE offline_drafts SET order_json='{}' WHERE client_order_id='legacy'");
  await db.runAsync("UPDATE offline_drafts SET order_json=? WHERE client_order_id='foreign'",
    JSON.stringify({ _deviceApiBaseUrl: 'https://other.example' }));
  await db.runAsync("UPDATE offline_drafts SET order_json='{' WHERE client_order_id='damaged'");
  const single = jest.spyOn(db, 'getFirstAsync');
  const cursor = jest.spyOn(db, 'getEachAsync');
  const names = async (ids?: string[]) => (await offline.readOfflineDrafts('scoped', ids)).map(d => d.id).sort();
  for (const [scope, expected] of [
    ['https://other.example', ['current']],
    [ORDER_API_SCOPE, ['current', 'legacy']],
    [null, ['current', 'legacy']],
  ] as const) {
    if (scope === null) await db.runAsync("DELETE FROM catalog_meta WHERE key='offlineDraftLegacyApiScope'");
    else await db.runAsync("INSERT OR REPLACE INTO catalog_meta(key,value) VALUES('offlineDraftLegacyApiScope',?)", scope);
    single.mockClear(); cursor.mockClear();
    expect(await names()).toEqual(expected);
    expect(await names(['foreign', 'current', 'legacy', 'damaged', 'missing'])).toEqual(expected);
    expect(await names(['legacy'])).toEqual(scope === 'https://other.example' ? [] : ['legacy']);
    expect(await names([])).toEqual([]);
    expect(cursor).toHaveBeenCalledTimes(2);
    expect(single).toHaveBeenCalledTimes(1);
  }
});

it('hydrates a large native draft archive through a cursor and reads one row for the next edit', async () => {
  const count = 387;
  const payload = JSON.stringify({ items: [{ lineGuid: 'line', productGuid: 'item', comment: 'x'.repeat(22 * 1024) }] });
  await db.runAsync(`WITH RECURSIVE ids(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM ids WHERE n < ?)
    INSERT INTO offline_drafts(user_id,id,client_order_id,client_revision,status,intent,order_json,payload_json,created_at,updated_at)
    SELECT 'large', printf('d-%03d',n), printf('client-%03d',n), 1, 'ON_DEVICE','SAVE',?,?, '2026', printf('%03d',n) FROM ids`,
    count, payload, payload);
  const bulkRead = jest.spyOn(db, 'getAllAsync');
  const cursor = jest.spyOn(db, 'getEachAsync');
  const cold = await offline.readOfflineDrafts('large');
  expect(cold).toHaveLength(count);
  expect(cold[0].clientOrderId).toBe('client-387');
  expect(cold[count - 1].payload.items[0].comment.length).toBe(22 * 1024);
  expect(cursor).toHaveBeenCalledTimes(1);
  const targeted = await offline.readOfflineDrafts('large', ['client-001']);
  expect(targeted).toHaveLength(1);
  expect(targeted[0].order.items[0].comment.length).toBe(22 * 1024);
  expect(cursor).toHaveBeenCalledTimes(1);
  expect(bulkRead).not.toHaveBeenCalled();

  const controller = new AbortController();
  let transferred = 0;
  // Use the real adapter iterator; stop when the old workspace leaves.
  cursor.mockRestore();
  const actualStream = db.getEachAsync.bind(db);
  jest.spyOn(db, 'getEachAsync').mockImplementation(async function*<T>(sql: string, ...params: any[]) {
    for await (const row of actualStream<T>(sql, ...params)) {
      transferred++;
      if (transferred === 2) controller.abort();
      yield row;
    }
  });
  await expect(offline.readOfflineDrafts('large', undefined, controller.signal)).rejects.toThrow('cancelled');
  expect(transferred).toBe(2);
});

it('reads scoped draft IDs and emits them only after the write succeeds', async () => {
  const { subscribeOrderOutboxChange } = require('../src/features/clientOrders/offline/orderOutboxEvents');
  const listener = jest.fn();
  const stop = subscribeOrderOutboxChange(listener);
  try {
    const other = { ...draft, id: 'other', clientOrderId: 'another' };
    await offline.applyOfflineDraftChanges('u1', [draft, other]);
    expect(listener).toHaveBeenLastCalledWith({ userId: 'u1', draftIds: [draft.clientOrderId, other.clientOrderId] });
    await offline.upsertOfflineDraft('u2', other);
    expect(await offline.readOfflineDrafts('u1', [draft.clientOrderId, draft.clientOrderId])).toEqual([draft]);
    expect(await offline.readOfflineDrafts('u2', [draft.clientOrderId])).toEqual([]);
    expect(await offline.readOfflineDrafts('u1', [])).toEqual([]);
    expect(await offline.readOfflineDraftStamps('u2')).toEqual([{
      id: other.id, clientOrderId: other.clientOrderId, clientRevision: 1, status: other.status, updatedAt: other.updatedAt,
    }]);
    listener.mockClear();
    await expect(offline.upsertOfflineDraft('u1', { ...draft, clientRevision: 0 })).rejects.toThrow();
    expect(listener).not.toHaveBeenCalled();
    await offline.deleteOfflineDraft('u1', other.id);
    expect(listener).toHaveBeenLastCalledWith({ userId: 'u1', draftIds: [other.clientOrderId] });
  } finally { stop(); }
});

it('rolls back a failed draft line write without losing the prior order or unrelated documents', async () => {
  await offline.upsertOfflineDraft('u1', draft);
  const other = { ...draft, id: 'other', clientOrderId: 'other-client' };
  await offline.upsertOfflineDraft('u1', other);
  await expect(offline.applyOfflineDraftChanges('u1', [{ ...draft, clientRevision: 2,
    payload: { items: [{ lineGuid: 'duplicate' }, { lineGuid: 'duplicate' }] },
  }], [other])).rejects.toThrow('UNIQUE constraint failed');
  expect(await offline.readOfflineDrafts('u1')).toEqual(expect.arrayContaining([draft, other]));
  expect(await db.getAllAsync('SELECT * FROM offline_draft_lines WHERE user_id = ?', 'u1')).toHaveLength(2);
  expect(await db.getFirstAsync('PRAGMA integrity_check')).toEqual({ integrity_check: 'ok' });
});

it('opens an already migrated WAL database while another connection writes, without rewriting its schema', async () => {
  await offline.upsertOfflineDraft('u1', draft);
  const writer = new SQLiteTestDatabase(db.databasePath);
  await writer.execAsync("BEGIN IMMEDIATE; INSERT INTO catalog_meta VALUES ('other-writer', '1');");
  await db.closeAsync();
  db = new SQLiteTestDatabase(join(directory, 'catalog.db'));
  try {
    // This is the unconditional write at the end of the previous initializer.
    await expect(db.execAsync('PRAGMA user_version = 3')).rejects.toThrow('database is locked');
    jest.resetModules();
    require('expo-sqlite').openDatabaseAsync.mockResolvedValue(db);
    catalog = require('../src/features/productCatalog/data/catalogDatabase');
    offline = require('../src/features/clientOrders/offline/offlineOrdersDatabase');
    const calls = jest.spyOn(db, 'execAsync');
    expect(await catalog.getCatalogDatabase()).toBe(db);
    expect(calls.mock.calls.flat().join(' ')).not.toMatch(/CREATE |user_version\s*=/);
    expect(await offline.readOfflineDrafts('u1')).toEqual([draft]);
  } finally {
    await writer.execAsync('ROLLBACK');
    await writer.closeAsync();
  }
  expect(await offline.markOfflineDataSynced('u1')).toBe(true);
  expect(await db.getFirstAsync('PRAGMA integrity_check')).toEqual({ integrity_check: 'ok' });
});

it('rolls back a failed schema upgrade and preserves drafts and the previous version', async () => {
  await offline.upsertOfflineDraft('u1', draft);
  await db.execAsync('PRAGMA user_version = 2');
  const transaction = db.withExclusiveTransactionAsync.bind(db);
  jest.spyOn(db, 'withExclusiveTransactionAsync').mockImplementationOnce(task => transaction(async tx => {
    await task(tx);
    throw new Error('simulated migration failure before commit');
  }));
  // Simulate a new runtime while keeping the test connection readable after the
  // failed opener calls close. Production closes its failed handle normally.
  const realClose = db.closeAsync.bind(db);
  jest.spyOn(db, 'closeAsync').mockResolvedValueOnce(undefined);
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.resetModules();
  require('expo-sqlite').openDatabaseAsync.mockResolvedValue(db);
  catalog = require('../src/features/productCatalog/data/catalogDatabase');
  expect(await catalog.getCatalogDatabase()).toBeNull();
  expect(await db.getFirstAsync('PRAGMA user_version')).toEqual({ user_version: 2 });
  expect((await db.getFirstAsync<any>('SELECT client_order_id FROM offline_drafts'))?.client_order_id).toBe('client-id');
  expect(await catalog.getCatalogDatabase()).toBe(db);
  expect(await db.getFirstAsync('PRAGMA user_version')).toEqual({ user_version: 9 });
  db.closeAsync = realClose;
});

it.each([3, 5, 6, 8])('upgrades a v%i database without clearing goods or unsent drafts', async version => {
  await offline.upsertOfflineDraft('u1', draft);
  await catalog.replaceCatalog({ epoch: 'existing', revision: '1', schemaVersion: 1,
    products: [{ guid: 'p1', name: 'Milk', isActive: true, revision: '1', packages: [] }] });
  // Only this isolated fixture database is changed to emulate the installed schema.
  if (version === 3) await db.execAsync('DROP TABLE customer_purchases; DROP TABLE customer_purchase_snapshots;');
  await db.execAsync(`DROP TABLE offline_order_draft_history; PRAGMA user_version = ${version};`);
  jest.resetModules();
  require('expo-sqlite').openDatabaseAsync.mockResolvedValue(db);
  catalog = require('../src/features/productCatalog/data/catalogDatabase');
  offline = require('../src/features/clientOrders/offline/offlineOrdersDatabase');
  expect(await catalog.getCatalogDatabase()).toBe(db);
  expect(await offline.readOfflineDrafts('u1')).toEqual([draft]);
  expect((await catalog.searchCatalogProducts('', 10, 0))?.items[0].guid).toBe('p1');
  expect(await db.getFirstAsync('PRAGMA user_version')).toEqual({ user_version: 9 });
  expect(await db.getAllAsync('SELECT * FROM offline_order_draft_history')).toEqual([]);
  expect(await db.getFirstAsync('PRAGMA integrity_check')).toEqual({ integrity_check: 'ok' });
});

it('loads three datasets alongside catalog and draft writes without collisions', async () => {
  const prices = Array.from({ length: 100 }, (_, index) => ({ syncKey: `price-${index}`, product: { guid: `p-${index}` }, priceType: { guid: 'retail' }, price: 42 }));
  const stock = Array.from({ length: 100 }, (_, index) => ({ product: { guid: `p-${index}` }, warehouse: { guid: 'w' }, freeAvailable: 3, available: 3 }));
  const reserves = [{ syncKey: 'reserve', product: { guid: 'p-1' }, warehouse: { guid: 'w' }, reserved: 6 }];
  const datasets = [['selling-prices', prices], ['stock', stock], ['manager-stock', reserves]] as const;
  const results = await Promise.all([
    ...datasets.map(async ([entity, items]) => {
      const staging = await offline.beginOfflineEntitySnapshot('u1', entity);
      await offline.appendOfflineEntitySnapshot(staging!, entity, [...items]);
      return offline.commitOfflineEntitySnapshot('u1', { ...meta(entity), itemCount: items.length });
    }),
    catalog.replaceCatalog({ epoch: 'catalog', revision: '1', schemaVersion: 1, products: [
      { guid: 'p', name: 'Товар', isActive: true, revision: '1', packages: [] },
    ] }),
    offline.upsertOfflineDraft('u1', draft),
    offline.markOfflineDataSynced('u1'),
  ]);
  expect(results).toEqual(Array(results.length).fill(true));
  for (const [entity, items] of datasets) {
    expect(await offline.readOfflineEntityItems('u1', entity)).toHaveLength(items.length);
    expect(await offline.readOfflineDatasetMeta('u1', entity)).toMatchObject({ itemCount: items.length });
  }
  expect(await offline.readOfflineDrafts('u1')).toEqual([draft]);
  expect(await catalog.readCatalogMeta()).toMatchObject({ revision: '1', productCount: 1 });
  expect(await offline.readOfflineEntityItems('u2', 'selling-prices')).toEqual([]);
});

it('keeps the old snapshot after a failed write and permits a clean retry', async () => {
  const oldPrice = { syncKey: 'old', productGuid: 'p', priceTypeGuid: 'retail', price: 10 };
  await offline.replaceOfflineEntity('u1', meta('selling-prices'), [oldPrice]);
  const staging = await offline.beginOfflineEntitySnapshot('u1', 'selling-prices');
  await offline.appendOfflineEntitySnapshot(staging!, 'selling-prices', [{ ...oldPrice, price: 20 }]);
  expect(await offline.readOfflineEntityItems('u1', 'selling-prices')).toEqual([oldPrice]);
  await expect(offline.appendOfflineEntitySnapshot(staging!, 'selling-prices', [
    { ...oldPrice, syncKey: 'valid-before-failure' },
    { syncKey: 'broken', price: 99 },
  ])).rejects.toThrow('NOT NULL constraint failed');
  expect(await offline.readOfflineEntityItems(staging!, 'selling-prices')).toHaveLength(1);
  await offline.abortOfflineEntitySnapshot('u1', 'selling-prices');
  expect(await offline.readOfflineEntityItems('u1', 'selling-prices')).toEqual([oldPrice]);
  expect(await offline.readOfflineDatasetMeta('u1', 'selling-prices')).toMatchObject({ revision: '1' });
  expect(await offline.readOfflineDataSyncTime('u1')).toBeNull();
  const retry = await offline.beginOfflineEntitySnapshot('u1', 'selling-prices');
  await offline.appendOfflineEntitySnapshot(retry!, 'selling-prices', [{ ...oldPrice, price: 30 }]);
  await offline.commitOfflineEntitySnapshot('u1', meta('selling-prices', '2'));
  expect(await offline.readOfflineEntityItems('u1', 'selling-prices')).toEqual([{ ...oldPrice, price: 30 }]);
  expect(await offline.readOfflineDatasetMeta('u1', 'selling-prices')).toMatchObject({ revision: '2' });
});

it('finishes an accepted write before OTA, closes the actual file and preserves drafts when reloaded', async () => {
  await offline.upsertOfflineDraft('u1', draft);
  await offline.replaceOfflineEntity('u1', meta('agreements'), [{ guid: 'agreement', name: 'Соглашение' }]);
  const { withSQLiteWriteTransaction } = require('../src/shared/storage/sqliteWriteQueue');
  const { reloadAppSafely } = require('../src/shared/ota/appReloadLifecycle');
  let release!: () => void;
  let started!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const ready = new Promise<void>(resolve => { started = resolve; });
  const writing = withSQLiteWriteTransaction(db, async (tx: SQLiteTestDatabase) => {
    await tx.runAsync("INSERT INTO catalog_meta VALUES ('ota-write', 'committed')");
    started(); await gate;
  });
  await ready;
  const nativeFailure = new Error('Simulated native reload rejection');
  const nativeReload = jest.fn(async () => { throw nativeFailure; });
  const outcome = reloadAppSafely(nativeReload).catch((error: unknown) => error);
  for (let i = 0; i < 20; i++) await Promise.resolve();
  expect(nativeReload).not.toHaveBeenCalled();
  release(); await writing;
  expect(await outcome).toBe(nativeFailure);
  expect(nativeReload).toHaveBeenCalledTimes(1);
  // The same JS runtime can recover from a rejected native reload by opening a
  // fresh handle, without deleting or copying the user's database.
  db = new SQLiteTestDatabase(join(directory, 'catalog.db'));
  require('expo-sqlite').openDatabaseAsync.mockResolvedValue(db);
  expect(await catalog.getCatalogDatabase()).toBe(db);
  expect(await offline.readOfflineDrafts('u1')).toEqual([draft]);
  expect(await offline.readOfflineEntityItems('u1', 'agreements')).toEqual([{ guid: 'agreement', name: 'Соглашение' }]);
  expect(await db.getFirstAsync("SELECT value FROM catalog_meta WHERE key = 'ota-write'")).toEqual({ value: 'committed' });
  expect(await db.getFirstAsync('PRAGMA integrity_check')).toEqual({ integrity_check: 'ok' });
});

it('repeatedly updates and searches FTS alongside drafts and survives reopening the file', async () => {
  await offline.upsertOfflineDraft('u1', draft);
  await catalog.replaceCatalog({ epoch: 'catalog', revision: '1', schemaVersion: 1, products: [
    { guid: 'p', name: 'Молоко', isActive: true, revision: '1', packages: [] },
  ] });
  for (let cycle = 2; cycle <= 50; cycle += 1) {
    const name = cycle % 2 === 0 ? 'Сыр' : 'Молоко';
    await Promise.all([
      catalog.applyCatalogChanges({ epoch: 'catalog', revision: String(cycle), schemaVersion: 1, changes: [
        { productGuid: 'p', revision: String(cycle), operation: 'UPSERT', item: {
          guid: 'p', name, isActive: true, revision: String(cycle), packages: [],
        } },
      ] }),
      offline.upsertOfflineDraft('u1', { ...draft, clientRevision: cycle }),
      offline.markOfflineDataSynced('u1'),
    ]);
    const found = await catalog.searchCatalogProducts(name, 10, 0);
    expect(found?.items).toEqual([expect.objectContaining({ guid: 'p', name })]);
    const previous = await catalog.searchCatalogProducts(cycle % 2 === 0 ? 'Молоко' : 'Сыр', 10, 0);
    expect(previous?.items).toEqual([]);
  }
  // A genuine file close/reopen verifies persistence; the native FTS finalizer
  // crash itself needs the separate Android test, not this Node SQLite adapter.
  await db.closeAsync();
  db = new SQLiteTestDatabase(join(directory, 'catalog.db'));
  jest.resetModules();
  require('expo-sqlite').openDatabaseAsync.mockResolvedValue(db);
  catalog = require('../src/features/productCatalog/data/catalogDatabase');
  offline = require('../src/features/clientOrders/offline/offlineOrdersDatabase');
  expect(await catalog.getCatalogDatabase()).not.toBeNull();
  expect((await catalog.searchCatalogProducts('Сыр', 10, 0))?.items).toHaveLength(1);
  expect(await offline.readOfflineDrafts('u1')).toEqual([{ ...draft, clientRevision: 50 }]);
  expect(await offline.readOfflineDrafts('u2')).toEqual([]);
  expect(await db.getFirstAsync('PRAGMA integrity_check')).toEqual({ integrity_check: 'ok' });
});

it('checkpoints 20 lines between snapshot pages, preserves the old FTS after disconnection and publishes a retry atomically', async () => {
  const product = (guid: string) => ({ guid, name: guid, revision: '1', isActive: true, packages: [] });
  const snapshot = { epoch: 'catalog', schemaVersion: 1 };
  const old = product('Старый');
  const fresh = Array.from({ length: 120 }, (_, i) => product(`Новый-${i}`));
  await catalog.replaceCatalog({ ...snapshot, revision: '1', products: [old] });
  const lines = fresh.slice(0, 20).map((item, i) => ({ productGuid: item.guid, quantity: i + 1 }));
  const currentDraft = { ...draft, clientRevision: 20, order: { ...draft.order, items: lines }, payload: { items: lines } };
  async function* interruptedPages() {
    yield fresh.slice(0, 100);
    await offline.upsertOfflineDraft('u1', currentDraft);
    expect((await offline.readOfflineDrafts('u1'))[0].payload.items).toEqual(lines);
    expect((await catalog.searchCatalogProducts('Старый', 1, 0))?.items).toHaveLength(1);
    expect((await catalog.searchCatalogProducts('Новый', 1, 0))?.items).toHaveLength(0);
    throw new Error('disconnected');
  }
  await expect(catalog.replaceCatalog({ ...snapshot, revision: '2', products: interruptedPages() })).rejects.toThrow('disconnected');
  expect(await catalog.readCatalogMeta()).toMatchObject({ revision: '1', productCount: 1 });
  // Opening a fresh runtime/connection after reconnecting must retain the draft.
  await db.closeAsync();
  db = new SQLiteTestDatabase(join(directory, 'catalog.db'));
  jest.resetModules();
  require('expo-sqlite').openDatabaseAsync.mockResolvedValue(db);
  catalog = require('../src/features/productCatalog/data/catalogDatabase');
  offline = require('../src/features/clientOrders/offline/offlineOrdersDatabase');
  expect((await offline.readOfflineDrafts('u1'))[0].order.items).toEqual(lines);
  await expect(catalog.replaceCatalog({ ...snapshot, revision: '2', products: fresh, expectedCount: 121 })).rejects.toThrow('Количество');
  expect((await catalog.searchCatalogProducts('Старый', 1, 0))?.items).toHaveLength(1);
  await catalog.replaceCatalog({ ...snapshot, revision: '2', products: fresh, expectedCount: fresh.length });
  expect(await catalog.readCatalogMeta()).toMatchObject({ revision: '2', productCount: 120 });
  expect((await catalog.searchCatalogProducts('Старый', 1, 0))?.items).toHaveLength(0);
  expect((await catalog.searchCatalogProducts('Новый', 1, 0))?.items).toHaveLength(1);
  expect((await offline.readOfflineDrafts('u1'))[0].payload.items).toEqual(lines);
});

it('rolls back a publication if logout occurs during native FTS replacement', async () => {
  const initial = { guid: 'old', name: 'Старый', isActive: true, revision: '1', packages: [] };
  const scope = { epoch: 'e', schemaVersion: 1 };
  await catalog.replaceCatalog({ ...scope, revision: '1', products: [initial] });
  let active = true;
  const write = db.withExclusiveTransactionAsync.bind(db);
  const spy = jest.spyOn(db, 'withExclusiveTransactionAsync').mockImplementation(task => write(async tx => {
    const exec = tx.execAsync.bind(tx);
    tx.execAsync = async sql => {
      await exec(sql);
      if (sql.includes('INSERT INTO catalog_products_fts(guid')) active = false;
    };
    await task(tx);
  }));
  try {
    await expect(catalog.replaceCatalog({ ...scope, revision: '2', products: [
      { ...initial, guid: 'new', name: 'Новый' },
    ], assertSession: () => { if (!active) throw Error('session ended'); } })).rejects.toThrow('session ended');
    expect(await catalog.readCatalogMeta()).toMatchObject({ revision: '1', productCount: 1 });
    expect((await catalog.searchCatalogProducts('Старый', 1, 0))?.items.map(item => item.guid)).toEqual(['old']);
    expect((await catalog.searchCatalogProducts('Новый', 1, 0))?.items).toEqual([]);
  } finally { spy.mockRestore(); }
});

it('allows an order checkpoint inside a single background reference page', async () => {
  const stage = await offline.beginOfflineEntitySnapshot('u1', 'agreements');
  const write = db.withExclusiveTransactionAsync.bind(db);
  let checkpoint: Promise<number> | undefined;
  const spy = jest.spyOn(db, 'withExclusiveTransactionAsync').mockImplementation(task => write(async tx => {
    const run = tx.runAsync.bind(tx);
    tx.runAsync = async (sql, ...params) => {
      if (!checkpoint && sql.includes('INSERT INTO offline_entities')) {
        checkpoint = offline.upsertOfflineDraft('u1', draft).then(async () => {
          const row = await db.getFirstAsync<{ count: number }>(
            'SELECT COUNT(*) AS count FROM offline_entities WHERE user_id=? AND entity=?', stage, 'agreements');
          return row?.count ?? 0;
        });
      }
      return run(sql, ...params);
    };
    await task(tx);
  }));
  try {
    const items = Array.from({ length: 200 }, (_, i) => ({ guid: String(i), name: `A${i}` }));
    await offline.appendOfflineEntitySnapshot(stage!, 'agreements', items);
    expect(await checkpoint).toBeGreaterThan(0);
    expect(await checkpoint).toBeLessThan(items.length);
    expect(await offline.readOfflineDrafts('u1')).toEqual([draft]);
    expect(await offline.readOfflineEntityItems('u1', 'agreements')).toEqual([]);
  } finally { spy.mockRestore(); }
});

it('prevents an older snapshot from publishing or discarding a replacement runtime snapshot', async () => {
  const current = { epoch: 'e', schemaVersion: 1 };
  const product = { guid: 'fresh', name: 'Новый', isActive: true, revision: '2', packages: [] };
  async function* oldSnapshot() {
    yield [{ ...product, guid: 'old' }];
    await catalog.replaceCatalog({ ...current, revision: '2', products: [product] });
    yield [{ ...product, guid: 'old2' }];
  }
  await expect(catalog.replaceCatalog({ ...current, revision: '1', products: oldSnapshot() })).rejects.toThrow('заменена');
  expect(await catalog.readCatalogMeta()).toMatchObject({ revision: '2', productCount: 1 });
  expect((await catalog.searchCatalogProducts('Новый', 10, 0))?.items.map(item => item.guid)).toEqual(['fresh']);
  await expect(catalog.applyCatalogChanges({ ...current, fromRevision: '1', revision: '3', changes: [] })).rejects.toThrow('версия каталога');
  expect(await catalog.readCatalogMeta()).toMatchObject({ revision: '2' });
});

it('rolls back failed catalog/FTS replacement and keeps the previous draft and index', async () => {
  await offline.upsertOfflineDraft('u1', draft);
  const product = { guid: 'p', name: 'Молоко', isActive: true, revision: '1', packages: [] };
  await catalog.replaceCatalog({ epoch: 'catalog', revision: '1', schemaVersion: 1, products: [product] });
  await expect(catalog.replaceCatalog({ epoch: 'catalog', revision: '2', schemaVersion: 1, products: [
    { ...product, name: 'Сыр' },
    { ...product, guid: 'broken', name: null as unknown as string },
  ] })).rejects.toThrow('NOT NULL constraint failed');
  expect((await catalog.searchCatalogProducts('Молоко', 10, 0))?.items).toHaveLength(1);
  expect((await catalog.searchCatalogProducts('Сыр', 10, 0))?.items).toEqual([]);
  expect(await offline.readOfflineDrafts('u1')).toEqual([draft]);
  expect(await catalog.readCatalogMeta()).toMatchObject({ revision: '1', productCount: 1 });
  await catalog.applyCatalogChanges({ epoch: 'catalog', revision: '2', schemaVersion: 1, changes: [
    { productGuid: 'p', revision: '2', operation: 'DELETE', item: null },
  ] });
  expect(await db.getFirstAsync('SELECT COUNT(*) AS count FROM catalog_products_fts')).toEqual({ count: 0 });
  expect(await offline.readOfflineDrafts('u1')).toEqual([draft]);
});

it('indexes only the final row for repeated GUIDs in one catalog delta and retains unrelated matches', async () => {
  const products = ['a', 'b', 'c'].map(guid => ({ guid, name: 'Первый', isActive: true, revision: '1', packages: [] }));
  const scope = { epoch: 'e', schemaVersion: 1 };
  await catalog.replaceCatalog({ ...scope, revision: '1', products });
  const [a,b] = products;
  await catalog.applyCatalogChanges({ ...scope, fromRevision: '1', revision: '5', changes: [
    { revision: '2', productGuid: a.guid, operation: 'DELETE', item: null },
    { revision: '3', productGuid: a.guid, operation: 'UPSERT', item: { ...a, name: 'Новый' } },
    { revision: '4', productGuid: b.guid, operation: 'UPSERT', item: { ...b, name: 'Новый' } },
    { revision: '5', productGuid: b.guid, operation: 'DELETE', item: null },
  ] });
  expect((await catalog.searchCatalogProducts('Новый', 10, 0))?.items.map(p => p.guid)).toEqual(['a']);
  expect((await catalog.searchCatalogProducts('Первый', 10, 0))?.items.map(p => p.guid)).toEqual(['c']);
  expect((await catalog.readCatalogMeta()).productCount).toBe(2);
});
it('stores shared delivery addresses for both clients and applies scoped deletes without losing other users', async () => {
  const first = { guid: 'partner:address', counterparty: { guid: 'c1' }, fullAddress: 'Street', comment: '10–18' };
  const second = { ...first, counterparty: { guid: 'c2' } };
  const snapshot = { ...meta('delivery-addresses'), schemaVersion: 2, itemCount: 2 };
  await offline.replaceOfflineEntity('u1', snapshot, [first, second]);
  await offline.replaceOfflineEntity('u2', snapshot, [first]);
  expect(await offline.readOfflineEntityItems('u1', 'delivery-addresses')).toHaveLength(2);
  expect(offline.offlineItemKey('delivery-addresses', first)).toBe(JSON.stringify(['c1', 'partner:address']));
  await offline.applyOfflineChanges('u1', { ...snapshot, revision: '2', itemCount: 1 }, [{
    revision: '2', itemKey: offline.offlineItemKey('delivery-addresses', first), operation: 'DELETE', item: null,
  }]);
  expect(await offline.readOfflineEntityItems('u1', 'delivery-addresses')).toEqual([second]);
  expect(await offline.readOfflineEntityItems('u2', 'delivery-addresses')).toEqual([first]);
  expect(await db.getFirstAsync('PRAGMA integrity_check')).toEqual({ integrity_check: 'ok' });
});

it('requires a fresh address snapshot for legacy keys without erasing usable offline rows', async () => {
  const address = { guid: 'partner:address', counterparty: { guid: 'c1' }, fullAddress: 'Street' };
  const snapshot = { ...meta('delivery-addresses'), schemaVersion: 2 };
  await offline.replaceOfflineEntity('u1', snapshot, [address]);
  await db.runAsync('UPDATE offline_entities SET item_key = ? WHERE user_id = ? AND entity = ?',
    address.guid, 'u1', 'delivery-addresses');
  expect(await offline.readOfflineDatasetMeta('u1', 'delivery-addresses')).toMatchObject({ schemaVersion: 0 });
  expect(await offline.readOfflineEntityItems('u1', 'delivery-addresses')).toEqual([address]);
  await offline.replaceOfflineEntity('u1', snapshot, [address]);
  expect(await offline.readOfflineDatasetMeta('u1', 'delivery-addresses')).toMatchObject({ schemaVersion: 2 });
});
