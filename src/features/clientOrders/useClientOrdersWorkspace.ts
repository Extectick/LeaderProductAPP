import { useDeliveryAddressPreferences } from './hooks/useDeliveryAddressPreferences';
import { visibleCustomers } from './lib/deliveryAddressPreferences';
import { API_BASE_URL } from '@/utils/config';
import { draftSelectionKey, DraftProductSelection } from './lib/draftProductSelection';
import {
  createShipmentReader, SHIPMENT_HISTORY_PAGE_SIZE, SHIPMENT_PAGES_PER_SWIPE,
  SHIPMENT_READ_BUDGET_MS, type ShipmentSlice,
} from './lib/shipmentPageReader';
import { useOrderReads } from './hooks/useOrderReads';
import equal from 'fast-deep-equal';
import type { PendingLineInputReader } from './lib/pendingLineInput';
import { OrderScreenFailed } from './screen/orderErrorRecovery';
import {orderConnectionReadUpdate} from './lib/orderConnectionStatus';
import { describeOrderListFailure, type OrderListDiagnostic } from './lib/orderListDiagnostics';
import {applyAgreementSuggestions, sanitizeAgreementSuggestions} from './lib/agreementSuggestions';
import { startOrderSummaryPolling } from './lib/orderSummaryPolling';
import { startForegroundPoll } from './lib/foregroundPoll';
import { refreshPendingSnapshot } from '@/utils/refreshPendingSnapshot';
import {refreshUnresolvedSnapshot} from '@/utils/refreshUnresolvedSnapshot';
import {DEFAULT_SUGGESTION_FIELDS, defaultsNeedRefresh, mergeDefaultSuggestions, mergeDefaultCounterparty} from './lib/defaultSuggestions';
import { applyProductPickerQuantity, type ProductQuantityChange } from './lib/productPickerQuantity';
import { useNewItemPricing } from './lib/useNewItemPricing';
import { AuthContext } from '@/context/AuthContext';
import { addMonitoringBreadcrumb } from '@/src/shared/monitoring';
import { offlineSyncStage, reportOfflineSyncFailure } from '@/src/shared/storage/offlineSyncDiagnostics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  cancelClientOrder,
  copyClientOrder,
  createClientOrder,
  deleteClientOrder,
  getClientOrderDefaults,
  getClientOrder,
  getClientOrderByClientId,
  getClientOrderStates,
  getClientOrderInvoices,
  getClientOrderInvoiceStatuses,
  getClientOrderProductsBatch,
  getClientOrderSettings,
  getClientOrders,
  getClientOrdersTodaySummary,
  putClientOrderByClientId,
  previewClientOrderAmendment,
  searchClientOrderAgreements,
  searchClientOrderContracts,
  searchClientOrderCounterparties,
  searchClientOrderDeliveryAddresses,
  searchClientOrderPriceTypes,
  searchClientOrderProducts,
  searchClientOrderWarehouses,
  submitClientOrder,
  restoreClientOrder,
  unqueueClientOrder,
  updateClientOrder,
  updateClientOrderSettings,
  type ClientOrder,
  type ClientOrderReadState,
  type ClientOrderDefaults,
  type ClientOrderInvoice,
  type ClientOrderAgreementOption,
  type ClientOrderContractOption,
  type ClientOrderCounterpartyOption,
  type ClientOrderDeliveryAddressOption,
  type ClientOrderEnumOption,
  type ClientOrderOrganization,
  type ClientOrderProduct,
  type ClientOrderPriceTypeOption,
  type ClientOrderSettings,
  type ClientOrdersListParams,
  type ClientOrdersTodaySummary,
  type ClientOrderWarehouseOption,
} from '@/utils/clientOrdersService';
import React from 'react';
import { Alert, AppState, Platform } from 'react-native';
import { isReconciledOrderOperation, isSameOrderOperation, orderChangeReview } from './lib/orderOperationIntegrity';
import { acceptedSubmissionConfirmsDeviceDraft, sameDeviceDraftInput } from './lib/deviceDraftRecovery';
import { isRealizedCanonicalOrder, matchesDeliveryDateRange, matchesOrderState, mergeOrderState, orderStateSummary } from './lib/orderStateReconciliation';
import { kickOrderOutbox, retryOrderOutboxNow, isAsyncOrderOutboxEnabled } from './offline/orderOutbox';
import { cacheRealizedOrderDetail, readLastOrderDeliveryRevision, readOrderMirror, readOrderMirrors, readReconciledOrderDrafts, refreshOrderMirrors, retireRedundantDeviceDraft } from './offline/orderOutboxDatabase';
import { orderOutboxChangeVersion, subscribeOrderOutboxChange } from './offline/orderOutboxEvents';
import { getOrderShipmentDay, getShipmentDay } from './lib/orderShipmentDates';
import { OrderPageIndex, orderIdentityKeys } from './lib/orderPageIndex';
import {
  rollShipmentWindow, shipmentPage, type ShipmentLane,
  type ShipmentPageRequest, type ShipmentWindow,
} from './lib/shipmentPageWindow';
import { clientOrdersListQuery, clientOrdersShipmentQuery, exactClientOrderNumber } from './lib/clientOrdersListQuery';
import { useServerStatus } from '@/src/shared/network/useServerStatus';
import { getServerStatus } from '@/src/shared/network/serverStatus';
import { probeClientOrdersConnection } from '@/utils/clientOrdersService';
import { useDraftAutosave } from './offline/useDraftAutosave';
import { useDraftBackups } from './offline/useDraftBackups';
import { isRecoverableLegacySaveError, legacyOrderMatches, legacySubmissionAccepted, runLegacyOrderOperation } from './lib/legacyOrderRecovery';
import { hasPriceReview, priceReviewPrompt, type PriceReviewPrompt, type PriceReviewChoice } from './lib/priceReview';
import { isLegacyDraftConflict, prepareLegacyDraftReview, prepareOrderAmendment } from './lib/orderAmendmentReview';
import { orderBusinessInputHash, preserveSubmittedVersion, persistedOrderSubmissionError, submittedVersionOf } from './lib/orderSubmissionPresentation';
import { draftReviewItemMessages, isDeviceDraftVersionConflict, isOrderVersionConflict, reviewFromError } from './lib/draftReview';
import {
  isNetworkUnavailableError as isSharedNetworkUnavailableError,
  isTechnicalErrorMessage,
  toUserErrorMessage,
} from '@/src/shared/errors/userErrorMessage';
import {
  buildNewItem,
  buildCopyPayload,
  buildLocalDraftPayload,
  buildPayload,
  computeDraftMetrics,
  createDraftCalculationCache,
  computeMarkupPercent,
  computeLineTotal,
  DEFAULT_ORDER_CURRENCY,
  normalizeClientOrderDeliveryMethod,
  emptyDraft,
  getClientOrderItems,
  getClientOrderItemsCount,
  getClientOrderDeliveryType,
  getOrderDisplayStatusLabel,
  getOrderDisplayStatus,
  mergeDraftPackagesForProduct,
  makeKey,
  makeClientOrderId,
  makeLineGuid,
  getOrderActivityAt,
  hasManualPrice,
  getDefaultClientOrderDeliveryDate,
  normalizePackageGuid,
  normalizeDraftOrder,
  orderToDraft,
  applyOrderExportValidation,
  shouldRecheckAmendmentStock,
  STATUS_LABELS,
  SYNC_LABELS,
  validateDraft,
  type ClientOrdersFilters,
  type DraftItem,
  type DraftOrder,
} from './clientOrdersShared';
import {
  getClientOrderInvoiceIdentifier,
  getClientOrderInvoicePresentation,
  hasPendingClientOrderInvoice,
} from './lib/clientOrderInvoices';
import {
  isOfflineDataReady,
  readOfflineDatasetMeta,
  readOfflineDataSyncTime,
  readOfflineDrafts,
  readOfflineDraftStamps,

  applyOfflineDraftChanges,
  canAdoptLegacyOfflineDrafts,
  type OfflineDraftStatus,
} from './offline/offlineOrdersDatabase';
import { isOfflineOrderDataSyncing, syncOfflineOrderData, type OfflineSyncTransfer } from './offline/offlineOrdersSync';
import { offlineSyncErrorMessage } from './offline/offlineSyncError';
import { applyLocalOrderOrganization, getLocalOrderSettingsSnapshot, readLocalOrderSettings, writeLocalOrderOrganization, writeLocalOrderSettings } from './offline/localOrderSettings';
import { registerAppReloadBlocker } from '@/src/shared/ota/appReloadLifecycle';
import { captureOrderGeoEvent, type OrderGeoEventInput } from '@/utils/orderGeo';

type AutosaveState = 'idle' | 'saved' | 'error';
type SaveOptions = {
  pricePolicy?: PriceReviewChoice;
  integrity?: ClientOrderSavePayload['integrity'];
  silent?: boolean;
  reason?: 'manual' | 'autosave';
  intent?: 'SAVE' | 'SUBMIT';
  localOnly?: boolean;
  serverOnly?: boolean;
  geoEvents?: OrderGeoEventInput[];
};
type DiscardDecision = 'save' | 'discard' | 'cancel';
type DiscardConfirmContext = {
  draftMode: boolean;
  hasPersistedDraft: boolean;
  blockingMessage: string | null;
};
type UseClientOrdersWorkspaceOptions = {
  pickerSelection?: React.RefObject<DraftProductSelection | null>;
  confirmPriceReview?: (prompt: PriceReviewPrompt) => Promise<PriceReviewChoice | null>;
  notifyCancelDenied?: (message: string) => void;
  /** Mobile screens use this to suspend work that is not visible to the user. */
  pendingLineInput?: React.RefObject<PendingLineInputReader | null>;
  confirmDiscard?: (context: DiscardConfirmContext) => Promise<DiscardDecision | boolean>;
  /** Mobile screens use this to suspend work that is not visible to the user. */
  screenMode?: 'orders' | 'editor';
  /** The loading shell still holds the previously selected draft. */
  editorOpening?: boolean;
  /** Keep saved server rows in reserve until the first online list has been checked. */
  verifyOrdersOnEntry?: boolean;
  sortBy?: 'shipmentDate';
  /** Customer-first desktop navigation opens documents only after an explicit selection. */
  autoSelectLatestDraft?: boolean;
  isScreenActive?: boolean;
};
type DraftSelections = {
  organization: ClientOrderOrganization | null;
  counterparty: ClientOrderCounterpartyOption | null;
  agreement: ClientOrderAgreementOption | null;
  contract: ClientOrderContractOption | null;
  warehouse: ClientOrderWarehouseOption | null;
  deliveryAddress: ClientOrderDeliveryAddressOption | null;
};
type OpenCopyOptions = { shouldOpen?: () => boolean; saveFirst?: boolean };
type ClientOrderSavePayload = ReturnType<typeof buildPayload> & {
  offlineReview?: { pricePolicy: 'ASK' | PriceReviewChoice; snapshotSyncedAt?: string };
};
type DeviceDraftEntry = {
  id: string;
  clientOrderId: string;
  clientRevision: number;
  intent: 'SAVE' | 'SUBMIT';
  status: OfflineDraftStatus;
  serverGuid: string | null;
  serverRevision: number | null;
  order: ClientOrder;
  payload: ClientOrderSavePayload;
  createdAt: string;
  updatedAt: string;
  lastSyncError?: string | null;
  syncAttempts?: number;
  nextSyncAt?: string | null;
  requiresReview?: boolean;
};

const FILTERS_STORAGE_PREFIX = 'client_orders_filters_v1';
const DEVICE_DRAFTS_STORAGE_PREFIX = 'client_orders_device_drafts_v1';
const ORDERS_CACHE_STORAGE_PREFIX = 'client_orders_list_cache_v1';
const ORDERS_ENTRY_VERIFICATION_WAIT_MS = 8_000;
const TODAY_SUMMARY_CACHE_STORAGE_PREFIX = 'client_orders_today_summary_cache_v1';
const DEVICE_DRAFT_GUID_PREFIX = 'device-order-';
const DEVICE_DRAFT_SYNC_BACKOFF_MS = [0, 15_000, 60_000, 180_000, 300_000, 600_000];
const QUEUED_ORDERS_REFRESH_INTERVAL_MS = 15_000;
const OPEN_ORDER_QUEUE_DELAYS_MS = [1_000, 3_000, 5_000, 10_000, 15_000];
const PENDING_INVOICES_REFRESH_INTERVAL_MS = 5_000;
const OPEN_ORDER_INVOICES_REFRESH_INTERVAL_MS = 15_000;
const RETURN_REVALIDATION_MS = 30_000;
const ORDERS_PAGE_SIZE = 20;
const SHIPMENT_SIDE_GRACE_MS = 350;
const ORDERS_CACHE_LIMIT = 80;
const EMPTY_ORDERS: ClientOrder[] = [];
const SHIPMENT_CACHE_LIMIT = 4;
const SHIPMENT_CACHE_FRESH_MS = 20_000;
const SHIPMENT_CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1_000;
const SHIPMENT_CACHE_PREFIX = 'client_orders_shipment_windows_v1';
const ordersCacheWrites = new Map<string, Promise<void>>();

type ShipmentRead = { scope: string; controller: AbortController };
type ShipmentReadLane = 'jump' | 'older' | 'newer';
type OrderListResponse = Awaited<ReturnType<typeof getClientOrders>>;
type SavedShipmentWindow = {
  day: string; signature: string; storedAt: number; rows: ClientOrder[];
};
type WarmShipmentWindow = SavedShipmentWindow & {
  userId: string; window: ShipmentWindow; meta?: OrderListResponse['meta'];
};
const shipmentStorageWrites = new Map<string, Promise<void>>();

function shipmentWindowKey(scope: string, day: string) { return JSON.stringify([scope, day]); }

function rememberShipmentWindow(warmShipmentWindows: Map<string, WarmShipmentWindow>, entry: WarmShipmentWindow) {
  const key = shipmentWindowKey(entry.window.scope, entry.day);
  warmShipmentWindows.delete(key);
  warmShipmentWindows.set(key, entry);
  while (warmShipmentWindows.size > SHIPMENT_CACHE_LIMIT) {
    warmShipmentWindows.delete(warmShipmentWindows.keys().next().value!);
  }
}

const {
  shipmentPaginationQuery, shipmentWindowQuery, pendingShipmentPage, verifiedAgeIsCurrent, readShipmentPage, shipmentCursor,
  shipmentWindowBounds, readShipmentWindowSlice, waitForShipmentSide, settleShipmentSide,
  mergeShipmentWindowPage,
} = createShipmentReader(orderMatchesFilters, reconcileOrderListSummary, isNetworkUnavailableError);

type OrdersCacheEntry = {
  signature: string;
  orders: ClientOrder[];
  meta: {
    total: number;
    limit: number;
    offset: number;
    hasMore?: boolean;
    statusCounts: Record<string, number>;
  };
  nextOffset: number;
  storedAt: string;
};

type TodaySummaryCacheEntry = {
  date: string;
  summary: ClientOrdersTodaySummary;
};

const OMSK_DATE_FORMATTER = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Asia/Omsk',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function getOmskDateKey(date = new Date()) {
  const parts = OMSK_DATE_FORMATTER.formatToParts(date);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;
  if (!year || !month || !day) throw new Error('Не удалось определить текущую дату');
  return `${year}-${month}-${day}`;
}

function sanitizeTodaySummary(value: unknown, expectedDate: string): ClientOrdersTodaySummary | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<ClientOrdersTodaySummary>;
  if (raw.date !== expectedDate || typeof raw.calculatedAt !== 'string') return null;
  if (
    typeof raw.ordersCount !== 'number' || !Number.isFinite(raw.ordersCount) ||
    typeof raw.clientsCount !== 'number' || !Number.isFinite(raw.clientsCount) ||
    typeof raw.totalAmount !== 'number' || !Number.isFinite(raw.totalAmount) ||
    typeof raw.profitAvailable !== 'boolean' ||
    typeof raw.missingReceiptPriceCount !== 'number' || !Number.isFinite(raw.missingReceiptPriceCount) ||
    (raw.profit !== null && (typeof raw.profit !== 'number' || !Number.isFinite(raw.profit)))
  ) return null;
  const profitBasisAmount = typeof raw.profitBasisAmount === 'number' && Number.isFinite(raw.profitBasisAmount)
    ? raw.profitBasisAmount
    : raw.profitAvailable ? raw.totalAmount : 0;
  const profitabilityPercent = typeof raw.profitabilityPercent === 'number' && Number.isFinite(raw.profitabilityPercent)
    ? raw.profitabilityPercent
    : raw.profitAvailable && raw.profit !== null && profitBasisAmount !== 0
      ? raw.profit / profitBasisAmount * 100
      : null;
  return {
    date: raw.date,
    ordersCount: Math.max(0, raw.ordersCount),
    clientsCount: Math.max(0, raw.clientsCount),
    totalAmount: raw.totalAmount,
    profit: raw.profit,
    profitAvailable: raw.profitAvailable,
    profitBasisAmount,
    profitabilityPercent,
    missingReceiptPriceCount: Math.max(0, raw.missingReceiptPriceCount),
    skippedReceiptPriceCount: typeof raw.skippedReceiptPriceCount === 'number' && Number.isFinite(raw.skippedReceiptPriceCount)
      ? Math.max(0, raw.skippedReceiptPriceCount)
      : Math.max(0, raw.missingReceiptPriceCount),
    currency: 'RUB',
    calculatedAt: raw.calculatedAt,
    stale: raw.stale === true,
    ...(typeof raw.fetchedAt === 'string' && Number.isFinite(Date.parse(raw.fetchedAt)) ? {fetchedAt: raw.fetchedAt} : {}),
    ...(typeof raw.refreshPending === 'boolean' ? {refreshPending: raw.refreshPending} : {}),
  };
}

function sanitizeTodaySummaryCacheEntry(value: unknown, expectedDate: string): TodaySummaryCacheEntry | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<TodaySummaryCacheEntry>;
  if (raw.date !== expectedDate) return null;
  const summary = sanitizeTodaySummary(raw.summary, expectedDate);
  return summary ? { date: expectedDate, summary: {...summary, stale: true, refreshPending: false} } : null;
}

async function readStoredTodaySummary(storageKey: string, date: string) {
  try {
    const raw = Platform.OS === 'web' && typeof window !== 'undefined'
      ? window.localStorage.getItem(storageKey)
      : await AsyncStorage.getItem(storageKey);
    if (!raw) return null;
    return sanitizeTodaySummaryCacheEntry(JSON.parse(raw), date);
  } catch {
    return null;
  }
}

async function writeStoredTodaySummary(storageKey: string, entry: TodaySummaryCacheEntry) {
  const payload = JSON.stringify(entry);
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.localStorage.setItem(storageKey, payload);
    return;
  }
  await AsyncStorage.setItem(storageKey, payload);
}

function emptyFilters(): ClientOrdersFilters {
  return {
    search: '',
    statuses: [],
    counterpartyGuid: '',
    amountMin: '',
    amountMax: '',
    deliveryDateFrom: '',
    deliveryDateTo: '',
    deliveryMethod: '',
    updatedFrom: '',
    updatedTo: '',
    itemsMin: '',
    itemsMax: '',
    syncState: '',
    organizationGuid: '',
    warehouseGuid: '',
    priceTypeGuid: '',
    hasNumber1c: '',
    onlyProblems: false,
  };
}

function sanitizeStoredFilters(value: unknown): ClientOrdersFilters | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<ClientOrdersFilters>;
  const legacyStatus = typeof (raw as { status?: unknown }).status === 'string' ? String((raw as { status?: string }).status).trim() : '';
  const rawStatuses = Array.isArray(raw.statuses)
    ? raw.statuses
    : legacyStatus
      ? [legacyStatus]
      : [];
  return {
    ...emptyFilters(),
    search: typeof raw.search === 'string' ? raw.search : '',
    statuses: Array.from(new Set(rawStatuses.map((item) => String(item || '').trim()).filter(Boolean))),
    counterpartyGuid: typeof raw.counterpartyGuid === 'string' ? raw.counterpartyGuid : '',
    amountMin: typeof raw.amountMin === 'string' ? raw.amountMin : '',
    amountMax: typeof raw.amountMax === 'string' ? raw.amountMax : '',
    deliveryDateFrom: typeof raw.deliveryDateFrom === 'string' ? raw.deliveryDateFrom : '',
    deliveryDateTo: typeof raw.deliveryDateTo === 'string' ? raw.deliveryDateTo : '',
    deliveryMethod: raw.deliveryMethod === 'pickup' || raw.deliveryMethod === 'delivery' ? raw.deliveryMethod : '',
    updatedFrom: typeof raw.updatedFrom === 'string' ? raw.updatedFrom : '',
    updatedTo: typeof raw.updatedTo === 'string' ? raw.updatedTo : '',
    itemsMin: typeof raw.itemsMin === 'string' ? raw.itemsMin : '',
    itemsMax: typeof raw.itemsMax === 'string' ? raw.itemsMax : '',
    syncState: typeof raw.syncState === 'string' ? raw.syncState : '',
    organizationGuid: typeof raw.organizationGuid === 'string' ? raw.organizationGuid : '',
    warehouseGuid: typeof raw.warehouseGuid === 'string' ? raw.warehouseGuid : '',
    priceTypeGuid: typeof raw.priceTypeGuid === 'string' ? raw.priceTypeGuid : '',
    hasNumber1c: typeof raw.hasNumber1c === 'string' ? raw.hasNumber1c : '',
    onlyProblems: raw.onlyProblems === true,
  };
}

async function readStoredFilters(storageKey: string) {
  try {
    const raw = Platform.OS === 'web' && typeof window !== 'undefined'
      ? window.localStorage.getItem(storageKey)
      : await AsyncStorage.getItem(storageKey);
    if (!raw) return null;
    return sanitizeStoredFilters(JSON.parse(raw));
  } catch {
    return null;
  }
}

async function writeStoredFilters(storageKey: string, filters: ClientOrdersFilters) {
  const payload = JSON.stringify(filters);
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.localStorage.setItem(storageKey, payload);
    return;
  }
  await AsyncStorage.setItem(storageKey, payload);
}

async function removeStoredFilters(storageKey: string) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.localStorage.removeItem(storageKey);
    return;
  }
  await AsyncStorage.removeItem(storageKey);
}

function ordersFilterSignature(filters: ClientOrdersFilters) {
  return JSON.stringify({
    search: filters.search.trim(),
    statuses: [...filters.statuses].sort(),
    counterpartyGuid: filters.counterpartyGuid,
    amountMin: filters.amountMin.trim(),
    amountMax: filters.amountMax.trim(),
    deliveryDateFrom: filters.deliveryDateFrom.trim(),
    deliveryDateTo: filters.deliveryDateTo.trim(),
    ...(filters.deliveryMethod ? { deliveryMethod: filters.deliveryMethod } : {}),
    updatedFrom: filters.updatedFrom.trim(),
    updatedTo: filters.updatedTo.trim(),
    itemsMin: filters.itemsMin.trim(),
    itemsMax: filters.itemsMax.trim(),
    syncState: filters.syncState,
    organizationGuid: filters.organizationGuid,
    warehouseGuid: filters.warehouseGuid,
    priceTypeGuid: filters.priceTypeGuid,
    hasNumber1c: filters.hasNumber1c,
    onlyProblems: filters.onlyProblems === true,
  });
}

const UNFILTERED_ORDERS_SIGNATURE = ordersFilterSignature(emptyFilters());

function sanitizeCachedOrders(value: unknown): ClientOrder[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object' || typeof (item as ClientOrder).guid !== 'string') return [];
    const order = item as ClientOrder;
    return [{
      ...order,
      items: Array.isArray(order.items) ? order.items : [],
      events: Array.isArray(order.events) ? order.events : [],
    }];
  });
}

async function readSavedShipmentWindows(userId: string): Promise<SavedShipmentWindow[]> {
  if (Platform.OS === 'web' || userId === 'anonymous') return [];
  try {
    const raw = JSON.parse(await AsyncStorage.getItem(`${SHIPMENT_CACHE_PREFIX}:${userId}`) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw.slice(0, SHIPMENT_CACHE_LIMIT).flatMap((entry: Partial<SavedShipmentWindow>) => {
      if (!entry || typeof entry.day !== 'string' || getShipmentDay(entry.day) !== entry.day
        || typeof entry.signature !== 'string' || typeof entry.storedAt !== 'number'
        || Date.now() < entry.storedAt || Date.now() - entry.storedAt >= SHIPMENT_CACHE_MAX_AGE_MS) return [];
      const rows = sanitizeCachedOrders(entry.rows).slice(0, ORDERS_CACHE_LIMIT).filter(order => !isDeviceOnlyOrder(order));
      return rows.some(order => getOrderShipmentDay(order) === entry.day)
        ? [{ day: entry.day, signature: entry.signature, storedAt: entry.storedAt, rows }]
        : [];
    });
  } catch { return []; }
}

function writeSavedShipmentWindows(userId: string, entry?: SavedShipmentWindow) {
  if (Platform.OS === 'web' || userId === 'anonymous') return;
  const key = `${SHIPMENT_CACHE_PREFIX}:${userId}`;
  const previous = shipmentStorageWrites.get(userId);
  const task = Promise.resolve(previous).then(async () => {
    if (!entry) {
      await AsyncStorage.removeItem(key);
      return;
    }
    const windows = await readSavedShipmentWindows(userId);
    const next = [entry, ...windows.filter(value => value.signature !== entry.signature || value.day !== entry.day)];
    await AsyncStorage.setItem(key, JSON.stringify(next.slice(0, SHIPMENT_CACHE_LIMIT)));
  }).catch(() => { /* Local order summaries are disposable. */ }).finally(() => {
    if (shipmentStorageWrites.get(userId) === task) shipmentStorageWrites.delete(userId);
  });
  shipmentStorageWrites.set(userId, task);
}

function sanitizeOrdersCacheEntry(value: unknown, signature: string, acceptEmpty = false): OrdersCacheEntry | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<OrdersCacheEntry>;
  if (raw.signature !== signature || !Array.isArray(raw.orders)) return null;
  const orders = sanitizeCachedOrders(raw.orders);
  if (!orders.length && (!acceptEmpty || raw.orders.length > 0)) return null;
  const meta = raw.meta && typeof raw.meta === 'object'
    ? raw.meta
    : { total: orders.length, limit: ORDERS_PAGE_SIZE, offset: 0, statusCounts: {} };
  return {
    signature,
    orders,
    meta: {
      total: typeof meta.total === 'number' ? meta.total : orders.length,
      limit: typeof meta.limit === 'number' ? meta.limit : ORDERS_PAGE_SIZE,
      offset: typeof meta.offset === 'number' ? meta.offset : 0,
      hasMore: typeof meta.hasMore === 'boolean' ? meta.hasMore : undefined,
      statusCounts: meta.statusCounts && typeof meta.statusCounts === 'object' ? meta.statusCounts : {},
    },
    nextOffset: typeof raw.nextOffset === 'number' ? Math.max(0, raw.nextOffset) : orders.length,
    storedAt: typeof raw.storedAt === 'string' ? raw.storedAt : new Date(0).toISOString(),
  };
}

async function readStoredOrdersCache(storageKey: string, signatures: readonly string[], acceptEmpty = false) {
  try {
    const raw = Platform.OS === 'web' && typeof window !== 'undefined'
      ? window.localStorage.getItem(storageKey)
      : await AsyncStorage.getItem(storageKey);
    if (!raw) return null;
    const entry = JSON.parse(raw);
    for (const signature of signatures) {
      const page = sanitizeOrdersCacheEntry(entry, signature, acceptEmpty);
      if (page) return page;
    }
    return null;
  } catch {
    return null;
  }
}

function updateStoredOrdersCache(storageKey: string, write: () => Promise<void>) {
  const task = Promise.resolve(ordersCacheWrites.get(storageKey)).then(write).catch(() => {
    // This is a disposable list cache, not the durable SQLite draft store.
    // A failed cache write must not turn a successful send into an unhandled error.
  }).finally(() => { if (ordersCacheWrites.get(storageKey) === task) ordersCacheWrites.delete(storageKey); });
  ordersCacheWrites.set(storageKey, task);
  return task;
}

function writeStoredOrdersCache(storageKey: string, entry: OrdersCacheEntry) {
  return updateStoredOrdersCache(storageKey, async () => {
    const payload = JSON.stringify(entry);
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.localStorage.setItem(storageKey, payload);
    else await AsyncStorage.setItem(storageKey, payload);
  });
}

function removeDeletedOrderFromCache(storageKey: string, keep: (order: ClientOrder) => boolean) {
  return updateStoredOrdersCache(storageKey, async () => {
    const web = Platform.OS === 'web' && typeof window !== 'undefined';
    const raw = web ? window.localStorage.getItem(storageKey) : await AsyncStorage.getItem(storageKey);
    if (!raw) return;
    const cache = JSON.parse(raw) as OrdersCacheEntry;
    if (!Array.isArray(cache.orders)) return;
    const orders = sanitizeCachedOrders(cache.orders).filter(keep);
    const removed = cache.orders.length - orders.length;
    if (removed <= 0) return;
    const payload = JSON.stringify({ ...cache, orders, nextOffset: Math.max(0, cache.nextOffset - removed),
      meta: { ...cache.meta, total: Math.max(0, cache.meta.total - removed) },
    });
    if (web) window.localStorage.setItem(storageKey, payload);
    else await AsyncStorage.setItem(storageKey, payload);
  });
}

function uniqueDeviceDraftEntries(entries: DeviceDraftEntry[]): DeviceDraftEntry[] {
  const unique = new Map<string, DeviceDraftEntry>();
  for (const entry of entries) {
    const previous = unique.get(entry.clientOrderId);
    if (!previous || entry.clientRevision > previous.clientRevision
      || (entry.clientRevision === previous.clientRevision && entry.updatedAt > previous.updatedAt)) {
      unique.set(entry.clientOrderId, entry);
    }
  }
  return [...unique.values()];
}

function sanitizeDeviceDraftEntries(value: unknown): DeviceDraftEntry[] {
  if (!Array.isArray(value)) return [];
  return uniqueDeviceDraftEntries(value.flatMap((entry) => {
    if (!entry || typeof entry !== 'object') return [];
    const raw = entry as Partial<DeviceDraftEntry>;
    if (!raw.id || typeof raw.id !== 'string') return [];
    if (!raw.order || typeof raw.order !== 'object') return [];
    if (!raw.payload || typeof raw.payload !== 'object') return [];
    return [{
      id: raw.id,
      clientOrderId:
        typeof raw.clientOrderId === 'string' && raw.clientOrderId
          ? raw.clientOrderId
          : typeof (raw.order as ClientOrder).clientOrderId === 'string' && (raw.order as ClientOrder).clientOrderId
            ? (raw.order as ClientOrder).clientOrderId!
            : `legacy:${raw.id}`,
      clientRevision:
        typeof raw.clientRevision === 'number' && Number.isFinite(raw.clientRevision)
          ? Math.max(1, raw.clientRevision)
          : Math.max(1, Number((raw.order as ClientOrder).clientRevision || 1)),
      intent: raw.intent === 'SUBMIT' ? 'SUBMIT' : 'SAVE',
      status: !isAsyncOrderOutboxEnabled() && raw.status === 'SENDING' ? 'SEND_ERROR' : raw.status && ['ON_DEVICE', 'READY_TO_SEND', 'PRICE_REVIEW', 'NEEDS_EDIT', 'SENDING', 'SEND_ERROR', 'API_ACCEPTED'].includes(raw.status)
        ? raw.status
        : raw.intent === 'SUBMIT' ? 'NEEDS_EDIT' : 'ON_DEVICE',
      serverGuid: typeof raw.serverGuid === 'string' && raw.serverGuid ? raw.serverGuid : null,
      serverRevision: typeof raw.serverRevision === 'number' ? raw.serverRevision : null,
      order: {
        ...(raw.order as ClientOrder),
        offlineDraftStatus: !isAsyncOrderOutboxEnabled() && raw.status === 'SENDING' ? 'SEND_ERROR' : raw.status && ['ON_DEVICE', 'READY_TO_SEND', 'PRICE_REVIEW', 'NEEDS_EDIT', 'SENDING', 'SEND_ERROR', 'API_ACCEPTED'].includes(raw.status)
          ? raw.status
          : raw.intent === 'SUBMIT' ? 'NEEDS_EDIT' : 'ON_DEVICE',
        items: Array.isArray((raw.order as ClientOrder).items) ? (raw.order as ClientOrder).items : [],
        events: Array.isArray((raw.order as ClientOrder).events) ? (raw.order as ClientOrder).events : [],
      } as ClientOrder,
      payload: raw.payload,
      createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
      lastSyncError: typeof raw.lastSyncError === 'string' ? raw.lastSyncError : null,
      syncAttempts: typeof raw.syncAttempts === 'number' && Number.isFinite(raw.syncAttempts) ? Math.max(0, raw.syncAttempts) : 0,
      nextSyncAt: typeof raw.nextSyncAt === 'string' && raw.nextSyncAt ? raw.nextSyncAt : null,
      requiresReview: raw.requiresReview === true,
    }];
  }));
}

const recoveryWrites = new Map<string, Promise<void>>();

async function readStoredDeviceDrafts(storageKey: string, userId: string, ids?: readonly string[], signal?: AbortSignal) {
  const pendingRecovery = recoveryWrites.get(storageKey);
  if (pendingRecovery) await pendingRecovery;
  if (Platform.OS !== 'web') {
    const stored = ids ? await readOfflineDrafts(userId, ids) : await readOfflineDrafts(userId, undefined, signal);
    if (signal?.aborted) throw new Error('Draft read cancelled');
    if (ids || stored.length) {
      return sanitizeDeviceDraftEntries(stored.map((entry) => ({
        ...entry,
        lastSyncError: entry.lastSendError,
        syncAttempts: 0,
        nextSyncAt: null,
      })));
    }
    const legacyRaw = await AsyncStorage.getItem(storageKey);
    if (!legacyRaw) return [];
    if (!await canAdoptLegacyOfflineDrafts()) return [];
    const legacy = sanitizeDeviceDraftEntries(JSON.parse(legacyRaw)).map((entry) => ({
      ...entry,
      status: entry.intent === 'SUBMIT' ? 'NEEDS_EDIT' as const : 'ON_DEVICE' as const,
    }));
    const migrated = await applyOfflineDraftChanges(userId, legacy.map((entry) => ({
      ...entry,
      lastSendError: entry.lastSyncError ?? null,
    })));
    // AsyncStorage is removed only after the SQLite transaction succeeded.
    if (migrated) await AsyncStorage.removeItem(storageKey);
    return legacy;
  }
  const raw = Platform.OS === 'web' && typeof window !== 'undefined'
    ? window.localStorage.getItem(storageKey)
    : await AsyncStorage.getItem(storageKey);
  if (!raw) return [];
  return sanitizeDeviceDraftEntries(JSON.parse(raw));
}

async function writeStoredDeviceDrafts(storageKey: string, userId: string, entries: DeviceDraftEntry[], previous: DeviceDraftEntry[], writer?: symbol) {
  if (Platform.OS !== 'web') {
    const old = new Map(previous.map(entry => [entry.clientOrderId, entry]));
    const nextIds = new Set(entries.map(entry => entry.clientOrderId));
    const saved = await applyOfflineDraftChanges(userId, entries.filter(entry => old.get(entry.clientOrderId) !== entry).map((entry) => ({
      ...entry,
      lastSendError: entry.lastSyncError ?? null,
    })), previous.filter(entry => !nextIds.has(entry.clientOrderId)), writer);
    if (!saved) throw new Error('SQLite draft storage is unavailable');
    return;
  }
  const payload = JSON.stringify(entries);
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.localStorage.setItem(storageKey, payload);
    return;
  }
  await AsyncStorage.setItem(storageKey, payload);
}

function userErrorMessage(error: unknown, fallback: string) {
  if (isSharedNetworkUnavailableError(error)) return toUserErrorMessage(error, fallback);
  if (isTechnicalErrorMessage(error)) return fallback;
  const message = error instanceof Error ? error.message.trim() : '';
  const lower = message.toLocaleLowerCase('ru');
  const looksTechnical =
    !message ||
    message.startsWith('{') ||
    message.startsWith('[') ||
    message.startsWith('<!DOCTYPE') ||
    message.includes('errorId=') ||
    message.includes('HTTP ') ||
    message.includes('"path"') ||
    message.includes('"code"') ||
    message.includes('ZodError') ||
    message.includes('INTERNAL_ERROR') ||
    message.includes('Непредвиденная ошибка') ||
    message.includes('Поле объекта не обнаружено') ||
    message.includes('Метод объекта не обнаружен') ||
    message.includes('expected number') ||
    message.includes('\n    at ') ||
    lower.includes('timeout') ||
    lower.includes('failed to fetch');
  return looksTechnical ? fallback : message.slice(0, 240);
}

function isRevisionConflictError(error: unknown) {
  const record = error as { status?: number; message?: string } | null;
  const message = error instanceof Error ? error.message : record?.message || '';
  return (
    record?.status === 409 ||
    message.toLocaleLowerCase('ru').includes('версия заказа устарела')
  );
}

function emptySelections(): DraftSelections {
  return {
    organization: null,
    counterparty: null,
    agreement: null,
    contract: null,
    warehouse: null,
    deliveryAddress: null,
  };
}

function selectionsFromOrder(order: ClientOrder): DraftSelections {
  return {
    organization: order.organization || null,
    counterparty: order.counterparty || null,
    agreement: order.agreement || null,
    contract: order.contract || null,
    warehouse: order.warehouse || null,
    deliveryAddress: order.deliveryAddress || null,
  };
}

function buildDraftBase(settings: ClientOrderSettings | null) {
  return {
    organizationGuid: settings?.preferredOrganization?.guid || '',
    deliveryDate: getDefaultClientOrderDeliveryDate(),
    currency: DEFAULT_ORDER_CURRENCY,
    priceTypeGuid: null,
    priceTypeName: null,
    paymentForm: null,
    deliveryMethod: null,
  };
}

function buildPricingContextSignature(draft: DraftOrder) {
  if (!draft.organizationGuid || !draft.counterpartyGuid || !draft.items.length) return '';
  return [
    draft.organizationGuid,
    draft.counterpartyGuid,
    draft.agreementGuid || '',
    draft.warehouseGuid || '',
    draft.priceTypeGuid || '',
  ].join('||');
}

// A single product may appear twice at different sales prices in the same order.
async function readOrderLineProducts(
  draft: DraftOrder, lines: DraftItem[],
  options: { denied?: Set<string>; onlineOnly?: boolean; priceType?: ClientOrderPriceTypeOption | null; receiptPriceAt?: string; signal: AbortSignal; expectedUserId?: number; priority?: 'background' | 'visible' },
) {
  const groups = new Map<string, DraftItem[]>();
  const override = options && Object.prototype.hasOwnProperty.call(options, 'priceType');
  for (const line of lines) {
    if (!line.productGuid || line.isCancelled) continue;
    const type = (override ? options.priceType?.guid : line.priceTypeGuid || draft.priceTypeGuid) || '';
    const group = groups.get(type);
    if (group) group.push(line);
    else groups.set(type, [line]);
  }
  const byLine = new Map<string, ClientOrderProduct | null>();
  await Promise.all(Array.from(groups, async ([type, group]) => {
    try {
      const products = await getClientOrderProductsBatch({
        productGuids: [...new Set(group.map(line => line.productGuid))],
        organizationGuid: draft.organizationGuid || undefined, counterpartyGuid: draft.counterpartyGuid,
        agreementGuid: draft.agreementGuid || undefined, warehouseGuid: draft.warehouseGuid || undefined,
        priceTypeGuid: type || undefined, receiptPriceAt: options.receiptPriceAt,
      }, {signal: options.signal, expectedUserId: options.expectedUserId, priority: options.priority, ...(options.onlineOnly ? {onlineOnly: true} : {})});
      const byProduct = new Map(products.map(product => [product.guid, product]));
      for (const line of group) {
        const product = byProduct.get(line.productGuid);
        if (product) byLine.set(line.key, product);
      }
    } catch (error) {
      if ((error as {status?: number})?.status === 403) {
        for (const line of group) options.denied?.add(line.key);
      }
      for (const line of group) byLine.set(line.key, null);
    }
  }));
  return byLine;
}

function includesSearchToken(value: string | null | undefined, search: string) {
  return (value || '').toLowerCase().includes(search);
}

function normalizeFilterSearch(search: string) {
  return search.trim().toLowerCase();
}

function normalizeSearchTokens(search: string) {
  return normalizeFilterSearch(search)
    .split(/\s+/)
    .map((token) => token.trim())
    .filter(Boolean);
}

function parseFilterAmount(value: string) {
  const normalized = value.trim().replace(/\s/g, '').replace(',', '.');
  if (!normalized) return null;
  const amount = Number(normalized);
  return Number.isFinite(amount) ? amount : null;
}

function parseFilterInteger(value: string) {
  const normalized = value.trim().replace(/\s/g, '');
  if (!normalized) return null;
  const amount = Number(normalized);
  return Number.isFinite(amount) ? Math.trunc(amount) : null;
}

function parseFilterDate(value: string) {
  const normalized = value.trim();
  if (!normalized) return null;
  const dotted = normalized.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  const iso = normalized.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const next = dotted ? `${dotted[3]}-${dotted[2]}-${dotted[1]}` : iso ? normalized : '';
  if (!next) return null;
  const date = new Date(`${next}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date.getTime();
}

function parseOrderDate(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.getTime();
}

function orderHasPriceType(order: ClientOrder, priceTypeGuid: string) {
  if (!priceTypeGuid) return true;
  if (order.matchedPriceTypeGuid === priceTypeGuid || order.priceType?.guid === priceTypeGuid) return true;
  if ((order as ClientOrder & {linePriceTypeGuids?: string[]}).linePriceTypeGuids?.includes(priceTypeGuid)) return true;
  return getClientOrderItems(order).some((item) => item.priceType?.guid === priceTypeGuid);
}

function orderHasProblem(order: ClientOrder) {
  return !!(
    (order.shipmentProhibited && !order.isPostedIn1c) ||
    order.lastExportError ||
    order.last1cError ||
    order.cancelRequestedAt ||
    ['ERROR', 'FAILED', 'CONFLICT', 'CANCEL_REQUESTED'].includes(order.syncState)
  );
}

function orderIsApplicationOnlyDraft(order: ClientOrder) {
  return !order.number1c;
}

function orderWorkspaceRank(order: ClientOrder) {
  return orderIsApplicationOnlyDraft(order) ? 0 : 1;
}

function orderDocumentDate(order: ClientOrder) {
  if (orderIsApplicationOnlyDraft(order)) {
    return parseOrderDate(getOrderActivityAt(order)) ?? parseOrderDate(order.createdAt) ?? 0;
  }
  return parseOrderDate(order.date1c)
    ?? parseOrderDate(order.createdAt)
    ?? parseOrderDate(getOrderActivityAt(order))
    ?? 0;
}

function orderMatchesFilters(order: ClientOrder, filters: ClientOrdersFilters) {
  const statuses = Array.isArray(filters.statuses) ? filters.statuses.filter(Boolean) : [];
  if (statuses.length && !statuses.includes(getOrderDisplayStatus(order))) return false;
  if (filters.counterpartyGuid && order.counterparty?.guid !== filters.counterpartyGuid) return false;
  if (filters.syncState && order.syncState !== filters.syncState) return false;
  if (filters.organizationGuid && order.organization?.guid !== filters.organizationGuid) return false;
  if (filters.warehouseGuid && order.warehouse?.guid !== filters.warehouseGuid) return false;
  if (filters.priceTypeGuid && !orderHasPriceType(order, filters.priceTypeGuid)) return false;
  if (filters.deliveryMethod && getClientOrderDeliveryType(order.deliveryMethod) !== filters.deliveryMethod) return false;
  if (filters.hasNumber1c === 'yes' && !order.number1c) return false;
  if (filters.hasNumber1c === 'no' && order.number1c) return false;
  if (filters.onlyProblems && !orderHasProblem(order)) return false;
  if (filters.amountMin || filters.amountMax) {
    const amount = Number(order.totalAmount || 0);
    const min = parseFilterAmount(filters.amountMin);
    const max = parseFilterAmount(filters.amountMax);
    if (min !== null && amount < min) return false;
    if (max !== null && amount > max) return false;
  }
  if (filters.itemsMin || filters.itemsMax) {
    const count = getClientOrderItemsCount(order);
    const min = parseFilterInteger(filters.itemsMin);
    const max = parseFilterInteger(filters.itemsMax);
    if (min !== null && count < min) return false;
    if (max !== null && count > max) return false;
  }
  if (filters.deliveryDateFrom || filters.deliveryDateTo) {
    const date = getOrderShipmentDay(order);
    const from = getShipmentDay(filters.deliveryDateFrom);
    const to = getShipmentDay(filters.deliveryDateTo);
    if (from !== null && (date === null || date < from)) return false;
    if (to !== null && (date === null || date > to)) return false;
  }
  if (filters.updatedFrom || filters.updatedTo) {
    const date = parseOrderDate(order.updatedAt || order.sourceUpdatedAt || order.createdAt);
    const from = parseFilterDate(filters.updatedFrom);
    const to = parseFilterDate(filters.updatedTo);
    if (from !== null && (date === null || date < from)) return false;
    if (to !== null && (date === null || date > to + 86_399_999)) return false;
  }

  const exactNumber = exactClientOrderNumber(filters.search);
  if (exactNumber) return exactClientOrderNumber(order.number1c) === exactNumber;

  const searchTokens = normalizeSearchTokens(filters.search);
  if (!searchTokens.length) return true;

  const searchableValues = [
    order.guid,
    order.number1c,
    order.comment,
    order.organization?.name,
    order.counterparty?.name,
    order.status,
    getOrderDisplayStatusLabel(order),
    order.status1c,
    order.currentState1c,
    order.documentStatus1c,
  ];
  return searchTokens.every((token) => searchableValues.some((value) => includesSearchToken(value, token)));
}

function compareWorkspaceOrders(a: ClientOrder, b: ClientOrder) {
  const rankDiff = orderWorkspaceRank(a) - orderWorkspaceRank(b);
  if (rankDiff !== 0) return rankDiff;
  const documentDateDiff = orderDocumentDate(b) - orderDocumentDate(a);
  if (documentDateDiff !== 0) return documentDateDiff;
  const createdDiff = (parseOrderDate(b.createdAt) ?? 0) - (parseOrderDate(a.createdAt) ?? 0);
  if (createdDiff !== 0) return createdDiff;
  return String(b.guid).localeCompare(String(a.guid));
}

function compareShipmentDays(a: ClientOrder, b: ClientOrder) {
  const left = getOrderShipmentDay(a) ?? '';
  const right = getOrderShipmentDay(b) ?? '';
  return left === right ? 0 : left > right ? -1 : 1;
}

function sortClientOrdersForWorkspace(items: ClientOrder[]) {
  return [...items].sort(compareWorkspaceOrders);
}

function makeDeviceDraftGuid() {
  return `${DEVICE_DRAFT_GUID_PREFIX}${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function isDeviceDraftGuid(guid?: string | null) {
  return !!guid && guid.startsWith(DEVICE_DRAFT_GUID_PREFIX);
}

function isNetworkUnavailableError(error: unknown) {
  if (isSharedNetworkUnavailableError(error)) return true;
  const record = error as { status?: number; errorCode?: string; message?: string } | null;
  const message = String(record?.message || '').toLowerCase();
  return (
    record?.status === 0 ||
    record?.errorCode === 'NETWORK_UNAVAILABLE' ||
    message.includes('network request failed') ||
    message.includes('failed to fetch') ||
    message.includes('network error') ||
    message.includes('request timeout') ||
    message.includes('ошибка сети') ||
    message.includes('нет соединения') ||
    message.includes('не удалось подключиться')
  );
}

function isTransientDeviceDraftSyncError(error: unknown) {
  const record = error as { status?: number } | null;
  return isNetworkUnavailableError(error) || record?.status === 502 || record?.status === 503 || record?.status === 504;
}

function getDeviceDraftBackoffMs(attempts: number) {
  const index = Math.min(Math.max(attempts, 0), DEVICE_DRAFT_SYNC_BACKOFF_MS.length - 1);
  return DEVICE_DRAFT_SYNC_BACKOFF_MS[index];
}

function isDeviceDraftSyncDue(entry: DeviceDraftEntry, nowMs = Date.now()) {
  if (entry.requiresReview) return false;
  if (!entry.nextSyncAt) return true;
  const nextTime = Date.parse(entry.nextSyncAt);
  return Number.isNaN(nextTime) || nextTime <= nowMs;
}

function isQueuedClientOrder(order?: Pick<ClientOrder, 'status' | 'syncState'> | null) {
  return order?.syncState === 'QUEUED' || order?.syncState === 'CANCEL_REQUESTED';
}

function isDeviceOnlyOrder(order: ClientOrder) {
  return order.origin === 'device' || isDeviceDraftGuid(order.guid);
}

function isSameListOrder(left: ClientOrder, right: ClientOrder) {
  const keys = new Set(orderIdentityKeys(left));
  return orderIdentityKeys(right).some(key => keys.has(key));
}

function isOlderSubmissionSummary(current: ClientOrder, summary: ClientOrder) {
  const rollsBackSubmission = (isQueuedClientOrder(current) && summary.syncState === 'DRAFT')
    || (!!current.isPostedIn1c && !summary.isPostedIn1c)
    || (isRealizedCanonicalOrder(current) && !isRealizedCanonicalOrder(summary))
    || (current.syncState === 'SYNCED' && !!current.number1c
      && (isQueuedClientOrder(summary) || summary.syncState === 'DRAFT'));
  if (!rollsBackSubmission || (summary.revision || 0) > (current.revision || 0)) return false;
  const currentUpdatedAt = parseOrderDate(current.updatedAt);
  const summaryUpdatedAt = parseOrderDate(summary.updatedAt);
  // A newer edit/requeue is valid. Only discard a demonstrably older snapshot.
  return currentUpdatedAt !== null && summaryUpdatedAt !== null && summaryUpdatedAt <= currentUpdatedAt;
}

async function confirmOrderChange(review: NonNullable<ReturnType<typeof orderChangeReview>>) {
  const message = review.changes.map(i => `${i.productName}: ${i.reason} (${i.before} → ${i.after ?? 'удалено'})`).join('\n');
  return Platform.OS === 'web' && typeof window !== 'undefined'
    ? window.confirm(`Подтвердите изменение заказа:\n${message}`)
    : new Promise<boolean>(resolve => Alert.alert('Изменение состава заказа', message,
      [{ text: 'Отмена', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Подтвердить', style: 'destructive', onPress: () => resolve(true) }],
      { cancelable: true, onDismiss: () => resolve(false) }));
}

async function confirmAmendment(review: Awaited<ReturnType<typeof previewClientOrderAmendment>>, draftIntent?: 'SAVE' | 'SUBMIT') {
  const prefix = draftIntent ? 'На сервере есть другая версия черновика.\n'
    : review.number1c ? `Заказ ${review.number1c} уже находится в 1С.\n` : 'Предыдущая версия уже отправлена.\n';
  const changes = review.changes.map(line => `${line.productName}: ${line.reason} (${line.before ?? '—'} → ${line.after ?? 'удалено'})`).join('\n');
  const question = draftIntent === 'SAVE' ? 'Сохранить версию с телефона в этом черновике?'
    : draftIntent === 'SUBMIT' ? 'Применить версию с телефона и отправить заказ в 1С?'
      : 'Отправить следующие изменения актуальной версии?';
  const message = `${prefix}${question}\n${changes || (draftIntent ? 'Реквизиты или состав черновика отличаются.' : 'Версия на сервере обновилась; состав изменений проверен.')}`;
  return Platform.OS === 'web' && typeof window !== 'undefined' ? window.confirm(message)
    : new Promise<boolean>(resolve => Alert.alert('Согласование изменений', message,
      [{ text: 'Отмена', style: 'cancel', onPress: () => resolve(false) },
        { text: draftIntent === 'SAVE' ? 'Сохранить черновик' : draftIntent === 'SUBMIT' ? 'Отправить в 1С' : 'Отправить изменения', onPress: () => resolve(true) }],
      { cancelable: true, onDismiss: () => resolve(false) }));
}

function needsAmendmentReview(order?: ClientOrder | null) {
  const code = order?.submissionErrorDetails?.backendErrorCode || order?.draftReview?.code || '';
  return !!submittedVersionOf(order) || isLegacyDraftConflict(order?.submissionErrorDetails)
    || ['ORDER_CONTENT_CONFLICT', 'ORDER_CHANGE_REVIEW_REQUIRED', 'LEGACY_DRAFT_CONFLICT'].includes(code);
}

function validateDeviceOrderForSubmission(order: ClientOrder) {
  const draft = orderToDraft(order);
  return validateDraft(draft, {
    stockCheckedByServer: shouldRecheckAmendmentStock(draft, order),
    recheckStock: order.draftReview?.code === 'STOCK_SHORTAGE',
  });
}

function reviewLegacyDraft(clientOrderId: string, payload: ClientOrderSavePayload, clientRevision: number,
  offlineUserId: string, intent: 'SAVE' | 'SUBMIT') {
  const userId = Number(offlineUserId);
  return prepareLegacyDraftReview({ clientOrderId, payload, clientRevision, userId, intent,
    online: getServerStatus().isReachable,
    readOrder: guid => getClientOrder(guid, { expectedUserId: userId, requireFresh: true }),
    read: (id, body) => previewClientOrderAmendment(id, body, userId),
    confirm: review => confirmAmendment(review, intent) });
}

async function prepareOrderForQueue(entry: DeviceDraftEntry, payload: ClientOrderSavePayload, clientRevision: number,
  offlineUserId: string, requireReview = false) {
  if (entry.clientOrderId.startsWith('legacy-server:') && isLegacyDraftConflict(entry.order.submissionErrorDetails)) {
    return reviewLegacyDraft(entry.clientOrderId, payload, clientRevision, offlineUserId, 'SUBMIT');
  }
  const prepared = !requireReview && !isAsyncOrderOutboxEnabled() ? payload : await prepareOrderAmendment({
    clientOrderId: entry.clientOrderId, payload, clientRevision, required: requireReview || needsAmendmentReview(entry.order),
    online: getServerStatus().isReachable, read: previewClientOrderAmendment, confirm: confirmAmendment,
  });
  return prepared ? { payload: prepared, serverRevision: entry.serverRevision } : null;
}

function nextDeviceDraftClientRevision(entry: DeviceDraftEntry, server?: ClientOrder | null) {
  return Math.max(entry.clientRevision, Number(submittedVersionOf(entry.order)?.clientRevision || 0),
    Number(submittedVersionOf(server)?.clientRevision || 0)) + 1;
}

function getOfflineDraftFailureStatus(error: unknown): OfflineDraftStatus {
  const integrityKind = String((error as { errorDetails?: { kind?: string } } | null)?.errorDetails?.kind || '');
  if (integrityKind === 'LEGACY_DRAFT_CONFLICT') return 'NEEDS_EDIT';
  if (integrityKind.startsWith('ORDER_')) return 'NEEDS_EDIT';
  const code = String((error as { backendErrorCode?: string } | null)?.backendErrorCode || '');
  if (code === 'PRICE_REVIEW_REQUIRED') return 'PRICE_REVIEW';
  if ((error as {terminalSubmission?: boolean})?.terminalSubmission) return 'NEEDS_EDIT';
  if (code === 'STOCK_SHORTAGE' || code === 'REFERENCE_STALE') return 'NEEDS_EDIT';
  return 'SEND_ERROR';
}

function orderListContentSignature(order: ClientOrder) {
  return JSON.stringify([
    order.guid,
    order.readState,
    order.readConflict,
    order.appGuid,
    order.documentGuid,
    order.clientOrderId,
    order.clientRevision,
    order.revision,
    order.updatedAt,
    order.sourceUpdatedAt,
    order.status,
    order.syncState,
    order.isPostedIn1c,
    order.submittedVersion,
    order.acceptedInputFingerprint,
    order.localInputHash,
    order.draftReview,
    order.submissionErrorDetails,
    order.queuePosition,
    order.number1c,
    order.date1c,
    order.deliveryDate,
    order.deliveryMethod,
    order.deliveryAddress?.fullAddress,
    order.deliveryAddress?.address,
    order.deliveryAddress?.name,
    order.totalAmount,
    order.matchedPriceTypeGuid,
    order.profit,
    order.profitAvailable,
    order.profitBasisAmount,
    order.profitabilityPercent,
    order.missingReceiptPriceCount,
    order.profitFreshness?.status,
    order.profitFreshness?.checkedAt,
    order.profitFreshness?.refreshPending,
    order.currency,
    order.itemsCount,
    order.counterparty?.guid,
    order.counterparty?.name,
    order.counterparty?.shipmentProhibited,
    order.shipmentProhibited,
    order.debtReason,
    order.origin,
    order.status1c,
    order.currentState1c,
    order.documentStatus1c,
    order.isPostedIn1c,
    order.postedAt1c,
    order.lastExportError,
    order.last1cError,
    order.readOnly,
    order.readOnlyReason,
    order.hasRealization,
    order.invoiceRequested,
    order.invoiceState,
    order.invoiceWaitReason,
    order.latestInvoiceVersion,
    order.invoiceCount,
    order.invoiceDownloadAvailable,
    order.invoiceRequestPending,
    order.invoices?.map((invoice) => [
      invoice.id,
      invoice.realizationGuid,
      invoice.realizationNumber,
      invoice.realizationDate,
      invoice.version,
      invoice.state,
      invoice.waitReason,
      invoice.downloadAvailable,
      invoice.fileName,
      invoice.sentAt,
      invoice.updatedAt,
    ]),
  ]);
}

function sameCachedOrders(rows: ClientOrder[], previous: ClientOrder[]) {
  return rows.length === previous.length && rows.every((order, i) =>
    order === previous[i] || orderListContentSignature(order) === orderListContentSignature(previous[i]));
}

// List snapshots are immutable. Reuse invoice state for rows carried over between pages.
const pendingListInvoices = new WeakMap<ClientOrder, string | null>();
function pendingInvoiceForList(order: ClientOrder) {
  const cached = pendingListInvoices.get(order);
  if (cached !== undefined) return cached;
  const identifier = hasPendingClientOrderInvoice(order) ? getClientOrderInvoiceIdentifier(order) ?? null : null;
  pendingListInvoices.set(order, identifier);
  return identifier;
}

function reconcileOrderListSummary(current: ClientOrder, incoming: ClientOrder) {
  if (isOlderSubmissionSummary(current, incoming)) return current;
  const merged = preserveTransientInvoiceListState(current, incoming);
  return orderListContentSignature(current) === orderListContentSignature(merged) ? current : merged;
}

function mergeOrderListMetadata(current: ClientOrder, summary: ClientOrder): ClientOrder {
  const serverFinishedInvoice = !!summary.invoiceDownloadAvailable
    || ['AVAILABLE', 'SENT', 'PARTIAL', 'ERROR'].includes(summary.invoiceState || '');
  return {
    ...current,
    revision: current.revision,
    readConflict: summary.readConflict ?? current.readConflict,
    readState: summary.readState ?? current.readState,
    appGuid: summary.appGuid ?? current.appGuid,
    documentGuid: summary.documentGuid ?? current.documentGuid,
    number1c: summary.number1c ?? current.number1c,
    date1c: summary.date1c ?? current.date1c,
    status: summary.status ?? current.status,
    syncState: summary.syncState ?? current.syncState,
    status1c: summary.status1c ?? current.status1c,
    currentState1c: summary.currentState1c ?? current.currentState1c,
    documentStatus1c: summary.documentStatus1c ?? current.documentStatus1c,
    queuePosition: summary.queuePosition !== undefined ? summary.queuePosition
      : isQueuedClientOrder(summary) ? current.queuePosition : null,
    queuedAt: summary.queuedAt ?? current.queuedAt,
    sentTo1cAt: summary.sentTo1cAt ?? current.sentTo1cAt,
    cancelRequestedAt: summary.cancelRequestedAt ?? current.cancelRequestedAt,
    sourceUpdatedAt: summary.sourceUpdatedAt ?? current.sourceUpdatedAt,
    updatedAt: summary.updatedAt ?? current.updatedAt,
    totalAmount: summary.totalAmount ?? current.totalAmount,
    paymentForm: summary.paymentForm ?? current.paymentForm,
    deliveryMethod: summary.deliveryMethod ?? current.deliveryMethod,
    itemsCount: summary.itemsCount ?? current.itemsCount,
    // Explicit null from the API clears a resolved error; only an omitted
    // field in a partial summary should retain the current detail value.
    lastExportError: summary.lastExportError !== undefined ? summary.lastExportError : current.lastExportError,
    last1cError: summary.last1cError !== undefined ? summary.last1cError : current.last1cError,
    hasDebt: summary.hasDebt ?? current.hasDebt,
    shipmentProhibited: summary.shipmentProhibited ?? current.shipmentProhibited,
    debtReason: summary.debtReason !== undefined ? summary.debtReason : current.debtReason,
    counterparty: summary.counterparty ?? current.counterparty,
    isPostedIn1c: summary.isPostedIn1c ?? current.isPostedIn1c,
    postedAt1c: summary.postedAt1c !== undefined ? summary.postedAt1c : current.postedAt1c,
    hasRealization: summary.hasRealization ?? current.hasRealization,
    realizationDetectedAt: summary.realizationDetectedAt ?? current.realizationDetectedAt,
    invoiceRequested: summary.invoiceRequested ?? current.invoiceRequested,
    invoiceState: summary.invoiceState ?? current.invoiceState,
    invoiceWaitReason: summary.invoiceWaitReason !== undefined ? summary.invoiceWaitReason : current.invoiceWaitReason,
    latestInvoiceVersion: summary.latestInvoiceVersion !== undefined ? summary.latestInvoiceVersion : current.latestInvoiceVersion,
    invoiceCount: summary.invoiceCount ?? current.invoiceCount,
    invoiceDownloadAvailable: summary.invoiceDownloadAvailable ?? current.invoiceDownloadAvailable,
    invoiceRequestPending: serverFinishedInvoice
      ? false
      : (summary.invoiceRequestPending ?? !!current.invoiceRequestPending),
    invoices: Array.isArray(summary.invoices) && summary.invoices.length ? summary.invoices : current.invoices,
    readOnly: summary.readOnly ?? current.readOnly,
    readOnlyReason: summary.readOnlyReason !== undefined ? summary.readOnlyReason : current.readOnlyReason,
  };
}

function preserveTransientInvoiceListState(current: ClientOrder, summary: ClientOrder): ClientOrder {
  const serverFinishedInvoice = !!summary.invoiceDownloadAvailable
    || ['AVAILABLE', 'SENT', 'PARTIAL', 'ERROR'].includes(summary.invoiceState || '');
  if (serverFinishedInvoice) return { ...summary, invoiceRequestPending: false };
  if (!current.invoiceRequestPending) return summary;
  return {
    ...summary,
    invoiceState: 'WAITING',
    invoiceWaitReason: current.invoiceWaitReason || 'Счёт формируется',
    invoiceRequestPending: true,
    invoices: current.invoices,
  };
}

function mergeOrderInvoices(current: ClientOrder, invoices: NonNullable<ClientOrder['invoices']>): ClientOrder {
  const active = invoices.filter((invoice) => !['SUPERSEDED', 'CANCELLED'].includes(invoice.state));
  const latestVersion = active.reduce((max, invoice) => Math.max(max, Number(invoice.version || 0)), 0) || null;
  const hasDownload = active.some((invoice) => !!invoice.downloadAvailable);
  const hasTerminalState = active.some((invoice) => ['AVAILABLE', 'SENT', 'PARTIAL', 'ERROR'].includes(invoice.state));
  const next: ClientOrder = {
    ...current,
    invoices: active,
    latestInvoiceVersion: latestVersion,
    invoiceCount: active.length,
    invoiceDownloadAvailable: hasDownload,
    invoiceRequestPending: !!current.invoiceRequestPending && !hasDownload && !hasTerminalState,
  };
  const presentation = getClientOrderInvoicePresentation(next);
  return {
    ...next,
    invoiceState: presentation.state,
    invoiceWaitReason: presentation.reason,
  };
}

function clientOrderInvoiceSignature(order: ClientOrder) {
  return JSON.stringify({
    state: order.invoiceState,
    reason: order.invoiceWaitReason,
    version: order.latestInvoiceVersion,
    count: order.invoiceCount,
    download: order.invoiceDownloadAvailable,
    pending: order.invoiceRequestPending,
    invoices: (order.invoices ?? []).map((invoice) => [
      invoice.id,
      invoice.state,
      invoice.version,
      invoice.downloadAvailable,
      invoice.waitReason,
      invoice.updatedAt,
    ]),
  });
}

function orderMatchesInvoiceIdentifier(order: ClientOrder, identifier: string) {
  const normalized = identifier.trim().toLowerCase();
  return [order.guid, order.appGuid, order.documentGuid]
    .some((value) => value?.trim().toLowerCase() === normalized);
}

function withDeviceDraftSyncFailure(entry: DeviceDraftEntry, message: string): DeviceDraftEntry {
  const attempts = Math.min((entry.syncAttempts ?? 0) + 1, DEVICE_DRAFT_SYNC_BACKOFF_MS.length - 1);
  const now = Date.now();
  const nextSyncAt = new Date(now + getDeviceDraftBackoffMs(attempts)).toISOString();
  const updatedAt = new Date(now).toISOString();
  return {
    ...entry,
    status: 'SEND_ERROR',
    syncAttempts: attempts,
    nextSyncAt,
    lastSyncError: message,
    updatedAt,
    order: { ...entry.order, lastExportError: message, updatedAt },
  };
}

function withOfflineDraftFailure(entry: DeviceDraftEntry, error: unknown, message: string): DeviceDraftEntry {
  const next = withDeviceDraftSyncFailure(entry, message);
  const status = getOfflineDraftFailureStatus(error);
  const failure = error as ClientOrder['submissionErrorDetails'];
  const details = failure?.errorDetails;
  return { ...next, status, serverGuid: details?.serverGuid || next.serverGuid,
    order: { ...next.order, offlineDraftStatus: status,
      submissionErrorDetails: isLegacyDraftConflict(failure)
        ? { backendErrorCode: failure?.backendErrorCode ?? 'CONFLICT', message, errorDetails: details }
        : entry.order.submissionErrorDetails,
      draftReview: reviewFromError(error, entry.payload.warehouseGuid ?? entry.order.warehouse?.guid) ?? entry.order.draftReview } as ClientOrder };
}

function isDeviceDraftReadyForSend(entry: DeviceDraftEntry, allowPriceReview = false) {
  // Completeness, a retry status or a forced refresh never authorize submission.
  // Only the explicit per-document send action creates a SUBMIT operation.
  return entry.intent === 'SUBMIT' && !entry.requiresReview && (
    entry.status === 'READY_TO_SEND' || entry.status === 'SEND_ERROR'
    || (allowPriceReview && entry.status === 'PRICE_REVIEW')
  );
}

function selectedDraftPackage(item: DraftItem) {
  return item.packageGuid ? item.packages.find((pack) => pack.guid === item.packageGuid) ?? null : null;
}

function parseDraftNumber(value: string) {
  const parsed = Number(String(value || '').replace(',', '.').trim());
  return Number.isFinite(parsed) ? parsed : 0;
}

function buildDeviceOrderFromDraft(args: {
  draft: DraftOrder;
  selections: DraftSelections;
  guid: string;
  revision: number;
  createdAt: string;
  updatedAt: string;
  lastSyncError?: string | null;
}): ClientOrder {
  const { draft, selections, guid, revision, createdAt, updatedAt, lastSyncError } = args;
  let totalAmount = 0;
  let itemsCount = 0;
  const items = draft.items.map((item) => {
    const lineAmount = computeLineTotal(item, draft.generalDiscountPercent);
    totalAmount += lineAmount;
    if (!item.isCancelled) itemsCount++;
    const pack = selectedDraftPackage(item);
    const quantity = parseDraftNumber(item.quantity);
    const multiplier = Number(pack?.multiplier ?? 1);
    const safeMultiplier = Number.isFinite(multiplier) && multiplier > 0 ? multiplier : 1;
    const manualPrice = hasManualPrice(item) ? parseDraftNumber(item.manualPrice) : null;
    const priceType = item.priceTypeGuid
      ? { guid: item.priceTypeGuid, name: item.priceTypeName || draft.priceTypeName || 'Вид цены' }
      : draft.priceTypeGuid
        ? { guid: draft.priceTypeGuid, name: draft.priceTypeName || 'Вид цены' }
        : null;
    return {
      lineGuid: item.lineGuid || item.key,
      product: {
        guid: item.productGuid,
        name: item.productName,
        code: item.productCode ?? null,
        article: item.productArticle ?? null,
        sku: item.productSku ?? null,
        isWeight: item.productIsWeight ?? null,
        weight: item.productWeight ?? null,
        weightUnit: item.weightUnit ?? null,
      },
      package: pack
        ? {
            guid: pack.guid,
            name: pack.name,
            multiplier: pack.multiplier ?? null,
            weight: pack.weight ?? null,
            weightUnit: pack.weightUnit ?? null,
          }
        : null,
      unit: pack?.unit ?? item.baseUnit ?? null,
      quantity,
      quantityBase: quantity * safeMultiplier,
      basePrice: item.basePrice ?? null,
      price: manualPrice ?? item.basePrice ?? null,
      isManualPrice: manualPrice !== null,
      manualPrice,
      priceSource: item.priceSource ?? null,
      isCancelled: item.isCancelled ?? false,
      cancelReasonGuid: item.cancelReasonGuid ?? null,
      cancelReasonName: item.cancelReasonName ?? null,
      cancelReason: item.cancelReason ?? null,
      cancelledAmount: item.cancelledAmount ?? null,
      priceType,
      discountPercent: item.discountPercent.trim() ? parseDraftNumber(item.discountPercent) : null,
      appliedDiscountPercent: item.discountPercent.trim()
        ? parseDraftNumber(item.discountPercent)
        : draft.generalDiscountPercent.trim()
          ? parseDraftNumber(draft.generalDiscountPercent)
          : null,
      lineAmount,
      comment: item.comment || null,
      stock: item.stock ?? null,
    };
  });

  return {
    guid,
    clientOrderId: draft.clientOrderId ?? null,
    clientRevision: draft.clientRevision,
    geoEvents: draft.geoEvents,
    appGuid: guid,
    documentGuid: guid,
    number1c: null,
    date1c: null,
    source: 'DEVICE_LOCAL',
    origin: 'device',
    readOnly: false,
    revision,
    syncState: 'DRAFT',
    status: 'DRAFT',
    comment: draft.comment || null,
    deliveryDate: draft.deliveryDate ?? null,
    paymentForm: draft.paymentForm ?? null,
    deliveryMethod: draft.deliveryMethod ?? null,
    totalAmount,
    currency: draft.currency || DEFAULT_ORDER_CURRENCY,
    priceType: draft.priceTypeGuid ? { guid: draft.priceTypeGuid, name: draft.priceTypeName || 'Вид цены' } : null,
    generalDiscountPercent: draft.generalDiscountPercent.trim() ? parseDraftNumber(draft.generalDiscountPercent) : null,
    generalDiscountAmount: null,
    invoiceRequested: !!draft.invoiceRequested,
    invoiceState: draft.invoiceRequested ? 'WAITING' : 'NOT_REQUESTED',
    invoiceWaitReason: draft.invoiceRequested ? 'Заказ ещё не закрыт' : null,
    latestInvoiceVersion: null,
    invoiceCount: 0,
    invoiceDownloadAvailable: false,
    invoices: [],
    queuedAt: null,
    sentTo1cAt: null,
    lastStatusSyncAt: null,
    exportAttempts: 0,
    lastExportError: lastSyncError || null,
    isPostedIn1c: false,
    postedAt1c: null,
    cancelRequestedAt: null,
    cancelReason: null,
    last1cError: null,
    hasDebt: !!selections.counterparty?.hasDebt,
    shipmentProhibited: !!selections.counterparty?.shipmentProhibited,
    debtReason: selections.counterparty?.debtReason || null,
    counterparty: selections.counterparty
      ? { ...selections.counterparty }
      : draft.counterpartyGuid
        ? { guid: draft.counterpartyGuid, name: draft.counterpartyGuid }
        : null,
    agreement: selections.agreement,
    contract: selections.contract ? { guid: selections.contract.guid, number: selections.contract.number } : null,
    warehouse: selections.warehouse ? { guid: selections.warehouse.guid, name: selections.warehouse.name, code: selections.warehouse.code ?? null } : null,
    deliveryAddress: selections.deliveryAddress
      ? { ...selections.deliveryAddress, fullAddress: selections.deliveryAddress.fullAddress ?? selections.deliveryAddress.address ?? selections.deliveryAddress.name ?? null }
      : draft.deliveryAddressGuid ? { guid: draft.deliveryAddressGuid } : null,
    organization: selections.organization
      ? {
          guid: selections.organization.guid,
          name: selections.organization.name,
          code: selections.organization.code ?? null,
          isActive: selections.organization.isActive ?? true,
        }
      : draft.organizationGuid
        ? { guid: draft.organizationGuid, name: draft.organizationGuid, code: null, isActive: true }
        : null,
    itemsCount,
    items,
    events: [],
    createdAt,
    updatedAt,
    sourceUpdatedAt: updatedAt,
    offlineDraftStatus: 'ON_DEVICE',
    localDraft: draft,
  } as ClientOrder;
}

export function useClientOrdersWorkspace(options: UseClientOrdersWorkspaceOptions = {}) {
  const confirmDiscard = options.confirmDiscard;
  const confirmPriceReviewRef = React.useRef(options.confirmPriceReview);
  confirmPriceReviewRef.current = options.confirmPriceReview;
  const priceReviewInFlightRef = React.useRef(false);
  const priceReviewPreparingRef = React.useRef(false);
  const requestPriceReview = React.useCallback(async (orders: Array<ClientOrder | null | undefined>) => {
    if (priceReviewInFlightRef.current) return null;
    priceReviewInFlightRef.current = true;
    try {
      const prompt = priceReviewPrompt(orders);
      if (confirmPriceReviewRef.current) return await confirmPriceReviewRef.current(prompt);
      return await new Promise<PriceReviewChoice | null>(resolve => Alert.alert(prompt.title, prompt.message,
        [...prompt.choices.map(choice => ({ text: choice.label, onPress: () => resolve(choice.policy) })),
          { text: 'Назад', onPress: () => resolve(null) }],
        { cancelable: true, onDismiss: () => resolve(null) }));
    } finally { priceReviewInFlightRef.current = false; }
  }, []);
  const verifyOrdersOnEntry = options.verifyOrdersOnEntry === true;
  const sortBy = options.sortBy;
  const mobileWorkspace = options.screenMode !== undefined;
  const ordersPollingEnabled = options.isScreenActive !== false
    && (!options.screenMode || options.screenMode === 'orders');
  const editorActive = options.isScreenActive !== false && !options.editorOpening
    && (!options.screenMode || options.screenMode === 'editor');
  const auth = React.useContext(AuthContext);
  const managerScope = auth?.profile?.employeeProfile?.onecUserGuid?.trim().toLowerCase() || '';
  const serverStatus = useServerStatus();
  const [appForeground, setAppForeground] = React.useState(() => !AppState.currentState || AppState.currentState === 'active');
  // Suspend bounded 1C verification instead of consuming its remaining attempts
  // in the background. A resumed screen starts from the last pending snapshot.
  const canVerifySnapshots = appForeground && serverStatus.isReachable;
  const filtersStorageKey = React.useMemo(
    () => `${FILTERS_STORAGE_PREFIX}:${auth?.profile?.id ?? 'anonymous'}`,
    [auth?.profile?.id]
  );
  const ordersCacheStorageKey = React.useMemo(
    () => `${ORDERS_CACHE_STORAGE_PREFIX}:${auth?.profile?.id ?? 'anonymous'}${managerScope ? ':' + managerScope : ''}`,
    [auth?.profile?.id, managerScope]
  );
  const ordersCalendarCacheKey = `${ordersCacheStorageKey}:all-shipment-dates`;
  const deviceDraftsStorageKey = React.useMemo(
    () => `${DEVICE_DRAFTS_STORAGE_PREFIX}:${auth?.profile?.id ?? 'anonymous'}`,
    [auth?.profile?.id]
  );
  const offlineUserId = React.useMemo(
    () => String(auth?.profile?.id ?? 'anonymous'),
    [auth?.profile?.id]
  );
  const addressPreferences = useDeliveryAddressPreferences(offlineUserId, serverStatus.isReachable);
  const [todayDateKey, setTodayDateKey] = React.useState(() => getOmskDateKey());
  const todaySummaryStorageKey = React.useMemo(
    () => auth?.profile?.id == null
      ? null
      : `${TODAY_SUMMARY_CACHE_STORAGE_PREFIX}:${auth.profile.id}:${todayDateKey}`,
    [auth?.profile?.id, todayDateKey]
  );
  const [orders, setOrders] = React.useState<ClientOrder[]>([]);
  const [realizedDraftOrders, setRealizedDraftOrders] = React.useState(() => new Map<string, ClientOrder>());
  const [reconciledDrafts, setReconciledDrafts] = React.useState<{ userId: string; guid: string; drafts: ClientOrder[] }>();
  const [savedOrdersPage, setSavedOrdersPage] = React.useState<{ scope: string; orders: ClientOrder[] } | null>(null);
  const [verifiedOrdersScope, setVerifiedOrdersScope] = React.useState<string | null>(null);
  const [deviceDraftEntries, setDeviceDraftEntries] = React.useState<DeviceDraftEntry[]>([]);
  const [sendingEnabled, setSendingEnabled] = React.useState(isAsyncOrderOutboxEnabled);
  const [deviceDraftsHydrated, setDeviceDraftsHydrated] = React.useState(false);
  useDraftBackups(offlineUserId, deviceDraftEntries,
    deviceDraftsHydrated && !!auth?.isAuthenticated && serverStatus.isReachable && options.isScreenActive !== false);
  const [offlineDataReady, setOfflineDataReady] = React.useState(false);
  const [offlineDataSyncedAt, setOfflineDataSyncedAt] = React.useState<string | null>(null);
  const [syncingOfflineData, setSyncingOfflineData] = React.useState(false);
  const [offlineDataLoadedAt, setOfflineDataLoadedAt] = React.useState<string | null>(null);
  const [offlineDataProgress, setOfflineDataProgress] = React.useState<number | null>(null);
  const [offlineDataTransfer, setOfflineDataTransfer] = React.useState<OfflineSyncTransfer | null>(null);
  const [offlineDataError, setOfflineDataError] = React.useState<string | null>(null);
  const offlineRefreshRef = React.useRef<{ userId: string; promise: Promise<boolean> } | null>(null);
  const activeOfflineUserRef = React.useRef<string | null>(offlineUserId);
  activeOfflineUserRef.current = offlineUserId;
  const [ordersMeta, setOrdersMeta] = React.useState<{
    total: number;
    limit: number;
    offset: number;
    hasMore?: boolean;
    statusCounts: Record<string, number>;
    readState?: ClientOrderReadState;
    pending?: boolean;
    totalIsEstimate?: boolean;
    incomplete?: boolean;
  }>({ total: 0, limit: ORDERS_PAGE_SIZE, offset: 0, statusCounts: {} });
  const [filters, setFilters] = React.useState<ClientOrdersFilters>(emptyFilters());
  const [filtersHydrated, setFiltersHydrated] = React.useState(false);
  const [ordersCacheHydrated, setOrdersCacheHydrated] = React.useState(false);
  const [ordersInitialLoadDone, setOrdersInitialLoadDone] = React.useState(false);
  const [todaySummary, setTodaySummary] = React.useState<ClientOrdersTodaySummary | null>(null);
  const [todaySummaryHydrated, setTodaySummaryHydrated] = React.useState(false);
  const [loadingTodaySummary, setLoadingTodaySummary] = React.useState(true);
  const [calculatingTodayProfit, setCalculatingTodayProfit] = React.useState(false);
  const [todaySummaryError, setTodaySummaryError] = React.useState<string | null>(null);
  const [selectedGuid, setSelectedGuid] = React.useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = React.useState<ClientOrder | null>(null);
  const [draft, setDraft] = React.useState<DraftOrder>(() => emptyDraft());
  const geoCaptureInFlightRef = React.useRef(new Set<string>());
  const [selections, setSelections] = React.useState<DraftSelections>(emptySelections());
  const [paymentFormOptions, setPaymentFormOptions] = React.useState<ClientOrderEnumOption[]>([]);
  const [deliveryMethodOptions, setDeliveryMethodOptions] = React.useState<ClientOrderEnumOption[]>([]);
  const [settings, setSettings] = React.useState<ClientOrderSettings | null>(null);
  const [loadingOrders, setLoadingOrders] = React.useState(false);
  const [loadingMoreOrders, setLoadingMoreOrders] = React.useState(false);
  const [loadingDetail, setLoadingDetail] = React.useState(false);
  const [pendingDetail, setPendingDetail] = React.useState<{guid: string; readState: ClientOrderReadState; offlineSummary?: true} | null>(null);
  const [detailRefreshEpoch, setDetailRefreshEpoch] = React.useState(0);
  const [defaultsReadState, setDefaultsReadState] = React.useState<ClientOrderReadState | null>(null);
  const [loadingReceiptPrices, setLoadingReceiptPrices] = React.useState(false);
  const [loadingDefaults, setLoadingDefaults] = React.useState(false);
  const [defaultsRefreshStatus, setDefaultsRefreshStatus] = React.useState<'idle' | 'waiting' | 'retry'>('idle');
  const defaultsTouchedRef = React.useRef(new Set<string>());
  const defaultsViewRef = React.useRef({draft, selections});
  defaultsViewRef.current = {draft, selections};
  const defaultsResumeRef = React.useRef<() => void>(() => {});
  const defaultsCanRefreshRef = React.useRef(true);
  defaultsCanRefreshRef.current = serverStatus.isReachable && options.isScreenActive !== false;
  const [loadingSettings, setLoadingSettings] = React.useState(false);
  const [savingSettings, setSavingSettings] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const submitActionInFlightRef = React.useRef(false);
  const [syncingDeviceDrafts, setSyncingDeviceDrafts] = React.useState(false);
  const [copying, setCopying] = React.useState(false);
  const copyInFlightRef = React.useRef(false);
  const [cancelling, setCancelling] = React.useState(false);
  const [deletingDraft, setDeletingDraft] = React.useState(false);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [ordersErrorState, setOrdersErrorState] = React.useState<{
    message: string | null; source: 'read' | 'action'; owner?: string; diagnostic?: OrderListDiagnostic;
  }>({ message: null, source: 'read' });
  const ordersError = ordersErrorState.owner === offlineUserId ? ordersErrorState.message : null;
  const setOrdersError = React.useCallback((message: string | null) => setOrdersErrorState({
    message, source: 'action', owner: offlineUserId,
    diagnostic: message ? describeOrderListFailure(null, 'action') : undefined,
  }), [offlineUserId]);
  const setOrdersReadError = React.useCallback((message: string | null, diagnostic?: OrderListDiagnostic) => setOrdersErrorState(current =>
    current.owner === offlineUserId && current.source === 'action' && current.message
      ? current : { message, source: 'read', owner: offlineUserId, diagnostic }), [offlineUserId]);
  const [ordersAppendError, setOrdersAppendError] = React.useState<string | null>(null);
  const [shipmentWindowState, setShipmentWindowState] = React.useState<ShipmentWindow | null>(null);
  const shipmentWindowRef = React.useRef<ShipmentWindow | null>(null);
  const warmShipmentWindows = React.useRef(new Map<string, WarmShipmentWindow>()).current;
  const restartShipmentReads = React.useRef<Partial<Record<'head' | 'older' | 'newer', string>>>({});
  const [savedShipmentWindows, setSavedShipmentWindows] = React.useState<{ userId: string; entries: SavedShipmentWindow[] } | null>(null);
  const sparseShipmentProgress = React.useRef(new Map<string, { slice: ShipmentSlice; storedAt: number }>());
  const shipmentReadsRef = React.useRef<Partial<Record<ShipmentReadLane, ShipmentRead>>>({});
  const [jumpingToShipmentDay, setJumpingToShipmentDay] = React.useState<string | null>(null);
  const [loadingNewerOrders, setLoadingNewerOrders] = React.useState(false);
  const [ordersPrependError, setOrdersPrependError] = React.useState<string | null>(null);
  const [dirty, setDirty] = React.useState(false);

  React.useEffect(() => {
    if (!editorActive || options.screenMode !== 'editor') return;
    const clientOrderId = draft.clientOrderId;
    if (!clientOrderId || (draft.guid && !isDeviceDraftGuid(draft.guid))) return;
    if (draft.geoEvents?.some((event) => event.type === 'CREATED')) return;
    if (geoCaptureInFlightRef.current.has(clientOrderId)) return;
    geoCaptureInFlightRef.current.add(clientOrderId);
    void captureOrderGeoEvent('CREATED').then((event) => {
      setDraft((current) => {
        if (current.clientOrderId !== clientOrderId || current.geoEvents?.some((item) => item.type === 'CREATED')) return current;
        return normalizeDraftOrder({ ...current, geoEvents: [...(current.geoEvents || []), event] }, current);
      });
    }).finally(() => geoCaptureInFlightRef.current.delete(clientOrderId));
  }, [draft.clientOrderId, draft.geoEvents, draft.guid, editorActive, options.screenMode]);
  const [documentStarted, setDocumentStarted] = React.useState(false);
  const [autosaveState, setAutosaveState] = React.useState<AutosaveState>('idle');
  const [autosaveError, setAutosaveError] = React.useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = React.useState<string | null>(null);
  const settingsRef = React.useRef<ClientOrderSettings | null>(null);
  const settingsRequestIdRef = React.useRef(0);
  const apiOrdersRef = React.useRef<ClientOrder[]>([]);
  const headPagesRef = React.useRef<ShipmentWindow['pages']>([]);
  const orderPageIndexRef = React.useRef<OrderPageIndex<ClientOrder> | null>(null);
  const ordersMetaRef = React.useRef(ordersMeta);
  const filtersRef = React.useRef(filters);
  filtersRef.current = filters;
  const ordersMutationVersionRef = React.useRef(0);
  const lastHeadRead = React.useRef<{ scope: string; at: number; version: number } | null>(null);
  const lastSummaryRead = React.useRef<{ key: string | null; at: number; version: number } | null>(null);
  const queueProbeOffsetRef = React.useRef(0);
  const ordersPollingEnabledRef = React.useRef(ordersPollingEnabled);
  ordersPollingEnabledRef.current = ordersPollingEnabled;
  const orderEditorOpenRef = React.useRef(false);
  orderEditorOpenRef.current = options.screenMode === 'editor';
  const ordersResetPendingRef = React.useRef<'reset' | 'refresh' | null>(null);
  const ordersRef = React.useRef<ClientOrder[]>([]);
  const deviceDraftEntriesRef = React.useRef<DeviceDraftEntry[]>([]);
  const draftWriter = React.useMemo(() => Symbol(offlineUserId), [offlineUserId]);
  const observedDraftChange = React.useRef({ userId: offlineUserId, version: 0 });
  const documentStartedRef = React.useRef(false);
  const dirtyRef = React.useRef(false);
  const draftEditVersionRef = React.useRef(0);
  const [appliedDraftEditVersion, setAppliedDraftEditVersion] = React.useState(0);
  const failedAutosaveVersionRef = React.useRef<number | null>(null);
  const foregroundSaveRef = React.useRef(false);
  const selectedGuidRef = React.useRef<string | null>(null);
  const selectedOrderRef = React.useRef(selectedOrder);
  selectedOrderRef.current = selectedOrder;
  const contextRefreshSignatureRef = React.useRef('');
  const ordersRequestIdRef = React.useRef(0);
  const silentOrdersRequestIdRef = React.useRef(0);
  const ordersConnectionRequestIdRef = React.useRef(0);
  const detailRequestIdRef = React.useRef(0);
  const defaultsRequestIdRef = React.useRef(0);
  const enumOptionsRequestIdRef = React.useRef(0);
  const deliveryAddressManualVersionRef = React.useRef(0);
  const receiptPriceLoadingRequestIdRef = React.useRef(0);
  const linePricingRequests = React.useRef(new Map<string, symbol>());
  const productReads = React.useRef<AbortController | null>(null);
  const visibleReads = React.useRef(new Map<string, string>());
  const [pendingItemMetadataKeys, setPendingItemMetadataKeys] = React.useState<ReadonlySet<string>>(() => new Set());
  const metadataRequests = React.useRef(new Map<string, symbol>());
  const activeProfitReads = React.useRef(0);
  const stopProductReads = React.useCallback(() => {
    productReads.current?.abort();
    productReads.current = null;
    linePricingRequests.current.clear();
    metadataRequests.current.clear();
    setPendingItemMetadataKeys(previous => previous.size ? new Set<string>() : previous);
    visibleReads.current.clear();
    activeProfitReads.current = 0;
  }, []);
  const productReadOptions = React.useCallback(() => ({
    signal: (productReads.current ??= new AbortController()).signal,
    expectedUserId: Number(offlineUserId) > 0 ? Number(offlineUserId) : undefined,
  }), [offlineUserId]);
  React.useLayoutEffect(() => {
    if (options.screenMode === 'orders' || options.isScreenActive === false) {
      stopProductReads();
      setLoadingReceiptPrices(false);
    }
  }, [options.screenMode, options.isScreenActive, stopProductReads]);
  React.useLayoutEffect(() => stopProductReads, [offlineUserId, stopProductReads]);
  const ordersAppendLoadingRef = React.useRef(false);
  const ordersNextOffsetRef = React.useRef(0);
  const ordersNextCursorRef = React.useRef<string | undefined>(undefined);
  const ordersInitialLoadDoneRef = React.useRef(false);
  const deviceDraftSyncingRef = React.useRef(false);
  const draftReconcileAttemptsRef = React.useRef(new Map<string, number>());
  const draftReconcileReadsRef = React.useRef(new Map<string, Promise<ClientOrder>>());
  const draftReconcileScopeRef = React.useRef(0);
  const draftReconcileRunningRef = React.useRef(false);
  const draftReconcileRunRef = React.useRef<(scope: number) => Promise<void>>(async () => {});
  React.useEffect(() => registerAppReloadBlocker(() => {
    if (foregroundSaveRef.current || deviceDraftSyncingRef.current) return 'Дождитесь сохранения заказа';
    if (dirtyRef.current) return 'Сначала сохраните изменения в заказе';
    return null;
  }), []);
  const invoicePollingRef = React.useRef(false);
  const invoiceSettledPollGuidRef = React.useRef<string | null>(null);
  const invoiceStatusesInFlightRef = React.useRef(false);
  const { readControllers, beginRead } = useOrderReads(offlineUserId);
  React.useLayoutEffect(() => () => {
    invoicePollingRef.current = false;
    invoiceStatusesInFlightRef.current = false;
  }, [offlineUserId]);

  React.useLayoutEffect(() => {
    if (options.screenMode !== 'orders') return;
    readControllers.current.defaults?.abort();
    readControllers.current.enums?.abort();
    setLoadingDefaults(false);
  }, [options.screenMode, readControllers]);

  const previousReadAccountRef = React.useRef(offlineUserId);
  React.useLayoutEffect(() => {
    if (previousReadAccountRef.current === offlineUserId) return;
    previousReadAccountRef.current = offlineUserId;
    selectedGuidRef.current = null; documentStartedRef.current = false; dirtyRef.current = false;
    settingsRequestIdRef.current += 1; detailRequestIdRef.current += 1; defaultsRequestIdRef.current += 1;
    const editVersion = ++draftEditVersionRef.current;
    setAppliedDraftEditVersion(editVersion);
    setSelectedGuid(null); setSelectedOrder(null); setPendingDetail(null); setDetailRefreshEpoch(0);
    setDraft(emptyDraft()); setSelections(emptySelections()); setDirty(false); setDocumentStarted(false);
    setLoadingDetail(false); setLoadingDefaults(false); setDefaultsReadState(null); setDefaultsRefreshStatus('idle'); defaultsTouchedRef.current.clear(); setError(null);
    settingsRef.current = null; setSettings(null); setPaymentFormOptions([]); setDeliveryMethodOptions([]);
    apiOrdersRef.current = []; setOrders([]); deviceDraftEntriesRef.current = []; setDeviceDraftEntries([]);
    setSavedOrdersPage(null); setVerifiedOrdersScope(null);
    const meta = {total: 0, limit: ORDERS_PAGE_SIZE, offset: 0, statusCounts: {}};
    ordersMetaRef.current = meta; setOrdersMeta(meta);
    // Durable drafts/journals remain under the originating account's storage key.
  }, [offlineUserId]);

  const todaySummaryRequestIdRef = React.useRef(0);
  const todaySummaryInFlightRef = React.useRef<Promise<ClientOrdersTodaySummary | null> | null>(null);
  const todaySummaryForceQueued = React.useRef<Promise<ClientOrdersTodaySummary | null> | null>(null);
  const todaySummaryRequestForced = React.useRef(false);
  const todaySummaryRef = React.useRef<ClientOrdersTodaySummary | null>(null);
  const previousServerReachableRef = React.useRef(serverStatus.isReachable);

  const selectedInvoicePending = hasPendingClientOrderInvoice(selectedOrder);

  React.useEffect(() => {
    todaySummaryRef.current = todaySummary;
  }, [todaySummary]);

  const markOrdersInitialLoadDone = React.useCallback(() => {
    if (ordersInitialLoadDoneRef.current) return;
    ordersInitialLoadDoneRef.current = true;
    setOrdersInitialLoadDone(true);
  }, []);

  const refreshTodaySummary = React.useCallback(function runRefresh(options: { force?: boolean } = {}): Promise<ClientOrdersTodaySummary | null> {
    if (!getServerStatus().isReachable) {
      setLoadingTodaySummary(false);
      return Promise.resolve(todaySummaryRef.current);
    }
    if (todaySummaryInFlightRef.current) {
      if (!options.force || todaySummaryRequestForced.current) return todaySummaryInFlightRef.current;
      if (!todaySummaryForceQueued.current) {
        setCalculatingTodayProfit(true);
        const queuedController = readControllers.current.today;
        todaySummaryForceQueued.current = todaySummaryInFlightRef.current.then(() => {
          if (queuedController?.signal.aborted) return null;
          todaySummaryForceQueued.current = null;
          if (activeOfflineUserRef.current !== offlineUserId || getOmskDateKey() !== todayDateKey) return null;
          return runRefresh({force: true});
        });
      }
      return todaySummaryForceQueued.current;
    }
    const controller = beginRead('today');
    const version = ordersMutationVersionRef.current;
    if (options.force) {
      readControllers.current.todayRefresh?.abort();
      setTodaySummary(previous => previous?.refreshPending ? {...previous, refreshPending: false} : previous);
    }
    todaySummaryRequestForced.current = options.force === true;
    const requestId = ++todaySummaryRequestIdRef.current;
    if (!todaySummaryRef.current) setLoadingTodaySummary(true);
    if (options.force) setCalculatingTodayProfit(true);
    setTodaySummaryError(null);

    const task = (async () => {
      try {
        const result = await getClientOrdersTodaySummary({...options, signal: controller.signal, expectedUserId: Number(offlineUserId) > 0 ? Number(offlineUserId) : undefined});
        if (controller.signal.aborted || activeOfflineUserRef.current !== offlineUserId) return null;
        const currentDate = getOmskDateKey();
        if (currentDate !== todayDateKey) {
          setTodayDateKey(currentDate);
          return null;
        }
        const normalized = sanitizeTodaySummary(result, currentDate);
        if (!normalized) throw new Error('Некорректные данные статистики заказов за сегодня');
        if (todaySummaryRequestIdRef.current !== requestId) return null;
        lastSummaryRead.current = normalized.refreshPending ? null : { key: todaySummaryStorageKey, at: Date.now(), version };
        todaySummaryRef.current = normalized;
        setTodaySummary(normalized);
        if (todaySummaryStorageKey) {
          void writeStoredTodaySummary(todaySummaryStorageKey, { date: currentDate, summary: normalized });
        }
        return normalized;
      } catch (error) {
        if (!controller.signal.aborted && todaySummaryRequestIdRef.current === requestId) {
          setTodaySummaryError(userErrorMessage(error, 'Не удалось обновить статистику заказов за сегодня.'));
        }
        return null;
      } finally {
        if (todaySummaryRequestIdRef.current === requestId) setLoadingTodaySummary(false);
        if (todaySummaryRequestIdRef.current === requestId) setCalculatingTodayProfit(false);
        if (todaySummaryRequestIdRef.current === requestId) {todaySummaryInFlightRef.current = null; todaySummaryRequestForced.current = false;}
      }
    })();
    todaySummaryInFlightRef.current = task;
    return task;
  }, [readControllers, beginRead, offlineUserId, todayDateKey, todaySummaryStorageKey]);

  React.useLayoutEffect(() => {
    if (ordersPollingEnabled && serverStatus.isReachable) return;
    readControllers.current.todayRefresh?.abort();
    if (!todaySummaryInFlightRef.current && !todaySummaryForceQueued.current) return;
    readControllers.current.today?.abort();
    todaySummaryRequestIdRef.current += 1;
    todaySummaryInFlightRef.current = null;
    todaySummaryForceQueued.current = null;
    todaySummaryRequestForced.current = false;
    setLoadingTodaySummary(false);
    setCalculatingTodayProfit(false);
  }, [ordersPollingEnabled, readControllers, serverStatus.isReachable]);

  React.useEffect(() => {
    if (!todaySummary?.refreshPending || !ordersPollingEnabled || !serverStatus.isReachable || !offlineUserId) return;
    const controller = beginRead('todayRefresh');
    const isCurrent = () => !controller.signal.aborted && activeOfflineUserRef.current === offlineUserId
      && getOmskDateKey() === todayDateKey && (!AppState.currentState || AppState.currentState === 'active');
    void refreshPendingSnapshot(todaySummary, value => value.refreshPending === true,
      value => ({...value, refreshPending: false}), async () => {
        if (!isCurrent()) throw new Error('Inactive summary');
        try { return await getClientOrdersTodaySummary({signal: controller.signal, expectedUserId: Number(offlineUserId) > 0 ? Number(offlineUserId) : undefined}); }
        catch (error) {
          if (isCurrent() && [401, 403].includes(Number((error as {status?: number})?.status))) {
            controller.abort(); todaySummaryRef.current = null; setTodaySummary(null);
          }
          throw error;
        }
      }, value => {
        if (!isCurrent()) return;
        const normalized = sanitizeTodaySummary(value, todayDateKey);
        if (!normalized) return;
        todaySummaryRef.current = normalized; setTodaySummary(normalized);
        if (todaySummaryStorageKey) void writeStoredTodaySummary(todaySummaryStorageKey, {date: todayDateKey, summary: normalized});
      }, controller.signal);
    return () => controller.abort();
  }, [beginRead, offlineUserId, ordersPollingEnabled, serverStatus.isReachable, todayDateKey, todaySummary?.refreshPending, todaySummaryStorageKey]);

  const savedPickerDraft = React.useMemo(() => deviceDraftEntries.find(entry =>
    entry.clientOrderId === draft.clientOrderId || (!!draft.guid && entry.order.guid === draft.guid))?.payload,
  [deviceDraftEntries, draft.clientOrderId, draft.guid]);
  const draftMode = !draft.guid;
  const filtersSignature = React.useMemo(() => ordersFilterSignature(filters), [filters]);
  const verificationRequired = !!pendingDetail || !!selectedOrder?.readState?.verificationRequired;
  // Unsaved drafts and unsent packets both have null server IDs. They are not
  // the same document: a previous packet's SENDING state must not lock a new form.
  const selectedDeviceStatus = selectedGuid
    ? deviceDraftEntries.find(entry => entry.order.guid === selectedGuid || entry.serverGuid === selectedGuid)?.status
    : undefined;
  const selectedCanonicalOrder = React.useMemo(() => selectedOrder?.origin === 'device'
    ? orders.find(order => isRealizedCanonicalOrder(order) && isSameListOrder(order, selectedOrder))
      ?? realizedDraftOrders.get(selectedOrder.clientOrderId ?? '')
    : undefined, [orders, realizedDraftOrders, selectedOrder]);
  const readOnly = !!pendingDetail || !!selectedOrder?.readConflict || !!selectedOrder?.readOnly || !!selectedOrder?.hasRealization || ['SENDING','API_ACCEPTED'].includes(selectedDeviceStatus || '');
  const shipmentCacheSignature = JSON.stringify([managerScope, filtersSignature]);
  const offlineOrderSignatures = React.useMemo(() => {
    const noPeriod = { ...filters, deliveryDateFrom: '', deliveryDateTo: '' };
    return [...new Set([
      filtersSignature,
      ordersFilterSignature(noPeriod),
      ordersFilterSignature({ ...filters, deliveryMethod: '' }),
      ordersFilterSignature({ ...noPeriod, deliveryMethod: '' }),
      UNFILTERED_ORDERS_SIGNATURE,
    ])];
  }, [filters, filtersSignature]);
  const workingPeriodDay = sortBy && clientOrdersShipmentQuery(filters).workingPeriod ? todayDateKey : null;
  const ordersReadScope = JSON.stringify([offlineUserId, managerScope, filtersSignature, sortBy, workingPeriodDay]);
  const shipmentWindow = shipmentWindowState?.scope === ordersReadScope ? shipmentWindowState : null;
  const currentOrdersScope = React.useRef(ordersReadScope);
  currentOrdersScope.current = ordersReadScope;

  const previousManagerScope = React.useRef(managerScope);
  React.useLayoutEffect(() => {
    if (previousManagerScope.current === managerScope) return;
    previousManagerScope.current = managerScope;
    ordersInitialLoadDoneRef.current = false;
    ordersNextOffsetRef.current = 0;
    ordersNextCursorRef.current = undefined;
    apiOrdersRef.current = [];
    setOrders([]);
    setSavedOrdersPage(null);
    setVerifiedOrdersScope(null);
    setOrdersInitialLoadDone(false);
    ordersMetaRef.current = { total: 0, limit: ORDERS_PAGE_SIZE, offset: 0, statusCounts: {} };
    setOrdersMeta(ordersMetaRef.current);
  }, [managerScope]);

  React.useEffect(() => {
    if (!sortBy) return;
    let cancelled = false;
    const version = ordersMutationVersionRef.current;
    void readSavedShipmentWindows(offlineUserId).then(entries => {
      if (!cancelled && ordersMutationVersionRef.current === version) setSavedShipmentWindows({ userId: offlineUserId, entries });
    });
    return () => { cancelled = true; };
  }, [offlineUserId, sortBy]);

  React.useLayoutEffect(() => {
    for (const read of Object.values(shipmentReadsRef.current)) read?.controller.abort();
    if (shipmentReadsRef.current.older) setLoadingMoreOrders(false);
    shipmentReadsRef.current = {};
    restartShipmentReads.current = {};
    shipmentWindowRef.current = null;
    orderPageIndexRef.current = null;
    headPagesRef.current = [];
    sparseShipmentProgress.current.clear();
    setShipmentWindowState(null);
    setJumpingToShipmentDay(null);
    setLoadingNewerOrders(false);
    setOrdersPrependError(null);
  }, [ordersReadScope]);
  const mutationLocked = saving || submitting || copying || cancelling || deletingDraft;
  const selectedOrderQueued = isQueuedClientOrder(selectedOrder);
  const selectedOrderSynced = !!selectedOrder && (
    selectedOrder.syncState === 'SYNCED' ||
    selectedOrder.status === 'SENT_TO_1C' ||
    selectedOrder.status === 'CONFIRMED'
  );
  const selectedOrderHas1cError = !!(selectedOrder?.last1cError || selectedOrder?.lastExportError);
  const recheckAmendmentStock = shouldRecheckAmendmentStock(draft, selectedOrder);
  const reviewStock = selectedOrder?.draftReview?.code === 'STOCK_SHORTAGE';
  const [calculations] = React.useState(createDraftCalculationCache);
  const baseValidation = React.useMemo(() => validateDraft(draft, reviewStock || recheckAmendmentStock
    ? {recheckStock: reviewStock, stockCheckedByServer: recheckAmendmentStock}
    : calculations), [draft, reviewStock, recheckAmendmentStock, calculations]);
  const validation = React.useMemo(() => {
    let nextValidation = baseValidation;
    const reviewMessages = draftReviewItemMessages(draft, selectedOrder?.draftReview
      ?? reviewFromError(selectedOrder?.submissionErrorDetails, draft.warehouseGuid));
    if (Object.keys(reviewMessages).length) {
      // Keep the last server check visible after edits/restart. Allow an explicit
      // recheck: stocks may have changed since this response was received.
      const itemMessages = { ...nextValidation.itemMessages };
      for (const [key, messages] of Object.entries(reviewMessages)) itemMessages[key] = [...(itemMessages[key] || []), ...messages];
      nextValidation = { ...nextValidation, itemMessages };
    }
    if (!dirty) nextValidation = applyOrderExportValidation(draft, nextValidation, selectedOrder?.exportValidation, recheckAmendmentStock);

    if (draftMode && settings?.deliveryDateIssue) {
      return {
        ...nextValidation,
        canSave: false,
        canAutosave: false,
        canSubmit: false,
        blockingMessage: settings.deliveryDateIssueMessage || 'Проверьте настройки даты отгрузки.',
      };
    }
    return nextValidation;
  }, [
    baseValidation,
    dirty,
    draft,
    draftMode,
    recheckAmendmentStock,
    selectedOrder?.exportValidation,
    selectedOrder?.draftReview,
    selectedOrder?.submissionErrorDetails,
    settings?.deliveryDateIssue,
    settings?.deliveryDateIssueMessage,
  ]);
  const canSubmitOrder =
    !readOnly && !selectedCanonicalOrder && (!verificationRequired || sendingEnabled) && validation.canSubmit &&
    (!(selectedOrder?.origin === 'device' && (selectedOrder as any).offlineDraftStatus === 'READY_TO_SEND') || dirty) &&
    (!selectedOrderQueued || dirty || selectedOrderHas1cError) &&
    (!selectedOrderSynced || dirty || selectedOrderHas1cError);
  const canSaveOrder = !readOnly && !mutationLocked && (!!dirty || (!selectedOrderQueued
    && !selectedOrderSynced && selectedDeviceStatus !== 'READY_TO_SEND'));
  const deferredMetrics = mobileWorkspace && (!!selectedOrder?.isPostedIn1c || draft.items.length > 9);
  const draftMetrics = React.useMemo(
    () => computeDraftMetrics(draft, deferredMetrics, calculations),
    [draft.generalDiscountPercent, draft.items, deferredMetrics, calculations]
  );
  const localTotal = draftMetrics.total;
  const localProfit = draftMetrics.profit;
  const localProfitBasisAmount = draftMetrics.profitBasisAmount;
  const localProfitabilityPercent = draftMetrics.profitBasisAmount !== 0
    ? draftMetrics.profit / draftMetrics.profitBasisAmount * 100
    : null;
  const localMarkupPercent = computeMarkupPercent(localProfit, localProfitBasisAmount);
  const localWeight = draftMetrics.weight;
  const localProfitAvailable = draftMetrics.profitItems > 0 && (!deferredMetrics || draftMetrics.skippedProfitItems === 0);
  const matchesOrderFilters = React.useMemo(() => {
    const results = new WeakMap<ClientOrder, boolean>();
    return (order: ClientOrder) => {
      const previous = results.get(order);
      if (previous !== undefined) return previous;
      const matches = orderMatchesFilters(order, filters);
      results.set(order, matches);
      return matches;
    };
  }, [filters]);
  const visibleDeviceOrders = React.useMemo(() => {
    if (!deviceDraftEntries.length) return EMPTY_ORDERS;
    const bounds = shipmentWindow ? shipmentWindowBounds(orders,
      shipmentWindow.older.replay || shipmentWindow.newer.replay ? '' : shipmentWindow.day) : null;
    const aliases = new Map<string, number>();
    orders.forEach((order, index) => {
      for (const key of orderIdentityKeys(order)) if (!aliases.has(key)) aliases.set(key, index);
    });
    return deviceDraftEntries.flatMap(entry => {
      let first = orders.length;
      for (const key of orderIdentityKeys(entry.order)) first = Math.min(first, aliases.get(key) ?? orders.length);
      const canonical = orders[first];
      if (isRealizedCanonicalOrder(canonical) || realizedDraftOrders.has(entry.clientOrderId)) return [];
      return [preserveSubmittedVersion(entry.order, canonical, entry.payload)];
    }).filter(order => {
      if (!matchesOrderFilters(order)) return false;
      if (!bounds || !shipmentWindow) return true;
      const day = getOrderShipmentDay(order);
      return day !== null && (!shipmentWindow.older.hasMore || day >= bounds.first)
        && (!shipmentWindow.newer.hasMore || day <= bounds.last);
    });
  }, [deviceDraftEntries, matchesOrderFilters, orders, realizedDraftOrders, shipmentWindow]);
  const waitingForInitialOrders = verifyOrdersOnEntry && serverStatus.isReachable && !ordersInitialLoadDone;
  const showingSavedPage = verifyOrdersOnEntry && !waitingForInitialOrders
    && savedOrdersPage?.scope === ordersReadScope && savedOrdersPage.orders.length > 0 && verifiedOrdersScope !== ordersReadScope;
  const visibleApiOrders = React.useMemo(() => {
    const unfiltered = filtersSignature === UNFILTERED_ORDERS_SIGNATURE;
    if (!showingSavedPage || !savedOrdersPage) return unfiltered ? orders : orders.filter(matchesOrderFilters);
    const currentKeys = new Set(orders.flatMap(orderIdentityKeys));
    const page = [...orders, ...savedOrdersPage.orders.filter(order => !orderIdentityKeys(order).some(key => currentKeys.has(key)))];
    return unfiltered ? page : page.filter(matchesOrderFilters);
  }, [filtersSignature, matchesOrderFilters, orders, savedOrdersPage, showingSavedPage]);
  const sortedOrders = React.useMemo(() => {
    // The API already returns documents in their canonical pagination order.
    // Re-sorting the entire accumulated window after every appended page can
    // insert new rows above the current viewport and visibly move the list.
    // Only device drafts need local ordering and pinning above server results.
    if (!visibleDeviceOrders.length) return visibleApiOrders;
    const sortedDeviceOrders = sortClientOrdersForWorkspace(visibleDeviceOrders);
    const deviceGuids = new Set(sortedDeviceOrders.map((order) => order.guid));
    const deviceClientOrderIds = new Set(
      sortedDeviceOrders.map((order) => order.clientOrderId).filter(Boolean)
    );
    return [
      ...sortedDeviceOrders,
      ...visibleApiOrders.filter((order) => (
        !deviceGuids.has(order.guid)
        && (!order.clientOrderId || !deviceClientOrderIds.has(order.clientOrderId))
      )),
    ];
  }, [visibleApiOrders, visibleDeviceOrders]);
  const hasServerStatusCounts = Object.keys(ordersMeta.statusCounts).length > 0;
  const listFacts = React.useMemo(() => {
    let latestDraftOrder: ClientOrder | null = null;
    let hasQueuedOrders = false;
    const counts: Record<string, number> = {};
    const pendingInvoiceIdentifiers = new Set<string>();
    for (const order of sortedOrders) {
      if (!latestDraftOrder && order.status === 'DRAFT') latestDraftOrder = order;
      hasQueuedOrders ||= isQueuedClientOrder(order);
      if (!hasServerStatusCounts) counts[order.status] = (counts[order.status] ?? 0) + 1;
      const identifier = pendingInvoiceForList(order);
      if (identifier) pendingInvoiceIdentifiers.add(identifier);
    }
    return { latestDraftOrder, hasQueuedOrders, counts, pendingInvoiceIdentifiers };
  }, [hasServerStatusCounts, sortedOrders]);
  const { latestDraftOrder } = listFacts;
  const selectedInvoiceIdentifier = editorActive && selectedOrder?.guid === selectedGuid
    ? getClientOrderInvoiceIdentifier(selectedOrder)?.toLowerCase() : null;
  const pendingInvoiceIdentifiersKey = React.useMemo(() => [...listFacts.pendingInvoiceIdentifiers]
    .filter(identifier => identifier.toLowerCase() !== selectedInvoiceIdentifier)
    .sort().join('\n'), [listFacts, selectedInvoiceIdentifier]);
  const pendingInvoiceIdentifiers = React.useMemo(() => pendingInvoiceIdentifiersKey ? pendingInvoiceIdentifiersKey.split('\n') : [], [pendingInvoiceIdentifiersKey]);

  const hasQueuedOrders = listFacts.hasQueuedOrders || isQueuedClientOrder(selectedOrder);
  const hasEditableDocument = documentStarted || !!draft.guid || !!selectedGuid || !!selectedOrder;
  const statusCounts = React.useMemo(() => {
    const counts = hasServerStatusCounts ? { ...ordersMeta.statusCounts } : listFacts.counts;
    if (hasServerStatusCounts) {
      for (const item of visibleDeviceOrders) counts[item.status] = (counts[item.status] ?? 0) + 1;
    }
    const allCount = hasServerStatusCounts
      ? Object.values(ordersMeta.statusCounts).reduce((sum, count) => sum + count, 0) + visibleDeviceOrders.length
      : ordersMeta.total || sortedOrders.length;
    return {
      all: allCount,
      draft: counts.DRAFT || 0,
      queued: counts.QUEUED || 0,
      sent: counts.SENT_TO_1C || 0,
      cancelled: counts.CANCELLED || 0,
    };
  }, [hasServerStatusCounts, listFacts, ordersMeta.statusCounts, ordersMeta.total, sortedOrders.length, visibleDeviceOrders]);

  const hasMoreOrders = shipmentWindow?.older.hasMore ?? (!waitingForInitialOrders && !showingSavedPage && (
    !verifyOrdersOnEntry || (verifiedOrdersScope === ordersReadScope && !ordersMeta.readState?.refreshPending)
  ) && (
    typeof ordersMeta.hasMore === 'boolean' ? ordersMeta.hasMore : ordersNextOffsetRef.current < (ordersMeta.total || 0)
  ));

  React.useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  React.useEffect(() => {
    apiOrdersRef.current = orders;
    if (orderPageIndexRef.current?.rows !== orders) orderPageIndexRef.current = null;
  }, [orders]);

  React.useEffect(() => {
    ordersMetaRef.current = ordersMeta;
  }, [ordersMeta]);

  React.useEffect(() => {
    ordersRef.current = sortedOrders;
  }, [sortedOrders]);

  React.useEffect(() => {
    documentStartedRef.current = documentStarted;
  }, [documentStarted]);

  React.useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  React.useEffect(() => {
    selectedGuidRef.current = selectedGuid;
  }, [selectedGuid]);

  React.useEffect(() => {
    let cancelled = false;
    ordersInitialLoadDoneRef.current = false;
    apiOrdersRef.current = [];
    ordersNextOffsetRef.current = 0;
    ordersNextCursorRef.current = undefined;
    setOrders([]);
    setOrdersInitialLoadDone(false);
    setLoadingOrders(false);
    setFiltersHydrated(false);
    void readStoredFilters(filtersStorageKey).then((stored) => {
      if (cancelled) return;
      setFilters(stored && mobileWorkspace ? { ...stored, syncState: '', hasNumber1c: '', onlyProblems: false } : stored ?? emptyFilters());
      setFiltersHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, [filtersStorageKey, mobileWorkspace]);

  React.useEffect(() => {
    if (!filtersHydrated) {
      setOrdersCacheHydrated(false);
      return undefined;
    }
    let cancelled = false;
    const mutationVersion = ordersMutationVersionRef.current;
    setOrdersCacheHydrated(false);
    // When offline, narrow a saved page with the same remaining filters. Only
    // the exact server query may supply a live paging offset.
    const offline = verifyOrdersOnEntry && !getServerStatus().isReachable;
    const signatures = offline ? offlineOrderSignatures : [filtersSignature];
    void readStoredOrdersCache(ordersCacheStorageKey, signatures, offline).then(async cache => {
      if (cache || !offline || cancelled) return cache;
      return readStoredOrdersCache(ordersCalendarCacheKey, signatures, true);
    }).then((cache) => {
      if (cancelled) return;
      if (mutationVersion !== ordersMutationVersionRef.current) {
        setOrdersCacheHydrated(true);
        return;
      }
      if (cache) {
        // Device drafts have their own durable store. Old versions could also
        // cache them here, leaving a ghost row after successful submission.
        const apiOrders = cache.orders.filter(order => !isDeviceOnlyOrder(order));
        if (verifyOrdersOnEntry) {
          setSavedOrdersPage(apiOrders.length ? { scope: ordersReadScope, orders: apiOrders } : null);
        } else {
          apiOrdersRef.current = apiOrders;
          setOrders(apiOrders);
          ordersNextOffsetRef.current = Math.max(cache.nextOffset, apiOrders.length);
          ordersMetaRef.current = cache.meta;
          setOrdersMeta(cache.meta);
          markOrdersInitialLoadDone();
        }
      } else {
        if (!ordersInitialLoadDoneRef.current && apiOrdersRef.current.length === 0) {
          ordersNextOffsetRef.current = 0;
          ordersNextCursorRef.current = undefined;
          apiOrdersRef.current = [];
          setOrders([]);
          setOrdersMeta({ total: 0, limit: ORDERS_PAGE_SIZE, offset: 0, statusCounts: {} });
          setLoadingOrders(true);
        }
      }
      setOrdersCacheHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, [filtersHydrated, filtersSignature, markOrdersInitialLoadDone, offlineOrderSignatures, ordersCacheStorageKey, ordersCalendarCacheKey, ordersReadScope, verifyOrdersOnEntry]);

  React.useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    setDeviceDraftsHydrated(false);
    const version = orderOutboxChangeVersion(offlineUserId);
    void readStoredDeviceDrafts(deviceDraftsStorageKey, offlineUserId, undefined, controller.signal).then((entries) => {
      if (cancelled) return;
      observedDraftChange.current = { userId: offlineUserId, version };
      deviceDraftEntriesRef.current = entries;
      setDeviceDraftEntries(entries);
      setDeviceDraftsHydrated(true);
    }).catch((error) => {
      if (cancelled) return;
      reportOfflineSyncFailure(error, { stage: 'draft.read', entity: 'drafts' });
      setError('Не удалось прочитать черновики на устройстве. Откройте список заказов заново.');
    });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [deviceDraftsStorageKey, offlineUserId]);

  React.useEffect(() => {
    let cancelled = false;
    todaySummaryRequestIdRef.current += 1;
    todaySummaryInFlightRef.current = null;
    todaySummaryForceQueued.current = null;
    todaySummaryRequestForced.current = false;
    setCalculatingTodayProfit(false);
    readControllers.current.today?.abort(); readControllers.current.todayRefresh?.abort();
    todaySummaryRef.current = null;
    setTodaySummary(null);
    setTodaySummaryError(null);
    setLoadingTodaySummary(true);
    setTodaySummaryHydrated(false);
    if (!todaySummaryStorageKey) {
      setTodaySummaryHydrated(true);
      return undefined;
    }
    void readStoredTodaySummary(todaySummaryStorageKey, todayDateKey).then((entry) => {
      if (cancelled) return;
      if (entry) {
        todaySummaryRef.current = entry.summary;
        setTodaySummary(entry.summary);
        setLoadingTodaySummary(false);
      }
      setTodaySummaryHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, [readControllers, todayDateKey, todaySummaryStorageKey]);

  React.useEffect(() => {
    if (!filtersHydrated) return;
    const timer = setTimeout(() => {
      void writeStoredFilters(filtersStorageKey, filters);
    }, 250);
    return () => clearTimeout(timer);
  }, [filters, filtersHydrated, filtersStorageKey]);

  const resetDraftToBase = React.useCallback((nextSettings?: ClientOrderSettings | null) => {
    stopProductReads();
    setLoadingReceiptPrices(false);
    readControllers.current.detail?.abort(); readControllers.current.detailRefresh?.abort();
    setLoadingDetail(false);
    setPendingDetail(null); setDefaultsReadState(null); setDefaultsRefreshStatus('idle'); defaultsTouchedRef.current.clear();
    const effectiveSettings = nextSettings ?? settingsRef.current;
    const base = buildDraftBase(effectiveSettings);
    selectedGuidRef.current = null;
    documentStartedRef.current = false;
    contextRefreshSignatureRef.current = '';
    defaultsRequestIdRef.current += 1;
    readControllers.current.defaults?.abort();
    enumOptionsRequestIdRef.current += 1;
    readControllers.current.enums?.abort();
    deliveryAddressManualVersionRef.current += 1;
    setDraft(normalizeDraftOrder({ ...emptyDraft(), ...base }));
    setSelections({
      ...emptySelections(),
      organization: effectiveSettings?.preferredOrganization || null,
    });
    setSelectedGuid(null);
    setSelectedOrder(null);
    setPaymentFormOptions([]);
    setDeliveryMethodOptions([]);
    setDocumentStarted(false);
    setDirty(false);
    setAutosaveState('idle');
    setAutosaveError(null);
    setError(null);
  }, [readControllers, settings, stopProductReads]);

  const markDirty = React.useCallback(() => {
    setDirty(true);
    setAutosaveError(null);
    setAutosaveState('idle');
  }, []);

  const patchDraft = React.useCallback((
    patch: Partial<DraftOrder> | ((prev: DraftOrder) => DraftOrder),
    options?: { reuseIfUnchanged: boolean },
  ) => {
    if (typeof patch !== 'function') for (const field of DEFAULT_SUGGESTION_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(patch, field)) defaultsTouchedRef.current.add(field);
    }
    // Keep the defaults merge view current even when a customer change and an
    // immediately resolved cache read share a React batch.
    const currentDraft = defaultsViewRef.current.draft;
    const apply = (base: DraftOrder) => normalizeDraftOrder(typeof patch === 'function' ? patch(base) : {...base, ...patch}, base);
    const next = apply(currentDraft);
    if (options?.reuseIfUnchanged && next === currentDraft) return;
    defaultsViewRef.current.draft = next;
    const editVersion = ++draftEditVersionRef.current;
    dirtyRef.current = true;
    // React can rebase an update over an interleaved save or metadata read.
    // Reuse the optimistic result only for the very same immutable base.
    setDraft(prev => prev === currentDraft ? next : apply(prev));
    // Commit the version in the same React lane as the draft. A previous autosave
    // closure must never save old quantities as the latest edit during a transition.
    setAppliedDraftEditVersion(editVersion);
    markDirty();
  }, [markDirty]);

  const invalidateShipmentCache = React.useCallback(() => {
    if (!sortBy) return;
    for (const [key, entry] of warmShipmentWindows) if (entry.userId === offlineUserId) warmShipmentWindows.delete(key);
    if (activeOfflineUserRef.current === offlineUserId) {
      sparseShipmentProgress.current.clear();
      setSavedShipmentWindows({ userId: offlineUserId, entries: [] });
    }
    writeSavedShipmentWindows(offlineUserId);
  }, [offlineUserId, sortBy, warmShipmentWindows]);

  const applySavedOrderToList = React.useCallback((order: ClientOrder, updateTotal = true) => {
    if (activeOfflineUserRef.current !== offlineUserId || isDeviceOnlyOrder(order)) return;
    const retained = orderPageIndexRef.current;
    const pageIndex = retained?.rows === apiOrdersRef.current
      ? retained : new OrderPageIndex(apiOrdersRef.current.filter(item => !isDeviceOnlyOrder(item)));
    const current = pageIndex.rows;
    const previous = current.find(item => isSameListOrder(item, order));
    if (previous && isOlderSubmissionSummary(previous, order)) return;
    if (order.clientOrderId && deviceDraftEntriesRef.current.some(entry => isSameListOrder(entry.order, order))) {
      const clientOrderId = order.clientOrderId;
      setRealizedDraftOrders(current => {
        const fact = current.get(clientOrderId);
        if (fact && isOlderSubmissionSummary(fact, order)) return current;
        if (isRealizedCanonicalOrder(order)) {
          if (fact?.revision === order.revision && fact.updatedAt === order.updatedAt) return current;
          return new Map(current).set(clientOrderId, order);
        }
        if (!fact) return current;
        const next = new Map(current);
        next.delete(clientOrderId);
        return next;
      });
    }
    if (previous && JSON.stringify(previous) === JSON.stringify(order)) return;

    const existing = !!pageIndex.findLast(order);
    const activeWindow = shipmentWindowRef.current;
    const window = activeWindow?.scope === ordersReadScope ? activeWindow : null;
    const bounds = window ? shipmentWindowBounds(current,
      window.older.replay || window.newer.replay ? '' : window.day) : null;
    const day = bounds ? getOrderShipmentDay(order) : null;
    const matches = orderMatchesFilters(order, filtersRef.current)
      && (!bounds || !window || (day !== null && (!window.older.hasMore || day >= bounds.first)
        && (!window.newer.hasMore || day <= bounds.last)));
    const next = pageIndex.replaceMatching(order, matches, sortBy ? compareShipmentDays : compareWorkspaceOrders);
    orderPageIndexRef.current = pageIndex;
    const nextMeta = { ...ordersMetaRef.current,
      total: updateTotal ? Math.max(0, ordersMetaRef.current.total + Number(matches) - Number(existing)) : ordersMetaRef.current.total,
    };
    // Update refs synchronously: bulk sends and pending list reads must see the
    // server identity immediately, before React commits the next render.
    ordersMutationVersionRef.current += 1;
    invalidateShipmentCache();
    apiOrdersRef.current = next;
    ordersMetaRef.current = nextMeta;
    setOrders(next);
    setOrdersMeta(nextMeta);
    if (bounds) return;
    if (verifyOrdersOnEntry && verifiedOrdersScope !== ordersReadScope) {
      // A single save during opening is not a replacement for the saved page.
      setSavedOrdersPage(currentPage => currentPage?.scope === ordersReadScope
        ? { ...currentPage, orders: currentPage.orders.filter(item => !isSameListOrder(item, order)) }
        : currentPage);
      return;
    }
    const cachedOrders = next.slice(0, ORDERS_CACHE_LIMIT);
    void writeStoredOrdersCache(ordersCacheStorageKey, {
      signature: ordersFilterSignature(filtersRef.current), orders: cachedOrders, meta: nextMeta,
      nextOffset: Math.min(ordersNextOffsetRef.current, cachedOrders.length), storedAt: new Date().toISOString(),
    });
  }, [invalidateShipmentCache, offlineUserId, ordersCacheStorageKey, ordersReadScope, sortBy, verifiedOrdersScope, verifyOrdersOnEntry]);

  const setItemPatch = React.useCallback((lineKey: string, patch: Partial<DraftItem>) => {
    const line = defaultsViewRef.current.draft.items.find(item => item.key === lineKey);
    if (!line || !(Object.keys(patch) as Array<keyof DraftItem>).some(key => !Object.is(line[key], patch[key]))) return;
    patchDraft((prev) => ({
      ...prev,
      items: prev.items.map((item) => {
        if (item.key !== lineKey) return item;
        const changed = (Object.keys(patch) as Array<keyof DraftItem>)
          .some((key) => item[key] !== patch[key]);
        return changed ? { ...item, ...patch } : item;
      }),
    }));
  }, [patchDraft]);

  const setItemMetadataPatches = React.useCallback((patches: Array<{ lineKey: string; patch: Partial<DraftItem> }>) => {
    if (!patches.length) return;
    const patchByKey = new Map(patches.map((entry) => [entry.lineKey, entry.patch]));
    setDraft((prev) => {
      let changed = false;
      const items = prev.items.map((item) => {
        const patch = patchByKey.get(item.key);
        if (!patch) return item;
        const patchKeys = Object.keys(patch) as Array<keyof DraftItem>;
        if (!patchKeys.some((key) => !Object.is(item[key], patch[key]))) return item;
        changed = true;
        return { ...item, ...patch };
      });
      return changed ? normalizeDraftOrder({ ...prev, items }, prev) : prev;
    });
  }, []);

  const enrichItemsMetadata = React.useCallback(async (
    sourceDraft: DraftOrder,
    options?: { refreshCommercialData?: boolean; receiptPriceAt?: string; visible?: boolean }
  ) => {
    const hasPositivePrice = (price: number | null | undefined): price is number =>
      price != null && Number.isFinite(price) && price > 0;
    const activeLines = sourceDraft.items.filter(item => item.productGuid && !item.isCancelled);
    const unpricedLines = options?.refreshCommercialData
      ? activeLines.filter(item => !hasManualPrice(item) && !hasPositivePrice(item.basePrice))
      : [];
    if (!activeLines.length) return;
    const missingPriceWarning = 'Не удалось получить цены для части товаров. Проверьте соглашение и доступный вид цены.';
    const warnMissingPrices = () => {
      if (selectedGuidRef.current === (sourceDraft.guid || null)) {
        setError(current => current?.includes(missingPriceWarning) ? current
          : current ? `${current} ${missingPriceWarning}` : missingPriceWarning);
      }
    };
    if (!sourceDraft.counterpartyGuid) {
      if (unpricedLines.length) warnMissingPrices();
      return;
    }
    const read = productReadOptions();
    const {signal} = read;
    const request = Symbol();
    const requests = metadataRequests.current;
    const signature = buildPricingContextSignature(sourceDraft);
    const targetGuid = sourceDraft.guid || null;
    for (const line of sourceDraft.items) requests.set(line.key, request);
    setPendingItemMetadataKeys(new Set(requests.keys()));
    if (!options?.visible && ++activeProfitReads.current === 1) setLoadingReceiptPrices(true);
    try {
      const denied = new Set<string>();
      const byLine = await readOrderLineProducts(sourceDraft, sourceDraft.items, {
        denied,
        ...read, receiptPriceAt: options?.receiptPriceAt,
        priority: options?.visible || options?.refreshCommercialData ? 'visible' : 'background',
      });
      if (signal.aborted || activeOfflineUserRef.current !== offlineUserId) return;
      // An older order can refer to a price type no longer available to this manager.
      // Retry only against the same agreement and require a successful live price lookup.
      const repriced = new Set<string>();
      let replacement: ClientOrderPriceTypeOption | null = null;
      if (options?.refreshCommercialData && denied.size) {
        const {organizationGuid, counterpartyGuid, agreementGuid} = sourceDraft;
        const lines = sourceDraft.items.filter(line => denied.has(line.key) && !hasManualPrice(line));
        if (lines.length && organizationGuid && counterpartyGuid && agreementGuid && getServerStatus().isReachable) {
          const defaults = await getClientOrderDefaults({organizationGuid, counterpartyGuid}, read).catch(() => null);
          const type = defaults?.agreement?.priceType ?? defaults?.priceType;
          if (type?.guid && defaults?.agreement?.guid === agreementGuid && !defaultsNeedRefresh(defaults)
            && !signal.aborted && activeOfflineUserRef.current === offlineUserId) {
            const retry = lines.filter(line => (line.priceTypeGuid || sourceDraft.priceTypeGuid) !== type.guid);
            const results = await readOrderLineProducts(sourceDraft, retry, {...read, priceType: type, onlineOnly: true});
            for (const [key, product] of results) {
              if (!product || !hasPositivePrice(product.basePrice) || (product.priceType?.guid && product.priceType.guid !== type.guid)) continue;
              byLine.set(key, product);
              repriced.add(key);
            }
            replacement = type;
          }
        }
        if (signal.aborted || activeOfflineUserRef.current !== offlineUserId) return;
      }
      if (unpricedLines.some(line => !hasPositivePrice(byLine.get(line.key)?.basePrice))) warnMissingPrices();
      // A line opened during a batch can supersede that line only. A failed
      // lookup must not discard useful results from the rest of the document.
      for (const key of byLine.keys()) {
        if (requests.get(key) !== request && !options?.refreshCommercialData) byLine.delete(key);
      }
      const originalLines = new Map(sourceDraft.items.map(line => [line.key, line]));
      if (![...byLine.values()].some(Boolean)) return;
      if (options?.refreshCommercialData && activeLines.some(line =>
        !hasManualPrice(line) && byLine.get(line.key))) setDirty(true);
      setDraft((prev) => {
        if (signal.aborted || buildPricingContextSignature(prev) !== signature) return prev;
        if (targetGuid && prev.guid !== targetGuid) return prev;
        if (!targetGuid && prev.guid) return prev;

        let changed = false;
        const items = prev.items.map((item) => {
          const product = byLine.get(item.key);
          const original = originalLines.get(item.key);
          if (!product || !original || original.productGuid !== item.productGuid || original.lineGuid !== item.lineGuid
            || item.priceTypeGuid !== original.priceTypeGuid || item.isCancelled) return item;
          const isManualPrice = hasManualPrice(item);
          const refreshCommercialData = options?.refreshCommercialData === true
            && item.priceTypeGuid === original.priceTypeGuid && item.manualPrice === original.manualPrice;
          const newType = refreshCommercialData && !isManualPrice && repriced.has(item.key) ? replacement : null;
          const packages = mergeDraftPackagesForProduct(product, item.packages, item.baseUnit);
          const hasProductPackages = Array.isArray(product.packages);
          const next = {
            ...item,
            packageGuid: normalizePackageGuid(item.packageGuid, packages),
            basePrice: refreshCommercialData && !isManualPrice && hasPositivePrice(product.basePrice)
              ? product.basePrice
              : item.basePrice,
            // Себестоимость и цена продажи — разные величины. Всегда берем
            // актуальную себестоимость товара; сохраненное значение оставляем
            // только как резерв при недоступности коммерческих данных.
            receiptPrice: product.receiptPrice ?? item.receiptPrice ?? null,
            priceTypeGuid: refreshCommercialData && !isManualPrice
              ? newType?.guid ?? item.priceTypeGuid ?? sourceDraft.priceTypeGuid ?? product.priceType?.guid ?? null
              : item.priceTypeGuid,
            priceTypeName: refreshCommercialData && !isManualPrice
              ? newType?.name ?? item.priceTypeName ?? sourceDraft.priceTypeName ?? product.priceType?.name ?? null
              : item.priceTypeName,
            priceSource: refreshCommercialData && !isManualPrice
              ? product.priceMatch?.source
                ? `${product.priceMatch.source}:${product.priceMatch.level ?? ''}`
                : null
              : item.priceSource,
            baseUnit: product.baseUnit ?? item.baseUnit ?? null,
            productWeight: product.weight ?? item.productWeight ?? null,
            weightUnit: product.weightUnit ?? item.weightUnit ?? null,
            stock: product.stock ?? item.stock ?? null,
            packages: hasProductPackages ? packages : item.packages,
            packagesLoaded: hasProductPackages ? true : item.packagesLoaded,
            imageThumbUrl: product.imageThumbUrl ?? item.imageThumbUrl ?? null,
            imagePreviewUrl: product.imagePreviewUrl ?? item.imagePreviewUrl ?? null,
            imageHash: product.imageHash ?? item.imageHash ?? null,
            images: product.images ?? item.images ?? [],
          };
          if (equal(item, next)) return item;
          changed = true;
          return next;
        });
        // Every input field is preserved. Package metadata is normalized above.
        // Avoid normalizing every untouched order line again on each scroll.
        if (changed && replacement && prev.items.some((line, index) => repriced.has(line.key)
          && (line.priceTypeGuid || prev.priceTypeGuid) === prev.priceTypeGuid
          && items[index].priceTypeGuid === replacement?.guid && !hasManualPrice(items[index]))) {
          return {...prev, items, priceTypeGuid: replacement.guid, priceTypeName: replacement.name};
        }
        return changed ? { ...prev, items } : prev;
      });
    } catch {
      // Metadata is optional on open: keep saved document values intact.
    } finally {
      for (const line of sourceDraft.items) {
        if (requests.get(line.key) === request) requests.delete(line.key);
      }
      if (!signal.aborted) setPendingItemMetadataKeys(new Set(requests.keys()));
      if (!signal.aborted && !options?.visible && --activeProfitReads.current === 0) setLoadingReceiptPrices(false);
    }
  }, [offlineUserId, productReadOptions]);

  const enrichVisibleItems = React.useCallback((rows: DraftItem[]) => {
    if (!orderEditorOpenRef.current || options.isScreenActive === false || !rows.length
      || activeOfflineUserRef.current !== offlineUserId) return;
    const source = defaultsViewRef.current.draft;
    const order = selectedOrderRef.current;
    if (!source.counterpartyGuid || (order && order.guid !== source.guid)) return;
    const context = buildPricingContextSignature(source);
    const items = rows.filter(line => {
      if (!line.productGuid || line.isCancelled || metadataRequests.current.has(line.key)) return false;
      // View tokens are snapshots. Only current row objects may be sent with
      // this document's commercial terms, including a new unsaved draft.
      if (!source.items.includes(line)) return false;
      if ((order?.readOnly || !order) && line.receiptPrice != null && line.stock && line.productWeight != null && line.imageThumbUrl) return false;
      const key = JSON.stringify([context, line.key, line.productGuid, line.priceTypeGuid]);
      if (visibleReads.current.get(line.key) === key) return false;
      visibleReads.current.set(line.key, key);
      return true;
    });
    if (items.length) void enrichItemsMetadata({...source, items}, {
      visible: true, receiptPriceAt: order?.readOnly ? order.date1c ?? undefined : undefined,
    });
  }, [enrichItemsMetadata, offlineUserId, options.isScreenActive]);

  const enrichItemMetadata = React.useCallback((lineKey: string) => {
    const currentDraft = defaultsViewRef.current.draft;
    const item = currentDraft.items.find((next) => next.key === lineKey);
    if (!item) return Promise.resolve();
    return enrichItemsMetadata(
      { ...currentDraft, items: [item] },
      { receiptPriceAt: readOnly ? selectedOrder?.date1c ?? undefined : undefined }
    );
  }, [enrichItemsMetadata, readOnly, selectedOrder?.date1c]);

  const refreshDocumentProfit = React.useCallback(() => {
    if (loadingReceiptPrices) return Promise.resolve();
    return enrichItemsMetadata(
      draft,
      { receiptPriceAt: readOnly ? selectedOrder?.date1c ?? undefined : undefined }
    );
  }, [draft, enrichItemsMetadata, loadingReceiptPrices, readOnly, selectedOrder?.date1c]);

  const mergeSavedOrderIntoDraft = React.useCallback((
    order: ClientOrder,
    options?: { preservedDeliveryAddressGuid?: string | null }
  ) => {
    setDraft((prev) => normalizeDraftOrder({
      ...prev,
      guid: order.guid,
      clientOrderId: order.clientOrderId
        ?? (order.origin !== 'device' && prev.clientOrderId?.startsWith('legacy-server:') ? null : prev.clientOrderId ?? null),
      contentToken: order.contentToken,
      clientRevision: Number(order.clientRevision ?? prev.clientRevision ?? 0),
      revision: order.revision,
      deliveryDate: order.deliveryDate ?? prev.deliveryDate ?? null,
      comment: order.comment ?? prev.comment,
      organizationGuid: order.organization?.guid ?? prev.organizationGuid,
      counterpartyGuid: order.counterparty?.guid ?? prev.counterpartyGuid,
      agreementGuid: order.agreement?.guid ?? prev.agreementGuid,
      contractGuid: order.contract?.guid ?? prev.contractGuid,
      warehouseGuid: order.warehouse?.guid ?? prev.warehouseGuid,
      deliveryAddressGuid: options?.preservedDeliveryAddressGuid
        ?? order.deliveryAddress?.guid
        ?? prev.deliveryAddressGuid,
      paymentForm: order.paymentForm ?? prev.paymentForm ?? null,
      deliveryMethod: order.deliveryMethod ?? prev.deliveryMethod ?? null,
      invoiceRequested: order.invoiceRequested ?? prev.invoiceRequested,
    }, prev));
  }, []);

  const mergeServerRevisionIntoOpenDraft = React.useCallback((order: ClientOrder) => {
    setSelectedOrder((prev) => {
      if (prev?.guid !== order.guid) return prev;
      const next = mergeOrderListMetadata(prev, order);
      return orderListContentSignature(prev) === orderListContentSignature(next) ? prev : next;
    });
  }, []);

  const refreshSelectedOrderInvoices = React.useCallback(async () => {
    const guid = selectedGuidRef.current;
    if (!guid || selectedOrder?.guid !== guid || isDeviceDraftGuid(guid) || invoicePollingRef.current) return false;
    const controller = beginRead('invoices');
    const requestUser = activeOfflineUserRef.current;
    const invoiceIdentifier = getClientOrderInvoiceIdentifier(selectedOrder) || guid;
    invoicePollingRef.current = true;
    try {
      const invoices = await getClientOrderInvoices(invoiceIdentifier, {signal: controller.signal, expectedUserId: Number(requestUser) > 0 ? Number(requestUser) : undefined});
      if (controller.signal.aborted || activeOfflineUserRef.current !== requestUser || selectedGuidRef.current !== guid
        || (AppState.currentState && AppState.currentState !== 'active')) return;
      setSelectedOrder((prev) => {
        if (prev?.guid !== guid) return prev;
        const next = mergeOrderInvoices(prev, invoices);
        return orderListContentSignature(prev) === orderListContentSignature(next) ? prev : next;
      });
      setOrders((prev) => {
        let changed = false;
        const next = prev.map((order) => {
          if (order.guid !== guid) return order;
          const merged = mergeOrderInvoices(order, invoices);
          if (orderListContentSignature(order) === orderListContentSignature(merged)) return order;
          changed = true;
          return merged;
        });
        return changed ? next : prev;
      });
      return true;
    } catch {
      // Polling is opportunistic: regular detail refresh remains the fallback.
    } finally {
      if (readControllers.current.invoices === controller) invoicePollingRef.current = false;
    }
  }, [readControllers, beginRead, selectedOrder?.appGuid, selectedOrder?.guid]);

  const applyInvoiceRequestResult = React.useCallback((identifier: string, invoices: ClientOrderInvoice[]) => {
    const apply = (order: ClientOrder | null) => {
      if (!order || !orderMatchesInvoiceIdentifier(order, identifier)) return order;
      return mergeOrderInvoices({
        ...order,
        invoiceState: 'WAITING',
        invoiceWaitReason: 'Счёт формируется',
        invoiceRequestPending: true,
      }, invoices);
    };
    setSelectedOrder((current) => apply(current));
    setOrders((current) => {
      const next = current.map((order) => apply(order) ?? order);
      // Keep the mutable read model in sync before a fast return to the list
      // can start a server refresh with an older invoice snapshot.
      apiOrdersRef.current = next;
      return next;
    });
  }, []);

  const loadEnumOptionsForContext = React.useCallback(async (organizationGuid?: string | null, counterpartyGuid?: string | null) => {
    const controller = beginRead('enums');
    const requestUser = activeOfflineUserRef.current;
    const requestId = ++enumOptionsRequestIdRef.current;
    if (!organizationGuid || !counterpartyGuid) {
      setPaymentFormOptions([]);
      setDeliveryMethodOptions([]);
      return;
    }
    try {
      const defaults = await getClientOrderDefaults({ organizationGuid, counterpartyGuid }, {signal: controller.signal, expectedUserId: Number(requestUser) > 0 ? Number(requestUser) : undefined});
      if (controller.signal.aborted || activeOfflineUserRef.current !== requestUser || enumOptionsRequestIdRef.current !== requestId) return;
      const applyEnums = (defaults: ClientOrderDefaults) => {
        if (controller.signal.aborted || activeOfflineUserRef.current !== requestUser || enumOptionsRequestIdRef.current !== requestId) return;
        setDefaultsReadState(defaults.readState ?? null);
        const incomplete = defaultsNeedRefresh(defaults);
        setPaymentFormOptions(current => incomplete && !defaults.paymentForms?.length ? current : defaults.paymentForms || []);
        setDeliveryMethodOptions(current => incomplete && !defaults.deliveryMethods?.length ? current : defaults.deliveryMethods || []);
        setSelections(current => {
          if (current.counterparty?.guid !== counterpartyGuid) return current;
          return {...current, counterparty: mergeDefaultCounterparty(current.counterparty, defaults, counterpartyGuid)};
        });
      };
      applyEnums(defaults);
      if (defaultsNeedRefresh(defaults)) void refreshUnresolvedSnapshot(defaults, defaultsNeedRefresh,
        async () => {
          if (controller.signal.aborted || activeOfflineUserRef.current !== requestUser
            || (AppState.currentState && AppState.currentState !== 'active')) throw new Error('Inactive context');
          return getClientOrderDefaults({organizationGuid, counterpartyGuid}, {signal: controller.signal, expectedUserId: Number(requestUser) > 0 ? Number(requestUser) : undefined});
        }, applyEnums, controller.signal);
    } catch {
      if (controller.signal.aborted || activeOfflineUserRef.current !== requestUser || enumOptionsRequestIdRef.current !== requestId) return;
    }
  }, [beginRead]);

  const applyOrderDetail = React.useCallback((
    order: ClientOrder,
    options?: { refreshCommercialData?: boolean; verifying?: boolean }
  ) => {
    setPendingDetail(null);
    const hasDebt = order.hasDebt ?? order.counterparty?.hasDebt ?? null;
    const shipmentProhibited = order.shipmentProhibited ?? order.counterparty?.shipmentProhibited ?? null;
    const debtReason = order.debtReason || order.counterparty?.debtReason || null;
    const normalizedOrder: ClientOrder = {
      ...order,
      hasDebt,
      shipmentProhibited,
      debtReason,
      counterparty: order.counterparty
        ? { ...order.counterparty, hasDebt, shipmentProhibited, debtReason }
        : null,
    };
    const nextDraft = normalizeDraftOrder(orderToDraft(normalizedOrder));
    // Verification often changes only the status. Recreating unchanged lines
    // generates new keys and loses the viewport's costs, stock and photos.
    const previous = selectedOrderRef.current;
    const local = defaultsViewRef.current.draft;
    const reuseLines = options?.verifying && previous?.guid === order.guid && local.guid === order.guid
      && previous.date1c === order.date1c && previous.readOnly === order.readOnly
      && buildPricingContextSignature(local) === buildPricingContextSignature(nextDraft)
      && equal(previous.items, order.items) && local.items.length === nextDraft.items.length;
    selectedGuidRef.current = normalizedOrder.guid;
    contextRefreshSignatureRef.current = buildPricingContextSignature(nextDraft);
    setSelectedGuid(normalizedOrder.guid);
    setSelectedOrder(normalizedOrder);
    if (reuseLines) {
      setDraft(current => ({...nextDraft, items: current.items}));
    } else {
      setDraft(nextDraft);
      stopProductReads();
      setLoadingReceiptPrices(false);
    }
    // Web has no virtualized viewport. On mobile expensive historical and
    // large documents wait for the visible rows, unless copying needs prices.
    const quickOpen = !normalizedOrder.isPostedIn1c && nextDraft.items.length <= 9;
    const readOnOpen = (!mobileWorkspace || (orderEditorOpenRef.current && quickOpen))
      && (normalizedOrder.origin !== 'device' || getServerStatus().isReachable);
    if (!reuseLines && (options?.refreshCommercialData || readOnOpen)) {
      void enrichItemsMetadata(nextDraft, {
        ...options,
        receiptPriceAt: normalizedOrder.readOnly ? normalizedOrder.date1c ?? undefined : undefined,
      });
    }
    setDocumentStarted(true);
    setSelections(selectionsFromOrder(normalizedOrder));
    // A read-only document already contains the saved enum values. Loading
    // editable defaults here only adds a slow 1C round-trip and cannot change
    // anything the user is allowed to edit.
    if (!normalizedOrder.readOnly) {
      void loadEnumOptionsForContext(nextDraft.organizationGuid, nextDraft.counterpartyGuid);
    }
    setDirty(false);
    setAutosaveState('idle');
    setAutosaveError(null);
  }, [enrichItemsMetadata, loadEnumOptionsForContext, mobileWorkspace, stopProductReads]);

  const reconcileOpenOrder = React.useCallback((order: ClientOrder, editVersion: number, preferMetadata = false) => {
    const local = defaultsViewRef.current.draft;
    const sameOrder = local.guid === order.guid;
    if (sameOrder && order.revision < local.revision) return;
    const pendingInput = options.pendingLineInput?.current?.(local) ?? local;
    const hasLocalEdits = dirtyRef.current || draftEditVersionRef.current !== editVersion || pendingInput !== local;
    const sameContent = sameOrder && !!local.contentToken && local.contentToken === order.contentToken;
    const sameVersion = sameOrder && local.revision === order.revision && local.contentToken === order.contentToken;
    if (!hasLocalEdits && (!preferMetadata || (!sameContent && !sameVersion))) {
      applyOrderDetail(order, {verifying: true});
      return;
    }

    // The worker advances the server revision when it acknowledges export. A
    // matching content token lets the draft keep its edits on that new base.
    if (sameContent && local.revision < order.revision) {
      setDraft(current => current.guid === order.guid && current.contentToken === order.contentToken && current.revision < order.revision
        ? { ...current, revision: order.revision } : current);
    }
    setSelectedOrder(current => {
      if (!current || current.guid !== order.guid || current.revision > order.revision) return current;
      const next = mergeOrderListMetadata(current, order);
      if (sameContent) next.revision = order.revision;
      if (hasLocalEdits && !sameContent && !sameVersion) {
        next.readState = { source: 'local', checkedAt: null, stale: true, refreshPending: false, ...next.readState, verificationRequired: true };
      }
      return current.revision === next.revision && orderListContentSignature(current) === orderListContentSignature(next) ? current : next;
    });
  }, [applyOrderDetail, options.pendingLineInput]);

  const replaceDeviceDraftEntries = React.useCallback(async (next: DeviceDraftEntry[], writer?: symbol) => {
    if (activeOfflineUserRef.current !== offlineUserId) throw new Error('Пользователь изменён. Откройте список заказов заново.');
    const previous = deviceDraftEntriesRef.current;
    let entries = uniqueDeviceDraftEntries(next);
    try {
      await writeStoredDeviceDrafts(deviceDraftsStorageKey, offlineUserId, entries, previous, writer);
    } catch (error) {
      reportOfflineSyncFailure(error, { stage: 'draft.write', entity: 'drafts' });
      throw error;
    }
    if (activeOfflineUserRef.current !== offlineUserId) return;
    // Other independent documents can be changed while SQLite is writing.
    const previousById = new Map(previous.map(entry => [entry.clientOrderId, entry]));
    const nextIds = new Set(entries.map(entry => entry.clientOrderId));
    const changed = entries.filter(entry => previousById.get(entry.clientOrderId) !== entry);
    const changedById = new Map(changed.map(entry => [entry.clientOrderId, entry]));
    const retained = deviceDraftEntriesRef.current.filter(entry => {
      const written = changedById.get(entry.clientOrderId);
      if (written) return entry.clientRevision > written.clientRevision
        || (entry.clientRevision === written.clientRevision && entry.updatedAt > written.updatedAt);
      const old = previousById.get(entry.clientOrderId);
      return nextIds.has(entry.clientOrderId) || !old || !isSameOrderOperation(entry, old);
    });
    entries = uniqueDeviceDraftEntries([...changed, ...retained]);
    deviceDraftEntriesRef.current = entries;
    setDeviceDraftEntries(entries);
    setSelectedOrder(current => {
      if (!current || current.origin !== 'device') return current;
      const entry = entries.find(value => value.clientOrderId === current.clientOrderId && value.clientRevision === current.clientRevision);
      if (!entry) return current;
      const status = {offlineDraftStatus: entry.status,
        lastExportError: entry.lastSyncError ?? entry.order.lastExportError, draftReview: entry.order.draftReview};
      return JSON.stringify(status) === JSON.stringify({offlineDraftStatus: (current as any).offlineDraftStatus,
        lastExportError: current.lastExportError, draftReview: current.draftReview})
        ? current : {...current, ...status};
    });
  }, [deviceDraftsStorageKey, offlineUserId]);

  const findDeviceDraftEntry = React.useCallback((guid?: string | null, clientOrderId?: string | null) => {
    return deviceDraftEntriesRef.current.find((entry) =>
      (clientOrderId && entry.clientOrderId === clientOrderId)
      || (guid && (entry.order.guid === guid || entry.serverGuid === guid))) ?? null;
  }, []);

  const removeDeviceDraftEntry = React.useCallback(async (guid?: string | null, expectedClientRevision?: number) => {
    if (!guid) return;
    const next = deviceDraftEntriesRef.current.filter((entry) =>
      (entry.order.guid !== guid && entry.serverGuid !== guid)
      || (expectedClientRevision !== undefined && entry.clientRevision !== expectedClientRevision));
    await replaceDeviceDraftEntries(next);
  }, [replaceDeviceDraftEntries]);

  // Keep unrelated objects (and an in-flight editor save) intact when a SQLite read completes.
  const refreshPersistedDrafts = React.useCallback(async (ids: readonly string[] | undefined, isCurrent: () => boolean) => {
    const before = deviceDraftEntriesRef.current;
    const rows = await readStoredDeviceDrafts(deviceDraftsStorageKey, offlineUserId, ids);
    if (!isCurrent() || activeOfflineUserRef.current !== offlineUserId) return;
    const current = deviceDraftEntriesRef.current;
    const atRead = new Map(before.map(entry => [entry.clientOrderId, entry]));
    const persisted = new Map(rows.map(entry => [entry.clientOrderId, entry]));
    const changedIds = new Set(ids ?? [...atRead.keys(), ...persisted.keys()]);
    const merged = new Map(current.map(entry => [entry.clientOrderId, entry]));
    let changed = false;
    for (const id of changedIds) {
      const previous = merged.get(id);
      if (previous !== atRead.get(id)) continue;
      const row = persisted.get(id);
      if (!row) {
        if (merged.delete(id)) changed = true;
      } else if (!previous || (row.clientRevision >= previous.clientRevision && (!ids || JSON.stringify(previous) !== JSON.stringify(row)))) {
        merged.set(id, row);
        changed = true;
      }
    }
    if (changed) {
      const entries = [...merged.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      deviceDraftEntriesRef.current = entries;
      setDeviceDraftEntries(entries);
    }
  }, [deviceDraftsStorageKey, offlineUserId]);

  // Other Android JS runtimes can commit to the same SQLite file without sending
  // this runtime an event. Poll only scalar stamps and load the affected rows.
  const refreshExternalDrafts = React.useCallback(async (isCurrent: () => boolean) => {
    const before = deviceDraftEntriesRef.current;
    const stamps = await readOfflineDraftStamps(offlineUserId);
    if (!isCurrent() || before !== deviceDraftEntriesRef.current) return;
    const previous = new Map(before.map(entry => [entry.clientOrderId, entry]));
    const ids: string[] = [];
    for (const stamp of stamps) {
      const entry = previous.get(stamp.clientOrderId);
      previous.delete(stamp.clientOrderId);
      const status = !isAsyncOrderOutboxEnabled() && stamp.status === 'SENDING' ? 'SEND_ERROR' : stamp.status;
      if (!entry || entry.id !== stamp.id || entry.clientRevision !== stamp.clientRevision
        || entry.updatedAt !== stamp.updatedAt || entry.status !== status) ids.push(stamp.clientOrderId);
    }
    for (const id of previous.keys()) ids.push(id);
    if (ids.length) await refreshPersistedDrafts(ids, isCurrent);
  }, [offlineUserId, refreshPersistedDrafts]);

  const stateReconcileRunningRef = React.useRef(false);
  const reconcileCanonicalStates = React.useCallback(async () => {
    if (stateReconcileRunningRef.current || !getServerStatus().isReachable
      || (AppState.currentState && AppState.currentState !== 'active')
      || activeOfflineUserRef.current !== offlineUserId) return false;
    stateReconcileRunningRef.current = true;
    const isCurrent = () => activeOfflineUserRef.current === offlineUserId;
    try {
      if (Platform.OS !== 'web') await refreshExternalDrafts(isCurrent);
      if (!isCurrent()) return false;
      const mirrors = Platform.OS === 'web' ? [] : await readOrderMirrors(offlineUserId);
      if (!isCurrent()) return false;
      const candidates = [...deviceDraftEntriesRef.current.map(entry => entry.order), ...mirrors,
        ...apiOrdersRef.current.filter(order => isQueuedClientOrder(order) || !!order.last1cError || !!order.lastExportError)];
      const identifiers = [...new Set(candidates.map(order => order.clientOrderId?.startsWith('legacy-server:')
        ? order.clientOrderId.slice('legacy-server:'.length) : order.clientOrderId || order.appGuid || order.guid))];
      if (!identifiers.length) return true;
      const start = queueProbeOffsetRef.current % identifiers.length;
      const batch = [...identifiers.slice(start), ...identifiers.slice(0, start)].slice(0, 50);
      queueProbeOffsetRef.current = (start + batch.length) % identifiers.length;
      const proofIds = deviceDraftEntriesRef.current
        .filter(entry => ['ON_DEVICE', 'SEND_ERROR', 'NEEDS_EDIT', 'PRICE_REVIEW'].includes(entry.status))
        .map(entry => entry.clientOrderId);
      const states = await getClientOrderStates(batch, offlineUserId, proofIds, proofIds);
      if (!isCurrent()) return false;
      if (Platform.OS !== 'web') await refreshOrderMirrors(offlineUserId, states);
      for (const state of states) {
        if (!isCurrent()) break;
        if (state.createdByUser?.id !== Number(offlineUserId)) continue;
        const entry = deviceDraftEntriesRef.current.find(item => matchesOrderState(item.order, state));
        const open = entry && (selectedGuidRef.current === entry.order.guid || selectedGuidRef.current === entry.serverGuid);
        // Do not delete or replace a document currently being edited (even before its debounce commits).
        if (entry && !open && Platform.OS !== 'web') {
          const retired = await retireRedundantDeviceDraft(offlineUserId, entry, state);
          if (!isCurrent()) break;
          if (retired) {
            applySavedOrderToList(retired, !isRealizedCanonicalOrder(retired));
            continue;
          }
        }
        const current = apiOrdersRef.current.find(item => matchesOrderState(item, state))
          || mirrors.find(item => matchesOrderState(item, state));
        if (current) {
          const next = mergeOrderState(current, state);
          applySavedOrderToList(next, !isRealizedCanonicalOrder(next));
        }
        else if (entry) {
          applySavedOrderToList({ ...entry.order, ...orderStateSummary(state), origin: 'local', items: [], events: [],
            contentToken: undefined, submittedVersion: undefined, draftReview: null, submissionErrorDetails: null,
            readOnly: !!state.hasRealization, status1c: null, currentState1c: null, documentStatus1c: null },
          !isRealizedCanonicalOrder(state));
        }
      }
      return true;
    } catch { return false; } // Keep all data on timeout/old API; no resubmission as a fallback.
    finally { stateReconcileRunningRef.current = false; }
  }, [offlineUserId, refreshExternalDrafts, applySavedOrderToList]);

  /** Read-only: retire only this exact, accepted operation; never resend it or
   * compare against quantities which an operator has since adjusted in 1C. */
  const reconcileDeviceDraft = React.useCallback(async (entry: DeviceDraftEntry, isCurrent: () => boolean = () => true) => {
    if (!isCurrent() || !getServerStatus().isReachable || activeOfflineUserRef.current !== offlineUserId
      || entry.intent !== 'SUBMIT' || !['SEND_ERROR', 'NEEDS_EDIT', 'PRICE_REVIEW'].includes(entry.status)) return null;
    const isOpenDirty = () => dirtyRef.current
      && (selectedGuidRef.current === entry.order.guid || selectedGuidRef.current === entry.serverGuid);
    if (isOpenDirty()) return null;
    const key = `${offlineUserId}:${entry.clientOrderId}:${entry.clientRevision}`;
    const legacy = entry.clientOrderId.startsWith('legacy-server:');
    let pending = draftReconcileReadsRef.current.get(key);
    if (!pending) {
      pending = legacy ? getClientOrder(entry.serverGuid || entry.clientOrderId.slice('legacy-server:'.length))
        : getClientOrderByClientId(entry.clientOrderId);
      draftReconcileReadsRef.current.set(key, pending);
    }
    try {
      const order = await pending;
      if (!isCurrent() || activeOfflineUserRef.current !== offlineUserId || deviceDraftSyncingRef.current || isOpenDirty()) return null;
      const confirms = (candidate: DeviceDraftEntry) => legacy
        ? legacyOrderMatches({ guid: entry.serverGuid || entry.clientOrderId.slice('legacy-server:'.length),
          userId: Number(offlineUserId), payload: candidate.payload }, order) && legacySubmissionAccepted(order)
        : isReconciledOrderOperation(order, candidate) || acceptedSubmissionConfirmsDeviceDraft(candidate, order, Number(offlineUserId));
      if (!confirms(entry)) return null;
      const current = findDeviceDraftEntry(entry.order.guid, entry.clientOrderId);
      // Another reconciliation may already have consumed this exact copy.
      if (!current) return order;
      if (!isSameOrderOperation(current, entry) || !confirms(current) || isOpenDirty()) return null;
      await removeDeviceDraftEntry(entry.order.guid, entry.clientRevision);
      if (!isCurrent() || activeOfflineUserRef.current !== offlineUserId
        || findDeviceDraftEntry(entry.order.guid, entry.clientOrderId)) return null;
      applySavedOrderToList(order);
      if (!isOpenDirty() && (selectedGuidRef.current === entry.order.guid || selectedGuidRef.current === entry.serverGuid)) {
        applyOrderDetail(order);
        setError(null);
      }
      setOrdersError(null);
      return order;
    } catch { return null; }
    finally {
      if (draftReconcileReadsRef.current.get(key) === pending) draftReconcileReadsRef.current.delete(key);
    }
  }, [applyOrderDetail, applySavedOrderToList, findDeviceDraftEntry, offlineUserId, removeDeviceDraftEntry]);

  const saveDraftOnDevice = React.useCallback(async (
    payload: ClientOrderSavePayload,
    syncError?: string | null,
    operation?: { clientOrderId?: string; clientRevision?: number; serverRevision?: number | null; intent: 'SAVE' | 'SUBMIT' },
    snapshot = { draft, selections },
  ) => {
    const { draft: orderDraft, selections: orderSelections } = snapshot;
    const nowIso = new Date().toISOString();
    const existing = findDeviceDraftEntry(orderDraft.guid, operation?.clientOrderId ?? orderDraft.clientOrderId);
    const serverGuid = existing?.serverGuid ?? (orderDraft.guid && !isDeviceDraftGuid(orderDraft.guid) ? orderDraft.guid : null);
    const clientOrderId = operation?.clientOrderId
      ?? existing?.clientOrderId
      ?? orderDraft.clientOrderId
      ?? (serverGuid ? `legacy-server:${serverGuid}` : makeClientOrderId());
    const clientRevision = operation?.clientRevision
      ?? existing?.clientRevision
      ?? Math.max(1, orderDraft.clientRevision || 0);
    const intent = operation?.intent === 'SUBMIT' ? 'SUBMIT' : 'SAVE';
    const localGuid = existing?.order.guid ?? orderDraft.guid ?? makeDeviceDraftGuid();
    const createdAt = existing?.createdAt ?? selectedOrder?.createdAt ?? nowIso;
    const revision = Math.max(1, existing?.order.revision ?? orderDraft.revision ?? 0);
    const entry: DeviceDraftEntry = {
      id: existing?.id ?? makeDeviceDraftGuid(),
      clientOrderId,
      clientRevision,
      intent,
      status: intent === 'SUBMIT' ? 'READY_TO_SEND' : 'ON_DEVICE',
      serverGuid,
      serverRevision: operation?.serverRevision ?? existing?.serverRevision ?? (serverGuid ? orderDraft.revision : null),
      order: {
        ...buildDeviceOrderFromDraft({
          draft: { ...orderDraft, guid: localGuid, clientOrderId, clientRevision, revision, geoEvents: payload.geoEvents ?? orderDraft.geoEvents },
          selections: orderSelections,
          guid: localGuid,
          revision,
          createdAt,
          updatedAt: nowIso,
          lastSyncError: syncError ?? null,
        }),
        offlineDraftStatus: intent === 'SUBMIT' ? 'READY_TO_SEND' : 'ON_DEVICE',
        localInputHash: orderBusinessInputHash(payload),
        submittedVersion: submittedVersionOf(existing?.order) ?? (selectedOrder?.guid === orderDraft.guid
          ? submittedVersionOf(selectedOrder) : null),
        draftReview: intent === 'SUBMIT' ? null : existing?.order.draftReview,
        submissionErrorDetails: intent === 'SUBMIT' ? null : existing?.order.submissionErrorDetails,
      } as ClientOrder,
      payload,
      createdAt,
      updatedAt: nowIso,
      lastSyncError: syncError ?? null,
      syncAttempts: syncError ? existing?.syncAttempts ?? 0 : 0,
      nextSyncAt: null,
    };
    const withoutCurrent = deviceDraftEntriesRef.current.filter((item) => item.clientOrderId !== clientOrderId && item.id !== entry.id && item.order.guid !== localGuid && (!serverGuid || item.serverGuid !== serverGuid));
    await replaceDeviceDraftEntries([entry, ...withoutCurrent], intent === 'SAVE' && !syncError ? draftWriter : undefined);
    return entry.order;
  }, [draftWriter, draft, findDeviceDraftEntry, replaceDeviceDraftEntries, selectedOrder, selections]);

  const screenFailed = React.useContext(OrderScreenFailed);
  const recoverEditor = React.useRef<() => void>(() => {});
  React.useLayoutEffect(() => {
    recoverEditor.current = () => {
      if (activeOfflineUserRef.current !== offlineUserId || offlineUserId === 'anonymous'
        || !deviceDraftsHydrated || readOnly || foregroundSaveRef.current || submitActionInFlightRef.current
        || mutationLocked || deviceDraftSyncingRef.current) return;
      const current = defaultsViewRef.current;
      const edited = options.pendingLineInput?.current?.(current.draft) ?? current.draft;
      if (!dirtyRef.current && edited === current.draft) return;
      const snapshot = {...current, draft: edited};
      const previous = findDeviceDraftEntry(edited.guid, edited.clientOrderId);
      if (previous?.intent === 'SUBMIT' || (previous && previous.status !== 'ON_DEVICE')) return;
      const clientRevision = Math.max(edited.clientRevision || 0, previous?.clientRevision || 0, selectedOrder?.clientRevision || 0) + 1;
      let payload: ClientOrderSavePayload;
      try {
        payload = buildLocalDraftPayload(edited, 'autosave');
      } catch (error) {
        reportOfflineSyncFailure(error, { stage: 'draft.recovery', entity: 'drafts' });
        return;
      }
      const write = saveDraftOnDevice(payload, null, { intent: 'SAVE', clientRevision }, snapshot)
        .then(() => {}).catch(error => reportOfflineSyncFailure(error, { stage: 'draft.recovery', entity: 'drafts' }));
      recoveryWrites.set(deviceDraftsStorageKey, write);
      void write.finally(() => {
        if (recoveryWrites.get(deviceDraftsStorageKey) === write) recoveryWrites.delete(deviceDraftsStorageKey);
      });
    };
  });
  React.useLayoutEffect(() => () => {
    if (screenFailed()) recoverEditor.current();
  }, [screenFailed]);

  const createDeviceCopy = React.useCallback(async (sourceDraft: DraftOrder, sourceSelections: DraftSelections) => {
    const nowIso = new Date().toISOString();
    const localGuid = makeDeviceDraftGuid();
    const copiedDraft = normalizeDraftOrder({
      ...sourceDraft,
      guid: localGuid,
      deliveryMethod: normalizeClientOrderDeliveryMethod(sourceDraft.deliveryMethod),
      clientOrderId: makeClientOrderId(),
      clientRevision: 1,
      revision: 1,
      contentToken: undefined,
      geoEvents: [],
      items: sourceDraft.items.map((item) => {
        const keepsManualPrice = hasManualPrice(item);
        return {
          ...item,
          key: makeKey(),
          lineGuid: makeLineGuid(),
          basePrice: keepsManualPrice ? item.basePrice : null,
          priceSource: keepsManualPrice ? item.priceSource : null,
          isCancelled: false,
          cancelReasonGuid: null,
          cancelReasonName: null,
          cancelReason: null,
          cancelledAmount: null,
        };
      }),
    });
    const order = buildDeviceOrderFromDraft({
      draft: copiedDraft,
      selections: sourceSelections,
      guid: localGuid,
      revision: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
      lastSyncError: null,
    });
    const entry: DeviceDraftEntry = {
      id: makeDeviceDraftGuid(),
      clientOrderId: copiedDraft.clientOrderId!,
      clientRevision: copiedDraft.clientRevision,
      intent: 'SAVE',
      status: 'ON_DEVICE',
      serverGuid: null,
      serverRevision: null,
      order,
      payload: buildCopyPayload(copiedDraft),
      createdAt: nowIso,
      updatedAt: nowIso,
      lastSyncError: null,
      syncAttempts: 0,
      nextSyncAt: null,
    };
    await replaceDeviceDraftEntries([entry, ...deviceDraftEntriesRef.current]);
    return order;
  }, [replaceDeviceDraftEntries]);

  React.useEffect(() => {
    if (Platform.OS === 'web' || !deviceDraftsHydrated) return;
    let cancelled = false;
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    let pendingIds = new Set<string>();
    setSendingEnabled(isAsyncOrderOutboxEnabled());
    let fullRefresh = false;
    let capabilityChanged = false;
    let pendingAcks: { order: ClientOrder; previousGuid?: string | null }[] = [];
    let running = false;
    const isCurrent = () => !cancelled && activeOfflineUserRef.current === offlineUserId;
    const flush = async () => {
      if (running || !isCurrent()) return;
      running = true;
      try {
        while (isCurrent() && (fullRefresh || capabilityChanged || pendingIds.size || pendingAcks.length)) {
          const version = orderOutboxChangeVersion(offlineUserId);
          const ids = fullRefresh ? undefined : [...pendingIds];
          const checkStamps = capabilityChanged && !fullRefresh;
          capabilityChanged = false;
          const acks = pendingAcks;
          pendingIds = new Set(); fullRefresh = false; pendingAcks = [];
          const before = deviceDraftEntriesRef.current;
          if (!ids || ids.length) await refreshPersistedDrafts(ids, isCurrent);
          if (checkStamps && isCurrent()) await refreshExternalDrafts(isCurrent);
          if (!isCurrent()) return;
          observedDraftChange.current = { userId: offlineUserId, version };
          for (const event of acks) {
            applySavedOrderToList(event.order);
            if (!dirtyRef.current && selectedGuidRef.current && [event.previousGuid, event.order.guid].includes(selectedGuidRef.current)) {
              applyOrderDetail(event.order);
              setError(null);
            }
          }
          if (!acks.length && before !== deviceDraftEntriesRef.current) {
            const selected = deviceDraftEntriesRef.current.find(entry => entry.order.guid === selectedGuidRef.current || entry.serverGuid === selectedGuidRef.current);
            if (selected && !before.includes(selected)) setSelectedOrder(current => current ? { ...current, ...selected.order } : current);
          }
        }
      } finally { running = false; }
    };
    const unsubscribe = subscribeOrderOutboxChange(event => {
      if (event.userId !== offlineUserId) return;
      if (event.writer === draftWriter) {
        // The successful local save installs the same entry. A gap still
        // belongs to the pending refresh (or a replacement subscription).
        const version = orderOutboxChangeVersion(offlineUserId);
        if (observedDraftChange.current.userId === offlineUserId && observedDraftChange.current.version === version - 1) {
          observedDraftChange.current = { userId: offlineUserId, version };
        }
        return;
      }
      if (event.capabilityChanged) {
        setSendingEnabled(isAsyncOrderOutboxEnabled());
        capabilityChanged = true;
      } else if (event.draftIds) { for (const id of event.draftIds) pendingIds.add(id); }
      else fullRefresh = true;
      if (event.order) {
        pendingAcks.push({ order: event.order, previousGuid: event.previousGuid });
        void flush().catch(() => {});
      } else if (!refreshTimer) {
        refreshTimer = setTimeout(() => { refreshTimer = null; void flush().catch(() => {}); }, 40);
      }
    });
    // Cover commits that raced the initial SQLite snapshot or a listener replacement.
    if (observedDraftChange.current.userId === offlineUserId
      && observedDraftChange.current.version !== orderOutboxChangeVersion(offlineUserId)) {
      fullRefresh = true;
      void flush().catch(() => {});
    }
    // Rehydrate the canonical mirror even if no order list screen was open at ACK.
    void readOrderMirrors(offlineUserId).then(mirrors => {
      if (cancelled) return;
      for (const order of mirrors) {
        const existing = apiOrdersRef.current.find(item => isSameListOrder(item, order));
        if (!existing || (order.revision >= existing.revision && Date.parse(order.updatedAt || '') > Date.parse(existing.updatedAt || ''))) {
          applySavedOrderToList(order, !isRealizedCanonicalOrder(order));
        }
      }
    }).catch(() => {});
    kickOrderOutbox();
    return () => { cancelled = true; unsubscribe(); if (refreshTimer) clearTimeout(refreshTimer); };
  }, [draftWriter, offlineUserId, deviceDraftsHydrated, refreshPersistedDrafts, refreshExternalDrafts, ordersCacheHydrated, applySavedOrderToList, applyOrderDetail]);

  const syncDeviceDrafts = React.useCallback(async (syncOptions: {
    force?: boolean;
    draftId?: string;
    orderGuid?: string;
    pricePolicy?: 'ASK' | 'USE_CURRENT' | 'KEEP_DRAFT';
  } = {}) => {
    if (priceReviewPreparingRef.current || deviceDraftSyncingRef.current || foregroundSaveRef.current) return;
    const scoped = !!(syncOptions.draftId || syncOptions.orderGuid);
    // An old price warning may already have been resolved by another accepted
    // revision. Check before asking for a decision or creating another packet.
    const pendingReviews = deviceDraftEntriesRef.current.filter(entry => entry.intent === 'SUBMIT'
      && ['SEND_ERROR', 'NEEDS_EDIT', 'PRICE_REVIEW'].includes(entry.status)
      && (scoped ? (syncOptions.draftId ? entry.id === syncOptions.draftId
        : entry.order.guid === syncOptions.orderGuid || entry.serverGuid === syncOptions.orderGuid) : syncOptions.force));
    priceReviewPreparingRef.current = true;
    try {
      for (const entry of pendingReviews) await reconcileDeviceDraft(entry);
    } finally { priceReviewPreparingRef.current = false; }
    if (activeOfflineUserRef.current !== offlineUserId) return;
    const reviewTargets = deviceDraftEntriesRef.current.filter(entry => entry.intent === 'SUBMIT' && !entry.requiresReview
      && hasPriceReview({ ...entry.order, offlineDraftStatus: entry.status })
      && (scoped ? (syncOptions.draftId ? entry.id === syncOptions.draftId
        : entry.order.guid === syncOptions.orderGuid || entry.serverGuid === syncOptions.orderGuid)
        : syncOptions.force && !syncOptions.pricePolicy));
    if (reviewTargets.length) {
      priceReviewPreparingRef.current = true;
      try {
        const pricePolicy = scoped && syncOptions.pricePolicy && syncOptions.pricePolicy !== 'ASK'
          ? syncOptions.pricePolicy : await requestPriceReview(reviewTargets.map(target => target.order));
        if (!pricePolicy || activeOfflineUserRef.current !== offlineUserId) return;
        for (const target of reviewTargets) {
          if (!deviceDraftEntriesRef.current.some(entry => isSameOrderOperation(entry, target))) continue;
          const revision = nextDeviceDraftClientRevision(target, apiOrdersRef.current.find(order => isSameListOrder(order, target.order)));
          const payload = { ...target.payload, offlineReview: { pricePolicy } };
          const prepared = await prepareOrderForQueue(target, payload, revision, offlineUserId);
          if (!prepared || activeOfflineUserRef.current !== offlineUserId) return;
          // Keep the old receipt immutable; persist the choice in a new revision.
          await replaceDeviceDraftEntries(deviceDraftEntriesRef.current.map(entry => isSameOrderOperation(entry, target)
            ? { ...entry, clientRevision: revision, status: 'READY_TO_SEND', payload: prepared.payload, serverRevision: prepared.serverRevision,
              order: { ...entry.order, readOnly: false, clientRevision: revision, offlineDraftStatus: 'READY_TO_SEND',
                draftReview: null, submissionErrorDetails: null, lastExportError: null } as ClientOrder,
              lastSyncError: null, nextSyncAt: null, updatedAt: new Date().toISOString() } : entry));
        }
      } catch (error) {
        if (activeOfflineUserRef.current === offlineUserId) setOrdersError(userErrorMessage(error, 'Не удалось подготовить отправку заказа.'));
        return;
      } finally { priceReviewPreparingRef.current = false; }
    }
    if (isAsyncOrderOutboxEnabled()) {
      // Manual button only wakes the same global queue. It never promotes SAVE.
      const target = deviceDraftEntriesRef.current.find(entry => entry.intent === 'SUBMIT'
        && ((syncOptions.draftId && entry.id === syncOptions.draftId)
          || (syncOptions.orderGuid && (entry.order.guid === syncOptions.orderGuid || entry.serverGuid === syncOptions.orderGuid))));
      if (target && ['PRICE_REVIEW','NEEDS_EDIT'].includes(target.status)) {
        const revision = nextDeviceDraftClientRevision(target, apiOrdersRef.current.find(order => isSameListOrder(order, target.order)));
        let payload = target.payload;
        if (syncOptions.pricePolicy && syncOptions.pricePolicy !== 'ASK') {
          payload = { ...payload, offlineReview: { pricePolicy: syncOptions.pricePolicy } } as ClientOrderSavePayload;
        }
        const prepared = await prepareOrderForQueue(target, payload, revision, offlineUserId).catch(error => {
          if (activeOfflineUserRef.current === offlineUserId) setOrdersError(userErrorMessage(error, 'Не удалось проверить версию заказа.'));
          return null;
        });
        if (!prepared || activeOfflineUserRef.current !== offlineUserId) return;
        if (deviceDraftEntriesRef.current.some(entry => isSameOrderOperation(entry, target))) {
          await replaceDeviceDraftEntries(deviceDraftEntriesRef.current.map(entry => isSameOrderOperation(entry, target)
            ? { ...entry, clientRevision: revision, status: 'READY_TO_SEND', payload: prepared.payload, serverRevision: prepared.serverRevision,
              order: { ...entry.order, readOnly: false, clientRevision: revision, offlineDraftStatus: 'READY_TO_SEND',
                draftReview: null, submissionErrorDetails: null, lastExportError: null } as ClientOrder,
              lastSyncError: null, updatedAt: new Date().toISOString() } : entry));
        }
      }
      await retryOrderOutboxNow();
      return;
    }
    if (!deviceDraftsHydrated || deviceDraftSyncingRef.current || foregroundSaveRef.current || !getServerStatus().isReachable) return;
    const entries = deviceDraftEntriesRef.current;
    if (!entries.length) return;
    const allowPriceReview = !!(syncOptions.draftId || syncOptions.orderGuid)
      && !!syncOptions.pricePolicy && syncOptions.pricePolicy !== 'ASK';
    let dueEntries = entries.filter((entry) => {
      if (!isDeviceDraftReadyForSend(entry, allowPriceReview)) return false;
      if (syncOptions.draftId && entry.id !== syncOptions.draftId) return false;
      if (syncOptions.orderGuid && entry.order.guid !== syncOptions.orderGuid && entry.serverGuid !== syncOptions.orderGuid) return false;
      return syncOptions.force || isDeviceDraftSyncDue(entry);
    });
    if (!dueEntries.length) return;
    deviceDraftSyncingRef.current = true;
    setSyncingDeviceDrafts(true);
    let nextEntries = entries;

    try {
      for (const entry of dueEntries) {
        if (!entry.payload) continue;
        if (!getServerStatus().isReachable) break;
        if (!deviceDraftEntriesRef.current.some(item => isSameOrderOperation(item, entry)
          && isDeviceDraftReadyForSend(item, allowPriceReview))) continue;
        const check = validateDeviceOrderForSubmission(entry.order);
        if (!check.canSubmit) {
          const message = check.blockingMessage || 'Проверьте заполнение заказа перед отправкой.';
          await replaceDeviceDraftEntries(deviceDraftEntriesRef.current.map(item => isSameOrderOperation(item, entry)
            ? { ...item, status: 'NEEDS_EDIT' as const, lastSyncError: message,
                order: { ...item.order, offlineDraftStatus: 'NEEDS_EDIT', lastExportError: message } as ClientOrder }
            : item));
          continue;
        }
        const sendingAt = new Date().toISOString();
        nextEntries = deviceDraftEntriesRef.current.map((item) => isSameOrderOperation(item, entry)
          ? {
              ...item,
              status: 'SENDING' as const,
              order: { ...item.order, offlineDraftStatus: 'SENDING' } as ClientOrder,
              updatedAt: sendingAt,
              nextSyncAt: null,
            }
          : item);
        await replaceDeviceDraftEntries(nextEntries);
        try {
          const existingSubmitEvent = entry.payload.geoEvents?.find((event) => event.type === 'SUBMITTED');
          const submitGeoEvent = existingSubmitEvent ?? await captureOrderGeoEvent('SUBMITTED');
          let submissionPayload = existingSubmitEvent
            ? entry.payload
            : { ...entry.payload, geoEvents: [...(entry.payload.geoEvents || []), submitGeoEvent] };
          // The geo event is part of the idempotent request: persist it before HTTP,
          // otherwise a retry would carry a different payload for the same revision.
          if (!existingSubmitEvent) {
            if (!deviceDraftEntriesRef.current.some(item => isSameOrderOperation(item, entry))) continue;
            nextEntries = deviceDraftEntriesRef.current.map(item => isSameOrderOperation(item, entry)
              ? { ...item, payload: submissionPayload } : item);
            await replaceDeviceDraftEntries(nextEntries);
          }
          const sendOperation = async (): Promise<ClientOrder> => {
          if (entry.clientOrderId.startsWith('legacy-server:')) {
            const guid = entry.serverGuid || entry.clientOrderId.slice('legacy-server:'.length);
            const isCurrent = () => activeOfflineUserRef.current === offlineUserId
              && deviceDraftEntriesRef.current.some(item => isSameOrderOperation(item, entry));
            return runLegacyOrderOperation({ guid, revision: entry.serverRevision ?? entry.order.revision,
              payload: submissionPayload, userId: Number(offlineUserId), intent: entry.intent }, {
              read: getClientOrder, update: updateClientOrder,
              submit: (savedGuid, revision) => submitClientOrder(savedGuid, revision, [submitGeoEvent]),
              isCurrent,
              checkpoint: async saved => {
                if (!isCurrent()) throw new Error('Локальный заказ изменён. Повторите проверку.');
                await replaceDeviceDraftEntries(deviceDraftEntriesRef.current.map(item => {
                  if (!isSameOrderOperation(item, entry)) return item;
                  const localDraft = (item.order as ClientOrder & { localDraft?: DraftOrder }).localDraft;
                  return { ...item, serverGuid: saved.guid, serverRevision: saved.revision,
                    order: { ...item.order, revision: saved.revision,
                      ...(localDraft ? { localDraft: { ...localDraft, revision: saved.revision } } : {}) } };
                }));
              },
            });
          }
            if (entry.serverGuid) {
              const existing = await getClientOrderByClientId(entry.clientOrderId);
              if (acceptedSubmissionConfirmsDeviceDraft(entry, existing, Number(offlineUserId))) return existing;
            }
            return putClientOrderByClientId(
              entry.clientOrderId,
              submissionPayload,
              {
                clientRevision: entry.clientRevision,
                intent: 'SUBMIT',
                offlineReview: { pricePolicy: syncOptions.pricePolicy ?? submissionPayload.offlineReview?.pricePolicy ?? 'ASK' },
              }
            );
          };
          let order: ClientOrder;
          try {
            order = await sendOperation();
          } catch (error) {
            const review = orderChangeReview(error);
            if (!review) throw error;
            const reviewEditVersion = draftEditVersionRef.current;
            const accepted = await confirmOrderChange(review);
            if (!accepted || activeOfflineUserRef.current !== offlineUserId
              || reviewEditVersion !== draftEditVersionRef.current
              || !deviceDraftEntriesRef.current.some(item => isSameOrderOperation(item, entry))) throw error;
            submissionPayload = { ...submissionPayload,
              integrity: { baseContentToken: review.baseContentToken, confirmationToken: review.confirmationToken } };
            // Persist the explicitly approved packet before retrying the same revision.
            nextEntries = deviceDraftEntriesRef.current.map(item => isSameOrderOperation(item, entry)
              ? { ...item, payload: submissionPayload } : item);
            await replaceDeviceDraftEntries(nextEntries);
            order = await sendOperation();
          }
          if (activeOfflineUserRef.current !== offlineUserId) break;
          nextEntries = deviceDraftEntriesRef.current.filter((item) => !isSameOrderOperation(item, entry));
          await replaceDeviceDraftEntries(nextEntries);
          applySavedOrderToList(order);
          const currentGuid = selectedGuidRef.current;
          if (!dirtyRef.current && !nextEntries.some(item => item.clientOrderId === entry.clientOrderId)
            && (currentGuid === entry.order.guid || currentGuid === entry.serverGuid)) {
            applyOrderDetail(order);
          }
        } catch (error) {
          if (activeOfflineUserRef.current !== offlineUserId) break;
          // A timeout can happen after the API/1C has committed the order. Reconcile
          // by clientOrderId before exposing an error or allowing another retry.
          if (getServerStatus().isReachable && !entry.clientOrderId.startsWith('legacy-server:') && isTransientDeviceDraftSyncError(error)) {
            try {
              const reconciled = await getClientOrderByClientId(entry.clientOrderId);
              if (!isReconciledOrderOperation(reconciled, { ...entry, intent: 'SUBMIT' })
                && !acceptedSubmissionConfirmsDeviceDraft(entry, reconciled, Number(offlineUserId))) throw error;
              nextEntries = deviceDraftEntriesRef.current.filter((item) => !isSameOrderOperation(item, entry));
              await replaceDeviceDraftEntries(nextEntries);
              applySavedOrderToList(reconciled);
              const currentGuid = selectedGuidRef.current;
              if (!dirtyRef.current && !nextEntries.some(item => item.clientOrderId === entry.clientOrderId)
                && (currentGuid === entry.order.guid || currentGuid === entry.serverGuid)) {
                applyOrderDetail(reconciled);
              }
              continue;
            } catch {
              // The operation was not observable yet; keep the same client identity.
            }
          }
          const message = userErrorMessage(error, 'Не удалось перенести локальный документ в API.');
          nextEntries = deviceDraftEntriesRef.current.map((item) => (
            isSameOrderOperation(item, entry) ? withOfflineDraftFailure(item, error, message) : item
          ));
          await replaceDeviceDraftEntries(nextEntries);

          const failed = nextEntries.find(item => isSameOrderOperation(item, entry));
          const feedback = isTransientDeviceDraftSyncError(error)
            ? `${message} Копия сохранена на телефоне. Результат отправки будет проверен после восстановления связи.`
            : `${message} Локальная копия сохранена.`;
          setOrdersError(feedback);
          if (selectedGuidRef.current === entry.order.guid || selectedGuidRef.current === entry.serverGuid) {
            setError(feedback);
            if (failed) setSelectedOrder(current => current ? { ...current,
              draftReview: failed.order.draftReview, lastExportError: message } : current);
          }

          if (isTransientDeviceDraftSyncError(error)) {
            break;
          }
        }
      }
    } catch (error) {
      setError(userErrorMessage(error, 'Не удалось сохранить состояние отправки. Черновики остались на устройстве.'));
    } finally {
      deviceDraftSyncingRef.current = false;
      setSyncingDeviceDrafts(false);
    }
  }, [applyOrderDetail, applySavedOrderToList, deviceDraftsHydrated, deviceDraftsStorageKey, offlineUserId, replaceDeviceDraftEntries, requestPriceReview, reconcileDeviceDraft]);

  // Keep requests alive across harmless queue/list rerenders. Only a real
  // account/screen/network lifecycle change invalidates their results.
  draftReconcileRunRef.current = async scope => {
    if (draftReconcileRunningRef.current || scope !== draftReconcileScopeRef.current) return;
    draftReconcileRunningRef.current = true;
    try {
      const batchAvailable = await reconcileCanonicalStates();
      for (const entry of deviceDraftEntriesRef.current) {
        if (scope !== draftReconcileScopeRef.current || deviceDraftSyncingRef.current
          || !getServerStatus().isReachable || (AppState.currentState && AppState.currentState !== 'active')) break;
        if (entry.intent !== 'SUBMIT' || !['SEND_ERROR', 'NEEDS_EDIT', 'PRICE_REVIEW'].includes(entry.status)) continue;
        if (batchAvailable && !entry.clientOrderId.startsWith('legacy-server:')) continue;
        const key = `${offlineUserId}:${entry.clientOrderId}:${entry.clientRevision}`;
        if (Date.now() - (draftReconcileAttemptsRef.current.get(key) || 0) < 60_000) continue;
        draftReconcileAttemptsRef.current.set(key, Date.now());
        await reconcileDeviceDraft(entry, () => scope === draftReconcileScopeRef.current);
        if (scope !== draftReconcileScopeRef.current) draftReconcileAttemptsRef.current.delete(key);
      }
    } finally { draftReconcileRunningRef.current = false; }
  };
  React.useEffect(() => {
    const scope = ++draftReconcileScopeRef.current;
    if (!deviceDraftsHydrated || !serverStatus.isReachable || options.isScreenActive === false) return;
    draftReconcileAttemptsRef.current.clear();
    const run = () => { void draftReconcileRunRef.current(scope); };
    run();
    const timer = setInterval(run, 30_000);
    const listener = typeof AppState.addEventListener === 'function' ? AppState.addEventListener('change', state => {
      if (state === 'active') { draftReconcileAttemptsRef.current.clear(); run(); }
    }) : null;
    return () => { ++draftReconcileScopeRef.current; clearInterval(timer); listener?.remove(); };
  }, [deviceDraftsHydrated, serverStatus.isReachable, offlineUserId, options.isScreenActive]);
  const pendingSubmissionStates = React.useMemo(() => JSON.stringify(deviceDraftEntries
    .filter(entry => entry.intent === 'SUBMIT')
    .map(entry => [entry.clientOrderId, entry.clientRevision, entry.status])), [deviceDraftEntries]);
  React.useEffect(() => {
    if (deviceDraftsHydrated && serverStatus.isReachable && options.isScreenActive !== false) {
      void draftReconcileRunRef.current(draftReconcileScopeRef.current);
    }
  }, [pendingSubmissionStates, deviceDraftsHydrated, serverStatus.isReachable, options.isScreenActive]);

  const removeItem = React.useCallback((lineKey: string) => {
    patchDraft((prev) => ({ ...prev, items: prev.items.filter((item) => item.key !== lineKey) }));
  }, [patchDraft]);

  const clearItems = React.useCallback(() => {
    patchDraft((prev) => ({ ...prev, items: [] }));
  }, [patchDraft]);

  const loadSettings = React.useCallback(async () => {
    const controller = beginRead('settings');
    const requestId = ++settingsRequestIdRef.current;
    setLoadingSettings(true);
    let cachedSettings: ClientOrderSettings | null = null;
    const isCurrent = () => !controller.signal.aborted && requestId === settingsRequestIdRef.current && activeOfflineUserRef.current === offlineUserId;
    const applySettings = (nextSettings: ClientOrderSettings) => {
      if (!isCurrent()) return;
      settingsRef.current = nextSettings;
      setSettings(nextSettings);
      setLoadingSettings(false);
      if (dirtyRef.current || selectedGuidRef.current) return;
      setDraft((prev) => {
        if (prev.guid || prev.organizationGuid || prev.counterpartyGuid || prev.items.length) return prev;
        const defaults = documentStartedRef.current
          ? { organizationGuid: nextSettings.preferredOrganization?.guid ?? '' }
          : buildDraftBase(nextSettings);
        return normalizeDraftOrder({ ...prev, ...defaults }, prev);
      });
      setSelections((prev) => prev.organization || prev.counterparty || !nextSettings.preferredOrganization
        ? prev : { ...prev, organization: nextSettings.preferredOrganization });
    };
    try {
      const local = await readLocalOrderSettings(offlineUserId);
      if (!isCurrent()) return null;
      if (local.settings) {
        cachedSettings = applyLocalOrderOrganization(local.settings, local.preference);
        applySettings(cachedSettings);
      }
      if (!getServerStatus().isReachable) return cachedSettings;
      const settingsOptions = {signal: controller.signal, expectedUserId: Number(offlineUserId) > 0 ? Number(offlineUserId) : undefined};
      const loaded = await getClientOrderSettings(settingsOptions);
      if (!isCurrent()) return null;
      const nextSettings = applyLocalOrderOrganization(loaded, getLocalOrderSettingsSnapshot(offlineUserId).preference);
      await writeLocalOrderSettings(offlineUserId, nextSettings);
      if (!isCurrent()) return null;
      applySettings(applyLocalOrderOrganization(nextSettings, getLocalOrderSettingsSnapshot(offlineUserId).preference));
      if (loaded.readState?.refreshPending) void refreshPendingSnapshot(loaded,
        value => !!value.readState?.refreshPending,
        value => ({...value, readState: value.readState ? {...value.readState, refreshPending: false} : undefined}),
        async () => {
          if (!isCurrent() || (AppState.currentState && AppState.currentState !== 'active')) throw new Error('Inactive settings');
          return getClientOrderSettings(settingsOptions);
        }, value => applySettings(applyLocalOrderOrganization(value, getLocalOrderSettingsSnapshot(offlineUserId).preference)), controller.signal);
      return nextSettings;
    } catch (e: any) {
      if (isCurrent() && !isNetworkUnavailableError(e)) {
        setOrdersReadError(userErrorMessage(e, 'Не удалось загрузить настройки заказов клиентов.'), describeOrderListFailure(e, 'settings'));
      }
      return isCurrent() ? cachedSettings : null;
    } finally {
      if (requestId === settingsRequestIdRef.current) setLoadingSettings(false);
    }
  }, [beginRead, offlineUserId]);

  const loadOrders = React.useCallback(async (mode: 'reset' | 'append' = 'reset', loadOptions?: { silent?: boolean; probe?: boolean; replaceHead?: boolean }) => {
    if (!ordersPollingEnabledRef.current) {
      if (mode === 'reset') ordersResetPendingRef.current ??= 'refresh';
      return;
    }
    // A head refresh must not replace a window opened far back in history.
    const replaceHead = loadOptions?.replaceHead && mode === 'reset' && !shipmentWindowRef.current?.day;
    if ((shipmentWindowRef.current?.scope === ordersReadScope && !replaceHead) || shipmentReadsRef.current.jump) return;
    if (!getServerStatus().isReachable && !loadOptions?.probe) {
      // Pull-to-refresh uses the hydrated local list immediately. Recovery has
      // its own silent probes, so this cannot strand the screen in offline mode.
      if (mode === 'reset') {
        ordersRequestIdRef.current += 1;
        setLoadingOrders(false);
        markOrdersInitialLoadDone();
      }
      setLoadingMoreOrders(false);
      return;
    }
    if (mode === 'append' && ordersAppendLoadingRef.current) return;
    const silent = loadOptions?.silent === true;
    if (sortBy && silent && ordersAppendLoadingRef.current) return;
    const readLane = silent ? 'silentOrders' : 'orders';
    const controller = beginRead(readLane);
    if (!silent) readControllers.current.silentOrders?.abort();
    const offset = mode === 'append' ? ordersNextOffsetRef.current : 0;
    const previousPage = { offset, token: mode === 'append' ? ordersNextCursorRef.current : undefined };
    const requestId = silent ? ++silentOrdersRequestIdRef.current : ++ordersRequestIdRef.current;
    const connectionRequestId = ++ordersConnectionRequestIdRef.current;
    const mutationVersion = ordersMutationVersionRef.current;
    const isContextStale = () => controller.signal.aborted || !ordersPollingEnabledRef.current || ordersMutationVersionRef.current !== mutationVersion
      || activeOfflineUserRef.current !== offlineUserId
      || currentOrdersScope.current !== ordersReadScope
      || ordersFilterSignature(filtersRef.current) !== filtersSignature;
    if (mode === 'append') {
      ordersAppendLoadingRef.current = true;
      setLoadingMoreOrders(true);
      setOrdersAppendError(null);
    } else if (!silent) {
      if (ordersAppendLoadingRef.current) {
        ordersAppendLoadingRef.current = false;
        setLoadingMoreOrders(false);
      }
      setLoadingOrders(true);
      // Keep the last read failure until a response confirms recovery. A
      // successful local/cache response alone must not erase an upstream fault.
      setOrdersErrorState(current => current.source === 'action' ? {message: null, source: 'read'} : current);
      setOrdersAppendError(null);
    }

    const pageSize = sortBy && mode === 'append' ? SHIPMENT_HISTORY_PAGE_SIZE : ORDERS_PAGE_SIZE;
    // A new offset has no verified snapshot yet. Wait for 1C instead of
    // treating the background reader's provisional empty page as the end.
    const waitForVerified = sortBy && mode === 'append' ? true : undefined;
    try {
      const query: ClientOrdersListParams = {
        ...(sortBy ? clientOrdersShipmentQuery(filters) : clientOrdersListQuery(filters)),
        ...(sortBy ? shipmentPaginationQuery(previousPage) : { offset }),
        limit: pageSize,
        ...(sortBy ? { sortBy } : {}),
        ...(waitForVerified ? { waitForVerified } : {}),
      };
      const expectedUserId = Number(offlineUserId) > 0 ? Number(offlineUserId) : undefined;
      const result = waitForVerified ? await readShipmentPage(query, controller.signal, expectedUserId)
        : await getClientOrders(query, { signal: controller.signal, expectedUserId });
      const requestIsStale = silent
        ? silentOrdersRequestIdRef.current !== requestId
        : ordersRequestIdRef.current !== requestId;
      if (requestIsStale || ordersConnectionRequestIdRef.current !== connectionRequestId || isContextStale()) return;
      if (ordersConnectionRequestIdRef.current === connectionRequestId) {
        const connectionUpdate = orderConnectionReadUpdate(result.meta);
        if (connectionUpdate !== undefined) setOrdersReadError(connectionUpdate);
      }
      const rawList = Array.isArray(result.items) ? result.items : [];
      const readState = result.meta.readState;
      const preliminary = sortBy ? pendingShipmentPage(result) : readState
        ? readState.source !== 'verified-snapshot'
          || (readState.refreshPending && (readState.stale || readState.verificationRequired))
        : !!result.meta.liveSource?.status && result.meta.liveSource.status !== 'ok';
      if (verifyOrdersOnEntry && preliminary) {
        if (mode === 'reset') {
          // A local reply can be used offline, but must not replace the checked
          // list, advance its cursor, or overwrite the saved page on disk.
          const fallback = rawList.filter(order => !isDeviceOnlyOrder(order));
          if (fallback.length) setSavedOrdersPage(current => (
            current?.scope === ordersReadScope ? current : { scope: ordersReadScope, orders: fallback }
          ));
          const pending = readState?.refreshPending === true;
          const nextMeta = { ...ordersMetaRef.current, readState, pending, incomplete: true };
          ordersMetaRef.current = nextMeta;
          setOrdersMeta(nextMeta);
          if (!pending) markOrdersInitialLoadDone();
        } else if (sortBy) {
          setOrdersAppendError('Не удалось подтвердить старые заказы в 1С.');
        }
        return;
      }
      const activeRows = apiOrdersRef.current;
      const retainedIndex = orderPageIndexRef.current;
      const pageIndex = retainedIndex?.rows === activeRows
        ? retainedIndex
        : new OrderPageIndex(activeRows.filter(order => !isDeviceOnlyOrder(order)));
      const currentOrders = pageIndex.rows;
      const list = rawList.map((summary) => {
        const current = pageIndex.findLast(summary);
        return current ? reconcileOrderListSummary(current, summary) : summary;
      });
      const nextShipmentCursor = sortBy ? shipmentCursor(result, previousPage) : undefined;
      const fetchedNextOffset = nextShipmentCursor?.offset ?? (Number.isFinite(result.meta.nextOffset) && Number(result.meta.nextOffset) >= offset
        ? Number(result.meta.nextOffset) : offset + list.length);
      const sameSortedPrefix = silent && mode === 'reset' && sortBy && list.length > 0
        && currentOrders.length > list.length && fetchedNextOffset === list.length
        && list.every((order, index) => isSameListOrder(currentOrders[index], order));
      const preserveLoadedWindow = mode === 'reset' && silent && (!replaceHead || sameSortedPrefix) && currentOrders.length > list.length
        && (!result.meta.readState || sameSortedPrefix);
      let resolvedNextOrders: ClientOrder[];
      if (mode === 'append') {
        resolvedNextOrders = pageIndex.appendHeadPage(list);
        orderPageIndexRef.current = list.some(isDeviceOnlyOrder) ? null : pageIndex;
      } else {
        const refreshedKeys = new Set(list.flatMap(orderIdentityKeys));
        const nextOrders = [
          ...list,
          // Once 1C assigns a number, an order can leave the first page.
          // Retain unresolved submissions until their direct status read succeeds.
          ...currentOrders.filter(item => (preserveLoadedWindow || isQueuedClientOrder(item))
            && orderMatchesFilters(item, filters)
            && !orderIdentityKeys(item).some(key => refreshedKeys.has(key))),
        ];
        resolvedNextOrders = nextOrders.length === currentOrders.length
          && nextOrders.every((order, index) => order === currentOrders[index])
          ? currentOrders
          : nextOrders;
        orderPageIndexRef.current = resolvedNextOrders === currentOrders ? pageIndex : null;
      }
      if (sortBy && !preserveLoadedWindow && nextShipmentCursor) {
        const seed: ShipmentLane = { offset: 0, hasMore: true, frontier: '', buffered: [] };
        const request: ShipmentPageRequest = { side: 'older', start: { ...seed, ...previousPage }, limit: pageSize };
        if (mode === 'reset') {
          headPagesRef.current = [shipmentPage(request, list)];
          if (replaceHead) {
            shipmentWindowRef.current = null;
            setShipmentWindowState(null);
            delete restartShipmentReads.current.older;
            delete restartShipmentReads.current.newer;
            setOrdersPrependError(null);
          }
        } else {
          const rolled = rollShipmentWindow({
            scope: ordersReadScope, day: '', pages: headPagesRef.current,
            older: { ...seed, ...nextShipmentCursor }, newer: { ...seed, hasMore: false },
          }, resolvedNextOrders, 'older', request, resolvedNextOrders.length - currentOrders.length);
          if (rolled.window.newer.hasMore) {
            headPagesRef.current = [];
            shipmentWindowRef.current = rolled.window;
            setShipmentWindowState(rolled.window);
            if (!pageIndex.retainRange(rolled.rows, true)) orderPageIndexRef.current = null;
            resolvedNextOrders = rolled.rows;
          } else headPagesRef.current = rolled.window.pages;
        }
      }
      const nextOffset = preserveLoadedWindow
        ? Math.max(ordersNextOffsetRef.current, fetchedNextOffset)
        : fetchedNextOffset;
      ordersNextOffsetRef.current = nextOffset;
      if (!preserveLoadedWindow) ordersNextCursorRef.current = nextShipmentCursor?.token;
      if (mode === 'reset') delete restartShipmentReads.current.head;
      apiOrdersRef.current = resolvedNextOrders;
      setOrders(resolvedNextOrders);
      const currentSelectedGuid = selectedGuidRef.current;
      const selectedSummary = currentSelectedGuid
        ? resolvedNextOrders.find((item) => item.guid === currentSelectedGuid)
        : null;
      if (selectedSummary) {
        mergeServerRevisionIntoOpenDraft(selectedSummary);
      }
      const nextTotal = mode === 'append' && list.length === 0
        ? ordersNextOffsetRef.current
        : result.meta.total || 0;
      const nextMeta = {
        readState: result.meta.readState, pending: result.meta.pending, totalIsEstimate: result.meta.totalIsEstimate, incomplete: result.meta.incomplete || result.meta.verificationIncomplete,
        total: nextTotal,
        limit: result.meta.limit || pageSize,
        offset: result.meta.offset || offset,
        hasMore: preserveLoadedWindow ? ordersMetaRef.current.hasMore
          : typeof result.meta.hasMore === 'boolean' ? result.meta.hasMore : undefined,
        statusCounts: result.meta.statusCounts || {},
      };
      ordersMetaRef.current = nextMeta;
      setOrdersMeta((previous) => {
        const sameCounts = JSON.stringify(previous.statusCounts) === JSON.stringify(nextMeta.statusCounts);
        return previous.total === nextMeta.total
          && previous.limit === nextMeta.limit
          && previous.offset === nextMeta.offset
          && previous.hasMore === nextMeta.hasMore
          && JSON.stringify(previous.readState) === JSON.stringify(nextMeta.readState)
          && previous.pending === nextMeta.pending && previous.totalIsEstimate === nextMeta.totalIsEstimate && previous.incomplete === nextMeta.incomplete
          && sameCounts
          ? previous
          : nextMeta;
      });
      const cachedOrders = resolvedNextOrders.slice(0, ORDERS_CACHE_LIMIT);
      const previousCachedOrders = currentOrders.slice(0, ORDERS_CACHE_LIMIT);
      const cacheable = !shipmentWindowRef.current && (!verifyOrdersOnEntry || (!nextMeta.incomplete && !nextMeta.readState?.stale));
      const pastCacheLimit = sortBy && mode === 'append' && nextMeta.hasMore === true
        && previousCachedOrders.length === ORDERS_CACHE_LIMIT
        && cachedOrders.every((order, index) => order === previousCachedOrders[index]);
      if (cacheable && !pastCacheLimit
        && (!silent || !sameCachedOrders(cachedOrders, previousCachedOrders))) {
        const cacheEntry = {
          signature: filtersSignature,
          orders: cachedOrders,
          meta: nextMeta,
          nextOffset: Math.min(nextOffset, cachedOrders.length),
          storedAt: new Date().toISOString(),
        };
        void writeStoredOrdersCache(ordersCacheStorageKey, cacheEntry);
        if (verifyOrdersOnEntry && filtersSignature === UNFILTERED_ORDERS_SIGNATURE) {
          void writeStoredOrdersCache(ordersCalendarCacheKey, cacheEntry);
        }
      }
      if (mode === 'reset') {
        if (verifyOrdersOnEntry) {
          setVerifiedOrdersScope(ordersReadScope);
          setSavedOrdersPage(null);
        }
        markOrdersInitialLoadDone();
        if (cacheable && !nextMeta.readState?.refreshPending) {
          lastHeadRead.current = {scope: ordersReadScope, at: Date.now(), version: mutationVersion};
        }
        const latestDraft = mobileWorkspace || options.autoSelectLatestDraft === false
          ? list.find(item => item.status === 'DRAFT')
          : sortClientOrdersForWorkspace(list).find(item => item.status === 'DRAFT');
        setSelectedGuid((prev) => {
          if (prev && list.some((item) => item.guid === prev)) return prev;
          if (documentStartedRef.current) return prev;
          // The mobile list must not open/load an arbitrary draft in the background.
          // Customer-first desktop navigation also requires an explicit document selection.
          return mobileWorkspace || options.autoSelectLatestDraft === false ? null : latestDraft?.guid ?? null;
        });
        if (!latestDraft && !documentStartedRef.current && !selectedGuidRef.current) {
          setDocumentStarted(false);
          setSelectedOrder(null);
          setDraft((prev) => (prev.guid ? normalizeDraftOrder({ ...emptyDraft(), ...buildDraftBase(settingsRef.current) }) : prev));
        }
      }
      return list;
    } catch (e: any) {
      const requestIsStale = silent
        ? silentOrdersRequestIdRef.current !== requestId
        : ordersRequestIdRef.current !== requestId;
      if (requestIsStale || ordersConnectionRequestIdRef.current !== connectionRequestId || isContextStale()) return;
      const message = userErrorMessage(e, mode === 'append' ? 'Не удалось загрузить ещё документы.' : 'Не удалось загрузить список заказов.');
      if (mode === 'append') {
        if (previousPage.token && e?.status === 400 && e?.code === 'VALIDATION_ERROR') {
          restartShipmentReads.current.head = previousPage.token;
          setOrdersAppendError('Не удалось продолжить список. Обновите заказы.');
        } else setOrdersAppendError(message);
      } else {
        if (ordersConnectionRequestIdRef.current === connectionRequestId) setOrdersReadError(message, describeOrderListFailure(e, 'list'));
        if (verifyOrdersOnEntry && (e?.status === 401 || e?.status === 403)) {
          setSavedOrdersPage(null);
        }
        if (!silent) markOrdersInitialLoadDone();
      }
    } finally {
      if (mode === 'append' && readControllers.current[readLane] === controller) {
        ordersAppendLoadingRef.current = false;
        if (!shipmentReadsRef.current.older) setLoadingMoreOrders(false);
      }
      if (mode !== 'append' && ordersRequestIdRef.current === requestId && !silent) {
        setLoadingOrders(false);
      }
      if (readControllers.current[readLane] === controller) readControllers.current[readLane] = null;
    }
  }, [readControllers, beginRead, filters, filtersSignature, markOrdersInitialLoadDone, mergeServerRevisionIntoOpenDraft, mobileWorkspace, offlineUserId, options.autoSelectLatestDraft, ordersCacheStorageKey, ordersCalendarCacheKey, ordersReadScope, sortBy, verifyOrdersOnEntry]);

  const refreshStaleOrders = React.useCallback(async () => {
    const window = shipmentWindowRef.current;
    if (!ordersPollingEnabledRef.current || !ordersInitialLoadDoneRef.current || ordersResetPendingRef.current
      || currentOrdersScope.current !== ordersReadScope || window?.day || window?.newer.hasMore
      || shipmentReadsRef.current.jump || shipmentReadsRef.current.older || shipmentReadsRef.current.newer
      || readControllers.current.orders || readControllers.current.silentOrders || !getServerStatus().isReachable
      || (AppState.currentState && AppState.currentState !== 'active')) return;
    const last = lastHeadRead.current;
    if (last?.scope === ordersReadScope && last.version === ordersMutationVersionRef.current
      && Date.now() - last.at < RETURN_REVALIDATION_MS) return;
    await loadOrders('reset', { silent: true, replaceHead: !!window });
  }, [readControllers, loadOrders, ordersReadScope]);

  const initialOrdersCanFallBack = waitingForInitialOrders
    && (savedOrdersPage?.scope === ordersReadScope || ordersMeta.readState?.refreshPending);
  React.useEffect(() => {
    if (!initialOrdersCanFallBack) return;
    // Keep checking in the background if 1C needs longer than the opening budget.
    const timeout = setTimeout(markOrdersInitialLoadDone, ORDERS_ENTRY_VERIFICATION_WAIT_MS);
    return () => clearTimeout(timeout);
  }, [initialOrdersCanFallBack, markOrdersInitialLoadDone, ordersReadScope]);

  React.useEffect(() => {
    if (!canVerifySnapshots || !ordersMeta.readState?.refreshPending || !ordersPollingEnabled) return;
    const controller = beginRead('listRefresh');
    const requestUser = offlineUserId;
    void refreshPendingSnapshot(ordersMeta, value => !!value.readState?.refreshPending,
      value => ({...value, readState: value.readState ? {...value.readState, refreshPending: false} : undefined}),
      async () => {
        if (controller.signal.aborted || activeOfflineUserRef.current !== requestUser
          || (AppState.currentState && AppState.currentState !== 'active')) throw new Error('Inactive list');
        await loadOrders('reset', {silent: true});
        return ordersMetaRef.current;
      }, value => {if (!controller.signal.aborted) setOrdersMeta(value);}, controller.signal);
    return () => controller.abort();
  }, [beginRead, canVerifySnapshots, filtersSignature, loadOrders, offlineUserId, ordersMeta.readState?.refreshPending, ordersPollingEnabled]);

  const refreshQueueState = React.useCallback(async (signal: AbortSignal) => {
    if (signal.aborted || !getServerStatus().isReachable) return;
    const pending = apiOrdersRef.current.filter(order => !isDeviceOnlyOrder(order) && isQueuedClientOrder(order));
    const pollIsActive = () => !signal.aborted && activeOfflineUserRef.current === offlineUserId
      && ordersPollingEnabledRef.current && (!AppState.currentState || AppState.currentState === 'active')
      && getServerStatus().isReachable;
    // The shipment list may be paginating or waiting for 1C. Its head
    // is neither required nor authoritative for a submitted document.
    const batchAvailable = await reconcileCanonicalStates();
    const summaries = sortBy ? undefined : await loadOrders('reset', { silent: true });
    if (batchAvailable || !pollIsActive()) return;
    const unresolved = pending.filter(order => {
      const summary = summaries?.find(item => isSameListOrder(item, order));
      return !summary || (isQueuedClientOrder(summary)
        && orderListContentSignature(summary) === orderListContentSignature(order));
    }).sort((left, right) => (left.appGuid || left.guid).localeCompare(right.appGuid || right.guid));
    if (!unresolved.length) return;
    // Bounded sequential reads, rotating through larger queues. Never submit
    // again just to refresh the UI; list pages may be cached or omit this order.
    const start = queueProbeOffsetRef.current % unresolved.length;
    const count = Math.min(3, unresolved.length);
    queueProbeOffsetRef.current = (start + count) % unresolved.length;
    for (let index = 0; index < count; index += 1) {
      if (!pollIsActive()) break;
      const target = unresolved[(start + index) % unresolved.length];
      const before = apiOrdersRef.current.find(item => isSameListOrder(item, target));
      if (before && !isQueuedClientOrder(before)) continue;
      try {
        const order = await getClientOrder(target.appGuid || target.guid, {
          signal, expectedUserId: Number(offlineUserId) > 0 ? Number(offlineUserId) : undefined,
        });
        if (!order?.guid || !pollIsActive() || !isSameListOrder(target, order)) continue;
        const current = apiOrdersRef.current.find(item => isSameListOrder(item, target));
        if (current && (!before || orderListContentSignature(current) !== orderListContentSignature(before))) continue;
        if ((order.revision || 0) < (target.revision || 0) || isOlderSubmissionSummary(target, order)
          || order.readState?.stale || order.readState?.verificationRequired) continue;
        if (current && orderListContentSignature(current) === orderListContentSignature(order)) continue;
        applySavedOrderToList(order);
        mergeServerRevisionIntoOpenDraft(order);
      } catch {
        // Keep the pending row on transient failures; the next active poll retries.
      }
    }
  }, [applySavedOrderToList, loadOrders, mergeServerRevisionIntoOpenDraft, offlineUserId, reconcileCanonicalStates, sortBy]);

  const refreshInvoiceStates = React.useCallback(async () => {
    if (invoiceStatusesInFlightRef.current || !pendingInvoiceIdentifiers.length) return;
    const controller = beginRead('invoiceStatuses');
    const requestUser = activeOfflineUserRef.current;
    invoiceStatusesInFlightRef.current = true;
    try {
      const statuses = await getClientOrderInvoiceStatuses(pendingInvoiceIdentifiers, {signal: controller.signal, expectedUserId: Number(requestUser) > 0 ? Number(requestUser) : undefined});
      if (controller.signal.aborted || activeOfflineUserRef.current !== requestUser || !ordersPollingEnabledRef.current
        || (AppState.currentState && AppState.currentState !== 'active')) return;
      const byIdentifier = new Map(statuses.map((item) => [item.identifier.trim().toLowerCase(), item.invoices]));
      setOrders((current) => {
        let changed = false;
        const next = current.map((order) => {
          const identifier = getClientOrderInvoiceIdentifier(order)?.trim().toLowerCase();
          if (!identifier || !byIdentifier.has(identifier)) return order;
          const invoices = byIdentifier.get(identifier) ?? [];
          // An empty response can occur in the short interval before the 1C queue
          // is mirrored locally. Keep the optimistic clock instead of flickering.
          if (!invoices.length && order.invoiceRequestPending) return order;
          const merged = mergeOrderInvoices(order, invoices);
          if (clientOrderInvoiceSignature(merged) === clientOrderInvoiceSignature(order)) return order;
          changed = true;
          return merged;
        });
        if (!changed) return current;
        apiOrdersRef.current = next;
        return next;
      });
    } catch (error) {
      if (!controller.signal.aborted && !isNetworkUnavailableError(error)) {
        console.warn('[client-orders] invoice status refresh failed', error);
      }
    } finally {
      if (readControllers.current.invoiceStatuses === controller) invoiceStatusesInFlightRef.current = false;
    }
  }, [readControllers, beginRead, pendingInvoiceIdentifiers]);

  // Only the already mounted read-only body can be reused. The row identity
  // also invalidates it when a refreshed page changes the document metadata.
  const verifiedBody = React.useRef<{profile: NonNullable<typeof auth>['profile'] | undefined; row: ClientOrder; checkedAt: number} | null>(null);
  const syncDetailStatusToList = React.useCallback((order: ClientOrder) => {
    if (isDeviceOnlyOrder(order) || order.readState?.stale || order.readState?.verificationRequired) return;
    const row = apiOrdersRef.current.find(item => isSameListOrder(item, order));
    if (!row || (order.revision || 0) < (row.revision || 0) || isOlderSubmissionSummary(row, order)) return;
    if (row.syncState !== order.syncState || row.status !== order.status || row.number1c !== order.number1c
      || row.isPostedIn1c !== order.isPostedIn1c || row.queuePosition !== order.queuePosition
      || row.currentState1c !== order.currentState1c || row.documentStatus1c !== order.documentStatus1c) {
      applySavedOrderToList(order);
    }
  }, [applySavedOrderToList]);

  const loadDetail = React.useCallback(async (guid: string) => {
    verifiedBody.current = null;
    const controller = beginRead('detail');
    readControllers.current.detailRefresh?.abort();
    setPendingDetail(null);
    setDetailRefreshEpoch(0);
    const requestUser = activeOfflineUserRef.current;
    const requestId = ++detailRequestIdRef.current;
    const editVersion = draftEditVersionRef.current;
    const isCurrent = () => !controller.signal.aborted && activeOfflineUserRef.current === requestUser
      && detailRequestIdRef.current === requestId && selectedGuidRef.current === guid
      && draftEditVersionRef.current === editVersion;
    setLoadingDetail(true);
    setError(null);
    try {
      const deviceEntry = findDeviceDraftEntry(guid);
      const matches = (order: ClientOrder) => isRealizedCanonicalOrder(order)
        && (orderMatchesInvoiceIdentifier(order, guid) || !!deviceEntry && isSameListOrder(order, deviceEntry.order));
      let canonical = apiOrdersRef.current.find(matches)
        ?? (deviceEntry ? realizedDraftOrders.get(deviceEntry.clientOrderId) : undefined);
      if (Platform.OS !== 'web' && (deviceEntry || !getServerStatus().isReachable)) {
        const mirror = await readOrderMirror(offlineUserId, {guid, clientOrderId: deviceEntry?.clientOrderId}).catch(() => null);
        if (mirror && matches(mirror) && (!canonical || (mirror.revision >= canonical.revision
          && Date.parse(mirror.updatedAt || '') >= Date.parse(canonical.updatedAt || '')))) canonical = mirror;
      }
      if (!isCurrent()) return null;
      if (deviceEntry && !canonical) {
        const order = preserveSubmittedVersion(deviceEntry.order, apiOrdersRef.current.find(item => isSameListOrder(item, deviceEntry.order)), deviceEntry.payload);
        applyOrderDetail(order);
        return order;
      }
      if (canonical && !getServerStatus().isReachable) {
        applyOrderDetail({...canonical, readOnly: true}, {refreshCommercialData: false});
        if (!canonical.items?.length && (canonical.itemsCount ?? 0) > 0) {
          setPendingDetail({guid: canonical.guid, offlineSummary: true,
            readState: {source: 'local', checkedAt: null, stale: true, refreshPending: false, verificationRequired: true}});
        }
        return canonical;
      }
      const fetched = await getClientOrder(canonical?.guid ?? guid, {signal: controller.signal, expectedUserId: Number(requestUser) > 0 ? Number(requestUser) : undefined});
      if (!isCurrent()) return null;
      const order = canonical && isOlderSubmissionSummary(canonical, fetched) ? canonical : fetched;
      if (Platform.OS !== 'web' && isRealizedCanonicalOrder(order)) {
        void cacheRealizedOrderDetail(offlineUserId, order).catch(() => {});
      }
      const detail = isRealizedCanonicalOrder(order) ? {...order, readOnly: true} : order;
      if (detail.readOnly && detail.readState?.source === 'verified-snapshot'
        && !detail.readState.stale && !detail.readState.refreshPending && !detail.readState.verificationRequired
        && detail.readState.checkedAt && detail.revision > 0 && !detail.readConflict && !isQueuedClientOrder(detail)) {
        const row = apiOrdersRef.current.find(item => item.guid === detail.guid);
        const checkedAt = Date.parse(detail.readState.checkedAt);
        if (row?.readOnly && row.revision === detail.revision && auth?.profile && Number.isFinite(checkedAt)) {
          verifiedBody.current = {profile: auth.profile, row, checkedAt};
        }
      }
      syncDetailStatusToList(detail);
      applyOrderDetail(detail);
      return order;
    } catch (e: any) {
      if (controller.signal.aborted || activeOfflineUserRef.current !== requestUser || detailRequestIdRef.current !== requestId) return null;
      if (e?.code === 'CLIENT_ORDER_READ_PENDING') {
        documentStartedRef.current = true; setDocumentStarted(true);
        setSelectedGuid(guid); setSelectedOrder(null);
        setPendingDetail({guid, readState: e.readState});
        return true;
      }
      setError(userErrorMessage(e, 'Не удалось загрузить карточку заказа.'));
      return null;
    } finally {
      if (detailRequestIdRef.current === requestId) setLoadingDetail(false);
    }
  }, [readControllers, applyOrderDetail, auth?.profile, beginRead, findDeviceDraftEntry, offlineUserId, realizedDraftOrders, syncDetailStatusToList]);

  React.useEffect(() => {
    if (serverStatus.isReachable && pendingDetail?.offlineSummary && selectedGuidRef.current === pendingDetail.guid) {
      void loadDetail(pendingDetail.guid);
    }
  }, [loadDetail, pendingDetail, serverStatus.isReachable]);

  const historyGuid = isRealizedCanonicalOrder(selectedOrder) ? selectedOrder?.guid : undefined;
  React.useEffect(() => {
    if (Platform.OS === 'web' || !historyGuid) return;
    let active = true;
    const refresh = () => {
      void readReconciledOrderDrafts(offlineUserId, historyGuid).then(drafts => {
        if (active && activeOfflineUserRef.current === offlineUserId) setReconciledDrafts({userId: offlineUserId, guid: historyGuid, drafts});
      }).catch(() => {});
    };
    refresh();
    const unsubscribe = subscribeOrderOutboxChange(event => { if (event.userId === offlineUserId && event.draftIds?.length) refresh(); });
    return () => { active = false; unsubscribe(); };
  }, [historyGuid, offlineUserId]);
  const archivedDrafts = reconciledDrafts && reconciledDrafts.guid === historyGuid && reconciledDrafts.userId === offlineUserId
    ? reconciledDrafts.drafts : undefined;

  const detailNeedsRefresh = !!(pendingDetail?.readState.refreshPending || selectedOrder?.readState?.refreshPending);
  React.useEffect(() => {
    if (!canVerifySnapshots || !editorActive || !selectedGuid || (!detailNeedsRefresh && detailRefreshEpoch === 0)) return;
    const guid = selectedGuid;
    const requestUser = activeOfflineUserRef.current;
    const controller = beginRead('detailRefresh');
    const initialEditVersion = draftEditVersionRef.current;
    const isCurrent = () => !controller.signal.aborted && activeOfflineUserRef.current === requestUser
      && getServerStatus().isReachable && selectedGuidRef.current === guid && (!AppState.currentState || AppState.currentState === 'active');
    type Snapshot = {order: ClientOrder | null; readState: ClientOrderReadState};
    const initial: Snapshot = {order: selectedOrder, readState: pendingDetail?.readState ?? selectedOrder?.readState
      ?? {source: 'none', checkedAt: null, stale: true, refreshPending: true, verificationRequired: true}};
    if (detailRefreshEpoch > 0) initial.readState = {...initial.readState, refreshPending: true};
    void refreshPendingSnapshot(initial, value => value.readState.refreshPending,
      value => ({...value, readState: {...value.readState, refreshPending: false}}), async () => {
        if (!isCurrent()) throw new Error('Inactive document');
        try {
          const order = await getClientOrder(guid, {signal: controller.signal, expectedUserId: Number(requestUser) > 0 ? Number(requestUser) : undefined});
          return {order, readState: order.readState ?? {source: 'verified-snapshot' as const, checkedAt: null, stale: false, refreshPending: false, verificationRequired: false}};
        } catch (error: any) {
          if (error?.code === 'CLIENT_ORDER_READ_PENDING') return {order: null, readState: error.readState};
          if (isCurrent() && [401, 403].includes(Number(error?.status))) {
            controller.abort(); setSelectedOrder(null);
            setPendingDetail({guid, readState: {...initial.readState, source: 'none', refreshPending: false}});
            setError('Нет доступа к заказу.');
          }
          throw error;
        }
      }, value => {
        if (!isCurrent()) return;
        if (!value.readState.refreshPending && detailRefreshEpoch > 0) setDetailRefreshEpoch(0);
        if (!value.order) {setPendingDetail({guid, readState: value.readState}); return;}
        const detail = { ...value.order, readState: value.readState };
        syncDetailStatusToList(detail);
        reconcileOpenOrder(detail, initialEditVersion);
      }, controller.signal);
    return () => controller.abort();
  // Changes to the body/dirty flag must not restart the bounded timer sequence.
  }, [beginRead, canVerifySnapshots, editorActive, detailNeedsRefresh, detailRefreshEpoch, offlineUserId, reconcileOpenOrder, selectedGuid, syncDetailStatusToList]);

  const openQueueGuid = options.screenMode === 'editor' && editorActive && serverStatus.isReachable && !loadingDetail && !detailNeedsRefresh
    && selectedOrder && selectedOrder.guid === selectedGuid && !isDeviceOnlyOrder(selectedOrder) && selectedOrderQueued
    ? selectedGuid : null;
  React.useEffect(() => {
    if (!openQueueGuid) return;
    const controller = beginRead('openQueue');
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempt = 0;
    let inFlight = false;
    const isActive = () => !controller.signal.aborted && activeOfflineUserRef.current === offlineUserId
      && orderEditorOpenRef.current && selectedGuidRef.current === openQueueGuid && getServerStatus().isReachable
      && (!AppState.currentState || AppState.currentState === 'active');
    const schedule = (delay: number) => {
      clearTimeout(timer);
      if (isActive()) timer = setTimeout(() => void poll(), delay);
    };
    async function poll() {
      if (inFlight || !isActive()) return;
      const before = selectedOrderRef.current;
      if (before?.guid !== openQueueGuid || !isQueuedClientOrder(before)) return;
      const delay = OPEN_ORDER_QUEUE_DELAYS_MS[Math.min(attempt, OPEN_ORDER_QUEUE_DELAYS_MS.length - 1)];
      if (foregroundSaveRef.current || submitActionInFlightRef.current || deviceDraftSyncingRef.current) {
        schedule(delay);
        return;
      }
      const editVersion = draftEditVersionRef.current;
      inFlight = true;
      attempt += 1;
      try {
        const order = await getClientOrder(openQueueGuid, { signal: controller.signal,
          expectedUserId: Number(offlineUserId) > 0 ? Number(offlineUserId) : undefined });
        const current = selectedOrderRef.current;
        if (!isActive() || foregroundSaveRef.current || submitActionInFlightRef.current || deviceDraftSyncingRef.current
          || current?.guid !== before.guid || current.revision !== before.revision || current.contentToken !== before.contentToken
          || !isQueuedClientOrder(current) || order.guid !== before.guid || order.revision < current.revision
          || isOlderSubmissionSummary(current, order)) return;
        reconcileOpenOrder(order, editVersion, true);
        if (!isQueuedClientOrder(order)) {
          applySavedOrderToList(order);
          controller.abort();
        }
      } catch (error) {
        if ([401, 403, 404].includes(Number((error as { status?: number })?.status))) controller.abort();
      } finally {
        inFlight = false;
        schedule(OPEN_ORDER_QUEUE_DELAYS_MS[Math.min(attempt, OPEN_ORDER_QUEUE_DELAYS_MS.length - 1)]);
      }
    }
    schedule(OPEN_ORDER_QUEUE_DELAYS_MS[0]);
    const subscription = AppState.addEventListener?.('change', state => {
      if (state === 'active' && !inFlight) schedule(0);
      else clearTimeout(timer);
    });
    return () => { controller.abort(); clearTimeout(timer); subscription?.remove(); };
  }, [applySavedOrderToList, beginRead, offlineUserId, openQueueGuid, reconcileOpenOrder]);

  const cancelDetailLoading = React.useCallback(() => {
    detailRequestIdRef.current += 1;
    stopProductReads();
    setLoadingReceiptPrices(false);
    readControllers.current.detail?.abort();
    readControllers.current.detailRefresh?.abort();
    setPendingDetail(null);
    selectedGuidRef.current = selectedGuid;
    setLoadingDetail(false);
  }, [readControllers, selectedGuid, stopProductReads]);

  const retryDetailVerification = React.useCallback(() => {
    setPendingDetail(current => current && !current.readState.refreshPending
      ? { ...current, readState: { ...current.readState, refreshPending: true } }
      : current);
    setDetailRefreshEpoch(value => value + 1);
  }, []);

  const applyResolvedDefaults = React.useCallback(async (
    organizationGuid: string,
    counterpartyGuid: string,
    overrides: {
      organization?: ClientOrderOrganization | null;
      agreement?: ClientOrderAgreementOption | null;
      contract?: ClientOrderContractOption | null;
    } = {}
  ) => {
    const controller = beginRead('defaults');
    readControllers.current.enums?.abort();
    const requestUser = activeOfflineUserRef.current;
    if (!organizationGuid || !counterpartyGuid) return;
    const requestId = ++defaultsRequestIdRef.current;
    setLoadingDefaults(true);
    setDefaultsRefreshStatus('waiting');
    const isCurrent = () => !controller.signal.aborted && activeOfflineUserRef.current === requestUser
      && defaultsRequestIdRef.current === requestId;
    const load = () => getClientOrderDefaults({organizationGuid, counterpartyGuid},
      {signal: controller.signal, expectedUserId: Number(requestUser) > 0 ? Number(requestUser) : undefined});
    const applyDefaults = (defaults: ClientOrderDefaults) => {
      if (!isCurrent()) return;
      setDefaultsReadState(defaults.readState ?? null);
      setDefaultsRefreshStatus(defaultsNeedRefresh(defaults) ? 'waiting' : 'idle');
      setPaymentFormOptions(current => defaults.paymentForms?.length ? defaults.paymentForms : current);
      setDeliveryMethodOptions(current => defaults.deliveryMethods?.length ? defaults.deliveryMethods : current);
      const suggestions = {...defaults, agreement: overrides.agreement ?? defaults.agreement,
        contract: overrides.contract ?? defaults.contract};
      const context = {organizationGuid, counterpartyGuid};
      const currentDraft = defaultsViewRef.current.draft;
      const merged = mergeDefaultSuggestions(currentDraft, defaultsViewRef.current.selections,
        suggestions, defaultsTouchedRef.current, context);
      if (merged.draft !== currentDraft) {
        // Autofill is a real draft edit: advance the existing autosave revision,
        // but do not mark the suggested fields as manual choices.
        patchDraft(prev => !isCurrent() ? prev : mergeDefaultSuggestions(prev, defaultsViewRef.current.selections,
          suggestions, defaultsTouchedRef.current, context).draft);
      }
      setSelections(prev => {
        if (!isCurrent() || prev.counterparty?.guid !== counterpartyGuid || prev.organization?.guid !== organizationGuid) return prev;
        const selectionDraft = {...defaultsViewRef.current.draft, organizationGuid, counterpartyGuid,
          agreementGuid: prev.agreement?.guid || '', contractGuid: prev.contract?.guid || '',
          warehouseGuid: prev.warehouse?.guid || '', deliveryAddressGuid: prev.deliveryAddress?.guid || ''};
        return mergeDefaultSuggestions(selectionDraft, prev, suggestions, defaultsTouchedRef.current, context).selections;
      });
    };
    const exhaust = () => {if (isCurrent()) setDefaultsRefreshStatus('retry');};
    const refreshLoad = async () => {
      if (!isCurrent() || !defaultsCanRefreshRef.current || (AppState.currentState && AppState.currentState !== 'active')) {
        exhaust(); controller.abort(); throw new Error('Inactive defaults');
      }
      return load();
    };
    try {
      const defaults = await load();
      if (!isCurrent()) return;
      applyDefaults(defaults);
      if (defaultsNeedRefresh(defaults)) void refreshUnresolvedSnapshot(defaults, defaultsNeedRefresh,
        refreshLoad, applyDefaults, controller.signal, {onExhausted: exhaust});
    } catch (e: any) {
      if (!isCurrent()) return;
      if ([401, 403].includes(Number(e?.status))) {
        exhaust();
      } else {
        void refreshUnresolvedSnapshot({pending: true} as ClientOrderDefaults, defaultsNeedRefresh,
          refreshLoad, applyDefaults, controller.signal, {onExhausted: exhaust});
      }
    } finally {
      if (isCurrent()) setLoadingDefaults(false);
    }
  }, [readControllers, beginRead, patchDraft]);

  const retryDefaults = React.useCallback(() => {
    const current = defaultsViewRef.current.draft;
    if (current.organizationGuid && current.counterpartyGuid && !readOnly) {
      void applyResolvedDefaults(current.organizationGuid, current.counterpartyGuid);
    }
  }, [applyResolvedDefaults, readOnly]);
  defaultsResumeRef.current = () => {
    if (defaultsRefreshStatus !== 'idle' && serverStatus.isReachable && editorActive) retryDefaults();
  };
  React.useEffect(() => {
    if (serverStatus.isReachable && options.isScreenActive !== false) defaultsResumeRef.current();
    else if (readControllers.current.defaults && !readControllers.current.defaults.signal.aborted) {
      readControllers.current.defaults.abort();
      setLoadingDefaults(false);
      setDefaultsRefreshStatus(current => current === 'idle' ? current : 'retry');
    }
  }, [readControllers, serverStatus.isReachable, options.isScreenActive]);
  React.useEffect(() => {
    const subscription = AppState.addEventListener?.('change', state => {
      setAppForeground(state === 'active');
      if (state === 'active') defaultsResumeRef.current();
    });
    return () => subscription?.remove();
  }, []);

  React.useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  React.useEffect(() => {
    if (!filtersHydrated || !ordersCacheHydrated) return;
    ordersRequestIdRef.current += 1;
    readControllers.current.orders?.abort(); readControllers.current.silentOrders?.abort();
    ordersResetPendingRef.current = 'reset';
    setOrdersAppendError(null);
    if (ordersPollingEnabledRef.current) setLoadingOrders(true);
  }, [readControllers, filtersSignature, filtersHydrated, ordersCacheHydrated]);

  React.useLayoutEffect(() => {
    if (ordersPollingEnabled) return;
    const reads = readControllers.current;
    reads.invoiceStatuses?.abort();
    if (reads.orders && !reads.orders.signal.aborted && !ordersAppendLoadingRef.current) {
      ordersResetPendingRef.current = 'reset';
    }
    for (const lane of ['orders', 'silentOrders', 'shipmentJump', 'shipmentOlder', 'shipmentNewer'] as const) {
      reads[lane]?.abort();
      reads[lane] = null;
    }
    // Retain verified rows and both cursors. Returning to the list can resume
    // from its previous scroll position without replaying completed pages.
    ordersRequestIdRef.current += 1;
    ordersAppendLoadingRef.current = false;
    shipmentReadsRef.current = {};
    setLoadingOrders(false);
    setLoadingMoreOrders(false);
    setLoadingNewerOrders(false);
    setJumpingToShipmentDay(null);
  }, [ordersPollingEnabled, readControllers]);

  React.useEffect(() => {
    if (!filtersHydrated || !ordersCacheHydrated || !ordersPollingEnabled || !ordersResetPendingRef.current) return;
    const debounceMs = verifyOrdersOnEntry && (!ordersInitialLoadDoneRef.current || sortBy) ? 0 : filters.search.trim() ? 650 : 120;
    const timer = setTimeout(() => {
      const pending = ordersResetPendingRef.current;
      ordersResetPendingRef.current = null;
      void loadOrders('reset', { silent: pending === 'refresh' });
    }, debounceMs);
    return () => clearTimeout(timer);
  }, [filters, filtersHydrated, loadOrders, ordersPollingEnabled, ordersCacheHydrated, sortBy, verifyOrdersOnEntry]);

  React.useEffect(() => {
    if (!filtersHydrated || !hasQueuedOrders || !ordersPollingEnabled || !serverStatus.isReachable) return;
    return startForegroundPoll({
      interval: QUEUED_ORDERS_REFRESH_INTERVAL_MS,
      initialDelay: sortBy ? 1500 : QUEUED_ORDERS_REFRESH_INTERVAL_MS,
      poll: refreshQueueState,
    });
  }, [filtersHydrated, hasQueuedOrders, ordersPollingEnabled, refreshQueueState, serverStatus.isReachable, sortBy]);

  React.useEffect(() => {
    if (!filtersHydrated || !pendingInvoiceIdentifiers.length || !ordersPollingEnabled || !serverStatus.isReachable) return;
    const stop = startForegroundPoll({interval: PENDING_INVOICES_REFRESH_INTERVAL_MS, poll: refreshInvoiceStates});
    return () => {
      stop();
      readControllers.current.invoiceStatuses?.abort();
      invoiceStatusesInFlightRef.current = false;
    };
  }, [readControllers, filtersHydrated, ordersPollingEnabled, pendingInvoiceIdentifiers, refreshInvoiceStates, serverStatus.isReachable]);

  React.useEffect(() => {
    if (!todaySummaryHydrated || !ordersPollingEnabled || !serverStatus.isReachable) return;
    const hasNewOrders = () => lastSummaryRead.current?.version !== ordersMutationVersionRef.current;
    return startOrderSummaryPolling({
      currentDate: todayDateKey, readDate: getOmskDateKey, onDayChange: setTodayDateKey,
      hasNewOrders, refresh: refreshTodaySummary,
      canReuse: () => {
        const last = lastSummaryRead.current;
        return !!last && last.key === todaySummaryStorageKey && !hasNewOrders()
          && Date.now() >= last.at && Date.now() - last.at < RETURN_REVALIDATION_MS && getOmskDateKey() === todayDateKey;
      },
    });
  }, [ordersPollingEnabled, refreshTodaySummary, serverStatus.isReachable, todayDateKey, todaySummaryHydrated, todaySummaryStorageKey]);

  const resumeOrderListOpening = React.useCallback(() => {
    if (!ordersInitialLoadDoneRef.current && currentOrdersScope.current === ordersReadScope && ordersPollingEnabledRef.current) {
      void loadOrders('reset');
    }
  }, [loadOrders, ordersReadScope]);

  const cancelShipmentDayJump = React.useCallback(() => {
    const read = shipmentReadsRef.current.jump;
    if (read?.scope !== ordersReadScope) return;
    read.controller.abort();
    delete shipmentReadsRef.current.jump;
    setJumpingToShipmentDay(null);
    resumeOrderListOpening();
  }, [ordersReadScope, resumeOrderListOpening]);

  const commitShipmentLane = React.useCallback((slice: ShipmentSlice, latest: ShipmentWindow, direction: 'older' | 'newer') => {
    const lane = latest[direction];
    const request = lane.replay?.request ?? { side: direction, start: lane, limit: SHIPMENT_HISTORY_PAGE_SIZE };
    const cursor = lane.replay?.resume ?? slice.cursor;
    const nextWindow = { ...latest, [direction]: cursor };
    const previous = apiOrdersRef.current;
    let next = previous;
    if (slice.rows.length) {
      const retainedIndex = orderPageIndexRef.current;
      const pageIndex = retainedIndex?.rows === previous ? retainedIndex : new OrderPageIndex(previous);
      next = pageIndex.mergeShipmentPage(slice.rows, direction === 'newer', reconcileOrderListSummary);
      orderPageIndexRef.current = pageIndex;
    }
    const added = next.length - previous.length;
    const rolled = rollShipmentWindow(nextWindow, next, direction, request, added);
    if (rolled.rows !== next && !orderPageIndexRef.current?.retainRange(rolled.rows, direction === 'older')) {
      orderPageIndexRef.current = null;
    }
    shipmentWindowRef.current = rolled.window;
    apiOrdersRef.current = rolled.rows;
    setShipmentWindowState(rolled.window);
    if (rolled.rows !== previous) setOrders(rolled.rows);
    return { rowsChanged: added > 0, hasMore: cursor.hasMore };
  }, []);

  const jumpToShipmentDay = React.useCallback(async (day: string, force = false, onUnavailable?: () => void): Promise<boolean> => {
    if (!ordersPollingEnabledRef.current || !sortBy || !filtersHydrated || currentOrdersScope.current !== ordersReadScope
      || getShipmentDay(day) !== day) return false;
    const from = getShipmentDay(filters.deliveryDateFrom);
    const to = getShipmentDay(filters.deliveryDateTo);
    if ((from && day < from) || (to && day > to)) return false;

    readControllers.current.orders?.abort();
    readControllers.current.silentOrders?.abort();
    for (const active of Object.values(shipmentReadsRef.current)) active?.controller.abort();
    const controller = beginRead('shipmentJump');
    const read = { scope: ordersReadScope, controller };
    shipmentReadsRef.current = { jump: read };
    setJumpingToShipmentDay(day);
    setLoadingOrders(false);
    setLoadingMoreOrders(false);
    setLoadingNewerOrders(false);
    const mutationVersion = ordersMutationVersionRef.current;
    const current = () => !controller.signal.aborted && ordersPollingEnabledRef.current && shipmentReadsRef.current.jump === read
      && currentOrdersScope.current === ordersReadScope && ordersMutationVersionRef.current === mutationVersion;
    const expectedUserId = Number(offlineUserId) || undefined;
    const firstLane = { offset: 0, hasMore: true, frontier: day, buffered: [] };
    const newerInitial = { ...firstLane, hasMore: day < '9999-12-31' && (!to || day < to) };
    const key = shipmentWindowKey(ordersReadScope, day);
    const deadline = Date.now() + SHIPMENT_READ_BUDGET_MS;
    const commit = (window: ShipmentWindow, rows: ClientOrder[], meta?: OrderListResponse['meta'], newerError?: unknown) => {
      delete restartShipmentReads.current.newer;
      delete restartShipmentReads.current.older;
      const previous = shipmentWindowRef.current;
      if (previous?.day === window.day && (previous.older.replay || previous.newer.replay)) {
        window = { ...window, viewportRevision: (previous.viewportRevision ?? 0) + 1 };
      }
      shipmentWindowRef.current = window;
      orderPageIndexRef.current = null;
      apiOrdersRef.current = rows;
      setShipmentWindowState(window);
      setOrders(rows);
      const nextMeta = {
        total: meta?.total ?? rows.length,
        limit: SHIPMENT_HISTORY_PAGE_SIZE,
        offset: 0,
        hasMore: window.older.hasMore,
        statusCounts: meta?.statusCounts ?? {},
        readState: meta?.readState,
        totalIsEstimate: meta?.totalIsEstimate,
      };
      ordersMetaRef.current = nextMeta;
      setOrdersMeta(nextMeta);
      setSavedOrdersPage(null);
      setVerifiedOrdersScope(window.stale ? null : ordersReadScope);
      setOrdersReadError(null);
      setOrdersAppendError(null);
      setOrdersPrependError(newerError ? userErrorMessage(newerError, 'Не удалось загрузить ещё документы.') : null);
      markOrdersInitialLoadDone();
    };
    const sideController = new AbortController();
    const cancelSides = () => sideController.abort();
    controller.signal.addEventListener('abort', cancelSides, { once: true });
    const stopAtDeadline = setTimeout(() => {
      if (current()) {
        if (progress?.cursor.hasMore && !progress.passedDay) rememberProgress(progress);
        setOrdersReadError('Не удалось вовремя подтвердить заказы в 1С.');
      }
      controller.abort();
    }, SHIPMENT_READ_BUDGET_MS);
    let progress: ShipmentSlice | undefined;
    let newerProgress: ShipmentSlice | undefined;
    let keepNewerRead = false;
    const rememberProgress = (slice: ShipmentSlice) => {
      sparseShipmentProgress.current.delete(key);
      sparseShipmentProgress.current.set(key, { slice, storedAt: Date.now() });
      while (sparseShipmentProgress.current.size > SHIPMENT_CACHE_LIMIT) {
        sparseShipmentProgress.current.delete(sparseShipmentProgress.current.keys().next().value!);
      }
    };
    try {
      const warm = warmShipmentWindows.get(key);
      if (!getServerStatus().isReachable) {
        const saved = savedShipmentWindows?.userId === offlineUserId
          ? savedShipmentWindows.entries.find(entry => entry.signature === shipmentCacheSignature && entry.day === day) : undefined;
        const entry = warm && Date.now() - warm.storedAt < SHIPMENT_CACHE_MAX_AGE_MS ? warm : saved;
        if (!entry || !current()) return false;
        const exhausted = { ...firstLane, hasMore: false };
        commit({ scope: ordersReadScope, day, older: exhausted, newer: exhausted, stale: true }, entry.rows);
        return true;
      }
      if (!force && warm && Date.now() - warm.storedAt < SHIPMENT_CACHE_FRESH_MS
        && verifiedAgeIsCurrent(warm.meta) && current()) {
        rememberShipmentWindow(warmShipmentWindows, warm);
        commit(warm.window, warm.rows, warm.meta);
        return true;
      }
      const resume = force ? undefined : sparseShipmentProgress.current.get(key);
      const initial = resume && Date.now() - resume.storedAt < SHIPMENT_CACHE_FRESH_MS ? resume.slice.cursor : firstLane;
      const olderRead = readShipmentWindowSlice(filters, day, initial, 'older', controller.signal, expectedUserId, {
        deadline, seekAnchor: true, strict: force, progress: slice => { progress = slice; },
      });
      const newerRead = newerInitial.hasMore
        ? settleShipmentSide(readShipmentWindowSlice(filters, day, newerInitial, 'newer', sideController.signal, expectedUserId,
          { deadline, strict: force, progress: slice => { newerProgress = slice; } }))
        : null;
      const lowerResult = await waitForShipmentSide(settleShipmentSide(olderRead), deadline, controller.signal);
      if (lowerResult?.status === 'rejected') throw lowerResult.reason;
      if (!lowerResult) return false;
      const older = lowerResult.value;
      if (!current()) return false;
      const verifiedAnchor = older.rows.some(order => getOrderShipmentDay(order) === day);
      const localAnchor = deviceDraftEntriesRef.current.some(entry =>
        getOrderShipmentDay(entry.order) === day && orderMatchesFilters(entry.order, filters));
      if (!verifiedAnchor && !localAnchor) {
        if (older.cursor.hasMore && !older.passedDay) {
          rememberProgress(older);
          setOrdersReadError('Дата ещё проверяется. Нажмите её снова, чтобы продолжить поиск.');
        } else {
          sparseShipmentProgress.current.delete(key);
          setOrdersReadError('На выбранную дату заказы не найдены.');
          onUnavailable?.();
        }
        return false;
      }
      sparseShipmentProgress.current.delete(key);
      clearTimeout(stopAtDeadline);
      const newer = newerRead ? await waitForShipmentSide(newerRead, Math.min(deadline, Date.now() + SHIPMENT_SIDE_GRACE_MS),
        controller.signal) : null;
      if (!current()) return false;

      const upper = newer?.status === 'fulfilled' ? newer.value : newer === null ? newerProgress : undefined;
      const lowerRows = mergeShipmentWindowPage([], older.rows, false);
      const next = upper ? mergeShipmentWindowPage(lowerRows, upper.rows, true) : lowerRows;
      const window: ShipmentWindow = {
        scope: ordersReadScope,
        day,
        older: older.cursor,
        newer: upper?.cursor ?? newerInitial,
        pages: [
          shipmentPage({ side: 'newer', start: newerInitial, limit: SHIPMENT_HISTORY_PAGE_SIZE }, next.slice(0, next.length - lowerRows.length)),
          shipmentPage({ side: 'older', start: initial, limit: SHIPMENT_HISTORY_PAGE_SIZE, seekAnchor: true }, lowerRows),
        ].filter(page => page.keys.size > 0),
      };
      commit(window, next, older.meta, newer?.status === 'rejected' ? newer.reason : undefined);
      if (newerRead && newer === null) {
        // The selected date is ready. Keep the already-running upper read, and
        // let it merge against the current lower cursor when it finishes.
        keepNewerRead = true;
        const pendingRead = { scope: ordersReadScope, controller: sideController };
        shipmentReadsRef.current.newer = pendingRead;
        readControllers.current.shipmentNewer = sideController;
        setLoadingNewerOrders(true);
        void newerRead.then(result => {
          const latest = shipmentWindowRef.current;
          if (sideController.signal.aborted || !ordersPollingEnabledRef.current || shipmentReadsRef.current.newer !== pendingRead
            || currentOrdersScope.current !== ordersReadScope || ordersMutationVersionRef.current !== mutationVersion
            || latest?.newer !== window.newer) return;
          if (result.status === 'fulfilled') {
            commitShipmentLane(result.value, latest, 'newer');
            const completed = shipmentWindowRef.current;
            const rows = apiOrdersRef.current;
            if (verifiedAnchor && completed && verifiedAgeIsCurrent(older.meta) && rows.length <= ORDERS_CACHE_LIMIT) {
              rememberShipmentWindow(warmShipmentWindows, {
                day, signature: shipmentCacheSignature, storedAt: Date.now(),
                rows, userId: offlineUserId, window: completed, meta: older.meta,
              });
            }
          } else {
            const status = Number((result.reason as { status?: number })?.status);
            if (newerProgress && newerProgress.cursor !== latest.newer && (status === 408 || status >= 500 || !status)) {
              commitShipmentLane(newerProgress, latest, 'newer');
            }
            setOrdersPrependError(userErrorMessage(result.reason, 'Не удалось загрузить ещё документы.'));
          }
        }).finally(() => {
          if (readControllers.current.shipmentNewer === sideController) readControllers.current.shipmentNewer = null;
          if (shipmentReadsRef.current.newer !== pendingRead) return;
          delete shipmentReadsRef.current.newer;
          setLoadingNewerOrders(false);
        });
      }
      if (verifiedAnchor && verifiedAgeIsCurrent(older.meta)) {
        const entry = { day, signature: shipmentCacheSignature, storedAt: Date.now(), rows: next };
        if (!newerInitial.hasMore || newer?.status === 'fulfilled') {
          rememberShipmentWindow(warmShipmentWindows, { ...entry, userId: offlineUserId, window, meta: older.meta });
        }
        const anchorIndex = next.findIndex(order => getOrderShipmentDay(order) === day);
        const start = Math.max(0, anchorIndex - Math.floor(ORDERS_CACHE_LIMIT / 2));
        const saved = { ...entry, rows: next.slice(start, start + ORDERS_CACHE_LIMIT).filter(order => !isDeviceOnlyOrder(order)) };
        setSavedShipmentWindows(value => ({ userId: offlineUserId, entries: [saved,
          ...(value?.userId === offlineUserId ? value.entries.filter(old => old.day !== day || old.signature !== shipmentCacheSignature) : []),
        ].slice(0, SHIPMENT_CACHE_LIMIT) }));
        writeSavedShipmentWindows(offlineUserId, saved);
      }
      return true;
    } catch (cause) {
      if (current()) {
        const status = Number((cause as { status?: number })?.status);
        if (progress?.cursor.hasMore && !progress.passedDay && (status === 408 || status >= 500 || !status)) {
          rememberProgress(progress);
        }
        setOrdersReadError(userErrorMessage(cause, 'Не удалось открыть заказы за выбранную дату.'), describeOrderListFailure(cause, 'list'));
      }
      return false;
    } finally {
      clearTimeout(stopAtDeadline);
      controller.signal.removeEventListener('abort', cancelSides);
      if (!keepNewerRead) sideController.abort();
      if (shipmentReadsRef.current.jump === read) {
        delete shipmentReadsRef.current.jump;
        setJumpingToShipmentDay(null);
        resumeOrderListOpening();
      }
    }
  }, [readControllers, beginRead, commitShipmentLane, filters, filtersHydrated, markOrdersInitialLoadDone, offlineUserId, ordersReadScope,
    resumeOrderListOpening, savedShipmentWindows, setOrdersReadError, shipmentCacheSignature, sortBy, warmShipmentWindows]);

  const loadShipmentWindowPage = React.useCallback(async (direction: 'older' | 'newer') => {
    if (!ordersPollingEnabledRef.current) return;
    const window = shipmentWindowRef.current;
    if (window?.scope !== ordersReadScope || currentOrdersScope.current !== ordersReadScope
      || !window[direction].hasMore || shipmentReadsRef.current[direction] || shipmentReadsRef.current.jump
      || !getServerStatus().isReachable) return;
    const token = window[direction].token;
    if (token && token === restartShipmentReads.current[direction]) {
      if (window.day) await jumpToShipmentDay(window.day, true);
      else await loadOrders('reset', { replaceHead: true });
      return;
    }
    const newer = direction === 'newer';
    const controller = beginRead(newer ? 'shipmentNewer' : 'shipmentOlder');
    const read = { scope: ordersReadScope, controller };
    shipmentReadsRef.current[direction] = read;
    const setLoading = newer ? setLoadingNewerOrders : setLoadingMoreOrders;
    const setPageError = newer ? setOrdersPrependError : setOrdersAppendError;
    setLoading(true);
    setPageError(null);
    const mutationVersion = ordersMutationVersionRef.current;
    const current = () => {
      const latest = shipmentWindowRef.current;
      return !controller.signal.aborted && ordersPollingEnabledRef.current && shipmentReadsRef.current[direction] === read
        && currentOrdersScope.current === ordersReadScope && ordersMutationVersionRef.current === mutationVersion
        && latest?.[direction] === window[direction] ? latest : null;
    };
    let progress: ShipmentSlice | undefined;
    try {
      const expectedUserId = Number(offlineUserId) || undefined;
      const replay = window[direction].replay?.request;
      let start = replay?.start ?? window[direction];
      const side = replay?.side ?? direction;
      let slice: ShipmentSlice;
      if (window.day) {
        const deadline = Date.now() + SHIPMENT_READ_BUDGET_MS;
        if (replay?.legacyDrafts?.size) {
          const buffered: ClientOrder[] = [];
          for (const [offset, ids] of replay.legacyDrafts) {
            const query = shipmentWindowQuery(filters, window.day, { offset, hasMore: true }, side);
            const result = await readShipmentPage(query, controller.signal, expectedUserId, deadline);
            for (const draft of result.items) {
              if (ids.has(draft.guid) && orderMatchesFilters(draft, filters)) buffered.push(draft);
            }
          }
          start = { ...start, buffered };
        }
        slice = await readShipmentWindowSlice(filters, window.day, start, side, controller.signal, expectedUserId,
          { deadline, seekAnchor: replay?.seekAnchor, progress: value => { progress = value; } });
      } else {
        const response = await readShipmentPage({
          ...clientOrdersShipmentQuery(filters), ...shipmentPaginationQuery(start),
          sortBy: 'shipmentDate', limit: replay?.limit ?? SHIPMENT_HISTORY_PAGE_SIZE, waitForVerified: true,
        }, controller.signal, expectedUserId);
        slice = { rows: response.items, cursor: { ...start, ...shipmentCursor(response, start) }, passedDay: false };
      }
      // A replay walks the original query backwards. The merge routine
      // expects rows ordered in the direction of the current gesture.
      if (side !== direction) slice.rows = slice.rows.slice().reverse();
      // The other direction may have finished while this read was in flight.
      // Keep its cursor and prepend/append against the now-current rows.
      const latest = current();
      if (!latest) return;
      return commitShipmentLane(slice, latest, direction);
    } catch (cause) {
      const latest = current();
      if (latest) {
        const failure = cause as { status?: number; code?: string };
        const status = Number(failure?.status);
        if (!window[direction].replay && progress && (status === 408 || status >= 500 || !status)) commitShipmentLane(progress, latest, direction);
        if (token && status === 400 && failure?.code === 'VALIDATION_ERROR') {
          restartShipmentReads.current[direction] = token;
          setPageError('Не удалось продолжить список. Обновите заказы.');
        } else setPageError(userErrorMessage(cause, 'Не удалось загрузить ещё документы.'));
      }
    } finally {
      if (shipmentReadsRef.current[direction] === read) {
        delete shipmentReadsRef.current[direction];
        setLoading(false);
      }
    }
  }, [beginRead, commitShipmentLane, filters, jumpToShipmentDay, loadOrders, offlineUserId, ordersReadScope]);

  const refreshOrders = React.useCallback(async () => {
    if (ordersPollingEnabled) void refreshTodaySummary();
    if (getServerStatus().isReachable) await reconcileCanonicalStates();
    const window = shipmentWindowRef.current;
    try {
      return await (window?.scope === ordersReadScope && window.day ? jumpToShipmentDay(window.day, true) : loadOrders('reset', { replaceHead: true }));
    } finally {
      if (activeOfflineUserRef.current === offlineUserId) {
        draftReconcileAttemptsRef.current.clear();
        void draftReconcileRunRef.current(draftReconcileScopeRef.current);
      }
    }
  }, [jumpToShipmentDay, loadOrders, offlineUserId, ordersPollingEnabled, ordersReadScope, reconcileCanonicalStates, refreshTodaySummary]);
  const loadMoreOrders = React.useCallback(() => {
    if (shipmentWindowRef.current?.scope === ordersReadScope) return loadShipmentWindowPage('older');
    if (hasMoreOrders && !ordersAppendLoadingRef.current) {
      const token = ordersNextCursorRef.current;
      if (token && token === restartShipmentReads.current.head) return loadOrders('reset');
      const before = apiOrdersRef.current.length;
      return loadOrders('append').then(page => sortBy && page
        ? { rowsChanged: apiOrdersRef.current.length > before || !!shipmentWindowRef.current, hasMore: ordersMetaRef.current.hasMore === true }
        : page);
    }
    return Promise.resolve();
  }, [hasMoreOrders, loadOrders, loadShipmentWindowPage, ordersReadScope, sortBy]);
  const loadNewerOrders = React.useCallback(() => loadShipmentWindowPage('newer'), [loadShipmentWindowPage]);
  const canScrollToVerifiedShipmentDay = React.useCallback((day: string) => {
    const window = shipmentWindowRef.current;
    // The first visible group may start mid-day after a page eviction.
    if (window?.newer.replay && apiOrdersRef.current[0] && getOrderShipmentDay(apiOrdersRef.current[0]) === day) return false;
    if (window?.scope === ordersReadScope && window.day === day && !window.stale && !window.newer.replay && !window.older.replay) return true;
    if (verifiedOrdersScope !== ordersReadScope) return false;
    let min = '9999-12-31';
    let max = '';
    for (const order of apiOrdersRef.current) {
      if (order.origin !== 'merged' && order.origin !== 'onec') continue;
      const date = getOrderShipmentDay(order);
      if (!date) continue;
      if (date === day) return true;
      if (date < min) min = date;
      if (date > max) max = date;
    }
    return min <= day && max >= day;
  }, [ordersReadScope, verifiedOrdersScope]);
  const cachedOfflineShipmentDays = React.useMemo(() => savedShipmentWindows?.userId === offlineUserId
    ? savedShipmentWindows.entries.filter(entry => entry.signature === shipmentCacheSignature).map(entry => entry.day)
    : [], [offlineUserId, savedShipmentWindows, shipmentCacheSignature]);

  const loadEarlierShipmentDays = React.useCallback(async (oldestDay: string | null) => {
    if (!sortBy || !hasMoreOrders) return;
    if (shipmentWindowRef.current?.scope === ordersReadScope) {
      await loadShipmentWindowPage('older');
      return;
    }
    // A single day can occupy several pages. Advance the same cursor until an
    // older day appears, while bounding how much one swipe can request.
    for (let index = 0; index < SHIPMENT_PAGES_PER_SWIPE; index += 1) {
      if (ordersAppendLoadingRef.current || !ordersPollingEnabledRef.current
        || activeOfflineUserRef.current !== offlineUserId
        || ordersFilterSignature(filtersRef.current) !== filtersSignature) return;
      const offset = ordersNextOffsetRef.current;
      const cursor = ordersNextCursorRef.current;
      const page = await loadOrders('append');
      if (!page || (ordersNextOffsetRef.current <= offset && ordersNextCursorRef.current === cursor)) return;
      if (page.some(order => {
        const day = getOrderShipmentDay(order);
        return day && (!oldestDay || day < oldestDay) && orderMatchesFilters(order, filtersRef.current);
      })) return;
      const meta = ordersMetaRef.current;
      if (!(meta.hasMore ?? ordersNextOffsetRef.current < meta.total)) return;
    }
  }, [filtersSignature, hasMoreOrders, loadOrders, loadShipmentWindowPage, offlineUserId, ordersReadScope, sortBy]);

  const readOfflineStatus = React.useCallback(async () => {
    const [ready, stockMeta, priceMeta, loadedAt] = await Promise.all([
      isOfflineDataReady(offlineUserId),
      readOfflineDatasetMeta(offlineUserId, 'stock'),
      readOfflineDatasetMeta(offlineUserId, 'selling-prices'),
      readOfflineDataSyncTime(offlineUserId),
    ]);
    if (activeOfflineUserRef.current === offlineUserId) {
      setOfflineDataReady(ready);
      // Show the older source timestamp: a recent download cannot make old prices fresh.
      const sourceTimes = [stockMeta, priceMeta].map((meta) => meta?.lastSourceUpdateAt ?? meta?.lastSyncedAt)
        .filter((value): value is string => !!value && Number.isFinite(Date.parse(value)));
      setOfflineDataSyncedAt(sourceTimes.length ? sourceTimes.sort((a, b) => Date.parse(a) - Date.parse(b))[0] : null);
      setOfflineDataLoadedAt(loadedAt ?? (ready ? stockMeta?.lastSyncedAt ?? priceMeta?.lastSyncedAt ?? null : null));
    }
    return ready;
  }, [offlineUserId]);

  const refreshOfflineData = React.useCallback((force = false): Promise<boolean> => {
    if (Platform.OS === 'web' || offlineUserId === 'anonymous') return Promise.resolve(false);
    if (offlineRefreshRef.current?.userId === offlineUserId) return offlineRefreshRef.current.promise;
    // Background manifest checks leave the existing data/date visible.
    // A manual tap receives feedback immediately; downloads always show progress.
    setSyncingOfflineData(force);
    setOfflineDataProgress(null);
    setOfflineDataTransfer(null);
    setOfflineDataError(null);
    const promise = (async () => {
      try {
        const result = await syncOfflineOrderData(offlineUserId, {
          force, silent: !force,
          onProgress: ({ progress, error, transfer }) => {
            if (activeOfflineUserRef.current !== offlineUserId) return;
            setSyncingOfflineData(force || !!transfer?.entity);
            setOfflineDataProgress(progress);
            setOfflineDataTransfer(transfer ?? null);
            setOfflineDataError(error);
          },
        });
        await offlineSyncStage({ stage: 'offline.read-status' }, readOfflineStatus);
        return result;
      } catch (error) {
        reportOfflineSyncFailure(error, { stage: 'offline.refresh' });
        if (activeOfflineUserRef.current === offlineUserId) {
          setOfflineDataError(offlineSyncErrorMessage(error));
        }
        return false;
      } finally {
        if (activeOfflineUserRef.current === offlineUserId) setSyncingOfflineData(false);
        if (offlineRefreshRef.current?.userId === offlineUserId) offlineRefreshRef.current = null;
      }
    })();
    offlineRefreshRef.current = { userId: offlineUserId, promise };
    return promise;
  }, [offlineUserId, readOfflineStatus]);

  React.useEffect(() => {
    activeOfflineUserRef.current = offlineUserId;
    setOfflineDataReady(false);
    setOfflineDataSyncedAt(null);
    setOfflineDataLoadedAt(null);
    setOfflineDataError(null);
    setOfflineDataProgress(null);
    setOfflineDataTransfer(null);
    setSyncingOfflineData(false);
    return () => { activeOfflineUserRef.current = null; };
  }, [offlineUserId]);

  React.useEffect(() => {
    if (Platform.OS === 'web' || !filtersHydrated || !deviceDraftsHydrated || offlineUserId === 'anonymous') return;
    let cancelled = false;
    const refreshPreparedData = async () => {
      try {
        const ready = await readOfflineStatus();
        // The first preparation is explicit; subsequent checks retain the existing background behavior.
        if (!cancelled && (isOfflineOrderDataSyncing(offlineUserId) || (ready && getServerStatus().isReachable))) {
          await refreshOfflineData();
        }
      } catch { /* A local database failure must not block online orders. */ }
    };
    void refreshPreparedData();
    const subscription = typeof AppState?.addEventListener === 'function'
      ? AppState.addEventListener('change', (state) => {
          if (state === 'active') void refreshPreparedData();
        })
      : null;
    return () => { cancelled = true; subscription?.remove(); };
  }, [deviceDraftsHydrated, filtersHydrated, offlineUserId, readOfflineStatus, refreshOfflineData]);

  React.useEffect(() => {
    const wasReachable = previousServerReachableRef.current;
    if (!serverStatus.isReachable || ordersPollingEnabled) previousServerReachableRef.current = serverStatus.isReachable;
    if (!ordersPollingEnabled || !serverStatus.isReachable || wasReachable) return;

    // Revalidate an offline opening even when no saved page was available.
    if (offlineDataReady) void refreshOfflineData();
    void loadSettings();
    if (verifyOrdersOnEntry && filtersHydrated && ordersCacheHydrated && verifiedOrdersScope !== ordersReadScope) {
      const window = shipmentWindowRef.current;
      if (window?.stale) void jumpToShipmentDay(window.day, true);
      else if (!window && !ordersResetPendingRef.current) void loadOrders('reset', { silent: true });
    }
  }, [filtersHydrated, jumpToShipmentDay, loadOrders, loadSettings, offlineDataReady, ordersCacheHydrated, ordersPollingEnabled,
    ordersReadScope, refreshOfflineData, refreshTodaySummary, serverStatus.isReachable, verifiedOrdersScope, verifyOrdersOnEntry]);

  React.useEffect(() => {
    const connectionUnavailable = !!ordersError && isSharedNetworkUnavailableError(ordersError);
    if (
      !filtersHydrated
      || !ordersCacheHydrated
      || options.isScreenActive === false
      || (serverStatus.isReachable && !connectionUnavailable)
    ) return undefined;

    const delays = [3_000, 10_000, 30_000, 60_000] as const;
    let cancelled = false;
    let attempt = 0;
    let retrying = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const schedule = (delay: number) => {
      if (cancelled) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void retry(), delay);
    };
    const retry = async () => {
      if (cancelled || retrying || (AppState?.currentState && AppState.currentState !== 'active')) return;
      retrying = true;
      try {
        // The head reader deliberately does nothing while viewing a shipment
        // window. Probe the API directly so that a saved date can revalidate.
        if (ordersPollingEnabled && !shipmentWindowRef.current && !shipmentReadsRef.current.jump && !ordersAppendLoadingRef.current) {
          await loadOrders('reset', { silent: true, probe: true });
        } else {
          await probeClientOrdersConnection();
        }
      } catch {
        // A failed probe is not a document error and must not interrupt editing.
      } finally {
        retrying = false;
      }
      if (cancelled || (getServerStatus().isReachable && !connectionUnavailable)) return;
      attempt = Math.min(attempt + 1, delays.length - 1);
      schedule(delays[attempt]);
    };

    schedule(delays[0]);
    const subscription = typeof AppState?.addEventListener === 'function'
      ? AppState.addEventListener('change', (state) => {
          if (state === 'active') {
            attempt = 0;
            schedule(500);
          } else if (timer) {
            clearTimeout(timer);
            timer = null;
          }
        })
      : null;
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      subscription?.remove();
    };
  }, [filtersHydrated, loadOrders, ordersCacheHydrated, ordersError, ordersPollingEnabled, options.isScreenActive, serverStatus.isReachable]);

  React.useEffect(() => {
    if (!selectedGuid) return;
    if (selectedOrder?.guid === selectedGuid || pendingDetail?.guid === selectedGuid) return;
    void loadDetail(selectedGuid);
  }, [loadDetail, selectedGuid, selectedOrder?.guid, pendingDetail?.guid]);

  React.useEffect(() => {
    if (!selectedGuid) {
      invoiceSettledPollGuidRef.current = null;
      return undefined;
    }
    if (!editorActive || isDeviceDraftGuid(selectedGuid)) return undefined;
    const invoicePending = selectedInvoicePending;
    // Always reconcile once when a document is opened. Continue polling only
    // while 1C/API is actually preparing a requested invoice.
    if (!invoicePending && invoiceSettledPollGuidRef.current === selectedGuid) return undefined;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const poll = async () => {
      if (cancelled) return;
      if (!AppState?.currentState || AppState.currentState === 'active') {
        const refreshed = await refreshSelectedOrderInvoices();
        if (!cancelled && refreshed && !invoicePending) invoiceSettledPollGuidRef.current = selectedGuid;
      }
      if (!cancelled && invoicePending) {
        timer = setTimeout(poll, OPEN_ORDER_INVOICES_REFRESH_INTERVAL_MS);
      }
    };
    void poll();
    const subscription = typeof AppState?.addEventListener === 'function' ? AppState.addEventListener('change', state => {
      if (state !== 'active' || cancelled || (!invoicePending && invoiceSettledPollGuidRef.current === selectedGuid)) return;
      if (timer) {clearTimeout(timer); timer = null;}
      void poll();
    }) : null;
    return () => {
      cancelled = true; subscription?.remove();
      if (timer) clearTimeout(timer);
      readControllers.current.invoices?.abort(); invoicePollingRef.current = false;
    };
  }, [readControllers, editorActive, refreshSelectedOrderInvoices, selectedGuid, selectedInvoicePending]);

  const saveUserSettings = React.useCallback(async (
    payload: Parameters<typeof updateClientOrderSettings>[0], selectedOrganization?: ClientOrderOrganization | null
  ) => {
    const requestId = ++settingsRequestIdRef.current;
    setSavingSettings(true);
    setLoadingSettings(false);
    try {
      const currentSettings = settingsRef.current;
      const organization = selectedOrganization !== undefined ? selectedOrganization
        : currentSettings?.organizations.find(item => item.guid === payload.preferredOrganizationGuid) ?? null;
      if (payload.preferredOrganizationGuid !== undefined) {
        // The device preference is durable before attempting any network call.
        await writeLocalOrderOrganization(offlineUserId, organization);
      }
      let nextSettings = currentSettings ? { ...currentSettings, ...payload,
        ...(payload.preferredOrganizationGuid !== undefined ? { preferredOrganization: organization } : {}) } : null;
      if (nextSettings) {
        await writeLocalOrderSettings(offlineUserId, nextSettings);
        if (requestId !== settingsRequestIdRef.current || activeOfflineUserRef.current !== offlineUserId) return null;
        settingsRef.current = nextSettings;
        setSettings(nextSettings);
      }
      if (!getServerStatus().isReachable) return nextSettings;
      nextSettings = await updateClientOrderSettings(payload);
      if (requestId !== settingsRequestIdRef.current || activeOfflineUserRef.current !== offlineUserId) return null;
      await writeLocalOrderSettings(offlineUserId, nextSettings);
      settingsRef.current = nextSettings;
      setSettings(nextSettings);
      return nextSettings;
    } catch (e: any) {
      // Losing the connection must not turn a successfully saved local choice
      // into a recurring document error. Storage/permission failures stay visible.
      if (!isNetworkUnavailableError(e)) setError(userErrorMessage(e, 'Не удалось обновить настройки.'));
      return null;
    } finally {
      if (requestId === settingsRequestIdRef.current) setSavingSettings(false);
    }
  }, [offlineUserId]);

  const saveDraft = React.useCallback(async (options?: SaveOptions) => {
    if (appliedDraftEditVersion !== draftEditVersionRef.current) return null;
    if (readOnly || foregroundSaveRef.current || (Platform.OS === 'web' && deviceDraftSyncingRef.current)) return null;
    if (options?.reason === 'autosave' && failedAutosaveVersionRef.current === draftEditVersionRef.current) return null;
    if (activeOfflineUserRef.current !== offlineUserId) return null;
    if (selectedCanonicalOrder && (options?.serverOnly || options?.intent === 'SUBMIT')) return null;
    if (options?.serverOnly && !getServerStatus().isReachable) {
      setError('Для создания ссылки нужно подключение к серверу. Изменения сохранены на устройстве.');
      return null;
    }
    const deviceEntry = findDeviceDraftEntry(draft.guid, draft.clientOrderId);
    if (options?.serverOnly && deviceEntry?.intent === 'SUBMIT') {
      setError('Заказ уже поставлен в очередь. Завершите отправку или снимите его с очереди перед созданием ссылки.');
      return null;
    }
    const legacyConflict = !!deviceEntry?.clientOrderId.startsWith('legacy-server:')
      && isLegacyDraftConflict(deviceEntry.order.submissionErrorDetails);
    const saveLegacyDraftToServer = options?.reason === 'manual' && options.intent !== 'SUBMIT'
      && !!deviceEntry?.clientOrderId.startsWith('legacy-server:') && (deviceEntry.intent === 'SAVE' || legacyConflict)
      && !submittedVersionOf(deviceEntry.order) && getServerStatus().isReachable && validateDraft(draft).canSave;
    const localOnly = options?.localOnly || (isAsyncOrderOutboxEnabled() && options?.intent === 'SUBMIT')
      || (!options?.serverOnly && !!deviceEntry && !saveLegacyDraftToServer) || !getServerStatus().isReachable;
    const autosave = options?.reason === 'autosave';
    if (!autosave) addMonitoringBreadcrumb('order.save_requested');
    if (!saveLegacyDraftToServer && !options?.serverOnly && !options?.pricePolicy && deviceEntry && !dirtyRef.current
      && (autosave || deviceEntry.intent === (options?.intent ?? 'SAVE'))) {
      // Rejected packets require a fresh revision/review, but a lost ACK must
      // retry the exact frozen operation instead of silently replacing it.
      const recheckRejectedSubmit = !autosave && options?.intent === 'SUBMIT'
        && ['NEEDS_EDIT', 'PRICE_REVIEW'].includes(deviceEntry.status);
      if (!recheckRejectedSubmit) {
        if (!autosave && options?.intent === 'SUBMIT' && deviceEntry.status === 'SEND_ERROR'
          && isAsyncOrderOutboxEnabled()) await retryOrderOutboxNow();
        return deviceEntry.order;
      }
    }
    foregroundSaveRef.current = true;
    const editVersion = draftEditVersionRef.current;
    const selectedAtStart = selectedGuidRef.current;
    let payload: ClientOrderSavePayload | null = null;
    let stagedDeviceOrder: ClientOrder | null = null;
    try {
      if (!autosave) setSaving(true);
      setAutosaveError(null);
      if (!deviceDraftsHydrated) throw new Error('Черновики на устройстве ещё не прочитаны. Откройте список заказов заново.');

      payload = localOnly
        ? buildLocalDraftPayload(draft, options?.reason || 'manual')
        : buildPayload(draft, options?.reason || 'manual');
      if (options?.integrity) payload.integrity = options.integrity;
      if (options?.geoEvents?.length) {
        const geoEvents = [...(payload.geoEvents || []), ...options.geoEvents];
        payload = {
          ...payload,
          geoEvents: geoEvents.filter((event, index) => geoEvents.findIndex((item) => item.clientEventId === event.clientEventId) === index),
        };
      }
      const intent = options?.intent === 'SUBMIT' ? 'SUBMIT' : 'SAVE';
      // A save/blur after ACK must not turn an identical submitted packet into a new SAVE revision.
      if (!saveLegacyDraftToServer && !options?.serverOnly && intent === 'SAVE' && deviceEntry && sameDeviceDraftInput(payload, deviceEntry.payload)) {
        if (draftEditVersionRef.current === editVersion && selectedGuidRef.current === selectedAtStart) {
          dirtyRef.current = false; setDirty(false); setAutosaveState('saved');
        }
        return deviceEntry.order;
      }
      if (!options?.serverOnly && intent === 'SAVE' && !deviceEntry && selectedOrder?.origin !== 'device' && selectedOrder?.clientOrderId
        && sameDeviceDraftInput(payload, buildCopyPayload(orderToDraft(selectedOrder)))) {
        if (draftEditVersionRef.current === editVersion && selectedGuidRef.current === selectedAtStart) {
          dirtyRef.current = false; setDirty(false); setAutosaveState('saved');
        }
        return selectedOrder;
      }
      if (intent === 'SUBMIT') payload = { ...payload, offlineReview: { pricePolicy: options?.pricePolicy ?? 'ASK' } };
      const updateTargetGuid = deviceEntry?.serverGuid
        ?? (draft.guid && !isDeviceDraftGuid(draft.guid) ? draft.guid : null);
      const clientOrderId = deviceEntry?.clientOrderId ?? draft.clientOrderId
        ?? (updateTargetGuid ? `legacy-server:${updateTargetGuid}` : null);
      const lastDeliveryRevision = intent === 'SUBMIT' && isAsyncOrderOutboxEnabled() && clientOrderId?.startsWith('legacy-server:')
        ? await readLastOrderDeliveryRevision(offlineUserId, clientOrderId) : 0;
      if (draftEditVersionRef.current !== editVersion || selectedGuidRef.current !== selectedAtStart
        || activeOfflineUserRef.current !== offlineUserId || findDeviceDraftEntry(draft.guid, clientOrderId) !== deviceEntry) return null;
      const clientRevision = clientOrderId
        ? Math.max(
            lastDeliveryRevision,
            draft.clientRevision || 0,
            deviceEntry?.clientRevision || 0,
            Number(selectedOrder?.clientRevision || 0),
            Number(submittedVersionOf(deviceEntry?.order)?.clientRevision || 0),
            Number(submittedVersionOf(selectedOrder)?.clientRevision || 0)
          ) + 1
        : 0;
      const initialRevision = updateTargetGuid === deviceEntry?.serverGuid
        ? deviceEntry.serverRevision ?? draft.revision
        : draft.revision;
      const isCurrent = () => draftEditVersionRef.current === editVersion && selectedGuidRef.current === selectedAtStart
        && activeOfflineUserRef.current === offlineUserId && (!stagedDeviceOrder
          || findDeviceDraftEntry(stagedDeviceOrder.guid, clientOrderId)?.clientRevision === stagedDeviceOrder.clientRevision);
      const saveToApi = async (revision: number) => {
        if (!payload) throw new Error('Нет данных для сохранения заказа.');
        if (clientOrderId && !clientOrderId.startsWith('legacy-server:')) {
          return putClientOrderByClientId(clientOrderId, payload, {
            clientRevision,
            intent,
            ...(intent === 'SUBMIT' ? { offlineReview: payload.offlineReview } : {}),
          });
        }
        if (!updateTargetGuid) {
          if (clientOrderId?.startsWith('legacy-server:')) throw new Error('Не найден исходный серверный заказ. Копия сохранена на телефоне.');
          return createClientOrder(payload);
        }
        try { return await updateClientOrder(updateTargetGuid, { ...payload, revision }); }
        catch (error) {
          if (!isRecoverableLegacySaveError(error)) throw error;
        }
        return runLegacyOrderOperation({ guid: updateTargetGuid, revision, userId: Number(offlineUserId),
          intent: 'SAVE', payload }, {
          read: guid => getClientOrder(guid, { expectedUserId: Number(offlineUserId) }), update: updateClientOrder,
          submit: () => { throw new Error('Сохранение не разрешает отправку.'); },
          checkpoint: async () => {},
          isCurrent,
        });
      };

      let verifiedServerRevision: number | null | undefined;
      if (localOnly && intent === 'SUBMIT' && clientOrderId && needsAmendmentReview(deviceEntry?.order ?? selectedOrder)) {
        // Save new edits BEFORE any network/confirmation; SAVE never enters the outbox.
        if (!legacyConflict || dirtyRef.current) {
          await saveDraftOnDevice(payload, null, { clientOrderId, clientRevision, intent: 'SAVE' });
        }
        const reviewingEntry = findDeviceDraftEntry(draft.guid, clientOrderId);
        const prepared = reviewingEntry && await prepareOrderForQueue(reviewingEntry, payload, clientRevision, offlineUserId, true);
        if (!prepared || !isCurrent()
          || findDeviceDraftEntry(draft.guid, clientOrderId) !== reviewingEntry) return null;
        payload = prepared.payload;
        verifiedServerRevision = prepared.serverRevision;
      }

      // Persist the exact operation before sending it. If the server commits but
      // the response is lost, every retry carries the same client identity.
      if (clientOrderId) {
        stagedDeviceOrder = await saveDraftOnDevice(payload, null, { clientOrderId, clientRevision, intent, serverRevision: verifiedServerRevision });
      }

      // Local save/queue is complete after SQLite commits. Never reopen the
      // editor here: that reloads prices/defaults and normalizes partial input.
      if (localOnly || !getServerStatus().isReachable) {
        if (options?.serverOnly) throw new Error('Соединение с сервером прервано. Черновик сохранён на устройстве, ссылка не создана.');
        const localOrder = stagedDeviceOrder ?? await saveDraftOnDevice(payload, null, {
          intent, clientRevision: clientRevision || Math.max(1, draft.clientRevision + 1),
        });
        if (draftEditVersionRef.current !== editVersion || selectedGuidRef.current !== selectedAtStart) {
          applySavedOrderToList(localOrder);
          return null;
        }
        selectedGuidRef.current = localOrder.guid;
        documentStartedRef.current = true;
        setSelectedGuid(localOrder.guid);
        setSelectedOrder(localOrder);
        mergeSavedOrderIntoDraft(localOrder);
        setDocumentStarted(true);
        setError(null);
        dirtyRef.current = false;
        setDirty(false);
        setLastSavedAt(new Date().toISOString());
        setAutosaveState('saved');
        if (!autosave) addMonitoringBreadcrumb(intent === 'SUBMIT' ? 'order.queued_locally' : 'order.saved_locally');
        return localOrder;
      }

      if (!isCurrent()) return null;
      let order: ClientOrder;
      const canReviewLegacySave = intent === 'SAVE' && !autosave && clientOrderId?.startsWith('legacy-server:')
        && !submittedVersionOf(deviceEntry?.order ?? selectedOrder);
      const reviewAndSave = async () => {
        const prepared = await reviewLegacyDraft(clientOrderId!, payload!, clientRevision, offlineUserId, 'SAVE');
        if (!prepared || !isCurrent()) return null;
        payload = prepared.payload;
        return prepared.matchingOrder ?? saveToApi(prepared.serverRevision);
      };
      try {
        const saved = canReviewLegacySave && legacyConflict ? await reviewAndSave() : await saveToApi(initialRevision);
        if (!saved) return null;
        order = saved;
      } catch (e) {
        if (canReviewLegacySave && !legacyConflict && isLegacyDraftConflict(e as ClientOrder['submissionErrorDetails'])) {
          const saved = await reviewAndSave();
          if (!saved) return null;
          order = saved;
        } else {
          const review = orderChangeReview(e);
          if (!review || options?.reason === 'autosave') throw e;
          const accepted = await confirmOrderChange(review);
          if (!accepted || !isCurrent()) throw e;
          payload.integrity = { baseContentToken: review.baseContentToken, confirmationToken: review.confirmationToken };
          if (clientOrderId) {
            stagedDeviceOrder = await saveDraftOnDevice(payload, null, { clientOrderId, clientRevision, intent });
          }
          order = await saveToApi(initialRevision);
        }
      }

      if (activeOfflineUserRef.current !== offlineUserId) return null;
      if (options?.serverOnly) {
        const confirmed = order && order.origin !== 'device' && !!order.guid && !isDeviceDraftGuid(order.guid)
          && order.createdByUser?.id === Number(offlineUserId)
          && (clientOrderId && !clientOrderId.startsWith('legacy-server:')
            ? isReconciledOrderOperation(order, { clientOrderId, clientRevision, intent: 'SAVE' })
              && (!updateTargetGuid || order.guid === updateTargetGuid)
            : legacyOrderMatches({ guid: updateTargetGuid || order.guid, userId: Number(offlineUserId), payload }, order));
        if (!confirmed) throw new Error('Сервер не подтвердил актуальную версию заказа. Локальная копия сохранена, ссылка не создана.');
      }

      if (draftEditVersionRef.current !== editVersion || selectedGuidRef.current !== selectedAtStart) {
        await replaceDeviceDraftEntries(deviceDraftEntriesRef.current.filter(entry =>
          !(entry.clientOrderId === clientOrderId && entry.clientRevision === clientRevision)));
        applySavedOrderToList(order);
        // Keep newer unsaved edits and their original base token. Never silently rebase.
        return null;
      }

      await removeDeviceDraftEntry(
        draft.guid || stagedDeviceOrder?.guid,
        clientRevision || undefined
      );
      if (activeOfflineUserRef.current !== offlineUserId) return null;
      // A different mounted workspace may have persisted a newer revision while
      // the conditional SQLite removal was in flight. Do not publish its predecessor.
      if (options?.serverOnly && clientOrderId) {
        const persisted = await readStoredDeviceDrafts(deviceDraftsStorageKey, offlineUserId, [clientOrderId]);
        if (activeOfflineUserRef.current !== offlineUserId
          || persisted.some(entry => entry.clientOrderId === clientOrderId)) return null;
      }
      if (options?.serverOnly && (draftEditVersionRef.current !== editVersion
        || selectedGuidRef.current !== selectedAtStart || findDeviceDraftEntry(draft.guid || stagedDeviceOrder?.guid, clientOrderId))) return null;
      const savedDeliveryAddressGuid = order.deliveryAddress?.guid ?? null;
      const requestedDeliveryAddressGuid = payload.deliveryAddressGuid ?? null;
      const selectedDeliveryAddressForSave =
        requestedDeliveryAddressGuid && selections.deliveryAddress?.guid === requestedDeliveryAddressGuid
          ? selections.deliveryAddress
          : null;
      const preservedDeliveryAddress =
        requestedDeliveryAddressGuid && selectedDeliveryAddressForSave && savedDeliveryAddressGuid !== requestedDeliveryAddressGuid
          ? selectedDeliveryAddressForSave
          : null;
      selectedGuidRef.current = order.guid;
      documentStartedRef.current = true;
      setSelectedGuid(order.guid);
      setSelectedOrder(order);
      mergeSavedOrderIntoDraft(order, { preservedDeliveryAddressGuid: preservedDeliveryAddress?.guid ?? null });
      setDocumentStarted(true);
      setSelections({
        organization: order.organization || selections.organization,
        counterparty: order.counterparty || selections.counterparty,
        agreement: order.agreement || selections.agreement,
        contract: order.contract || selections.contract,
        warehouse: order.warehouse || selections.warehouse,
        deliveryAddress: preservedDeliveryAddress || order.deliveryAddress || selections.deliveryAddress,
      });
      setError(null);
      setDirty(false);
      setLastSavedAt(new Date().toISOString());
      setAutosaveState('saved');
      applySavedOrderToList(order);
      if (!autosave) addMonitoringBreadcrumb(intent === 'SUBMIT' ? 'order.submit_accepted' : 'order.save_completed');
      return order;
    } catch (e: any) {
      if (activeOfflineUserRef.current !== offlineUserId) return null;
      if (!options?.serverOnly && payload && isNetworkUnavailableError(e)
        && (options?.intent !== 'SUBMIT' || !needsAmendmentReview(deviceEntry?.order ?? selectedOrder) || stagedDeviceOrder)) {
        try {
          let localOrder = stagedDeviceOrder ?? await saveDraftOnDevice(payload, null, { intent: options?.intent ?? 'SAVE' });
          if (options?.intent === 'SUBMIT') {
            const message = userErrorMessage(e, 'Результат отправки пока неизвестен.');
            const entry = findDeviceDraftEntry(localOrder.guid);
            if (entry) {
              const failed = withOfflineDraftFailure(entry, e, message);
              await replaceDeviceDraftEntries(deviceDraftEntriesRef.current.map(item => isSameOrderOperation(item, entry) ? failed : item));
              localOrder = failed.order;
            }
          }
          if (draftEditVersionRef.current !== editVersion || selectedGuidRef.current !== selectedAtStart) {
            applySavedOrderToList(localOrder);
            return null;
          }
          applyOrderDetail(localOrder);
          setError(null);
          setDirty(false);
          setLastSavedAt(new Date().toISOString());
          setAutosaveState('saved');
          return localOrder;
        } catch (storageError) {
          e = storageError;
        }
      }
      if (stagedDeviceOrder) {
        const stagedEntry = findDeviceDraftEntry(stagedDeviceOrder.guid);
        if (stagedEntry && stagedEntry.clientRevision === stagedDeviceOrder.clientRevision) {
          const message = userErrorMessage(e, 'Не удалось проверить и отправить заказ.');
          try {
            await replaceDeviceDraftEntries(deviceDraftEntriesRef.current.map((entry) => (
              isSameOrderOperation(entry, stagedEntry) ? withOfflineDraftFailure(entry, e, message) : entry
            )));
            if (draftEditVersionRef.current === editVersion && selectedGuidRef.current === selectedAtStart) {
              setSelectedOrder(current => current ? { ...current,
                submissionErrorDetails: deviceDraftEntriesRef.current.find(entry => isSameOrderOperation(entry, stagedEntry))?.order.submissionErrorDetails
                  ?? current.submissionErrorDetails,
                draftReview: reviewFromError(e, payload?.warehouseGuid) ?? current.draftReview } : current);
            }
          } catch (storageError) {
            e = storageError;
          }
        }
      }
      failedAutosaveVersionRef.current = editVersion;
      if (!autosave) addMonitoringBreadcrumb('order.save_failed');
      const message = userErrorMessage(e, 'Не удалось сохранить заказ. Проверьте данные и повторите попытку.');
      setError(message);
      setAutosaveError(message);
      setAutosaveState('error');
      return null;
    } finally {
      foregroundSaveRef.current = false;
      if (!autosave) setSaving(false);
    }
  }, [
    applyOrderDetail,
    applySavedOrderToList,
    appliedDraftEditVersion,
    draft,
    findDeviceDraftEntry,
    mergeServerRevisionIntoOpenDraft,
    mergeSavedOrderIntoDraft,
    readOnly,
    verificationRequired,
    selectedCanonicalOrder,
    removeDeviceDraftEntry,
    replaceDeviceDraftEntries,
    saveDraftOnDevice,
    selectedOrder?.clientRevision,
    selectedOrder,
    selections,
    serverStatus.isReachable,
    deviceDraftsHydrated,
    deviceDraftsStorageKey,
    offlineUserId,
  ]);


  /** Publish only a server-confirmed SAVE of the exact document chosen for sharing. */
  const prepareOrderForSharing = React.useCallback(async (guid?: string): Promise<ClientOrder | null> => {
    const fail = (message: string): never => { throw new Error(message); };
    if (guid !== undefined && !guid.trim()) return fail('Не выбран заказ для создания ссылки.');
    if (activeOfflineUserRef.current !== offlineUserId || offlineUserId === 'anonymous') {
      return fail('Пользователь изменён. Откройте список заказов заново.');
    }
    if (!deviceDraftsHydrated) return fail('Дождитесь загрузки черновиков перед созданием ссылки.');
    if (!getServerStatus().isReachable) return fail('Для создания ссылки нужно подключение к серверу.');
    if (mutationLocked || loadingDetail || foregroundSaveRef.current || deviceDraftSyncingRef.current
      || submitActionInFlightRef.current) return fail('Дождитесь завершения текущей операции с заказом.');
    const targetGuid = guid ?? selectedGuidRef.current ?? draft.guid;
    const entry = findDeviceDraftEntry(targetGuid, guid === undefined ? draft.clientOrderId : undefined);
    if (entry?.intent === 'SUBMIT') return fail('Заказ уже поставлен в очередь. Дождитесь завершения отправки перед созданием ссылки.');
    const isEditorTarget = guid === undefined || targetGuid === selectedGuidRef.current
      || !!entry && (entry.order.guid === selectedGuidRef.current || entry.serverGuid === selectedGuidRef.current);
    const userIsCurrent = () => activeOfflineUserRef.current === offlineUserId;
    if (isEditorTarget) {
      if (appliedDraftEditVersion !== draftEditVersionRef.current || selectedGuid !== selectedGuidRef.current) {
        return fail('Заказ изменён. Повторите создание ссылки.');
      }
      if (entry || dirtyRef.current || !selectedOrder?.guid || selectedOrder.origin === 'device'
        || isDeviceDraftGuid(selectedOrder.guid)) {
        const editVersion = draftEditVersionRef.current;
        const saved = await saveDraft({ reason: 'manual', intent: 'SAVE', serverOnly: true });
        if (!userIsCurrent() || draftEditVersionRef.current !== editVersion) return null;
        return saved?.origin !== 'device' ? saved : null;
      }
      return selectedOrder;
    }
    if (!targetGuid || isDeviceDraftGuid(targetGuid) && !entry) return fail('Не найден локальный черновик. Откройте заказ заново.');
    if (!entry) {
      const listed = apiOrdersRef.current.find(order => order.guid === targetGuid);
      if (listed?.origin === 'device') return fail('Не удалось прочитать локальные изменения. Откройте заказ заново.');
      return listed ?? { guid: targetGuid } as ClientOrder;
    }

    // A list action must never save the unrelated editor. Use the durable full
    // payload and its existing revision, so retries after a lost ACK are idempotent.
    const selectedAtStart = selectedGuidRef.current;
    const editVersion = draftEditVersionRef.current;
    const isCurrent = () => {
      const current = findDeviceDraftEntry(entry.order.guid, entry.clientOrderId);
      return userIsCurrent() && selectedGuidRef.current === selectedAtStart
        && draftEditVersionRef.current === editVersion && !!current && isSameOrderOperation(current, entry);
    };
    foregroundSaveRef.current = true;
    setSaving(true);
    try {
      let saved: ClientOrder;
      if (entry.clientOrderId.startsWith('legacy-server:')) {
        if (!entry.serverGuid) return fail('Не найден исходный серверный заказ. Откройте черновик.');
        saved = await runLegacyOrderOperation({ guid: entry.serverGuid, revision: entry.serverRevision ?? entry.order.revision,
          userId: Number(offlineUserId), intent: 'SAVE', payload: entry.payload }, {
          read: getClientOrder, update: updateClientOrder,
          submit: () => { throw new Error('Создание ссылки не разрешает отправку в 1С.'); },
          checkpoint: async () => {}, isCurrent,
        });
      } else {
        saved = await putClientOrderByClientId(entry.clientOrderId, entry.payload,
          { clientRevision: entry.clientRevision, intent: 'SAVE' });
      }
      if (!isCurrent()) return fail('Заказ или пользователь изменён. Повторите создание ссылки.');
      const expectedGuid = entry.serverGuid ?? (!isDeviceDraftGuid(entry.order.guid) ? entry.order.guid : null);
      const confirmed = saved && saved.origin !== 'device' && !!saved.guid && !isDeviceDraftGuid(saved.guid)
        && saved.createdByUser?.id === Number(offlineUserId)
        && (!expectedGuid || saved.guid === expectedGuid)
        && (entry.clientOrderId.startsWith('legacy-server:')
          ? legacyOrderMatches({ guid: entry.serverGuid!, userId: Number(offlineUserId), payload: entry.payload }, saved)
          : isReconciledOrderOperation(saved, entry));
      if (!confirmed) return fail('Сервер не подтвердил актуальную версию заказа. Локальная копия сохранена, ссылка не создана.');
      await removeDeviceDraftEntry(entry.order.guid, entry.clientRevision);
      const persisted = userIsCurrent() ? await readStoredDeviceDrafts(deviceDraftsStorageKey, offlineUserId, [entry.clientOrderId]) : [];
      if (!userIsCurrent() || persisted.some(current => current.clientOrderId === entry.clientOrderId)
        || selectedGuidRef.current !== selectedAtStart || draftEditVersionRef.current !== editVersion
        || findDeviceDraftEntry(entry.order.guid, entry.clientOrderId)) return null;
      applySavedOrderToList(saved);
      return saved;
    } finally {
      foregroundSaveRef.current = false;
      setSaving(false);
    }
  }, [appliedDraftEditVersion, applySavedOrderToList, deviceDraftsHydrated, deviceDraftsStorageKey, draft.clientOrderId, draft.guid,
    findDeviceDraftEntry, loadingDetail, mutationLocked, offlineUserId, removeDeviceDraftEntry, saveDraft,
    selectedGuid, selectedOrder]);

  React.useEffect(() => {
    if (!dirty || readOnly || saving || submitting) return undefined;
    if (failedAutosaveVersionRef.current === draftEditVersionRef.current) return undefined;
    const isLocalDocument = !draft.guid || !!findDeviceDraftEntry(draft.guid, draft.clientOrderId) || !serverStatus.isReachable;
    if (!isLocalDocument) return undefined;
    const timer = setTimeout(() => {
      // Recovery persistence is local even when online. It must not create an
      // API/1C order or submit an incomplete draft without an explicit action.
      void saveDraft({ silent: true, reason: 'autosave', localOnly: true });
    }, 400);
    return () => clearTimeout(timer);
  }, [verificationRequired, dirty, draft.guid, findDeviceDraftEntry, readOnly, saveDraft, saving, serverStatus.isReachable, submitting]);

  React.useEffect(() => {
    if (Platform.OS === 'web' || typeof AppState?.addEventListener !== 'function') return undefined;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' || !dirtyRef.current || readOnly) return;
      void saveDraft({ silent: true, reason: 'autosave', localOnly: true });
    });
    return () => subscription.remove();
  }, [readOnly, saveDraft]);
  const savedOnDevice = React.useMemo(() => deviceDraftEntries.some(entry =>
    (draft.clientOrderId && entry.clientOrderId === draft.clientOrderId)
    || (draft.guid && (entry.order.guid === draft.guid || entry.serverGuid === draft.guid))),
  [deviceDraftEntries, draft.clientOrderId, draft.guid]);
  useDraftAutosave({
    userId: offlineUserId,
    orderId: draft.clientOrderId || draft.guid,
    version: appliedDraftEditVersion,
    enabled: dirty && !readOnly && !saving && !submitting && !syncingDeviceDrafts && deviceDraftsHydrated,
    local: verificationRequired || savedOnDevice || !serverStatus.isReachable,
    save: saveDraft,
  });

  const saveAndResubmitQueuedDraft = React.useCallback(async () => {
    const saved = await saveDraft({ silent: true, reason: 'manual' });
    if (!saved) return false;
    if (!selectedOrderQueued && !selectedOrderSynced) return true;
    if ((saved as any).origin === 'device' || findDeviceDraftEntry(saved.guid)) return true;
    try {
      setSubmitting(true);
      const order = await submitClientOrder(saved.guid, saved.revision);
      applySavedOrderToList(order);
      applyOrderDetail(order);
      void loadOrders('reset');
      setError(null);
      return true;
    } catch (e: any) {
      const message = isNetworkUnavailableError(e)
        ? 'Не удалось переотправить заказ: нет связи или сервер не ответил. Документ сохранен, повторите отправку позже.'
        : userErrorMessage(e, 'Не удалось переотправить заказ.');
      setError(message);
      return false;
    } finally {
      setSubmitting(false);
    }
  }, [applyOrderDetail, applySavedOrderToList, findDeviceDraftEntry, loadOrders, mergeServerRevisionIntoOpenDraft, saveDraft, selectedOrderQueued, selectedOrderSynced]);

  React.useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [dirty, readOnly]);

  const confirmDiscardIfNeeded = React.useCallback(async () => {
    if (!dirty) return true;
    let decision: DiscardDecision;
    if (confirmDiscard) {
      const result = await confirmDiscard({
        draftMode,
        hasPersistedDraft: !!draft.guid,
        blockingMessage: validation.blockingMessage,
      });
      decision = typeof result === 'boolean' ? (result ? 'discard' : 'cancel') : result;
    } else if (Platform.OS === 'web' && typeof window !== 'undefined') {
      decision = window.confirm('Выйти из документа? Несохраненные изменения будут потеряны.') ? 'discard' : 'cancel';
    } else {
      decision = await new Promise<DiscardDecision>((resolve) => {
        Alert.alert('Выйти из документа?', 'Несохраненные изменения будут потеряны.', [
          { text: 'Остаться', style: 'cancel', onPress: () => resolve('cancel') },
          { text: 'Выйти', style: 'destructive', onPress: () => resolve('discard') },
        ]);
      });
    }
    if (decision === 'cancel' || activeOfflineUserRef.current !== offlineUserId) return false;
    if (decision === 'save') {
      return selectedOrderQueued || selectedOrderSynced
        ? saveAndResubmitQueuedDraft()
        : !!(await saveDraft({ reason: 'manual' }));
    }
    if (selectedOrder) {
      const nextDraft = normalizeDraftOrder(orderToDraft(selectedOrder));
      contextRefreshSignatureRef.current = buildPricingContextSignature(nextDraft);
      setDraft(nextDraft);
      setSelections({
        organization: selectedOrder.organization || null,
        counterparty: selectedOrder.counterparty || null,
        agreement: selectedOrder.agreement || null,
        contract: selectedOrder.contract || null,
        warehouse: selectedOrder.warehouse || null,
        deliveryAddress: selectedOrder.deliveryAddress || null,
      });
      setDirty(false);
      setError(null);
    } else {
      resetDraftToBase();
    }
    return true;
  }, [confirmDiscard, dirty, draft.guid, draftMode, offlineUserId, readOnly, resetDraftToBase, saveAndResubmitQueuedDraft, saveDraft, selectedOrder, selectedOrderQueued, selectedOrderSynced, validation.blockingMessage]);

  const selectOrder = React.useCallback(async (guid: string) => {
    addMonitoringBreadcrumb('order.open');
    if (guid === selectedGuid && selectedOrder?.guid === guid) {
      if (!mobileWorkspace || dirtyRef.current || !getServerStatus().isReachable) return true;
      const body = verifiedBody.current;
      if (body && body.profile === auth?.profile && body.row.guid === guid && selectedOrder.readOnly
        && !selectedOrder.readConflict && !selectedOrder.readState?.verificationRequired && !selectedOrder.readState?.stale
        && !selectedOrder.readState?.refreshPending && selectedOrder.revision === body.row.revision
        && Date.now() >= body.checkedAt && Date.now() - body.checkedAt < RETURN_REVALIDATION_MS
        && apiOrdersRef.current.includes(body.row) && !findDeviceDraftEntry(guid)) return true;
    }
    if (dirtyRef.current && !await confirmDiscardIfNeeded()) return false;
    if (activeOfflineUserRef.current !== offlineUserId) return false;
    defaultsRequestIdRef.current += 1; readControllers.current.defaults?.abort();
    defaultsTouchedRef.current.clear(); setDefaultsReadState(null);
    setDefaultsRefreshStatus('idle'); setLoadingDefaults(false);
    selectedGuidRef.current = guid;
    const order = await loadDetail(guid);
    if (!order) {
      if (selectedGuidRef.current === guid) selectedGuidRef.current = selectedGuid;
      return false;
    }
    return true;
  }, [readControllers, auth?.profile, confirmDiscardIfNeeded, findDeviceDraftEntry, loadDetail, mobileWorkspace, offlineUserId, selectedGuid, selectedOrder]);

  const createNewOrder = React.useCallback(async (onReady?: () => void) => {
    addMonitoringBreadcrumb('order.create');
    if (dirtyRef.current && !await confirmDiscardIfNeeded()) return false;
    if (activeOfflineUserRef.current !== offlineUserId) return false;
    // Settings hydrate when the workspace mounts. Share the latest local
    // preference with other mounted workspaces and keep disk off the tap path.
    const local = getLocalOrderSettingsSnapshot(offlineUserId);
    const base = local.settings ?? settingsRef.current;
    resetDraftToBase(base ? applyLocalOrderOrganization(base, local.preference) : null);
    documentStartedRef.current = true;
    setDocumentStarted(true);
    // On mobile, commit navigation in the same batch as the local draft.
    onReady?.();
    return true;
  }, [confirmDiscardIfNeeded, offlineUserId, resetDraftToBase]);

  const resetPairDependentDraft = React.useCallback((patch: Partial<DraftOrder>) => {
    enumOptionsRequestIdRef.current += 1;
    defaultsRequestIdRef.current += 1;
    readControllers.current.enums?.abort(); readControllers.current.defaults?.abort();
    setLoadingDefaults(false);
    const previous = defaultsViewRef.current.draft;
    const keepEarlyPrice = (!previous.organizationGuid || !previous.counterpartyGuid) && !!previous.priceTypeGuid;
    setDefaultsRefreshStatus('idle'); setDefaultsReadState(null); defaultsTouchedRef.current.clear();
    if (keepEarlyPrice) {
      defaultsTouchedRef.current.add('priceTypeGuid');
      defaultsTouchedRef.current.add('priceTypeName');
    }
    patchDraft((prev) => ({
      ...prev,
      ...patch,
      agreementGuid: '',
      contractGuid: '',
      warehouseGuid: '',
      deliveryAddressGuid: '',
      priceTypeGuid: keepEarlyPrice ? prev.priceTypeGuid : null,
      priceTypeName: keepEarlyPrice ? prev.priceTypeName : null,
      paymentForm: null,
      deliveryMethod: null,
      invoiceRequested: false,
      items: prev.items.map((item) => (
        hasManualPrice(item)
          ? item
          : { ...item, priceTypeGuid: null, priceTypeName: null, basePrice: null }
      )),
    }));
    setSelections((prev) => ({
      ...prev,
      agreement: null,
      contract: null,
      warehouse: null,
      deliveryAddress: null,
    }));
    setPaymentFormOptions([]);
    setDeliveryMethodOptions([]);
  }, [readControllers, patchDraft]);

  const resolveEntityOrganization = React.useCallback((
    entity?: { organizationGuid?: string | null; organization?: ClientOrderOrganization | null } | null
  ): ClientOrderOrganization | null => {
    const guid = entity?.organization?.guid || entity?.organizationGuid || '';
    if (!guid) return null;
    return (
      settingsRef.current?.organizations?.find((item) => item.guid === guid) ||
      (entity?.organization?.name
        ? {
            guid,
            name: entity.organization.name,
            code: entity.organization.code ?? null,
            isActive: entity.organization.isActive ?? true,
          }
        : { guid, name: guid, code: null, isActive: true })
    );
  }, []);

  const setOrganization = React.useCallback(async (organization: ClientOrderOrganization | null) => {
    const counterpartyGuid = draft.counterpartyGuid;
    resetPairDependentDraft({ organizationGuid: organization?.guid || '' });
    setSelections((prev) => ({ ...prev, organization }));
    void saveUserSettings({ preferredOrganizationGuid: organization?.guid || null }, organization);
    if (organization?.guid && counterpartyGuid) {
      await applyResolvedDefaults(organization.guid, counterpartyGuid);
    }
  }, [applyResolvedDefaults, draft.counterpartyGuid, resetPairDependentDraft, saveUserSettings]);

  const setCounterparty = React.useCallback(async (counterparty: ClientOrderCounterpartyOption | null,
    address?: ClientOrderDeliveryAddressOption) => {
    if (address && (!counterparty?.guid || !address.guid ||
      (address.counterpartyGuid && address.counterpartyGuid !== counterparty.guid))) return;
    const keepTerms = !!address && counterparty?.guid === defaultsViewRef.current.draft.counterpartyGuid;
    if (!keepTerms) resetPairDependentDraft({ counterpartyGuid: counterparty?.guid || '' });
    if (address) {
      deliveryAddressManualVersionRef.current += 1;
      // Mark both as manual before even a synchronous cached defaults response.
      patchDraft({ deliveryAddressGuid: address.guid!, deliveryMethod: 'ДоКлиента' });
    }
    setSelections(prev => ({
      ...prev,
      counterparty: keepTerms ? prev.counterparty || counterparty : counterparty,
      ...(address ? {deliveryAddress:address} : {}),
    }));
    if (!keepTerms && counterparty?.guid && draft.organizationGuid) {
      await applyResolvedDefaults(draft.organizationGuid, counterparty.guid);
    }
  }, [applyResolvedDefaults, draft.organizationGuid, resetPairDependentDraft, patchDraft]);

  const searchCounterparties = React.useCallback(async (params?: Parameters<typeof searchClientOrderCounterparties>[0], readOptions?: Parameters<typeof searchClientOrderCounterparties>[1]) => {
    const filter = (page: Awaited<ReturnType<typeof searchClientOrderCounterparties>>) =>
      visibleCustomers(page, addressPreferences.isHidden, params?.offset, params?.limit);
    const page = await searchClientOrderCounterparties({
      ...(params?.search?.trim() && !params.debtStatus ? {searchMode:'counterparties' as const} : {}),
      ...(params || {}),
      organizationGuid: params?.organizationGuid || draft.organizationGuid || undefined,
    }, readOptions?.onRefresh ? {...readOptions,onRefresh:fresh=>readOptions.onRefresh?.(filter(fresh))} : readOptions);
    return filter(page);
  }, [draft.organizationGuid,addressPreferences.isHidden]);

  const setAgreement = React.useCallback(async (agreement: ClientOrderAgreementOption | null) => {
    agreement = agreement ? sanitizeAgreementSuggestions(agreement) : null;
    const organization = resolveEntityOrganization(agreement);
    for (const field of ['agreementGuid', 'contractGuid', 'warehouseGuid', 'priceTypeGuid', 'priceTypeName']) defaultsTouchedRef.current.add(field);
    patchDraft((prev) => applyAgreementSuggestions(prev, agreement));
    setSelections((prev) => ({
      ...prev,
      organization: organization ?? prev.organization,
      agreement,
      contract: prev.contract || agreement?.contract || null,
      warehouse: agreement?.warehouse || prev.warehouse,
    }));
  }, [patchDraft, resolveEntityOrganization]);

  const setContract = React.useCallback(async (contract: ClientOrderContractOption | null) => {
    const organization = resolveEntityOrganization(contract);
    defaultsTouchedRef.current.add('contractGuid');
    patchDraft({ contractGuid: contract?.guid || '' });
    setSelections((prev) => ({ ...prev, organization: organization ?? prev.organization, contract }));
  }, [patchDraft, resolveEntityOrganization]);

  const setWarehouse = React.useCallback((warehouse: ClientOrderWarehouseOption | null) => {
    patchDraft({ warehouseGuid: warehouse?.guid || '' });
    setSelections((prev) => ({ ...prev, warehouse }));
  }, [patchDraft]);

  const setDeliveryAddress = React.useCallback((deliveryAddress: ClientOrderDeliveryAddressOption | null) => {
    deliveryAddressManualVersionRef.current += 1;
    patchDraft({ deliveryAddressGuid: deliveryAddress?.guid || '' });
    setSelections((prev) => ({ ...prev, deliveryAddress }));
  }, [patchDraft]);

  const setDeliveryMethod = React.useCallback((value: string | null) => {
    const deliveryMethod = normalizeClientOrderDeliveryMethod(value);
    if (deliveryMethod === 'Самовывоз') {
      deliveryAddressManualVersionRef.current += 1;
      patchDraft({ deliveryMethod, deliveryAddressGuid: '' });
      setSelections(previous => ({ ...previous, deliveryAddress: null }));
    } else {
      patchDraft({ deliveryMethod });
    }
  }, [patchDraft]);


  const refreshSelectedDeliveryAddress = React.useCallback((address: ClientOrderDeliveryAddressOption | null) => {
    if ((address?.guid || '') !== draft.deliveryAddressGuid) {
      setDeliveryAddress(address);
      return;
    }
    deliveryAddressManualVersionRef.current += 1;
    setSelections(previous => ({ ...previous, deliveryAddress: address }));
  }, [draft.deliveryAddressGuid, setDeliveryAddress]);

  const refreshItemPricing = React.useCallback(async (requestedItem: DraftItem, priceType: ClientOrderPriceTypeOption | null) => {
    if (!draft.counterpartyGuid) return;
    const sourceDraft = defaultsViewRef.current.draft;
    const signature = buildPricingContextSignature(sourceDraft);
    const request = Symbol();
    const read = productReadOptions();
    const requests = linePricingRequests.current;
    requests.set(requestedItem.key, request);
    const currentLine = () => {
      const current = defaultsViewRef.current.draft;
      if (read.signal.aborted || requests.get(requestedItem.key) !== request || activeOfflineUserRef.current !== offlineUserId
        || current.guid !== sourceDraft.guid || buildPricingContextSignature(current) !== signature) return undefined;
      const line = current.items.find((entry) => entry.key === requestedItem.key);
      if (!line || line.lineGuid !== requestedItem.lineGuid || line.productGuid !== requestedItem.productGuid
        || line.isCancelled || hasManualPrice(line) || (line.priceTypeGuid || null) !== (priceType?.guid || null)
        || (line.packageGuid || null) !== (requestedItem.packageGuid || null)) return undefined;
      return line;
    };
    try {
      const products = await getClientOrderProductsBatch({
        productGuids: [requestedItem.productGuid],
        organizationGuid: draft.organizationGuid || undefined,
        counterpartyGuid: draft.counterpartyGuid,
        agreementGuid: draft.agreementGuid || undefined,
        warehouseGuid: draft.warehouseGuid || undefined,
        priceTypeGuid: priceType?.guid || undefined,
      }, read);
      const item = currentLine();
      if (!item) return;
      const product = products.find((next) => next.guid === item.productGuid);
      if (!product) return;
      const packages = mergeDraftPackagesForProduct(product, item.packages, item.baseUnit);
      const hasProductPackages = Array.isArray(product.packages);
      setItemPatch(item.key, {
        packageGuid: normalizePackageGuid(item.packageGuid, packages),
        basePrice: product.basePrice ?? null,
        receiptPrice: product.receiptPrice ?? item.receiptPrice ?? null,
        currency: DEFAULT_ORDER_CURRENCY,
        priceTypeGuid: priceType?.guid ?? product.priceType?.guid ?? null,
        priceTypeName: priceType?.name ?? product.priceType?.name ?? null,
        baseUnit: product.baseUnit ?? item.baseUnit ?? null,
        productWeight: product.weight ?? item.productWeight ?? null,
        weightUnit: product.weightUnit ?? item.weightUnit ?? null,
        stock: product.stock ?? item.stock ?? null,
        packages: hasProductPackages ? packages : item.packages,
        packagesLoaded: hasProductPackages ? true : item.packagesLoaded,
        imageThumbUrl: product.imageThumbUrl ?? item.imageThumbUrl ?? null,
        imagePreviewUrl: product.imagePreviewUrl ?? item.imagePreviewUrl ?? null,
        imageHash: product.imageHash ?? item.imageHash ?? null,
        images: product.images ?? item.images ?? [],
      });
    } catch {
      const item = currentLine();
      if (!item) return;
      setItemPatch(item.key, {
        priceTypeGuid: priceType?.guid || null,
        priceTypeName: priceType?.name || null,
        basePrice: null,
      });
    } finally {
      if (requests.get(requestedItem.key) === request) requests.delete(requestedItem.key);
    }
  }, [offlineUserId, draft.agreementGuid, draft.counterpartyGuid, draft.organizationGuid, draft.warehouseGuid, productReadOptions, setItemPatch]);

  const refreshItemsPricing = React.useCallback(async (
    items: DraftItem[],
    options?: { priceType?: ClientOrderPriceTypeOption | null }
  ) => {
    if (!draft.counterpartyGuid || !items.length) return;
    const request = Symbol();
    const requests = linePricingRequests.current;
    const source = defaultsViewRef.current.draft;
    const requestedKeys = new Set(items.map(line => line.key));
    const requested = new Map(source.items.filter(line => requestedKeys.has(line.key)).map(line => [line.key, line]));
    for (const key of requested.keys()) requests.set(key, request);
    const matchesRequest = (line: DraftItem) => {
      const original = requested.get(line.key);
      return original && original.lineGuid === line.lineGuid && original.productGuid === line.productGuid
        && original.priceTypeGuid === line.priceTypeGuid && original.basePrice === line.basePrice
        && original.manualPrice === line.manualPrice && !line.isCancelled;
    };
    const hasPriceTypeOverride = !!options && Object.prototype.hasOwnProperty.call(options, 'priceType');
    const signature = buildPricingContextSignature(source);
    const read = productReadOptions();
    const byLine = await readOrderLineProducts(source, [...requested.values()], {...options, ...read});
    if (read.signal.aborted) return;
    for (const key of requested.keys()) {
      if (requests.get(key) === request) requests.delete(key);
      else requested.delete(key);
    }
    if (!requested.size || activeOfflineUserRef.current !== offlineUserId) return;
    setDraft((prev) => {
      if (read.signal.aborted || prev.guid !== source.guid || buildPricingContextSignature(prev) !== signature) return prev;
      let changed = false;
      const nextItems = prev.items.map((item) => {
        if (!matchesRequest(item)) return item;
        const product = byLine.get(item.key);
        if (!product) {
          if (product !== null || hasManualPrice(item) || item.basePrice === null) return item;
          changed = true;
          return {...item, basePrice: null};
        }
        const targetPriceTypeGuid = hasPriceTypeOverride ? options?.priceType?.guid : item.priceTypeGuid ?? source.priceTypeGuid;
        const targetPriceTypeName = hasPriceTypeOverride ? options?.priceType?.name : item.priceTypeName ?? source.priceTypeName;
        const isManualPrice = hasManualPrice(item);
        const packages = mergeDraftPackagesForProduct(product, item.packages, item.baseUnit);
        const hasProductPackages = Array.isArray(product.packages);
        const next = {
          ...item,
          packageGuid: normalizePackageGuid(item.packageGuid, packages),
          basePrice: isManualPrice ? item.basePrice : product.basePrice ?? null,
          receiptPrice: product.receiptPrice ?? item.receiptPrice ?? null,
          currency: DEFAULT_ORDER_CURRENCY,
          priceTypeGuid: isManualPrice
            ? item.priceTypeGuid ?? null
            : targetPriceTypeGuid ?? product.priceType?.guid ?? null,
          priceTypeName: isManualPrice
            ? item.priceTypeName ?? null
            : targetPriceTypeName ?? product.priceType?.name ?? null,
          baseUnit: product.baseUnit ?? item.baseUnit ?? null,
          productWeight: product.weight ?? item.productWeight ?? null,
          weightUnit: product.weightUnit ?? item.weightUnit ?? null,
          stock: product.stock ?? null,
          packages: hasProductPackages ? packages : item.packages,
          packagesLoaded: hasProductPackages ? true : item.packagesLoaded,
          imageThumbUrl: product.imageThumbUrl ?? item.imageThumbUrl ?? null,
          imagePreviewUrl: product.imagePreviewUrl ?? item.imagePreviewUrl ?? null,
          imageHash: product.imageHash ?? item.imageHash ?? null,
          images: product.images ?? item.images ?? [],
        };
        if (equal(item, next)) return item;
        changed = true;
        return next;
      });
      return changed ? normalizeDraftOrder({...prev, items: nextItems}, prev) : prev;
    });
  }, [draft.counterpartyGuid, offlineUserId, productReadOptions]);

  React.useEffect(() => {
    if (!editorActive || readOnly) return;
    if (!draft.organizationGuid || !draft.counterpartyGuid || !draft.items.length) {
      contextRefreshSignatureRef.current = '';
      return;
    }

    const refreshSignature = buildPricingContextSignature(draft);

    if (contextRefreshSignatureRef.current === refreshSignature) {
      return;
    }
    contextRefreshSignatureRef.current = refreshSignature;

    const timer = setTimeout(() => {
      void refreshItemsPricing(draft.items);
    }, 180);
    return () => clearTimeout(timer);
  }, [editorActive, readOnly, draft.agreementGuid, draft.counterpartyGuid, draft.organizationGuid, draft.priceTypeGuid, draft.warehouseGuid, refreshItemsPricing]);

  const documentHeaderDefaultsState = React.useMemo(() => ({
    organization: selections.organization ? 'из настроек пользователя' : 'не найдено значение по умолчанию',
    counterparty: selections.counterparty ? 'выбрано вручную' : 'выберите контрагента',
    agreement: selections.agreement ? 'по умолчанию' : 'не найдено значение по умолчанию',
    contract: selections.contract ? 'по умолчанию' : 'не найдено значение по умолчанию',
    warehouse: selections.warehouse ? 'из соглашения / по умолчанию' : 'не найдено значение по умолчанию',
    deliveryAddress: selections.deliveryAddress ? 'по умолчанию' : 'не найдено значение по умолчанию',
    deliveryDate: draft.deliveryDate ? 'из настроек пользователя' : 'не найдено значение по умолчанию',
  }), [draft.deliveryDate, selections]);

  // A cached response can leave suggestions pending while the editor is already usable.
  const checkingDefaults = loadingDefaults || defaultsRefreshStatus === 'waiting';
  const pendingField = (key: keyof DraftOrder) => checkingDefaults && !draft[key] && !defaultsTouchedRef.current.has(key);
  const agreementLoading = pendingField('agreementGuid');
  const contractLoading = pendingField('contractGuid');
  const priceTypeLoading = pendingField('priceTypeGuid') && pendingField('priceTypeName');
  const warehouseLoading = pendingField('warehouseGuid');
  const addressLoading = pendingField('deliveryAddressGuid');
  const dateLoading = pendingField('deliveryDate');
  const paymentLoading = pendingField('paymentForm');
  const methodLoading = pendingField('deliveryMethod');
  const documentHeaderLoadingState = React.useMemo(() => ({
    organization: false,
    counterparty: false,
    agreement: agreementLoading,
    contract: contractLoading,
    priceType: priceTypeLoading,
    warehouse: warehouseLoading,
    deliveryAddress: addressLoading,
    deliveryDate: dateLoading,
    paymentForm: paymentLoading,
    deliveryMethod: methodLoading,
  }), [agreementLoading, contractLoading, priceTypeLoading, warehouseLoading, addressLoading, dateLoading, paymentLoading, methodLoading]);

  const pricingEnabled = editorActive
    && serverStatus.isReachable && offlineUserId !== 'anonymous' && !readOnly && !verificationRequired;
  // An editable amendment may explicitly request a price for its new line.
  // Only unsent drafts may automatically recover prices on already saved lines.
  const recoverMissingPrices = (!selectedOrder || selectedOrder.status === 'DRAFT')
    && !selectedOrderQueued && !selectedOrderSynced && !selectedOrder?.isPostedIn1c
    && (!selectedDeviceStatus || selectedDeviceStatus === 'ON_DEVICE' || selectedDeviceStatus === 'NEEDS_EDIT');
  const { enqueue: queueNewItemPricing, pendingItemPriceKeys } = useNewItemPricing(
    draft, pricingEnabled ? offlineUserId : null, patchDraft, recoverMissingPrices);

  const changePickerQuantity = React.useCallback((product: ClientOrderProduct, change: ProductQuantityChange) => {
    if (readOnly || mutationLocked) return;
    const newItem = buildNewItem(product);
    patchDraft(previous => ({
      ...previous, items: applyProductPickerQuantity(previous.items, product, change, newItem),
    }), { reuseIfUnchanged: true });
    // The draft ref includes all taps in the current React batch. An explicit edit
    // can retry a line whose first automatic pricing request already finished.
    for (const line of defaultsViewRef.current.draft.items) {
      if (line.productGuid === product.guid) queueNewItemPricing(line);
    }
  }, [readOnly, mutationLocked, patchDraft, queueNewItemPricing]);

  const addProduct = React.useCallback((product: ClientOrderProduct, options?: { quantity?: string | number }) => {
    addMonitoringBreadcrumb('order.product_add');
    const existing = draft.items.find((item) => item.productGuid === product.guid);
    if (existing) return existing.key;
    const nextItem = buildNewItem(product, options);
    patchDraft((prev) => {
      if (prev.items.some((item) => item.productGuid === product.guid)) return prev;
      return { ...prev, items: [...prev.items, nextItem] };
    });
    queueNewItemPricing(nextItem);
    return nextItem.key;
  }, [draft.items, patchDraft, queueNewItemPricing]);

  const addProducts = React.useCallback((products: ClientOrderProduct[], options: { quantity?: string | number }) => {
    if (readOnly || mutationLocked) return [];
    const existing = new Set(defaultsViewRef.current.draft.items.map(item => item.productGuid));
    const additions: DraftItem[] = [];
    for (const product of products) {
      if (existing.has(product.guid)) continue;
      existing.add(product.guid);
      additions.push(buildNewItem(product, options));
    }
    if (additions.length) {
      patchDraft(previous => {
        const current = new Set(previous.items.map(item => item.productGuid));
        const fresh = additions.filter(item => !current.has(item.productGuid));
        return fresh.length ? {...previous, items: [...previous.items, ...fresh]} : previous;
      }, {reuseIfUnchanged: true});
      additions.forEach(queueNewItemPricing);
    }
    return additions.map(item => item.key);
  }, [mutationLocked, patchDraft, queueNewItemPricing, readOnly]);

  const addDraftItem = React.useCallback((draftItem: DraftItem) => {
    const existing = draft.items.find((item) => item.productGuid === draftItem.productGuid);
    if (existing) return existing.key;
    patchDraft((prev) => {
      if (prev.items.some((item) => item.productGuid === draftItem.productGuid)) return prev;
      return { ...prev, items: [...prev.items, draftItem] };
    });
    queueNewItemPricing(draftItem);
    return draftItem.key;
  }, [draft.items, patchDraft, queueNewItemPricing]);

  const setItemPriceType = React.useCallback((lineKey: string, priceType: ClientOrderPriceTypeOption | null) => {
    const target = draft.items.find((item) => item.key === lineKey);
    patchDraft((prev) => ({
      ...prev,
      items: prev.items.map((item) => (
        item.key === lineKey
          ? {
              ...item,
              priceTypeGuid: priceType?.guid || null,
              priceTypeName: priceType?.name || null,
              manualPrice: '',
              basePrice: null,
            }
          : item
      )),
    }));
    if (target) {
      void refreshItemPricing({ ...target, manualPrice: '' }, priceType);
    }
  }, [draft.items, patchDraft, refreshItemPricing]);

  const defaultHeaderPriceType = React.useMemo(() => selections.agreement?.priceType ?? null, [selections.agreement?.priceType]);

  const defaultLinePriceType = React.useMemo(() => (
    draft.priceTypeGuid
      ? { guid: draft.priceTypeGuid, name: draft.priceTypeName || selections.agreement?.priceType?.name || 'Вид цены' }
      : defaultHeaderPriceType
  ), [defaultHeaderPriceType, draft.priceTypeGuid, draft.priceTypeName, selections.agreement?.priceType?.name]);

  const setItemPackage = React.useCallback((lineKey: string, packageGuid: string | null) => {
    const target = draft.items.find((item) => item.key === lineKey);
    if (!target) return;
    const nextPackageGuid = packageGuid || null;
    const priceType = target.priceTypeGuid && target.priceTypeName
      ? { guid: target.priceTypeGuid, name: target.priceTypeName }
      : defaultLinePriceType;
    patchDraft((prev) => ({
      ...prev,
      items: prev.items.map((item) => (
        item.key === lineKey
          ? {
              ...item,
              packageGuid: nextPackageGuid,
              manualPrice: '',
              priceTypeGuid: priceType?.guid || null,
              priceTypeName: priceType?.name || null,
            }
          : item
      )),
    }));
    void refreshItemPricing(
      {
        ...target,
        packageGuid: nextPackageGuid,
        manualPrice: '',
        priceTypeGuid: priceType?.guid || null,
        priceTypeName: priceType?.name || null,
      },
      priceType
    );
  }, [defaultLinePriceType, draft.items, patchDraft, refreshItemPricing]);

  const isHeaderPriceTypeCustom = React.useMemo(() => {
    const defaultGuid = defaultHeaderPriceType?.guid || null;
    const currentGuid = draft.priceTypeGuid || null;
    return currentGuid !== defaultGuid;
  }, [defaultHeaderPriceType?.guid, draft.priceTypeGuid]);

  const isItemPriceTypeCustom = React.useCallback((lineKey: string) => {
    const item = draft.items.find((next) => next.key === lineKey);
    if (!item) return false;
    if (hasManualPrice(item)) return true;
    const defaultGuid = defaultLinePriceType?.guid || null;
    if (!item.priceTypeGuid) return false;
    return item.priceTypeGuid !== defaultGuid;
  }, [defaultLinePriceType?.guid, draft.items]);

  const resetItemPriceType = React.useCallback((lineKey: string) => {
    const target = draft.items.find((item) => item.key === lineKey);
    patchDraft((prev) => ({
      ...prev,
      items: prev.items.map((item) => (
        item.key === lineKey
          ? {
              ...item,
              manualPrice: '',
              priceTypeGuid: defaultLinePriceType?.guid || null,
              priceTypeName: defaultLinePriceType?.name || null,
              basePrice: null,
            }
          : item
      )),
    }));
    if (target) {
      void refreshItemPricing({ ...target, manualPrice: '' }, defaultLinePriceType);
    }
  }, [defaultLinePriceType, draft.items, patchDraft, refreshItemPricing]);

  const setHeaderPriceType = React.useCallback((priceType: ClientOrderPriceTypeOption | null) => {
    defaultsTouchedRef.current.add('priceTypeGuid'); defaultsTouchedRef.current.add('priceTypeName');
    const refreshTargets = draft.items.filter((item) => !hasManualPrice(item));
    contextRefreshSignatureRef.current = draft.organizationGuid && draft.counterpartyGuid && draft.items.length
      ? [draft.organizationGuid, draft.counterpartyGuid, draft.agreementGuid || '', draft.warehouseGuid || '', priceType?.guid || ''].join('||')
      : '';
    patchDraft((prev) => ({
      ...prev,
      priceTypeGuid: priceType?.guid || null,
      priceTypeName: priceType?.name || null,
      items: prev.items.map((item) => hasManualPrice(item)
        ? { ...item, priceTypeGuid: null, priceTypeName: 'Произвольный' }
        : {
            ...item,
            priceTypeGuid: priceType?.guid || null,
            priceTypeName: priceType?.name || null,
            basePrice: null,
          }),
    }));
    void refreshItemsPricing(refreshTargets, { priceType });
  }, [draft.agreementGuid, draft.counterpartyGuid, draft.items, draft.organizationGuid, draft.warehouseGuid, patchDraft, refreshItemsPricing]);

  const resetHeaderPriceTypeToDefault = React.useCallback(() => {
    defaultsTouchedRef.current.add('priceTypeGuid'); defaultsTouchedRef.current.add('priceTypeName');
    const priceType = defaultHeaderPriceType;
    const refreshTargets = draft.items;
    contextRefreshSignatureRef.current = draft.organizationGuid && draft.counterpartyGuid && draft.items.length
      ? [draft.organizationGuid, draft.counterpartyGuid, draft.agreementGuid || '', draft.warehouseGuid || '', priceType?.guid || ''].join('||')
      : '';
    patchDraft((prev) => ({
      ...prev,
      priceTypeGuid: priceType?.guid || null,
      priceTypeName: priceType?.name || null,
      items: prev.items.map((item) => ({
        ...item,
        manualPrice: '',
        priceTypeGuid: priceType?.guid || null,
        priceTypeName: priceType?.name || null,
        basePrice: null,
      })),
    }));
    void refreshItemsPricing(refreshTargets, { priceType });
  }, [defaultHeaderPriceType, draft.agreementGuid, draft.counterpartyGuid, draft.items, draft.organizationGuid, draft.warehouseGuid, patchDraft, refreshItemsPricing]);

  const refreshAll = React.useCallback(async () => {
    setRefreshing(true);
    if (ordersPollingEnabled) void refreshTodaySummary();
    await Promise.all([
      loadSettings(),
      loadOrders('reset'),
      selectedGuid && !dirtyRef.current ? loadDetail(selectedGuid) : Promise.resolve(null),
    ]);
    setRefreshing(false);
  }, [loadDetail, loadOrders, loadSettings, ordersPollingEnabled, refreshTodaySummary, selectedGuid]);

  const pickerSelection = options.pickerSelection;
  const assertPickerTransferred = React.useCallback(async (input: DraftOrder) => {
    const key = draftSelectionKey(API_BASE_URL, offlineUserId, input);
    if (!key) return;
    const open = pickerSelection?.current;
    const selected = open?.owns(key) ? open : new DraftProductSelection(key, AsyncStorage, () => {});
    const count = await selected.pendingCount(input.items);
    if (count) throw new Error('В подборе остались товары (' + count + '). Откройте подбор и перенесите их в заказ или очистите подборку.');
  }, [offlineUserId, pickerSelection]);
  const editorCanSubmit = React.useRef(canSubmitOrder);
  editorCanSubmit.current = canSubmitOrder;
  const submitOrder = React.useCallback(async () => {
    addMonitoringBreadcrumb('order.submit_requested');
    if (submitActionInFlightRef.current || foregroundSaveRef.current || deviceDraftSyncingRef.current) return;
    if (!canSubmitOrder) {
      const message = selectedOrderQueued && !dirty
        ? 'Нет изменений для повторной отправки.'
        : validation.blockingMessage || 'Исправьте ошибки в строках заказа.';
      setError(message);
      return;
    }
    submitActionInFlightRef.current = true;
    setSubmitting(true);
    try {
      let targetGuid = draft.guid || selectedGuid;
      let revision = draft.revision;
      const editVersion = draftEditVersionRef.current;
      const selectedAtStart = selectedGuidRef.current;
      if (pickerSelection) {
        const open = pickerSelection.current;
        await assertPickerTransferred(draft);
        if (!open || pickerSelection.current !== open || activeOfflineUserRef.current !== offlineUserId || !editorCanSubmit.current
          || editVersion !== draftEditVersionRef.current || selectedGuidRef.current !== selectedAtStart) return;
      }
      const deviceEntry = findDeviceDraftEntry(targetGuid, draft.clientOrderId);
      if (deviceEntry && await reconcileDeviceDraft(deviceEntry)) return;
      if (editVersion !== draftEditVersionRef.current || selectedAtStart !== selectedGuidRef.current) return;
      const reviewOrder = deviceEntry?.order ?? selectedOrder;
      const pricePolicy = hasPriceReview(reviewOrder) ? await requestPriceReview([reviewOrder]) : undefined;
      if (pricePolicy === null || activeOfflineUserRef.current !== offlineUserId
        || editVersion !== draftEditVersionRef.current || selectedAtStart !== selectedGuidRef.current) return;
      const localOnly = isAsyncOrderOutboxEnabled() || !getServerStatus().isReachable || !!findDeviceDraftEntry(targetGuid, draft.clientOrderId);
      const pendingReview = orderChangeReview((findDeviceDraftEntry(targetGuid, draft.clientOrderId)?.order as any)?.submissionErrorDetails);
      if (!isAsyncOrderOutboxEnabled() && pendingReview && !await confirmOrderChange(pendingReview)) return;
      const submitGeoEvent = await captureOrderGeoEvent('SUBMITTED', localOnly ? 250 : undefined);
      if (localOnly || draft.clientOrderId) {
        const saved = await saveDraft({ silent: true, reason: 'manual', intent: 'SUBMIT', localOnly, pricePolicy, geoEvents: [submitGeoEvent],
        integrity: !isAsyncOrderOutboxEnabled() && pendingReview ? { baseContentToken: pendingReview.baseContentToken, confirmationToken: pendingReview.confirmationToken } : undefined });
        if (saved && saved.origin !== 'device') {
          applySavedOrderToList(saved);
          applyOrderDetail(saved);
          void loadOrders('reset', { silent: true });
        }
        return;
      }
      if (!targetGuid || dirty) {
        const saved = await saveDraft({ silent: true, reason: 'manual', geoEvents: [submitGeoEvent] });
        if (!saved || saved.origin === 'device') return;
        targetGuid = saved.guid;
        revision = saved.revision;
      }
      const order = await submitClientOrder(targetGuid, revision, [submitGeoEvent]);
      addMonitoringBreadcrumb('order.submit_accepted');
      applySavedOrderToList(order);
      applyOrderDetail(order);
      void loadOrders('reset');
    } catch (e: any) {
      const message = isNetworkUnavailableError(e)
        ? 'Не удалось отправить заказ: нет связи или сервер не ответил. Документ сохранен, повторите отправку позже.'
        : userErrorMessage(e, 'Не удалось отправить заказ.');
      setError(message);
      addMonitoringBreadcrumb('order.submit_failed');
    } finally {
      submitActionInFlightRef.current = false;
      setSubmitting(false);
    }
  }, [assertPickerTransferred, pickerSelection, applyOrderDetail, applySavedOrderToList, canSubmitOrder, dirty, draft.clientOrderId, draft.guid, draft.revision, findDeviceDraftEntry, loadOrders, mergeServerRevisionIntoOpenDraft, saveDraft, selectedGuid, selectedOrder, selectedOrderQueued, offlineUserId, requestPriceReview, serverStatus.isReachable, validation.blockingMessage, reconcileDeviceDraft]);

  const submitOrderFromList = React.useCallback(async (target: ClientOrder) => {
    addMonitoringBreadcrumb('order.list_submit_requested');
    if (!target?.guid || submitting || submitActionInFlightRef.current || deviceDraftSyncingRef.current) return null;
    if (target.readState?.verificationRequired || target.readOnly || target.hasRealization) {setOrdersError('Сначала проверьте актуальное состояние заказа в 1С.'); return null;}
    submitActionInFlightRef.current = true;
    let targetGuid = target.guid;
    let targetRevision = target.revision;

    try {
      setSubmitting(true);
      setOrdersError(null);

      const deviceEntry = findDeviceDraftEntry(target.guid);
      if (pickerSelection) {
        const open = pickerSelection.current;
        await assertPickerTransferred(orderToDraft(deviceEntry?.order ?? target));
        const current = ordersRef.current.find(order => order.guid === target.guid);
        if (activeOfflineUserRef.current !== offlineUserId || pickerSelection.current !== open
          || (deviceEntry && findDeviceDraftEntry(target.guid) !== deviceEntry)
          || current?.readState?.verificationRequired || current?.readOnly || current?.hasRealization
          || (current && current.revision !== targetRevision)) return null;
      }
      if (deviceEntry) {
        const accepted = await reconcileDeviceDraft(deviceEntry);
        if (accepted) return accepted;
        const check = validateDeviceOrderForSubmission(deviceEntry.order);
        if (!check.canSubmit) {
          setOrdersError(check.blockingMessage || 'Проверьте заполнение заказа.');
          return null;
        }
        if (deviceEntry.status === 'READY_TO_SEND') return null;
        const pricePolicy = hasPriceReview({ ...deviceEntry.order, offlineDraftStatus: deviceEntry.status })
          ? await requestPriceReview([deviceEntry.order]) : undefined;
        if (pricePolicy === null || activeOfflineUserRef.current !== offlineUserId
          || !deviceDraftEntriesRef.current.some(entry => isSameOrderOperation(entry, deviceEntry))) return null;
        const pendingReview = orderChangeReview((deviceEntry.order as any).submissionErrorDetails);
        if (!isAsyncOrderOutboxEnabled() && pendingReview && !await confirmOrderChange(pendingReview)) return null;
        const updatedAt = new Date().toISOString();
        const submitGeoEvent = deviceEntry.payload.geoEvents?.find(event => event.type === 'SUBMITTED')
          ?? await captureOrderGeoEvent('SUBMITTED', 250);
        if (!deviceDraftEntriesRef.current.some(entry => isSameOrderOperation(entry, deviceEntry))) return null;
        const lastDeliveryRevision = isAsyncOrderOutboxEnabled() && deviceEntry.clientOrderId.startsWith('legacy-server:')
          ? await readLastOrderDeliveryRevision(offlineUserId, deviceEntry.clientOrderId) : 0;
        const submitRevision = isAsyncOrderOutboxEnabled() || pricePolicy || isLegacyDraftConflict(deviceEntry.order.submissionErrorDetails)
          ? Math.max(nextDeviceDraftClientRevision(deviceEntry, target), lastDeliveryRevision + 1)
          : deviceEntry.intent !== 'SUBMIT' ? deviceEntry.clientRevision + 1 : deviceEntry.clientRevision;
        const proposed = { ...deviceEntry.payload,
          ...(pricePolicy ? { offlineReview: { pricePolicy } } : {}),
          geoEvents: [...(deviceEntry.payload.geoEvents || []).filter(event => event.clientEventId !== submitGeoEvent.clientEventId), submitGeoEvent] };
        const prepared = await prepareOrderForQueue(deviceEntry, proposed, submitRevision, offlineUserId);
        if (!prepared || activeOfflineUserRef.current !== offlineUserId
          || !deviceDraftEntriesRef.current.some(entry => isSameOrderOperation(entry, deviceEntry))) return null;
        await replaceDeviceDraftEntries(deviceDraftEntriesRef.current.map((entry) => isSameOrderOperation(entry, deviceEntry)
          ? {
              ...deviceEntry,
              intent: 'SUBMIT' as const,
              clientRevision: submitRevision,
              status: 'READY_TO_SEND' as const,
              serverRevision: prepared.serverRevision,
              payload: { ...prepared.payload,
                ...(!isAsyncOrderOutboxEnabled() && pendingReview ? { integrity: { baseContentToken: pendingReview.baseContentToken, confirmationToken: pendingReview.confirmationToken } } : {}),
                geoEvents: [...(entry.payload.geoEvents || []).filter(event => event.clientEventId !== submitGeoEvent.clientEventId), submitGeoEvent] },
              order: { ...entry.order, clientRevision: submitRevision, geoEvents: [...(entry.order.geoEvents || []).filter(event => event.clientEventId !== submitGeoEvent.clientEventId), submitGeoEvent], offlineDraftStatus: 'READY_TO_SEND',
                draftReview: null, submissionErrorDetails: null, lastExportError: null } as ClientOrder,
              lastSyncError: null,
              updatedAt,
              nextSyncAt: null,
            }
          : entry));
        // SQLite commit emits a wake-up for the global background dispatcher.
        setOrdersError(null);
        return null;
      }

      const submitGeoEvent = await captureOrderGeoEvent('SUBMITTED', Platform.OS !== 'web' ? 250 : undefined);
      if (isAsyncOrderOutboxEnabled()) {
        const detail = getClientOrderItemsCount(target) > 0 && Array.isArray(target.items) ? target : await getClientOrder(targetGuid);
        const input = orderToDraft(detail);
        const now = new Date().toISOString();
        const clientOrderId = detail.clientOrderId || `legacy-server:${detail.guid}`;
        const lastDeliveryRevision = clientOrderId.startsWith('legacy-server:')
          ? await readLastOrderDeliveryRevision(offlineUserId, clientOrderId) : 0;
        const clientRevision = Math.max(Number(detail.clientRevision || 0), lastDeliveryRevision) + 1;
        const payload = await prepareOrderAmendment({ clientOrderId,
          payload: { ...buildPayload(input, 'manual'), geoEvents: [...(detail.geoEvents || []), submitGeoEvent] },
          clientRevision, required: needsAmendmentReview(detail), online: getServerStatus().isReachable,
          read: previewClientOrderAmendment, confirm: confirmAmendment });
        if (!payload || activeOfflineUserRef.current !== offlineUserId || findDeviceDraftEntry(targetGuid, clientOrderId)) return null;
        const entry: DeviceDraftEntry = { id: makeDeviceDraftGuid(), clientOrderId, clientRevision,
          intent: 'SUBMIT', status: 'READY_TO_SEND', serverGuid: detail.guid, serverRevision: detail.revision,
          order: { ...detail, origin: 'device', clientOrderId, clientRevision, offlineDraftStatus: 'READY_TO_SEND', readOnly: false,
            submittedVersion: submittedVersionOf(detail) } as ClientOrder,
          payload,
          createdAt: detail.createdAt || now, updatedAt: now, lastSyncError: null };
        await replaceDeviceDraftEntries([entry, ...deviceDraftEntriesRef.current]);
        return null;
      }
      const submitted = await submitClientOrder(targetGuid, targetRevision, [submitGeoEvent]);

      applySavedOrderToList(submitted);
      void loadOrders('reset', { silent: true });
      return submitted;
    } catch (error: any) {
      setOrdersError(userErrorMessage(error, 'Не удалось отправить заказ в 1С. Проверьте данные и повторите попытку.'));
      return null;
    } finally {
      submitActionInFlightRef.current = false;
      setSubmitting(false);
    }
  }, [assertPickerTransferred, pickerSelection, applySavedOrderToList, findDeviceDraftEntry, loadOrders, offlineUserId, replaceDeviceDraftEntries, submitting, syncDeviceDrafts, requestPriceReview, reconcileDeviceDraft]);

  const unqueueOrder = React.useCallback(async (target?: { guid: string; revision: number }) => {
    let targetGuid = target?.guid || draft.guid || selectedGuid;
    let revision = target?.revision ?? draft.revision;
    if (!targetGuid) return null;
    const actionOrder = target ? apiOrdersRef.current.find(order => order.guid === target.guid) : selectedOrder;
    if ((!target && pendingDetail) || actionOrder?.readState?.verificationRequired) {setError('Сначала проверьте актуальное состояние заказа в 1С.'); return null;}
    if (!target && dirty) {
      const saved = await saveDraft({ silent: true, reason: 'manual' });
      if (!saved || isDeviceDraftGuid(saved.guid)) return null;
      targetGuid = saved.guid;
      revision = saved.revision;
    }
    try {
      setCancelling(true);
      const order = await unqueueClientOrder(targetGuid, revision);
      applySavedOrderToList(order);
      if (!target || target.guid === selectedGuid) {
        applyOrderDetail(order);
        setDirty(false);
      }
      setError(null);
      return order;
    } catch (e: any) {
      setError(userErrorMessage(e, 'Не удалось снять заказ с очереди.'));
      return null;
    } finally {
      setCancelling(false);
    }
  }, [pendingDetail, selectedOrder, applyOrderDetail, applySavedOrderToList, dirty, draft.guid, draft.revision, saveDraft, selectedGuid]);

  const restoreOrder = React.useCallback(async (target?: { guid: string; revision: number }) => {
    const targetGuid = target?.guid || draft.guid || selectedGuid;
    const revision = target?.revision ?? draft.revision;
    if (!targetGuid) return null;
    const actionOrder = target ? apiOrdersRef.current.find(order => order.guid === target.guid) : selectedOrder;
    if ((!target && pendingDetail) || actionOrder?.readState?.verificationRequired) {setError('Сначала проверьте актуальное состояние заказа в 1С.'); return null;}
    try {
      setCancelling(true);
      const order = await restoreClientOrder(targetGuid, revision);
      applySavedOrderToList(order);
      if (!target || target.guid === selectedGuid) {
        applyOrderDetail(order);
        setDirty(false);
      }
      setError(null);
      return order;
    } catch (e: any) {
      setError(userErrorMessage(e, 'Не удалось восстановить заказ клиента.'));
      return null;
    } finally {
      setCancelling(false);
    }
  }, [pendingDetail, selectedOrder, applyOrderDetail, applySavedOrderToList, draft.guid, draft.revision, selectedGuid]);

  const copyOrderSnapshot = React.useCallback(async (source: { draft: DraftOrder; selections: DraftSelections }, args: {
    localOnly: boolean; fromList: boolean; shouldOpen?: () => boolean;
  }) => {
    if (copyInFlightRef.current || activeOfflineUserRef.current !== offlineUserId) return null;
    const { draft: sourceDraft, selections: sourceSelections } = source;
    const targetGuid = sourceDraft.guid;
    const expectedUserId = Number(offlineUserId) > 0 ? Number(offlineUserId) : undefined;
    const isCurrent = () => activeOfflineUserRef.current === offlineUserId;
    const showCopy = () => isCurrent() && (args.shouldOpen?.() ?? !args.fromList);
    copyInFlightRef.current = true;
    setCopying(true);
    try {
      if (args.fromList) setOrdersError(null);
      let copied: ClientOrder;
      if (!targetGuid || args.localOnly || !getServerStatus().isReachable) {
        if (args.fromList && !sourceDraft.items.length) throw new Error('На устройстве нет состава заказа. Откройте документ после подключения к сети.');
        copied = await createDeviceCopy(sourceDraft, sourceSelections);
      } else {
        try {
          copied = await copyClientOrder(targetGuid, sourceDraft.revision, expectedUserId);
        } catch (error) {
          const status = (error as { status?: number })?.status;
          // A validation rejection cannot have created a server copy. A lost
          // POST reply is ambiguous and must not create a second draft.
          if (!isCurrent() || (status !== 400 && status !== 422)) throw error;
          const currentSource = await getClientOrder(targetGuid, { expectedUserId, requireFresh: true }).catch(() => null);
          if (!isCurrent()) return null;
          const currentDraft = currentSource?.guid === targetGuid ? orderToDraft(currentSource) : null;
          if (currentSource && currentDraft?.items.length) {
            copied = await createDeviceCopy(currentDraft, selectionsFromOrder(currentSource));
          } else if (sourceDraft.items.length) {
            copied = await createDeviceCopy(sourceDraft, sourceSelections);
          } else {
            throw error;
          }
        }
      }
      if (!isCurrent()) return null;
      applySavedOrderToList(copied);

      let addressWarning: string | null = null;
      const sourceAddress = sourceSelections.deliveryAddress;
      const sourceAddressGuid = sourceDraft.deliveryAddressGuid || sourceAddress?.guid || null;
      const addressMatchesCounterparty = !!sourceDraft.counterpartyGuid
        && copied.counterparty?.guid === sourceDraft.counterpartyGuid
        && (!sourceAddress?.counterpartyGuid || sourceAddress.counterpartyGuid === sourceDraft.counterpartyGuid);
      if (!isDeviceOnlyOrder(copied) && addressMatchesCounterparty && sourceAddressGuid && !copied.deliveryAddress?.guid
        && (!sourceAddress?.guid || sourceAddress.guid === sourceAddressGuid)) {
        const copyDraft = { ...orderToDraft(copied), deliveryAddressGuid: sourceAddressGuid };
        try {
          // Older copy endpoints may omit the local address relation. Keep a
          // durable edit linked to this copy without creating another order.
          copied = await saveDraftOnDevice(buildCopyPayload(copyDraft), null, { intent: 'SAVE' }, {
            draft: copyDraft,
            selections: { ...selectionsFromOrder(copied), deliveryAddress: { ...sourceAddress, guid: sourceAddressGuid } },
          });
        } catch {
          addressWarning = 'Копия создана. Адрес доставки не удалось сохранить, выберите его в новом заказе.';
        }
      }

      if (showCopy()) {
        readControllers.current.defaults?.abort();
        defaultsRequestIdRef.current += 1;
        defaultsTouchedRef.current.clear();
        setLoadingDefaults(false);
        setDefaultsReadState(null);
        setDefaultsRefreshStatus('idle');
        setError(addressWarning);
        applyOrderDetail(copied, { refreshCommercialData: true });
      } else if (isCurrent() && addressWarning) setOrdersError(addressWarning);
      return copied;
    } catch (error) {
      if (isCurrent()) {
        const message = userErrorMessage(error, 'Не удалось скопировать заказ.');
        if (args.fromList || !showCopy()) setOrdersError(message);
        else setError(message);
      }
      return null;
    } finally {
      copyInFlightRef.current = false;
      setCopying(false);
    }
  }, [readControllers, applyOrderDetail, applySavedOrderToList, createDeviceCopy, offlineUserId, saveDraftOnDevice]);

  const copyOrder = React.useCallback(async (copyOptions?: OpenCopyOptions) => {
    if (pendingDetail) {setError('Сначала дождитесь данных заказа.'); return null;}
    const source = defaultsViewRef.current;
    const edited = options.pendingLineInput?.current?.(source.draft) ?? source.draft;
    const targetGuid = edited.guid;
    return copyOrderSnapshot({ draft: edited, selections: source.selections }, {
      localOnly: dirtyRef.current || edited !== source.draft || verificationRequired || isDeviceDraftGuid(targetGuid)
        || !!findDeviceDraftEntry(targetGuid),
      fromList: false,
      shouldOpen: copyOptions?.shouldOpen,
    });
  }, [copyOrderSnapshot, findDeviceDraftEntry, options.pendingLineInput, pendingDetail, verificationRequired]);

  const copyOrderFromList = React.useCallback(async (target: ClientOrder, copyOptions?: OpenCopyOptions) => {
    if (!target?.guid) return null;
    const row = findDeviceDraftEntry(target.guid);
    const original = archivedDrafts?.includes(target) ? target : row?.order ?? target;
    return copyOrderSnapshot({ draft: orderToDraft(original), selections: selectionsFromOrder(original) }, {
      localOnly: isDeviceOnlyOrder(original), fromList: true, shouldOpen: copyOptions?.shouldOpen,
    });
  }, [archivedDrafts, copyOrderSnapshot, findDeviceDraftEntry]);

  const runCancel = React.useCallback(async (target?: { guid: string; revision: number }) => {
    if (!target && readOnly) {setError('Сначала проверьте актуальное состояние заказа в 1С.'); return;}
    const targetGuid = target?.guid || draft.guid;
    const targetRevision = target?.revision ?? draft.revision;
    if (!targetGuid) {
      resetDraftToBase();
      return;
    }
    try {
      setCancelling(true);
      const order = await cancelClientOrder(targetGuid, targetRevision, 'Отменено менеджером из приложения');
      applySavedOrderToList(order);
      setSelectedGuid(order.guid);
      setSelectedOrder(order);
      setDraft(normalizeDraftOrder(orderToDraft(order)));
      setDirty(false);
    } catch (e: any) {
      const message = userErrorMessage(e, 'Не удалось отменить заказ.');
      if (e?.errorDetails?.action === 'CANCEL_DENIED') {
        if (options.notifyCancelDenied) options.notifyCancelDenied(message);
        else Alert.alert('Отмена не выполнена', message);
      } else setError(message);
    } finally {
      setCancelling(false);
    }
  }, [readOnly, applySavedOrderToList, draft.guid, draft.revision, resetDraftToBase, options.notifyCancelDenied]);

  const deleteDraft = React.useCallback(async (guid?: string) => {
    const targetGuid = guid || draft.guid || selectedGuid;
    if (!targetGuid) {
      resetDraftToBase();
      return;
    }

    const deviceEntry = findDeviceDraftEntry(targetGuid);
    if (deviceEntry) {
      try {
        await removeDeviceDraftEntry(targetGuid, deviceEntry.clientRevision);
        const deletingCurrent = targetGuid === draft.guid || targetGuid === selectedGuid;
        if (deletingCurrent) {
          resetDraftToBase();
        }
      } catch (error) {
        setError(userErrorMessage(error, 'Не удалось удалить черновик с устройства. Повторите попытку.'));
      }
      return;
    }

    try {
      setDeletingDraft(true);
      await deleteClientOrder(targetGuid, { expectedUserId: Number(offlineUserId) || undefined });
      const key = `guid:${targetGuid.trim().toLowerCase()}`;
      const keep = (order: ClientOrder) => !orderIdentityKeys(order).includes(key);
      invalidateShipmentCache();
      const clearSaved = Promise.all([removeDeletedOrderFromCache(ordersCacheStorageKey, keep),
        removeDeletedOrderFromCache(ordersCalendarCacheKey, keep)]);
      if (activeOfflineUserRef.current !== offlineUserId) { await clearSaved; return; }
      ordersMutationVersionRef.current += 1;
      const deletingCurrent = targetGuid === draft.guid || targetGuid === selectedGuid;
      const previous = apiOrdersRef.current;
      const next = previous.filter(keep);
      apiOrdersRef.current = next;
      const meta = { ...ordersMetaRef.current, total: Math.max(0, ordersMetaRef.current.total - (previous.length - next.length)) };
      ordersMetaRef.current = meta;
      setOrders(next);
      setOrdersMeta(meta);
      setSavedOrdersPage(page => page ? { ...page, orders: page.orders.filter(keep) } : page);
      if (deletingCurrent) {
        resetDraftToBase();
      }
      await clearSaved;
    } catch (e: any) {
      const message = userErrorMessage(e, 'Не удалось удалить черновик заказа.');
      setError(message);
      await loadOrders('reset');
    } finally {
      setDeletingDraft(false);
    }
  }, [draft.guid, findDeviceDraftEntry, invalidateShipmentCache, loadOrders, offlineUserId, ordersCacheStorageKey,
    ordersCalendarCacheKey, removeDeviceDraftEntry, resetDraftToBase, selectedGuid]);

  const cancelOrder = React.useCallback(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm('Отменить этот заказ?')) void runCancel();
      return;
    }
    Alert.alert('Отменить заказ', 'Заказ будет переведен в статус "Отменен". Продолжить?', [
      { text: 'Нет', style: 'cancel' },
      { text: 'Да', style: 'destructive', onPress: () => void runCancel() },
    ]);
  }, [runCancel]);

  const autosaveLabel = React.useMemo(() => {
    switch (autosaveState) {
      case 'saved':
        return lastSavedAt
          ? `Сохранено ${new Date(lastSavedAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`
          : 'Сохранено';
      case 'error':
        return 'Не удалось сохранить';
      default:
        return dirty ? 'Не сохранено' : 'Без изменений';
    }
  }, [autosaveState, dirty, lastSavedAt]);

  const clearFilters = React.useCallback(() => {
    setFilters(emptyFilters());
    void removeStoredFilters(filtersStorageKey);
  }, [filtersStorageKey]);

  // Offline is an expected list state, not a new alert on every refresh.
  // Keep the original errors above for connectivity retries; hide only their
  // network presentation while offline, never validation/permission failures.
  const visibleListError = (message: string | null) => (
    !serverStatus.isReachable && isSharedNetworkUnavailableError(message) ? null : message
  );

  return {
    orders: sortedOrders,
    showingSavedOrders: (showingSavedPage || shipmentWindow?.stale === true) && visibleApiOrders.length > 0,
    filtersHydrated,
    ordersCacheHydrated,
    offlineUserId,
    shipmentManagerScope: managerScope,
    shipmentWorkingPeriodDay: workingPeriodDay,
    ordersMeta,
    todayDateKey,
    todaySummary,
    loadingTodaySummary,
    calculatingTodayProfit,
    todaySummaryError,
    refreshTodaySummary,
    latestDraftOrder,
    hasEditableDocument,
    documentHeaderDefaultsState,
    documentHeaderLoadingState,
    savedPickerDraft,
    deviceDraftsCount: deviceDraftEntries.length,
    readyDeviceDraftsCount: deviceDraftEntries.filter((entry) => isDeviceDraftReadyForSend(entry)).length,
    queuedDeviceDraftsCount: deviceDraftEntries.filter((entry) => (
      isDeviceDraftReadyForSend(entry, true)
      || (entry.intent === 'SUBMIT' && !entry.requiresReview && entry.status === 'SENDING')
    )).length,
    offlineDataReady,
    offlineDataSyncedAt,
    syncingOfflineData,
    offlineDataLoadedAt,
    offlineDataProgress,
    offlineDataTransfer,
    offlineDataError,
    refreshOfflineData,
    syncDeviceDrafts,
    syncingDeviceDrafts,
    addressPreferences,
    online: serverStatus.isReachable,
    openLatestDraftIfAny: () => latestDraftOrder ? selectOrder(latestDraftOrder.guid) : Promise.resolve(),
    createDocument: createNewOrder,
    hasMoreOrders,
    ordersAppendError: visibleListError(ordersAppendError),
    ordersError: ordersErrorState.source === 'read' ? visibleListError(ordersError) : ordersError,
    ordersErrorDiagnostic: ordersError ? ordersErrorState.diagnostic : undefined,
    ordersConnectionNotice: serverStatus.isReachable ? null : 'Офлайн · обновление после подключения',
    setOrdersError,
    loadMoreOrders,
    loadEarlierShipmentDays,
    jumpToShipmentDay,
    canScrollToVerifiedShipmentDay,
    cachedOfflineShipmentDays,
    cancelShipmentDayJump,
    shipmentWindowDay: shipmentWindow?.day || null,
    shipmentWindowKey: shipmentWindow?.day ? shipmentWindow.day + ':' + (shipmentWindow.viewportRevision ?? 0) : null,
    jumpingToShipmentDay,
    loadNewerOrders,
    hasNewerOrders: shipmentWindow?.newer.hasMore ?? false,
    loadingNewerOrders,
    ordersPrependError: visibleListError(ordersPrependError),
    refreshOrders,
    refreshStaleOrders,
    applyInvoiceRequestResult,
    filters,
    setFilters,
    clearFilters,
    selectedGuid,
    selectedOrder,
    archivedDrafts,
    selectedOrderQueued,
    selectedOrderSynced,
    canSaveOrder,
    selectedOrderHas1cError,
    mutationLocked,
    unqueueOrder,
    restoreOrder,
    copyOrder,
    copyOrderFromList,
    selectOrder,
    createNewOrder,
    draft,
    selections,
    paymentFormOptions,
    deliveryMethodOptions,
    settings,
    saveUserSettings,
    patchDraft,
    setOrganization,
    setCounterparty,
    setAgreement,
    setContract,
    setWarehouse,
    setDeliveryAddress,
    setDeliveryMethod,
    refreshSelectedDeliveryAddress,
    setItemPatch,
    setItemMetadataPatches,
    enrichItemMetadata,
    enrichVisibleItems,
    setItemPackage,
    setItemPriceType,
    setHeaderPriceType,
    defaultHeaderPriceType,
    defaultLinePriceType,
    isHeaderPriceTypeCustom,
    isItemPriceTypeCustom,
    resetItemPriceType,
    resetHeaderPriceTypeToDefault,
    removeItem,
    clearItems,
    changePickerQuantity,
    pendingItemPriceKeys,
    pendingItemMetadataKeys,
    addProduct,
    addProducts,
    addDraftItem,
    searchCounterparties,
    searchAgreements: searchClientOrderAgreements,
    searchContracts: searchClientOrderContracts,
    searchWarehouses: searchClientOrderWarehouses,
    searchDeliveryAddresses: searchClientOrderDeliveryAddresses,
    searchProducts: searchClientOrderProducts,
    searchPriceTypes: searchClientOrderPriceTypes,
    loadingOrders,
    ordersInitialLoadDone,
    loadingMoreOrders,
    loadingDetail,
    pendingDetail,
    defaultsReadState,
    defaultsRefreshStatus,
    defaultsPending: loadingDefaults || defaultsRefreshStatus !== 'idle',
    retryDefaults,
    verificationRequired,
    retryDetailVerification,
    loadingReceiptPrices,
    refreshDocumentProfit,
    cancelDetailLoading,
    loadingDefaults,
    loadingSettings,
    savingSettings,
    saving,
    submitting,
    copying,
    cancelling,
    deletingDraft,
    refreshing,
    refreshAll,
    saveDraft,
    prepareOrderForSharing,
    confirmDiscardIfNeeded,
    submitOrder,
    submitOrderFromList,
    cancelOrder,
    cancelOrderConfirmed: runCancel,
    deleteDraft,
    error: error || persistedOrderSubmissionError(selectedOrder),
    setError,
    draftMode,
    readOnly,
    dirty,
    validation,
    hasDebt: !!(
      selections.counterparty?.hasDebt
      || selectedOrder?.counterparty?.hasDebt
      || selectedOrder?.hasDebt
    ),
    shipmentProhibited: !!(
      selections.counterparty?.shipmentProhibited
      || selectedOrder?.counterparty?.shipmentProhibited
      || selectedOrder?.shipmentProhibited
    ),
    debtReason: selections.counterparty?.debtReason
      || selectedOrder?.counterparty?.debtReason
      || selectedOrder?.debtReason
      || null,
    canSubmitOrder,
    localTotal,
    localProfit,
    localProfitBasisAmount,
    localProfitabilityPercent,
    localMarkupPercent,
    localWeight,
    localProfitAvailable,
    statusCounts,
    autosaveState,
    autosaveLabel,
    autosaveError,
    statusLabels: STATUS_LABELS,
    syncLabels: SYNC_LABELS,
  };
}
