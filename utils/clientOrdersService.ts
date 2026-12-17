import { loadWithProductPreview } from './productSearchPreview';
import { createProductValueCache } from './productValueCache';
import { createProductBatchQueue } from './productBatchQueue';
import {hydrateOfflineAgreementSuggestions, sanitizeAgreementSuggestions} from '@/src/features/clientOrders/lib/agreementSuggestions';
import {offlineSourceDefaultsPayload, selectOfflineSourceDefaults} from '@/src/features/clientOrders/offline/offlineSourceDefaults';
import {refreshPendingSnapshot} from './refreshPendingSnapshot';
import {isOfflineReferenceSelectable} from '@/src/features/clientOrders/offline/offlineReferenceSelection';
import { API_ENDPOINTS } from './apiEndpoints';
import type { ClientOrderDeliveryFilter } from '@/src/features/clientOrders/clientOrdersShared';
import { apiClient } from './apiClient';
import type { OrderGeoEventInput } from './orderGeo';
import type { OrderReconciliationInput } from '@/src/features/clientOrders/lib/deviceDraftRecovery';
import { isNetworkUnavailableError, toUserErrorMessage } from '@/src/shared/errors/userErrorMessage';
import { getCatalogProductsByGuids, scheduleProductCatalogSync, searchCatalogProducts } from '@/src/features/productCatalog';
import { ownProfileFence, ownProfileSessionMatches } from '@/src/features/profile/model/ownProfileCache';
import { getServerStatus } from '@/src/shared/network/serverStatus';
import { refreshPendingProductSearch } from './clientOrdersProductSearchRefresh';
import {
  hasActiveOfflineEntity,
  readOfflineCustomerPage,
  readActiveOfflineEntityItems,
  readOfflineDatasetMeta,
  readOfflineEntityItems,
  type OfflineEntity,
} from '@/src/features/clientOrders/offline/offlineOrdersDatabase';

const CLIENT_ORDERS_REQUEST_TIMEOUT_MS = 65_000;
export type ClientOrdersReadOptions = {signal?: AbortSignal; expectedUserId?: number; onRefresh?: (result: PagedResult<any>) => void};

export type ClientOrderReadState = {
  source: 'local' | 'verified-snapshot' | 'none';
  checkedAt: string | null;
  stale: boolean;
  refreshPending: boolean;
  verificationRequired: boolean;
  /** Committed reference coverage does not verify dynamic shipment/debt restrictions. */
  referencesComplete?: boolean;
  defaultsComplete?: boolean;
  deliveryKnown?: boolean;
  defaultsReason?: string | null;
  defaultsCheckedAt?: string | null;
  referenceRevision?: string | null;
};

export type PaginationMeta = {
  readState?: ClientOrderReadState;
  pending?: boolean;
  incomplete?: boolean;
  refreshPaused?: boolean;
  verificationIncomplete?: boolean;
  localTotal?: number;
  total?: number;
  count?: number;
  limit?: number;
  offset?: number;
  hasMore?: boolean;
  nextOffset?: number;
  nextCursor?: string;
  paginationMode?: 'cursor';
  totalIsEstimate?: boolean;
  accessStatus?: 401 | 403;
  accessDenied?: boolean;
  statusCounts?: Record<string, number>;
  liveSource?: {
    status: string;
    message?: string;
  };
};

export type PagedResult<T> = {
  items: T[];
  meta: PaginationMeta;
  canManage?: boolean;
  canAdd?: boolean;
  localOffline?: boolean;
};

export type ClientOrdersTodaySummary = {
  date: string;
  ordersCount: number;
  clientsCount: number;
  totalAmount: number;
  profit: number | null;
  profitAvailable: boolean;
  profitBasisAmount: number;
  profitabilityPercent: number | null;
  missingReceiptPriceCount: number;
  skippedReceiptPriceCount: number;
  currency: 'RUB';
  calculatedAt: string;
  stale?: boolean;
  fetchedAt?: string;
  refreshPending?: boolean;
};

export type ClientOrderEvent = {
  id: string;
  revision: number;
  source: string;
  eventType: string;
  payload: any;
  note?: string | null;
  createdAt: string;
  actorUser?: {
    id: number;
    firstName?: string | null;
    lastName?: string | null;
    middleName?: string | null;
    email?: string | null;
  } | null;
};

export type ClientOrderOrganization = {
  guid: string;
  name: string;
  code?: string | null;
  isActive?: boolean;
  isSelectable?: boolean;
};

export type ClientOrderCounterpartyOption = {
  guid: string;
  name: string;
  fullName?: string | null;
  inn?: string | null;
  kpp?: string | null;
  phone?: string | null;
  email?: string | null;
  isActive?: boolean;
  managerGuid?: string | null;
  managerName?: string | null;
  manager?: { guid?: string | null; name?: string | null } | null;
  hasDebt?: boolean | null;
  restrictionsKnown?: boolean;
  shipmentProhibited?: boolean | null;
  debtReason?: string | null;
  deliveryAddress?: ClientOrderDeliveryAddressOption;
  distanceMeters?: number;
};

export type ClientOrderDebtStatus = 'all' | 'with_debt' | 'without_debt';

export type ClientOrderAgreementOption = {
  guid: string;
  name: string;
  number?: string | null;
  date?: string | null;
  counterpartyGuid?: string | null;
  organizationGuid?: string | null;
  organization?: ClientOrderOrganization | null;
  managerGuid?: string | null;
  managerName?: string | null;
  manager?: { guid?: string | null; name?: string | null } | null;
  contractGuid?: string | null;
  warehouseGuid?: string | null;
  priceTypeGuid?: string | null;
  currency?: string | null;
  status?: string | null;
  isDefault?: boolean;
  isActive?: boolean;
  contract?: { guid: string; number: string } | null;
  warehouse?: { guid: string; name: string } | null;
  priceType?: { guid: string; name: string } | null;
};

export type ClientOrderContractOption = {
  guid: string;
  number: string;
  name?: string | null;
  date?: string | null;
  validFrom?: string | null;
  validTo?: string | null;
  counterpartyGuid?: string | null;
  organizationGuid?: string | null;
  organization?: ClientOrderOrganization | null;
  managerGuid?: string | null;
  managerName?: string | null;
  manager?: { guid?: string | null; name?: string | null } | null;
  status?: string | null;
  currency?: string | null;
  isDefault?: boolean;
  isActive?: boolean;
};

export type ClientOrderWarehouseOption = {
  guid: string;
  name: string;
  code?: string | null;
  address?: string | null;
  isDefault?: boolean;
  isPickup?: boolean;
  isActive?: boolean;
  parentGuid?: string | null;
  parentName?: string | null;
  cityGuid?: string | null;
  cityName?: string | null;
  sortOrder?: number | null;
  isSelectable?: boolean;
};

export type ClientOrderPriceTypeOption = {
  guid: string;
  name: string;
  code?: string | null;
  isActive?: boolean;
};

export type ClientOrderReferenceKind =
  | 'organization'
  | 'counterparty'
  | 'agreement'
  | 'contract'
  | 'warehouse'
  | 'delivery-address'
  | 'price-type';

export type ClientOrderReferenceDetailsSection = {
  title: string;
  rows: { label: string; value: unknown }[];
};

export type ClientOrderReferenceDetails = {
  kind: ClientOrderReferenceKind;
  guid: string;
  title: string;
  subtitle?: string | null;
  sections: ClientOrderReferenceDetailsSection[];
  debug: unknown;
};

export type ClientOrderDeliveryAddressOption = {
  guid?: string | null;
  addressId?: string | null;
  version?: number | null;
  locationVersion?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  canManage?: boolean;
  sharedAcrossCounterparties?: boolean;
  name?: string | null;
  fullAddress?: string | null;
  address?: string | null;
  deliveryNumber?: string | null;
  number?: string | null;
  comment?: string | null;
  deliveryComment?: string | null;
  kindName?: string | null;
  contactInfoKind?: string | null;
  counterpartyGuid?: string | null;
  isDefault?: boolean;
  isActive?: boolean;
};

export type ClientOrderEnumOption = {
  code?: string | null;
  name?: string | null;
  label?: string | null;
};

export type ClientOrderSettings = {
  readState?: ClientOrderReadState;
  pending?: boolean;
  incomplete?: boolean;
  organizations: ClientOrderOrganization[];
  preferredOrganization?: ClientOrderOrganization | null;
  deliveryDateMode: 'NEXT_DAY' | 'OFFSET_DAYS' | 'FIXED_DATE';
  deliveryDateOffsetDays: number;
  fixedDeliveryDate?: string | null;
  resolvedDeliveryDate?: string | null;
  deliveryDateIssue?: 'FIXED_DATE_REQUIRED' | 'FIXED_DATE_IN_PAST' | null;
  deliveryDateIssueMessage?: string | null;
  currency: 'RUB';
};

export type ClientOrderItem = {
  lineGuid?: string | null;
  product: {
    guid: string;
    name: string;
    code?: string | null;
    article?: string | null;
    sku?: string | null;
    isWeight?: boolean | null;
    weight?: number | null;
    weightUnit?: { guid?: string | null; name?: string | null; symbol?: string | null } | null;
    imageThumbUrl?: string | null;
    imagePreviewUrl?: string | null;
    imageHash?: string | null;
    images?: ClientOrderProductImage[];
  };
  package?: { guid?: string | null; name?: string | null; multiplier?: number | null; weight?: number | null; weightUnit?: { guid?: string | null; name?: string | null; symbol?: string | null } | null } | null;
  unit?: { guid?: string | null; name?: string | null; symbol?: string | null } | null;
  quantity: number;
  quantityBase?: number | null;
  basePrice?: number | null;
  receiptPrice?: number | null;
  price?: number | null;
  isManualPrice?: boolean;
  manualPrice?: number | null;
  priceSource?: string | null;
  isCancelled?: boolean;
  cancelReasonGuid?: string | null;
  cancelReasonName?: string | null;
  cancelReason?: string | null;
  cancelledAmount?: number | null;
  priceType?: { guid: string; name: string } | null;
  discountPercent?: number | null;
  appliedDiscountPercent?: number | null;
  lineAmount?: number | null;
  comment?: string | null;
  stock?: {
    quantity?: number | null;
    reserved?: number | null;
    available?: number | null;
    freeAvailable?: number | null;
    myReserved?: number | null;
  } | null;
};

export type ClientOrderProductImage = {
  id: string;
  fileGuid: string;
  thumbUrl: string;
  previewUrl: string;
  isMain: boolean;
  hash: string;
};

export type ClientOrderExportItemError = {
  code?: string | null;
  lineGuid?: string | null;
  productGuid?: string | null;
  productName?: string | null;
  requiredBase?: number | null;
  available?: number | null;
  acceptedInOrder?: number | null;
  requiredExtra?: number | null;
  message: string;
};

export type ClientOrderExportValidation = {
  message?: string | null;
  itemErrors?: ClientOrderExportItemError[];
};

export type ClientOrderInvoiceState =
  | 'NOT_REQUESTED'
  | 'WAITING'
  | 'QUEUED'
  | 'SENDING'
  | 'AVAILABLE'
  | 'PARTIAL'
  | 'SENT'
  | 'ERROR';

export type ClientOrderInvoice = {
  id: string;
  realizationGuid?: string | null;
  realizationNumber?: string | null;
  realizationDate?: string | null;
  version: number;
  state: ClientOrderInvoiceState;
  waitReason?: string | null;
  downloadAvailable?: boolean;
  fileName?: string | null;
  createdAt?: string | null;
  sentAt?: string | null;
  updatedAt?: string | null;
};

export type SubmittedOrderVersion = {
  businessInputHash?: string;
  stockScope?: { organizationGuid: string; counterpartyGuid: string; warehouseGuid: string };
  orderGuid: string; clientRevision: number | null; number1c: string | null; isPostedIn1c: boolean;
  status: string; syncState: string; revision: number; totalAmount: number | null; itemsCount: number; updatedAt: string;
};
export type ClientOrderAmendmentReview = {
  orderGuid: string; serverRevision: number; number1c: string | null; baseContentToken: string; confirmationToken?: string;
  requiresConfirmation: boolean;
  changes: Array<{ lineGuid?: string; productName: string; reason: string; before: string | number | null; after: string | number | null }>;
};
export type ClientOrder = {
  readConflict?: {code: string; message?: string};
  readState?: ClientOrderReadState;
  sourceBaseKey?: string;
  sourceTruncated?: boolean;
  commentTruncated?: boolean;
  sourceCurrencyName?: string;
  /** Device-only comparison evidence for the exact submitted client revision. */
  acceptedInputFingerprint?: { orderGuid: string; clientRevision: number; hash: string };
  localInputHash?: string;
  /** Independent accepted version; never proof that pending local edits were submitted. */
  submittedVersion?: SubmittedOrderVersion | null;
  submissionErrorDetails?: { backendErrorCode?: string; message?: string; errorDetails?: any } | null;
  acceptedClientOperation?: { clientRevision: number; intent: 'SUBMIT'; payload: Record<string, unknown> } | null;
  draftReview?: {
    code: string;
    message: string;
    warehouseGuid?: string | null;
    clientRevision?: number;
    checkedAt?: string;
    details?: { items?: Array<{ productGuid: string; lineGuid?: string | null; name?: string; productName?: string;
      required?: number; available?: number; shortage?: number; acceptedInOrder?: number; requiredExtra?: number; oldPrice?: number; currentPrice?: number | null; priceAvailable?: boolean }>; [key: string]: any } | null;
  } | null;
  contentToken?: string;
  guid: string;
  clientOrderId?: string | null;
  clientRevision?: number | null;
  geoEvents?: OrderGeoEventInput[];
  appGuid?: string | null;
  documentGuid?: string | null;
  number1c?: string | null;
  date1c?: string | null;
  source: string;
  origin?: 'local' | 'onec' | 'merged' | string;
  readOnly?: boolean;
  readOnlyReason?: string | null;
  hasRealization?: boolean;
  invoiceRequested?: boolean;
  invoiceState?: ClientOrderInvoiceState;
  invoiceWaitReason?: string | null;
  latestInvoiceVersion?: number | null;
  invoiceCount?: number;
  invoiceDownloadAvailable?: boolean;
  /** Client-only optimistic marker used until the invoice queue appears in API summaries. */
  invoiceRequestPending?: boolean;
  invoices?: ClientOrderInvoice[];
  realizationDetectedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  sourceUpdatedAt?: string | null;
  revision: number;
  syncState: string;
  /** Exact immutable inbox operation confirmed by the authenticated API. */
  acceptedSubmission?: import('@/src/features/clientOrders/offline/orderSubmissionProtocol').SubmissionReceipt;
  status: string;
  queuePosition?: number | null;
  status1c?: string | null;
  currentState1c?: string | null;
  documentStatus1c?: string | null;
  comment?: string | null;
  deliveryDate?: string | null;
  paymentForm?: string | null;
  deliveryMethod?: string | null;
  totalAmount?: number | null;
  /** The API verified this price filter even if the matching line is absent from a summary. */
  matchedPriceTypeGuid?: string;
  profit?: number | null;
  profitAvailable?: boolean;
  profitFreshness?: {source: 'order-list' | 'profit-snapshot'; status: 'snapshot' | 'stale' | 'unknown'; checkedAt: string | null; refreshPending: boolean};
  profitBasisAmount?: number | null;
  profitabilityPercent?: number | null;
  missingReceiptPriceCount?: number;
  currency?: string | null;
  priceType?: { guid: string; name: string } | null;
  generalDiscountPercent?: number | null;
  generalDiscountAmount?: number | null;
  queuedAt?: string | null;
  sentTo1cAt?: string | null;
  lastStatusSyncAt?: string | null;
  exportAttempts?: number;
  lastExportError?: string | null;
  exportValidation?: ClientOrderExportValidation | null;
  isPostedIn1c?: boolean;
  postedAt1c?: string | null;
  cancelRequestedAt?: string | null;
  cancelReason?: string | null;
  last1cError?: string | null;
  hasDebt?: boolean | null;
  restrictionsKnown?: boolean;
  shipmentProhibited?: boolean | null;
  debtReason?: string | null;
  last1cSnapshot?: any;
  counterparty?: ClientOrderCounterpartyOption | null;
  agreement?: ClientOrderAgreementOption | null;
  contract?: { guid: string; number: string } | null;
  warehouse?: { guid: string; name: string; code?: string | null } | null;
  deliveryAddress?: ClientOrderDeliveryAddressOption | null;
  organization?: ClientOrderOrganization | null;
  createdByUser?: {
    id: number;
    firstName?: string | null;
    lastName?: string | null;
    middleName?: string | null;
    phone?: string | null;
    email?: string | null;
  } | null;
  itemsCount?: number;
  items: ClientOrderItem[];
  events: ClientOrderEvent[];
};

export type ClientOrdersReferenceData = {
  counterparties: ClientOrderCounterpartyOption[];
  agreements: ClientOrderAgreementOption[];
  contracts: ClientOrderContractOption[];
  deliveryAddresses: ClientOrderDeliveryAddressOption[];
  warehouses: ClientOrderWarehouseOption[];
};

export type ClientOrderDefaults = {
  readState?: ClientOrderReadState;
  pending?: boolean;
  incomplete?: boolean;
  organization?: ClientOrderOrganization | null;
  counterparty?: ClientOrderCounterpartyOption | null;
  agreement?: ClientOrderAgreementOption | null;
  contract?: ClientOrderContractOption | null;
  warehouse?: ClientOrderWarehouseOption | null;
  deliveryAddress?: ClientOrderDeliveryAddressOption | null;
  priceType?: ClientOrderPriceTypeOption | null;
  paymentForm?: string | null;
  paymentForms?: ClientOrderEnumOption[];
  deliveryMethod?: string | null;
  deliveryMethods?: ClientOrderEnumOption[];
  currency?: string | null;
  deliveryDate?: string | null;
  deliveryDateIssue?: string | null;
  deliveryDateIssueMessage?: string | null;
  discountsEnabled?: boolean;
  invoiceRequested?: boolean;
  warnings?: string[];
  hasDebt?: boolean | null;
  restrictionsKnown?: boolean;
  shipmentProhibited?: boolean | null;
  debtReason?: string | null;
};

export type ClientOrderProduct = {
  freshness?: {
    source: 'local-read-model';
    catalogCheckedAt: string | null;
    commercialCheckedAt: string | null;
    stockCheckedAt?: string | null;
    receiptPriceCheckedAt?: string | null;
    stale: boolean;
    commercialPending: boolean;
    /** Foreground budget exhausted; data remains unresolved and can be retried. */
    refreshPaused?: boolean;
    receiptPricePending?: boolean;
    stockStatus: 'snapshot' | 'stale' | 'unknown';
    priceStatus: 'snapshot' | 'stale' | 'unknown';
    receiptPriceStatus?: 'snapshot' | 'stale' | 'unknown';
  };
  lastPurchasedDate?: string | null;
  guid: string;
  name: string;
  code?: string | null;
  article?: string | null;
  sku?: string | null;
  isWeight?: boolean | null;
  baseUnit?: { guid: string; name: string; symbol?: string | null } | null;
  weight?: number | null;
  weightUnit?: { guid: string; name: string; symbol?: string | null } | null;
  packages: {
    guid: string;
    name: string;
    multiplier?: number | null;
    weight?: number | null;
    weightUnit?: { guid: string; name: string; symbol?: string | null } | null;
    isDefault?: boolean;
    unit?: { guid: string; name: string; symbol?: string | null } | null;
  }[];
  basePrice?: number | null;
  receiptPrice?: number | null;
  currency?: string | null;
  priceType?: { guid: string; name: string } | null;
  stock?: {
    quantity?: number | null;
    reserved?: number | null;
    available?: number | null;
    freeAvailable?: number | null;
    myReserved?: number | null;
  } | null;
  priceMatch?: any;
  priceError?: string | null;
  imageThumbUrl?: string | null;
  imagePreviewUrl?: string | null;
  imageHash?: string | null;
  images?: ClientOrderProductImage[];
};

function buildQuery(params: Record<string, string | number | boolean | string[] | undefined | null>) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (key === 'search' && typeof value === 'string') value = value.trim();
    if (value === undefined || value === null || value === '') return;
    if (Array.isArray(value)) {
      const items = value.map((item) => String(item || '').trim()).filter(Boolean);
      if (items.length) query.set(key, items.join(','));
      return;
    }
    query.set(key, String(value));
  });
  return query.toString();
}

const pendingClientOrderReads = new Map<string, Promise<unknown>>();

function dedupeRead<T>(key: string, loader: () => Promise<T>): Promise<T> {
  const pending = pendingClientOrderReads.get(key) as Promise<T> | undefined;
  if (pending) return pending;
  const task = loader().finally(() => {
    pendingClientOrderReads.delete(key);
  });
  pendingClientOrderReads.set(key, task);
  return task;
}

function getErrorMessage(fallback: string, message?: string) {
  return toUserErrorMessage(message, fallback);
}

function throwApiError(fallback: string, res: { message?: string; status?: number; errorCode?: string; backendErrorCode?: string; errorDetails?: any }): never {
  const error = new Error(toUserErrorMessage(res, fallback)) as Error & {
    status?: number;
    errorCode?: string;
    backendErrorCode?: string;
    details?: any;
    errorDetails?: any;
  };
  error.status = res.status;
  error.errorCode = res.errorCode;
  error.backendErrorCode = res.backendErrorCode;
  error.details = res.errorDetails;
  error.errorDetails = res.errorDetails;
  throw error;
}

function mapPagedResponse<T>(res: { ok: boolean; data?: { items?: T[]; canManage?: boolean; canAdd?: boolean } | T[]; meta?: PaginationMeta; message?: string }, fallback: string): PagedResult<T> {
  if (!res.ok || !res.data) throw new Error(getErrorMessage(fallback, res.message));
  const data = Array.isArray(res.data) ? res.data : res.data.items;
  return {
    items: Array.isArray(data) ? data : [],
    meta: { ...(!Array.isArray(res.data) ? {readState: (res.data as any).readState, pending: (res.data as any).pending, incomplete: (res.data as any).incomplete} : {}), ...res.meta },
    ...(!Array.isArray(res.data) && typeof res.data.canManage === 'boolean' ? { canManage: res.data.canManage } : {}),
    ...(!Array.isArray(res.data) && typeof res.data.canAdd === 'boolean' ? { canAdd: res.data.canAdd } : {}),
  };
}

export function normalizeClientOrder(order: ClientOrder): ClientOrder {
  const items = Array.isArray((order as any).items) ? order.items : [];
  const events = Array.isArray((order as any).events) ? order.events : [];
  const invoices: ClientOrderInvoice[] = Array.isArray(order.invoices) ? order.invoices : [];
  return {
    ...order,
    items,
    events,
    invoices,
    invoiceRequested: !!order.invoiceRequested,
    invoiceState: order.invoiceState || (order.invoiceRequested ? 'WAITING' : 'NOT_REQUESTED'),
    invoiceCount: Math.max(Number(order.invoiceCount || 0), invoices.length),
    invoiceDownloadAvailable: !!order.invoiceDownloadAvailable || invoices.some((invoice) => !!invoice?.downloadAvailable),
    itemsCount: order.itemsCount ?? items.length,
  };
}

function normalizeClientOrderPage(result: PagedResult<ClientOrder>): PagedResult<ClientOrder> {
  return {
    ...result,
    items: result.items.map(normalizeClientOrder),
  };
}

export type ClientOrdersListParams = {
  limit?: number;
  offset?: number;
  sortBy?: 'shipmentDate' | 'shipmentDateAsc';
  workingPeriod?: boolean;
  pageMode?: 'cursor';
  cursor?: string;
  waitForVerified?: boolean;
  fresh?: boolean;
  status?: string;
  statuses?: string[];
  syncState?: string;
  search?: string;
  searchMode?: 'number';
  counterpartyGuid?: string;
  organizationGuid?: string;
  warehouseGuid?: string;
  priceTypeGuid?: string;
  amountMin?: string;
  amountMax?: string;
  deliveryDateFrom?: string;
  deliveryDateTo?: string;
  deliveryMethod?: ClientOrderDeliveryFilter;
  updatedFrom?: string;
  updatedTo?: string;
  itemsMin?: string;
  itemsMax?: string;
  hasNumber1c?: string;
  onlyProblems?: boolean;
};

export async function getClientOrders(params?: ClientOrdersListParams, options: ClientOrdersReadOptions & { timeoutMs?: number; networkRetryCount?: number } = {}) {
  const query = buildQuery(params || {});
  const path = query ? `${API_ENDPOINTS.CLIENT_ORDERS.LIST}?${query}` : API_ENDPOINTS.CLIENT_ORDERS.LIST;
  const load = async () => {
    assertSearchNotAborted(options.signal);
    const startedAt = Date.now();
    const res = await apiClient<void, { items: ClientOrder[] }>(path, {
      timeoutMs: CLIENT_ORDERS_REQUEST_TIMEOUT_MS,
      ...options,
    });
    assertSearchNotAborted(options.signal);
    if (!res.ok) {
      const code = res.backendErrorCode || res.errorCode;
      const fallback = [502, 503, 504].includes(res.status)
        ? 'Сервер временно недоступен.' : 'Не удалось загрузить заказы клиентов.';
      const message = res.status >= 500 && code !== 'ONEC_UNAVAILABLE'
        ? fallback : toUserErrorMessage({ code, status: res.status, message: res.message }, fallback);
      throw Object.assign(new Error(message), {
        status: res.status, code,  retryAfterMs: res.retryAfterMs,
         durationMs: Date.now() - startedAt,
      });
    }
    return normalizeClientOrderPage(mapPagedResponse(res, 'Не удалось загрузить заказы клиентов'));
  };
  return options.signal || options.expectedUserId !== undefined ? load() : dedupeRead(`GET ${path}`, load);
}

export async function getClientOrderShipmentDays(params: ClientOrdersListParams, options: ClientOrdersReadOptions = {}) {
  const query = buildQuery(params);
  const path = query ? `${API_ENDPOINTS.CLIENT_ORDERS.SHIPMENT_DAYS}?${query}` : API_ENDPOINTS.CLIENT_ORDERS.SHIPMENT_DAYS;
  assertSearchNotAborted(options.signal);
  const result = await apiClient<void, { days: string[] }>(path, { timeoutMs: CLIENT_ORDERS_REQUEST_TIMEOUT_MS, ...options });
  assertSearchNotAborted(options.signal);
  if (!result.ok || !Array.isArray(result.data?.days)) {
    throw Object.assign(new Error(result.message || 'Не удалось загрузить даты отгрузки.'), { status: result.status });
  }
  return { days: result.data.days, candidatesOnly: (result.meta as { candidatesOnly?: boolean } | undefined)?.candidatesOnly === true };
}

export async function getClientOrdersDiagnostic(id: string, expectedUserId: number, signal: AbortSignal) {
  const res = await apiClient<void, { report: string }>(API_ENDPOINTS.CLIENT_ORDERS.DIAGNOSTIC(id), {
    expectedUserId, signal, passive: true, timeoutMs: 5_000, networkRetryCount: 0,
  });
  return res.ok && typeof res.data?.report === 'string' ? res.data.report.slice(0, 16_000) : null;
}

export async function getClientOrdersTodaySummary(options: { force?: boolean } & ClientOrdersReadOptions = {}) {
  const path = options.force
    ? `${API_ENDPOINTS.CLIENT_ORDERS.TODAY_SUMMARY}?force=1`
    : API_ENDPOINTS.CLIENT_ORDERS.TODAY_SUMMARY;
  const load = async () => {
    assertSearchNotAborted(options.signal);
    const res = await apiClient<void, ClientOrdersTodaySummary>(path, {
      timeoutMs: CLIENT_ORDERS_REQUEST_TIMEOUT_MS,
      ...(options.signal ? {signal: options.signal} : {}),
      ...(options.expectedUserId === undefined ? {} : {expectedUserId: options.expectedUserId}),
    });
    assertSearchNotAborted(options.signal);
    if (!res.ok || !res.data) {
      throwApiError('Не удалось загрузить статистику заказов за сегодня', res);
    }
    return res.data;
  };
  return options.force || options.signal || options.expectedUserId !== undefined ? load() : dedupeRead(`GET ${path}`, load);
}

export async function getClientOrder(guid: string, options: {baseKey?: string; expectedUserId?: number; signal?: AbortSignal; requireFresh?: boolean} = {}) {
  const query = new URLSearchParams();
  if (options.baseKey !== undefined) query.set('baseKey', options.baseKey);
  if (options.requireFresh) query.set('fresh', '1');
  const path = API_ENDPOINTS.CLIENT_ORDERS.DETAIL(guid) + (query.size ? `?${query}` : '');
  const load = async () => {
    options.signal?.throwIfAborted();
    const res = await apiClient<void, ClientOrder>(path, {
      timeoutMs: CLIENT_ORDERS_REQUEST_TIMEOUT_MS,
      ...(options.expectedUserId===undefined?{}:{expectedUserId:options.expectedUserId}),
      ...(options.signal?{signal:options.signal}:{}),
      ...(options.baseKey===undefined?{}:{networkRetryCount:0}),
    });
    options.signal?.throwIfAborted();
    if (!res.ok || !res.data) throw Object.assign(new Error(getErrorMessage('Не удалось загрузить заказ клиента', res.message)), {code:res.backendErrorCode||res.errorCode,status:res.status});
    if ((res.data as any).pending && (res.data as any).item === null) throw Object.assign(new Error('Данные заказа проверяются в 1С.'), {code: 'CLIENT_ORDER_READ_PENDING', readState: (res.data as any).readState});
    if(options.baseKey!==undefined&&(typeof res.data.guid!=='string'||res.data.guid.toLowerCase()!==guid.toLowerCase()||res.data.sourceBaseKey!==options.baseKey||res.data.readOnly!==true))throw Object.assign(new Error('Не удалось проверить источник заказа.'),{code:'CLIENT_ORDER_SOURCE_MISMATCH'});
    return normalizeClientOrder(res.data);
  };
  // Source-bound requests must not share another account's or canceled caller's lease.
  return options.baseKey!==undefined||options.signal||options.expectedUserId!==undefined?load():dedupeRead(`GET ${path}`,load);
}

export async function getClientOrderInvoices(guid: string, options: ClientOrdersReadOptions = {}) {
  const path = API_ENDPOINTS.CLIENT_ORDERS.INVOICES(guid);
  const res = await apiClient<void, { items?: ClientOrderInvoice[] } | ClientOrderInvoice[]>(path, options);
  if (!res.ok || !res.data) throwApiError('Не удалось загрузить счета заказа', res);
  if (!Array.isArray(res.data) && (res.data as any).pending) throw Object.assign(new Error('Счета ещё проверяются.'), {code: 'CLIENT_ORDER_READ_PENDING'});
  const items = Array.isArray(res.data) ? res.data : res.data.items;
  return Array.isArray(items) ? items : [];
}

export type ClientOrderInvoiceStatus = {
  identifier: string;
  invoices: ClientOrderInvoice[];
};

const PRODUCT_BATCH_VALUE_TTL_MS = 15_000;
const PRODUCT_BATCH_VALUE_CACHE_MAX = 1_500;
const productBatchValueCache = createProductValueCache<ClientOrderProduct>(PRODUCT_BATCH_VALUE_CACHE_MAX, PRODUCT_BATCH_VALUE_TTL_MS);

export async function getClientOrderInvoiceStatuses(identifiers: string[], options: ClientOrdersReadOptions = {}) {
  const uniqueIdentifiers = Array.from(new Set(
    identifiers.map((value) => value.trim()).filter(Boolean)
  ));
  if (!uniqueIdentifiers.length) return [];

  const res = await apiClient<{ identifiers: string[] }, { items?: ClientOrderInvoiceStatus[] }>(
    API_ENDPOINTS.CLIENT_ORDERS.INVOICE_STATUSES,
    {
      method: 'POST',
      body: { identifiers: uniqueIdentifiers },
      ...options,
    }
  );
  if (!res.ok || !res.data) throwApiError('Не удалось обновить статусы счетов', res);
  return Array.isArray(res.data.items) ? res.data.items : [];
}

export async function requestClientOrderInvoice(guid: string) {
  const path = API_ENDPOINTS.CLIENT_ORDERS.INVOICE_REQUEST(guid);
  const res = await apiClient<Record<string, never>, { requested?: boolean; message?: string | null; items?: ClientOrderInvoice[] }>(path, {
    method: 'POST',
    body: {},
  });
  if (!res.ok || !res.data) throwApiError('Не удалось запросить счёт', res);
  // A successful HTTP response can still mean that 1C rejected generation
  // (for example, the order has no posted realization yet). Reject before
  // either screen records a pending request that the worker cannot complete.
  if (res.data.requested === false) {
    throw new Error(res.data.message?.trim() || 'Счёт пока нельзя сформировать. Проверьте готовность реализации в 1С.');
  }
  return {
    requested: true,
    message: res.data.message ?? null,
    items: Array.isArray(res.data.items) ? res.data.items : [],
  };
}

export async function downloadClientOrderInvoice(guid: string, invoiceId: string) {
  const res = await apiClient<void, Blob>(API_ENDPOINTS.CLIENT_ORDERS.INVOICE_DOWNLOAD(guid, invoiceId), {
    timeoutMs: 60_000,
    headers: { Accept: 'application/pdf' },
  });
  if (!res.ok || !res.data) throwApiError('Не удалось скачать счёт', res);
  return res.data;
}

export async function getClientOrdersReferenceData(counterpartyGuid?: string) {
  // Legacy compatibility only. New client-orders screens use paged selector endpoints.
  const query = buildQuery({ counterpartyGuid });
  const path = query
    ? `${API_ENDPOINTS.CLIENT_ORDERS.REFERENCE_DATA}?${query}`
    : API_ENDPOINTS.CLIENT_ORDERS.REFERENCE_DATA;
  const res = await apiClient<void, ClientOrdersReferenceData>(path, {
    timeoutMs: CLIENT_ORDERS_REQUEST_TIMEOUT_MS,
  });
  if (!res.ok || !res.data) throw new Error(getErrorMessage('Не удалось загрузить справочники заказа', res.message));
  return res.data;
}

const defaultsReads = createProductBatchQueue<ClientOrderDefaults>({ allowHandoff: true });
// A radio outage can leave all HTTP slots busy until the timeout. SQLite
// should stay usable immediately when the app switches to offline mode.
const localDefaultsReads = createProductBatchQueue<ClientOrderDefaults>({ allowHandoff: true });

export async function getClientOrderDefaults(params: {
  organizationGuid: string;
  counterpartyGuid: string;
}, options: ClientOrdersReadOptions = {}) {
  const { organizationGuid, counterpartyGuid } = params;
  const query = buildQuery({ organizationGuid, counterpartyGuid });
  const path = `${API_ENDPOINTS.CLIENT_ORDERS.DEFAULTS}?${query}`;
  const { isReachable, lastChangedAt } = getServerStatus();
  const load = async (signal?: AbortSignal) => {
    assertSearchNotAborted(signal);
    const res = !isReachable || !getServerStatus().isReachable
      ? { ok: false, status: 0, data: null, message: 'Данные контрагента для офлайна ещё не загружены' }
      : await apiClient<void, ClientOrderDefaults>(path, { timeoutMs: CLIENT_ORDERS_REQUEST_TIMEOUT_MS, expectedUserId: options.expectedUserId, signal });
    assertSearchNotAborted(signal);
    if ([401, 403].includes(Number(res.status))) throwApiError('Нет доступа к условиям заказа', res);
    if (!res.ok || !res.data) {
      const [organizations, counterparties, agreements, contracts, warehouses, addresses, priceTypes, orderOptions] = await Promise.all([
        readActiveOfflineEntityItems<any>('organizations', options.expectedUserId, {itemKey: params.organizationGuid}),
        readActiveOfflineEntityItems<any>('counterparties', options.expectedUserId, {itemKey: params.counterpartyGuid}),
        readActiveOfflineEntityItems<any>('agreements', options.expectedUserId, {counterpartyGuid: params.counterpartyGuid}),
        readActiveOfflineEntityItems<any>('contracts', options.expectedUserId, {counterpartyGuid: params.counterpartyGuid}),
        readActiveOfflineEntityItems<any>('warehouses', options.expectedUserId),
        readActiveOfflineEntityItems<any>('delivery-addresses', options.expectedUserId, {counterpartyGuid: params.counterpartyGuid}),
        readActiveOfflineEntityItems<any>('price-types', options.expectedUserId),
        readActiveOfflineEntityItems<any>('order-options', options.expectedUserId),
      ]);
      assertSearchNotAborted(signal);
      const organization = organizations.find((item) => item.guid === params.organizationGuid && isOfflineReferenceSelectable('organizations', item)) ?? null;
      const counterparty = counterparties.find((item) => item.guid === params.counterpartyGuid && isOfflineReferenceSelectable('counterparties', item)) ?? null;
      const agreementRaw = agreements.find((item) => isOfflineReferenceSelectable('agreements', item) &&
        (item.counterparty?.guid ?? item.counterpartyGuid) === params.counterpartyGuid
        && (item.organization?.guid ?? item.organizationGuid) === params.organizationGuid
      ) ?? null;
      const contractGuid = agreementRaw?.contract?.guid ?? agreementRaw?.contractGuid;
      const permittedContracts = contracts.filter(item => isOfflineReferenceSelectable('contracts', item)
        && (item.counterparty?.guid ?? item.counterpartyGuid) === params.counterpartyGuid
        && (item.organization?.guid ?? item.organizationGuid) === params.organizationGuid);
      const contractRaw = permittedContracts.find((item) => item.guid === contractGuid)
        ?? permittedContracts.find((item) =>
          (item.counterparty?.guid ?? item.counterpartyGuid) === params.counterpartyGuid
          && (item.organization?.guid ?? item.organizationGuid) === params.organizationGuid
        ) ?? null;
      const warehouseGuid = agreementRaw?.warehouse?.guid ?? agreementRaw?.warehouseGuid;
      const priceTypeGuid = agreementRaw?.priceType?.guid ?? agreementRaw?.priceTypeGuid;
      const warehouse = warehouses.find((item) => item.guid === warehouseGuid && isOfflineReferenceSelectable('warehouses', item)) ?? null;
      const priceType = priceTypes.find((item) => item.guid === priceTypeGuid && isOfflineReferenceSelectable('price-types', item)) ?? null;
      const selectableAddresses = addresses.filter(item => isOfflineReferenceSelectable('delivery-addresses', item)
        && (item.counterparty?.guid ?? item.counterpartyGuid) === params.counterpartyGuid);
      const deliveryAddress = selectableAddresses.find(item => item.isDefault)
        ?? (selectableAddresses.length === 1 ? selectableAddresses[0] : null);
      const paymentForms = orderOptions
        .filter((item) => item.kind === 'payment-form')
        .map((item) => ({ code: item.code, name: item.name || item.code }));
      const deliveryMethods = orderOptions
        .filter((item) => item.kind === 'delivery-method')
        .map((item) => ({ code: item.code, name: item.name || item.code }));
      if (counterparty && organization) {
        if (counterparty.sourceDefaults !== undefined) {
          const selected = selectOfflineSourceDefaults(counterparty, params.organizationGuid, { agreements, contracts, warehouses, priceTypes, addresses });
          return { ...selected, organization, counterparty: { ...counterparty, hasDebt: null, shipmentProhibited: null, debtReason: null, restrictionsKnown: false },
            paymentForms, deliveryMethods, invoiceRequested: false, hasDebt: null, shipmentProhibited: null, debtReason: null, restrictionsKnown: false } as ClientOrderDefaults;
        }
        const agreement = agreementRaw ? {
          ...agreementRaw,
          counterpartyGuid: agreementRaw.counterparty?.guid ?? agreementRaw.counterpartyGuid ?? null,
          organizationGuid: agreementRaw.organization?.guid ?? agreementRaw.organizationGuid ?? null,
          contractGuid: contractGuid ?? null,
          warehouseGuid: warehouseGuid ?? null,
          priceTypeGuid: priceTypeGuid ?? null,
          contract: contractRaw,
          warehouse,
          priceType,
        } : null;
        return {
          organization: organization ?? { guid: params.organizationGuid, name: params.organizationGuid },
          counterparty: { ...counterparty, hasDebt: null, shipmentProhibited: null, debtReason: null, restrictionsKnown: false },
          agreement,
          contract: contractRaw,
          warehouse,
          deliveryAddress,
          priceType,
          paymentForm: agreementRaw?.paymentForm ?? null,
          paymentForms: paymentForms.length
            ? paymentForms
            : agreementRaw?.paymentForm ? [{ code: agreementRaw.paymentForm, name: agreementRaw.paymentForm }] : [],
          deliveryMethod: contractRaw?.deliveryMethod ?? null,
          deliveryMethods: deliveryMethods.length
            ? deliveryMethods
            : contractRaw?.deliveryMethod ? [{ code: contractRaw.deliveryMethod, name: contractRaw.deliveryMethod }] : [],
          currency: agreementRaw?.currency ?? 'RUB',
          invoiceRequested: false,
          hasDebt: null,
          shipmentProhibited: null,
          restrictionsKnown: false,
          readState: {source: 'local', checkedAt: null, stale: true, refreshPending: false, verificationRequired: true},
          debtReason: null,
        } as ClientOrderDefaults;
      }
      throw new Error(getErrorMessage('Не удалось получить значения по умолчанию', res.message));
    }
    return res.data;
  };
  // Unknown accounts must never share reads. Separate local, online and
  // reconnected sessions. A completed request never acts as a cache.
  if (!Number.isSafeInteger(options.expectedUserId) || Number(options.expectedUserId) <= 0) return load(options.signal);
  const key = JSON.stringify([options.expectedUserId, lastChangedAt, path]);
  const read = isReachable ? defaultsReads : localDefaultsReads;
  return read(key, load, options.signal);
}

export async function getClientOrderSettings(options?: { offlineOnly?: boolean } & ClientOrdersReadOptions): Promise<ClientOrderSettings> {
  const res = options?.offlineOnly || !getServerStatus().isReachable
    ? { ok: false, data: null, message: 'Настройки для офлайна ещё не загружены' }
    : await apiClient<void, ClientOrderSettings>(API_ENDPOINTS.CLIENT_ORDERS.SETTINGS, options);
  if (!res.ok || !res.data) {
    const organizations = await readActiveOfflineEntityItems<ClientOrderOrganization>('organizations');
    if (organizations.length) {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      return {
        organizations,
        preferredOrganization: null,
        deliveryDateMode: 'NEXT_DAY' as const,
        deliveryDateOffsetDays: 1,
        fixedDeliveryDate: null,
        resolvedDeliveryDate: tomorrow.toISOString(),
        deliveryDateIssue: null,
        deliveryDateIssueMessage: null,
        currency: 'RUB' as const,
      };
    }
    throw new Error(getErrorMessage('Не удалось загрузить настройки заказов клиентов', res.message));
  }
  return res.data;
}

export async function updateClientOrderSettings(payload: {
  preferredOrganizationGuid?: string | null;
  deliveryDateMode?: 'NEXT_DAY' | 'OFFSET_DAYS' | 'FIXED_DATE';
  deliveryDateOffsetDays?: number;
  fixedDeliveryDate?: string | null;
}) {
  const res = await apiClient<typeof payload, ClientOrderSettings>(API_ENDPOINTS.CLIENT_ORDERS.SETTINGS, {
    method: 'PUT',
    body: payload,
  });
  if (!res.ok || !res.data) throw new Error(getErrorMessage('Не удалось обновить настройки заказов клиентов', res.message));
  return res.data;
}

export async function getClientOrderReferenceDetails(kind: ClientOrderReferenceKind, guid: string) {
  const res = await apiClient<void, ClientOrderReferenceDetails>(API_ENDPOINTS.CLIENT_ORDERS.REFERENCE_DETAILS(kind, guid));
  if (!res.ok || !res.data) throw new Error(getErrorMessage('Не удалось загрузить карточку реквизита', res.message));
  return res.data;
}

// A picker may have several observers (filters, document, background verification).
// Share only identical in-flight reads in one account, never a settled snapshot.
const selectorReads = createProductBatchQueue<PagedResult<unknown>>();
async function getPagedSelector<T>(
  endpoint: string,
  params: Record<string, string | number | boolean | undefined | null>,
  fallbackMessage: string,
  options: ClientOrdersReadOptions = {},
  fresh = false,
  background = false,
) {
  const query = buildQuery(params);
  const path = query ? `${endpoint}?${query}` : endpoint;
  function pricePageAfterRefresh(page: PagedResult<T>): PagedResult<T> {
    const state = page.meta.readState;
    if (endpoint !== API_ENDPOINTS.CLIENT_ORDERS.PRICE_TYPES || page.items.length || !state || state.refreshPending) return page;
    const refreshPaused = state.source !== 'verified-snapshot' && !!(page.meta.pending || page.meta.incomplete);
    return { ...page, meta: { ...page.meta, pending: false, refreshPaused } };
  }
  const transport = async (signal?: AbortSignal) => {
    const res = await apiClient<void, { items: T[]; canManage?: boolean; canAdd?: boolean }>(path, {
      timeoutMs: CLIENT_ORDERS_REQUEST_TIMEOUT_MS,
      ...(signal ? { signal } : {}),
      ...(options.expectedUserId === undefined ? {} : {expectedUserId: options.expectedUserId}),
    });
    if (!res.ok || !res.data) throwApiError(fallbackMessage, res);
    return pricePageAfterRefresh(mapPagedResponse<T>(res, fallbackMessage));
  };
  const key = !fresh && (!options.signal || background || endpoint === API_ENDPOINTS.CLIENT_ORDERS.PRODUCTS) && Number.isSafeInteger(options.expectedUserId) && Number(options.expectedUserId) > 0
    ? JSON.stringify([options.expectedUserId, path]) : null;
  const load = (lowPriority = background) => key
    ? selectorReads(key, transport, options.signal, lowPriority) as Promise<PagedResult<T>>
    : transport(options.signal);
  const result = await (fresh || options.signal || options.expectedUserId !== undefined ? load() : dedupeRead(`GET ${path}`, load));
  if (endpoint !== API_ENDPOINTS.CLIENT_ORDERS.PRODUCTS && result.meta.readState?.refreshPending && options.signal && options.onRefresh) {
    void refreshPendingSnapshot(result, value => !!value.meta.readState?.refreshPending,
      value => pricePageAfterRefresh({...value, meta: {...value.meta, readState: value.meta.readState ? {...value.meta.readState, refreshPending: false} : undefined}}),
      async () => {
        try {return await load(true);}
        catch (error) {
          const status = (error as {status?: number})?.status;
          if (status === 401 || status === 403) return {items: [], meta: {accessDenied: true, accessStatus: status}} satisfies PagedResult<T>;
          throw error;
        }
      }, options.onRefresh, options.signal);
  }
  return result;
}

function assertSearchNotAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw Object.assign(new Error('Запрос отменён.'), { name: 'AbortError', status: 499 });
}

async function getReferenceSelector<T>(
  loadOnline: () => Promise<PagedResult<T>>,
  loadOffline: () => Promise<PagedResult<T> | null>,
  signal?: AbortSignal,
  preferLocal = false,
): Promise<PagedResult<T>> {
  assertSearchNotAborted(signal);
  let attemptedOffline = false;
  const readOffline = async () => {
    assertSearchNotAborted(signal);
    if (attemptedOffline) return null;
    attemptedOffline = true;
    try {
      const result = await loadOffline();
      assertSearchNotAborted(signal);
      return result;
    }
    catch { assertSearchNotAborted(signal); return null; }
  };
  if (preferLocal || !getServerStatus().isReachable) {
    const local = await readOffline();
    if (local) return local;
    // An earlier network failure is not proof that the device is still offline.
    // Without usable local data, try the API rather than returning an empty list.
  }
  try {
    assertSearchNotAborted(signal);
    const result = await loadOnline();
    assertSearchNotAborted(signal);
    return result;
  } catch (error) {
    assertSearchNotAborted(signal);
    const status = (error as { status?: number } | null)?.status;
    const transientStatus = status === 0 || status === 408 || status === 502 || status === 503 || status === 504;
    // Never hide authorization, validation or cancellation failures behind cached data.
    if (transientStatus || (status === undefined && isNetworkUnavailableError(error))) {
      const local = await readOffline();
      if (local) return local;
    }
    throw error;
  }
}

async function getOfflineSelector<T>(
  entity: OfflineEntity,
  params: { search?: string; limit?: number; offset?: number; organizationGuid?: string; counterpartyGuid?: string },
  mapper: (item: any) => T,
  expectedUserId?: number
) {
  const scopedDelivery = entity === 'delivery-addresses' && expectedUserId !== undefined;
  if (scopedDelivery) {
    if (!await readOfflineDatasetMeta(String(expectedUserId), entity)) return null;
  } else if (!(await (expectedUserId === undefined ? hasActiveOfflineEntity(entity) : hasActiveOfflineEntity(entity, expectedUserId)))) return null;
  const scoped = params.counterpartyGuid && (entity === 'agreements' || entity === 'contracts' || entity === 'delivery-addresses');
  const stored = await (scopedDelivery ? readOfflineEntityItems<any>(String(expectedUserId), entity)
    : expectedUserId === undefined ? readActiveOfflineEntityItems<any>(entity)
    : scoped ? readActiveOfflineEntityItems<any>(entity, expectedUserId, {counterpartyGuid: params.counterpartyGuid!})
    : readActiveOfflineEntityItems<any>(entity, expectedUserId));
  const customerReference = entity === 'agreements' || entity === 'contracts';
  // A confirmed empty customer reference set can result from closure/revocation.
  // Preserve the existing reconnection probe for other empty legacy datasets.
  if (!stored.length && !customerReference && !scopedDelivery) return null;
  const sourceCustomer = entity === 'agreements' && params.organizationGuid && params.counterpartyGuid
    ? (await readActiveOfflineEntityItems<any>('counterparties', expectedUserId, {itemKey: params.counterpartyGuid})).find(row => row.guid === params.counterpartyGuid && row.isActive !== false) : null;
  const mappedAgreement = sourceCustomer ? offlineSourceDefaultsPayload(sourceCustomer, params.organizationGuid!)?.agreementGuid : null;
  const search = (params.search || '').trim().toLocaleLowerCase('ru');
  const all = stored.filter((item) => {
    if (!isOfflineReferenceSelectable(entity, item) || (customerReference && !params.counterpartyGuid)) return false;
    const counterpartyGuid = item.counterpartyGuid ?? item.counterparty?.guid;
    const organizationGuid = item.organizationGuid ?? item.organization?.guid;
    if (params.counterpartyGuid && counterpartyGuid !== params.counterpartyGuid
      && !(entity === 'agreements' && !counterpartyGuid && item.guid === mappedAgreement)) return false;
    if (params.organizationGuid && (customerReference || organizationGuid) && organizationGuid !== params.organizationGuid) return false;
    if (!search) return true;
    return [item.guid, item.name, item.fullName, item.number, item.inn, item.kpp, item.code, item.fullAddress]
      .some((value) => String(value || '').toLocaleLowerCase('ru').includes(search));
  });
  const offset = Math.max(0, params.offset || 0);
  const limit = Math.max(1, params.limit || 25);
  const page = all.slice(offset, offset + limit).map(mapper);
  return {
    items: page,
    meta: { total: all.length, count: page.length, limit, offset, hasMore: offset + page.length < all.length },
    localOffline: true as const,
  };
}

export async function searchClientOrderCounterparties(params?: {
  searchMode?: 'counterparties' | 'addresses';
  search?: string;
  limit?: number;
  offset?: number;
  includeInactive?: boolean;
  managerOnly?: boolean;
  organizationGuid?: string;
  debtStatus?: ClientOrderDebtStatus;
  preferLocal?: boolean;
}, options: ClientOrdersReadOptions = {}) {
  const { preferLocal, ...input } = params || {};
  const { expectedUserId } = options;
  const search = input.search?.trim() || '';
  const coordinateSearch = /^[+-]?\d{1,2}[.,]\d+\s*[,;\s]\s*[+-]?\d{1,3}[.,]\d+$/.test(search);
  // The offline catalog contains only the current manager's counterparties.
  const localFirst = preferLocal === true && input.managerOnly === true
    && expectedUserId !== undefined && Number.isSafeInteger(expectedUserId) && expectedUserId > 0
    && !input.includeInactive && (!input.debtStatus || input.debtStatus === 'all') && !coordinateSearch;
  const offlineCustomer = (item: ClientOrderCounterpartyOption) => ({
    ...item, hasDebt: null, shipmentProhibited: null, debtReason: null, restrictionsKnown: false,
  });
  return getReferenceSelector(
    () => getPagedSelector<ClientOrderCounterpartyOption>(
      API_ENDPOINTS.CLIENT_ORDERS.COUNTERPARTIES,
      { ...input, debtStatus: input.debtStatus ?? 'all' },
      'Не удалось загрузить контрагентов', options
    ),
    async () => {
      if (input.debtStatus && input.debtStatus !== 'all') return null;
      if (expectedUserId && expectedUserId > 0) {
        if (localFirst && input.searchMode === 'addresses'
          && !await hasActiveOfflineEntity('delivery-addresses', expectedUserId)) return null;
        const offset = Math.max(0, input.offset || 0);
        const limit = Math.max(1, input.limit || 25);
        const page = await readOfflineCustomerPage<ClientOrderCounterpartyOption>(
          expectedUserId, search, limit, offset, options.signal, input.organizationGuid,
          ...(input.searchMode ? [input.searchMode] as const : [] as const));
        if (!page || (localFirst && page.total === 0 && getServerStatus().isReachable)) return null;
        const items = page.items.map(offlineCustomer);
        return {items, localOffline: true, meta: {
          total: page.total, count: items.length, limit, offset, hasMore: offset + items.length < page.total,
        }};
      }
      if (input.searchMode === 'addresses') return null;
      return getOfflineSelector<ClientOrderCounterpartyOption>('counterparties', input, offlineCustomer, options.expectedUserId);
    }, options.signal, localFirst
  );
}

export async function searchClientOrderAgreements(params?: {
  counterpartyGuid?: string;
  organizationGuid?: string;
  search?: string;
  limit?: number;
  offset?: number;
  includeInactive?: boolean;
}, options: ClientOrdersReadOptions = {}) {
  const input = params || {};
  return getReferenceSelector(
    async () => {
      const page = await getPagedSelector<ClientOrderAgreementOption>(
        API_ENDPOINTS.CLIENT_ORDERS.AGREEMENTS, input, 'Не удалось загрузить соглашения', options
      );
      return {...page, items: page.items.map(sanitizeAgreementSuggestions)};
    },
    async () => {
      const [warehouses, priceTypes] = await Promise.all([
        readActiveOfflineEntityItems<any>('warehouses', options.expectedUserId),
        readActiveOfflineEntityItems<any>('price-types', options.expectedUserId),
      ]);
      return getOfflineSelector<ClientOrderAgreementOption>('agreements', input, (raw) => {
        const item = hydrateOfflineAgreementSuggestions(raw, warehouses, priceTypes);
        return {
          ...item,
          counterpartyGuid: item.counterparty?.guid ?? item.counterpartyGuid ?? null,
          organizationGuid: item.organization?.guid ?? item.organizationGuid ?? null,
          contractGuid: item.contract?.guid ?? item.contractGuid ?? null,
          warehouseGuid: item.warehouse?.guid ?? item.warehouseGuid ?? null,
          priceTypeGuid: item.priceType?.guid ?? item.priceTypeGuid ?? null,
        };
      }, options.expectedUserId);
    }, options.signal
  );
}

export async function searchClientOrderContracts(params?: {
  counterpartyGuid?: string;
  organizationGuid?: string;
  search?: string;
  limit?: number;
  offset?: number;
  includeInactive?: boolean;
}, options: ClientOrdersReadOptions = {}) {
  const input = params || {};
  return getReferenceSelector(
    () => getPagedSelector<ClientOrderContractOption>(
      API_ENDPOINTS.CLIENT_ORDERS.CONTRACTS, input, 'Не удалось загрузить договоры', options
    ),
    () => getOfflineSelector<ClientOrderContractOption>('contracts', input, (item) => ({
      ...item,
      counterpartyGuid: item.counterparty?.guid ?? item.counterpartyGuid ?? null,
      organizationGuid: item.organization?.guid ?? item.organizationGuid ?? null,
    }), options.expectedUserId), options.signal
  );
}

export async function searchClientOrderWarehouses(params?: {
  counterpartyGuid?: string;
  organizationGuid?: string;
  search?: string;
  limit?: number;
  offset?: number;
  includeInactive?: boolean;
}, options: ClientOrdersReadOptions = {}) {
  const input = params || {};
  return getReferenceSelector(
    () => getPagedSelector<ClientOrderWarehouseOption>(
      API_ENDPOINTS.CLIENT_ORDERS.WAREHOUSES, input, 'Не удалось загрузить склады', options
    ),
    () => getOfflineSelector<ClientOrderWarehouseOption>('warehouses', input, (item) => item, options.expectedUserId), options.signal
  );
}

export async function searchClientOrderPriceTypes(params?: {
  search?: string;
  limit?: number;
  offset?: number;
  includeInactive?: boolean;
}, options: ClientOrdersReadOptions = {}) {
  const input = params || {};
  return getReferenceSelector(
    () => getPagedSelector<ClientOrderPriceTypeOption>(
      API_ENDPOINTS.CLIENT_ORDERS.PRICE_TYPES, input, 'Не удалось загрузить виды цен', options
    ),
    () => getOfflineSelector<ClientOrderPriceTypeOption>('price-types', input, (item) => item, options.expectedUserId), options.signal
  );
}

export async function searchClientOrderDeliveryAddresses(params?: {
  counterpartyGuid?: string;
  organizationGuid?: string;
  search?: string;
  limit?: number;
  offset?: number;
  includeInactive?: boolean;
}, options: ClientOrdersReadOptions = {}, fresh = false) {
  const input = params || {};
  return getReferenceSelector(
    () => getPagedSelector<ClientOrderDeliveryAddressOption>(
      API_ENDPOINTS.CLIENT_ORDERS.DELIVERY_ADDRESSES, input, 'Не удалось загрузить адреса доставки', options, fresh
    ),
    () => getOfflineSelector<ClientOrderDeliveryAddressOption>('delivery-addresses', input, (item) => ({
      ...item,
      counterpartyGuid: item.counterparty?.guid ?? item.counterpartyGuid ?? null,
      ...(options.expectedUserId === undefined ? {} : { canManage: false }),
    }), options.expectedUserId), options.signal
  );
}

export async function searchClientOrderProducts(params: {
  purchasedOnly?: boolean;
  historyUserId?: string;
  historyFetchedAt?: string;
  search?: string;
  organizationGuid?: string;
  counterpartyGuid?: string;
  agreementGuid?: string;
  warehouseGuid?: string;
  priceTypeGuid?: string;
  inStockOnly?: boolean;
  limit?: number;
  offset?: number;
}, options: {
  signal?: AbortSignal;
  onRefresh?: (result: PagedResult<ClientOrderProduct>) => void;
  onPreview?: (items: ClientOrderProduct[]) => void;
  pageSource?: 'local' | 'api';
  visibleRefresh?: boolean;
  expectedUserId?: number;
} = {}): Promise<PagedResult<ClientOrderProduct> & { localCatalog?: true }> {
  assertSearchNotAborted(options.signal);
  if (!params.offset) scheduleProductCatalogSync();
  const { historyUserId: _localUser, historyFetchedAt: _localSnapshot, ...query } = params;
  const readLocal = async () => {
    const local = await searchCatalogProducts(params.search || '', params.limit || 50, params.offset || 0, {
      priceTypeGuid: params.priceTypeGuid,
      warehouseGuid: params.warehouseGuid,
      organizationGuid: params.organizationGuid,
      inStockOnly: params.inStockOnly,
      purchasedOnly: params.purchasedOnly,
      historyUserId: options.expectedUserId?.toString() ?? params.historyUserId,
      historyFetchedAt: params.historyFetchedAt,
      counterpartyGuid: params.counterpartyGuid?.toLowerCase(),
      signal: options.signal,
    });
    if (local) {
      return {
        items: local.items,
        meta: {
          total: local.total,
          count: local.items.length,
          limit: params.limit || 50,
          offset: params.offset || 0,
          hasMore: local.hasMore,
        },
        localCatalog: true as const,
      };
    }
    return null;
  };
  // SQLite and the server have different rankings. Never splice their offsets together.
  if (options.pageSource === 'local') {
    const page = await readLocal();
    assertSearchNotAborted(options.signal);
    if (!page) throw new Error('Локальный каталог недоступен');
    return page;
  }
  const online = (signal = options.signal) => getPagedSelector<ClientOrderProduct>(
    API_ENDPOINTS.CLIENT_ORDERS.PRODUCTS, query, 'Не удалось загрузить номенклатуру', {...options, signal});
  let localRead: ReturnType<typeof readLocal> | undefined;
  const local = () => localRead ??= readLocal();
  const {signal, onPreview, expectedUserId} = options;
  const result = options.pageSource === 'api' ? await online() : await getReferenceSelector(
    () => signal && onPreview && !params.offset && Number(expectedUserId) > 0 && getServerStatus().isReachable
      ? loadWithProductPreview(signal, online, local, onPreview) : online(),
    local, signal,
  );
  // The mobile picker can update individual products. A pending page still
  // needs a full read because its membership and order can change.
  const viewportOwnsRefresh = options.visibleRefresh && !result.meta.readState?.refreshPending
    && result.items.length > 0 && result.items.every(item => item.freshness?.source === 'local-read-model');
  if (!viewportOwnsRefresh && options.signal && options.onRefresh) {
    void refreshPendingProductSearch(result, () => getPagedSelector<ClientOrderProduct>(API_ENDPOINTS.CLIENT_ORDERS.PRODUCTS, query, 'Не удалось загрузить номенклатуру', {signal: options.signal, expectedUserId: options.expectedUserId}, false, true), options.onRefresh, options.signal);
  }
  return result;
}

const productBatchQueue = createProductBatchQueue<ClientOrderProduct[]>();
// A stalled transport must never block a local read after connectivity drops.
const localProductBatchQueue = createProductBatchQueue<ClientOrderProduct[]>();
const PRODUCT_BATCH_LIMIT = 200;
export async function getClientOrderProductsBatch(payload: {
  productGuids: string[];
  pickerVisible?: true;
  organizationGuid?: string;
  counterpartyGuid?: string;
  agreementGuid?: string;
  warehouseGuid?: string;
  priceTypeGuid?: string;
  receiptPriceAt?: string;
}, options: { onlineOnly?: boolean; expectedUserId?: number; signal?: AbortSignal; priority?: 'visible' | 'background' } = {}): Promise<ClientOrderProduct[]> {
  assertSearchNotAborted(options.signal);
  const session = ownProfileFence();
  const productGuids = [...new Set(payload.productGuids)].sort();
  // Keep a large document bounded even before the global queue, including SQLite binds.
  const limit = payload.pickerVisible ? 25 : PRODUCT_BATCH_LIMIT;
  if (productGuids.length > limit) {
    const products: ClientOrderProduct[] = [];
    for (let start = 0; start < productGuids.length; start += limit) {
      products.push(...await getClientOrderProductsBatch({
        ...payload, productGuids: productGuids.slice(start, start + limit),
      }, options));
    }
    return products;
  }
  const scoped = !options.onlineOnly && (options.expectedUserId === undefined || (Number.isSafeInteger(options.expectedUserId) && options.expectedUserId > 0));
  const contextKey = JSON.stringify({
    userId: options.expectedUserId,
    session: session.session,
    pickerVisible: payload.pickerVisible,
    organizationGuid: payload.organizationGuid || '',
    counterpartyGuid: payload.counterpartyGuid || '',
    agreementGuid: payload.agreementGuid || '',
    warehouseGuid: payload.warehouseGuid || '',
    priceTypeGuid: payload.priceTypeGuid || '',
    receiptPriceAt: payload.receiptPriceAt || '',
  });
  const now = Date.now();
  const cachedByGuid = new Map<string, ClientOrderProduct>();
  const missingGuids: string[] = [];
  for (const guid of productGuids) {
    const cached = scoped ? productBatchValueCache.get(`${contextKey}|${guid}`, now) : undefined;
    if (cached) {
      cachedByGuid.set(guid, cached);
    } else {
      missingGuids.push(guid);
    }
  }
  if (!missingGuids.length) return productGuids.map((guid) => cachedByGuid.get(guid)!).filter(Boolean);

  const requestPayload = { ...payload, productGuids: missingGuids };
  const key = scoped ? JSON.stringify([contextKey, missingGuids]) : null;
  const background = options.priority === 'background';
  const local = (signal?: AbortSignal) => localProductBatchQueue(key, () => getCatalogProductsByGuids(missingGuids, {
    priceTypeGuid: payload.priceTypeGuid,
    warehouseGuid: payload.warehouseGuid,
    organizationGuid: payload.organizationGuid,
    historyUserId: options.expectedUserId?.toString(),
  }), signal, background);
  const offline = !getServerStatus().isReachable;
  if (offline && (options.onlineOnly || payload.pickerVisible)) throw new Error('Для уточнения цены требуется подключение');
  const freshItems = offline ? await local(options.signal) : await productBatchQueue(key, async signal => {
    const res = await apiClient<typeof requestPayload, { items: ClientOrderProduct[] }>(
      API_ENDPOINTS.CLIENT_ORDERS.PRODUCTS_BATCH,
      { method: 'POST', body: requestPayload, timeoutMs: payload.pickerVisible ? 4000 : CLIENT_ORDERS_REQUEST_TIMEOUT_MS,
        ...(options.signal ? { signal } : {}),
        ...(options.expectedUserId === undefined ? {} : { expectedUserId: options.expectedUserId }) }
    );
    assertSearchNotAborted(signal);
    if (!res.ok || !res.data) {
      if (!options.onlineOnly && !payload.pickerVisible && [0, 408, 503, 504].includes(res.status)) return local(signal);
      throw Object.assign(new Error(getErrorMessage('Не удалось обновить цены и остатки товаров', res.message)), {status: res.status});
    }
    const items = Array.isArray(res.data.items) ? res.data.items : [];
    // Never mix offline fallback values with a later online read.
    if (scoped && ownProfileSessionMatches(session)) {
      const receivedAt = Date.now();
      for (const item of items) {
        if (item.freshness?.commercialPending || item.freshness?.receiptPricePending) continue;
        productBatchValueCache.set(`${contextKey}|${item.guid}`, item, receivedAt);
      }
    }
    return items;
  }, options.signal, background);
  assertSearchNotAborted(options.signal);
  if (!ownProfileSessionMatches(session)) {
    throw Object.assign(new Error('Сеанс изменился во время загрузки данных товаров.'), { name: 'AbortError' });
  }
  for (const item of freshItems) cachedByGuid.set(item.guid, item);
  return productGuids.map((guid) => cachedByGuid.get(guid)).filter((item): item is ClientOrderProduct => !!item);
}

export type PickerImage = Pick<ClientOrderProduct, 'guid' | 'images' | 'imageThumbUrl' | 'imagePreviewUrl' | 'imageHash'>;

const pickerImageQueue = createProductBatchQueue<PickerImage[]>();

// This route may return only image metadata. Never cache it as a price/stock batch.
export async function getPickerImages(payload: Parameters<typeof getClientOrderProductsBatch>[0],
  expectedUserId: number, signal: AbortSignal): Promise<PickerImage[]> {
  if (!getServerStatus().isReachable || !payload.productGuids.length || signal.aborted) return [];
  const body = {...payload, productGuids: [...new Set(payload.productGuids)].sort(), imagesOnly: true};
  const key = JSON.stringify([expectedUserId, body]);
  return pickerImageQueue(key, async transport => {
    const res = await apiClient<typeof body, {items: PickerImage[]}>(API_ENDPOINTS.CLIENT_ORDERS.PRODUCTS_BATCH,
      {method: 'POST', body, expectedUserId, signal: transport, timeoutMs: 8000});
    if (!res.ok || !res.data) throwApiError('Не удалось загрузить фотографии', res);
    return res.data.items;
  }, signal, true);
}

export async function createClientOrder(payload: any) {
  const res = await apiClient<typeof payload, ClientOrder>(API_ENDPOINTS.CLIENT_ORDERS.LIST, {
    method: 'POST',
    body: payload,
  });
  if (!res.ok || !res.data) throwApiError('Не удалось создать заказ клиента', res);
  return normalizeClientOrder(res.data);
}

export async function putClientOrderByClientId(
  clientOrderId: string,
  payload: any,
  options: {
    clientRevision: number;
    intent: 'SAVE' | 'SUBMIT';
    offlineReview?: { pricePolicy: 'ASK' | 'USE_CURRENT' | 'KEEP_DRAFT'; snapshotSyncedAt?: string };
  }
) {
  const body = { ...payload, ...options };
  const res = await apiClient<typeof body, ClientOrder>(
    API_ENDPOINTS.CLIENT_ORDERS.BY_CLIENT_ID(clientOrderId),
    {
      method: 'PUT',
      body,
      timeoutMs: CLIENT_ORDERS_REQUEST_TIMEOUT_MS,
    }
  );
  if (!res.ok || !res.data) {
    throwApiError('Не удалось сохранить заказ клиента', res);
  }
  return normalizeClientOrder(res.data);
}

export async function previewClientOrderAmendment(clientOrderId: string, payload: any, expectedUserId?: number): Promise<ClientOrderAmendmentReview> {
  const res = await apiClient<any, ClientOrderAmendmentReview>(`${API_ENDPOINTS.CLIENT_ORDERS.BY_CLIENT_ID(clientOrderId)}/review`, {
    method: 'POST', body: payload, timeoutMs: 15_000, networkRetryCount: 0, expectedUserId,
  });
  if (!res.ok || !res.data) throwApiError('Не удалось согласовать изменения. Локальная копия сохранена.', res);
  return res.data;
}

export async function getClientOrderByClientId(clientOrderId: string, options: Pick<ClientOrdersReadOptions, 'expectedUserId' | 'signal'> = {}) {
  const res = await apiClient<void, ClientOrder>(API_ENDPOINTS.CLIENT_ORDERS.BY_CLIENT_ID(clientOrderId), {
    timeoutMs: CLIENT_ORDERS_REQUEST_TIMEOUT_MS,
    ...options,
  });
  if (!res.ok || !res.data) throwApiError('Не удалось сверить заказ клиента', res);
  return normalizeClientOrder(res.data);
}

/** Lightweight connectivity probe, independent of 1C and editor contents. */
export async function probeClientOrdersConnection() {
  const result = await apiClient('/health', { skipAuth: true, timeoutMs: 4000, networkRetryCount: 0 });
  return result.ok;
}

/** Recovery only: this endpoint never queues an order or contacts 1C. */
export async function backupClientOrderDraft(clientOrderId: string, clientRevision: number, payload: object, order: ClientOrder) {
  const body = { clientRevision, payload, order };
  const res = await apiClient<typeof body, { clientRevision: number; savedAt: string; submittedOrderGuid: string | null }>(
    `/api/client-orders/draft-backups/${encodeURIComponent(clientOrderId)}`,
    { method: 'PUT', body, timeoutMs: 15000 }
  );
  if (!res.ok || !res.data) throwApiError('Не удалось сохранить копию черновика в API', res);
  return res.data;
}

export async function updateClientOrder(guid: string, payload: any) {
  const res = await apiClient<typeof payload, ClientOrder>(API_ENDPOINTS.CLIENT_ORDERS.DETAIL(guid), {
    method: 'PATCH',
    body: payload,
  });
  if (!res.ok || !res.data) throwApiError('Не удалось обновить заказ клиента', res);
  return normalizeClientOrder(res.data);
}

export async function deleteClientOrder(guid: string, options: Pick<ClientOrdersReadOptions, 'expectedUserId'> = {}) {
  const res = await apiClient<void, { deleted: boolean; guid: string }>(API_ENDPOINTS.CLIENT_ORDERS.DELETE(guid), {
    method: 'DELETE',
    ...options,
  });
  if (!res.ok || !res.data) throw new Error(getErrorMessage('Не удалось удалить черновик заказа клиента', res.message));
  return res.data;
}

export async function submitClientOrder(guid: string, revision: number, geoEvents?: OrderGeoEventInput[]) {
  const res = await apiClient<{ revision: number; geoEvents?: OrderGeoEventInput[] }, ClientOrder>(API_ENDPOINTS.CLIENT_ORDERS.SUBMIT(guid), {
    method: 'POST',
    body: { revision, geoEvents },
    timeoutMs: CLIENT_ORDERS_REQUEST_TIMEOUT_MS,
  });
  if (!res.ok || !res.data) throw new Error(getErrorMessage('Не удалось отправить заказ клиента', res.message));
  return normalizeClientOrder(res.data);
}

export async function unqueueClientOrder(guid: string, revision: number) {
  const res = await apiClient<{ revision: number }, ClientOrder>(API_ENDPOINTS.CLIENT_ORDERS.UNQUEUE(guid), {
    method: 'POST',
    body: { revision },
  });
  if (!res.ok || !res.data) throw new Error(getErrorMessage('Не удалось снять заказ с очереди', res.message));
  return normalizeClientOrder(res.data);
}

export async function restoreClientOrder(guid: string, revision: number) {
  const res = await apiClient<{ revision: number }, ClientOrder>(API_ENDPOINTS.CLIENT_ORDERS.RESTORE(guid), {
    method: 'POST',
    body: { revision },
  });
  if (!res.ok || !res.data) throw new Error(getErrorMessage('Не удалось восстановить заказ клиента', res.message));
  return normalizeClientOrder(res.data);
}

export async function copyClientOrder(guid: string, revision?: number, expectedUserId?: number) {
  const res = await apiClient<{ revision?: number }, ClientOrder>(API_ENDPOINTS.CLIENT_ORDERS.COPY(guid), {
    method: 'POST',
    body: revision ? { revision } : {},
    timeoutMs: CLIENT_ORDERS_REQUEST_TIMEOUT_MS,
    networkRetryCount: 0,
    ...(expectedUserId === undefined ? {} : { expectedUserId }),
  });
  if (!res.ok || !res.data) throwApiError('Не удалось скопировать заказ клиента', res);
  return normalizeClientOrder(res.data);
}

export async function cancelClientOrder(guid: string, revision: number, reason?: string) {
  const res = await apiClient<{ revision: number; reason?: string }, ClientOrder>(API_ENDPOINTS.CLIENT_ORDERS.CANCEL(guid), {
    method: 'POST',
    body: { revision, reason },
  });
  if (!res.ok || !res.data) throw new Error(getErrorMessage('Не удалось отменить заказ клиента', res.message));
  return normalizeClientOrder(res.data);
}

/** Partial canonical server state, not an editable document or a new receipt. */
export type ClientOrderState = Pick<ClientOrder, 'guid' | 'appGuid' | 'clientOrderId' | 'clientRevision'
  | 'revision' | 'source' | 'status' | 'syncState' | 'number1c' | 'date1c' | 'isPostedIn1c'
  | 'hasRealization' | 'deliveryDate' | 'totalAmount' | 'itemsCount' | 'lastExportError' | 'last1cError'
  | 'cancelRequestedAt' | 'queuedAt' | 'sentTo1cAt' | 'createdAt' | 'updatedAt' | 'createdByUser' | 'acceptedClientOperation'> & {
    reconciliationInput?: OrderReconciliationInput | null;
  };

export async function getClientOrderStates(identifiers: string[], userId: string, proofClientOrderIds: string[] = [], reconciliationClientOrderIds: string[] = []): Promise<ClientOrderState[]> {
  const ids = [...new Set(identifiers.filter(Boolean))].slice(0, 50);
  if (!ids.length) return [];
  const res = await apiClient<{ identifiers: string[]; proofClientOrderIds: string[]; reconciliationClientOrderIds?: string[] }, { items: ClientOrderState[] }>('/api/client-orders/states', {
    method: 'POST', body: { identifiers: ids, proofClientOrderIds: proofClientOrderIds.filter(id => ids.includes(id)).slice(0, 50),
      ...(reconciliationClientOrderIds.length ? { reconciliationClientOrderIds: reconciliationClientOrderIds.filter(id => ids.includes(id)).slice(0, 50) } : {}) },
    expectedUserId: userId, timeoutMs: 15_000,
  });
  if (!res.ok || !res.data) throw new Error(getErrorMessage('Не удалось проверить состояние заказов', res.message));
  return res.data.items;
}
