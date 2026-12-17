import {
  type ClientOrder,
  type ClientOrderItem,
  type ClientOrderProduct,
  type ClientOrdersReferenceData,
} from '@/utils/clientOrdersService';
import type { OrderGeoEventInput } from '@/utils/orderGeo';
import { amendmentStatusLabel, submittedVersionOf } from './lib/orderSubmissionPresentation';
import { getClientOrderItems } from './lib/orderItems';
export { getClientOrderItems, getClientOrderItemsCount } from './lib/orderItems';

export const DEFAULT_ORDER_CURRENCY = 'RUB';

type DraftUnit = { guid?: string | null; name?: string | null; symbol?: string | null };
type DraftPackage = {
  guid: string;
  name: string;
  multiplier?: number | null;
  weight?: number | null;
  weightUnit?: DraftUnit | null;
  isDefault?: boolean;
  unit?: DraftUnit | null;
};

export type DraftItem = {
  key: string;
  lineGuid: string;
  productGuid: string;
  productName: string;
  productCode?: string | null;
  productArticle?: string | null;
  productSku?: string | null;
  productIsWeight?: boolean | null;
  productWeight?: number | null;
  weightUnit?: DraftUnit | null;
  imageThumbUrl?: string | null;
  imagePreviewUrl?: string | null;
  imageHash?: string | null;
  images?: ClientOrderProduct['images'];
  quantity: string;
  packageGuid?: string | null;
  manualPrice: string;
  discountPercent: string;
  comment: string;
  basePrice?: number | null;
  receiptPrice?: number | null;
  currency?: string | null;
  priceSource?: string | null;
  priceTypeGuid?: string | null;
  priceTypeName?: string | null;
  isCancelled?: boolean;
  cancelReasonGuid?: string | null;
  cancelReasonName?: string | null;
  cancelReason?: string | null;
  cancelledAmount?: number | null;
  baseUnit?: DraftUnit | null;
  stock?: ClientOrderProduct['stock'] | null;
  packagesLoaded?: boolean;
  packages: DraftPackage[];
};

export type DraftOrder = {
  contentToken?: string;
  guid?: string | null;
  clientOrderId?: string | null;
  clientRevision: number;
  geoEvents?: OrderGeoEventInput[];
  revision: number;
  organizationGuid: string;
  counterpartyGuid: string;
  agreementGuid: string;
  contractGuid: string;
  warehouseGuid: string;
  deliveryAddressGuid: string;
  deliveryDate?: string | null;
  paymentForm?: string | null;
  deliveryMethod?: string | null;
  comment: string;
  currency: string;
  priceTypeGuid?: string | null;
  priceTypeName?: string | null;
  generalDiscountPercent: string;
  invoiceRequested: boolean;
  items: DraftItem[];
};

export type ClientOrderDeliveryFilter = 'delivery' | 'pickup';

export type ClientOrdersFilters = {
  search: string;
  statuses: string[];
  counterpartyGuid: string;
  amountMin: string;
  amountMax: string;
  deliveryDateFrom: string;
  deliveryDateTo: string;
  deliveryMethod: ClientOrderDeliveryFilter | '';
  updatedFrom: string;
  updatedTo: string;
  itemsMin: string;
  itemsMax: string;
  syncState: string;
  organizationGuid: string;
  warehouseGuid: string;
  priceTypeGuid: string;
  hasNumber1c: string;
  onlyProblems: boolean;
};

export type LayoutTier = 'phone' | 'tablet' | 'laptop' | 'desktop' | 'wide';
export type EditorPaneTier = 'cards' | 'compact' | 'medium' | 'wide';

export type ClientOrdersResponsiveMetrics = {
  pageX: number;
  pageY: number;
  stackGap: number;
  panelPadding: number;
  panelRadius: number;
  listPaneWidth: number;
  titleSize: number;
  subtitleSize: number;
  sectionTitleSize: number;
  actionButtonSize: number;
  actionIconSize: number;
  actionGap: number;
  fieldHeight: number;
  fieldFontSize: number;
  fieldLabelSize: number;
  fieldGap: number;
  chipFontSize: number;
  cardPadding: number;
  cardGap: number;
  cardTitleSize: number;
  cardMetaSize: number;
  toolbarGap: number;
  toolbarSearchMaxWidth: number;
  tableCellX: number;
  tableCellY: number;
  itemTitleSize: number;
  itemMetaSize: number;
  itemMaxLines: number;
  narrowRowGap: number;
  narrowControlHeight: number;
  narrowQtyWidth: number;
  narrowPackageWidth: number;
  narrowPriceWidth: number;
  itemsBottomInset: number;
  compactStaticFieldHorizontalPadding: number;
  dialogRadius: number;
  dialogPadding: number;
  stickyOffset: number;
};

export function resolveClientOrdersLayoutTier(width: number): LayoutTier {
  if (width < 760) return 'phone';
  if (width < 1024) return 'tablet';
  if (width < 1280) return 'laptop';
  if (width < 1600) return 'desktop';
  return 'wide';
}

export function resolveClientOrdersEditorTier(width: number): EditorPaneTier {
  if (width < 900) return 'cards';
  if (width < 1180) return 'compact';
  if (width < 1440) return 'medium';
  return 'wide';
}

export type ClientOrdersDocumentBottomBarLayout = 'regular' | 'compact' | 'stacked';

export function resolveClientOrdersDocumentBottomBarLayout(
  width: number,
  fontScale = 1,
): ClientOrdersDocumentBottomBarLayout {
  const safeWidth = Number.isFinite(width) ? Math.max(0, width) : 0;
  const safeFontScale = Number.isFinite(fontScale) ? Math.max(1, fontScale) : 1;

  if (safeWidth < 340 || safeFontScale >= 1.3) return 'stacked';
  if (safeWidth < 390) return 'compact';
  return 'regular';
}

export function estimateClientOrdersDocumentBottomBarHeight({
  layout,
  safeBottom,
  fontScale = 1,
}: {
  layout: ClientOrdersDocumentBottomBarLayout;
  safeBottom: number;
  fontScale?: number;
}) {
  const normalizedSafeBottom = Number.isFinite(safeBottom) ? Math.max(0, safeBottom) : 0;
  const normalizedFontScale = Number.isFinite(fontScale) ? Math.max(1, fontScale) : 1;
  const bottomPadding = Math.max(normalizedSafeBottom, 8) + 8;

  if (layout !== 'stacked') {
    return 8 + 72 + bottomPadding + 2;
  }

  const metricRowHeight = Math.max(36, Math.ceil(29 * normalizedFontScale));
  const buttonHeight = Math.max(48, Math.ceil(40 * normalizedFontScale));
  const contentHeight = metricRowHeight * 2 + 4 + 8 + buttonHeight;
  return 8 + contentHeight + bottomPadding + 2;
}

export function getClientOrdersResponsiveMetrics(
  layoutTier: LayoutTier,
  editorTier: EditorPaneTier,
): ClientOrdersResponsiveMetrics {
  const listPaneWidth =
    layoutTier === 'wide' ? 330
      : layoutTier === 'desktop' ? 300
        : layoutTier === 'laptop' ? 280
          : layoutTier === 'tablet' ? 320
            : 0;
  const fieldHeight =
    layoutTier === 'phone' ? 38
      : layoutTier === 'tablet' ? 40
        : layoutTier === 'laptop' ? 32
          : 31;
  const fieldFontSize =
    layoutTier === 'phone' ? 14
      : layoutTier === 'tablet' ? 13
        : layoutTier === 'laptop' ? 11.5
          : 11;
  const actionButtonSize =
    layoutTier === 'phone' ? 34
      : layoutTier === 'tablet' ? 36
        : layoutTier === 'laptop' ? 34
          : 33;
  const actionIconSize =
    layoutTier === 'phone' ? 18
      : layoutTier === 'tablet' ? 19
        : layoutTier === 'laptop' ? 18
          : 17;

  return {
    pageX: layoutTier === 'phone' ? 8 : layoutTier === 'tablet' ? 10 : 10,
    pageY: layoutTier === 'phone' ? 8 : 10,
    stackGap: layoutTier === 'phone' ? 10 : layoutTier === 'tablet' ? 10 : 9,
    panelPadding: layoutTier === 'phone' ? 12 : layoutTier === 'tablet' ? 12 : 11,
    panelRadius: layoutTier === 'phone' ? 16 : 18,
    listPaneWidth,
    titleSize: layoutTier === 'phone' ? 17 : layoutTier === 'tablet' ? 18 : layoutTier === 'laptop' ? 17 : 16,
    subtitleSize: layoutTier === 'phone' ? 11 : layoutTier === 'tablet' ? 12 : 11,
    sectionTitleSize: layoutTier === 'phone' ? 14 : layoutTier === 'tablet' ? 15 : 14,
    actionButtonSize,
    actionIconSize,
    actionGap: layoutTier === 'phone' ? 6 : layoutTier === 'tablet' ? 8 : 6,
    fieldHeight,
    fieldFontSize,
    fieldLabelSize: layoutTier === 'phone' ? 9 : 10,
    fieldGap: layoutTier === 'phone' ? 8 : layoutTier === 'tablet' ? 9 : 8,
    chipFontSize: layoutTier === 'phone' ? 10 : layoutTier === 'tablet' ? 11 : 10,
    cardPadding: layoutTier === 'phone' ? 10 : layoutTier === 'tablet' ? 12 : 10,
    cardGap: layoutTier === 'phone' ? 6 : 7,
    cardTitleSize: layoutTier === 'phone' ? 14 : layoutTier === 'tablet' ? 16 : 15,
    cardMetaSize: layoutTier === 'phone' ? 11 : 12,
    toolbarGap: layoutTier === 'phone' ? 8 : layoutTier === 'tablet' ? 10 : 8,
    toolbarSearchMaxWidth:
      editorTier === 'wide' ? 360
        : editorTier === 'medium' ? 320
          : editorTier === 'compact' ? 280
            : 9999,
    tableCellX:
      editorTier === 'wide' ? 0.35
        : editorTier === 'medium' ? 0.28
          : 0.2,
    tableCellY:
      editorTier === 'wide' ? 0.35
        : editorTier === 'medium' ? 0.3
          : 0.28,
    itemTitleSize:
      layoutTier === 'phone' ? 14
        : editorTier === 'compact' ? 12
          : 13,
    itemMetaSize: layoutTier === 'phone' ? 11 : layoutTier === 'tablet' ? 12 : 11,
    itemMaxLines:
      editorTier === 'cards' ? 3
        : editorTier === 'compact' ? 3
          : 2,
    narrowRowGap: layoutTier === 'phone' ? 4 : 7,
    narrowControlHeight: layoutTier === 'phone' ? 28 : 28,
    narrowQtyWidth: layoutTier === 'phone' ? 94 : 116,
    narrowPackageWidth: layoutTier === 'phone' ? 64 : 78,
    narrowPriceWidth: layoutTier === 'phone' ? 66 : 80,
    itemsBottomInset: layoutTier === 'phone' ? 96 : layoutTier === 'tablet' ? 72 : 24,
    compactStaticFieldHorizontalPadding: layoutTier === 'phone' ? 8 : 10,
    dialogRadius: layoutTier === 'phone' ? 18 : 22,
    dialogPadding: layoutTier === 'phone' ? 12 : layoutTier === 'tablet' ? 14 : 12,
    stickyOffset: layoutTier === 'phone' ? 6 : 8,
  };
}

export type DraftValidation = {
  canSave: boolean;
  canAutosave: boolean;
  canSubmit: boolean;
  blockingMessage: string | null;
  itemMessages: Record<string, string[]>;
  itemWarnings: Record<string, string[]>;
  warningMessage: string | null;
};

export const STATUS_LABELS: Record<string, string> = {
  DEBT: 'Долг',
  DRAFT: 'Черновик',
  QUEUED: 'В очереди',
  SENT_TO_1C: 'Создан в 1С',
  AWAITING_APPROVAL: 'Ожидается согласование',
  AWAITING_ADVANCE_BEFORE_SUPPLY: 'Ожидается аванс до обеспечения',
  READY_FOR_SUPPLY: 'Готов к обеспечению',
  AWAITING_PREPAYMENT_BEFORE_SHIPMENT: 'Ожидается предоплата до отгрузки',
  AWAITING_SUPPLY: 'Ожидается обеспечение',
  READY_FOR_SHIPMENT: 'Готов к отгрузке',
  SHIPPING_IN_PROGRESS: 'В процессе отгрузки',
  AWAITING_PAYMENT_AFTER_SHIPMENT: 'Ожидается оплата после отгрузки',
  READY_TO_CLOSE: 'Готов к закрытию',
  NOT_CONFIRMED: 'Не согласован',
  TO_SUPPLY: 'К обеспечению',
  TO_SHIP: 'К отгрузке',
  IN_RESERVE: 'В резерве',
  TO_FULFILLMENT: 'К выполнению',
  CONFIRMED: 'Подтвержден',
  PARTIAL: 'Частично выполнен',
  COMPLETED: 'Выполнен',
  CLOSED: 'Закрыт',
  REJECTED: 'Отклонен',
  CANCELLED: 'Отменен',
};

export function mapOnecOrderStatus(value?: string | null) {
  const normalized = (value || '').trim().toLocaleLowerCase('ru').replace(/\s+/g, '');
  if (!normalized) return null;
  if (normalized.includes('ожидаетсясоглас')) return 'AWAITING_APPROVAL';
  if (normalized.includes('ожидаетсяавансдообеспеч')) return 'AWAITING_ADVANCE_BEFORE_SUPPLY';
  if (normalized.includes('готовкобеспеч')) return 'READY_FOR_SUPPLY';
  if (normalized.includes('ожидаетсяпредоплатадоотгруз')) return 'AWAITING_PREPAYMENT_BEFORE_SHIPMENT';
  if (normalized.includes('ожидаетсяобеспеч')) return 'AWAITING_SUPPLY';
  if (normalized.includes('готовкотгруз')) return 'READY_FOR_SHIPMENT';
  if (normalized.includes('впроцессеотгруз')) return 'SHIPPING_IN_PROGRESS';
  if (normalized.includes('ожидаетсяоплатапослеотгруз')) return 'AWAITING_PAYMENT_AFTER_SHIPMENT';
  if (normalized.includes('готовкзакры')) return 'READY_TO_CLOSE';
  if (normalized.includes('котгруз')) return 'TO_SHIP';
  if (normalized.includes('кобеспеч')) return 'TO_SUPPLY';
  if (normalized.includes('резерв')) return 'IN_RESERVE';
  if (normalized.includes('квыполн')) return 'TO_FULFILLMENT';
  if (normalized.includes('отмен')) return 'CANCELLED';
  if (normalized.includes('отклон')) return 'REJECTED';
  if (normalized.includes('несоглас') || normalized.includes('неподтверж')) return 'NOT_CONFIRMED';
  if (normalized.includes('частич')) return 'PARTIAL';
  if (normalized.includes('выполн')) return 'COMPLETED';
  if (normalized.includes('закры')) return 'CLOSED';
  if (normalized.includes('подтверж')) return 'CONFIRMED';
  return null;
}

export function getOrderDisplayStatus(order?: Pick<ClientOrder, 'status' | 'number1c' | 'origin' | 'status1c' | 'currentState1c' | 'documentStatus1c' | 'shipmentProhibited' | 'isPostedIn1c' | 'readState' | 'submittedVersion'> | null) {
  if (!order) return 'DRAFT';
  if (order.shipmentProhibited && !order.isPostedIn1c && !order.submittedVersion?.isPostedIn1c) return 'DEBT';
  const onecText = order.currentState1c || order.status1c;
  const isOnecBacked = Boolean(order.number1c || order.origin === 'onec' || order.origin === 'merged');
  if (isOnecBacked && onecText) {
    return mapOnecOrderStatus(onecText) || order.status || onecText;
  }
  return order.status || mapOnecOrderStatus(onecText) || 'DRAFT';
}

export function getOrderDisplayStatusLabel(order?: Pick<ClientOrder, 'status' | 'number1c' | 'origin' | 'status1c' | 'currentState1c' | 'documentStatus1c' | 'shipmentProhibited' | 'isPostedIn1c' | 'readState' | 'submittedVersion'> | null) {
  if (!order) return STATUS_LABELS.DRAFT;
  const amendmentLabel = amendmentStatusLabel(order as ClientOrder);
  if (amendmentLabel) return amendmentLabel;
  if (order.origin === 'device') {
    const localStatus = (order as { offlineDraftStatus?: string }).offlineDraftStatus;
    if (localStatus === 'READY_TO_SEND') return 'В очереди на устройстве';
    if (localStatus === 'ON_DEVICE') return STATUS_LABELS.DRAFT;
    if (localStatus === 'SENDING') return (order as any).inboxReceipt?.accepted ? 'Принят сервером · проверяется в 1С' : 'Проверяется приём сервером';
    if (localStatus === 'PRICE_REVIEW') return 'Цены изменились';
    if (localStatus === 'NEEDS_EDIT') return 'Требует исправления';
    if (localStatus === 'SEND_ERROR') return 'Ошибка отправки';
  }
  const displayStatus = getOrderDisplayStatus(order);
  const onecText = order.currentState1c || order.status1c;
  const label = STATUS_LABELS[displayStatus] || onecText || displayStatus || STATUS_LABELS.DRAFT;
  return order.readState?.verificationRequired ? `Последний статус: ${label} · уточняется` : label;
}

export function getOrderDisplayStatusLabelWithQueue(
  order?: Pick<ClientOrder, 'status' | 'syncState' | 'number1c' | 'origin' | 'status1c' | 'currentState1c' | 'documentStatus1c' | 'queuePosition' | 'shipmentProhibited' | 'isPostedIn1c'> | null
) {
  if (!order) return STATUS_LABELS.DRAFT;
  const displayStatus = getOrderDisplayStatus(order);
  if (displayStatus === 'DEBT') return STATUS_LABELS.DEBT;
  if (order.syncState === 'ERROR') return SYNC_LABELS.ERROR;
  if (order.syncState === 'CONFLICT') return SYNC_LABELS.CONFLICT;
  if (order.syncState === 'CANCEL_REQUESTED') return SYNC_LABELS.CANCEL_REQUESTED;
  const position = Number(order.queuePosition || 0);
  if (position > 0 && order.syncState === 'QUEUED') {
    return `В очереди: ${position}`;
  }
  return getOrderDisplayStatusLabel(order);
}

export const SYNC_LABELS: Record<string, string> = {
  DRAFT: 'Черновик',
  QUEUED: 'Ожидает 1С',
  SENT_TO_1C: 'Отправлен в 1С',
  SYNCED: 'Синхронизирован',
  CONFLICT: 'Конфликт',
  ERROR: 'Ошибка',
  CANCEL_REQUESTED: 'Ожидает отмены',
};

export function makeKey() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function makeLineGuid() {
  return makeKey();
}

export function makeClientOrderId() {
  const bytes = Array.from({ length: 16 }, () => Math.floor(Math.random() * 256));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.map((value) => value.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function formatLocalDateOnly(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function normalizeClientOrderDateOnly(value?: string | Date | null) {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : formatLocalDateOnly(value);
  }
  const raw = String(value).trim();
  if (!raw) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : formatLocalDateOnly(parsed);
}

export function getDefaultClientOrderDeliveryDate(now = new Date()) {
  return formatLocalDateOnly(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
}

export function emptyDraft(): DraftOrder {
  return {
    clientOrderId: makeClientOrderId(),
    clientRevision: 0,
    geoEvents: [],
    revision: 0,
    organizationGuid: '',
    counterpartyGuid: '',
    agreementGuid: '',
    contractGuid: '',
    warehouseGuid: '',
    deliveryAddressGuid: '',
    deliveryDate: null,
    paymentForm: null,
    deliveryMethod: null,
    comment: '',
    currency: DEFAULT_ORDER_CURRENCY,
    priceTypeGuid: null,
    priceTypeName: null,
    generalDiscountPercent: '',
    invoiceRequested: false,
    items: [],
  };
}

export function createEmptyRefs(): ClientOrdersReferenceData {
  return {
    counterparties: [],
    agreements: [],
    contracts: [],
    deliveryAddresses: [],
    warehouses: [],
  };
}

export function asString(value?: number | null) {
  return value === null || value === undefined ? '' : String(value);
}

export function asInputString(value: unknown) {
  if (value === null || value === undefined) return '';
  return typeof value === 'string' ? value : String(value);
}

function clientOrderEnumKey(value: unknown) {
  return asInputString(value).trim().toLowerCase().replace(/[\s_-]+/g, '');
}

export function normalizeClientOrderPaymentForm(value: unknown): string | null {
  const normalized = asInputString(value).trim();
  const key = clientOrderEnumKey(normalized);
  if (!key || key === 'любая' || key === 'безналичная') return null;
  if (key === 'наличная') return 'Наличная';
  return normalized;
}

export function normalizeClientOrderDeliveryMethod(value: unknown): string | null {
  const normalized = asInputString(value).trim();
  const key = clientOrderEnumKey(normalized);
  if (!key) return null;
  if (key === 'самовывоз' || key === 'самовывозснашегосклада') return 'Самовывоз';
  if (key === 'силамиперевозчика') return 'СиламиПеревозчика';
  if (key === 'силамиперевозчикапоадресу') return 'СиламиПеревозчикаПоАдресу';
  if (
    key === 'доклиента'
    || key === 'нашадоставка'
  ) {
    return 'ДоКлиента';
  }
  return normalized;
}

export function getClientOrderDeliveryType(value: unknown): ClientOrderDeliveryFilter | null {
  const method = normalizeClientOrderDeliveryMethod(value);
  if (!method) return null;
  return method === 'Самовывоз' ? 'pickup' : 'delivery';
}

export function manualPriceInput(item?: Pick<DraftItem, 'manualPrice'> | null) {
  return asInputString(item?.manualPrice);
}

export function hasManualPrice(item?: Pick<DraftItem, 'manualPrice'> | null) {
  return manualPriceInput(item).trim().length > 0;
}

export function isCancelledDraftItem(item?: Pick<DraftItem, 'isCancelled'> | null) {
  return !!item?.isCancelled;
}

export function getDraftItemCancelReason(item?: Pick<DraftItem, 'cancelReason' | 'cancelReasonName'> | null) {
  return asInputString(item?.cancelReason || item?.cancelReasonName).trim();
}

export function normalizeDraftItem(item: DraftItem): DraftItem {
  const key = asInputString(item.key) || makeKey();
  const lineGuid = asInputString(item.lineGuid) || makeLineGuid();
  const productGuid = asInputString(item.productGuid);
  const productName = asInputString(item.productName);
  const quantity = asInputString(item.quantity).replace(/\./g, ',');
  const manualPrice = asInputString(item.manualPrice);
  const discountPercent = asInputString(item.discountPercent);
  const comment = asInputString(item.comment);
  const isCancelled = !!item.isCancelled;
  const packagesLoaded = !!item.packagesLoaded;
  const packages = Array.isArray(item.packages) ? item.packages : [];

  if (
    item.key === key
    && item.lineGuid === lineGuid
    && item.productGuid === productGuid
    && item.productName === productName
    && item.quantity === quantity
    && item.manualPrice === manualPrice
    && item.discountPercent === discountPercent
    && item.comment === comment
    && item.isCancelled === isCancelled
    && item.packagesLoaded === packagesLoaded
    && item.packages === packages
  ) {
    return item;
  }

  return {
    ...item,
    key,
    lineGuid,
    productGuid,
    productName,
    quantity,
    manualPrice,
    discountPercent,
    comment,
    isCancelled,
    packagesLoaded,
    packages,
  };
}

export function normalizeDraftOrder(draft: DraftOrder, previousDraft?: DraftOrder): DraftOrder {
  let items: DraftItem[];
  if (previousDraft && draft.items === previousDraft.items) {
    items = previousDraft.items;
  } else {
    const sourceItems = Array.isArray(draft.items) ? draft.items : [];
    // The previous draft is already normalized. A single edit usually
    // replaces just one object, leaving the rest of the array intact.
    let changed: DraftItem[] | undefined;
    for (let index = 0; index < sourceItems.length; index++) {
      const line = sourceItems[index];
      if (!line || typeof line !== 'object') {
        changed ??= sourceItems.slice(0, index);
        continue;
      }
      const next = previousDraft?.items[index] === line ? line : normalizeDraftItem(line);
      if (next !== line) changed ??= sourceItems.slice(0, index);
      changed?.push(next);
    }
    items = changed ?? sourceItems;
  }

  const normalized: DraftOrder = {
    ...draft,
    clientOrderId: draft.clientOrderId ? asInputString(draft.clientOrderId) : null,
    clientRevision: Number.isFinite(Number(draft.clientRevision)) ? Math.max(0, Number(draft.clientRevision)) : 0,
    organizationGuid: asInputString(draft.organizationGuid),
    counterpartyGuid: asInputString(draft.counterpartyGuid),
    agreementGuid: asInputString(draft.agreementGuid),
    contractGuid: asInputString(draft.contractGuid),
    warehouseGuid: asInputString(draft.warehouseGuid),
    deliveryAddressGuid: asInputString(draft.deliveryAddressGuid),
    deliveryDate: normalizeClientOrderDateOnly(draft.deliveryDate),
    paymentForm: normalizeClientOrderPaymentForm(draft.paymentForm),
    deliveryMethod: normalizeClientOrderDeliveryMethod(draft.deliveryMethod),
    comment: asInputString(draft.comment),
    currency: asInputString(draft.currency) || DEFAULT_ORDER_CURRENCY,
    generalDiscountPercent: asInputString(draft.generalDiscountPercent),
    invoiceRequested: !!draft.invoiceRequested,
    items,
  };

  if (previousDraft) {
    const normalizedKeys = Object.keys(normalized) as Array<keyof DraftOrder>;
    const previousKeys = Object.keys(previousDraft);
    if (
      normalizedKeys.length === previousKeys.length
      && normalizedKeys.every((key) => normalized[key] === previousDraft[key])
    ) {
      return previousDraft;
    }
  }

  return normalized;
}

export function asNumber(value: string) {
  const parsed = Number(value.replace(',', '.').trim());
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function normalizeDecimalSeparator(value: string) {
  return value.trim().replace(',', '.');
}

function decimalRegex(maxDecimals: number) {
  return new RegExp(`^\\d+(?:[,.]\\d{1,${maxDecimals}})?$`);
}

function decimalInputRegex(maxDecimals: number) {
  return new RegExp(`^\\d*(?:[,.]\\d{0,${maxDecimals}})?$`);
}

export function normalizeQuantityInput(item: DraftItem, value: string) {
  const next = value.replace(/\s/g, '').replace(/\./g, ',');
  const previous = item.quantity.replace(/\./g, ',');
  if (next === '') return '';
  if (isWeightDraftItem(item)) {
    return decimalInputRegex(3).test(next) ? next : previous;
  }
  return /^\d*$/.test(next) ? next : previous;
}

export function normalizePriceInput(value: string, previous = '') {
  const next = value.replace(/\s/g, '');
  if (next === '') return '';
  return decimalInputRegex(2).test(next) ? next : previous;
}

export function normalizeQuantityForPayload(item: DraftItem) {
  return Number(normalizeDecimalSeparator(item.quantity));
}

export function normalizePriceForPayload(value: string) {
  return Number(normalizeDecimalSeparator(value));
}

function roundMoneyValue(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function priceInputString(value: number) {
  return String(roundMoneyValue(value));
}

function normalizeUnitToken(value?: string | null) {
  const token = asInputString(value)
    .trim()
    .toLocaleLowerCase('ru')
    .replace(/[().]/g, '')
    .replace(/\s+/g, '');
  if (!token) return '';
  if (['pce', 'pc', 'pcs', 'piece', 'pieces', 'шт', 'штука', 'штуки', 'штук'].includes(token)) return 'piece';
  if (['kg', 'kgs', 'кг', 'килограмм', 'килограмма', 'килограммы'].includes(token)) return 'kg';
  return token;
}

function unitLabelIdentities(unit?: DraftUnit | null) {
  const labels = [
    normalizeUnitToken(unit?.symbol),
    normalizeUnitToken(unit?.name),
    normalizeUnitToken(`${unit?.symbol ?? ''}${unit?.name ?? ''}`),
  ].filter(Boolean);
  return new Set(labels);
}

function sameUnitIdentity(left?: DraftUnit | null, right?: DraftUnit | null) {
  const leftGuid = asInputString(left?.guid).trim().toLowerCase();
  const rightGuid = asInputString(right?.guid).trim().toLowerCase();
  if (leftGuid && rightGuid && leftGuid === rightGuid) return true;
  const leftLabels = unitLabelIdentities(left);
  const rightLabels = unitLabelIdentities(right);
  for (const label of leftLabels) {
    if (rightLabels.has(label)) return true;
  }
  return false;
}

export function isBaseUnitPackage(pack?: DraftPackage | null, baseUnit?: DraftUnit | null) {
  if (!pack) return false;
  const multiplier = Number(pack.multiplier ?? 1);
  const sameMultiplier = !Number.isFinite(multiplier) || multiplier <= 0 || Math.abs(multiplier - 1) < 0.000001;
  const sameUnit = sameUnitIdentity(pack.unit, baseUnit);
  return sameMultiplier && (!pack.unit || sameUnit);
}

export function getDraftPackagesForProduct(product: { packages?: DraftPackage[] | null; baseUnit?: DraftUnit | null }) {
  const packages = Array.isArray(product.packages) ? product.packages : [];
  return product.baseUnit
    ? packages.filter((pack) => !isBaseUnitPackage(pack, product.baseUnit))
    : packages;
}

export function mergeDraftPackagesForProduct(
  product: { packages?: DraftPackage[] | null; baseUnit?: DraftUnit | null },
  currentPackages: DraftPackage[] = [],
  fallbackBaseUnit?: DraftUnit | null
) {
  const baseUnit = product.baseUnit ?? fallbackBaseUnit ?? null;
  const result = new Map<string, DraftPackage>();
  const pushPackage = (pack?: DraftPackage | null) => {
    if (!pack?.guid || result.has(pack.guid)) return;
    if (isBaseUnitPackage(pack, baseUnit)) return;
    result.set(pack.guid, pack);
  };

  getDraftPackagesForProduct({ packages: product.packages, baseUnit }).forEach(pushPackage);
  currentPackages.forEach(pushPackage);
  return Array.from(result.values());
}

export function normalizePackageGuid(packageGuid: string | null | undefined, packages: DraftPackage[]) {
  if (!packageGuid) return null;
  return packages.some((pack) => pack.guid === packageGuid) ? packageGuid : null;
}

export function getSelectedPackage(item?: DraftItem | null) {
  if (!item) return null;
  return item.packageGuid ? item.packages.find((next) => next.guid === item.packageGuid) ?? null : null;
}

export function getPackageMultiplier(item?: DraftItem | null) {
  const multiplier = Number(getSelectedPackage(item)?.multiplier ?? 1);
  return Number.isFinite(multiplier) && multiplier > 0 ? multiplier : 1;
}

export function getDisplayedUnitPriceValue(item?: DraftItem | null) {
  if (!item) return '';
  const manualPrice = manualPriceInput(item);
  const sourcePrice = manualPrice.trim()
    ? normalizePriceForPayload(manualPrice)
    : item.basePrice ?? null;
  if (sourcePrice === null || sourcePrice === undefined || Number.isNaN(sourcePrice) || sourcePrice <= 0) {
    return '0';
  }
  return priceInputString(sourcePrice * getPackageMultiplier(item));
}

export const MISSING_SELLING_PRICE_MESSAGE = 'Цена не получена. Укажите цену в строке заказа.';

export function getEffectiveBasePrice(item?: DraftItem | null) {
  if (!item) return null;
  const manualPrice = manualPriceInput(item);
  const sourcePrice = manualPrice.trim()
    ? normalizePriceForPayload(manualPrice)
    : item.basePrice ?? null;
  if (sourcePrice === null || sourcePrice === undefined || Number.isNaN(sourcePrice)) return null;
  return sourcePrice;
}

export function getDisplayedReceiptPriceValue(item?: DraftItem | null) {
  if (!item) return '';
  const receiptPrice = item.receiptPrice;
  if (receiptPrice === null || receiptPrice === undefined || Number.isNaN(receiptPrice) || receiptPrice <= 0) return '';
  return priceInputString(receiptPrice * getPackageMultiplier(item));
}

export function getBelowCostWarning(item: DraftItem) {
  const price = getEffectiveBasePrice(item);
  const receiptPrice = item.receiptPrice ?? null;
  if (price === null || price <= 0 || receiptPrice === null || receiptPrice === undefined || receiptPrice <= 0) return null;
  if (price >= receiptPrice) return null;
  const multiplier = getPackageMultiplier(item);
  const priceLabel = formatMoney(price * multiplier, item.currency);
  const costLabel = formatMoney(receiptPrice * multiplier, item.currency);
  return `Цена ниже себестоимости: ${priceLabel} < ${costLabel}.`;
}

function formatQuantityLabel(value: number) {
  return Number.isInteger(value)
    ? String(value)
    : value.toLocaleString('ru-RU', { maximumFractionDigits: 3 });
}

export function getStockShortageMessage(item: DraftItem) {
  const available = item.stock?.available ?? item.stock?.quantity;
  if (available === null || available === undefined || !Number.isFinite(available)) return null;
  if (!isValidQuantityValue(item)) return null;

  const requiredBase = normalizeQuantityForPayload(item) * getPackageMultiplier(item);
  if (!Number.isFinite(requiredBase) || requiredBase <= 0) return null;
  if (available + 0.000001 >= requiredBase) return null;

  return `Недостаточно остатка: требуется ${formatQuantityLabel(requiredBase)}, доступно ${formatQuantityLabel(available)}.`;
}

export function displayedUnitPriceToBasePriceInput(value: string, item: DraftItem) {
  if (!value.trim()) return '';
  const displayedPrice = normalizePriceForPayload(value);
  if (!Number.isFinite(displayedPrice)) return value;
  return priceInputString(displayedPrice / getPackageMultiplier(item));
}

export function getDraftItemUnit(item: DraftItem) {
  const pack = getSelectedPackage(item);
  return pack?.unit ?? item.baseUnit ?? null;
}

function isKgUnit(unit?: { name?: string | null; symbol?: string | null } | null) {
  const text = `${unit?.symbol ?? ''} ${unit?.name ?? ''}`.toLowerCase();
  return text.includes('кг') || text.includes('kg') || text.includes('килограмм');
}

export function isWeightDraftItem(item: DraftItem) {
  return !!item.productIsWeight || isKgUnit(getDraftItemUnit(item));
}

export function isValidQuantityValue(item: DraftItem) {
  const value = item.quantity.trim();
  if (!value) return false;
  const validShape = isWeightDraftItem(item) ? decimalRegex(3).test(value) : /^\d+$/.test(value);
  return validShape && normalizeQuantityForPayload(item) > 0;
}

export function isValidManualPriceValue(value: unknown) {
  const trimmed = asInputString(value).trim();
  if (!trimmed) return true;
  return decimalRegex(2).test(trimmed) && normalizePriceForPayload(trimmed) > 0;
}

const currencyFormatter = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });

export function formatMoney(value?: number | null, currency?: string | null) {
  if (value === null || value === undefined) return '—';
  const formatted = currencyFormatter.format(value);
  const label = (currency || DEFAULT_ORDER_CURRENCY).toUpperCase() === 'RUB' ? '₽' : (currency || DEFAULT_ORDER_CURRENCY);
  return `${formatted} ${label}`;
}

export function formatDateTime(value?: string | Date | null) {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getOrderActivityAt(order: ClientOrder) {
  return order.updatedAt || order.queuedAt || order.sentTo1cAt || order.createdAt || '';
}

export function orderToDraft(order: ClientOrder): DraftOrder {
  const localDraft = (order as ClientOrder & { localDraft?: DraftOrder }).localDraft;
  if (order.origin === 'device' && localDraft && Array.isArray(localDraft.items)) {
    // SQLite is allowed to contain incomplete input. Do not round-trip typed
    // quantities, empty fields or package metadata through the API read model.
    return normalizeDraftOrder({ ...localDraft, guid: order.guid,
      clientOrderId: order.clientOrderId ?? localDraft.clientOrderId,
      clientRevision: order.clientRevision ?? localDraft.clientRevision,
      revision: order.revision, geoEvents: order.geoEvents ?? localDraft.geoEvents });
  }
  const orderItems = getClientOrderItems(order);
  const headerPriceType = order.priceType ?? orderItems.find((item) => item.priceType?.guid)?.priceType ?? order.agreement?.priceType ?? null;
  return {
    contentToken: order.contentToken,
    guid: order.guid,
    clientOrderId: order.clientOrderId ?? null,
    clientRevision: Number(order.clientRevision ?? 0),
    geoEvents: order.geoEvents ?? [],
    revision: order.revision,
    organizationGuid: order.organization?.guid ?? '',
    counterpartyGuid: order.counterparty?.guid ?? '',
    agreementGuid: order.agreement?.guid ?? '',
    contractGuid: order.contract?.guid ?? '',
    warehouseGuid: order.warehouse?.guid ?? '',
    deliveryAddressGuid: order.deliveryAddress?.guid ?? '',
    deliveryDate: order.deliveryDate ?? null,
    paymentForm: order.paymentForm ?? null,
    deliveryMethod: order.deliveryMethod ?? null,
    comment: order.comment ?? '',
    currency: DEFAULT_ORDER_CURRENCY,
    priceTypeGuid: headerPriceType?.guid ?? null,
    priceTypeName: headerPriceType?.name ?? null,
    generalDiscountPercent: asString(order.generalDiscountPercent),
    invoiceRequested: !!order.invoiceRequested,
    items: orderItems.map((item: ClientOrderItem) => {
      const productPackages = Array.isArray((item.product as any)?.packages)
        ? (item.product as any).packages
        : [];
      const hasProductPackages = productPackages.length > 0;
      const productBaseUnit = (item.product as any)?.baseUnit ?? (!item.package?.guid ? item.unit : null);
      const draftPackage = item.package?.guid
        ? {
            guid: item.package.guid,
            name: item.package.name ?? 'Упаковка',
            multiplier: item.package.multiplier ?? null,
            weight: (item.package as any)?.weight ?? null,
            weightUnit: (item.package as any)?.weightUnit ?? null,
            isDefault: true,
            unit: item.unit ?? null,
          }
        : null;
      const packageComparisonBaseUnit = productBaseUnit ?? item.unit ?? null;
      const selectedPackage = draftPackage && !isBaseUnitPackage(draftPackage, packageComparisonBaseUnit)
        ? draftPackage
        : null;
      const packages = mergeDraftPackagesForProduct(
        { packages: productPackages, baseUnit: productBaseUnit },
        selectedPackage ? [selectedPackage] : [],
        productBaseUnit
      );

      return {
        key: makeKey(),
        lineGuid: item.lineGuid || makeLineGuid(),
        productGuid: item.product.guid,
        productName: item.product.name,
        productCode: item.product.code ?? null,
        productArticle: item.product.article ?? null,
        productSku: item.product.sku ?? null,
        productIsWeight: item.product.isWeight ?? null,
        productWeight: (item.product as any)?.weight ?? null,
        weightUnit: (item.product as any)?.weightUnit ?? null,
        imageThumbUrl: item.product.imageThumbUrl ?? null,
        imagePreviewUrl: item.product.imagePreviewUrl ?? null,
        imageHash: item.product.imageHash ?? null,
        images: item.product.images ?? [],
        quantity: asString(item.quantity),
        packageGuid: selectedPackage?.guid ?? null,
        manualPrice: asString(item.manualPrice ?? (item.isManualPrice
          ? (item.basePrice != null && item.basePrice > 0 ? item.basePrice : item.price)
          : null)),
        discountPercent: asString(item.discountPercent),
        comment: item.comment ?? '',
        basePrice: item.basePrice ?? null,
        receiptPrice: item.receiptPrice ?? null,
        currency: DEFAULT_ORDER_CURRENCY,
        priceSource: item.priceSource ?? null,
        priceTypeGuid: item.priceType?.guid ?? headerPriceType?.guid ?? null,
        priceTypeName: item.priceType?.name ?? headerPriceType?.name ?? null,
        isCancelled: item.isCancelled ?? false,
        cancelReasonGuid: item.cancelReasonGuid ?? null,
        cancelReasonName: item.cancelReasonName ?? null,
        cancelReason: item.cancelReason ?? null,
        cancelledAmount: item.cancelledAmount ?? null,
        baseUnit: productBaseUnit,
        stock: item.stock ?? null,
        packagesLoaded: hasProductPackages,
        packages,
      };
    }),
  };
}

export function computeLineTotal(item: DraftItem, generalDiscountPercent?: string) {
  if (isCancelledDraftItem(item)) return 0;
  const quantity = normalizeQuantityForPayload(item);
  const manualPrice = manualPriceInput(item);
  const manual = manualPrice.trim() ? normalizePriceForPayload(manualPrice) : undefined;
  const discount = item.discountPercent.trim()
    ? asNumber(item.discountPercent)
    : generalDiscountPercent?.trim()
      ? asNumber(generalDiscountPercent)
      : 0;
  const price = manual ?? item.basePrice ?? 0;
  if (Number.isNaN(quantity)) return 0;
  return quantity * getPackageMultiplier(item) * price * (1 - (Number.isNaN(discount) ? 0 : discount) / 100);
}

export function computeLineProfit(item: DraftItem, generalDiscountPercent?: string, computedLineTotal?: number) {
  if (isCancelledDraftItem(item) || getEffectiveBasePrice(item) == null) return 0;
  const quantity = normalizeQuantityForPayload(item);
  if (Number.isNaN(quantity)) return 0;

  const receiptPrice = item.receiptPrice ?? 0;
  const cost = receiptPrice > 0 ? quantity * getPackageMultiplier(item) * receiptPrice : 0;
  const lineTotal = computedLineTotal ?? computeLineTotal(item, generalDiscountPercent);
  return lineTotal - cost;
}

export function computeLineProfitabilityPercent(
  item: DraftItem,
  generalDiscountPercent?: string,
  computedLineTotal?: number
) {
  if (!canComputeLineProfit(item)) return null;
  const lineTotal = computedLineTotal ?? computeLineTotal(item, generalDiscountPercent);
  if (!Number.isFinite(lineTotal) || lineTotal === 0) return null;
  const profit = computeLineProfit(item, generalDiscountPercent, lineTotal);
  const profitabilityPercent = profit / lineTotal * 100;
  return Number.isFinite(profitabilityPercent) ? profitabilityPercent : null;
}

/** Markup uses cost, not sales revenue. Unknown or non-positive cost has no percentage. */
export function computeMarkupPercent(profit: number, salesBasisAmount: number): number | null {
  const cost = salesBasisAmount - profit;
  if (!Number.isFinite(profit) || !Number.isFinite(cost) || cost <= 0) return null;
  const markupPercent = profit / cost * 100;
  return Number.isFinite(markupPercent) ? markupPercent : null;
}

export function computeLineMarkupPercent(
  item: DraftItem,
  generalDiscountPercent?: string,
  computedLineTotal?: number
) {
  if (!canComputeLineProfit(item)) return null;
  const lineTotal = computedLineTotal ?? computeLineTotal(item, generalDiscountPercent);
  return computeMarkupPercent(computeLineProfit(item, generalDiscountPercent, lineTotal), lineTotal);
}

export function getOrderMarkupPercent(order?: {
  profitAvailable?: boolean;
  profit?: number | null;
  profitBasisAmount?: number | null;
  profitabilityPercent?: number | null;
} | null): number | null {
  if (!order?.profitAvailable || order.profit == null || !Number.isFinite(order.profit)) return null;
  if (order.profitBasisAmount != null) {
    // Only rows with known cost belong in the basis, not the entire order total.
    return computeMarkupPercent(order.profit, order.profitBasisAmount);
  }
  // Older cached/API summaries expose margin only. Keep its API meaning unchanged.
  const margin = order.profitabilityPercent;
  if (margin == null || !Number.isFinite(margin) || margin >= 100) return null;
  const markupPercent = margin / (100 - margin) * 100;
  return Number.isFinite(markupPercent) ? markupPercent : null;
}

export function canComputeLineProfit(item: DraftItem) {
  if (isCancelledDraftItem(item) || getEffectiveBasePrice(item) == null) return false;
  const receiptPrice = Number(item.receiptPrice);
  return Number.isFinite(receiptPrice) && receiptPrice > 0;
}

export function computeLineWeight(item: DraftItem) {
  if (isCancelledDraftItem(item)) return 0;
  const quantity = normalizeQuantityForPayload(item);
  if (!Number.isFinite(quantity) || quantity <= 0) return 0;

  const selectedPackage = getSelectedPackage(item);
  const packageWeight = Number(selectedPackage?.weight ?? 0);
  if (Number.isFinite(packageWeight) && packageWeight > 0) {
    return quantity * packageWeight;
  }

  const productWeight = Number(item.productWeight ?? 0);
  if (!Number.isFinite(productWeight) || productWeight <= 0) return 0;
  return quantity * getPackageMultiplier(item) * productWeight;
}

export function computeDraftTotal(draft: DraftOrder) {
  return draft.items.reduce((sum, item) => sum + computeLineTotal(item, draft.generalDiscountPercent), 0);
}

export function computeDraftProfit(draft: DraftOrder) {
  return draft.items.reduce((sum, item) => sum + computeLineProfit(item, draft.generalDiscountPercent), 0);
}

export function canComputeDraftProfit(draft: DraftOrder) {
  const activeItems = draft.items.filter((item) => !isCancelledDraftItem(item));
  return activeItems.some(canComputeLineProfit);
}

export function computeDraftWeight(draft: DraftOrder) {
  return draft.items.reduce((sum, item) => sum + computeLineWeight(item), 0);
}

function lineMetrics(item: DraftItem, discount: string) {
  const total = computeLineTotal(item, discount);
  return {
    discount, total, weight: computeLineWeight(item),
    profit: canComputeLineProfit(item) ? computeLineProfit(item, discount, total) : null,
  };
}

// The editor replaces line objects on every edit, including stock and package
// updates. Keep only the most recent discount for each live line. Save and
// submit validation still run independently against the original source data.
export function createDraftCalculationCache() {
  return {
    metrics: new WeakMap<DraftItem, ReturnType<typeof lineMetrics>>(),
    lines: new WeakMap<DraftItem, ReturnType<typeof validateLine>>(),
    validation: new WeakMap<DraftItem[], ReturnType<typeof validateLines>>(),
  };
}
type DraftCalculationCache = ReturnType<typeof createDraftCalculationCache>;

export function computeDraftMetrics(draft: DraftOrder, requireCompleteWeight = false, cache?: DraftCalculationCache) {
  let weightPending = false;
  const result = draft.items.reduce((metrics, item) => {
    if (isCancelledDraftItem(item)) return metrics;
    let values = cache?.metrics.get(item);
    if (!values || values.discount !== draft.generalDiscountPercent) {
      values = lineMetrics(item, draft.generalDiscountPercent);
      cache?.metrics.set(item, values);
    }
    metrics.total += values.total;
    metrics.weight += values.weight;
    if (!values.weight && requireCompleteWeight) weightPending = true;
    metrics.activeItems += 1;
    if (values.profit !== null) {
      metrics.profit += values.profit;
      metrics.profitBasisAmount += values.total;
      metrics.profitItems += 1;
      metrics.profitAvailable = true;
    } else {
      metrics.skippedProfitItems += 1;
    }
    return metrics;
  }, {
    total: 0,
    profit: 0,
    profitBasisAmount: 0,
    weight: 0,
    activeItems: 0,
    profitItems: 0,
    skippedProfitItems: 0,
    profitAvailable: false,
  });
  // While rows are loaded on demand, a subtotal would look like the full shipment weight.
  if (weightPending) result.weight = 0;
  return result;
}

function validateLine(item: DraftItem) {
  const messages: string[] = [];
  const warnings: string[] = [];
  const quantity = isValidQuantityValue(item) ? normalizeQuantityForPayload(item) : Number.NaN;
  const manualPriceInputValue = manualPriceInput(item);
  const manualPrice = manualPriceInputValue.trim() ? normalizePriceForPayload(manualPriceInputValue) : undefined;
  const manualPriceShapeValid = isValidManualPriceValue(manualPriceInputValue);
  const discountPercent = item.discountPercent.trim() ? asNumber(item.discountPercent) : undefined;
  const selectedPackageMissing = !!item.packageGuid && !getSelectedPackage(item);
  const effectivePrice = getEffectiveBasePrice(item);

  if (Number.isNaN(quantity) || quantity <= 0) {
    messages.push('Количество должно быть больше 0.');
  }
  if (selectedPackageMissing) {
    messages.push('Выбранная упаковка недоступна для товара.');
  }
  if (manualPrice === undefined && (effectivePrice === null || effectivePrice <= 0)) {
    messages.push(effectivePrice === null ? MISSING_SELLING_PRICE_MESSAGE : 'Цена должна быть больше 0.');
  }
  if (manualPrice !== undefined && (Number.isNaN(manualPrice) || manualPrice <= 0)) {
    messages.push('Ручная цена должна быть больше 0.');
  }
  if (!manualPriceShapeValid) {
    messages.push('Цена: число больше 0, до 2 знаков после запятой.');
  }
  if (
    discountPercent !== undefined &&
    (Number.isNaN(discountPercent) || discountPercent < 0 || discountPercent > 100)
  ) {
    messages.push('Скидка строки должна быть в диапазоне 0-100.');
  }
  const stockShortageMessage = getStockShortageMessage(item);
  if (stockShortageMessage) {
    messages.push(stockShortageMessage);
  }
  const belowCostWarning = getBelowCostWarning(item);
  if (belowCostWarning) warnings.push(belowCostWarning);
  return { selectedPackageMissing, messages, warnings };
}

function validateLines(items: DraftItem[], cache?: WeakMap<DraftItem, ReturnType<typeof validateLine>>) {
  const itemMessages: Record<string, string[]> = {};
  const itemWarnings: Record<string, string[]> = {};
  let hasSaveBlockingItemErrors = false;
  let hasItemErrors = false;
  let hasWarnings = false;
  for (const item of items) {
    if (isCancelledDraftItem(item)) continue;
    let check = cache?.get(item);
    if (!check) {
      check = validateLine(item);
      cache?.set(item, check);
    }
    hasSaveBlockingItemErrors ||= check.selectedPackageMissing;
    if (check.messages.length) {
      hasItemErrors = true;
      itemMessages[item.key] = check.messages;
    }
    if (check.warnings.length) {
      hasWarnings = true;
      itemWarnings[item.key] = check.warnings;
    }
  }
  return { itemMessages, itemWarnings, hasSaveBlockingItemErrors, hasItemErrors, hasWarnings };
}

export function shouldRecheckAmendmentStock(draft: DraftOrder, order?: ClientOrder | null) {
  if (order?.origin === 'device') {
    const submitted = order.submittedVersion;
    if (!submitted?.orderGuid || !submitted.number1c || submitted.isPostedIn1c !== true
      || order.guid !== draft.guid || order.revision !== draft.revision
      || order.readOnly || order.hasRealization || order.cancelRequestedAt
      || submitted.status === 'CANCELLED') return false;
    const scope = submitted.stockScope;
    // Older device copies retain proof of posting but do not retain the original
    // warehouse or quantities. The API checks both against the submitted order.
    return !scope || (scope.warehouseGuid === draft.warehouseGuid
      && scope.organizationGuid === draft.organizationGuid && scope.counterpartyGuid === draft.counterpartyGuid);
  }
  return !!order && order.guid === draft.guid && order.revision === draft.revision
    && order.source === 'MANAGER_APP' && !!order.number1c && order.isPostedIn1c === true
    && !order.readOnly && !order.hasRealization && order.status !== 'CANCELLED' && !order.cancelRequestedAt
    && !!draft.warehouseGuid && draft.warehouseGuid === order.warehouse?.guid
    && !!draft.organizationGuid && draft.organizationGuid === order.organization?.guid
    && !!draft.counterpartyGuid && draft.counterpartyGuid === order.counterparty?.guid;
}

function validateDraftWithStockReview(draft: DraftOrder, options?: { recheckStock?: boolean; stockCheckedByServer?: boolean }): DraftValidation {
  const itemMessages: Record<string, string[]> = {};
  const itemWarnings: Record<string, string[]> = {};
  let hasSaveBlockingItemErrors = false;

  if (!draft.organizationGuid) {
    return {
      canSave: false,
      canAutosave: false,
      canSubmit: false,
      blockingMessage: 'Выберите организацию.',
      itemMessages,
      itemWarnings,
      warningMessage: null,
    };
  }

  if (!draft.counterpartyGuid) {
    return {
      canSave: false,
      canAutosave: false,
      canSubmit: false,
      blockingMessage: 'Выберите контрагента.',
      itemMessages,
      itemWarnings,
      warningMessage: null,
    };
  }

  const activeItems = draft.items.filter((item) => !isCancelledDraftItem(item));

  if (!activeItems.length) {
    return {
      canSave: false,
      canAutosave: false,
      canSubmit: false,
      blockingMessage: 'Добавьте хотя бы одну строку заказа.',
      itemMessages,
      itemWarnings,
      warningMessage: null,
    };
  }

  const generalDiscountPercent = draft.generalDiscountPercent.trim() ? asNumber(draft.generalDiscountPercent) : undefined;
  if (
    generalDiscountPercent !== undefined &&
    (Number.isNaN(generalDiscountPercent) || generalDiscountPercent < 0 || generalDiscountPercent > 100)
  ) {
    return {
      canSave: false,
      canAutosave: false,
      canSubmit: false,
      blockingMessage: 'Общая скидка должна быть в диапазоне 0-100.',
      itemMessages,
      itemWarnings,
      warningMessage: null,
    };
  }

  for (const item of activeItems) {
    const messages: string[] = [];
    const warnings: string[] = [];
    const quantity = isValidQuantityValue(item) ? normalizeQuantityForPayload(item) : Number.NaN;
    const manualPriceInputValue = manualPriceInput(item);
    const manualPrice = manualPriceInputValue.trim() ? normalizePriceForPayload(manualPriceInputValue) : undefined;
    const manualPriceShapeValid = isValidManualPriceValue(manualPriceInputValue);
    const discountPercent = item.discountPercent.trim() ? asNumber(item.discountPercent) : undefined;
    const selectedPackageMissing = !!item.packageGuid && !getSelectedPackage(item);
    const effectivePrice = getEffectiveBasePrice(item);

    if (Number.isNaN(quantity) || quantity <= 0) {
      messages.push('Количество должно быть больше 0.');
    }
    if (selectedPackageMissing) {
      messages.push('Выбранная упаковка недоступна для товара.');
      hasSaveBlockingItemErrors = true;
    }
    if (manualPrice === undefined && (effectivePrice === null || effectivePrice <= 0)) {
      messages.push(effectivePrice === null ? MISSING_SELLING_PRICE_MESSAGE : 'Цена должна быть больше 0.');
    }
    if (manualPrice !== undefined && (Number.isNaN(manualPrice) || manualPrice <= 0)) {
      messages.push('Ручная цена должна быть больше 0.');
    }
    if (!manualPriceShapeValid) {
      messages.push('Цена: число больше 0, до 2 знаков после запятой.');
    }
    if (
      discountPercent !== undefined &&
      (Number.isNaN(discountPercent) || discountPercent < 0 || discountPercent > 100)
    ) {
      messages.push('Скидка строки должна быть в диапазоне 0-100.');
    }
    // The catalog cache has no verified allocation for this document.
    const stockShortageMessage = options?.stockCheckedByServer ? null : getStockShortageMessage(item);
    if (stockShortageMessage) {
      if (options?.recheckStock) warnings.push(`${stockShortageMessage} API перепроверит остаток при отправке.`);
      else messages.push(stockShortageMessage);
    }
    if (messages.length) {
      itemMessages[item.key] = messages;
    }
    const belowCostWarning = getBelowCostWarning(item);
    if (belowCostWarning) warnings.push(belowCostWarning);
    if (warnings.length) {
      itemWarnings[item.key] = warnings;
    }
  }

  const hasItemErrors = Object.keys(itemMessages).length > 0;
  const hasWarnings = Object.keys(itemWarnings).length > 0;
  const missingSubmitFields: string[] = [];
  if (!draft.agreementGuid) missingSubmitFields.push('соглашение');
  if (!draft.contractGuid) missingSubmitFields.push('договор');
  if (!draft.warehouseGuid) missingSubmitFields.push('склад');
  const deliveryType = getClientOrderDeliveryType(draft.deliveryMethod);
  if (!deliveryType) missingSubmitFields.push('способ доставки');
  if (deliveryType === 'delivery' && !draft.deliveryAddressGuid) missingSubmitFields.push('адрес доставки');
  if (!draft.deliveryDate) missingSubmitFields.push('дату отгрузки');
  const submitHeaderBlockingMessage = missingSubmitFields.length
    ? `Заполните ${missingSubmitFields.join(', ')}.`
    : null;
  const blockingMessage = hasSaveBlockingItemErrors
    ? 'Исправьте строки с недоступной упаковкой.'
    : submitHeaderBlockingMessage
      ? submitHeaderBlockingMessage
      : hasItemErrors
        ? 'Исправьте ошибки в строках заказа.'
        : null;
  return {
    canSave: !hasSaveBlockingItemErrors,
    canAutosave: !hasSaveBlockingItemErrors,
    canSubmit: !hasItemErrors && !submitHeaderBlockingMessage,
    blockingMessage,
    itemMessages,
    itemWarnings,
    warningMessage: hasWarnings ? 'Есть товары с ценой ниже себестоимости.' : null,
  };
}


export function validateDraft(draft: DraftOrder, options?: DraftCalculationCache | { recheckStock?: boolean; stockCheckedByServer?: boolean }): DraftValidation {
  if (options && !('validation' in options)) return validateDraftWithStockReview(draft, options);
  const cache = options;

  if (!draft.organizationGuid) {
    return {
      canSave: false,
      canAutosave: false,
      canSubmit: false,
      blockingMessage: 'Выберите организацию.',
      itemMessages: {},
      itemWarnings: {},
      warningMessage: null,
    };
  }

  if (!draft.counterpartyGuid) {
    return {
      canSave: false,
      canAutosave: false,
      canSubmit: false,
      blockingMessage: 'Выберите контрагента.',
      itemMessages: {},
      itemWarnings: {},
      warningMessage: null,
    };
  }

  if (!draft.items.some(item => !isCancelledDraftItem(item))) {
    return {
      canSave: false,
      canAutosave: false,
      canSubmit: false,
      blockingMessage: 'Добавьте хотя бы одну строку заказа.',
      itemMessages: {},
      itemWarnings: {},
      warningMessage: null,
    };
  }

  const generalDiscountPercent = draft.generalDiscountPercent.trim() ? asNumber(draft.generalDiscountPercent) : undefined;
  if (
    generalDiscountPercent !== undefined &&
    (Number.isNaN(generalDiscountPercent) || generalDiscountPercent < 0 || generalDiscountPercent > 100)
  ) {
    return {
      canSave: false,
      canAutosave: false,
      canSubmit: false,
      blockingMessage: 'Общая скидка должна быть в диапазоне 0-100.',
      itemMessages: {},
      itemWarnings: {},
      warningMessage: null,
    };
  }

  let checks = cache?.validation.get(draft.items);
  if (!checks) {
    checks = validateLines(draft.items, cache?.lines);
    cache?.validation.set(draft.items, checks);
  }
  const { itemMessages, itemWarnings, hasSaveBlockingItemErrors, hasItemErrors, hasWarnings } = checks;
  const missingSubmitFields: string[] = [];
  if (!draft.agreementGuid) missingSubmitFields.push('соглашение');
  if (!draft.contractGuid) missingSubmitFields.push('договор');
  if (!draft.warehouseGuid) missingSubmitFields.push('склад');
  if (getClientOrderDeliveryType(draft.deliveryMethod) !== 'pickup' && !draft.deliveryAddressGuid) {
    missingSubmitFields.push('адрес доставки');
  }
  if (!draft.deliveryDate) missingSubmitFields.push('дату отгрузки');
  if (!draft.deliveryMethod?.trim()) missingSubmitFields.push('способ доставки');
  const submitHeaderBlockingMessage = missingSubmitFields.length
    ? `Заполните ${missingSubmitFields.join(', ')}.`
    : null;
  const blockingMessage = hasSaveBlockingItemErrors
    ? 'Исправьте строки с недоступной упаковкой.'
    : submitHeaderBlockingMessage
      ? submitHeaderBlockingMessage
      : hasItemErrors
        ? 'Исправьте ошибки в строках заказа.'
        : null;
  return {
    canSave: !hasSaveBlockingItemErrors,
    canAutosave: !hasSaveBlockingItemErrors,
    canSubmit: !hasItemErrors && !submitHeaderBlockingMessage,
    blockingMessage,
    itemMessages,
    itemWarnings,
    warningMessage: hasWarnings ? 'Есть товары с ценой ниже себестоимости.' : null,
  };
}

export function applyOrderExportValidation(
  draft: DraftOrder,
  validation: DraftValidation,
  exportValidation: ClientOrder['exportValidation'],
  recheckAmendmentStock: boolean,
): DraftValidation {
  if (!exportValidation?.itemErrors?.length) {
    return exportValidation?.message ? {
      ...validation,
      canSubmit: false,
      blockingMessage: validation.blockingMessage || exportValidation.message,
    } : validation;
  }

  const itemMessages = { ...validation.itemMessages };
  const lineKeyByGuid = new Map(draft.items.map(item => [item.lineGuid, item.key]));
  let hasBlockingErrors = false;
  for (const error of exportValidation.itemErrors) {
    const stockRecheck = recheckAmendmentStock && error.code === 'INSUFFICIENT_STOCK';
    // Before the delta check, a failed export reported the entire old quantity.
    if (stockRecheck && !(Number(error.requiredExtra) > 0)) continue;
    const key = error.lineGuid ? lineKeyByGuid.get(error.lineGuid) : undefined;
    const message = error.message?.trim();
    if (!key || !message) continue;
    const currentMessages = itemMessages[key] ?? [];
    if (!currentMessages.includes(message)) itemMessages[key] = [...currentMessages, message];
    if (!stockRecheck) hasBlockingErrors = true;
  }

  return hasBlockingErrors ? {
    ...validation,
    canSubmit: false,
    itemMessages,
    blockingMessage: validation.blockingMessage || 'Исправьте ошибки по остаткам в строках заказа.',
  } : { ...validation, itemMessages };
}

function mapDraftToPayload(draft: DraftOrder, saveReason: 'manual' | 'autosave') {
  const generalDiscountPercent = draft.generalDiscountPercent.trim() ? asNumber(draft.generalDiscountPercent) : undefined;

  return {
    integrity: draft.contentToken ? { baseContentToken: draft.contentToken, confirmationToken: undefined as string | undefined } : undefined,
    organizationGuid: draft.organizationGuid,
    counterpartyGuid: draft.counterpartyGuid,
    agreementGuid: draft.agreementGuid || null,
    contractGuid: draft.contractGuid || null,
    warehouseGuid: draft.warehouseGuid || null,
    deliveryAddressGuid: getClientOrderDeliveryType(draft.deliveryMethod) === 'pickup'
      ? null
      : draft.deliveryAddressGuid || null,
    priceTypeGuid: draft.priceTypeGuid || null,
    deliveryDate: draft.deliveryDate || undefined,
    paymentForm: draft.paymentForm || null,
    deliveryMethod: draft.deliveryMethod || null,
    comment: draft.comment.trim() || undefined,
    currency: DEFAULT_ORDER_CURRENCY,
    saveReason,
    generalDiscountPercent,
    invoiceRequested: !!draft.invoiceRequested,
    geoEvents: draft.geoEvents,
    items: draft.items.map((item) => ({
      lineGuid: item.lineGuid || item.key,
      productGuid: item.productGuid,
      packageGuid: item.packageGuid || undefined,
      priceTypeGuid: hasManualPrice(item) ? undefined : item.priceTypeGuid || undefined,
      quantity: normalizeQuantityForPayload(item),
      basePrice: hasManualPrice(item) ? undefined : item.basePrice ?? undefined,
      manualPrice: hasManualPrice(item) ? normalizePriceForPayload(manualPriceInput(item)) : undefined,
      discountPercent: item.discountPercent.trim() ? asNumber(item.discountPercent) : undefined,
      comment: item.comment.trim() || undefined,
      isCancelled: item.isCancelled ?? false,
      cancelReasonGuid: item.cancelReasonGuid || undefined,
      cancelReasonName: item.cancelReasonName || undefined,
      cancelReason: item.cancelReason || undefined,
      cancelledAmount: item.cancelledAmount ?? undefined,
    })),
  };
}

export function buildPayload(draft: DraftOrder, saveReason: 'manual' | 'autosave' = 'manual') {
  const validation = validateDraft(draft);
  if (!validation.canSave) {
    throw new Error(validation.blockingMessage || 'Проверьте заполнение заказа.');
  }
  return mapDraftToPayload(draft, saveReason);
}

// Copying is structural: validation belongs to saving/submitting the new draft,
// not to creating it. Invalid values remain visible and editable in the copy.
export function buildCopyPayload(draft: DraftOrder) {
  return mapDraftToPayload(draft, 'manual');
}

/** Local persistence is not submission: even a half-filled form must survive restart. */
export function buildLocalDraftPayload(draft: DraftOrder, reason: 'manual' | 'autosave' = 'autosave') {
  return mapDraftToPayload(draft, reason);
}

export function getClientOrderDisplayNumber(order: Pick<ClientOrder, 'guid' | 'number1c' | 'clientOrderId' | 'origin'>) {
  if (order.number1c) return order.number1c;
  const submittedNumber = submittedVersionOf(order as ClientOrder)?.number1c;
  if (submittedNumber) return submittedNumber;
  if (order.guid.startsWith('device-order-')) {
    const clientId = order.clientOrderId?.replace(/^legacy-server:/, '');
    // Use the same short-id format as server drafts without changing the sync identity.
    return clientId ? clientId.slice(0, 8) : order.guid.slice('device-order-'.length).replace(/-/g, '').slice(-8);
  }
  return order.guid.slice(0, 8);
}

export function pickDefaultWarehouse(refs: ClientOrdersReferenceData) {
  const preferred = refs.warehouses.find((item) => item.isDefault) ?? null;
  if (preferred) return preferred.guid;
  return refs.warehouses.length === 1 ? refs.warehouses[0].guid : '';
}

export function applyReferenceDefaults(draft: DraftOrder, refs: ClientOrdersReferenceData): DraftOrder {
  const next: DraftOrder = { ...draft };
  const agreements = refs.agreements;
  const contracts = refs.contracts;
  const warehouses = refs.warehouses;
  const addresses = refs.deliveryAddresses.filter((item) => item.guid);

  if (next.agreementGuid && !agreements.some((item) => item.guid === next.agreementGuid)) {
    next.agreementGuid = '';
  }
  if (next.contractGuid && !contracts.some((item) => item.guid === next.contractGuid)) {
    next.contractGuid = '';
  }
  if (next.warehouseGuid && !warehouses.some((item) => item.guid === next.warehouseGuid)) {
    next.warehouseGuid = '';
  }
  if (next.deliveryAddressGuid && !addresses.some((item) => item.guid === next.deliveryAddressGuid)) {
    next.deliveryAddressGuid = '';
  }

  const agreement = agreements.find((item) => item.guid === next.agreementGuid);
  if (agreement?.contract?.guid && !next.contractGuid && contracts.some((item) => item.guid === agreement.contract?.guid)) {
    next.contractGuid = agreement.contract.guid;
  }
  if (agreement?.warehouse?.guid && !next.warehouseGuid && warehouses.some((item) => item.guid === agreement.warehouse?.guid)) {
    next.warehouseGuid = agreement.warehouse.guid;
  }
  if (!next.warehouseGuid) {
    const defaultWarehouseGuid = pickDefaultWarehouse(refs);
    if (defaultWarehouseGuid) next.warehouseGuid = defaultWarehouseGuid;
  }

  return next;
}

export function buildNewItem(product: ClientOrderProduct, options?: { quantity?: string | number }): DraftItem {
  const packages = getDraftPackagesForProduct(product);
  const pack = product.baseUnit ? null : packages.find((item) => item.isDefault) ?? packages[0] ?? null;
  const quantity = options?.quantity === undefined ? '1' : String(options.quantity);
  return {
    key: makeKey(),
    lineGuid: makeLineGuid(),
    productGuid: product.guid,
    productName: product.name,
    productCode: product.code ?? null,
    productArticle: product.article ?? null,
    productSku: product.sku ?? null,
    productIsWeight: product.isWeight ?? null,
    productWeight: product.weight ?? null,
    weightUnit: product.weightUnit ?? null,
    imageThumbUrl: product.imageThumbUrl ?? null,
    imagePreviewUrl: product.imagePreviewUrl ?? null,
    imageHash: product.imageHash ?? null,
    images: product.images ?? [],
    quantity,
    packageGuid: pack?.guid ?? null,
    manualPrice: '',
    discountPercent: '',
    comment: '',
    basePrice: product.basePrice ?? null,
    receiptPrice: product.receiptPrice ?? null,
    currency: DEFAULT_ORDER_CURRENCY,
    priceSource: product.priceMatch?.source ? `${product.priceMatch.source}:${product.priceMatch.level ?? ''}` : null,
    priceTypeGuid: product.priceType?.guid ?? null,
    priceTypeName: product.priceType?.name ?? null,
    baseUnit: product.baseUnit ?? null,
    stock: product.stock ?? null,
    packagesLoaded: true,
    packages,
  };
}
