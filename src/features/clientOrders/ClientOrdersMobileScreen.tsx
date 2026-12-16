import { useOrderLoopStage } from './screen/orderLoopStage';
import { withPendingLineInput, type PendingLineInputReader } from './lib/pendingLineInput';
import { Skeleton } from 'moti/skeleton';
import { ReadSnapshotLabel } from './components/ReadSnapshotLabel';
import { orderProfitFreshnessHint, summaryFreshnessHint } from './lib/orderReadFreshness';
import { productPickerReadError, type ProductPickerReadError } from './lib/productPickerReadError';
import { mergeHydratedPickerProducts, mergeRefreshedProductPage, pausePendingPickerProducts } from './lib/productFreshness';
﻿import TabBarSpacer from '@/components/Navigation/TabBarSpacer';
import { useHeaderContentTopInset } from '@/components/Navigation/useHeaderContentTopInset';
import { InvoiceRequestField } from './screen/mobile/InvoiceRequestField';
import { useOptionalTabBarVisibility } from '@/components/Navigation/TabBarVisibilityContext';
import { useNotificationViewport } from '@/context/NotificationViewportContext';
import DateTimeInput from '@/components/ui/DateTimeInput';
import { useOrderShareActions } from './hooks/useOrderShareActions';
import { OrderShareSheet } from './components/OrderShareSheet';
import { hasPriceReview } from './lib/priceReview';
import { recordPickerAction, type PickerAction } from '@/src/shared/monitoring/pickerActions';
import { CoveredOrderEditor } from './screen/mobile/CoveredOrderEditor';
import { useOrderAction } from './hooks/useOrderAction';
import { useDeliveryAddressOperation } from './hooks/useDeliveryAddressOperation';
import { DeliveryAddressEditor } from './screen/mobile/DeliveryAddressEditor';
import { syncOfflineDeliveryAddresses } from './offline/offlineOrdersSync';
import {
  deliveryAddressIdentity, deliveryAddressLabel, deliveryLocationChanged, sameDeliveryAddress,
  type DeliveryAddressCommand, type DeliveryAddressPoint, type DeliveryAddressReceipt,
} from './lib/deliveryAddressEditor';

import { amendmentStatusLabel, persistedOrderSubmissionError, submittedVersionOf } from './lib/orderSubmissionPresentation';
import { isLegacyDraftConflict } from './lib/orderAmendmentReview';
import ContextMenuTrigger from '@/components/ui/ContextMenuTrigger';
import type { ContextMenuItem } from '@/components/ui/ContextMenu';
import { LiquidGlassSurface } from '@/components/ui/LiquidGlassSurface';
import { useThemeColor } from '@/hooks/useThemeColor';
import { MOBILE_ORDER_DOCUMENT_HEADER_HEIGHT, MOBILE_ORDER_DOCUMENT_TABS_HEIGHT, MobileOrderDocumentHeader } from './components/MobileOrderDocumentHeader';
import { ORDER_DOCUMENT_SEGMENT_INSET, OrderDocumentSegmentedTrack } from './components/OrderDocumentSegmentedTrack';
import { OrderProfitBadge } from './components/OrderProfitBadge';
import { formatOrderProfitFigure } from './lib/orderPresentation';
import { CounterpartyPicker } from './screen/mobile/CounterpartyPicker';
import { SearchPickerScreen as OrderDirectoryPickerScreen } from './screen/mobile/OrderDirectoryPickerScreen';
import { guidedOrderLayout, orderReferencePane, useNewOrderPicker } from './screen/mobile/orderReferencePane';
import { AppListPanelActionButton } from '@/components/ui/AppListPanel';
import { AppPickerListRow } from '@/components/ui/AppPickerListRow';
import { APP_TOOLBAR_LAYOUT } from '@/components/ui/appToolbarLayout';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import { BlurTargetView } from 'expo-blur';
import { useHelpReducedMotion } from '@/src/features/help/helpTheme';
import { useOptionalLastServiceRoute } from '@/src/features/navigation/LastServiceRouteContext';
import {
  canComputeLineProfit,
  computeLineProfit,
  computeLineMarkupPercent,
  getOrderMarkupPercent,
  computeLineTotal,
  formatDateTime,
  formatMoney,
  getClientOrderItemsCount,
  getClientOrderDisplayNumber,
  getClientOrderDeliveryType,
  getDisplayedUnitPriceValue,
  getEffectiveBasePrice,
  MISSING_SELLING_PRICE_MESSAGE,
  getClientOrdersResponsiveMetrics,
  getOrderDisplayStatus,
  getOrderDisplayStatusLabelWithQueue,
  getDraftItemCancelReason,
  getPackageMultiplier,
  hasManualPrice,
  buildNewItem,
  isCancelledDraftItem,
  isValidManualPriceValue,
  isValidQuantityValue,
  isWeightDraftItem,
  displayedUnitPriceToBasePriceInput,
  normalizePriceInput,
  normalizeQuantityInput,
  resolveClientOrdersDocumentBottomBarLayout,
  resolveClientOrdersEditorTier,
  resolveClientOrdersLayoutTier,
  type ClientOrdersDocumentBottomBarLayout,
  type DraftItem,
  DEFAULT_ORDER_CURRENCY,
} from './lib/clientOrdersShared';
import {
  formatDateOnly,
  formatProductTransferLabel,
  formatStockQuantity,
  formatStockInlineLabel,
  buildWarehousePickerRows,
  getPackageDisplayText,
  getPickerItemMeta,
  getPickerItemTitle,
  getSelectedPickerGuid,
  isProductAlreadyInOrder,
  packageLabel,
  pickerNeedsOrderContext,
  isWarehousePickerGroupRow,
  resolveProductPickerPressAction,
  sortDeliveryAddressOptions,
  stockAvailableValue,
  type ClientOrdersPickerKind,
  unitLabel,
} from './lib/clientOrdersUi';
import { hasMorePage } from './lib/clientOrdersPaging';
import {clientOrderReadOnlyDraft} from './lib/clientOrderReadOnlyDraft';
import { resolveStoredBooleanDefaultTrue, serializeStoredBoolean } from './lib/clientOrdersPrefs';
import { getClientOrdersSearchTextInputProps } from './lib/clientOrdersSearchInput';
import {
  getClientOrderInvoiceActionLabel,
  getClientOrderInvoiceIdentifier,
  hasClientOrderInvoiceDocument,
  isClientOrderInvoiceRequestForOrder,
  getClientOrderInvoicePresentation,
  getDownloadableClientOrderInvoices,
  saveClientOrderInvoicePdf,
  shareClientOrderInvoicePdf,
} from './lib/clientOrderInvoices';
import { useClientOrdersWorkspace } from './hooks/useClientOrdersWorkspace';
import { useCustomerPurchaseHistory } from './hooks/useCustomerPurchaseHistory';
import { getClientOrderItems } from './lib/orderItems';
import { DraftProductSelection, draftSelectionKey, remainingSelection } from './lib/draftProductSelection';
import { API_BASE_URL } from '@/utils/config';
import { ProductPickerSnapshot } from './lib/productPickerSnapshot';
import { hasProductImage, useProductImageRefreshCandidates } from './lib/useProductImageRefreshCandidates';
import { indexPickerBaseQuantities, type ProductQuantityChange } from './lib/productPickerQuantity';
import { ProductPickerRow, ProductPickerMetrics } from './screen/mobile/ProductPickerRow';
import { getClientOrderInvoices, getClientOrderProductsBatch, getClientOrderReferenceDetails, requestClientOrderInvoice } from '@/utils/clientOrdersService';
import type { ClientOrder, ClientOrderCounterpartyOption, ClientOrderDeliveryAddressOption, ClientOrderInvoice, ClientOrderOrganization, ClientOrderPriceTypeOption, ClientOrderProduct, ClientOrderReferenceDetails, ClientOrderReferenceKind, ClientOrdersTodaySummary, ClientOrderWarehouseOption } from '@/utils/clientOrdersService';
import { useServerStatus } from '@/src/shared/network/useServerStatus';
import { toUserErrorMessage } from '@/src/shared/errors/userErrorMessage';
import { setAutomaticUpdateChecksPaused } from '@/src/shared/appUpdate/automaticUpdateChecks';
import { getCatalogProductsByGuids, scheduleProductCatalogSync } from '@/src/features/productCatalog';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image as ExpoImage } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import PagerView, {
  type ClientOrdersPagerRef,
  type PagerViewOnPageSelectedEvent,
} from './ClientOrdersPager';
import { Alert, Animated, BackHandler, Dimensions, findNodeHandle, FlatList, Keyboard, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, UIManager, useWindowDimensions, View } from 'react-native';
import type { FlatListProps, LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ActivityIndicator,
  Button as PaperButton,
  List,
  Menu,
  Portal,
  Searchbar,
  Surface,
  Text,
  TextInput as PaperTextInput,
} from 'react-native-paper';
import {
  ConfirmDialog,
  InfoText,
  Pill,
  PickerBottomSheet,
  PickerBottomSheetScrollView,
  PickerBottomSheetTextInput,
  SheetModal,
} from './screen/mobile/ClientOrdersMobileUi';
import {
  SearchPickerScreen,
  type SearchPickerFilter,
} from './screen/mobile/SearchPickerScreen';
import { FilterLookupPickerPanel } from './screen/mobile/FilterLookupPickerPanel';
import { ProductImageGalleryModal, getProductGalleryImages, type ProductGalleryImage } from './screen/mobile/ProductImageGalleryModal';
import { loadedProductImageUris, failedProductImageUris } from './lib/productImageCache';
import OneCCompanyLogo from './assets/onec-company-logo.svg';
import { OfflineDataBanner, OfflineProductDataNote } from './screen/mobile/OfflineDataBanner';
import { SendDeviceOrdersButton } from './screen/SendDeviceOrdersButton';

type ScreenMode = 'orders' | 'editor';
type EditorSection = 'header' | 'items';
type DocumentOpeningState = 'new' | 'existing' | null;
type PickerKind = ClientOrdersPickerKind;
type InvoiceFileAction = 'download' | 'share';
type OrderListContextAction = 'submit' | 'unqueue' | 'copy' | 'order-share' | 'invoice-request' | 'invoice-download' | 'invoice-share';
type ClientOrdersMobileScreenProps = {
  registerBackOverlayHandler?: (handler: (() => boolean) | null) => void;
};
type ConfirmDialogState = {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  alternateLabel?: string;
  hideCancel?: boolean;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
  onAlternate?: () => void | Promise<void>;
} | null;
type SegmentedChoice = { value: string | null; label: string };

type IdleCallbackApi = typeof globalThis & {
  requestIdleCallback?: (
    callback: (deadline: { didTimeout: boolean; timeRemaining: () => number }) => void,
    options?: { timeout?: number }
  ) => number;
  cancelIdleCallback?: (handle: number) => void;
};

type ScheduledIdleTask = { cancel: () => void };

function scheduleIdleTask(callback: () => void, timeout = 250): ScheduledIdleTask {
  const idleApi = globalThis as IdleCallbackApi;
  let cancelled = false;

  if (typeof idleApi.requestIdleCallback === 'function') {
    const handle = idleApi.requestIdleCallback(() => {
      if (!cancelled) callback();
    }, { timeout });
    return {
      cancel: () => {
        cancelled = true;
        idleApi.cancelIdleCallback?.(handle);
      },
    };
  }

  const handle = setTimeout(() => {
    if (!cancelled) callback();
  }, 0);
  return {
    cancel: () => {
      cancelled = true;
      clearTimeout(handle);
    },
  };
}

const PAGE_SIZE = 25;
const PRODUCT_PICKER_PAGE_SIZE = 50;
const PRODUCT_PICKER_PREFETCH_DISTANCE = 1100;
const ITEMS_SEARCH_PAGE_SIZE = 10;
const ORDERS_PREFETCH_DISTANCE = 640;
const DOCUMENT_PICKER_HEIGHT = 50;
const IN_STOCK_KEY = 'clientOrders.productPicker.inStockOnly';
const COUNTERPARTY_MANAGER_ONLY_KEY = 'clientOrders.counterpartyPicker.managerOnly';
const SheetScrollView = (PickerBottomSheetScrollView || ScrollView) as any;
const SheetTextInput = (PickerBottomSheetTextInput || TextInput) as any;
const SEARCH_TEXT_INPUT_PROPS = getClientOrdersSearchTextInputProps(Platform.OS);
const NativeAnimatedPagerView = Animated.createAnimatedComponent(PagerView);
const PAYMENT_FORM_CHOICES: SegmentedChoice[] = [
  { value: null, label: 'Любая' },
  { value: 'Наличная', label: 'Наличная' },
];
const DELIVERY_METHOD_CHOICES: SegmentedChoice[] = [
  { value: 'ДоКлиента', label: 'Наша доставка' },
  { value: 'Самовывоз', label: 'Самовывоз' },
];

function choiceKey(value?: string | null) {
  return value ?? '';
}

function unsupportedChoiceValue(choices: SegmentedChoice[], value?: string | null) {
  if (!value) return null;
  return choices.some((choice) => choice.value === value) ? null : value;
}

function assignComposedRef<T>(targetRef: React.Ref<T> | undefined, value: T | null) {
  if (!targetRef) return;
  if (typeof targetRef === 'function') {
    targetRef(value as T);
    return;
  }
  try {
    (targetRef as React.MutableRefObject<T | null>).current = value;
  } catch {
    // Some refs are read-only wrappers; ignoring keeps the input usable.
  }
}
const LINE_ITEM_SCROLL_ESTIMATE = 116;
const CLIENT_ORDER_UPDATE_CHECK_BLOCKER = 'client-order-document';
const EMPTY_LINE_MESSAGES: string[] = [];
let lastClientOrdersListScrollY = 0;
type FilterKeyboardFieldKey = 'deliveryDates' | 'updatedDates' | 'amount' | 'items' | 'organization' | 'counterparty' | 'warehouse' | 'priceType';
type FilterKeyboardInputRef = React.RefObject<any>;
type WindowRect = { x: number; y: number; width: number; height: number };

const withColorOpacity = (color: string, opacity: number) => {
  if (!color.startsWith('#')) return color;
  const hex = color.replace('#', '');
  const normalized =
    hex.length === 3
      ? hex
          .split('')
          .map((part) => part + part)
          .join('')
      : hex;
  const int = Number.parseInt(normalized, 16);
  const r = (int >> 16) & 255;
  const g = (int >> 8) & 255;
  const b = int & 255;
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
};

function formatOrderWeight(value?: number | null) {
  const weight = Number(value ?? 0);
  if (!Number.isFinite(weight) || weight <= 0) return '-';
  const maximumFractionDigits = weight >= 100 ? 0 : weight >= 10 ? 1 : 2;
  return `${weight.toLocaleString('ru-RU', { maximumFractionDigits })} кг`;
}

function normalizeSearchText(value: unknown) {
  return String(value ?? '')
    .toLocaleLowerCase('ru')
    .replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function searchTokens(value: string) {
  return Array.from(new Set(normalizeSearchText(value).split(' ').filter((token) => token.length >= 2)));
}

function flattenSearchText(value: unknown, depth = 0): string {
  if (value === null || value === undefined || depth > 4) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map((item) => flattenSearchText(item, depth + 1)).join(' ');
  if (typeof value === 'object') {
    return Object.values(value as Record<string, unknown>).map((item) => flattenSearchText(item, depth + 1)).join(' ');
  }
  return '';
}

function matchesTokenSearch(item: unknown, search: string) {
  const tokens = searchTokens(search);
  if (!tokens.length) return true;
  const haystack = normalizeSearchText(flattenSearchText(item));
  return tokens.every((token) => haystack.includes(token));
}

function measureTargetInWindow(target: unknown, onMeasured: (rect: WindowRect) => void) {
  if (!target) return;
  const maybeNode = typeof target === 'number' ? target : findNodeHandle(target as any);
  const targetWithMeasure = target as { measureInWindow?: (callback: (x: number, y: number, width: number, height: number) => void) => void };
  if (typeof targetWithMeasure.measureInWindow === 'function') {
    try {
      targetWithMeasure.measureInWindow((x, y, width, height) => onMeasured({ x, y, width, height }));
      return;
    } catch {
      // Fabric requires measureInWindow to keep its native receiver; fall back to UIManager below.
    }
  }
  if (!maybeNode) return;
  try {
    UIManager.measureInWindow(maybeNode, (x, y, width, height) => onMeasured({ x, y, width, height }));
  } catch {
    return;
  }
}

function pickerTitle(kind: PickerKind | null) {
  return ({ filterCounterparty: 'Контрагент для фильтра', organization: 'Организация', counterparty: 'Контрагент', agreement: 'Соглашение', contract: 'Договор', warehouse: 'Склад', deliveryAddress: 'Адрес доставки', priceType: 'Вид цены', product: 'Подбор товаров' } as Record<PickerKind, string>)[kind || 'product'];
}
function pickerIcon(kind: PickerKind | null): React.ComponentProps<typeof MaterialCommunityIcons>['name'] {
  return ({
    filterCounterparty: 'account-outline',
    organization: 'office-building-outline',
    counterparty: 'account-outline',
    agreement: 'file-document-outline',
    contract: 'file-sign',
    warehouse: 'warehouse',
    deliveryAddress: 'map-marker-outline',
    priceType: 'tag-outline',
    product: 'cube-outline',
  } as Record<PickerKind, React.ComponentProps<typeof MaterialCommunityIcons>['name']>)[kind || 'product'];
}
function linePackageShortLabel(item: any) {
  const selectedPack = item?.packageGuid
    ? (item?.packages || []).find((pack: any) => pack.guid === item.packageGuid)
    : null;
  if (selectedPack) {
    return packageLabel(selectedPack, item) || selectedPack.unit?.symbol || selectedPack.unit?.name || unitLabel(item?.baseUnit);
  }
  return unitLabel(item?.baseUnit);
}
function ProductPickerMetadata({
  styles,
  item,
  hasPriceType,
  hasWarehouse,
  compact = false,
}: {
  styles: any;
  item: any;
  hasPriceType: boolean;
  hasWarehouse: boolean;
  compact?: boolean;
}) {
  return <ProductPickerMetrics item={item} hasPriceType={hasPriceType} hasWarehouse={hasWarehouse} compact={compact} />;
}
function getDraftItemImageUri(item: any) {
  return getProductGalleryImages(item)[0]?.thumbUrl || null;
}
function getProductImageCacheKey(item: any, imageUri?: string | null, kind = 'thumb') {
  if (!imageUri) return null;
  const ownerKey = item?.productGuid || item?.guid || item?.lineGuid || imageUri;
  return item?.imageHash ? `${ownerKey}:${kind}:${item.imageHash}` : imageUri;
}
async function hasCachedProductImage(imageCacheKey?: string | null, imageUri?: string | null) {
  const keys = [imageCacheKey, imageUri].filter(Boolean) as string[];
  const uniqueKeys = Array.from(new Set(keys));
  for (const key of uniqueKeys) {
    try {
      const path = await ExpoImage.getCachePathAsync(key);
      if (path) return true;
    } catch {
      continue;
    }
  }
  return false;
}
function productImagePatchFromSource(source?: Partial<ClientOrderProduct> | null) {
  if (!source || !hasProductImage(source)) return null;
  return {
    imageThumbUrl: source.imageThumbUrl ?? null,
    imagePreviewUrl: source.imagePreviewUrl ?? null,
    imageHash: source.imageHash ?? null,
    images: source.images ?? [],
  };
}
function mergeProductImageData<T extends Record<string, any>>(target: T, source?: Partial<ClientOrderProduct> | null): T {
  const patch = productImagePatchFromSource(source);
  if (!patch) return target;
  return {
    ...target,
    ...patch,
  };
}
function quantityStep(item: any, direction: 1 | -1) {
  const weight = isWeightDraftItem(item);
  const current = Number(String(item.quantity || '').replace(',', '.')) || 0;
  const min = weight ? 0.001 : 1;
  return String(Math.max(min, current + direction * 1)).replace(/\.0+$/, '').replace(/\./g, ',');
}
function hasPositiveQuantity(item: any) {
  const quantity = Number(String(item?.quantity || '').replace(',', '.'));
  return Number.isFinite(quantity) && quantity > 0;
}
function orderTitle(order: ClientOrder) {
  const number = order.number1c || submittedVersionOf(order)?.number1c;
  if (number) {
    const date = formatDateOnly(order.date1c);
    return date === '—' ? number : `${number} от ${date}`;
  }
  const date = formatDateOnly(order.updatedAt || order.createdAt || order.deliveryDate);
  const shortGuid = getClientOrderDisplayNumber(order);
  return date === '—' ? shortGuid : `${shortGuid} от ${date}`;
}

function normalizeClientOrderUserErrorMessage(value: unknown, fallback = 'Документ требует проверки') {
  const safeMessage = toUserErrorMessage(value, fallback);
  if (safeMessage !== String(value || '').trim()) return safeMessage;
  const message = String(value || '').trim();
  if (!message) return fallback;
  const lower = message.toLocaleLowerCase('ru');
  if (lower.includes('недостаточно доступного остатка') || lower.includes('не хватает остатка')) {
    return 'Недостаточно остатка по одной или нескольким позициям';
  }
  if (
    lower.includes('errorid=')
    || lower.includes('непредвиденная ошибка')
    || lower.includes('internal_error')
    || lower.includes('http 500')
    || lower.includes('поле объекта не обнаружено')
    || lower.includes('метод объекта не обнаружен')
    || lower.includes('zod')
    || lower.includes('stack')
    || lower.includes('{')
  ) {
    return fallback;
  }
  if (lower.includes('1с') && (lower.includes('недоступ') || lower.includes('timeout') || lower.includes('network'))) {
    return '1С временно недоступна';
  }
  return message;
}

function pickerShouldAutofocusSearch(kind: PickerKind | null) {
  return kind === 'organization' || kind === 'counterparty' || kind === 'priceType' || kind === 'product';
}

function formatMarkupPercent(value: number) {
  if (!Number.isFinite(value)) return '';
  return `${value.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

function waitForUiPaint() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => setTimeout(resolve, 0));
  });
}


export default function ClientOrdersMobileScreen({ registerBackOverlayHandler }: ClientOrdersMobileScreenProps = {}) {
  const { orderGuid: startOrderGuidParam } = useLocalSearchParams<{ orderGuid?: string | string[] }>();
  const startOrderGuid = React.useMemo(() => {
    const value = Array.isArray(startOrderGuidParam) ? startOrderGuidParam[0] : startOrderGuidParam;
    return String(value || '').trim().toLowerCase();
  }, [startOrderGuidParam]);
  const handledStartOrderGuidRef = React.useRef<string | null>(null);
  const [discardConfirm, setDiscardConfirm] = React.useState<{
    open: boolean;
    mode: 'create' | 'edit';
    blockingMessage: string | null;
  }>({ open: false, mode: 'edit', blockingMessage: null });
  const discardConfirmResolveRef = React.useRef<((value: 'save' | 'discard' | 'cancel') => void) | null>(null);
  const requestDiscardConfirm = React.useCallback((context: { draftMode: boolean; hasPersistedDraft: boolean; blockingMessage: string | null }) => (
    new Promise<'save' | 'discard' | 'cancel'>((resolve) => {
      discardConfirmResolveRef.current = resolve;
      setDiscardConfirm({
        open: true,
        mode: context.draftMode && !context.hasPersistedDraft ? 'create' : 'edit',
        blockingMessage: context.blockingMessage,
      });
    })
  ), []);
  const closeDiscardConfirm = React.useCallback((result: 'save' | 'discard' | 'cancel') => {
    const resolve = discardConfirmResolveRef.current;
    discardConfirmResolveRef.current = null;
    setDiscardConfirm((prev) => ({ ...prev, open: false }));
    resolve?.(result);
  }, []);
  const [mode, setMode] = React.useState<ScreenMode>('orders');
  const modeRef = React.useRef<ScreenMode>(mode);
  modeRef.current = mode;
  const [screenFocused, setScreenFocused] = React.useState(true);
  useFocusEffect(React.useCallback(() => {
    setScreenFocused(true);
    return () => setScreenFocused(false);
  }, []));
  const pendingLineInput = React.useRef<PendingLineInputReader | null>(null);
  const activeSelection = React.useRef<DraftProductSelection | null>(null);
  const workspace = useClientOrdersWorkspace({
    pendingLineInput,
    pickerSelection: activeSelection,
    confirmDiscard: requestDiscardConfirm,
    screenMode: mode,
    isScreenActive: screenFocused,
  });
  const router = useRouter();
  const lastService = useOptionalLastServiceRoute();
  const { isReachable } = useServerStatus();
  const topInset = useHeaderContentTopInset({ compact: true, hasSubtitle: false, extraGap: 2 });
  const { headerBottomOffset } = useNotificationViewport();
  const tabBarVisibility = useOptionalTabBarVisibility();
  const setTabBarHidden = tabBarVisibility?.setHidden;
  const background = useThemeColor({}, 'background');
  const card = useThemeColor({}, 'cardBackground');
  const { width, height, fontScale } = useWindowDimensions();
  const screen = Dimensions.get('screen');
  const reducedMotion = useHelpReducedMotion();
  const wideEditor = width >= 800 * Math.max(1, fontScale || 1);
  const guidedOrder = guidedOrderLayout(wideEditor, width, height, Math.min(screen.width, screen.height));
  const editorColors = useAppSurfaceTheme();
  const editorBlurTarget = React.useRef<View>(null);
  const { top: safeTop, bottom: safeBottom } = useSafeAreaInsets();
  const layoutTier = resolveClientOrdersLayoutTier(width);
  const editorTier = resolveClientOrdersEditorTier(width);
  const ui = getClientOrdersResponsiveMetrics(layoutTier, editorTier);
  const documentBottomBarLayout = resolveClientOrdersDocumentBottomBarLayout(width, fontScale);
  const [editorMounted, setEditorMounted] = React.useState(false);
  const [section, setSection] = React.useState<EditorSection>('header');
  React.useEffect(() => {
    setAutomaticUpdateChecksPaused(CLIENT_ORDER_UPDATE_CHECK_BLOCKER, mode === 'editor');
    return () => setAutomaticUpdateChecksPaused(CLIENT_ORDER_UPDATE_CHECK_BLOCKER, false);
  }, [mode]);
  React.useEffect(() => {
    if (mode === 'editor') {
      setEditorMounted(true);
      return undefined;
    }

    let idleTask: ScheduledIdleTask | null = null;
    const frame = requestAnimationFrame(() => {
      idleTask = scheduleIdleTask(() => {
        setEditorMounted(false);
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      idleTask?.cancel();
    };
  }, [mode]);
  const [openingDocument, setOpeningDocument] = React.useState<DocumentOpeningState>(null);
  const [openingOrderGuid, setOpeningOrderGuid] = React.useState<string | null>(null);
  const [ordersRefreshing, setOrdersRefreshing] = React.useState(false);
  const [pickerKind, setPickerKind] = React.useState<PickerKind | null>(null);
  const [pickerSearch, setPickerSearch] = React.useState('');
  const [pickerItems, setPickerItems] = React.useState<any[]>([]);
  const [pickerOffset, setPickerOffset] = React.useState(0);
  const [pickerHasMore, setPickerHasMore] = React.useState(false);
  const [pickerLoading, setPickerLoading] = React.useState(false);
  const [pickerLoadError, setPickerLoadError] = React.useState(false);
  const [productReadError, setProductReadError] = React.useState<ProductPickerReadError | null>(null);
  const [pickerReferencePending, setPickerReferencePending] = React.useState(false);
  const [pickerAppendLoading, setPickerAppendLoading] = React.useState(false);
  const [pickerHasLoadedOnce, setPickerHasLoadedOnce] = React.useState(false);
  const addressScope = JSON.stringify([workspace.offlineUserId, workspace.draft.counterpartyGuid]);
  const activeAddressScope = React.useRef(addressScope);
  const [addressList, setAddressList] = React.useState<{ scope: string; canAdd: boolean } | null>(null);
  const [addressEditor, setAddressEditor] = React.useState<{ scope: string; address: ClientOrderDeliveryAddressOption | null } | null>(null);
  const [addressSelectionNotice, setAddressSelectionNotice] = React.useState<{ scope: string; message: string } | null>(null);
  const currentAddressDraft = React.useRef(workspace);
  React.useLayoutEffect(() => {
    activeAddressScope.current = addressScope;
    currentAddressDraft.current = workspace;
  }, [addressScope, workspace]);
  const selectionKey = draftSelectionKey(API_BASE_URL, workspace.offlineUserId, workspace.draft);
  // The markers belong to the order. In-memory prices also belong to its commercial context.
  const selection = React.useMemo(() => new DraftProductSelection(selectionKey, AsyncStorage, () =>
    Alert.alert('Не удалось сохранить или прочитать подбор', 'Оставьте заказ открытым и повторите сохранение.')), [selectionKey, workspace.draft.agreementGuid, workspace.draft.warehouseGuid, workspace.draft.priceTypeGuid]);
  const storedSelection = React.useSyncExternalStore(selection.subscribe, selection.snapshot, selection.snapshot);
  const selectedProducts = React.useMemo(() => remainingSelection(storedSelection, workspace.draft.items),
    [storedSelection, workspace.draft.items]);
  const pickerVisit = React.useRef(0);
  const transferInFlight = React.useRef<DraftProductSelection | null>(null);
  const [transferringSelection, setTransferringSelection] = React.useState<DraftProductSelection | null>(null);
  React.useLayoutEffect(() => {
    activeSelection.current = selection;
    return () => { activeSelection.current = null; };
  }, [selection]);
  React.useEffect(() => {
    if (mode === 'editor') void selection.restore();
  }, [mode, selection]);
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const [inspectorOpen, setInspectorOpen] = React.useState(false);
  const [draftHistoryOpen, setDraftHistoryOpen] = React.useState(false);
  const [deleteDocumentOverlayVisible, setDeleteDocumentOverlayVisible] = React.useState(false);
  const [filterOrganization, setFilterOrganization] = React.useState<ClientOrderOrganization | null>(null);
  const [filterCounterparty, setFilterCounterparty] = React.useState<ClientOrderCounterpartyOption | null>(null);
  const [filterWarehouse, setFilterWarehouse] = React.useState<ClientOrderWarehouseOption | null>(null);
  const [filterPriceType, setFilterPriceType] = React.useState<ClientOrderPriceTypeOption | null>(null);
  const [itemsSearch, setItemsSearch] = React.useState('');
  const [itemsSearchFocused, setItemsSearchFocused] = React.useState(false);
  const [itemsSearchResults, setItemsSearchResults] = React.useState<ClientOrderProduct[]>([]);
  const [itemsSearchLoading, setItemsSearchLoading] = React.useState(false);
  const [itemsSearchLoadingMore, setItemsSearchLoadingMore] = React.useState(false);
  const [itemsSearchHasMore, setItemsSearchHasMore] = React.useState(false);
  const [itemsSearchOffset, setItemsSearchOffset] = React.useState(0);
  const [itemsSearchError, setItemsSearchError] = React.useState<string | null>(null);
  const [inStockOnly, setInStockOnly] = React.useState(true);
  const [purchasedOnly, setPurchasedOnly] = React.useState(false);
  const purchaseHistory = useCustomerPurchaseHistory({
    userId: workspace.offlineUserId,
    organizationGuid: workspace.draft.organizationGuid,
    counterpartyGuid: workspace.draft.counterpartyGuid,
    enabled: pickerKind === 'product', online: workspace.online,
  });
  const purchaseHistoryRevision = purchasedOnly ? purchaseHistory.snapshot?.fetchedAt || 'missing' : '';
  const purchaseHistoryReadyForFilter = !purchasedOnly || purchaseHistory.ready;
  const [inStockOnlyLoaded, setInStockOnlyLoaded] = React.useState(false);
  const [counterpartyManagerOnly, setCounterpartyManagerOnly] = React.useState(true);
  const [counterpartyManagerOnlyLoaded, setCounterpartyManagerOnlyLoaded] = React.useState(false);
  const [linePriceTarget, setLinePriceTarget] = React.useState<string | null>(null);
  const sidePicker = orderReferencePane(wideEditor, mode === 'editor' && section === 'header', pickerKind, linePriceTarget);
  const isCounterpartyDirectory = pickerKind === 'counterparty' || pickerKind === 'filterCounterparty';
  const paneProgress = React.useRef(new Animated.Value(0)).current;
  React.useLayoutEffect(() => {
    if (!sidePicker || reducedMotion) paneProgress.setValue(sidePicker ? 1 : 0);
    else Animated.timing(paneProgress, { toValue: 1, duration: 240, useNativeDriver: true }).start();
    return () => paneProgress.stopAnimation();
  }, [paneProgress, sidePicker, reducedMotion, pickerKind]);
  const [actionsMenuOpen, setActionsMenuOpen] = React.useState(false);
  const [invoicePickerOpen, setInvoicePickerOpen] = React.useState(false);
  const [invoicePickerContext, setInvoicePickerContext] = React.useState<{ orderGuid: string; invoices: ClientOrderInvoice[] } | null>(null);
  const [invoiceSharingId, setInvoiceSharingId] = React.useState<string | null>(null);
  const [invoiceSharingAction, setInvoiceSharingAction] = React.useState<InvoiceFileAction | null>(null);
  const [invoiceListLoading, setInvoiceListLoading] = React.useState(false);
  const [invoiceListLoadingAction, setInvoiceListLoadingAction] = React.useState<InvoiceFileAction | null>(null);
  const [loadedInvoiceItems, setLoadedInvoiceItems] = React.useState<{ orderGuid: string; items: ClientOrderInvoice[] } | null>(null);
  const [invoiceRequestingGuids, setInvoiceRequestingGuids] = React.useState<Set<string>>(() => new Set());
  const invoiceRequestsInFlightRef = React.useRef(new Set<string>());
  const [invoiceRequestPendingGuid, setInvoiceRequestPendingGuid] = React.useState<string | null>(null);
  const [statusMenuOpen, setStatusMenuOpen] = React.useState(false);
  const [confirmDialog, setConfirmDialog] = React.useState<ConfirmDialogState>(null);
  const [editingItemKey, setEditingItemKey] = React.useState<string | null>(null);
  const [pendingProductItem, setPendingProductItem] = React.useState<DraftItem | null>(null);
  const [metadataLoadingItemKeys, setMetadataLoadingItemKeys] = React.useState<Set<string>>(() => new Set());
  const [productGallery, setProductGallery] = React.useState<{
    title: string;
    subtitle?: string | null;
    images: ProductGalleryImage[];
    index: number;
  } | null>(null);
  const [referenceOpen, setReferenceOpen] = React.useState(false);
  useOrderLoopStage(
    editingItemKey || pendingProductItem ? 'line-editor' :
    referenceOpen ? 'reference-picker' :
    pickerKind === 'product' ? 'product-picker' :
    pickerKind ? 'reference-picker' :
    filtersOpen ? 'filters' :
    mode === 'editor' ? (section === 'items' ? 'editor-items' : 'editor-header') : 'orders',
    screenFocused ? Number(workspace.offlineUserId) : null,
  );
  const [referenceLoading, setReferenceLoading] = React.useState(false);
  const [referenceError, setReferenceError] = React.useState<string | null>(null);
  const [referenceDetails, setReferenceDetails] = React.useState<ClientOrderReferenceDetails | null>(null);
  const [referenceScrollOffset, setReferenceScrollOffset] = React.useState(0);
  const [editorKeyboardVisible, setEditorKeyboardVisible] = React.useState(false);
  const ordersScrollRef = React.useRef<any>(null);
  const editorScrollRef = React.useRef<any>(null);
  const editorItemsScrollRef = React.useRef<any>(null);
  const editorPagerRef = React.useRef<ClientOrdersPagerRef | null>(null);
  const ordersBottomBarEntrance = React.useRef(new Animated.Value(0)).current;
  const editorPagerOffset = React.useRef(new Animated.Value(0)).current;
  const editorPagerPosition = React.useRef(new Animated.Value(0)).current;
  const editorPagerProgress = React.useMemo(
    () => Animated.add<number>(editorPagerPosition, editorPagerOffset),
    [editorPagerOffset, editorPagerPosition]
  );
  const editorPagerTargetRef = React.useRef<0 | 1>(0);
  const editorPagerScrollHandler = React.useMemo(
    () => Animated.event(
      [{ nativeEvent: { position: editorPagerPosition, offset: editorPagerOffset } }],
      { useNativeDriver: true }
    ),
    [editorPagerOffset, editorPagerPosition]
  );
  const editorScrollYRef = React.useRef(0);
  const editorScrollBeforePickerRef = React.useRef(0);
  const editorScrollRestorePendingRef = React.useRef(false);
  const editorScrollRestoreTimersRef = React.useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const ordersScrollRestoreRequestRef = React.useRef(0);
  const ordersScrollRestoredOnceRef = React.useRef(false);
  const editorKeyboardTopRef = React.useRef<number | null>(null);
  const editorFocusedTargetRef = React.useRef<unknown>(null);
  const editorFocusTimersRef = React.useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const pickerRequestIdRef = React.useRef(0);
  const pickerProductRequestRef = React.useRef<AbortController | null>(null);
  const pickerKindRef = React.useRef<PickerKind | null>(null);
  const pickerLoadSignatureRef = React.useRef('');
  const pickerAppendLoadingRef = React.useRef(false);
  const pickerProductHydrationTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const pickerSearchInputRef = React.useRef<any>(null);
  const pickerFocusTimersRef = React.useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const pickerAutoFocusSuppressedRef = React.useRef(false);
  const pickerListRef = React.useRef<any>(null);
  const pickerSkipNextResetLoadRef = React.useRef(false);
  const productPickerSnapshotRef = React.useRef(new ProductPickerSnapshot());
  const pickerScrollYRef = React.useRef(0);
  const pickerScrollMetricsRef = React.useRef({ y: 0, contentHeight: 0, viewportHeight: 0 });
  const itemsSearchRequestIdRef = React.useRef(0);
  const itemsSearchRequestRef = React.useRef<AbortController | null>(null);
  const itemsSearchLoadingMoreRef = React.useRef(false);
  const itemsSearchBlurTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const openingOrderRequestIdRef = React.useRef(0);
  const selectedInvoiceOrder = hasClientOrderInvoiceDocument(workspace.selectedOrder)
    ? workspace.selectedOrder as ClientOrder
    : null;
  const selectedInvoiceOrderGuid = getClientOrderInvoiceIdentifier(selectedInvoiceOrder);
  const invoiceRequesting = !!selectedInvoiceOrderGuid && invoiceRequestingGuids.has(selectedInvoiceOrderGuid);
  const selectedInvoiceRequestPending = isClientOrderInvoiceRequestForOrder(selectedInvoiceOrderGuid, invoiceRequestPendingGuid);
  const invoiceUiContextRef = React.useRef('');
  invoiceUiContextRef.current = `${mode}:${selectedInvoiceOrderGuid || ''}:${workspace.draft.clientOrderId || ''}`;
  const downloadableInvoices = React.useMemo(() => {
    const current = getDownloadableClientOrderInvoices(selectedInvoiceOrder);
    if (current.length || !loadedInvoiceItems || loadedInvoiceItems.orderGuid !== selectedInvoiceOrderGuid) return current;
    return getDownloadableClientOrderInvoices({ invoices: loadedInvoiceItems.items });
  }, [loadedInvoiceItems, selectedInvoiceOrder, selectedInvoiceOrderGuid]);
  const selectedInvoicePresentation = React.useMemo(
    () => getClientOrderInvoicePresentation(selectedInvoiceOrder),
    [selectedInvoiceOrder]
  );
  const invoiceDownloadAvailable = !!selectedInvoiceOrder?.invoiceDownloadAvailable || downloadableInvoices.length > 0;
  const invoiceGenerationPending = selectedInvoicePresentation.pending;
  const invoicePickerInvoices = invoicePickerContext?.invoices ?? downloadableInvoices;
  React.useEffect(() => {
    setLoadedInvoiceItems(null);
    setInvoicePickerOpen(false);
    setInvoicePickerContext(null);
    setInvoiceRequestPendingGuid(null);
    setInvoiceSharingId(null);
    setInvoiceSharingAction(null);
    setInvoiceListLoadingAction(null);
  }, [selectedInvoiceOrderGuid]);
  React.useEffect(() => {
    if (invoiceDownloadAvailable && selectedInvoiceRequestPending) {
      setInvoiceRequestPendingGuid(null);
    }
  }, [invoiceDownloadAvailable, selectedInvoiceRequestPending]);
  const runInvoiceFileAction = React.useCallback(async (invoice: ClientOrderInvoice, action: InvoiceFileAction, targetOrderGuid?: string | null) => {
    const orderGuid = targetOrderGuid || invoicePickerContext?.orderGuid || selectedInvoiceOrderGuid;
    if (!orderGuid || invoiceSharingId) return;
    setInvoiceSharingId(invoice.id);
    setInvoiceSharingAction(action);
    try {
      const result = action === 'share'
        ? await shareClientOrderInvoicePdf(orderGuid, invoice)
        : await saveClientOrderInvoicePdf(orderGuid, invoice);
      if (action === 'download' && result && Platform.OS === 'android') {
        Alert.alert('Скачивание началось', 'PDF будет сохранён в системную папку «Загрузки».');
      }
      setInvoicePickerOpen(false);
      setInvoicePickerContext(null);
    } catch (error: any) {
      Alert.alert(action === 'share' ? 'Не удалось поделиться счётом' : 'Не удалось скачать счёт', error?.message || 'Повторите попытку позже.');
    } finally {
      setInvoiceSharingId(null);
      setInvoiceSharingAction(null);
    }
  }, [invoicePickerContext?.orderGuid, invoiceSharingId, selectedInvoiceOrderGuid]);
  const openInvoiceActions = React.useCallback(async (action: InvoiceFileAction = 'download', targetOrder?: ClientOrder | null) => {
    setActionsMenuOpen(false);
    const targetIsSelectedOrder = !targetOrder;
    let invoices = targetOrder ? getDownloadableClientOrderInvoices(targetOrder) : downloadableInvoices;
    const orderGuid = targetOrder ? getClientOrderInvoiceIdentifier(targetOrder) : selectedInvoiceOrderGuid;
    const downloadAvailable = targetOrder
      ? !!targetOrder.invoiceDownloadAvailable || invoices.length > 0
      : invoiceDownloadAvailable;
    if (!invoices.length && orderGuid && downloadAvailable && !invoiceListLoading) {
      setInvoiceListLoadingAction(action);
      setInvoiceListLoading(true);
      try {
        const loaded = await getClientOrderInvoices(orderGuid);
        if (targetIsSelectedOrder) setLoadedInvoiceItems({ orderGuid, items: loaded });
        invoices = getDownloadableClientOrderInvoices({ invoices: loaded });
      } catch (error: any) {
        Alert.alert('Не удалось загрузить счёт', error?.message || 'Повторите попытку позже.');
        return;
      } finally {
        setInvoiceListLoading(false);
        setInvoiceListLoadingAction(null);
      }
    }
    if (invoices.length === 1) {
      await runInvoiceFileAction(invoices[0], action, orderGuid);
      return;
    }
    if (invoices.length > 1 && orderGuid) {
      setInvoicePickerContext({ orderGuid, invoices });
      setInvoicePickerOpen(true);
    } else if (downloadAvailable) {
      Alert.alert('Счёт ещё не готов', 'Обновите список и повторите попытку.');
    }
  }, [downloadableInvoices, invoiceDownloadAvailable, invoiceListLoading, runInvoiceFileAction, selectedInvoiceOrderGuid]);
  const requestInvoiceNow = React.useCallback(async (targetOrder?: ClientOrder | null) => {
    if (targetOrder && !hasClientOrderInvoiceDocument(targetOrder)) return;
    const orderGuid = targetOrder ? getClientOrderInvoiceIdentifier(targetOrder) : selectedInvoiceOrderGuid;
    if (!orderGuid || invoiceRequestsInFlightRef.current.has(orderGuid)) return;
    const requestContext = invoiceUiContextRef.current;
    invoiceRequestsInFlightRef.current.add(orderGuid);
    setActionsMenuOpen(false);
    setInvoiceRequestingGuids(new Set(invoiceRequestsInFlightRef.current));
    try {
      const result = await requestClientOrderInvoice(orderGuid);
      // Update the original order in the list, but never the next editor's UI.
      workspace.applyInvoiceRequestResult(orderGuid, result.items);
      if (invoiceUiContextRef.current !== requestContext) return;
      setLoadedInvoiceItems({ orderGuid, items: result.items });
      if (!getDownloadableClientOrderInvoices({ invoices: result.items }).length) {
        setInvoiceRequestPendingGuid(orderGuid);
      }
    } catch (error: any) {
      if (invoiceUiContextRef.current !== requestContext) return;
      setInvoiceRequestPendingGuid(null);
      Alert.alert('Не удалось запросить счёт', error?.message || 'Проверьте готовность реализации в 1С.');
    } finally {
      invoiceRequestsInFlightRef.current.delete(orderGuid);
      setInvoiceRequestingGuids(new Set(invoiceRequestsInFlightRef.current));
    }
  }, [selectedInvoiceOrderGuid, workspace.applyInvoiceRequestResult]);
  const downloadInvoiceFromDocument = React.useCallback(() => {
    void openInvoiceActions('download');
  }, [openInvoiceActions]);
  const shareInvoiceFromDocument = React.useCallback(() => {
    void openInvoiceActions('share');
  }, [openInvoiceActions]);
  const requestInvoiceFromDocument = React.useCallback(() => {
    void requestInvoiceNow();
  }, [requestInvoiceNow]);
  const ordersOpenBusyRef = React.useRef(false);
  const ordersViewportHeightRef = React.useRef(0);
  const ordersContentHeightRef = React.useRef(0);
  const ordersLastFocusRefreshRef = React.useRef(0);
  const productPickerContextSignature = React.useMemo(() => ([
    workspace.offlineUserId,
    workspace.draft.organizationGuid || '',
    workspace.draft.counterpartyGuid || '',
    workspace.draft.agreementGuid || '',
    workspace.draft.warehouseGuid || '',
    workspace.draft.priceTypeGuid || '',
    inStockOnly ? 'stock' : 'all',
    purchasedOnly ? `purchased:${purchaseHistoryRevision}` : 'any-purchase',
  ].join(':')), [
    inStockOnly,
    purchasedOnly,
    purchaseHistoryRevision,
    workspace.offlineUserId,
    workspace.draft.agreementGuid,
    workspace.draft.counterpartyGuid,
    workspace.draft.organizationGuid,
    workspace.draft.priceTypeGuid,
    workspace.draft.warehouseGuid,
  ]);
  const selectedPickerGuid = React.useMemo(() => getSelectedPickerGuid({
    pickerKind,
    workspace,
    filterCounterparty,
    linePriceTarget,
  }), [filterCounterparty, linePriceTarget, pickerKind, workspace]);
  const visiblePickerItems = React.useMemo(() => {
    if (pickerKind === 'deliveryAddress' && addressList?.scope !== addressScope) return [];
    if (pickerKind === 'product') {
      if (!productPickerSnapshotRef.current.matches(productPickerContextSignature)) return [];
      return pickerItems;
    }
    if (pickerKind === 'warehouse') {
      return buildWarehousePickerRows(pickerItems as ClientOrderWarehouseOption[]);
    }
    if (!pickerItems.length || !selectedPickerGuid) return pickerItems;
    const selectedItem = pickerItems.find((item) => item?.guid === selectedPickerGuid);
    if (!selectedItem) return pickerItems;
    return [selectedItem, ...pickerItems.filter((item) => item?.guid !== selectedPickerGuid)];
  }, [addressList?.scope, addressScope, pickerItems, pickerKind, selectedPickerGuid, productPickerContextSignature]);
  React.useEffect(() => {
    if (!storedSelection.size) return;
    const draft = workspace.draft;
    const saved = workspace.savedPickerDraft;
    const order = workspace.selectedOrder;
    // Keep the markers recoverable until the corresponding draft rows are durable.
    const confirmed = saved?.organizationGuid === draft.organizationGuid && saved.counterpartyGuid === draft.counterpartyGuid
      ? saved.items.map(item => item.productGuid)
      : order && order.origin !== 'device' && (order.guid === draft.guid || (draft.clientOrderId && order.clientOrderId === draft.clientOrderId))
        && order.organization?.guid === draft.organizationGuid && order.counterparty?.guid === draft.counterpartyGuid
        ? getClientOrderItems(order).map(item => item.product.guid) : [];
    selection.remove(confirmed.filter(guid => storedSelection.has(guid) && !selectedProducts.has(guid)));
  }, [selectedProducts, storedSelection, selection, workspace.draft, workspace.savedPickerDraft, workspace.selectedOrder]);
  const editorKeyboardPadding = Math.min(460, Math.max(320, Math.round(height * 0.42)));
  React.useEffect(() => {
    const nextProgress = section === 'items' ? 1 : 0;
    if (editorPagerTargetRef.current !== nextProgress) {
      editorPagerTargetRef.current = nextProgress;
      editorPagerPosition.setValue(nextProgress);
      editorPagerOffset.setValue(0);
      editorPagerRef.current?.setPageWithoutAnimation(nextProgress);
    }
  }, [editorPagerOffset, editorPagerPosition, section]);
  const showOrdersInitialLoading = !workspace.ordersInitialLoadDone && !workspace.orders.length;
  const showOrdersEmptyState = workspace.ordersInitialLoadDone && !workspace.loadingOrders && !workspace.orders.length;
  const showOrdersFooter = !showOrdersInitialLoading && !!workspace.orders.length && (workspace.loadingMoreOrders || !!workspace.ordersAppendError);
  const showOrdersBottomBar = mode === 'orders';
  const ordersBottomMetricsLoading = workspace.loadingTodaySummary && !workspace.todaySummary;
  const hasActiveOrderFilters = countActiveOrderFilters(workspace.filters) > 0;
  React.useEffect(() => {
    ordersBottomBarEntrance.stopAnimation();
    if (!showOrdersBottomBar) {
      ordersBottomBarEntrance.setValue(0);
      return;
    }
    ordersBottomBarEntrance.setValue(0);
    Animated.spring(ordersBottomBarEntrance, {
      toValue: 1,
      damping: 18,
      stiffness: 190,
      mass: 0.82,
      useNativeDriver: true,
    }).start();
  }, [ordersBottomBarEntrance, showOrdersBottomBar]);
  const prefetchMoreOrders = React.useCallback(() => {
    if (
      mode !== 'orders' ||
      showOrdersInitialLoading ||
      workspace.loadingOrders ||
      workspace.loadingMoreOrders ||
      workspace.ordersAppendError ||
      !workspace.hasMoreOrders
    ) {
      return;
    }
    void workspace.loadMoreOrders();
  }, [
    mode,
    showOrdersInitialLoading,
    workspace.hasMoreOrders,
    workspace.loadMoreOrders,
    workspace.loadingMoreOrders,
    workspace.loadingOrders,
    workspace.ordersAppendError,
  ]);

  const handleOrdersScroll = React.useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    lastClientOrdersListScrollY = Math.max(0, contentOffset.y);
    ordersViewportHeightRef.current = layoutMeasurement.height;
    ordersContentHeightRef.current = contentSize.height;
    const distanceToEnd = contentSize.height - (contentOffset.y + layoutMeasurement.height);
    if (distanceToEnd <= ORDERS_PREFETCH_DISTANCE) prefetchMoreOrders();
  }, [prefetchMoreOrders]);

  const restoreOrdersScrollPosition = React.useCallback(() => {
    const targetY = Math.max(0, lastClientOrdersListScrollY);
    if (targetY <= 1) return;
    const requestId = ++ordersScrollRestoreRequestRef.current;
    const restore = () => {
      if (ordersScrollRestoreRequestRef.current !== requestId || mode !== 'orders') return;
      ordersScrollRef.current?.scrollToOffset?.({ offset: targetY, animated: false });
    };
    requestAnimationFrame(restore);
    setTimeout(restore, 80);
    setTimeout(restore, 220);
  }, [mode]);

  const handleOrdersListLayout = React.useCallback((event: LayoutChangeEvent) => {
    ordersViewportHeightRef.current = event.nativeEvent.layout.height;
    if (ordersContentHeightRef.current && ordersContentHeightRef.current <= ordersViewportHeightRef.current + ORDERS_PREFETCH_DISTANCE) {
      prefetchMoreOrders();
    }
  }, [prefetchMoreOrders]);

  const handleOrdersContentSizeChange = React.useCallback((_width: number, contentHeight: number) => {
    ordersContentHeightRef.current = contentHeight;
    if (ordersViewportHeightRef.current && contentHeight <= ordersViewportHeightRef.current + ORDERS_PREFETCH_DISTANCE) {
      prefetchMoreOrders();
    }
  }, [prefetchMoreOrders]);

  const refreshOrdersList = React.useCallback(async () => {
    if (ordersRefreshing) return;
    setOrdersRefreshing(true);
    try {
      await workspace.refreshOrders();
    } finally {
      setOrdersRefreshing(false);
    }
  }, [ordersRefreshing, workspace.refreshOrders]);

  useFocusEffect(
    React.useCallback(() => {
      if (modeRef.current !== 'orders' || !workspace.ordersInitialLoadDone) return undefined;
      const now = Date.now();
      // The workspace already performs its initial cache hydration and API
      // request. Starting another request before hydration can briefly render
      // an unrelated result set and then replace it again.
      if (!ordersLastFocusRefreshRef.current) {
        ordersLastFocusRefreshRef.current = now;
        return undefined;
      }
      if (now - ordersLastFocusRefreshRef.current < 2500) return undefined;
      ordersLastFocusRefreshRef.current = now;
      void workspace.refreshOrders();
      return undefined;
    }, [workspace.ordersInitialLoadDone, workspace.refreshOrders])
  );

  React.useEffect(() => {
    setTabBarHidden?.(true);
    return () => setTabBarHidden?.(false);
  }, [setTabBarHidden]);
  React.useEffect(() => {
    const task = scheduleIdleTask(() => scheduleProductCatalogSync());
    return () => task.cancel();
  }, []);
  React.useEffect(() => {
    if (mode !== 'orders' || showOrdersInitialLoading || !workspace.ordersInitialLoadDone) return;
    if (ordersScrollRestoredOnceRef.current) return;
    ordersScrollRestoredOnceRef.current = true;
    restoreOrdersScrollPosition();
  }, [mode, restoreOrdersScrollPosition, showOrdersInitialLoading, workspace.ordersInitialLoadDone]);
  React.useEffect(() => {
    if (mode !== 'orders') return;
    const task = scheduleIdleTask(() => {
      const now = Date.now();
      if (workspace.ordersInitialLoadDone && !ordersLastFocusRefreshRef.current) {
        ordersLastFocusRefreshRef.current = now;
      } else if (workspace.ordersInitialLoadDone && now - ordersLastFocusRefreshRef.current >= 2500) {
        ordersLastFocusRefreshRef.current = now;
        void workspace.refreshOrders();
      }
    });
    return () => task.cancel();
  }, [mode, workspace.ordersInitialLoadDone, workspace.refreshOrders]);

  const clearEditorFocusTimers = React.useCallback(() => {
    editorFocusTimersRef.current.forEach((timer) => clearTimeout(timer));
    editorFocusTimersRef.current = [];
  }, []);

  const clearEditorScrollRestoreTimers = React.useCallback(() => {
    editorScrollRestoreTimersRef.current.forEach((timer) => clearTimeout(timer));
    editorScrollRestoreTimersRef.current = [];
  }, []);

  const restoreEditorAfterPickerClose = React.useCallback(() => {
    if (!editorScrollRestorePendingRef.current) return;
    editorScrollRestorePendingRef.current = false;
    const targetY = Math.max(0, editorScrollBeforePickerRef.current);
    editorFocusedTargetRef.current = null;
    clearEditorFocusTimers();
    clearEditorScrollRestoreTimers();
    setEditorKeyboardVisible(false);

    const restore = () => {
      Keyboard.dismiss();
      editorScrollRef.current?.scrollTo?.({ y: targetY, animated: false });
    };
    requestAnimationFrame(restore);
    editorScrollRestoreTimersRef.current = [80, 220, 420].map((delay) => setTimeout(restore, delay));
  }, [clearEditorFocusTimers, clearEditorScrollRestoreTimers]);

  const scrollEditorInputIntoView = React.useCallback((target: unknown) => {
    const keyboardTop = editorKeyboardTopRef.current;
    if (keyboardTop === null) return;
    const scrollView = editorScrollRef.current;
    const scrollResponder = scrollView?.getScrollResponder?.() || scrollView;
    measureTargetInWindow(target, (rect) => {
      const fieldBottom = rect.y + rect.height;
      const visibleBottom = keyboardTop - 24;
      if (fieldBottom <= visibleBottom) return;
      setEditorKeyboardVisible(true);
      if (scrollResponder?.scrollResponderScrollNativeHandleToKeyboard && target) {
        try {
          scrollResponder.scrollResponderScrollNativeHandleToKeyboard(target, 180, true);
        } catch {
          scrollView?.scrollToEnd?.({ animated: true });
        }
        return;
      }
      scrollView?.scrollToEnd?.({ animated: true });
    });
  }, []);

  const scheduleEditorInputScroll = React.useCallback((target: unknown) => {
    editorFocusedTargetRef.current = target;
    clearEditorFocusTimers();
    [0, 80, 180, 320, 520, 760].forEach((delay) => {
      const timer = setTimeout(() => scrollEditorInputIntoView(target), delay);
      editorFocusTimersRef.current.push(timer);
    });
  }, [clearEditorFocusTimers, scrollEditorInputIntoView]);

  const handleHeaderCommentFocus = React.useCallback((targetOrEvent: any) => {
    const target = targetOrEvent?.nativeEvent?.target ?? targetOrEvent;
    scheduleEditorInputScroll(target);
  }, [scheduleEditorInputScroll]);

  React.useEffect(() => {
    const showSubscription = Keyboard.addListener('keyboardDidShow', (event) => {
      editorKeyboardTopRef.current = event.endCoordinates?.screenY ?? null;
      const target = editorFocusedTargetRef.current;
      if (target) {
        scheduleEditorInputScroll(target);
      }
    });
    const hideSubscription = Keyboard.addListener('keyboardDidHide', () => {
      editorKeyboardTopRef.current = null;
      editorFocusedTargetRef.current = null;
      setEditorKeyboardVisible(false);
      clearEditorFocusTimers();
    });
    return () => {
      showSubscription.remove();
      hideSubscription.remove();
      clearEditorFocusTimers();
      clearEditorScrollRestoreTimers();
    };
  }, [clearEditorFocusTimers, clearEditorScrollRestoreTimers, scheduleEditorInputScroll]);

  React.useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(IN_STOCK_KEY)
      .then((value) => {
        if (!cancelled) setInStockOnly(resolveStoredBooleanDefaultTrue(value));
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setInStockOnlyLoaded(true);
      });
    return () => { cancelled = true; };
  }, []);
  React.useEffect(() => {
    if (!inStockOnlyLoaded) return;
    void AsyncStorage.setItem(IN_STOCK_KEY, serializeStoredBoolean(inStockOnly));
  }, [inStockOnly, inStockOnlyLoaded]);
  React.useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(COUNTERPARTY_MANAGER_ONLY_KEY)
      .then((value) => {
        if (!cancelled) setCounterpartyManagerOnly(resolveStoredBooleanDefaultTrue(value));
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setCounterpartyManagerOnlyLoaded(true);
      });
    return () => { cancelled = true; };
  }, []);
  React.useEffect(() => {
    if (!counterpartyManagerOnlyLoaded) return;
    void AsyncStorage.setItem(COUNTERPARTY_MANAGER_ONLY_KEY, serializeStoredBoolean(counterpartyManagerOnly));
  }, [counterpartyManagerOnly, counterpartyManagerOnlyLoaded]);
  React.useEffect(() => () => {
    if (itemsSearchBlurTimerRef.current) clearTimeout(itemsSearchBlurTimerRef.current);
  }, []);

  const scrollPickerListToTop = React.useCallback((animated = false) => {
    const list = pickerListRef.current;
    try {
      if (typeof list?.scrollTo === 'function') {
        list.scrollTo({ y: 0, animated });
      } else if (typeof list?.scrollToOffset === 'function') {
        list.scrollToOffset({ offset: 0, animated });
      }
    } catch {
      return;
    }
  }, []);

  const restorePickerListScroll = React.useCallback((y: number) => {
    const targetY = Math.max(0, y);
    if (targetY <= 1) return;
    const restore = () => {
      const list = pickerListRef.current;
      try {
        if (typeof list?.scrollTo === 'function') {
          list.scrollTo({ y: targetY, animated: false });
        } else if (typeof list?.scrollToOffset === 'function') {
          list.scrollToOffset({ offset: targetY, animated: false });
        }
      } catch {
        return;
      }
    };
    requestAnimationFrame(restore);
    setTimeout(restore, 80);
    setTimeout(restore, 220);
  }, []);

  const clearPickerFocusTimers = React.useCallback(() => {
    pickerFocusTimersRef.current.forEach((timer) => clearTimeout(timer));
    pickerFocusTimersRef.current = [];
  }, []);

  const suppressPickerAutoFocus = React.useCallback(() => {
    pickerAutoFocusSuppressedRef.current = true;
    clearPickerFocusTimers();
    pickerSearchInputRef.current?.blur?.();
    Keyboard.dismiss();
  }, [clearPickerFocusTimers]);

  const tracePickerAction = React.useCallback((action: PickerAction) => {
    if (Platform.OS === 'android') recordPickerAction(Number(workspace.offlineUserId), action);
  }, [workspace.offlineUserId]);
  const changePickerQuantity = useOrderAction((product: ClientOrderProduct, change: ProductQuantityChange) => {
    tracePickerAction('delta' in change ? (change.delta > 0 ? 'quantity_plus' : 'quantity_minus') : 'quantity_input');
    workspace.changePickerQuantity(product, change);
  });

  const openPicker = React.useCallback((kind: PickerKind, lineKey?: string) => {
    pickerVisit.current++;
    if (kind === 'product') tracePickerAction('picker_open');
    // Invalidate the previous picker request synchronously. Without this an
    // organization response can arrive between the tap on "Подбор товаров"
    // and the next effect, replacing the product rows with stale data.
    pickerRequestIdRef.current += 1;
    pickerProductRequestRef.current?.abort();
    pickerKindRef.current = kind;
    clearEditorScrollRestoreTimers();
    editorScrollRestorePendingRef.current = mode === 'editor' && kind !== 'product';
    if (editorScrollRestorePendingRef.current) {
      editorScrollBeforePickerRef.current = editorScrollYRef.current;
      editorFocusedTargetRef.current = null;
      clearEditorFocusTimers();
    }
    pickerAutoFocusSuppressedRef.current = false;
    clearPickerFocusTimers();
    const shouldRestoreProductPicker = productPickerSnapshotRef.current.open(kind, productPickerContextSignature);
    setPickerKind(kind);
    setLinePriceTarget(kind === 'priceType' && lineKey ? lineKey : null);
    if (shouldRestoreProductPicker) {
      pickerAppendLoadingRef.current = false;
      setPickerAppendLoading(false);
      pickerLoadSignatureRef.current = '';
      pickerSkipNextResetLoadRef.current = true;
      restorePickerListScroll(pickerScrollYRef.current);
      return;
    }
    // Reference pickers reuse these rows. Only a completed product request may
    // mark them restorable; opening another picker invalidates that ownership.
    productPickerSnapshotRef.current.invalidate();
    setPickerSearch('');
    setPickerItems([]);
    setPickerOffset(0);
    setPickerHasMore(false);
    pickerScrollYRef.current = 0;
    pickerScrollMetricsRef.current = { y: 0, contentHeight: 0, viewportHeight: 0 };
    pickerAppendLoadingRef.current = false;
    setPickerAppendLoading(false);
    setPickerHasLoadedOnce(false);
    pickerLoadSignatureRef.current = '';
    pickerSkipNextResetLoadRef.current = false;
    requestAnimationFrame(() => scrollPickerListToTop(false));
  }, [
    tracePickerAction,
    clearEditorFocusTimers,
    clearPickerFocusTimers,
    clearEditorScrollRestoreTimers,
    mode,
    productPickerContextSignature,
    restorePickerListScroll,
    scrollPickerListToTop,
  ]);

  const handlePickerSearchChange = React.useCallback((value: string) => {
    if (value === pickerSearch) return;
    if (pickerKindRef.current === 'product') tracePickerAction(value ? 'search_changed' : 'search_cleared');
    pickerRequestIdRef.current += 1;
    pickerProductRequestRef.current?.abort();
    productPickerSnapshotRef.current.invalidate();
    if (pickerProductHydrationTimerRef.current) {
      clearTimeout(pickerProductHydrationTimerRef.current);
      pickerProductHydrationTimerRef.current = null;
    }
    setPickerSearch(value);
    setPickerOffset(0);
    setPickerHasMore(false);
    pickerScrollYRef.current = 0;
    pickerScrollMetricsRef.current = { y: 0, contentHeight: 0, viewportHeight: pickerScrollMetricsRef.current.viewportHeight };
    pickerAppendLoadingRef.current = false;
    pickerLoadSignatureRef.current = '';
    requestAnimationFrame(() => scrollPickerListToTop(false));
  }, [scrollPickerListToTop, pickerSearch, tracePickerAction]);

  const denyProductAccess = React.useCallback((failure: ProductPickerReadError) => {
    if (activeSelection.current !== selection) return;
    pickerRequestIdRef.current++;
    pickerProductRequestRef.current?.abort();
    productPickerSnapshotRef.current.invalidate();
    pickerLoadSignatureRef.current = '';
    pickerAppendLoadingRef.current = false;
    setPickerAppendLoading(false);
    setPickerLoading(false);
    setProductReadError(failure);
    setPickerHasMore(false);
    setPickerItems([]);
    setPickerOffset(0);
    selection.clear();
  }, [selection]);

  const loadPickerPage = React.useCallback(async (kind: PickerKind, search: string, offset = 0, append = false, preserveAddresses = false) => {
    const pageSize = kind === 'product' ? PRODUCT_PICKER_PAGE_SIZE : kind === 'warehouse' ? 100 : PAGE_SIZE;
    const contextSignature = [
      workspace.draft.organizationGuid || '',
      workspace.draft.counterpartyGuid || '',
      workspace.draft.agreementGuid || '',
      workspace.draft.warehouseGuid || '',
      workspace.draft.priceTypeGuid || '',
    ].join(':');
    const productFilter = kind === 'product' ? productPickerContextSignature : 'all';
    const counterpartyFilter = (kind === 'counterparty' || kind === 'filterCounterparty') && counterpartyManagerOnly ? 'manager' : 'all';
    const networkState = kind === 'deliveryAddress' ? workspace.online : '';
    const signature = `${kind}|${workspace.offlineUserId}|${contextSignature}|${search}|${offset}|${append ? 'append' : 'reset'}|${productFilter}|${counterpartyFilter}|${networkState}`;
    if ((append && pickerAppendLoadingRef.current) || pickerLoadSignatureRef.current === signature) return;
    if (kind === 'product') tracePickerAction(append ? 'page_append' : 'page_load');
    pickerAppendLoadingRef.current = append;
    setPickerAppendLoading(append);
    pickerLoadSignatureRef.current = signature;
    const requestId = ++pickerRequestIdRef.current;
    pickerProductRequestRef.current?.abort();
    const controller = new AbortController();
    pickerProductRequestRef.current = controller;
    let referencePageGuids = new Set<string>();
    setPickerReferencePending(false);
    const referenceReadOptions = {signal: controller.signal, expectedUserId: Number(workspace.offlineUserId) > 0 ? Number(workspace.offlineUserId) : undefined,
      onRefresh: (fresh: {items: any[]; meta: any}) => {
        if (controller.signal.aborted || pickerRequestIdRef.current !== requestId) return;
        setPickerReferencePending(!!fresh.meta.pending);
        if (kind === 'priceType') setPickerLoadError(!!fresh.meta.refreshPaused);
        if (fresh.meta.accessDenied) {setPickerItems([]); setPickerHasMore(false); return;}
        const previous = referencePageGuids;
        referencePageGuids = new Set(fresh.items.map(item => item.guid));
        setPickerItems(current => [...current.filter(item => !previous.has(item.guid)), ...fresh.items]);
        setPickerOffset(offset + fresh.items.length);
        setPickerHasMore(!fresh.meta.pending && (typeof fresh.meta.hasMore === 'boolean' ? fresh.meta.hasMore : hasMorePage(fresh.items.length, pageSize, offset, fresh.meta.total)));
      }};

    let refreshedPageGuids = new Set<string>();
    if (!append) productPickerSnapshotRef.current.invalidate();
    if (!append && !preserveAddresses) setPickerItems([]);
    else if (kind === 'product') setPickerItems(pausePendingPickerProducts);
    setProductReadError(null);
    const recordProductFailure = (status: unknown) => {
      if (controller.signal.aborted || pickerRequestIdRef.current !== requestId || pickerKindRef.current !== 'product') return;
      const failure = productPickerReadError(status, offset);
      if (failure.kind !== 'retry') { denyProductAccess(failure); return; }
      setProductReadError(failure);
      setPickerHasMore(false);
      pickerLoadSignatureRef.current = '';
    };
    setPickerLoadError(false);
    setPickerLoading(true);
    try {
      const hasOrderContext = !!workspace.draft.organizationGuid && !!workspace.draft.counterpartyGuid;
      if (kind === 'product' && !purchaseHistoryReadyForFilter) {
        setPickerItems([]);
        setPickerHasMore(false);
        return;
      }
      if (pickerNeedsOrderContext(kind) && !hasOrderContext) {
        if (pickerRequestIdRef.current !== requestId || pickerKindRef.current !== kind) return;
        setPickerItems([]);
        setPickerOffset(offset);
        setPickerHasMore(false);
        return;
      }
      let result: any;
      if (kind === 'organization') {
        const all = workspace.settings?.organizations || [];
        const filtered = all.filter((item) => matchesTokenSearch(item, search));
        result = { items: filtered.slice(offset, offset + pageSize), meta: { total: filtered.length } };
      } else if (kind === 'filterCounterparty' || kind === 'counterparty') result = await workspace.searchCounterparties({ search, limit: pageSize, offset, managerOnly: counterpartyManagerOnly }, referenceReadOptions);
      else if (kind === 'agreement') result = await workspace.searchAgreements({ organizationGuid: workspace.draft.organizationGuid || undefined, counterpartyGuid: workspace.draft.counterpartyGuid || undefined, search, limit: pageSize, offset }, referenceReadOptions);
      else if (kind === 'contract') result = await workspace.searchContracts({ organizationGuid: workspace.draft.organizationGuid || undefined, counterpartyGuid: workspace.draft.counterpartyGuid || undefined, search, limit: pageSize, offset }, referenceReadOptions);
      else if (kind === 'warehouse') result = await workspace.searchWarehouses({ organizationGuid: workspace.draft.organizationGuid || undefined, counterpartyGuid: workspace.draft.counterpartyGuid || undefined, search, limit: pageSize, offset }, referenceReadOptions);
      else if (kind === 'deliveryAddress') result = await workspace.searchDeliveryAddresses({ organizationGuid: workspace.draft.organizationGuid || undefined, counterpartyGuid: workspace.draft.counterpartyGuid || undefined, search, limit: pageSize, offset }, { ...referenceReadOptions, fresh: preserveAddresses });
      else if (kind === 'priceType') result = await workspace.searchPriceTypes({ search, limit: pageSize, offset }, referenceReadOptions);
      else result = await workspace.searchProducts({ search, organizationGuid: workspace.draft.organizationGuid || undefined, counterpartyGuid: workspace.draft.counterpartyGuid, agreementGuid: workspace.draft.agreementGuid || undefined, warehouseGuid: workspace.draft.warehouseGuid || undefined, priceTypeGuid: workspace.draft.priceTypeGuid || undefined, inStockOnly, purchasedOnly, historyUserId: workspace.offlineUserId, historyFetchedAt: purchaseHistoryRevision || undefined, limit: pageSize, offset }, {
        signal: controller?.signal,
        onRefresh: (fresh) => {
          if (controller?.signal.aborted || pickerRequestIdRef.current !== requestId || pickerKindRef.current !== kind) return;
          if (fresh.meta.accessDenied) {
            recordProductFailure(fresh.meta.accessStatus ?? 403);
            return;
          }
          const previousPage = refreshedPageGuids;
          refreshedPageGuids = new Set(fresh.items.map(item => item.guid));
          setPickerItems(current => mergeRefreshedProductPage(current, previousPage, fresh.items));
          selection.hydratePage(fresh.items, previousPage);
        },
      });
      if (pickerRequestIdRef.current !== requestId || pickerKindRef.current !== kind) return;
      if (kind === 'deliveryAddress') {
        if (activeAddressScope.current !== addressScope || (result?.localOffline && preserveAddresses)) return;
        setAddressList({ scope: addressScope, canAdd: (result?.canAdd ?? result?.canManage) === true });
        const addresses = (result?.items || []) as ClientOrderDeliveryAddressOption[];
        if (preserveAddresses) {
          setAddressEditor(previous => {
            if (previous?.scope !== addressScope || !previous.address) return previous;
            const id = deliveryAddressIdentity(previous.address);
            const current = addresses.find(address => deliveryAddressIdentity(address) === id);
            return current ? { scope: addressScope, address: current } : previous;
          });
        }
        const active = currentAddressDraft.current;
        const selected = active.selections.deliveryAddress;
        if (selected && !result?.localOffline && !active.readOnly && !active.selectedOrderSynced) {
          const fresh = addresses.find(item => sameDeliveryAddress(selected, item));
          if (fresh && deliveryLocationChanged(selected, fresh)) {
            active.setDeliveryAddress(null);
            setAddressSelectionNotice({ scope: addressScope, message: 'Место доставки изменилось. Подтвердите адрес для этого заказа.' });
          } else if (fresh && (fresh.guid !== selected.guid || fresh.version !== selected.version
            || fresh.addressId !== selected.addressId || fresh.latitude !== selected.latitude || fresh.longitude !== selected.longitude
            || fresh.deliveryComment !== selected.deliveryComment || fresh.comment !== selected.comment)) {
            active.refreshSelectedDeliveryAddress(fresh);
          }
        }
      }
      const items = result?.items || [];
      if (kind !== 'product') {
        referencePageGuids = new Set(items.map((item: any) => item.guid));
        setPickerReferencePending(!!result?.meta?.pending);
        if (kind === 'priceType') setPickerLoadError(!!result?.meta?.refreshPaused);
      }
      refreshedPageGuids = new Set(items.map((item: ClientOrderProduct) => item.guid));
      if (append && items.length === 0 && !(kind === 'product' && result?.meta?.hasMore === true && Number.isFinite(result?.meta?.nextOffset) && result.meta.nextOffset > offset)) {
        setPickerHasMore(false);
        return;
      }
      if (!append) {
        requestAnimationFrame(() => scrollPickerListToTop(false));
      }
      const nextItems = kind === 'deliveryAddress' ? sortDeliveryAddressOptions(items) : items;
      if (kind === 'product' && !append) {
        productPickerSnapshotRef.current.loaded(productPickerContextSignature);
      }
      setPickerItems((prev) => {
        if (!append) return nextItems;
        const known = new Set(prev.map((item) => item?.guid || item?.id || `${item?.name || ''}|${item?.fullAddress || ''}`));
        const merged = [...prev, ...nextItems.filter((item: any) => !known.has(item?.guid || item?.id || `${item?.name || ''}|${item?.fullAddress || ''}`))];
        return kind === 'deliveryAddress' ? sortDeliveryAddressOptions(merged) : merged;
      });
      if (kind === 'product' && result?.localCatalog === true && items.length > 0) {
        const hydrationContextSignature = productPickerContextSignature;
        const productGuids = items.slice(0, 24).map((item: any) => item?.guid).filter(Boolean);
        if (pickerProductHydrationTimerRef.current) clearTimeout(pickerProductHydrationTimerRef.current);
        pickerProductHydrationTimerRef.current = setTimeout(() => {
          pickerProductHydrationTimerRef.current = null;
          void getClientOrderProductsBatch({
            productGuids,
            organizationGuid: workspace.draft.organizationGuid || undefined,
            counterpartyGuid: workspace.draft.counterpartyGuid || undefined,
            agreementGuid: workspace.draft.agreementGuid || undefined,
            warehouseGuid: workspace.draft.warehouseGuid || undefined,
            priceTypeGuid: workspace.draft.priceTypeGuid || undefined,
          }).then((freshItems) => {
            if (pickerRequestIdRef.current !== requestId) return;
            if (pickerKindRef.current !== 'product') return;
            if (!productPickerSnapshotRef.current.matches(hydrationContextSignature)) return;
            setPickerItems(current => mergeHydratedPickerProducts(current, freshItems));
          }).catch(error => {
            const status = error?.status;
            if (status === 401 || status === 403) recordProductFailure(status);
          });
        }, 350);
      }
      const nextOffset = kind === 'product' && Number.isFinite(result?.meta?.nextOffset) && result.meta.nextOffset > offset
        ? result.meta.nextOffset : offset + items.length;
      setPickerOffset(nextOffset);
      setPickerHasMore(kind === 'product' && typeof result?.meta?.hasMore === 'boolean'
        ? result.meta.hasMore : hasMorePage(items.length, pageSize, offset, result?.meta?.total));
    } catch (error) {
      if (pickerRequestIdRef.current === requestId && pickerKindRef.current === kind) {
        if (kind === 'product') {
          recordProductFailure((error as {status?: number} | null)?.status);
        } else {
          setPickerLoadError(true);
          setPickerHasMore(false);
          pickerLoadSignatureRef.current = '';
        }
      }
    } finally {
      if (append && pickerRequestIdRef.current === requestId && pickerKindRef.current === kind) {
        pickerAppendLoadingRef.current = false;
        setPickerAppendLoading(false);
      }
      if (pickerRequestIdRef.current === requestId && pickerKindRef.current === kind) {
        if (!append && kind === 'product') setPickerHasLoadedOnce(true);
        setPickerLoading(false);
      }
    }
  }, [
    addressScope,
    counterpartyManagerOnly,
    inStockOnly,
    purchasedOnly,
    purchaseHistoryReadyForFilter,
    purchaseHistoryRevision,
    workspace.offlineUserId,
    workspace.online,
    workspace.draft.agreementGuid,
    workspace.draft.counterpartyGuid,
    workspace.draft.organizationGuid,
    workspace.draft.priceTypeGuid,
    workspace.draft.warehouseGuid,
    tracePickerAction,
    selection,
    denyProductAccess,
    workspace.searchAgreements,
    workspace.searchContracts,
    workspace.searchCounterparties,
    workspace.searchDeliveryAddresses,
    workspace.searchPriceTypes,
    workspace.searchProducts,
    workspace.searchWarehouses,
    workspace.settings?.organizations,
    productPickerContextSignature,
    scrollPickerListToTop,
  ]);

  const applyAddressOperation = React.useCallback((command: DeliveryAddressCommand, receipt: DeliveryAddressReceipt) => {
    const userId = workspace.offlineUserId;
    if (activeAddressScope.current !== JSON.stringify([userId, command.counterpartyGuid])) return;
    const matches = (address?: ClientOrderDeliveryAddressOption | null) => !!address && (
      (!!command.addressId && (command.addressId === deliveryAddressIdentity(address) || command.addressId === address.guid))
      || sameDeliveryAddress(address, receipt.address)
    );
    if (pickerKindRef.current === 'deliveryAddress') {
      pickerRequestIdRef.current += 1;
      pickerAppendLoadingRef.current = false;
      pickerLoadSignatureRef.current = '';
      setPickerAppendLoading(false);
      setPickerItems(items => {
        const updated = items.filter(item => !matches(item));
        if (receipt.address && matchesTokenSearch(receipt.address, pickerSearch)) updated.push(receipt.address);
        return sortDeliveryAddressOptions(updated);
      });
      setPickerHasMore(false);
      void loadPickerPage('deliveryAddress', pickerSearch, 0, false, true);
    }
    if (command.action !== 'delete') setAddressEditor(null);
    const selected = workspace.selections.deliveryAddress;
    const selectedMatches = matches(selected) || (!!command.addressId && command.addressId === workspace.draft.deliveryAddressGuid);
    if (selectedMatches && !workspace.readOnly && !workspace.selectedOrderSynced) {
      if (command.action === 'delete' || !receipt.address || receipt.locationChanged
        || (selected && deliveryLocationChanged(selected, receipt.address))) {
        workspace.setDeliveryAddress(null);
        setAddressSelectionNotice({ scope: addressScope, message: command.action === 'delete'
          ? 'Адрес удалён. Выберите другой адрес доставки для заказа.'
          : 'Место доставки изменилось. Подтвердите адрес для этого заказа.' });
      } else {
        workspace.refreshSelectedDeliveryAddress(receipt.address);
      }
    }
    void syncOfflineDeliveryAddresses(userId, {
      counterpartyGuid: command.counterpartyGuid,
      previousId: command.addressId || receipt.removedAddressId,
      address: receipt.address,
    });
  }, [addressScope, loadPickerPage, pickerSearch, workspace]);

  const addressOperation = useDeliveryAddressOperation({
    userId: workspace.offlineUserId,
    counterpartyGuid: workspace.draft.counterpartyGuid,
    visible: pickerKind === 'deliveryAddress',
    online: workspace.online,
    onApplied: applyAddressOperation,
  });
  React.useEffect(() => {
    if (pickerKind !== 'deliveryAddress' || addressOperation.code !== 'ADDRESS_VERSION_CONFLICT') return;
    pickerLoadSignatureRef.current = '';
    void loadPickerPage('deliveryAddress', pickerSearch, 0, false, true);
  }, [addressOperation.code, loadPickerPage, pickerKind, pickerSearch]);
  const applyAddressCoordinates = React.useCallback((address: ClientOrderDeliveryAddressOption, point: DeliveryAddressPoint) => {
    if (activeAddressScope.current !== addressScope || pickerKindRef.current !== 'deliveryAddress') return;
    const updated = { ...address, ...point };
    setAddressEditor(previous => previous?.scope === addressScope && previous.address && sameDeliveryAddress(previous.address, address)
      ? { ...previous, address: { ...previous.address, ...point } }
      : previous);
    setPickerItems(items => items.map(item => sameDeliveryAddress(item, address) ? { ...item, ...point } : item));
    const active = currentAddressDraft.current;
    if (!active.readOnly && !active.selectedOrderSynced && sameDeliveryAddress(active.selections.deliveryAddress, address)) {
      active.refreshSelectedDeliveryAddress({ ...active.selections.deliveryAddress, ...point });
    }
    pickerAppendLoadingRef.current = false;
    setPickerAppendLoading(false);
    void loadPickerPage('deliveryAddress', pickerSearch, 0, false, true);
    void syncOfflineDeliveryAddresses(workspace.offlineUserId, {
      counterpartyGuid: workspace.draft.counterpartyGuid,
      previousId: deliveryAddressIdentity(address) ?? undefined,
      address: updated,
    });
  }, [addressScope, loadPickerPage, pickerSearch, workspace.draft.counterpartyGuid, workspace.offlineUserId]);
  const canDraftAddress = workspace.offlineUserId !== 'anonymous' && !!workspace.draft.counterpartyGuid;
  const canAddAddress = canDraftAddress && addressList?.scope === addressScope && addressList.canAdd;
  const addressActionBusy = !addressOperation.loaded || addressOperation.working || !!addressOperation.pending;
  const openAddressEditor = React.useCallback((address: ClientOrderDeliveryAddressOption | null) => {
    Keyboard.dismiss();
    addressOperation.clearMessage();
    setAddressEditor({ scope: addressScope, address });
  }, [addressOperation, addressScope]);
  const deleteAddress = React.useCallback((address: ClientOrderDeliveryAddressOption) => {
    const addressId = deliveryAddressIdentity(address);
    if (!addressId || addressActionBusy || !workspace.online || address.canManage !== true) return;
    const title = deliveryAddressLabel(address);
    setConfirmDialog({
      title: 'Удалить адрес доставки?',
      message: address.sharedAcrossCounterparties
        ? `${title}\n\nЭто общий адрес партнёра. Он будет удалён у связанных контрагентов.`
        : title,
      confirmLabel: 'Удалить',
      destructive: true,
      onConfirm: () => activeAddressScope.current === addressScope && pickerKindRef.current === 'deliveryAddress'
        ? addressOperation.submit({ action: 'delete', addressId, expectedVersion: address.version ?? undefined })
        : undefined,
    });
  }, [addressActionBusy, addressOperation, addressScope, workspace.online]);

  React.useEffect(() => {
    if (!pickerKind || isCounterpartyDirectory) return;
    if (pickerSkipNextResetLoadRef.current) {
      pickerSkipNextResetLoadRef.current = false;
      return;
    }
    void loadPickerPage(pickerKind, pickerSearch, 0, false);
  }, [isCounterpartyDirectory, loadPickerPage, pickerKind, pickerSearch]);
  React.useEffect(() => () => {
    pickerRequestIdRef.current += 1;
    pickerProductRequestRef.current?.abort();
    if (pickerProductHydrationTimerRef.current) clearTimeout(pickerProductHydrationTimerRef.current);
  }, []);
  React.useEffect(() => {
    if (!pickerKind) return undefined;
    if (wideEditor || isCounterpartyDirectory || !pickerShouldAutofocusSearch(pickerKind)) return undefined;
    if (pickerNeedsOrderContext(pickerKind) && (!workspace.draft.organizationGuid || !workspace.draft.counterpartyGuid)) return undefined;
    if (pickerAutoFocusSuppressedRef.current) return undefined;

    clearPickerFocusTimers();
    const focusSearch = () => {
      if (pickerAutoFocusSuppressedRef.current) return;
      pickerSearchInputRef.current?.focus?.();
    };
    pickerFocusTimersRef.current = [140, 320].map((delay) => setTimeout(focusSearch, delay));
    return clearPickerFocusTimers;
  }, [
    clearPickerFocusTimers,
    pickerKind,
    workspace.draft.counterpartyGuid,
    workspace.draft.organizationGuid,
    wideEditor, isCounterpartyDirectory,
  ]);

  React.useEffect(() => {
    if (!pickerKind) return undefined;
    const subscription = Keyboard.addListener('keyboardDidHide', () => {
      if (!pickerShouldAutofocusSearch(pickerKind)) return;
      pickerAutoFocusSuppressedRef.current = true;
      clearPickerFocusTimers();
    });
    return () => subscription.remove();
  }, [clearPickerFocusTimers, pickerKind]);

  const closePicker = React.useCallback(() => {
    pickerProductRequestRef.current?.abort();
    if (pickerProductHydrationTimerRef.current) {
      clearTimeout(pickerProductHydrationTimerRef.current);
      pickerProductHydrationTimerRef.current = null;
    }
    suppressPickerAutoFocus();
    pickerRequestIdRef.current += 1;
    pickerKindRef.current = null;
    pickerAppendLoadingRef.current = false;
    setPickerAppendLoading(false);
    pickerLoadSignatureRef.current = '';
    pickerSkipNextResetLoadRef.current = false;
    setPickerKind(null);
    setLinePriceTarget(null);
    setPickerLoading(false);
    restoreEditorAfterPickerClose();
  }, [restoreEditorAfterPickerClose, suppressPickerAutoFocus]);
  const requestClosePicker = React.useCallback(() => {
    if (!sidePicker || reducedMotion) return closePicker();
    suppressPickerAutoFocus();
    Animated.timing(paneProgress, { toValue: 0, duration: 200, useNativeDriver: true })
      .start(({ finished }) => {
        if (finished && pickerKindRef.current === pickerKind) closePicker();
      });
  }, [closePicker, paneProgress, pickerKind, reducedMotion, sidePicker, suppressPickerAutoFocus]);
  const newOrder = useNewOrderPicker(
    guidedOrder && mode === 'editor' && section === 'header',
    workspace.draft.organizationGuid, pickerKind, openPicker, workspace.draft.counterpartyGuid,
  );
  const deliveryChoice = guidedOrder && sidePicker && pickerKind === 'deliveryAddress';
  const pickupSelected = deliveryChoice && getClientOrderDeliveryType(workspace.draft.deliveryMethod) === 'pickup';
  React.useLayoutEffect(() => {
    if (!guidedOrder && pickerKind && pickerKind === newOrder.step) closePicker();
  }, [guidedOrder, newOrder.step, pickerKind, closePicker]);
  const cancelOpeningOrder = React.useCallback(() => {
    if (!openingOrderGuid) return false;
    openingOrderRequestIdRef.current += 1;
    ordersOpenBusyRef.current = false;
    workspace.cancelDetailLoading?.();
    setOpeningOrderGuid(null);
    setOpeningDocument(null);
    setMode('orders');
    return true;
  }, [openingOrderGuid, workspace.cancelDetailLoading]);
  const closeDocumentToOrders = React.useCallback(() => {
    const leaveDocument = () => {
      Keyboard.dismiss();
      setOpeningDocument(null);
      setMode('orders');
    };
    if (!workspace.dirty) {
      leaveDocument();
      return;
    }
    void workspace.confirmDiscardIfNeeded().then((canLeave: boolean) => {
      if (!canLeave) return;
      leaveDocument();
    });
  }, [workspace.confirmDiscardIfNeeded, workspace.dirty]);
  const closeOrdersService = React.useCallback(() => {
    Keyboard.dismiss();
    lastService?.clearLastServiceRoute();
    router.replace('/services');
  }, [lastService, router]);
  const closeLineEditor = React.useCallback(() => {
    tracePickerAction('editor_close');
    setPendingProductItem(null);
    setEditingItemKey(null);
  }, [tracePickerAction]);

  const closeTopOverlay = React.useCallback(() => {
    if (invoicePickerOpen) {
      setInvoicePickerOpen(false);
      setInvoicePickerContext(null);
      return true;
    }
    if (productGallery) {
      setProductGallery(null);
      return true;
    }
    if (cancelOpeningOrder()) {
      return true;
    }
    if (editingItemKey || pendingProductItem) {
      closeLineEditor();
      return true;
    }
    if (referenceOpen) {
      setReferenceOpen(false);
      return true;
    }
    if (pickerKind) {
      requestClosePicker();
      return true;
    }
    if (filtersOpen) {
      setFiltersOpen(false);
      return true;
    }
    if (mode === 'editor') {
      closeDocumentToOrders();
      return true;
    }
    return false;
  }, [cancelOpeningOrder, closeDocumentToOrders, closeLineEditor, editingItemKey, filtersOpen, invoicePickerOpen, mode, pendingProductItem, pickerKind, productGallery, referenceOpen, requestClosePicker]);

  React.useEffect(() => {
    if (!registerBackOverlayHandler) return undefined;
    registerBackOverlayHandler(closeTopOverlay);
    return () => registerBackOverlayHandler(null);
  }, [closeTopOverlay, registerBackOverlayHandler]);

  const maybeLoadMorePickerItems = React.useCallback((metrics?: Partial<{ y: number; contentHeight: number; viewportHeight: number }>) => {
    if (!pickerKind || pickerLoading || !pickerHasMore || pickerAppendLoadingRef.current) return;
    const current = pickerScrollMetricsRef.current;
    const y = Math.max(0, metrics?.y ?? current.y);
    const contentHeight = Math.max(0, metrics?.contentHeight ?? current.contentHeight);
    const viewportHeight = Math.max(0, metrics?.viewportHeight ?? current.viewportHeight);
    if (!viewportHeight || !contentHeight) return;
    const remaining = contentHeight - y - viewportHeight;
    const prefetchDistance = pickerKind === 'product'
      ? Math.max(PRODUCT_PICKER_PREFETCH_DISTANCE, viewportHeight * 1.5)
      : 320;
    if (remaining > prefetchDistance) return;
    void loadPickerPage(pickerKind, pickerSearch, pickerOffset, true);
  }, [loadPickerPage, pickerHasMore, pickerKind, pickerLoading, pickerOffset, pickerSearch]);

  const handlePickerScroll = React.useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const y = Math.max(0, contentOffset.y || 0);
    const contentHeight = Math.max(0, contentSize.height || 0);
    const viewportHeight = Math.max(0, layoutMeasurement.height || 0);
    pickerScrollYRef.current = y;
    pickerScrollMetricsRef.current = { y, contentHeight, viewportHeight };
    maybeLoadMorePickerItems({ y, contentHeight, viewportHeight });
  }, [maybeLoadMorePickerItems]);

  const handlePickerListLayout = React.useCallback((event: LayoutChangeEvent) => {
    const viewportHeight = Math.max(0, event.nativeEvent.layout.height || 0);
    pickerScrollMetricsRef.current = { ...pickerScrollMetricsRef.current, viewportHeight };
    maybeLoadMorePickerItems({ viewportHeight });
  }, [maybeLoadMorePickerItems]);

  const handlePickerContentSizeChange = React.useCallback((_width: number, contentHeight: number) => {
    const nextContentHeight = Math.max(0, contentHeight || 0);
    pickerScrollMetricsRef.current = { ...pickerScrollMetricsRef.current, contentHeight: nextContentHeight };
    maybeLoadMorePickerItems({ contentHeight: nextContentHeight });
  }, [maybeLoadMorePickerItems]);

  const handlePickerEndReached = React.useCallback(() => {
    maybeLoadMorePickerItems();
  }, [maybeLoadMorePickerItems]);

  React.useEffect(() => {
    if (!pickerKind || pickerLoading || !pickerHasMore) return;
    maybeLoadMorePickerItems();
  }, [maybeLoadMorePickerItems, pickerHasMore, pickerItems.length, pickerKind, pickerLoading]);

  const openReferenceDetails = React.useCallback(async (kind: ClientOrderReferenceKind, guid?: string | null) => {
    if (!guid) return;
    if (kind === 'counterparty') {
      Keyboard.dismiss();
      router.push({
        pathname: '/services/client_orders/counterparty',
        params: {
          counterpartyGuid: guid,
          organizationGuid: workspace.draft.organizationGuid || workspace.selections.organization?.guid || undefined,
          sourceOrderGuid: workspace.selectedOrder?.guid || workspace.draft.guid || undefined,
        },
      } as any);
      return;
    }
    setReferenceScrollOffset(0);
    setReferenceOpen(true);
    setReferenceLoading(true);
    setReferenceError(null);
    setReferenceDetails(null);
    try {
      setReferenceDetails(await getClientOrderReferenceDetails(kind, guid));
    } catch (error: any) {
      setReferenceError(error?.message || 'Не удалось загрузить карточку.');
    } finally {
      setReferenceLoading(false);
    }
  }, [router, workspace.draft.guid, workspace.draft.organizationGuid, workspace.selectedOrder?.guid, workspace.selections.organization?.guid]);

  const openProductGallery = React.useCallback((item: any, index = 0) => {
    const images = getProductGalleryImages(item);
    if (!images.length) return;
    setProductGallery({
      title: item?.productName || item?.name || getPickerItemTitle(item) || 'Изображение товара',
      subtitle: item?.productCode || item?.productArticle || item?.productSku || item?.code || item?.article || item?.sku || null,
      images,
      index: Math.min(Math.max(index, 0), images.length - 1),
    });
  }, []);

  const scrollToLineItem = React.useCallback((_key: string, fallbackIndex?: number) => {
    const fallbackY = typeof fallbackIndex === 'number' ? fallbackIndex * LINE_ITEM_SCROLL_ESTIMATE : 0;
    const offset = Math.max(0, fallbackY - 8);
    if (typeof editorItemsScrollRef.current?.scrollToOffset === 'function') {
      editorItemsScrollRef.current.scrollToOffset({ offset, animated: true });
      return;
    }
    editorItemsScrollRef.current?.scrollTo?.({ y: offset, animated: true });
  }, []);

  const requestScrollToLineItem = React.useCallback((key: string, fallbackIndex?: number) => {
    requestAnimationFrame(() => scrollToLineItem(key, fallbackIndex));
    setTimeout(() => scrollToLineItem(key, fallbackIndex), 140);
  }, [scrollToLineItem]);

  const openProductEditorForProduct = React.useCallback((product: ClientOrderProduct) => {
    if (workspace.readOnly || workspace.mutationLocked) return;
    tracePickerAction('editor_open');
    const existingIndex = workspace.draft.items.findIndex((line: any) => line.productGuid === product.guid && !isCancelledDraftItem(line));
    const existingKey = existingIndex >= 0 ? workspace.draft.items[existingIndex]?.key : null;
    setSection('items');
    if (existingKey) {
      setPendingProductItem(null);
      setMetadataLoadingItemKeys((prev) => {
        const next = new Set(prev);
        next.add(existingKey);
        return next;
      });
      Promise.resolve(workspace.enrichItemMetadata?.(existingKey)).finally(() => {
        setMetadataLoadingItemKeys((prev) => {
          if (!prev.has(existingKey)) return prev;
          const next = new Set(prev);
          next.delete(existingKey);
          return next;
        });
      });
      setEditingItemKey(existingKey);
      requestScrollToLineItem(existingKey, existingIndex);
      return;
    }
    setEditingItemKey(null);
    setPendingProductItem({ ...buildNewItem(product), quantity: '0' });
  }, [requestScrollToLineItem, tracePickerAction, workspace]);

  React.useEffect(() => {
    if (!pendingProductItem || !hasPositiveQuantity(pendingProductItem)) return;
    const targetIndex = workspace.draft.items.length;
    const nextKey = workspace.addDraftItem(pendingProductItem);
    setPendingProductItem(null);
    setEditingItemKey(nextKey);
    requestScrollToLineItem(nextKey, targetIndex);
  }, [pendingProductItem, requestScrollToLineItem, workspace]);

  const productEditorWorkspace = React.useMemo(() => {
    if (!pendingProductItem) return workspace;
    return {
      ...workspace,
      readOnly: !!workspace.mutationLocked,
      setItemPatch: (lineKey: string, patch: Partial<DraftItem>) => {
        setPendingProductItem((prev) => {
          if (!prev || prev.key !== lineKey) return prev;
          return { ...prev, ...patch };
        });
      },
      resetItemPriceType: (lineKey: string) => {
        setPendingProductItem((prev) => {
          if (!prev || prev.key !== lineKey) return prev;
          return {
            ...prev,
            manualPrice: '',
            priceTypeGuid: workspace.draft.priceTypeGuid ?? null,
            priceTypeName: workspace.draft.priceTypeName ?? null,
          };
        });
      },
      setItemPackage: (lineKey: string, packageGuid: string | null) => {
        setPendingProductItem((prev) => {
          if (!prev || prev.key !== lineKey) return prev;
          return {
            ...prev,
            packageGuid: packageGuid || null,
            manualPrice: '',
            priceTypeGuid: prev.priceTypeGuid || workspace.draft.priceTypeGuid || null,
            priceTypeName: prev.priceTypeName || workspace.draft.priceTypeName || null,
          };
        });
      },
    };
  }, [pendingProductItem, workspace]);

  const selectPickerItem = React.useCallback(async (item: any, address?: ClientOrderDeliveryAddressOption) => {
    const selectedKind = pickerKind;
    const selectedLinePriceTarget = linePriceTarget;

    if (deliveryChoice) {
      setAddressSelectionNotice(null);
      workspace.setDeliveryMethod(item ? 'ДоКлиента' : 'Самовывоз');
      if (item) workspace.setDeliveryAddress(item);
      return;
    }
    if (sidePicker && item?.guid === selectedPickerGuid &&
      (!address || address.guid === workspace.draft.deliveryAddressGuid)) return;
    if (!sidePicker && selectedKind !== 'product' && selectedKind !== newOrder.step) closePicker();

    if (selectedKind === 'filterCounterparty') {
      setFilterCounterparty(item);
      workspace.setFilters((prev) => ({ ...prev, counterpartyGuid: item.guid }));
    } else if (selectedKind === 'organization') await workspace.setOrganization(item);
    else if (selectedKind === 'counterparty') {
      // Start the change first so its dependent defaults honor the manual selection below.
      const defaults = workspace.setCounterparty(item);
      if (address && (!address.counterpartyGuid || address.counterpartyGuid === item.guid)) {
        setAddressSelectionNotice(null);
        workspace.setDeliveryMethod('ДоКлиента');
        workspace.setDeliveryAddress(address);
      }
      await defaults;
    }
    else if (selectedKind === 'agreement') await workspace.setAgreement(item);
    else if (selectedKind === 'contract') await workspace.setContract(item);
    else if (selectedKind === 'warehouse') workspace.setWarehouse(item);
    else if (selectedKind === 'deliveryAddress') {
      setAddressSelectionNotice(null);
      workspace.setDeliveryAddress(item);
    }
    else if (selectedKind === 'priceType') {
      if (selectedLinePriceTarget) {
        workspace.setItemPriceType(selectedLinePriceTarget, item);
      } else if (workspace.draft.items.length) {
        setConfirmDialog({
          title: 'Сменить вид цены?',
          message: '',
          confirmLabel: 'Применить',
          onConfirm: () => workspace.setHeaderPriceType(item),
        });
      } else {
        workspace.setHeaderPriceType(item);
      }
    }
  }, [closePicker, deliveryChoice, linePriceTarget, pickerKind, selectedPickerGuid, sidePicker, newOrder.step, workspace]);

  const togglePickerProductSelection = React.useCallback((item: ClientOrderProduct) => {
    if (workspace.readOnly || workspace.mutationLocked || isProductAlreadyInOrder(item, workspace.draft.items)) return;
    selection.toggle(item);
  }, [selection, workspace.draft.items, workspace.mutationLocked, workspace.readOnly]);

  const handleProductPickerPress = React.useCallback((item: ClientOrderProduct) => {
    if (workspace.readOnly || workspace.mutationLocked) return;
    if (workspace.draft.items.some(line => line.productGuid === item.guid && !isCancelledDraftItem(line))) {
      closePicker();
      openProductEditorForProduct(item);
      return;
    }
    const action = resolveProductPickerPressAction({
      product: item,
      orderItems: workspace.draft.items,
      selectedCount: remainingSelection(selection.snapshot(), workspace.draft.items).size,
      readOnly: workspace.readOnly,
      mutationLocked: workspace.mutationLocked,
    });
    if (action === 'toggleSelection') {
      togglePickerProductSelection(item);
      return;
    }
    if (action === 'openEditor') {
      closePicker();
      openProductEditorForProduct(item);
    }
  }, [
    closePicker,
    openProductEditorForProduct,
    selection,
    togglePickerProductSelection,
    workspace.draft.items,
    workspace.mutationLocked,
    workspace.readOnly,
  ]);

  const handleProductPickerLongPress = React.useCallback((item: ClientOrderProduct) => {
    const action = resolveProductPickerPressAction({
      product: item,
      orderItems: workspace.draft.items,
      selectedCount: remainingSelection(selection.snapshot(), workspace.draft.items).size,
      readOnly: workspace.readOnly,
      mutationLocked: workspace.mutationLocked,
      longPress: true,
    });
    if (action === 'toggleSelection') togglePickerProductSelection(item);
  }, [
    selection,
    togglePickerProductSelection,
    workspace.draft.items,
    workspace.mutationLocked,
    workspace.readOnly,
  ]);

  const clearPickerProductSelection = React.useCallback(() => selection.remove([...selectedProducts.keys()]), [selectedProducts, selection]);

  const finishSelectionTransfer = useOrderAction((source: DraftProductSelection, ids: string[], products: ClientOrderProduct[]) => {
    if (activeSelection.current !== source || pickerKindRef.current !== 'product'
      || workspace.readOnly || workspace.mutationLocked) return;
    const currentIds = [...remainingSelection(source.snapshot(), workspace.draft.items).keys()];
    if (currentIds.length !== ids.length || ids.some((id, i) => currentIds[i] !== id)) return;
    const firstNewIndex = workspace.draft.items.length;
    const addedKeys = workspace.addProducts(products, { quantity: 0 });
    closePicker();
    setSection('items');
    if (addedKeys.length) requestScrollToLineItem(addedKeys[0], firstNewIndex);
  });

  const transferSelectedProducts = useOrderAction(async () => {
    if (transferInFlight.current === selection || workspace.readOnly || workspace.mutationLocked) return;
    transferInFlight.current = selection;
    const visit = pickerVisit.current;
    const isCurrent = () => activeSelection.current === selection && pickerKindRef.current === 'product' && pickerVisit.current === visit;
    const context = workspace.draft;
    try {
      if (!await selection.checkpoint()) throw new Error('Не удалось сохранить подбор на устройстве. Повторите перенос.');
      if (!isCurrent()) return;
      const entries = remainingSelection(selection.snapshot(), context.items);
      const ids = [...entries.keys()];
      const products = new Map(entries);
      const missing = ids.filter(id => !products.get(id));
      if (missing.length) setTransferringSelection(selection);
      // After a restart only identifiers are restored. Resolve metadata in this document's context.
      for (let offset = 0; offset < missing.length; offset += 50) {
        const batch = missing.slice(offset, offset + 50);
        const restored = isReachable ? await getClientOrderProductsBatch({
          productGuids: batch, organizationGuid: context.organizationGuid, counterpartyGuid: context.counterpartyGuid,
          agreementGuid: context.agreementGuid || undefined, warehouseGuid: context.warehouseGuid || undefined, priceTypeGuid: context.priceTypeGuid || undefined,
        }, {onlineOnly: true, expectedUserId: Number(workspace.offlineUserId)}) : await getCatalogProductsByGuids(batch);
        if (!isCurrent()) return;
        for (const product of restored) {
          products.set(product.guid, isReachable ? product : {
            guid: product.guid, name: product.name, code: product.code, article: product.article, sku: product.sku,
            baseUnit: product.baseUnit, isWeight: product.isWeight, packages: product.packages,
          });
        }
      }
      const complete = ids.map(id => products.get(id)).filter((p): p is ClientOrderProduct => !!p);
      if (complete.length !== ids.length) throw new Error('Не все выбранные товары доступны. Подбор сохранён.');
      finishSelectionTransfer(selection, ids, complete);
    } catch (error) {
      if (!isCurrent()) return;
      const status = (error as {status?: number})?.status;
      if (status === 401 || status === 403) {
        denyProductAccess(productPickerReadError(status, 0));
      }
      Alert.alert('Не удалось перенести товары', toUserErrorMessage(error, 'Повторите перенос.'));
    } finally {
      if (transferInFlight.current === selection) transferInFlight.current = null;
      if (activeSelection.current === selection) setTransferringSelection(null);
    }
  });

  const createDocument = React.useCallback(async () => {
    if (ordersOpenBusyRef.current || openingOrderGuid || openingDocument) return;
    ordersOpenBusyRef.current = true;
    setOpeningDocument('new');
    setEditorMounted(true);
    editorPagerTargetRef.current = 0;
    editorPagerPosition.setValue(0);
    editorPagerOffset.setValue(0);
    setSection('header');
    setMode('editor');
    try {
      await waitForUiPaint();
      const opened = await workspace.createDocument();
      if (!opened) {
        setOpeningDocument(null);
        setMode('orders');
        return;
      }
      if (guidedOrder) newOrder.begin();
      setOpeningDocument(null);
    } catch (error) {
      setOpeningDocument(null);
      setMode('orders');
      throw error;
    } finally {
      ordersOpenBusyRef.current = false;
    }
  }, [editorPagerOffset, editorPagerPosition, guidedOrder, newOrder.begin, openingDocument, openingOrderGuid, workspace]);

  const selectOrderByGuid = React.useCallback(async (guid: string) => {
    if (ordersOpenBusyRef.current || openingOrderGuid || openingDocument) return false;
    const requestId = ++openingOrderRequestIdRef.current;
    ordersOpenBusyRef.current = true;
    setOpeningOrderGuid(guid);
    setOpeningDocument('existing');
    setEditorMounted(true);
    editorPagerTargetRef.current = 1;
    editorPagerPosition.setValue(1);
    editorPagerOffset.setValue(0);
    setSection('items');
    setMode('editor');
    try {
      await waitForUiPaint();
      const opened = await workspace.selectOrder(guid);
      if (openingOrderRequestIdRef.current !== requestId) return false;
      if (!opened) {
        setOpeningOrderGuid(null);
        setOpeningDocument(null);
        setMode('orders');
        return false;
      }
      setOpeningOrderGuid(null);
      setOpeningDocument(null);
      return true;
    } catch (error) {
      if (openingOrderRequestIdRef.current === requestId) {
        setOpeningOrderGuid(null);
        setOpeningDocument(null);
        setMode('orders');
      }
      throw error;
    } finally {
      if (openingOrderRequestIdRef.current === requestId) {
        ordersOpenBusyRef.current = false;
      }
    }
  }, [editorPagerOffset, editorPagerPosition, openingDocument, openingOrderGuid, workspace.selectOrder]);

  const orderSharing = useOrderShareActions(workspace);
  const openOrderShare = React.useCallback(() => { setActionsMenuOpen(false); orderSharing.open(); }, [orderSharing.open]);

  const selectOrder = React.useCallback(
    (order: ClientOrder) => selectOrderByGuid(order.guid),
    [selectOrderByGuid]
  );

  React.useEffect(() => {
    if (!startOrderGuid || handledStartOrderGuidRef.current === startOrderGuid) return;
    handledStartOrderGuidRef.current = startOrderGuid;
    void selectOrderByGuid(startOrderGuid);
  }, [selectOrderByGuid, startOrderGuid]);

  const removeOrCancel = useOrderAction(() => {
    if (workspace.selectedOrderQueued) {
      setConfirmDialog({
        title: 'Снять документ с очереди?',
        message: '',
        confirmLabel: 'Снять с очереди',
        destructive: true,
        onConfirm: async () => { await workspace.unqueueOrder(); },
      });
      return;
    }
    if (workspace.selectedOrder?.status === 'CANCELLED') {
      setConfirmDialog({
        title: 'Отмененный заказ',
        message: '',
        confirmLabel: 'Восстановить',
        onConfirm: async () => { await workspace.restoreOrder(); },
      });
      return;
    }
    if (workspace.draftMode || workspace.selectedOrder?.status === 'DRAFT') {
      setConfirmDialog({
        title: 'Удалить черновик?',
        message: '',
        confirmLabel: 'Удалить',
        destructive: true,
        onConfirm: async () => {
          setDeleteDocumentOverlayVisible(true);
          try {
            await workspace.deleteDraft();
            setOpeningDocument(null);
            setMode('orders');
          } finally {
            setDeleteDocumentOverlayVisible(false);
          }
        },
      });
      return;
    }
    setConfirmDialog({
      title: 'Отменить заказ?',
      message: '',
      confirmLabel: 'Отменить',
      destructive: true,
      onConfirm: () => workspace.cancelOrderConfirmed(),
    });
  });
  const deleteDocumentFromMenu = useOrderAction(() => {
    setActionsMenuOpen(false);
    setConfirmDialog({
      title: workspace.selectedOrderQueued ? 'Удалить документ из очереди?' : 'Удалить документ?',
      message: workspace.selectedOrderQueued
        ? 'Документ будет снят с очереди и удален из приложения.'
        : '',
      confirmLabel: 'Удалить',
      destructive: true,
      onConfirm: async () => {
        setDeleteDocumentOverlayVisible(true);
        try {
          await workspace.deleteDraft();
          setOpeningDocument(null);
          setMode('orders');
        } finally {
          setDeleteDocumentOverlayVisible(false);
        }
      },
    });
  });

  const submitFromMenu = useOrderAction(() => {
    if (!workspace.canSubmitOrder) return;
    setActionsMenuOpen(false);
    const pendingCount = remainingSelection(selection.snapshot(), workspace.draft.items).size;
    if (pendingCount) {
      setConfirmDialog({ title: 'В подборе остались товары', message: 'Отмечено позиций: ' + pendingCount + '. Перенесите их в заказ или очистите подборку перед отправкой.',
        confirmLabel: 'Открыть подбор', onConfirm: () => openPicker('product') });
      return;
    }
    if (hasPriceReview(workspace.selectedOrder)) {
      void workspace.submitOrder();
      return;
    }
    const isQueuedResubmit = workspace.selectedOrderQueued && workspace.dirty;
    const isSyncedResubmit = workspace.selectedOrderSynced && workspace.dirty;
    const isErrorRetry = !!workspace.selectedOrderHas1cError && !workspace.dirty;
    const isResubmit = isQueuedResubmit || isSyncedResubmit || isErrorRetry;
    if (!workspace.online || workspace.selectedOrder?.origin === 'device') {
      setConfirmDialog({ title: 'Поставить заказ в очередь?',
        message: workspace.online
          ? 'Заказ будет сохранён в очереди отправки. Ход обработки и результат проверки в 1С появятся в списке документов.'
          : 'Заказ будет сохранён на телефоне. После восстановления связи проверьте статус отправки в списке документов.',
        confirmLabel: 'В очередь', onConfirm: () => workspace.submitOrder() });
      return;
    }
    const warningMessage = workspace.validation.warningMessage
      ? `\n${workspace.validation.warningMessage}`
      : '';
    const debtWarning = workspace.shipmentProhibited
      ? `${workspace.debtReason ? `Причина: ${workspace.debtReason}\n\n` : ''}У контрагента есть просроченная задолженность. 1С может сохранить заказ без проведения. Отправить документ всё равно?`
      : '';
    setConfirmDialog({
      title: workspace.shipmentProhibited
        ? 'Контрагент имеет задолженность'
        : isErrorRetry ? 'Повторить отправку в 1С?' : isResubmit ? 'Переотправить в 1С?' : 'Отправить в 1С?',
      message: `${debtWarning || (isQueuedResubmit
        ? 'Документ будет сохранен и поставлен в конец очереди.'
        : isSyncedResubmit
          ? 'Изменения будут сохранены и отправлены в 1С.'
          : isErrorRetry
            ? 'Документ уже сохранен в 1С, но не проведен. Повторная отправка попробует провести его еще раз.'
          : '')}${warningMessage}`.trim(),
      confirmLabel: workspace.shipmentProhibited ? 'Всё равно отправить' : isQueuedResubmit ? 'В конец очереди' : isErrorRetry ? 'Повторить' : 'Отправить',
      onConfirm: () => workspace.submitOrder(),
    });
  });
  const saveDraftFromMenu = React.useCallback(() => {
    setActionsMenuOpen(false);
    if (workspace.validation.warningMessage) {
      setConfirmDialog({
        title: 'Сохранить документ?',
        message: workspace.validation.warningMessage,
        confirmLabel: 'Сохранить',
        onConfirm: async () => { await workspace.saveDraft({ reason: 'manual' }); },
      });
      return;
    }
    void workspace.saveDraft({ reason: 'manual' });
  }, [workspace.saveDraft, workspace.validation.warningMessage]);
  const saveDraftImmediately = React.useCallback(() => {
    setActionsMenuOpen(false);
    void workspace.saveDraft({ reason: 'manual' });
  }, [workspace.saveDraft]);
  const copyFromMenu = useOrderAction(() => {
    if (!workspace.hasEditableDocument) return;
    setActionsMenuOpen(false);
    if (workspace.dirty) {
      setConfirmDialog({
        title: 'Скопировать с изменениями?',
        message: 'Будет создан отдельный редактируемый черновик. Ошибки исходного документа не помешают копированию.',
        confirmLabel: 'Скопировать',
        onConfirm: async () => {
          const copied = await workspace.copyOrder();
          if (copied) {
            setMode('editor');
          }
        },
      });
      return;
    }
    setConfirmDialog({
      title: 'Скопировать документ?',
      message: '',
      confirmLabel: 'Скопировать',
      onConfirm: async () => {
        const copied = await workspace.copyOrder();
        if (copied) {
          setMode('editor');
        }
      },
    });
  });
  const confirmResetHeaderPriceType = React.useCallback(() => {
    if (workspace.readOnly || workspace.mutationLocked) return;
    setConfirmDialog({
      title: 'Сбросить вид цены?',
      message: '',
      confirmLabel: 'Сбросить',
      onConfirm: () => workspace.resetHeaderPriceTypeToDefault(),
    });
  }, [workspace.mutationLocked, workspace.readOnly, workspace.resetHeaderPriceTypeToDefault]);

  const documentNumber = workspace.draftMode
    ? 'Новый заказ'
    : workspace.selectedOrder
      ? orderTitle(workspace.selectedOrder)
      : workspace.draft.guid
        ? (formatDateOnly(workspace.draft.deliveryDate) === '—'
          ? getClientOrderDisplayNumber({ guid: workspace.draft.guid, clientOrderId: workspace.draft.clientOrderId })
          : `${getClientOrderDisplayNumber({ guid: workspace.draft.guid, clientOrderId: workspace.draft.clientOrderId })} от ${formatDateOnly(workspace.draft.deliveryDate)}`)
        : 'Без номера';
  const documentStatusFullText = workspace.draftMode
    ? 'Черновик'
    : getOrderDisplayStatusLabelWithQueue(workspace.selectedOrder);
  const documentStatusCode = workspace.draftMode
    ? 'DRAFT'
    : workspace.selectedOrder
      ? getOrderDisplayStatus(workspace.selectedOrder)
      : 'DRAFT';
  const documentDisplayTitle = workspace.dirty ? `${documentNumber}*` : documentNumber;
  const hasOrganizationValue = !!(workspace.draft.organizationGuid || workspace.selections.organization?.guid || workspace.selections.organization?.name);
  const hasCounterpartyValue = !!(workspace.draft.counterpartyGuid || workspace.selections.counterparty?.guid || workspace.selections.counterparty?.name);
  const hasAgreementValue = !!(workspace.draft.agreementGuid || workspace.selections.agreement?.guid || workspace.selections.agreement?.name);
  const hasContractValue = !!(workspace.draft.contractGuid || workspace.selections.contract?.guid || workspace.selections.contract?.number || workspace.selections.contract?.name);
  const hasPriceTypeValue = !!(workspace.draft.priceTypeGuid || workspace.draft.priceTypeName || workspace.selections.agreement?.priceType?.guid || workspace.selections.agreement?.priceType?.name);
  const hasWarehouseValue = !!(workspace.draft.warehouseGuid || workspace.selections.warehouse?.guid || workspace.selections.warehouse?.name);
  const hasDeliveryAddressValue = !!(
    workspace.draft.deliveryAddressGuid
    || workspace.selections.deliveryAddress?.guid
    || workspace.selections.deliveryAddress?.fullAddress
    || workspace.selections.deliveryAddress?.name
  );
  const dependentHeaderValidationReady = hasCounterpartyValue && !workspace.defaultsPending;
  const headerRequiredState = React.useMemo(() => ({
    organization: !hasOrganizationValue,
    counterparty: !hasCounterpartyValue,
    agreement: dependentHeaderValidationReady && !hasAgreementValue,
    contract: dependentHeaderValidationReady && !hasContractValue,
    priceType: dependentHeaderValidationReady && !hasPriceTypeValue,
    warehouse: dependentHeaderValidationReady && !hasWarehouseValue,
    deliveryAddress: dependentHeaderValidationReady && !hasDeliveryAddressValue,
    deliveryDate: !workspace.draft.deliveryDate,
  }), [
    dependentHeaderValidationReady,
    hasAgreementValue,
    hasContractValue,
    hasCounterpartyValue,
    hasDeliveryAddressValue,
    hasOrganizationValue,
    hasPriceTypeValue,
    hasWarehouseValue,
    workspace.draft.deliveryDate,
  ]);
  const muteDocumentValidation = !!workspace.readOnly;
  const hasHeaderErrors = !muteDocumentValidation
    && dependentHeaderValidationReady
    && Object.values(headerRequiredState).some(Boolean);
  const highlightHeaderDebt = workspace.shipmentProhibited
    && !workspace.readOnly
    && !workspace.selectedOrder?.isPostedIn1c;
  const hasItemsErrors = !muteDocumentValidation && (
    !workspace.draft.items.length
    || Object.keys(workspace.validation.itemMessages || {}).length > 0
  );
  const filteredItems = workspace.draft.items;
  const handleItemsSearchFocus = React.useCallback(() => {
    if (itemsSearchBlurTimerRef.current) clearTimeout(itemsSearchBlurTimerRef.current);
    setItemsSearchFocused(true);
  }, []);
  const handleItemsSearchBlur = React.useCallback(() => {
    if (itemsSearchBlurTimerRef.current) clearTimeout(itemsSearchBlurTimerRef.current);
    itemsSearchBlurTimerRef.current = setTimeout(() => setItemsSearchFocused(false), 160);
  }, []);
  const dismissItemsSearch = React.useCallback(() => {
    if (itemsSearchBlurTimerRef.current) {
      clearTimeout(itemsSearchBlurTimerRef.current);
      itemsSearchBlurTimerRef.current = null;
    }
    Keyboard.dismiss();
    setItemsSearchFocused(false);
  }, []);
  React.useEffect(() => {
    const search = itemsSearch.trim();
    const requestId = ++itemsSearchRequestIdRef.current;
    itemsSearchRequestRef.current?.abort();
    itemsSearchRequestRef.current = null;
    const hasOrderContext = !!workspace.draft.organizationGuid && !!workspace.draft.counterpartyGuid;
    if (!search || !hasOrderContext) {
      setItemsSearchResults([]);
      setItemsSearchLoading(false);
      setItemsSearchLoadingMore(false);
      itemsSearchLoadingMoreRef.current = false;
      setItemsSearchHasMore(false);
      setItemsSearchOffset(0);
      setItemsSearchError(null);
      return undefined;
    }
    const controller = new AbortController();
    itemsSearchRequestRef.current = controller;
    let refreshedPageGuids = new Set<string>();
    setItemsSearchError(null);
    const loadingTimer = setTimeout(() => {
      if (itemsSearchRequestIdRef.current === requestId) setItemsSearchLoading(true);
    }, 320);
    const requestTimer = setTimeout(() => {
      void workspace.searchProducts({
        search,
        organizationGuid: workspace.draft.organizationGuid || undefined,
        counterpartyGuid: workspace.draft.counterpartyGuid,
        agreementGuid: workspace.draft.agreementGuid || undefined,
        warehouseGuid: workspace.draft.warehouseGuid || undefined,
        priceTypeGuid: workspace.draft.priceTypeGuid || undefined,
        inStockOnly,
        limit: ITEMS_SEARCH_PAGE_SIZE,
        offset: 0,
      }, { signal: controller.signal, onRefresh: (fresh) => {
        if (controller.signal.aborted || itemsSearchRequestIdRef.current !== requestId) return;
        if (fresh.meta.accessDenied) { setItemsSearchResults([]); setItemsSearchHasMore(false); return; }
        const previousPage = refreshedPageGuids;
        refreshedPageGuids = new Set(fresh.items.map(item => item.guid));
        setItemsSearchResults(current => mergeRefreshedProductPage(current, previousPage, fresh.items));
      } }).then((result) => {
        if (itemsSearchRequestIdRef.current !== requestId) return;
        const items = Array.isArray(result.items) ? result.items : [];
        refreshedPageGuids = new Set(items.map(item => item.guid));
        const total = result?.meta?.total;
        setItemsSearchResults(items);
        setItemsSearchOffset(Number.isFinite(result.meta.nextOffset) && result.meta.nextOffset! > 0 ? result.meta.nextOffset! : items.length);
        setItemsSearchHasMore(typeof result.meta.hasMore === 'boolean' ? result.meta.hasMore
          : hasMorePage(items.length, ITEMS_SEARCH_PAGE_SIZE, 0, total));
      }).catch((error) => {
        if (itemsSearchRequestIdRef.current !== requestId) return;
        setItemsSearchResults([]);
        setItemsSearchOffset(0);
        setItemsSearchHasMore(false);
        setItemsSearchError(normalizeClientOrderUserErrorMessage(error instanceof Error ? error.message : error, 'Не удалось выполнить поиск.'));
      }).finally(() => {
        if (itemsSearchRequestIdRef.current === requestId) setItemsSearchLoading(false);
      });
    }, 650);
    return () => {
      clearTimeout(loadingTimer);
      clearTimeout(requestTimer);
      itemsSearchRequestIdRef.current += 1;
      controller.abort();
    };
  }, [
    inStockOnly,
    itemsSearch,
    workspace.draft.agreementGuid,
    workspace.draft.counterpartyGuid,
    workspace.draft.organizationGuid,
    workspace.draft.priceTypeGuid,
    workspace.draft.warehouseGuid,
    workspace.searchProducts,
  ]);
  const loadMoreItemsSearchResults = React.useCallback(() => {
    const search = itemsSearch.trim();
    if (!search || !workspace.draft.organizationGuid || !workspace.draft.counterpartyGuid || itemsSearchLoading || itemsSearchLoadingMore || itemsSearchLoadingMoreRef.current || !itemsSearchHasMore) return;
    const requestId = itemsSearchRequestIdRef.current;
    const signal = itemsSearchRequestRef.current?.signal;
    if (!signal || signal.aborted) return;
    const offset = itemsSearchOffset;
    itemsSearchLoadingMoreRef.current = true;
    setItemsSearchLoadingMore(true);
    void workspace.searchProducts({
      search,
      organizationGuid: workspace.draft.organizationGuid || undefined,
      counterpartyGuid: workspace.draft.counterpartyGuid,
      agreementGuid: workspace.draft.agreementGuid || undefined,
      warehouseGuid: workspace.draft.warehouseGuid || undefined,
      priceTypeGuid: workspace.draft.priceTypeGuid || undefined,
      inStockOnly,
      limit: ITEMS_SEARCH_PAGE_SIZE,
      offset,
    }, { signal }).then((result) => {
      if (itemsSearchRequestIdRef.current !== requestId) return;
      const items = Array.isArray(result.items) ? result.items : [];
      const total = result?.meta?.total;
      if (!items.length && !(result.meta.hasMore === true && Number.isFinite(result.meta.nextOffset) && result.meta.nextOffset! > offset)) {
        setItemsSearchHasMore(false);
        return;
      }
      setItemsSearchResults((prev) => {
        const known = new Set(prev.map((item) => item.guid));
        const merged = [...prev, ...items.filter((item) => !known.has(item.guid))];
        setItemsSearchOffset(Number.isFinite(result.meta.nextOffset) && result.meta.nextOffset! > offset
          ? result.meta.nextOffset! : offset + items.length);
        setItemsSearchHasMore(typeof result.meta.hasMore === 'boolean' ? result.meta.hasMore
          : hasMorePage(items.length, ITEMS_SEARCH_PAGE_SIZE, offset, total));
        return merged;
      });
    }).catch((error) => {
      if (itemsSearchRequestIdRef.current !== requestId) return;
      setItemsSearchError(error instanceof Error ? error.message : 'Не удалось загрузить ещё товары.');
    }).finally(() => {
      if (itemsSearchRequestIdRef.current === requestId) setItemsSearchLoadingMore(false);
      itemsSearchLoadingMoreRef.current = false;
    });
  }, [
    inStockOnly,
    itemsSearch,
    itemsSearchHasMore,
    itemsSearchLoading,
    itemsSearchLoadingMore,
    itemsSearchOffset,
    workspace.draft.agreementGuid,
    workspace.draft.counterpartyGuid,
    workspace.draft.organizationGuid,
    workspace.draft.priceTypeGuid,
    workspace.draft.warehouseGuid,
    workspace.searchProducts,
  ]);
  const productImageRefreshCandidates = useProductImageRefreshCandidates(
    pickerKind === 'product' ? pickerItems : null, itemsSearchResults, pendingProductItem, workspace.draft.items);
  const productImageRefreshSignature = productImageRefreshCandidates.join('|');
  React.useEffect(() => {
    if (!productImageRefreshCandidates.length || !workspace.draft.counterpartyGuid) return undefined;
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    const refreshImages = async () => {
      try {
        const products = await getClientOrderProductsBatch({
          productGuids: productImageRefreshCandidates,
          organizationGuid: workspace.draft.organizationGuid || undefined,
          counterpartyGuid: workspace.draft.counterpartyGuid,
          agreementGuid: workspace.draft.agreementGuid || undefined,
          warehouseGuid: workspace.draft.warehouseGuid || undefined,
          priceTypeGuid: workspace.draft.priceTypeGuid || undefined,
        });
        if (cancelled) return;
        const byGuid = new Map(products.map((product) => [product.guid, product]));
        setPickerItems((prev) => (
          pickerKind === 'product'
            ? prev.map((item) => mergeProductImageData(item, byGuid.get(item.guid)))
            : prev
        ));
        setItemsSearchResults((prev) => prev.map((item) => mergeProductImageData(item, byGuid.get(item.guid))));
        setPendingProductItem((prev) => {
          if (!prev) return prev;
          return mergeProductImageData(prev, byGuid.get(prev.productGuid));
        });
        const metadataPatches: Array<{ lineKey: string; patch: Partial<DraftItem> }> = [];
        workspace.draft.items.forEach((item: DraftItem) => {
          const patch = productImagePatchFromSource(byGuid.get(item.productGuid));
          if (!patch) return;
          metadataPatches.push({ lineKey: item.key, patch });
        });
        workspace.setItemMetadataPatches(metadataPatches);
      } catch {
        // Image availability is opportunistic; product search must remain usable.
      }
    };
    const runAttempt = async (attempt: number) => {
      await refreshImages();
      if (cancelled || attempt >= 1) return;
      retryTimer = setTimeout(() => void runAttempt(attempt + 1), 3400);
    };
    const initialTimer = setTimeout(() => void runAttempt(0), 1600);
    return () => {
      cancelled = true;
      clearTimeout(initialTimer);
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [
    productImageRefreshSignature,
    workspace.draft.agreementGuid,
    workspace.draft.counterpartyGuid,
    workspace.draft.organizationGuid,
    workspace.draft.priceTypeGuid,
    workspace.draft.warehouseGuid,
    workspace.setItemMetadataPatches,
    pickerKind,
  ]);
  const resetItemsSearch = React.useCallback(() => {
    itemsSearchRequestIdRef.current += 1;
    if (itemsSearchBlurTimerRef.current) {
      clearTimeout(itemsSearchBlurTimerRef.current);
      itemsSearchBlurTimerRef.current = null;
    }
    setItemsSearch('');
    setItemsSearchFocused(false);
    setItemsSearchResults([]);
    setItemsSearchError(null);
    setItemsSearchLoading(false);
    setItemsSearchLoadingMore(false);
    itemsSearchLoadingMoreRef.current = false;
    setItemsSearchHasMore(false);
    setItemsSearchOffset(0);
  }, []);
  const addProductFromItemsSearch = React.useCallback((product: ClientOrderProduct) => {
    if (workspace.readOnly || workspace.mutationLocked) return;
    Keyboard.dismiss();
    resetItemsSearch();
    openProductEditorForProduct(product);
  }, [openProductEditorForProduct, resetItemsSearch, workspace.mutationLocked, workspace.readOnly]);
  const requestLineMetadata = React.useCallback((lineKey: string) => {
    if (!lineKey) return;
    setMetadataLoadingItemKeys((prev) => {
      const next = new Set(prev);
      next.add(lineKey);
      return next;
    });
    Promise.resolve(workspace.enrichItemMetadata?.(lineKey)).finally(() => {
      setMetadataLoadingItemKeys((prev) => {
        if (!prev.has(lineKey)) return prev;
        const next = new Set(prev);
        next.delete(lineKey);
        return next;
      });
    });
  }, [workspace.enrichItemMetadata]);
  const openLineEditor = React.useCallback((lineKey: string) => {
    tracePickerAction('editor_open');
    requestLineMetadata(lineKey);
    setEditingItemKey(lineKey);
  }, [requestLineMetadata, tracePickerAction]);
  const editingItem = React.useMemo(() => workspace.draft.items.find((item) => item.key === editingItemKey) || null, [editingItemKey, workspace.draft.items]);
  const editingItemIndex = React.useMemo(() => editingItem ? workspace.draft.items.findIndex((item) => item.key === editingItem.key) : -1, [editingItem, workspace.draft.items]);
  React.useEffect(() => {
    if (editingItemKey && !editingItem && !pendingProductItem) setEditingItemKey(null);
  }, [editingItem, editingItemKey, pendingProductItem]);
  const documentContentLoading = mode === 'editor' && (!!openingDocument || workspace.loadingDetail);
  const hasDraftHistory = !!workspace.archivedDrafts?.length;
  const documentActionsWorkspace = React.useMemo(() => ({
    selectedOrderQueued: workspace.selectedOrderQueued,
    selectedOrderSynced: workspace.selectedOrderSynced,
    dirty: workspace.dirty,
    selectedOrder: workspace.selectedOrder
      ? { status: workspace.selectedOrder.status }
      : null,
    draftMode: workspace.draftMode,
    saving: workspace.saving,
    readOnly: workspace.readOnly,
    mutationLocked: workspace.mutationLocked,
    validation: { canSave: workspace.validation.canSave },
    submitting: workspace.submitting,
    canSubmitOrder: workspace.canSubmitOrder,
    copying: workspace.copying,
    hasEditableDocument: workspace.hasEditableDocument,
  }), [
    workspace.canSubmitOrder,
    workspace.copying,
    workspace.dirty,
    workspace.draftMode,
    workspace.hasEditableDocument,
    workspace.mutationLocked,
    workspace.readOnly,
    workspace.saving,
    workspace.selectedOrder?.status,
    workspace.selectedOrderQueued,
    workspace.selectedOrderSynced,
    workspace.submitting,
    workspace.validation.canSave,
  ]);
  const documentHeaderRightSlot = React.useMemo(() => {
    if (mode !== 'editor') return undefined;
    if (documentContentLoading) {
      return (
        <View style={styles.documentHeaderRightActions}>
          <View style={styles.documentTopActionSkeleton} />
        </View>
      );
    }
    return (
      <View style={styles.documentHeaderRightActions}>
        {!isReachable ? (
          <MaterialCommunityIcons name="wifi-off" size={22} color="#64748B" accessibilityLabel="Нет соединения" />
        ) : null}
        <DocumentActionsMenu
          styles={styles}
          workspace={documentActionsWorkspace}
          actionsMenuOpen={actionsMenuOpen}
          setActionsMenuOpen={setActionsMenuOpen}
          setInspectorOpen={setInspectorOpen}
          onOpenDraftHistory={hasDraftHistory ? () => { setActionsMenuOpen(false); setDraftHistoryOpen(true); } : undefined}
          saveDraftFromMenu={saveDraftFromMenu}
          onShareOrder={openOrderShare}
          submitFromMenu={submitFromMenu}
          copyFromMenu={copyFromMenu}
          removeOrCancel={removeOrCancel}
          deleteDocumentFromMenu={deleteDocumentFromMenu}
          invoiceCount={downloadableInvoices.length || (invoiceDownloadAvailable ? 1 : 0)}
          invoiceActionBusy={!!invoiceSharingId || invoiceListLoading}
          onDownloadInvoice={() => { void openInvoiceActions('download'); }}
          onShareInvoice={() => { void openInvoiceActions('share'); }}
          canRequestInvoice={!!workspace.readOnly && !invoiceDownloadAvailable}
          invoiceRequestBusy={invoiceRequesting || invoiceGenerationPending || selectedInvoiceRequestPending}
          onRequestInvoice={() => { void requestInvoiceNow(); }}
          compact
        />
      </View>
    );
  }, [actionsMenuOpen, copyFromMenu, deleteDocumentFromMenu, documentActionsWorkspace, documentContentLoading, downloadableInvoices.length, hasDraftHistory, invoiceDownloadAvailable, invoiceGenerationPending, invoiceListLoading, selectedInvoiceRequestPending, invoiceRequesting, invoiceSharingId, isReachable, mode, openInvoiceActions, openOrderShare, removeOrCancel, requestInvoiceNow, saveDraftFromMenu, selectedInvoiceOrderGuid, submitFromMenu]);
  const handleEditorSectionChange = React.useCallback((nextSection: EditorSection) => {
    const nextTarget = nextSection === 'items' ? 1 : 0;
    const sectionChanged = nextTarget !== editorPagerTargetRef.current;
    if (!sectionChanged) return;
    Keyboard.dismiss();
    editorFocusedTargetRef.current = null;
    setEditorKeyboardVisible(false);

    editorPagerTargetRef.current = nextTarget;
    if (editorPagerRef.current) {
      // Keep the native page animation isolated from the expensive document
      // render. React state is committed by onPageSelected after the motion.
      editorPagerRef.current.setPage(nextTarget);
    } else {
      editorPagerPosition.setValue(nextTarget);
      editorPagerOffset.setValue(0);
      setSection(nextSection);
    }
  }, [editorPagerOffset, editorPagerPosition]);
  const handleEditorPageSelected = React.useCallback((event: PagerViewOnPageSelectedEvent) => {
    const nextTarget: 0 | 1 = event.nativeEvent.position >= 1 ? 1 : 0;
    const sectionChanged = editorPagerTargetRef.current !== nextTarget;
    editorPagerTargetRef.current = nextTarget;
    editorPagerPosition.setValue(nextTarget);
    editorPagerOffset.setValue(0);
    const nextSection: EditorSection = nextTarget === 1 ? 'items' : 'header';
    setSection((current) => current === nextSection ? current : nextSection);
    if (sectionChanged) {
      Keyboard.dismiss();
      editorFocusedTargetRef.current = null;
      setEditorKeyboardVisible(false);
    }
  }, [editorPagerOffset, editorPagerPosition]);
  const dismissWorkspaceError = React.useCallback(() => workspace.setError(null), [workspace.setError]);
  const documentHeaderSlot = React.useMemo(() => {
    if (mode !== 'editor') return null;
    const reviewDraft = workspace.selectedOrder?.clientOrderId?.startsWith('legacy-server:')
      && isLegacyDraftConflict(workspace.selectedOrder.submissionErrorDetails) && !submittedVersionOf(workspace.selectedOrder);
    return (
      <DocumentHeaderSlot
        styles={styles}
        error={workspace.error}
        onDismissError={workspace.error === persistedOrderSubmissionError(workspace.selectedOrder) ? undefined : dismissWorkspaceError}
        onReview={(workspace.selectedOrder?.submissionErrorDetails || hasPriceReview(workspace.selectedOrder))
          && !workspace.readOnly && (!reviewDraft || workspace.online)
          ? (reviewDraft ? () => workspace.saveDraft({ reason: 'manual' }) : workspace.submitOrder) : undefined}
        reviewing={workspace.submitting || workspace.saving || workspace.mutationLocked}
        reviewLabel={reviewDraft ? 'Сверить и сохранить черновик'
          : submittedVersionOf(workspace.selectedOrder) ? 'Проверить и отправить изменения' : 'Повторить проверку заказа'}
        itemsCount={workspace.draft.items.length}
        section={section}
        setSection={handleEditorSectionChange}
        pagerProgress={editorPagerProgress}
        loading={documentContentLoading}
        hasHeaderErrors={hasHeaderErrors || highlightHeaderDebt}
        hasItemsErrors={hasItemsErrors}
      />
    );
  }, [
    handleEditorSectionChange,
    hasHeaderErrors,
    highlightHeaderDebt,
    hasItemsErrors,
    editorPagerProgress,
    documentContentLoading,
    dismissWorkspaceError,
    mode,
    section,
    workspace.draft.items.length,
    workspace.error,
    workspace.online,
    workspace.selectedOrder?.clientOrderId,
    workspace.selectedOrder?.submissionErrorDetails,
    workspace.selectedOrder?.draftReview,
    workspace.selectedOrder?.submittedVersion,
    workspace.readOnly,
    workspace.saveDraft,
    workspace.saving,
    workspace.submitOrder,
    workspace.submitting,
    workspace.mutationLocked,
  ]);
  const documentHeaderTitleSlot = React.useMemo(() => {
    if (mode !== 'editor') return null;
    return (
      <DocumentHeaderTitleSlot
        styles={styles}
        loading={documentContentLoading}
        documentNumber={documentDisplayTitle}
        onCopyLink={openOrderShare}
        copyingLink={!!orderSharing.working}
        copyLinkDisabled={workspace.mutationLocked}
        status={documentStatusCode}
        statusText={documentStatusFullText}
        queuePosition={workspace.selectedOrder?.queuePosition}
        queuedAt={workspace.selectedOrder?.queuedAt}
        exportAttempts={workspace.selectedOrder?.exportAttempts}
        lastExportError={workspace.selectedOrder?.lastExportError}
        last1cError={workspace.selectedOrder?.last1cError}
        syncState={workspace.selectedOrder?.syncState}
        visible={statusMenuOpen}
        onOpen={() => setStatusMenuOpen(true)}
        onClose={() => setStatusMenuOpen(false)}
      />
    );
  }, [
    documentDisplayTitle,
    openOrderShare,
    orderSharing.working,
    workspace.mutationLocked,
    documentContentLoading,
    documentStatusCode,
    documentStatusFullText,
    mode,
    statusMenuOpen,
    workspace.selectedOrder?.exportAttempts,
    workspace.selectedOrder?.last1cError,
    workspace.selectedOrder?.lastExportError,
    workspace.selectedOrder?.queuePosition,
    workspace.selectedOrder?.queuedAt,
    workspace.selectedOrder?.syncState,
  ]);
  const headerDraft = React.useMemo(() => ({
    organizationGuid: workspace.draft.organizationGuid,
    counterpartyGuid: workspace.draft.counterpartyGuid,
    agreementGuid: workspace.draft.agreementGuid,
    contractGuid: workspace.draft.contractGuid,
    priceTypeGuid: workspace.draft.priceTypeGuid,
    priceTypeName: workspace.draft.priceTypeName,
    invoiceRequested: workspace.draft.invoiceRequested,
    paymentForm: workspace.draft.paymentForm,
    deliveryMethod: workspace.draft.deliveryMethod,
    warehouseGuid: workspace.draft.warehouseGuid,
    deliveryAddressGuid: workspace.draft.deliveryAddressGuid,
    deliveryDate: workspace.draft.deliveryDate,
    comment: workspace.draft.comment,
  }), [
    workspace.draft.agreementGuid,
    workspace.draft.comment,
    workspace.draft.contractGuid,
    workspace.draft.counterpartyGuid,
    workspace.draft.deliveryAddressGuid,
    workspace.draft.deliveryDate,
    workspace.draft.deliveryMethod,
    workspace.draft.invoiceRequested,
    workspace.draft.organizationGuid,
    workspace.draft.paymentForm,
    workspace.draft.priceTypeGuid,
    workspace.draft.priceTypeName,
    workspace.draft.warehouseGuid,
  ]);
  const headerWorkspace = React.useMemo(() => ({
    draft: headerDraft,
    selections: workspace.selections,
    selectedOrder: workspace.selectedOrder,
    documentHeaderLoadingState: workspace.documentHeaderLoadingState,
    loadingDefaults: workspace.loadingDefaults,
    defaultsPending: workspace.defaultsPending,
    hasDebt: workspace.hasDebt,
    readOnly: workspace.readOnly,
    mutationLocked: workspace.mutationLocked,
    isHeaderPriceTypeCustom: workspace.isHeaderPriceTypeCustom,
    patchDraft: workspace.patchDraft,
  }), [
    headerDraft,
    workspace.documentHeaderLoadingState,
    workspace.isHeaderPriceTypeCustom,
    workspace.hasDebt,
    workspace.loadingDefaults,
    workspace.defaultsPending,
    workspace.mutationLocked,
    workspace.patchDraft,
    workspace.readOnly,
    workspace.selectedOrder,
    workspace.selections,
  ]);
  const pickerMissingOrderContext = pickerNeedsOrderContext(pickerKind) && (!workspace.draft.organizationGuid || !workspace.draft.counterpartyGuid);
  const pickerResetLoading = pickerLoading && !pickerAppendLoading;
  const pickerSearchLoading = pickerResetLoading && !pickerMissingOrderContext;
  const pickerFooterLoading = pickerAppendLoading && visiblePickerItems.length > 0;
  const renderReferencePickerItem = React.useCallback(({ item }: { item: any }) => {
    if (isWarehousePickerGroupRow(item)) {
      return (
        <View style={styles.warehouseGroupHeader} accessibilityRole="header">
          <MaterialCommunityIcons name="map-marker-outline" size={16} color="#475569" />
          <Text style={styles.warehouseGroupHeaderText}>{item.name}</Text>
        </View>
      );
    }
    const isSelected = !pickupSelected && !!selectedPickerGuid && selectedPickerGuid === item.guid;
    const description = getPickerItemMeta(pickerKind, item) || '';
    const showAddressActions = pickerKind === 'deliveryAddress' && !!deliveryAddressIdentity(item)
      && (workspace.online ? item.canManage === true : canDraftAddress);
    const title = getPickerItemTitle(item);
    const content = (
      <>
        <View style={styles.pickerFlatTextWrap}>
          <View style={styles.pickerFlatTitleRow}>
            <Text style={[styles.pickerFlatTitle, item.shipmentProhibited && styles.pickerFlatTitleDebt]} numberOfLines={2}>{title}</Text>
            {item.shipmentProhibited ? <Text style={styles.pickerDebtBadge}>Долг</Text> : null}
          </View>
          {description ? <Text style={styles.pickerFlatMeta} numberOfLines={2}>{description}</Text> : null}
        </View>
        {isSelected
          ? <MaterialCommunityIcons name="check-circle" size={21} color="#16A34A" />
          : <MaterialCommunityIcons name="chevron-right" size={22} color="#94A3B8" />}
      </>
    );
    if (showAddressActions) {
      return (
        <View style={[styles.pickerFlatRow, isSelected && styles.pickerFlatRowSelected]}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            onPress={() => void selectPickerItem(item)}
            style={({ pressed }) => [styles.pickerAddressChoice, pressed && styles.flatPressed]}
          >
            {content}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Редактировать адрес ${title}`}
            disabled={addressActionBusy}
            onPress={() => openAddressEditor(item)}
            style={[styles.pickerAddressAction, addressActionBusy && styles.disabled]}
          >
            <MaterialCommunityIcons name="pencil-outline" size={21} color="#2563EB" />
          </Pressable>
          {workspace.online ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Удалить адрес ${title}`}
              disabled={addressActionBusy}
              onPress={() => deleteAddress(item)}
              style={[styles.pickerAddressAction, addressActionBusy && styles.disabled]}
            >
              <MaterialCommunityIcons name="trash-can-outline" size={21} color="#B91C1C" />
            </Pressable>
          ) : null}
        </View>
      );
    }
    return (
      <Pressable
        onPress={() => void selectPickerItem(item)}
        style={({ pressed }) => [
          styles.pickerFlatRow,
          isSelected && styles.pickerFlatRowSelected,
          pressed && styles.flatPressed,
        ]}
      >
        {content}
      </Pressable>
    );
  }, [addressActionBusy, canDraftAddress, deleteAddress, openAddressEditor, pickerKind, pickupSelected, selectPickerItem, selectedPickerGuid, workspace.online]);
  const referencePickerHeader = React.useMemo(() => (
    pickerMissingOrderContext
      ? <InfoText styles={styles} text="Сначала выберите организацию и контрагента." />
      : null
  ), [pickerMissingOrderContext]);
  const referencePickerEmpty = React.useMemo(() => {
    if (pickerResetLoading || pickerMissingOrderContext) return null;
    if (pickerKind === 'priceType') {
      if (pickerLoadError) return (
        <PaperButton compact icon="refresh" onPress={() => {
          pickerLoadSignatureRef.current = '';
          void loadPickerPage('priceType', pickerSearch);
        }}>Не удалось проверить виды цен. Повторить</PaperButton>
      );
      return <Text style={styles.filtersLookupEmpty}>{pickerReferencePending
        ? 'Проверяем виды цен в 1С…' : 'Доступных видов цен по запросу не найдено.'}</Text>;
    }
    return <Text style={styles.filtersLookupEmpty}>{pickerReferencePending ? 'Справочник ещё проверяется в 1С. Повторите обновление позже.' : 'Ничего не найдено.'}</Text>;
  }, [loadPickerPage, pickerKind, pickerLoadError, pickerMissingOrderContext, pickerResetLoading, pickerReferencePending, pickerSearch]);
  const referencePickerFooter = React.useMemo(() => (
    pickerFooterLoading
      ? <View style={styles.pickerFooter}><ActivityIndicator size="small" color="#2563EB" /><Text style={styles.pickerFooterText}>Загружаю...</Text></View>
      : null
  ), [pickerFooterLoading]);
  const discardConfirmState = React.useMemo<ConfirmDialogState>(() => {
    if (!discardConfirm.open) return null;
    return {
      title: 'Выйти из документа?',
      message: discardConfirm.mode === 'create'
        ? 'Новый документ не сохранен. Если выйти, введенные данные будут потеряны.'
        : 'Есть несохраненные изменения. Если выйти, они будут потеряны.',
      cancelLabel: 'Остаться',
      confirmLabel: 'Выйти',
      destructive: true,
      onConfirm: () => closeDiscardConfirm('discard'),
    };
  }, [closeDiscardConfirm, discardConfirm.mode, discardConfirm.open]);

  // The document header is taller than the list header because it contains
  // the section tabs. Reserve that height synchronously; onLayout replaces it
  // with the exact offset on the next render. Without this reserve the first
  // skeleton frame briefly appeared underneath the header.
  const editorTopPadding = Math.max(safeTop + MOBILE_ORDER_DOCUMENT_HEADER_HEIGHT, headerBottomOffset || 0);
  const frameWidth = width;
  const formWidth = Math.min(680, Math.round(frameWidth * 0.6), frameWidth - 360);
  const formMotion = React.useMemo(() => wideEditor ? {
    width: formWidth, alignSelf: 'center' as const,
    transform: [{ translateX: Animated.multiply(paneProgress, (frameWidth - formWidth) / 2) }],
  } : undefined, [wideEditor, formWidth, frameWidth, paneProgress]);
  const ordersTopPadding = Platform.OS === 'web' ? 10 : Math.max(8, safeTop + 6);
  const pageTopPadding = mode === 'editor' ? editorTopPadding : ordersTopPadding;
  const ordersBottomPanelReserve = Math.max(safeBottom, 8) + 166 + (workspace.todaySummary?.stale ? 14 : 0);
  const showItemsSearchOverlay = mode === 'editor' && !workspace.readOnly && !workspace.mutationLocked && section === 'items' && !!itemsSearch.trim() && itemsSearchFocused;
  const itemsSearchOverlayTop = Math.max(topInset + 96, headerBottomOffset + 6);
  const showDocumentOpenLoader = documentContentLoading || !!workspace.pendingDetail;
  const showDocumentDeleteOverlay = mode === 'editor' && deleteDocumentOverlayVisible;
  const productPickerBottomInset = !workspace.readOnly && !workspace.mutationLocked ? 50 : 0;
  const editorHeaderBottomPadding = editorKeyboardVisible
    ? Math.max(16, editorKeyboardPadding)
    : 16;
  const editorItemsBottomPadding = productPickerBottomInset + 16;
  const wideOrders = width >= 900;
  const ordersListContentStyle = React.useMemo(() => [
    styles.ordersContent,
    width >= 720 && styles.contentTablet,
    {
      paddingHorizontal: ui.pageX,
      paddingTop: 4,
      paddingBottom: ordersBottomPanelReserve,
      maxWidth: width >= 900 ? 1440 : layoutTier === 'tablet' ? 760 : undefined,
    },
  ], [layoutTier, ordersBottomPanelReserve, ui.pageX, width]);
  const editorHeaderContentStyle = React.useMemo(() => [
    styles.content,
    width >= 720 && styles.contentTablet,
    {
      paddingHorizontal: ui.pageX,
      paddingTop: 8,
      paddingBottom: editorHeaderBottomPadding,
      gap: 6,
      maxWidth: layoutTier === 'tablet' ? 760 : undefined,
    },
  ], [editorHeaderBottomPadding, layoutTier, ui.pageX, width]);
  const editorItemsContentStyle = React.useMemo(() => [
    styles.content,
    styles.editorItemsContent,
    width >= 720 && styles.contentTablet,
    {
      paddingHorizontal: ui.pageX,
      paddingTop: 0,
      paddingBottom: editorItemsBottomPadding,
      gap: 0,
      maxWidth: layoutTier === 'tablet' ? 760 : undefined,
    },
  ], [editorItemsBottomPadding, layoutTier, ui.pageX, width]);
  const editorPagerScrollEnabled = !pickerKind
    && !editingItemKey
    && !pendingProductItem
    && !productGallery
    && !invoicePickerOpen
    && !referenceOpen
    && !filtersOpen
    && !inspectorOpen
    && !confirmDialog;
  const editorPageSwipeGesture = React.useMemo(() => Gesture.Pan()
    .enabled(editorPagerScrollEnabled)
    // A vertical move of 11 dp cancels the page gesture before a horizontal
    // move of 28 dp can activate it. This keeps ordinary list scrolling on the
    // current page while preserving an intentional horizontal swipe.
    .activeOffsetX([-28, 28])
    .failOffsetY([-11, 11])
    .onEnd((event) => {
      const horizontalDistance = Math.abs(event.translationX);
      const verticalDistance = Math.abs(event.translationY);
      const horizontalVelocity = Math.abs(event.velocityX);
      const verticalVelocity = Math.abs(event.velocityY);
      const deliberateDistance = horizontalDistance >= 46 && horizontalDistance >= verticalDistance * 1.8;
      const deliberateFling = horizontalVelocity >= 720 && horizontalVelocity >= verticalVelocity * 1.55;
      if (!deliberateDistance && !deliberateFling) return;

      const currentPage = editorPagerTargetRef.current;
      if (event.translationX < 0 && currentPage === 0) {
        handleEditorSectionChange('items');
      } else if (event.translationX > 0 && currentPage === 1) {
        handleEditorSectionChange('header');
      }
    })
    .runOnJS(true), [editorPagerScrollEnabled, handleEditorSectionChange]);
  const handleOrderListItemPress = React.useCallback((order: ClientOrder) => {
    void selectOrder(order);
  }, [selectOrder]);
  const handleOrderListContextAction = React.useCallback((order: ClientOrder, action: OrderListContextAction) => {
    if (action === 'order-share') {
      orderSharing.open(order.guid);
      return;
    }
    const isRetry = !!(
      (order.last1cError || order.lastExportError)
      && (order.number1c || order.sentTo1cAt || Number(order.exportAttempts || 0) > 0)
    );

    if (action === 'submit') {
      if (hasPriceReview(order)) {
        void workspace.submitOrderFromList(order);
        return;
      }
      setConfirmDialog({
        title: isRetry ? 'Повторить отправку?' : 'Отправить заказ в 1С?',
        message: isRetry
          ? 'Приложение повторит отправку документа в 1С.'
          : 'Черновик будет проверен и поставлен в очередь отправки.',
        confirmLabel: isRetry ? 'Повторить' : 'Отправить',
        onConfirm: async () => { await workspace.submitOrderFromList(order); },
      });
      return;
    }

    if (action === 'unqueue') {
      setConfirmDialog({
        title: 'Отменить отправку?',
        message: 'Документ будет снят с очереди и останется черновиком.',
        confirmLabel: 'Отменить отправку',
        destructive: true,
        onConfirm: async () => { await workspace.unqueueOrder({ guid: order.guid, revision: order.revision }); },
      });
      return;
    }

    if (action === 'copy') {
      void workspace.copyOrderFromList(order);
      return;
    }

    if (action === 'invoice-download') {
      void openInvoiceActions('download', order);
      return;
    }

    if (action === 'invoice-share') {
      void openInvoiceActions('share', order);
      return;
    }

    void requestInvoiceNow(order);
  }, [orderSharing.open, openInvoiceActions, requestInvoiceNow, workspace.copyOrderFromList, workspace.submitOrderFromList, workspace.syncDeviceDrafts, workspace.unqueueOrder]);
  const orderListContextMenuDisabled = !!openingOrderGuid
    || !!openingDocument
    || workspace.submitting
    || workspace.copying
    || workspace.cancelling
    || invoiceRequesting
    || invoiceListLoading
    || !!invoiceSharingId;
  const renderOrderListItem = React.useCallback(({ item }: { item: ClientOrder }) => (
    <OrderCard
      wide={wideOrders}
      order={item}
      loading={openingOrderGuid === item.guid}
      disabled={orderListContextMenuDisabled}
      onPressOrder={handleOrderListItemPress}
      onContextAction={handleOrderListContextAction}
    />
  ), [handleOrderListContextAction, handleOrderListItemPress, openingOrderGuid, orderListContextMenuDisabled, wideOrders]);
  const orderListKeyExtractor = React.useCallback((item: ClientOrder) => item.guid, []);
  const orderListEmptyComponent = React.useMemo(() => (
    showOrdersInitialLoading
      ? <OrdersInitialLoadingState styles={styles} />
      : showOrdersEmptyState && (workspace.ordersMeta.pending || workspace.ordersMeta.incomplete)
        ? <Text accessibilityLiveRegion="polite" style={{padding: 24}}>{workspace.ordersMeta.readState?.refreshPending ? 'Список заказов проверяется в 1С.' : 'Данные списка неполные. Повторите обновление.'} Можно создать локальный черновик.</Text>
      : showOrdersEmptyState
        ? <OrdersEmptyState styles={styles} filtered={hasActiveOrderFilters} />
        : null
  ), [hasActiveOrderFilters, showOrdersEmptyState, showOrdersInitialLoading, workspace.ordersMeta.pending, workspace.ordersMeta.incomplete, workspace.ordersMeta.readState?.refreshPending]);
  const orderListFooterComponent = React.useMemo(() => (
    <>
      {workspace.orders.length > 0 && workspace.ordersMeta.readState?.stale ? <Text accessibilityLiveRegion="polite" style={{padding: 12}}>{workspace.ordersMeta.readState.refreshPending ? 'Данные списка уточняются в 1С…' : 'Данные списка неполные или устарели. Повторите обновление.'}</Text> : null}
      {showOrdersFooter ? (
        <OrdersPaginationFooter
          styles={styles}
          loading={workspace.loadingMoreOrders}
          error={workspace.ordersAppendError}
          onRetry={() => void workspace.loadMoreOrders()}
        />
      ) : null}
      <TabBarSpacer />
    </>
  ), [showOrdersFooter, workspace.loadMoreOrders, workspace.loadingMoreOrders, workspace.ordersAppendError, workspace.orders.length, workspace.ordersMeta.readState]);

  return (
    <View style={[styles.screen, { backgroundColor: background, paddingTop: pageTopPadding }]}>
      <View
        pointerEvents={mode === 'orders' ? 'auto' : 'none'}
        accessibilityElementsHidden={mode !== 'orders'}
        importantForAccessibility={mode === 'orders' ? 'auto' : 'no-hide-descendants'}
        style={[styles.ordersStage, mode !== 'orders' && styles.ordersStageHidden]}
      >
          {Platform.OS !== 'web' ? <OfflineDataBanner
            online={workspace.online}
            ready={workspace.offlineDataReady}
            syncedAt={workspace.offlineDataLoadedAt}
            loading={workspace.syncingOfflineData}
            progress={workspace.offlineDataProgress}
            transfer={workspace.offlineDataTransfer}
            error={workspace.offlineDataError}
            disabled={!!openingOrderGuid || !!openingDocument}
            onRefresh={() => void workspace.refreshOfflineData(true)}
            trailingAction={<SendDeviceOrdersButton
              compact
              remind={screenFocused && mode === 'orders'}
              count={workspace.queuedDeviceDraftsCount}
              online={workspace.online}
              sending={workspace.syncingDeviceDrafts}
              disabled={!!openingOrderGuid || !!openingDocument || workspace.submitting}
              onPress={() => void workspace.syncDeviceDrafts({ force: true })}
            />}
          /> : null}
          <View style={[styles.ordersStickyToolbar, width >= 720 && styles.contentTablet, { paddingHorizontal: ui.pageX, maxWidth: wideOrders ? 1440 : layoutTier === 'tablet' ? 760 : undefined }]}>
            <OrdersToolbar
              styles={styles}
              workspace={workspace}
              disabled={!!openingOrderGuid || !!openingDocument}
              refreshing={ordersRefreshing}
              onBack={closeOrdersService}
              onOpenFilters={() => setFiltersOpen(true)}
            />
          </View>
          <FlatList
            ref={ordersScrollRef}
            data={workspace.orders}
            renderItem={renderOrderListItem}
            keyExtractor={orderListKeyExtractor}
            contentContainerStyle={ordersListContentStyle}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            scrollEventThrottle={16}
            onScroll={handleOrdersScroll}
            onLayout={handleOrdersListLayout}
            onContentSizeChange={handleOrdersContentSizeChange}
            onEndReached={prefetchMoreOrders}
            onEndReachedThreshold={0.55}
            ListEmptyComponent={orderListEmptyComponent}
            ListFooterComponent={orderListFooterComponent}
            maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
            initialNumToRender={10}
            maxToRenderPerBatch={8}
            updateCellsBatchingPeriod={40}
            windowSize={7}
            removeClippedSubviews={Platform.OS === 'android'}
            refreshControl={
              <RefreshControl
                refreshing={ordersRefreshing}
                onRefresh={refreshOrdersList}
                tintColor="#2563EB"
                colors={['#2563EB']}
                progressBackgroundColor="#FFFFFF"
              />
            }
          />
          {showOrdersBottomBar ? (
            <OrdersBottomBar
              styles={styles}
              entranceProgress={ordersBottomBarEntrance}
              safeBottom={safeBottom}
              summary={workspace.todaySummary}
              loadingMetrics={ordersBottomMetricsLoading}
              calculatingProfit={workspace.calculatingTodayProfit}
              disabled={!!openingOrderGuid || !!openingDocument}
              onCalculateProfit={() => void workspace.refreshTodaySummary({ force: true })}
              onCreate={() => void createDocument()}
            />
          ) : null}
      </View>
      {editorMounted ? (
        <BlurTargetView ref={editorBlurTarget}
          pointerEvents={mode === 'editor' && (!pickerKind || sidePicker) ? 'auto' : 'none'}
          accessibilityElementsHidden={mode !== 'editor' || (!!pickerKind && !sidePicker)}
          importantForAccessibility={mode === 'editor' && (!pickerKind || sidePicker) ? 'auto' : 'no-hide-descendants'}
          style={[styles.editorStage, mode !== 'editor' && styles.editorStageHidden]}
        >
          {!workspace.readOnly && workspace.draft.counterpartyGuid && workspace.defaultsPending ? <View style={{paddingHorizontal: 16, paddingVertical: 8}}>
            <Text accessibilityLiveRegion="polite">{workspace.defaultsRefreshStatus === 'retry'
              ? 'Условия клиента пока не удалось уточнить. Уже выбранные значения сохранены.'
              : 'Уточняем условия клиента в 1С. Можно продолжать заполнять заказ.'}</Text>
            <PaperButton compact onPress={workspace.retryDefaults} disabled={workspace.loadingDefaults}>Повторить проверку условий</PaperButton>
          </View> : null}
          {workspace.verificationRequired && !workspace.pendingDetail ? <Pressable accessibilityRole="button" onPress={workspace.retryDetailVerification} style={{paddingHorizontal: 16, paddingVertical: 8}}><Text>Состояние заказа проверяется в 1С. Изменения сохраняются локально. Проверить снова</Text></Pressable> : null}
          {showDocumentOpenLoader ? (
            <ScrollView
              style={styles.editorPageScroll}
              contentContainerStyle={[
                styles.content,
                width >= 720 && styles.contentTablet,
                {
                  paddingHorizontal: ui.pageX,
                  paddingTop: 0,
                  paddingBottom: 16,
                  gap: 6,
                  maxWidth: layoutTier === 'tablet' ? 760 : undefined,
                },
              ]}
            >
              {workspace.pendingDetail ? <View accessibilityRole="summary" style={{padding: 20, gap: 12}}>
                <Text accessibilityLiveRegion="polite">{!isReachable ? 'Состав заказа будет доступен после подключения.' : workspace.pendingDetail.readState.refreshPending ? 'Загружаем заказ из 1С…' : 'Данные заказа пока недоступны. Повторите проверку.'}</Text>
                {isReachable ? <Pressable accessibilityRole="button" onPress={workspace.retryDetailVerification}><Text>Проверить снова</Text></Pressable> : null}
              </View> : <DocumentOpenSkeleton styles={styles} section={section} />}
            </ScrollView>
          ) : (
            <CoveredOrderEditor covered={pickerKind === 'product'} userId={workspace.offlineUserId}
              documentId={workspace.draft.clientOrderId || workspace.draft.guid} readOnly={!!workspace.readOnly}>
            <GestureDetector gesture={editorPageSwipeGesture}>
              <NativeAnimatedPagerView
                ref={editorPagerRef as any}
                style={styles.editorPager}
                initialPage={section === 'items' ? 1 : 0}
                orientation="horizontal"
                layoutDirection="ltr"
                pageMargin={0}
                offscreenPageLimit={1}
                overScrollMode="never"
                keyboardDismissMode="on-drag"
                scrollEnabled={false}
                onPageScroll={editorPagerScrollHandler}
                onPageSelected={handleEditorPageSelected}
              >
                <View
                  key="header"
                  collapsable={false}
                  accessibilityElementsHidden={section !== 'header'}
                  importantForAccessibility={section === 'header' ? 'auto' : 'no-hide-descendants'}
                  style={styles.editorPagerPage}
                >
                  <Animated.View style={[styles.editorPageScroll, formMotion]}>
                  <ScrollView
                    ref={editorScrollRef}
                    showsVerticalScrollIndicator={!wideEditor}
                    style={styles.editorPageScroll}
                    contentContainerStyle={editorHeaderContentStyle}
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag"
                    scrollEventThrottle={16}
                    onScroll={(event) => {
                      editorScrollYRef.current = Math.max(0, event.nativeEvent.contentOffset.y);
                    }}
                  >
                    <HeaderSection
                      workspace={headerWorkspace}
                      pickerVisible={!!pickerKind && !sidePicker}
                      activePicker={sidePicker ? pickerKind : null}
                      openPicker={openPicker}
                      openDetails={openReferenceDetails}
                      onCommentFocus={handleHeaderCommentFocus}
                      onResetHeaderPriceType={confirmResetHeaderPriceType}
                      onDownloadInvoice={downloadInvoiceFromDocument}
                      onShareInvoice={shareInvoiceFromDocument}
                      onRequestInvoice={requestInvoiceFromDocument}
                      invoiceDownloadBusy={(invoiceSharingAction === 'download' && !!invoiceSharingId) || (invoiceListLoading && invoiceListLoadingAction === 'download')}
                      invoiceShareBusy={(invoiceSharingAction === 'share' && !!invoiceSharingId) || (invoiceListLoading && invoiceListLoadingAction === 'share')}
                      invoiceRequesting={invoiceRequesting}
                      invoiceRequestPending={invoiceGenerationPending || selectedInvoiceRequestPending}
                    />
                  </ScrollView>
                  </Animated.View>
                </View>
                <View
                  key="items"
                  collapsable={false}
                  accessibilityElementsHidden={section !== 'items'}
                  importantForAccessibility={section === 'items' ? 'auto' : 'no-hide-descendants'}
                  style={styles.editorPagerPage}
                >
                  <ItemsSection
                    listRef={editorItemsScrollRef}
                    contentContainerStyle={editorItemsContentStyle}
                    filteredItems={filteredItems}
                    generalDiscountPercent={workspace.draft.generalDiscountPercent}
                    currency={workspace.draft.currency}
                    readOnly={!!workspace.readOnly}
                    mutationLocked={!!workspace.mutationLocked}
                    pendingItemPriceKeys={workspace.pendingItemPriceKeys}
                    itemMessages={workspace.validation.itemMessages}
                    itemWarnings={workspace.validation.itemWarnings}
                    onEditItem={openLineEditor}
                    onRemoveItem={workspace.removeItem}
                    onOpenImages={openProductGallery}
                  />
                </View>
              </NativeAnimatedPagerView>
            </GestureDetector>
            </CoveredOrderEditor>
          )}
        </BlurTargetView>
      ) : null}

      <MobileOrderDocumentHeader
        visible={screenFocused && mode === 'editor' && (!pickerKind || sidePicker) && !productGallery}
        inactive={sidePicker}
        blurTarget={editorBlurTarget}
        onBack={closeDocumentToOrders}
        titleSlot={documentHeaderTitleSlot}
        rightSlot={documentHeaderRightSlot}
        bottomSlot={documentHeaderSlot}
      />
      <ItemsSearchResultsOverlay
        styles={styles}
        visible={showItemsSearchOverlay}
        topOffset={itemsSearchOverlayTop}
        sideOffset={Math.max(12, ui.pageX)}
        workspace={workspace}
        searchResults={itemsSearchResults}
        searchLoading={itemsSearchLoading}
        searchLoadingMore={itemsSearchLoadingMore}
        searchHasMore={itemsSearchHasMore}
        searchError={itemsSearchError}
        onSelectSearchResult={addProductFromItemsSearch}
        onLoadMoreSearchResults={loadMoreItemsSearchResults}
        onDismiss={dismissItemsSearch}
      />

      {mode === 'editor' && !showDocumentOpenLoader ? (
        <Animated.View pointerEvents={sidePicker ? 'none' : 'box-none'}
          accessibilityElementsHidden={sidePicker}
          importantForAccessibility={sidePicker ? 'no-hide-descendants' : 'auto'}
          style={wideEditor ? { opacity: paneProgress.interpolate({ inputRange: [0, 0.65], outputRange: [1, 0], extrapolate: 'clamp' }) } : undefined}>
        <DocumentBottomBar
          wide={wideEditor}
          styles={styles}
          workspace={workspace}
          section={section}
          pagerProgress={editorPagerProgress}
          safeBottom={safeBottom}
          layout={documentBottomBarLayout}
          pendingSelectionCount={selectedProducts.size}
          onAddProduct={() => openPicker('product')}
          onSave={saveDraftImmediately}
          onSubmit={submitFromMenu}
        />
        </Animated.View>
      ) : null}

      {showDocumentDeleteOverlay ? (
        <DocumentBusyOverlay styles={styles} label="Удаляю черновик" />
      ) : null}

      <OrdersFiltersFullscreen
        styles={styles}
        visible={filtersOpen}
        topOffset={Math.max(88, topInset + 12)}
        filters={workspace.filters}
        statusLabels={workspace.statusLabels}
        syncLabels={workspace.syncLabels}
        organizations={workspace.settings?.organizations || []}
        filterOrganization={filterOrganization}
        filterCounterparty={filterCounterparty}
        filterWarehouse={filterWarehouse}
        filterPriceType={filterPriceType}
        searchCounterparties={workspace.searchCounterparties}
        searchWarehouses={workspace.searchWarehouses}
        searchPriceTypes={workspace.searchPriceTypes}
        onApply={(next) => {
          setFilterOrganization(next.organization);
          setFilterCounterparty(next.counterparty);
          setFilterWarehouse(next.warehouse);
          setFilterPriceType(next.priceType);
          workspace.setFilters(next.filters);
          setFiltersOpen(false);
        }}
        onReset={() => {
          setFilterOrganization(null);
          setFilterCounterparty(null);
          setFilterWarehouse(null);
          setFilterPriceType(null);
          workspace.clearFilters();
        }}
        onClose={() => setFiltersOpen(false)}
      />

      {pickerKind === 'product' ? (
        <ProductPickerFullscreenPanel
          styles={styles}
          visible
          topInset={safeTop}
          bottomInset={safeBottom}
          onClose={requestClosePicker}
          search={pickerSearch}
          onSearchChange={handlePickerSearchChange}
          searchInputRef={pickerSearchInputRef}
          listRef={pickerListRef}
          loading={pickerLoading}
          appendLoading={pickerAppendLoading}
          hasLoadedOnce={pickerHasLoadedOnce}
          loadError={productReadError}
          onRetryProducts={() => {
            const offset = productReadError?.retryOffset ?? 0;
            pickerLoadSignatureRef.current = '';
            void loadPickerPage('product', pickerSearch, offset, offset > 0);
          }}
          onReviewOrderContext={() => {
            closePicker();
            handleEditorSectionChange('header');
          }}
          inStockOnly={inStockOnly}
          onToggleInStockOnly={() => setInStockOnly((prev) => !prev)}
          purchasedOnly={purchasedOnly}
          onTogglePurchasedOnly={() => setPurchasedOnly(prev => !prev)}
          purchaseDates={purchaseHistory.dates}
          purchaseHistoryReady={purchaseHistory.ready}
          historyNotice={purchaseHistory.loading && !purchaseHistory.ready ? 'Загружается история покупок…'
            : !purchaseHistory.ready ? 'История покупок ещё не загружена'
              : null}
          onRetryHistory={workspace.online && purchaseHistory.error ? purchaseHistory.refresh : undefined}
          items={visiblePickerItems as ClientOrderProduct[]}
          selectedProducts={selectedProducts}
          orderItems={workspace.draft.items}
          hasOrderContext={!!workspace.draft.organizationGuid && !!workspace.draft.counterpartyGuid}
          hasPriceType={!!workspace.draft.priceTypeGuid}
          hasWarehouse={!!workspace.draft.warehouseGuid}
          offlineDataSyncedAt={workspace.offlineDataSyncedAt}
          online={isReachable}
          onPressProduct={handleProductPickerPress}
          onLongPressProduct={handleProductPickerLongPress}
          onChangeQuantity={changePickerQuantity}
          mutationLocked={workspace.readOnly || workspace.mutationLocked}
          onOpenImages={openProductGallery}
          onScroll={handlePickerScroll}
          onMomentumScrollEnd={handlePickerScroll}
          onLayout={handlePickerListLayout}
          onContentSizeChange={handlePickerContentSizeChange}
          onEndReached={handlePickerEndReached}
          onScrollBeginDrag={suppressPickerAutoFocus}
          transferring={transferringSelection === selection}
          selectedCount={selectedProducts.size}
          onTransfer={transferSelectedProducts}
          onClearSelection={clearPickerProductSelection}
        />
      ) : pickerKind ? (
        <View style={styles.referenceOverlay} accessibilityViewIsModal={!sidePicker} pointerEvents={sidePicker ? 'box-none' : 'auto'}>
          <Animated.View testID="order-reference-pane" style={sidePicker ? [styles.referencePane, {
            backgroundColor: editorColors.background, borderRightColor: editorColors.line,
            width: frameWidth - formWidth, opacity: paneProgress,
            transform: [{ translateX: paneProgress.interpolate({ inputRange: [0, 1], outputRange: [-frameWidth * 0.16, 0] }) }],
            top: height - editorTopPadding - safeBottom >= 240 ? editorTopPadding - 4 : safeTop,
          }] : StyleSheet.absoluteFill}>
        {isCounterpartyDirectory ? (
          <CounterpartyPicker
            sidePane={sidePicker}
            organizationGuid={workspace.draft.organizationGuid || undefined}
            topInset={sidePicker ? 0 : safeTop}
            bottomInset={safeBottom}
            selectedGuid={selectedPickerGuid}
            addressGuid={workspace.draft.deliveryAddressGuid}
            search={workspace.searchCounterparties}
            active={screenFocused}
            online={workspace.online}
            userId={Number(workspace.offlineUserId) || undefined}
            managerOnly={counterpartyManagerOnly}
            toggleManagerOnly={() => setCounterpartyManagerOnly((current) => !current)}
            searchInputRef={pickerSearchInputRef}
            onClose={requestClosePicker}
            onSelect={selectPickerItem}
          />
        ) : (
        <OrderDirectoryPickerScreen<any>
          visible
          sidePane={sidePicker}
          pickerKey={pickerKind}
          topInset={sidePicker ? 0 : safeTop}
          bottomInset={safeBottom}
          title={pickerTitle(pickerKind)}
          titleIcon={pickerIcon(pickerKind)}
          onClose={requestClosePicker}
          search={pickerSearch}
          onSearchChange={handlePickerSearchChange}
          searchPlaceholder="Поиск"
          searchAccessibilityLabel={`Поиск: ${pickerTitle(pickerKind)}`}
          searchInputRef={pickerSearchInputRef}
          autoFocus={!wideEditor && pickerShouldAutofocusSearch(pickerKind) && !pickerMissingOrderContext}
          searchLoading={pickerSearchLoading}
          data={visiblePickerItems}
          extraData={`${pickerKind}:${pickupSelected}:${selectedPickerGuid || ''}:${addressActionBusy}:${workspace.online}`}
          keyExtractor={(item, index) => String(item?.__warehouseGroupKey || item?.guid || item?.id || item?.name || item?.fullAddress || `${pickerKind}-${index}`)}
          renderItem={renderReferencePickerItem}
          listRef={pickerListRef}
          contentContainerStyle={[styles.pickerListContent, { paddingBottom: Math.max(safeBottom, 10) + 22 }]}
          ListHeaderComponent={deliveryChoice && !pickerMissingOrderContext ? (
            <AppPickerListRow title="Самовывоз" icon="warehouse" selected={pickupSelected}
              onPress={() => void selectPickerItem(null)} />
          ) : referencePickerHeader}
          ListEmptyComponent={referencePickerEmpty}
          ListFooterComponent={referencePickerFooter}
          footer={pickerKind === 'deliveryAddress' && !pickerMissingOrderContext && (
            addressSelectionNotice?.scope === addressScope || addressOperation.message || addressOperation.pending
            || (workspace.online ? canAddAddress : canDraftAddress)
          ) ? (
            <Surface elevation={2} style={[styles.pickerAddressFooter, { paddingBottom: Math.max(safeBottom, 10) }]}>
              {addressSelectionNotice?.scope === addressScope ? (
                <Text accessibilityLiveRegion="polite" style={styles.pickerFooterText}>{addressSelectionNotice.message}</Text>
              ) : null}
              {addressOperation.message ? (
                <Text accessibilityLiveRegion="polite" style={styles.pickerFooterText}>{addressOperation.message}</Text>
              ) : null}
              {addressOperation.pending ? (
                <PaperButton
                  mode="outlined"
                  disabled={!workspace.online || addressOperation.working}
                  onPress={addressOperation.canRetry ? addressOperation.retry : addressOperation.check}
                >
                  {addressOperation.canRetry ? 'Повторить отправку' : 'Проверить подтверждение 1С'}
                </PaperButton>
              ) : null}
              {(workspace.online ? canAddAddress : canDraftAddress) && (
                <PaperButton
                  mode="contained"
                  icon="map-marker-plus-outline"
                  buttonColor="#2563EB"
                  textColor="#FFFFFF"
                  disabled={addressActionBusy}
                  onPress={() => openAddressEditor(null)}
                >
                  Добавить адрес
                </PaperButton>
              )}
            </Surface>
          ) : null}
          onScroll={handlePickerScroll}
          onMomentumScrollEnd={handlePickerScroll}
          onLayout={handlePickerListLayout}
          onContentSizeChange={handlePickerContentSizeChange}
          onScrollBeginDrag={suppressPickerAutoFocus}
          onEndReached={handlePickerEndReached}
          listProps={{
            initialNumToRender: 18,
            maxToRenderPerBatch: 12,
            windowSize: 7,
            removeClippedSubviews: Platform.OS === 'android',
            nestedScrollEnabled: true,
          }}
        />
        )}
        </Animated.View>
        </View>
      ) : null}

      {pickerKind === 'deliveryAddress' && addressEditor?.scope === addressScope ? (
        <DeliveryAddressEditor
          key={`${addressScope}:${deliveryAddressIdentity(addressEditor.address) || 'new'}`}
          userId={workspace.offlineUserId}
          counterpartyGuid={workspace.draft.counterpartyGuid}
          existing={addressEditor.address}
          online={workspace.online}
          operation={addressOperation}
          sidePanel={width >= 720}
          onCoordinatesSaved={applyAddressCoordinates}
          onClose={() => setAddressEditor(null)}
        />
      ) : null}

      <PickerBottomSheet
        styles={styles}
        visible={invoicePickerOpen}
        topOffset={Math.max(topInset + 12, Math.round(height * 0.36))}
        title="Счета"
        titleIcon="file-pdf-box"
        onClose={() => { setInvoicePickerOpen(false); setInvoicePickerContext(null); }}
        preferredHeight={Math.min(430, 112 + invoicePickerInvoices.length * 66)}
      >
        <View style={styles.invoicePickerList}>
          {invoicePickerInvoices.map((invoice) => (
            <View
              key={invoice.id}
              style={styles.invoicePickerItem}
            >
              <View style={styles.invoicePickerIcon}>
                <MaterialCommunityIcons name="file-pdf-box" size={22} color="#DC2626" />
              </View>
              <View style={styles.invoicePickerText}>
                <Text style={styles.invoicePickerTitle} numberOfLines={1}>{getClientOrderInvoiceActionLabel(invoice)}</Text>
                <Text style={styles.invoicePickerMeta} numberOfLines={1}>
                  {invoice.realizationDate ? `от ${formatDateOnly(invoice.realizationDate)}` : 'Дата реализации не указана'}
                </Text>
              </View>
              <View style={styles.invoiceFileActions}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Скачать счёт"
                  disabled={!!invoiceSharingId}
                  onPress={() => void runInvoiceFileAction(invoice, 'download')}
                  style={({ pressed }) => [styles.invoiceFileAction, pressed && !invoiceSharingId && styles.flatPressed]}
                >
                  {invoiceSharingId === invoice.id && invoiceSharingAction === 'download' ? (
                    <ActivityIndicator size={24} color="#1D4ED8" />
                  ) : (
                    <MaterialCommunityIcons name="download-outline" size={24} color="#1D4ED8" />
                  )}
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Поделиться счётом"
                  disabled={!!invoiceSharingId}
                  onPress={() => void runInvoiceFileAction(invoice, 'share')}
                  style={({ pressed }) => [styles.invoiceFileAction, styles.invoiceFileActionDivider, pressed && !invoiceSharingId && styles.flatPressed]}
                >
                  {invoiceSharingId === invoice.id && invoiceSharingAction === 'share' ? (
                    <ActivityIndicator size={24} color="#1D4ED8" />
                  ) : (
                    <MaterialCommunityIcons name="share-variant-outline" size={24} color="#1D4ED8" />
                  )}
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      </PickerBottomSheet>

      <SheetModal styles={styles} visible={inspectorOpen} onClose={() => setInspectorOpen(false)} title="Инспектор">
        <Text style={styles.orderMeta}>Revision: {workspace.draft.revision || '—'}</Text>
        <Text style={styles.orderMeta}>Статус: {workspace.selectedOrder ? getOrderDisplayStatusLabelWithQueue(workspace.selectedOrder) : '—'}</Text>
        <Text style={styles.orderMeta}>Sync state: {workspace.syncLabels[workspace.selectedOrder?.syncState || ''] || workspace.selectedOrder?.syncState || '—'}</Text>
        <Text style={styles.orderMeta}>Документ 1С: {workspace.selectedOrder?.number1c || 'Еще не создан'}</Text>
      </SheetModal>
      <SheetModal styles={styles} visible={draftHistoryOpen && hasDraftHistory && mode === 'editor'} onClose={() => setDraftHistoryOpen(false)} title="Неотправленные правки">
        <ScrollView style={{maxHeight: 420}}>
          {workspace.archivedDrafts?.map((order, index) => (
            <View key={`${order.clientRevision}-${order.updatedAt}-${index}`} style={{paddingVertical: 8, gap: 6}}>
              <Text style={styles.orderTitle}>{formatMoney(order.totalAmount || 0, order.currency)}</Text>
              {order.comment ? <Text style={styles.orderMeta}>{order.comment}</Text> : null}
              {getClientOrderItems(order).map((item, line) => (
                <Text key={item.lineGuid || line} style={styles.orderMeta}>
                  {item.product.name} · {item.quantity} шт. · {formatMoney(item.manualPrice ?? item.price ?? item.basePrice, order.currency)}
                </Text>
              ))}
              <PaperButton disabled={workspace.copying} onPress={() => {
                void workspace.copyOrderFromList(order).then(copied => {
                  if (copied) { setDraftHistoryOpen(false); return selectOrderByGuid(copied.guid); }
                });
              }}>Скопировать в новый черновик</PaperButton>
            </View>
          ))}
        </ScrollView>
      </SheetModal>
      <PickerBottomSheet
        styles={styles}
        visible={referenceOpen}
        topOffset={Math.max(88, topInset + 12)}
        title={referenceDetails?.title || 'Карточка'}
        titleIcon="information-outline"
        onClose={() => setReferenceOpen(false)}
        contentScrollOffset={referenceScrollOffset}
        enableContentDrag
      >
        <SheetScrollView
          style={styles.referenceScroll}
          contentContainerStyle={styles.referenceSheetContent}
          onScroll={(event: NativeSyntheticEvent<NativeScrollEvent>) => setReferenceScrollOffset(event.nativeEvent.contentOffset.y <= 1 ? 0 : 2)}
          scrollEventThrottle={16}
        >
          {referenceLoading ? <InfoText styles={styles} text="Загружаю..." /> : null}
          {referenceError ? <Text style={styles.error}>{referenceError}</Text> : null}
          {referenceDetails?.subtitle ? <Text style={styles.orderMeta}>{referenceDetails.subtitle}</Text> : null}
          {referenceDetails?.sections.map((section) => <View key={section.title} style={styles.referenceSection}><Text style={styles.orderTitle}>{section.title}</Text>{section.rows.map((row) => <View key={`${section.title}-${row.label}`} style={styles.referenceRow}><Text style={styles.referenceLabel}>{row.label}</Text><Text style={styles.referenceValue}>{String(row.value ?? '—')}</Text></View>)}</View>)}
        </SheetScrollView>
      </PickerBottomSheet>

      <ProductLineEditorSheet
        pendingLineInput={pendingLineInput}
        styles={styles}
        visible={!!(pendingProductItem || editingItem)}
        topOffset={Math.max(topInset + 6, Math.round(height * 0.3))}
        item={pendingProductItem || editingItem}
        rowNumber={pendingProductItem ? workspace.draft.items.length + 1 : editingItemIndex >= 0 ? editingItemIndex + 1 : 0}
        workspace={productEditorWorkspace}
        allowZeroQuantity={!!pendingProductItem}
        metadataLoading={!!editingItemKey && metadataLoadingItemKeys.has(editingItemKey)}
        onClose={closeLineEditor}
        onOpenImages={openProductGallery}
      />

      <ProductImageGalleryModal
        styles={styles}
        gallery={productGallery}
        onClose={() => setProductGallery(null)}
      />

      {orderSharing.dialogOpen ? <OrderShareSheet online={workspace.online} sharing={orderSharing} /> : null}
      <ConfirmDialog
        styles={styles}
        state={confirmDialog}
        onDismiss={() => setConfirmDialog(null)}
      />
      <ConfirmDialog
        styles={styles}
        state={discardConfirmState}
        onDismiss={() => closeDiscardConfirm('cancel')}
      />
    </View>
  );
}

/** The normal service's header and item cards, without mounting its mutable workspace.
 * Foreign-base documents never initialize lists, local queues, reference lookups,
 * product enrichment, invoices or save/share actions in the service publication.
 */
export type ClientOrderReadOnlyViewProps = {
  order: ClientOrder;
  /** The viewer supplies Gorhom adapters so native scroll and close gestures share an owner. */
  ScrollComponent?: React.ComponentType<ScrollViewProps>;
  ListComponent?: React.ComponentType<FlatListProps<any>>;
  contentTopInset?: number;
  scrollOffset?: number;
  onScrollOffsetChange?: (offset: number) => void;
};
export function ClientOrderReadOnlyView({order,ScrollComponent=ScrollView,ListComponent,contentTopInset=0,scrollOffset=0,onScrollOffsetChange}: ClientOrderReadOnlyViewProps) {
  const background=useThemeColor({},'background'),text=useThemeColor({},'text'),muted=useThemeColor({},'secondaryText');
  const card=useThemeColor({},'cardBackground'),accent=useThemeColor({},'tint'),border=useThemeColor({},'inputBorder');
  const [section,setSection]=React.useState<'header'|'items'>('items');
  const listRef=React.useRef<any>(null);
  const draft=React.useMemo(()=>clientOrderReadOnlyDraft(order),[order]);
  const currency=draft.currency;
  const noop=React.useCallback(()=>{},[]);
  const onScroll=React.useCallback((event:NativeSyntheticEvent<NativeScrollEvent>)=>{
    const y=event.nativeEvent.contentOffset.y;
    if(Number.isFinite(y))onScrollOffsetChange?.(Math.max(0,y));
  },[onScrollOffsetChange]);
  const changeSection=(next:'header'|'items')=>{
    if(next===section)return;
    onScrollOffsetChange?.(0);
    setSection(next);
  };
  const workspace=React.useMemo(()=>({
    draft,selectedOrder:order,readOnly:true,mutationLocked:true,loadingDefaults:false,
    documentHeaderLoadingState:{},hasDebt:false,isHeaderPriceTypeCustom:false,patchDraft:noop,
    selections:{organization:order.organization??null,counterparty:order.counterparty??null,agreement:order.agreement??null,
      contract:order.contract??null,warehouse:order.warehouse??null,deliveryAddress:order.deliveryAddress??null},
  }),[draft,order,noop]);
  return <View testID="client-order-readonly-view" style={{flex:1,marginTop:contentTopInset,backgroundColor:background}}>
    <View style={{paddingHorizontal:16,paddingTop:8,gap:8}}>
      <Text selectable style={{fontSize:13,color:muted}}>{order.date1c?formatDateTime(order.date1c):''}</Text>
      <View accessibilityRole="tablist" style={{flexDirection:'row',gap:8}}>
        {(['header','items'] as const).map(key=><Pressable key={key} accessibilityRole="tab" accessibilityState={{selected:section===key}}
          onPress={()=>changeSection(key)} style={{flex:1,minHeight:42,borderRadius:8,alignItems:'center',justifyContent:'center',backgroundColor:section===key?withColorOpacity(accent,0.14):card}}>
          <Text style={{fontSize:15,fontWeight:'600',color:section===key?accent:muted}}>{key==='header'?'Шапка':`Товары (${draft.items.length})`}</Text>
        </Pressable>)}
      </View>
    </View>
    {(order.sourceTruncated||order.commentTruncated)?<Text testID="client-order-source-truncated" style={{paddingHorizontal:16,paddingTop:8,color:muted}}>{order.readOnlyReason||(order.commentTruncated?'Комментарий сокращён.':'Показана часть строк заказа.')}</Text>:null}
    {section==='header'?<ScrollComponent testID="client-order-readonly-header" style={{flex:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,paddingBottom:32}}
      contentOffset={{x:0,y:Math.max(0,scrollOffset)}} onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false}>
      <HeaderSection workspace={workspace} pickerVisible={false} openPicker={noop} openDetails={noop} onCommentFocus={noop} onResetHeaderPriceType={noop}
        onDownloadInvoice={noop} onShareInvoice={noop} onRequestInvoice={noop} invoiceDownloadBusy={false} invoiceShareBusy={false} invoiceRequesting={false} invoiceRequestPending={false} readOnlyPresentation />
    </ScrollComponent>:<ItemsSection listRef={listRef} ListComponent={ListComponent}
      listScrollProps={{testID:'client-order-readonly-items',contentOffset:{x:0,y:Math.max(0,scrollOffset)},onScroll,scrollEventThrottle:16,showsVerticalScrollIndicator:false}}
      contentContainerStyle={{padding:16,paddingBottom:32}} filteredItems={draft.items}
      generalDiscountPercent={draft.generalDiscountPercent} currency={draft.currency} readOnly mutationLocked itemMessages={{}} itemWarnings={{}}
      onEditItem={noop} onRemoveItem={noop} onOpenImages={noop}/>}
    <View style={{paddingHorizontal:16,paddingVertical:12,borderTopWidth:StyleSheet.hairlineWidth,borderColor:border}}>
      <Text style={{fontSize:16,fontWeight:'700',color:text}}>Итого: {formatMoney(order.totalAmount,currency)}</Text>
    </View>
  </View>;
}

const HeaderSection = React.memo(function HeaderSection({
  workspace,
  pickerVisible,
  activePicker = null,
  openPicker,
  openDetails,
  onCommentFocus,
  onResetHeaderPriceType,
  onDownloadInvoice,
  onShareInvoice,
  onRequestInvoice,
  invoiceDownloadBusy,
  invoiceShareBusy,
  invoiceRequesting,
  invoiceRequestPending,
  readOnlyPresentation = false,
}: {
  readOnlyPresentation?: boolean;
  workspace: any;
  pickerVisible: boolean;
  activePicker?: PickerKind | null;
  openPicker: (kind: PickerKind, lineKey?: string) => void;
  openDetails: (kind: ClientOrderReferenceKind, guid?: string | null) => void;
  onCommentFocus: (targetOrEvent: any) => void;
  onResetHeaderPriceType: () => void;
  onDownloadInvoice: () => void;
  onShareInvoice: () => void;
  onRequestInvoice: () => void;
  invoiceDownloadBusy: boolean;
  invoiceShareBusy: boolean;
  invoiceRequesting: boolean;
  invoiceRequestPending: boolean;
}) {
  const today = React.useMemo(() => {
    const next = new Date();
    next.setHours(0, 0, 0, 0);
    return next;
  }, []);
  const maxDate = React.useMemo(() => { const next = new Date(); next.setMonth(next.getMonth() + 2); return next; }, []);
  const [commentHeight, setCommentHeight] = React.useState(58);
  const [commentFocusReleaseBlocked, setCommentFocusReleaseBlocked] = React.useState(false);
  const commentFocusedRef = React.useRef(false);
  const commentTargetRef = React.useRef<unknown>(null);
  const commentInputRef = React.useRef<any>(null);
  const commentFocusBlocked = pickerVisible || commentFocusReleaseBlocked;
  const readOnly = !!workspace.readOnly || !!workspace.mutationLocked;
  const missingOrderContext = !workspace.draft.organizationGuid || !workspace.draft.counterpartyGuid;
  const showRequiredErrors = !readOnly;
  const hasOrganizationValue = !!(workspace.draft.organizationGuid || workspace.selections.organization?.guid || workspace.selections.organization?.name);
  const hasCounterpartyValue = !!(workspace.draft.counterpartyGuid || workspace.selections.counterparty?.guid || workspace.selections.counterparty?.name);
  const hasAgreementValue = !!(workspace.draft.agreementGuid || workspace.selections.agreement?.guid || workspace.selections.agreement?.name);
  const hasContractValue = !!(workspace.draft.contractGuid || workspace.selections.contract?.guid || workspace.selections.contract?.number || workspace.selections.contract?.name);
  const hasPriceTypeValue = !!(workspace.draft.priceTypeGuid || workspace.draft.priceTypeName || workspace.selections.agreement?.priceType?.guid || workspace.selections.agreement?.priceType?.name);
  const hasWarehouseValue = !!(workspace.draft.warehouseGuid || workspace.selections.warehouse?.guid || workspace.selections.warehouse?.name);
  const hasDeliveryAddressValue = !!(
    workspace.draft.deliveryAddressGuid
    || workspace.selections.deliveryAddress?.guid
    || workspace.selections.deliveryAddress?.fullAddress
    || workspace.selections.deliveryAddress?.name
  );
  const showDependentRequiredErrors = showRequiredErrors
    && hasCounterpartyValue
    && !workspace.defaultsPending;
  const showCounterpartyDebt = workspace.hasDebt
    && !workspace.selectedOrder?.isPostedIn1c;
  const deliveryAddressComment = workspace.selections.deliveryAddress?.deliveryComment || workspace.selections.deliveryAddress?.comment || '';

  React.useEffect(() => {
    if (pickerVisible) {
      setCommentFocusReleaseBlocked(true);
      commentFocusedRef.current = false;
      commentTargetRef.current = null;
      commentInputRef.current?.blur?.();
      return undefined;
    }
    if (!commentFocusReleaseBlocked) return undefined;
    const timer = setTimeout(() => setCommentFocusReleaseBlocked(false), 450);
    return () => clearTimeout(timer);
  }, [commentFocusReleaseBlocked, pickerVisible]);

  return <View style={styles.cardStack}>
    <FlatDocumentField label="Организация" value={workspace.selections.organization?.name || 'Выбрать'} icon="office-building-outline" selected={activePicker === 'organization'} onPress={() => openPicker('organization')} disabled={readOnly} invalid={showRequiredErrors && !hasOrganizationValue} loading={workspace.documentHeaderLoadingState.organization} onDetails={() => openDetails('organization', workspace.draft.organizationGuid || workspace.selections.organization?.guid)} />
    <FlatDocumentField label="Контрагент" value={workspace.selections.counterparty?.name || 'Выбрать'} labelBadgeText={showCounterpartyDebt ? 'долг' : null} icon="account-outline" selected={activePicker === 'counterparty'} onPress={() => openPicker('counterparty')} disabled={readOnly} invalid={(showRequiredErrors && !hasCounterpartyValue) || showCounterpartyDebt} loading={workspace.documentHeaderLoadingState.counterparty} detailsVisible={hasCounterpartyValue && !readOnlyPresentation} onDetails={() => openDetails('counterparty', workspace.draft.counterpartyGuid || workspace.selections.counterparty?.guid)} />
    <FlatDocumentField label="Соглашение" value={workspace.selections.agreement?.name || 'Выбрать'} icon="file-document-outline" selected={activePicker === 'agreement'} onPress={() => openPicker('agreement')} disabled={readOnly || missingOrderContext} invalid={showDependentRequiredErrors && !hasAgreementValue} loading={workspace.documentHeaderLoadingState.agreement} onDetails={() => openDetails('agreement', workspace.draft.agreementGuid || workspace.selections.agreement?.guid)} />
    <FlatDocumentField label="Договор" value={workspace.selections.contract?.name || workspace.selections.contract?.number || 'Выбрать'} icon="file-sign" selected={activePicker === 'contract'} onPress={() => openPicker('contract')} disabled={readOnly || missingOrderContext} invalid={showDependentRequiredErrors && !hasContractValue} loading={workspace.documentHeaderLoadingState.contract} onDetails={() => openDetails('contract', workspace.draft.contractGuid || workspace.selections.contract?.guid)} />
    <FlatDocumentField
      label="Вид цены"
      value={workspace.draft.priceTypeName || workspace.selections.agreement?.priceType?.name || 'Выбрать'}
      icon="tag-outline"
      selected={activePicker === 'priceType'} onPress={() => openPicker('priceType')}
      disabled={readOnly}
      invalid={showDependentRequiredErrors && !hasPriceTypeValue}
      loading={workspace.documentHeaderLoadingState.priceType}
      onDetails={() => openDetails('price-type', workspace.draft.priceTypeGuid || workspace.selections.agreement?.priceType?.guid)}
      onReset={workspace.isHeaderPriceTypeCustom ? onResetHeaderPriceType : undefined}
    />
    {!readOnlyPresentation ? <InvoiceRequestField
      styles={styles}
      workspace={workspace}
      readOnly={readOnly}
      onDownload={onDownloadInvoice}
      onShare={onShareInvoice}
      onRequestInvoice={onRequestInvoice}
      downloadBusy={invoiceDownloadBusy}
      shareBusy={invoiceShareBusy}
      requestBusy={invoiceRequesting}
      requestPending={invoiceRequestPending}
    /> : null}
    <FlatSegmentedField
      label="Форма оплаты"
      value={workspace.draft.paymentForm}
      choices={PAYMENT_FORM_CHOICES}
      icon="cash-multiple"
      disabled={readOnly || missingOrderContext || workspace.loadingDefaults}
      loading={workspace.loadingDefaults}
      onChange={(value) => workspace.patchDraft({ paymentForm: value })}
    />
    <FlatSegmentedField
      label="Способ доставки"
      emptyLabel="Способ доставки не указан"
      value={workspace.draft.deliveryMethod}
      choices={DELIVERY_METHOD_CHOICES}
      icon="truck-delivery-outline"
      disabled={readOnly || missingOrderContext || workspace.loadingDefaults}
      loading={workspace.loadingDefaults}
      onChange={workspace.setDeliveryMethod}
    />
    <FlatDocumentField label="Склад" value={workspace.selections.warehouse?.name || 'Выбрать'} icon="warehouse" selected={activePicker === 'warehouse'} onPress={() => openPicker('warehouse')} disabled={readOnly || missingOrderContext} invalid={showDependentRequiredErrors && !hasWarehouseValue} loading={workspace.documentHeaderLoadingState.warehouse} onDetails={() => openDetails('warehouse', workspace.draft.warehouseGuid || workspace.selections.warehouse?.guid)} />
    {getClientOrderDeliveryType(workspace.draft.deliveryMethod) === 'delivery' && (
      <FlatDocumentField label="Адрес доставки" value={workspace.selections.deliveryAddress?.fullAddress || workspace.selections.deliveryAddress?.name || 'Выбрать'} helperText={deliveryAddressComment} icon="map-marker-outline" selected={activePicker === 'deliveryAddress'} onPress={() => openPicker('deliveryAddress')} disabled={readOnly || missingOrderContext} invalid={showDependentRequiredErrors && !hasDeliveryAddressValue} loading={workspace.documentHeaderLoadingState.deliveryAddress} onDetails={() => openDetails('delivery-address', workspace.draft.deliveryAddressGuid || workspace.selections.deliveryAddress?.guid)} />
    )}
    <FlatDateField
      label="Дата отгрузки"
      value={workspace.draft.deliveryDate || undefined}
      disabled={readOnly}
      invalid={showRequiredErrors && !workspace.draft.deliveryDate}
      minDate={today}
      maxDate={maxDate}
      onChange={(iso) => workspace.patchDraft({ deliveryDate: iso })}
    />
    <PaperTextInput
      ref={commentInputRef}
      mode="flat"
      placeholder="Комментарий"
      placeholderTextColor="#64748B"
      value={workspace.draft.comment || ''}
      onChangeText={(value) => workspace.patchDraft({ comment: value })}
      multiline
      scrollEnabled={false}
      dense
      editable={!readOnly && !commentFocusBlocked}
      onFocus={(event) => {
        if (commentFocusBlocked) {
          commentInputRef.current?.blur?.();
          Keyboard.dismiss();
          return;
        }
        commentFocusedRef.current = true;
        commentTargetRef.current = event.nativeEvent.target;
        onCommentFocus(event.nativeEvent.target);
      }}
      onBlur={() => {
        commentFocusedRef.current = false;
      }}
      onContentSizeChange={(event) => {
        const nextHeight = Math.max(58, Math.ceil(event.nativeEvent.contentSize.height));
        setCommentHeight((current) => (nextHeight > current + 2 ? nextHeight : current));
        if (commentFocusedRef.current && commentTargetRef.current) {
          onCommentFocus(commentTargetRef.current);
        }
      }}
      style={[styles.flatCommentInput, readOnly && styles.readOnlyFieldSurface, { height: commentHeight }]}
      contentStyle={[styles.flatCommentInputContent, readOnly && styles.readOnlyInputContent]}
      textColor={readOnly ? 'rgba(15, 23, 42, 0.62)' : '#0F172A'}
      underlineColor={readOnly ? 'rgba(203, 213, 225, 0.72)' : '#E2E8F0'}
      activeUnderlineColor={readOnly ? 'rgba(203, 213, 225, 0.72)' : '#94A3B8'}
    />
  </View>;
}, areHeaderSectionPropsEqual);

function areHeaderSectionPropsEqual(previous: any, next: any) {
  const a = previous.workspace;
  const b = next.workspace;
  return previous.activePicker === next.activePicker
    && previous.pickerVisible === next.pickerVisible
    && previous.openPicker === next.openPicker
    && previous.openDetails === next.openDetails
    && previous.onCommentFocus === next.onCommentFocus
    && previous.onResetHeaderPriceType === next.onResetHeaderPriceType
    && previous.onDownloadInvoice === next.onDownloadInvoice
    && previous.onShareInvoice === next.onShareInvoice
    && previous.onRequestInvoice === next.onRequestInvoice
    && previous.invoiceDownloadBusy === next.invoiceDownloadBusy
    && previous.invoiceShareBusy === next.invoiceShareBusy
    && previous.invoiceRequesting === next.invoiceRequesting
    && previous.invoiceRequestPending === next.invoiceRequestPending
    && previous.readOnlyPresentation === next.readOnlyPresentation
    && a.draft === b.draft
    && a.selections === b.selections
    && a.selectedOrder === b.selectedOrder
    && a.documentHeaderLoadingState === b.documentHeaderLoadingState
    && a.loadingDefaults === b.loadingDefaults
    && a.defaultsPending === b.defaultsPending
    && a.hasDebt === b.hasDebt
    && a.readOnly === b.readOnly
    && a.mutationLocked === b.mutationLocked
    && a.isHeaderPriceTypeCustom === b.isHeaderPriceTypeCustom
    && a.patchDraft === b.patchDraft;
}

function FlatDateField({
  label,
  value,
  disabled,
  invalid,
  minDate,
  maxDate,
  onChange,
}: {
  label: string;
  value?: string;
  disabled?: boolean;
  invalid?: boolean;
  minDate?: Date;
  maxDate?: Date;
  onChange: (iso: string) => void;
}) {
  return (
    <DateTimeInput
      value={value}
      includeTime={false}
      disabledPast
      minDate={minDate}
      maxDate={maxDate}
      allowClear={false}
      disabled={disabled}
      onChange={(iso) => onChange(iso)}
      renderTrigger={({ open, displayValue }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          disabled={disabled}
          onPress={open}
          style={({ pressed }) => [styles.flatField, disabled && styles.readOnlyFieldSurface, invalid && styles.flatFieldInvalid, pressed && !disabled && styles.flatPressed]}
        >
          <View style={styles.flatFieldIcon}>
            <MaterialCommunityIcons name="calendar-month-outline" size={20} color={disabled ? 'rgba(71, 85, 105, 0.48)' : '#475569'} />
          </View>
          <View style={styles.flatFieldTextWrap}>
            <Text style={[styles.flatFieldLabel, disabled && styles.readOnlyFieldLabel]}>{label}</Text>
            <Text style={[styles.flatFieldValue, disabled && styles.readOnlyFieldValue]} numberOfLines={1}>{displayValue || 'Выбрать'}</Text>
          </View>
          <View style={styles.flatFieldAction}>
            <MaterialCommunityIcons name="calendar" size={19} color={disabled ? 'rgba(71, 85, 105, 0.48)' : '#475569'} />
          </View>
        </Pressable>
      )}
    />
  );
}

function FlatDocumentField({
  label,
  value,
  helperText,
  icon,
  onPress,
  disabled,
  invalid,
  onDetails,
  detailsVisible,
  onReset,
  resetIcon,
  loading,
  danger,
  labelBadgeText,
  selected,
}: {
  label: string;
  value: string;
  helperText?: string | null;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  onPress: () => void;
  disabled?: boolean;
  invalid?: boolean;
  onDetails?: () => void;
  detailsVisible?: boolean;
  onReset?: () => void;
  resetIcon?: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  loading?: boolean;
  danger?: boolean;
  labelBadgeText?: string | null;
  selected?: boolean;
}) {
  const colors = useAppSurfaceTheme();
  const showDetailsAction = Boolean(detailsVisible && onDetails);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected, disabled: !!disabled && !showDetailsAction }}
      disabled={disabled && !showDetailsAction}
      onPress={() => {
        if (!disabled) onPress();
      }}
      style={({ pressed }) => [styles.flatField, selected && { backgroundColor: colors.soft }, disabled && styles.readOnlyFieldSurface, invalid && styles.flatFieldInvalid, pressed && !disabled && styles.flatPressed]}
    >
      <View style={styles.flatFieldIcon}>
        <MaterialCommunityIcons name={icon} size={20} color={disabled ? 'rgba(71, 85, 105, 0.48)' : '#475569'} />
      </View>
      <View style={styles.flatFieldTextWrap}>
        <View style={styles.flatFieldLabelRow}>
          <Text style={[styles.flatFieldLabel, disabled && styles.readOnlyFieldLabel, danger && styles.flatFieldDebtText]}>{label}</Text>
          {labelBadgeText ? <Text style={styles.flatFieldLabelDebtBadge}>{labelBadgeText}</Text> : null}
        </View>
        <Text style={[styles.flatFieldValue, disabled && styles.readOnlyFieldValue, danger && styles.flatFieldDebtText]} numberOfLines={2}>{value}</Text>
        {helperText ? (
          <Text style={[styles.flatFieldHelper, disabled && styles.readOnlyFieldLabel, danger && styles.flatFieldDebtText]} numberOfLines={2}>
            {helperText}
          </Text>
        ) : null}
      </View>
      {loading || onReset || showDetailsAction ? (
        <View style={styles.flatFieldActions}>
          {loading ? (
            <View style={styles.flatFieldAction}>
              <ActivityIndicator size={17} color="#2563EB" />
            </View>
          ) : null}
          {onReset ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Вернуть значение по умолчанию"
              disabled={disabled}
              onPress={(event) => {
                event.stopPropagation();
                onReset();
              }}
              hitSlop={8}
              style={({ pressed }) => [styles.flatFieldAction, pressed && !disabled && styles.flatPressed]}
            >
              <MaterialCommunityIcons name={resetIcon || 'refresh'} size={18} color={disabled ? 'rgba(37, 99, 235, 0.42)' : '#2563EB'} />
            </Pressable>
          ) : null}
          {showDetailsAction ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Открыть карточку: ${label}`}
              onPress={(event) => {
                event.stopPropagation();
                onDetails?.();
              }}
              hitSlop={8}
              style={({ pressed }) => [styles.flatFieldAction, pressed && styles.flatPressed]}
            >
              <MaterialCommunityIcons name="magnify" size={20} color="#2563EB" />
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}

function FlatSegmentedField({
  label,
  emptyLabel,
  value,
  choices,
  icon,
  disabled,
  loading,
  onChange,
}: {
  label: string;
  emptyLabel?: string;
  value?: string | null;
  choices: SegmentedChoice[];
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  disabled?: boolean;
  loading?: boolean;
  onChange: (value: string | null) => void;
}) {
  const unsupported = unsupportedChoiceValue(choices, value);
  const currentKey = choiceKey(value);

  return (
    <View style={[styles.flatSegmentedField, disabled && styles.readOnlyFieldSurface]}>
      <View style={styles.flatFieldIcon}>
        <MaterialCommunityIcons name={icon} size={20} color={disabled ? 'rgba(71, 85, 105, 0.48)' : '#475569'} />
      </View>
      <View style={styles.flatSegmentedContent}>
        <View style={styles.flatSegmentedHeader}>
          <Text style={[styles.flatFieldLabel, disabled && styles.readOnlyFieldLabel]}>{label}</Text>
        </View>
        <View style={styles.flatSegmentedControl}>
          {choices.map((choice, index) => {
            const selected = choiceKey(choice.value) === currentKey && !unsupported;
            return (
              <Pressable
                key={choiceKey(choice.value) || '__default__'}
                accessibilityRole="button"
                disabled={disabled}
                onPress={() => onChange(choice.value)}
                style={({ pressed }) => [
                  styles.flatSegmentedOption,
                  index === choices.length - 1 && styles.flatSegmentedOptionLast,
                  disabled && styles.flatSegmentedOptionDisabled,
                  selected && styles.flatSegmentedOptionActive,
                  selected && disabled && styles.flatSegmentedOptionActiveReadOnly,
                  pressed && !disabled && styles.flatPressed,
                ]}
              >
                <Text style={[styles.flatSegmentedOptionText, disabled && styles.readOnlyFieldValue, selected && styles.flatSegmentedOptionTextActive, selected && disabled && styles.flatSegmentedOptionTextActiveReadOnly]} numberOfLines={1}>
                  {choice.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {unsupported ? <Text style={styles.flatSegmentedUnsupported} numberOfLines={2}>Текущее из 1С: {unsupported}</Text> : null}
        {!value?.trim() && emptyLabel && !loading ? <Text style={styles.flatSegmentedUnsupported}>{emptyLabel}</Text> : null}
      </View>
      {loading ? (
        <View style={styles.flatFieldActions}>
          <View style={styles.flatFieldAction}>
            <ActivityIndicator size={17} color="#2563EB" />
          </View>
        </View>
      ) : null}
    </View>
  );
}

function DocumentActionsMenu({
  styles,
  workspace,
  actionsMenuOpen,
  setActionsMenuOpen,
  setInspectorOpen,
  onOpenDraftHistory,
  saveDraftFromMenu,
  onShareOrder,
  submitFromMenu,
  copyFromMenu,
  removeOrCancel,
  deleteDocumentFromMenu,
  invoiceCount,
  invoiceActionBusy,
  onDownloadInvoice,
  onShareInvoice,
  canRequestInvoice,
  invoiceRequestBusy,
  onRequestInvoice,
  compact = false,
}: {
  styles: any;
  workspace: any;
  actionsMenuOpen: boolean;
  setActionsMenuOpen: (open: boolean) => void;
  setInspectorOpen: (open: boolean) => void;
  onOpenDraftHistory?: () => void;
  saveDraftFromMenu: () => void;
  onShareOrder: () => void;
  submitFromMenu: () => void;
  copyFromMenu: () => void;
  removeOrCancel: () => void;
  deleteDocumentFromMenu: () => void;
  invoiceCount: number;
  invoiceActionBusy: boolean;
  onDownloadInvoice: () => void;
  onShareInvoice: () => void;
  canRequestInvoice: boolean;
  invoiceRequestBusy: boolean;
  onRequestInvoice: () => void;
  compact?: boolean;
}) {
  const hideSave = (workspace.selectedOrderQueued || workspace.selectedOrderSynced) && workspace.dirty;
  const status = workspace.selectedOrder?.status || '';
  const canDeleteLocal = workspace.draftMode || status === 'DRAFT' || status === 'QUEUED' || status === 'CANCELLED';
  const showStateAction = !(workspace.draftMode || status === 'DRAFT');
  const dangerIcon = workspace.selectedOrderQueued
    ? 'playlist-remove'
    : workspace.selectedOrder?.status === 'CANCELLED'
      ? 'backup-restore'
      : 'close-circle-outline';
  const dangerTitle = workspace.selectedOrderQueued
    ? 'Снять с очереди'
    : workspace.selectedOrder?.status === 'CANCELLED'
      ? 'Восстановить'
      : 'Отменить заказ';
  return (
    <Menu
      visible={actionsMenuOpen}
      onDismiss={() => setActionsMenuOpen(false)}
      anchor={(
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Действия с заказом"
          onPress={() => setActionsMenuOpen(true)}
          style={({ pressed }) => [
            compact ? styles.documentHeaderTopMoreButton : styles.documentHeaderMoreButton,
            pressed && styles.flatPressed,
          ]}
        >
          <MaterialCommunityIcons name="dots-horizontal" size={compact ? 18 : 22} color="#0F172A" />
        </Pressable>
      )}
      contentStyle={styles.mobileMenuPaper}
    >
      {!hideSave ? (
        <Menu.Item leadingIcon="content-save-outline" title={workspace.saving ? 'Сохраняю...' : 'Сохранить'} onPress={saveDraftFromMenu} disabled={workspace.readOnly || workspace.mutationLocked || !workspace.validation.canSave} />
      ) : null}
      <Menu.Item leadingIcon="cloud-upload-outline" title={workspace.submitting ? 'Отправляю...' : 'Отправить в 1С'} onPress={submitFromMenu} disabled={workspace.readOnly || workspace.mutationLocked || !workspace.canSubmitOrder} />
      <Menu.Item leadingIcon="share-variant-outline" title="Поделиться с клиентом" onPress={onShareOrder} disabled={workspace.mutationLocked} />
      <Menu.Item leadingIcon="content-copy" title={workspace.copying ? 'Копирую...' : 'Копировать'} onPress={copyFromMenu} disabled={workspace.mutationLocked || !workspace.hasEditableDocument} />
      {invoiceCount > 0 ? (
        <>
          <Menu.Item leadingIcon="download-outline" title="Скачать счёт" onPress={onDownloadInvoice} disabled={invoiceActionBusy} />
          <Menu.Item leadingIcon="share-variant-outline" title="Поделиться счётом" onPress={onShareInvoice} disabled={invoiceActionBusy} />
        </>
      ) : canRequestInvoice ? (
        <Menu.Item
          leadingIcon="file-download-outline"
          title={invoiceRequestBusy ? 'Счёт формируется...' : 'Запросить счёт'}
          onPress={onRequestInvoice}
          disabled={invoiceRequestBusy}
        />
      ) : null}
      {canDeleteLocal ? (
        <Menu.Item leadingIcon="trash-can-outline" title="Удалить документ" disabled={workspace.mutationLocked} onPress={deleteDocumentFromMenu} />
      ) : null}
      <Menu.Item leadingIcon="information-outline" title="Инспектор" onPress={() => { setActionsMenuOpen(false); setInspectorOpen(true); }} />
      {onOpenDraftHistory ? <Menu.Item leadingIcon="history" title="Неотправленные правки" onPress={onOpenDraftHistory} /> : null}
      {showStateAction ? (
        <Menu.Item leadingIcon={dangerIcon} title={dangerTitle} disabled={workspace.mutationLocked} onPress={() => { setActionsMenuOpen(false); removeOrCancel(); }} />
      ) : null}
    </Menu>
  );
}

function DocumentHeaderTitleSlot({
  styles,
  loading = false,
  documentNumber,
  onCopyLink,
  copyingLink,
  copyLinkDisabled,
  status,
  statusText,
  queuePosition,
  queuedAt,
  exportAttempts,
  lastExportError,
  last1cError,
  syncState,
  visible,
  onOpen,
  onClose,
}: {
  styles: any;
  loading?: boolean;
  documentNumber: string;
  onCopyLink: () => void;
  copyingLink: boolean;
  copyLinkDisabled: boolean;
  status: string;
  statusText: string;
  queuePosition?: number | null;
  queuedAt?: string | null;
  exportAttempts?: number | null;
  lastExportError?: string | null;
  last1cError?: string | null;
  syncState?: string | null;
  visible: boolean;
  onOpen: () => void;
  onClose: () => void;
}) {
  if (loading) {
    return (
      <View style={styles.documentTopTitleRow} accessibilityLabel="Загрузка документа">
        <View style={styles.documentTopStatusSkeleton} />
        <View style={styles.documentTopNumberSkeleton} />
      </View>
    );
  }

  const statusIcon = orderStatusIcon(status);
  const position = Number(queuePosition || 0);
  const queueError = lastExportError || last1cError || null;
  const queueDetails = [
    position > 0 ? `В очереди: ${position}` : null,
    queuedAt ? `Поставлен: ${formatDateTime(queuedAt)}` : null,
    exportAttempts ? `Попыток отправки: ${exportAttempts}` : null,
    syncState ? `Синхронизация: ${syncState}` : null,
  ].filter(Boolean);

  return (
    <View style={styles.documentTopTitleRow}>
      <Menu
        visible={visible}
        onDismiss={onClose}
        anchor={(
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Статус документа: ${statusText}`}
            onPress={onOpen}
            style={({ pressed }) => [
              styles.documentTopStatusButton,
              pressed && styles.flatPressed,
            ]}
          >
            <MaterialCommunityIcons name={statusIcon.name as any} size={21} color={statusIcon.color} />
            {position > 0 ? (
              <View style={styles.documentTopQueueBadge}>
                <Text style={styles.documentTopQueueBadgeText}>{position > 99 ? '99+' : position}</Text>
              </View>
            ) : null}
          </Pressable>
        )}
        contentStyle={styles.documentStatusMenuPaper}
      >
        <Menu.Item
          leadingIcon={statusIcon.name as any}
          title={statusText}
          onPress={onClose}
          titleStyle={[styles.documentStatusMenuText, { color: statusIcon.color }]}
        />
        {queueDetails.map((title) => (
          <Menu.Item
            key={title}
            leadingIcon="format-list-numbered"
            title={title}
            onPress={onClose}
            titleStyle={styles.documentStatusMenuText}
          />
        ))}
        {queueError ? (
          <Menu.Item
            leadingIcon="alert-circle-outline"
            title={normalizeClientOrderUserErrorMessage(queueError)}
            onPress={onClose}
            titleStyle={[styles.documentStatusMenuText, styles.documentStatusMenuErrorText]}
          />
        ) : null}
      </Menu>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${documentNumber}. Поделиться с клиентом`}
        accessibilityState={{ busy: copyingLink, disabled: copyLinkDisabled || copyingLink }}
        disabled={copyLinkDisabled || copyingLink}
        onPress={onCopyLink}
        style={({ pressed }) => [{ flex: 1, minWidth: 0, minHeight: 40, justifyContent: 'center' }, pressed && styles.flatPressed]}
      >
        <Text style={[styles.documentTopTitle, { flex: 0 }]} numberOfLines={1} ellipsizeMode="tail">{copyingLink ? 'Копирую ссылку…' : documentNumber}</Text>
      </Pressable>
    </View>
  );
}

function DocumentHeaderSlot({
  styles,
  error,
  onDismissError,
  onReview,
  reviewing,
  reviewLabel,
  itemsCount,
  section,
  setSection,
  pagerProgress,
  loading = false,
  hasHeaderErrors,
  hasItemsErrors,
}: {
  styles: any;
  error: string | null;
  onDismissError?: () => void;
  onReview?: () => void;
  reviewing?: boolean;
  reviewLabel?: string;
  itemsCount: number;
  section: EditorSection;
  setSection: (section: EditorSection) => void;
  pagerProgress: Animated.AnimatedAddition<number>;
  loading?: boolean;
  hasHeaderErrors?: boolean;
  hasItemsErrors?: boolean;
}) {
  const colors = useAppSurfaceTheme();
  const tabs = [
    { key: 'header', label: 'Шапка', icon: 'clipboard-text-outline', hasErrors: hasHeaderErrors },
    { key: 'items', label: 'Товары', icon: 'cube-outline', hasErrors: hasItemsErrors },
  ] as const;
  return (
    <View style={styles.documentHeaderSlot}>
      {!loading && error ? (
        <View accessibilityLiveRegion="polite" style={[styles.documentErrorBanner, { backgroundColor: withColorOpacity(colors.danger, 0.10) }]}>
          <MaterialCommunityIcons name="alert-circle-outline" size={18} color={colors.danger} />
          <Text selectable style={[styles.documentErrorBannerText, { color: colors.danger }]}>
            {normalizeClientOrderUserErrorMessage(error, 'Не удалось выполнить действие')}
          </Text>
          {onDismissError ? <Pressable
            accessibilityRole="button"
            accessibilityLabel="Закрыть сообщение об ошибке"
            hitSlop={6}
            onPress={onDismissError}
            style={({ pressed }) => [styles.documentErrorDismissButton, pressed && styles.flatPressed]}
          >
            <MaterialCommunityIcons name="close" size={18} color={colors.danger} />
          </Pressable> : null}
        </View>
      ) : null}
      {!loading && error && onReview ? (
        <PaperButton compact disabled={reviewing} loading={reviewing} onPress={onReview}>
          {reviewLabel || 'Проверить и отправить изменения'}
        </PaperButton>
      ) : null}
      <OrderDocumentSegmentedTrack
        accessibilityRole="tablist"
        count={tabs.length}
        selectedIndex={section === 'items' ? 1 : 0}
        pagerProgress={pagerProgress}
        style={styles.documentTabsRow}
      >
        {tabs.map(tab => {
          const selected = section === tab.key;
          const itemsTab = tab.key === 'items';
          const color = !loading && tab.hasErrors ? colors.danger : selected ? colors.accentText : colors.muted;
          return (
            <Pressable key={tab.key} accessibilityRole="tab"
              accessibilityLabel={itemsTab && !loading ? `${tab.label}, ${itemsCount} поз.` : tab.label}
              accessibilityState={{ selected }} onPress={() => setSection(tab.key)}
              style={({ pressed }) => [styles.documentTab, pressed && styles.flatPressed]}>
              <MaterialCommunityIcons name={tab.icon} size={16} color={color} />
              <Text numberOfLines={1} style={[styles.documentTabText, { color }]}>{tab.label}</Text>
              {itemsTab && (loading
                ? <View style={[styles.documentTabCountSkeleton, { backgroundColor: colors.line }]} />
                : (
                  <View style={[styles.documentTabCountBadge, { backgroundColor: colors.background }]}>
                    <Text numberOfLines={1} style={[styles.documentTabCountText, { color }]}>{itemsCount}</Text>
                  </View>
                ))}
            </Pressable>
          );
        })}
      </OrderDocumentSegmentedTrack>
    </View>
  );
}

function ItemsToolbar({
  workspace,
  itemsSearch,
  setItemsSearch,
  searchFocused,
  onSearchFocus,
  onSearchBlur,
  searchResults,
  searchLoading,
  searchLoadingMore,
  searchHasMore,
  searchError,
  onSelectSearchResult,
  onLoadMoreSearchResults,
  openPicker,
  onClearItems,
  embedded = false,
}: {
  workspace: any;
  itemsSearch: string;
  setItemsSearch: (value: string) => void;
  searchFocused: boolean;
  onSearchFocus: () => void;
  onSearchBlur: () => void;
  searchResults: ClientOrderProduct[];
  searchLoading: boolean;
  searchLoadingMore: boolean;
  searchHasMore: boolean;
  searchError: string | null;
  onSelectSearchResult: (product: ClientOrderProduct) => void;
  onLoadMoreSearchResults: () => void;
  openPicker: (kind: PickerKind, lineKey?: string) => void;
  onClearItems: () => void;
  embedded?: boolean;
}) {
  const hasSearch = !!itemsSearch.trim();
  const showSearchResults = hasSearch && searchFocused;
  const renderInlineResults = !embedded && showSearchResults;
  const missingOrderContext = !workspace.draft.organizationGuid || !workspace.draft.counterpartyGuid;
  const handleSearchChange = React.useCallback((value: string) => {
    if (missingOrderContext) return;
    setItemsSearch(value);
    if (value.trim()) onSearchFocus();
  }, [missingOrderContext, onSearchFocus, setItemsSearch]);

  return <View style={embedded ? styles.itemsToolbarHeaderWrap : styles.itemsToolbarWrap}>
    <View style={styles.itemsFlatToolbar}>
      <CompactSearchbar
        style={styles.itemsSearchFlat}
        inputStyle={styles.itemsSearchFlatInput}
        value={itemsSearch}
        onChangeText={handleSearchChange}
        placeholder="Поиск товара"
        onFocus={missingOrderContext ? undefined : onSearchFocus}
        onBlur={onSearchBlur}
        editable={!missingOrderContext}
        loading={searchLoading}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Добавить товар"
        disabled={missingOrderContext}
        onPress={() => openPicker('product')}
        style={({ pressed }) => [styles.itemsToolbarButton, styles.itemsToolbarButtonSuccess, missingOrderContext && styles.disabled, pressed && !missingOrderContext && styles.flatPressed]}
      >
        <MaterialCommunityIcons name="plus" size={18} color="#FFFFFF" />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Очистить товары"
        disabled={!workspace.draft.items.length}
        onPress={onClearItems}
        style={({ pressed }) => [styles.itemsToolbarButton, styles.itemsToolbarButtonDanger, !workspace.draft.items.length && styles.disabled, pressed && styles.flatPressed]}
      >
        <MaterialCommunityIcons name="trash-can-outline" size={17} color="#FFFFFF" />
      </Pressable>
    </View>
    {renderInlineResults ? (
      <View style={styles.itemsSearchResults}>
        <ScrollView
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
          style={styles.itemsSearchResultsScroll}
          onScroll={(event) => {
            const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
            if (layoutMeasurement.height + contentOffset.y >= contentSize.height - 48) onLoadMoreSearchResults();
          }}
          scrollEventThrottle={16}
        >
          {searchError ? <Text style={styles.itemsSearchErrorText}>{searchError}</Text> : null}
          {!searchLoading && !searchError && searchResults.map((product) => {
            const disabled = workspace.draft.items.some((line: any) => line.productGuid === product.guid);
            return (
              <Pressable
                key={product.guid}
                accessibilityRole="button"
                disabled={disabled}
                onPress={() => onSelectSearchResult(product)}
                style={({ pressed }) => [styles.itemsSearchResultRow, disabled && styles.disabled, pressed && styles.flatPressed]}
              >
                <InlineProductSearchThumb styles={styles} item={product} selected={disabled} />
                <View style={styles.itemsSearchResultTextWrap}>
                  <Text style={styles.itemsSearchResultTitle} numberOfLines={1}>{product.name || getPickerItemTitle(product)}</Text>
                  <ProductPickerMetadata
                    styles={styles}
                    item={product}
                    hasPriceType={!!workspace.draft.priceTypeGuid}
                    hasWarehouse={!!workspace.draft.warehouseGuid}
                    compact
                  />
                </View>
              </Pressable>
            );
          })}
          {!searchLoading && !searchError && !searchResults.length ? <Text style={styles.itemsSearchStateText}>Товары не найдены.</Text> : null}
          {searchLoadingMore ? (
            <View style={styles.itemsSearchStateRow}>
              <ActivityIndicator size={12} color="#2563EB" />
              <Text style={styles.itemsSearchStateText}>Загружаю ещё...</Text>
            </View>
          ) : null}
          {!searchLoading && !searchLoadingMore && searchHasMore ? <View style={styles.itemsSearchLoadMoreSpacer} /> : null}
        </ScrollView>
      </View>
    ) : null}
  </View>;
}

function ItemsSearchResultsOverlay({
  styles,
  visible,
  topOffset,
  sideOffset,
  workspace,
  searchResults,
  searchLoading,
  searchLoadingMore,
  searchHasMore,
  searchError,
  onSelectSearchResult,
  onLoadMoreSearchResults,
  onDismiss,
}: {
  styles: any;
  visible: boolean;
  topOffset: number;
  sideOffset: number;
  workspace: any;
  searchResults: ClientOrderProduct[];
  searchLoading: boolean;
  searchLoadingMore: boolean;
  searchHasMore: boolean;
  searchError: string | null;
  onSelectSearchResult: (product: ClientOrderProduct) => void;
  onLoadMoreSearchResults: () => void;
  onDismiss: () => void;
}) {
  if (!visible) return null;
  return (
    <Portal>
      <View style={StyleSheet.absoluteFill}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Закрыть поиск товаров"
          onPress={onDismiss}
          style={StyleSheet.absoluteFill}
        />
        <View style={[styles.itemsSearchResultsPortal, { top: topOffset, left: sideOffset, right: sideOffset }]}>
          <ScrollView
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            style={styles.itemsSearchResultsScroll}
            onScroll={(event) => {
              const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
              if (layoutMeasurement.height + contentOffset.y >= contentSize.height - 48) onLoadMoreSearchResults();
            }}
            scrollEventThrottle={16}
          >
            {searchError ? <Text style={styles.itemsSearchErrorText}>{searchError}</Text> : null}
            {!searchLoading && !searchError && searchResults.map((product) => {
              const disabled = workspace.draft.items.some((line: any) => line.productGuid === product.guid);
              return (
                <Pressable
                  key={product.guid}
                  accessibilityRole="button"
                  disabled={disabled}
                  onPress={() => onSelectSearchResult(product)}
                  style={({ pressed }) => [styles.itemsSearchResultRow, disabled && styles.disabled, pressed && styles.flatPressed]}
                >
                  <InlineProductSearchThumb styles={styles} item={product} selected={disabled} />
                  <View style={styles.itemsSearchResultTextWrap}>
                    <Text style={styles.itemsSearchResultTitle} numberOfLines={1}>{product.name || getPickerItemTitle(product)}</Text>
                    <ProductPickerMetadata
                      styles={styles}
                      item={product}
                      hasPriceType={!!workspace.draft.priceTypeGuid}
                      hasWarehouse={!!workspace.draft.warehouseGuid}
                      compact
                    />
                  </View>
                </Pressable>
              );
            })}
            {!searchLoading && !searchError && !searchResults.length ? <Text style={styles.itemsSearchStateText}>Товары не найдены.</Text> : null}
            {searchLoadingMore ? (
              <View style={styles.itemsSearchStateRow}>
                <ActivityIndicator size={12} color="#2563EB" />
                <Text style={styles.itemsSearchStateText}>Загружаю ещё...</Text>
              </View>
            ) : null}
            {!searchLoading && !searchLoadingMore && searchHasMore ? <View style={styles.itemsSearchLoadMoreSpacer} /> : null}
          </ScrollView>
        </View>
      </View>
    </Portal>
  );
}

function InlineProductSearchThumb({
  styles,
  item,
  selected,
}: {
  styles: any;
  item: ClientOrderProduct;
  selected: boolean;
}) {
  return (
    <View style={styles.itemsSearchResultThumbWrap}>
      <ProductThumb
        item={item}
        style={styles.itemsSearchResultThumb}
        iconSize={18}
        iconColor="#2563EB"
      />
      <View style={[styles.itemsSearchResultThumbBadge, selected ? styles.itemsSearchResultThumbBadgeSelected : styles.itemsSearchResultThumbBadgeAdd]}>
        <MaterialCommunityIcons name={selected ? 'check' : 'plus'} size={10} color="#FFFFFF" />
      </View>
    </View>
  );
}

function ProductPickerFullscreenPanel({
  styles,
  visible,
  topInset,
  bottomInset,
  onClose,
  search,
  onSearchChange,
  searchInputRef,
  listRef,
  loading,
  appendLoading,
  hasLoadedOnce,
  loadError,
  onRetryProducts,
  onReviewOrderContext,
  inStockOnly,
  onToggleInStockOnly,
  purchasedOnly,
  onTogglePurchasedOnly,
  purchaseHistoryReady,
  purchaseDates,
  historyNotice,
  onRetryHistory,
  items,
  selectedProducts,
  orderItems,
  hasOrderContext,
  hasPriceType,
  hasWarehouse,
  offlineDataSyncedAt,
  online,
  onPressProduct,
  onLongPressProduct,
  onChangeQuantity,
  mutationLocked,
  onOpenImages,
  onScroll,
  onMomentumScrollEnd,
  onLayout,
  onContentSizeChange,
  onEndReached,
  onScrollBeginDrag,
  selectedCount,
  transferring,
  onTransfer,
  onClearSelection,
}: {
  styles: any;
  visible: boolean;
  topInset: number;
  bottomInset: number;
  onClose: () => void | false;
  search: string;
  onSearchChange: (value: string) => void;
  searchInputRef: React.Ref<any>;
  listRef: React.Ref<any>;
  loading: boolean;
  appendLoading: boolean;
  hasLoadedOnce: boolean;
  loadError: ProductPickerReadError | null;
  onRetryProducts: () => void;
  onReviewOrderContext: () => void;
  inStockOnly: boolean;
  onToggleInStockOnly: () => void;
  purchasedOnly: boolean;
  onTogglePurchasedOnly: () => void;
  purchaseHistoryReady: boolean;
  purchaseDates: ReadonlyMap<string, string>;
  historyNotice: string | null;
  onRetryHistory?: () => void;
  items: ClientOrderProduct[];
  selectedProducts: ReadonlyMap<string, ClientOrderProduct | null>;
  orderItems: DraftItem[];
  hasOrderContext: boolean;
  hasPriceType: boolean;
  hasWarehouse: boolean;
  offlineDataSyncedAt: string | null;
  online: boolean;
  onPressProduct: (item: ClientOrderProduct) => void;
  onLongPressProduct: (item: ClientOrderProduct) => void;
  onChangeQuantity: (item: ClientOrderProduct, change: ProductQuantityChange) => void;
  mutationLocked: boolean;
  onOpenImages: (item: ClientOrderProduct) => void;
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onMomentumScrollEnd: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onLayout: (event: LayoutChangeEvent) => void;
  onContentSizeChange: (width: number, height: number) => void;
  onEndReached: () => void;
  onScrollBeginDrag: () => void;
  selectedCount: number;
  transferring: boolean;
  onTransfer: () => void;
  onClearSelection: () => void;
}) {
  // Keep row callbacks stable while the draft and its totals update in the background.
  const rowActions = React.useRef({ onPressProduct, onLongPressProduct, onOpenImages });
  React.useLayoutEffect(() => { rowActions.current = { onPressProduct, onLongPressProduct, onOpenImages }; }, [onPressProduct, onLongPressProduct, onOpenImages]);
  const openProduct = React.useCallback((item: ClientOrderProduct) => rowActions.current.onPressProduct(item), []);
  const longPressProduct = React.useCallback((item: ClientOrderProduct) => rowActions.current.onLongPressProduct(item), []);
  const renderThumbnail = React.useCallback((item: ClientOrderProduct) => (
    <ProductThumb item={item} style={styles.productPickerQuantityThumb} iconSize={24} onPress={() => rowActions.current.onOpenImages(item)} />
  ), [styles]);
  const quantities = React.useMemo(() => indexPickerBaseQuantities(orderItems), [orderItems]);
  const pricesPaused = React.useMemo(() => items.some(item => item.freshness?.refreshPaused), [items]);
  const hasSearch = !!search.trim();
  const isResetLoading = loading && !appendLoading;
  const showInitialLoader = isResetLoading && hasOrderContext && !hasLoadedOnce && !items.length && !hasSearch;
  const showSearchLoader = isResetLoading && hasOrderContext && !showInitialLoader;
  const showFooterLoader = appendLoading && !!items.length;
  const keyExtractor = React.useCallback((item: ClientOrderProduct, index: number) => item.guid || item.code || item.name || `product-${index}`, []);
  const renderProductItem = React.useCallback(({ item }: { item: ClientOrderProduct }) => (
    <ProductPickerRow
      item={item}
      selected={!!item.guid && selectedProducts.has(item.guid)}
      disabled={mutationLocked || !hasOrderContext}
      baseQuantity={quantities.get(item.guid) ?? 0}
      lastPurchasedDate={purchaseDates.get(String(item.guid).toLowerCase()) ?? null}
      hasPriceType={hasPriceType}
      hasWarehouse={hasWarehouse}
      onOpen={openProduct}
      onLongPress={longPressProduct}
      onChangeQuantity={onChangeQuantity}
      renderThumbnail={renderThumbnail}
    />
  ), [
    hasPriceType,
    hasWarehouse,
    longPressProduct,
    renderThumbnail,
    openProduct,
    quantities,
    mutationLocked,
    hasOrderContext,
    onChangeQuantity,
    selectedProducts,
    purchaseDates,
  ]);
  const listHeader = React.useMemo(() => (
    <>
      {!hasOrderContext ? <InfoText styles={styles} text="Сначала выберите организацию и контрагента." /> : null}
      <OfflineProductDataNote online={online} syncedAt={offlineDataSyncedAt} />
      {hasOrderContext && historyNotice ? <Text style={{ color: '#64748B', fontSize: 11, paddingHorizontal: 14, paddingVertical: 4 }}>{historyNotice}</Text> : null}
      {hasOrderContext && onRetryHistory ? <PaperButton compact icon="refresh" onPress={onRetryHistory}>Повторить загрузку истории</PaperButton> : null}
      {pricesPaused ? <PaperButton compact icon="refresh" onPress={onRetryProducts}>Цены ещё не уточнены. Повторить</PaperButton> : null}
      {loadError ? (
        <View>
          <InfoText styles={styles} text={loadError.message} />
          {loadError.kind === 'forbidden'
            ? <PaperButton compact icon="clipboard-text-outline" onPress={onReviewOrderContext}>Проверить шапку заказа</PaperButton>
            : <PaperButton compact icon="refresh" onPress={onRetryProducts}>Повторить загрузку</PaperButton>}
        </View>
      ) : null}
      {showInitialLoader ? (
        <View style={styles.productPickerInitialLoader}>
          <ActivityIndicator size="large" color="#2563EB" />
        </View>
      ) : null}
    </>
  ), [hasOrderContext, offlineDataSyncedAt, online, showInitialLoader, styles, historyNotice, onRetryHistory, loadError, onRetryProducts, onReviewOrderContext, pricesPaused]);
  const listEmpty = React.useMemo(() => {
    if (isResetLoading || !hasOrderContext || loadError || (purchasedOnly && !purchaseHistoryReady)) return null;
    return <Text style={styles.filtersLookupEmpty}>Ничего не найдено.</Text>;
  }, [hasOrderContext, isResetLoading, styles, loadError, purchasedOnly, purchaseHistoryReady]);
  const listFooter = React.useMemo(() => {
    if (!showFooterLoader) return null;
    return (
      <View style={styles.filtersLookupStateRow}>
        <ActivityIndicator size="small" color="#2563EB" />
      </View>
    );
  }, [showFooterLoader, styles]);
  const filters = React.useMemo<SearchPickerFilter[]>(() => ([
    {
      key: 'in-stock',
      iconOnly: true,
      label: 'С остатками',
      icon: 'warehouse',
      selectedIcon: 'warehouse',
      selected: inStockOnly,
      onPress: onToggleInStockOnly,
      accessibilityLabel: 'Показывать только товары с остатком',
      tone: 'success',
    },
    {
      key: 'purchased', label: 'Клиент уже брал', iconOnly: true,
      icon: 'history', selectedIcon: 'history', selected: purchasedOnly,
      disabled: !hasOrderContext || (!purchaseHistoryReady && !purchasedOnly),
      onPress: onTogglePurchasedOnly, accessibilityLabel: 'Только товары, которые клиент уже брал',
    },
  ]), [inStockOnly, onToggleInStockOnly, purchasedOnly, onTogglePurchasedOnly, purchaseHistoryReady, hasOrderContext]);
  const showSelectionFooter = selectedCount > 0;
  const listContentStyle = React.useMemo(() => [
    styles.pickerListContent,
    { paddingBottom: Math.max(bottomInset, 10) + (showSelectionFooter ? 92 : 22) },
  ], [bottomInset, showSelectionFooter, styles]);
  const footer = selectedCount > 0 ? (
    <Surface mode="flat" style={[styles.filtersFullscreenFooter, { paddingBottom: Math.max(bottomInset, 10) + 8 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Очистить подборку"
        onPress={onClearSelection}
        style={({ pressed }) => [styles.productPickerClearSelectionButton, pressed && styles.flatPressed]}
      >
        <MaterialCommunityIcons name="trash-can-outline" size={20} color="#B91C1C" />
      </Pressable>
      <PaperButton
        mode="contained"
        onPress={onTransfer}
        loading={transferring}
        disabled={transferring || mutationLocked || !hasOrderContext}
        buttonColor="#2563EB"
        textColor="#FFFFFF"
        icon="arrow-down-circle-outline"
        style={styles.filtersFullscreenFooterButton}
        labelStyle={styles.filtersFullscreenFooterLabel}
        contentStyle={styles.filtersFullscreenFooterContent}
      >
        {formatProductTransferLabel(selectedCount)}
      </PaperButton>
    </Surface>
  ) : null;
  if (!visible) return null;

  return (
    <SearchPickerScreen<ClientOrderProduct>
      visible
      pickerKey="product"
      topInset={topInset}
      title="Подбор товаров"
      titleIcon="cube-outline"
      onClose={onClose}
      search={search}
      onSearchChange={onSearchChange}
      searchPlaceholder="Поиск товара"
      searchAccessibilityLabel="Поиск товара"
      searchInputRef={searchInputRef}
      autoFocus={hasOrderContext}
      searchLoading={showSearchLoader}
      filters={filters}
      data={items}
      keyExtractor={keyExtractor}
      renderItem={renderProductItem}
      listRef={listRef}
      listStyle={styles.productPickerFullscreenList}
      contentContainerStyle={listContentStyle}
      ListHeaderComponent={listHeader}
      ListEmptyComponent={listEmpty}
      ListFooterComponent={listFooter}
      onScroll={onScroll}
      onMomentumScrollEnd={onMomentumScrollEnd}
      onLayout={onLayout}
      onContentSizeChange={onContentSizeChange}
      onScrollBeginDrag={onScrollBeginDrag}
      onEndReached={onEndReached}
      listProps={{ nestedScrollEnabled: true }}
      footer={footer}
    />
  );
}

function DocumentBottomBar({
  styles,
  workspace,
  section,
  pagerProgress,
  safeBottom,
  layout,
  wide = false,
  pendingSelectionCount,
  onAddProduct,
  onSave,
  onSubmit,
}: {
  styles: any;
  workspace: any;
  section: EditorSection;
  pagerProgress: Animated.AnimatedAddition<number>;
  safeBottom: number;
  layout: ClientOrdersDocumentBottomBarLayout;
  wide?: boolean;
  pendingSelectionCount: number;
  onAddProduct: () => void;
  onSave: () => void;
  onSubmit: () => void;
}) {
  const colors = useAppSurfaceTheme();
  const compact = !wide && layout === 'compact';
  const stacked = !wide && layout === 'stacked';
  const has1cDocument = !!workspace.selectedOrder?.number1c;
  const shouldRetry1cError = !!workspace.selectedOrderHas1cError && !workspace.dirty;
  const busy = !!workspace.saving || !!workspace.submitting;
  const saveDisabled = workspace.readOnly || workspace.mutationLocked || busy || !workspace.validation.canSave;
  const submitDisabled = workspace.readOnly || workspace.mutationLocked || busy || !workspace.canSubmitOrder;
  const sendColor = submitDisabled && !workspace.submitting ? colors.muted : (colors.dark ? colors.background : colors.surface);
  const showProductPickerButton = !workspace.readOnly && !workspace.mutationLocked;
  const productPickerOpacity = pagerProgress.interpolate({
    inputRange: [0, 0.12, 0.65, 1],
    outputRange: [0, 0.2, 1, 1],
    extrapolate: 'clamp',
  });
  const productPickerTranslateY = pagerProgress.interpolate({
    inputRange: [0, 0.65, 1],
    outputRange: [50, 0, 0],
    extrapolate: 'clamp',
  });
  const currency = workspace.draft.currency;
  const awaitingPrice = (workspace.pendingItemPriceKeys?.size ?? 0) > 0;
  const missingPrice = !workspace.readOnly && workspace.draft.items.some((item: DraftItem) =>
    !isCancelledDraftItem(item) && getEffectiveBasePrice(item) == null);
  const profitAvailable = !!workspace.localProfitAvailable && !missingPrice;
  const profitLoading = (!!workspace.loadingReceiptPrices || !!workspace.pendingItemMetadataKeys?.size)
    && workspace.draft.items.some((item: DraftItem) => !isCancelledDraftItem(item));
  const profitValue = profitAvailable
    ? formatMoney(workspace.localProfit, currency)
    : '-';
  const markupPercent = profitAvailable && workspace.localMarkupPercent != null && Number.isFinite(workspace.localMarkupPercent)
    ? workspace.localMarkupPercent
    : null;
  const profitFigure = profitAvailable ? formatOrderProfitFigure(workspace.localProfit, currency, markupPercent) : null;
  const profitColor = missingPrice ? colors.muted : !profitAvailable ? colors.accentText
    : workspace.localProfit < 0 ? colors.danger : colors.green;
  const metrics = [
    {
      key: 'weight',
      label: 'Вес',
      value: formatOrderWeight(workspace.localWeight),
      icon: 'weight-kilogram' as const,
      color: colors.text,
      loading: false,
      description: 'Расчетный вес активных строк: количество умножается на вес выбранной упаковки или базовой единицы из 1С.',
    },
    {
      key: 'total',
      label: 'Сумма',
      value: missingPrice ? '—' : formatMoney(workspace.localTotal, currency),
      icon: 'cash-multiple' as const,
      color: colors.accentText,
      loading: awaitingPrice,
      description: missingPrice ? 'Для расчёта суммы нужна цена каждой позиции.' : 'Итоговая сумма по активным строкам заказа с учетом скидок.',
    },
    {
      key: 'profit',
      label: 'Прибыль',
      figure: profitFigure,
      value: missingPrice ? '—' : profitAvailable ? profitValue : 'Рассчитать',
      icon: 'chart-line' as const,
      color: profitColor,
      loading: awaitingPrice || (!profitAvailable && profitLoading),
      action: !missingPrice && !profitAvailable && !profitLoading ? workspace.refreshDocumentProfit : undefined,
      description: missingPrice ? 'Для расчёта прибыли нужна цена продажи каждой позиции.' : profitAvailable
        ? 'Прибыль рассчитана по активным строкам с известной ценой поступления. Процент — наценка к себестоимости. Строки без себестоимости пропущены.'
        : 'Прибыль появится после получения хотя бы одной цены поступления.',
    },
  ];

  return (
    <View pointerEvents="box-none" style={[styles.documentBottomBar, wide && styles.documentBottomBarWide, { paddingBottom: Math.max(safeBottom, 8) + 2 }]}>
      {showProductPickerButton ? (
        <Animated.View
          pointerEvents={section === 'items' ? 'auto' : 'none'}
          accessibilityElementsHidden={section !== 'items'}
          importantForAccessibility={section === 'items' ? 'auto' : 'no-hide-descendants'}
          style={[
            styles.documentBottomProductPickerWrap,
            { opacity: productPickerOpacity, transform: [{ translateY: productPickerTranslateY }] },
          ]}
        >
          <View style={[styles.documentBottomProductPickerContent, wide && styles.documentBottomFullWidth]}>
            <AppListPanelActionButton text={pendingSelectionCount ? `Подбор товаров · выбрано ${pendingSelectionCount}` : 'Подбор товаров'} onPress={onAddProduct} />
          </View>
        </Animated.View>
      ) : null}
      <View style={[
        styles.documentBottomTray,
        wide && [styles.documentTrayWide, { borderColor: colors.line }],
        { backgroundColor: colors.surface, shadowColor: colors.dark ? '#000000' : colors.muted },
      ]}>
        <View style={[
          styles.documentBottomContent,
          wide && styles.documentContentWide,
          compact && styles.documentBottomContentCompact,
          stacked && styles.documentBottomContentStacked,
        ]}>
          <View style={[styles.documentBottomInfo, stacked && styles.documentBottomInfoStacked]}>
            <View style={[styles.documentBottomMetricsGrid, wide && styles.documentBottomMetricsGridWide]}>
              {metrics.map((metric) => (
                <Pressable
                  key={metric.key}
                  accessibilityRole="button"
                  accessibilityLabel={metric.loading
                    ? `${metric.label}: загрузка`
                    : `${metric.label}: ${metric.value}${metric.figure?.markupText ? `, наценка ${metric.figure.markupText}` : ''}`}
                  accessibilityState={{ busy: metric.loading, disabled: metric.loading }}
                  disabled={metric.loading}
                  onPress={() => metric.action ? void metric.action() : Alert.alert(metric.label, metric.description)}
                  style={({ pressed }) => [
                    styles.documentBottomMetric,
                    wide && styles.documentBottomMetricWide,
                    compact && styles.documentBottomMetricCompact,
                    stacked && styles.documentBottomMetricStacked,
                    pressed && styles.flatPressed,
                  ]}
                >
                  <View style={styles.documentBottomMetricIcon} accessible={false}>
                    <MaterialCommunityIcons name={metric.icon} size={18} color={metric.key === 'weight' ? colors.muted : metric.color} />
                  </View>
                  <View style={styles.documentBottomMetricTextWrap}>
                    <Text
                      style={[styles.documentBottomMetricLabel, compact && styles.documentBottomMetricLabelCompact, { color: colors.muted }]}
                      numberOfLines={1}
                    >
                      {metric.label}
                    </Text>
                    {metric.loading ? (
                      <View style={[styles.documentBottomMetricValueSkeleton, { backgroundColor: colors.line }]} />
                    ) : metric.figure ? (
                      <OrderProfitBadge figure={metric.figure} style={styles.documentBottomProfitBadge} />
                    ) : (
                      <Text
                        style={[
                          styles.documentBottomMetricValue,
                          metric.key === 'total' && styles.documentBottomTotalValue,
                          metric.action && !wide && styles.documentBottomMetricAction,
                          { color: metric.color },
                        ]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                      >{metric.value}</Text>
                    )}
                  </View>
                </Pressable>
              ))}
            </View>
          </View>
          <View style={[styles.documentBottomActions, stacked && styles.documentBottomActionsStacked]}>
            {!has1cDocument ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Сохранить черновик"
                accessibilityState={{ disabled: saveDisabled, busy: !!workspace.saving }}
                disabled={saveDisabled}
                onPress={onSave}
                style={({ pressed }) => [
                  styles.documentBottomActionButton,
                  styles.documentBottomSaveButton,
                  { backgroundColor: saveDisabled && !workspace.saving ? colors.panel : colors.soft },
                  pressed && !saveDisabled && styles.flatPressed,
                ]}
              >
                {workspace.saving
                  ? <ActivityIndicator size={18} color={colors.accentText} />
                  : <MaterialCommunityIcons name="content-save-outline" size={22} color={saveDisabled ? colors.muted : colors.accentText} />}
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={shouldRetry1cError ? 'Повторить отправку в 1С' : 'Сохранить и отправить в 1С'}
              accessibilityState={{ disabled: submitDisabled, busy: !!workspace.submitting }}
              disabled={submitDisabled}
              onPress={onSubmit}
              style={({ pressed }) => [
                styles.documentBottomActionButton,
                styles.documentBottomSubmitButton,
                compact && styles.documentBottomSubmitButtonCompact,
                { backgroundColor: submitDisabled && !workspace.submitting ? colors.panel : colors.accentText },
                pressed && !submitDisabled && styles.flatPressed,
              ]}
            >
              {workspace.submitting ? (
                <ActivityIndicator size={17} color={sendColor} />
              ) : (
                <MaterialCommunityIcons name={shouldRetry1cError ? 'refresh' : 'tray-arrow-up'} size={17} color={sendColor} />
              )}
              <Text style={[styles.documentBottomSubmitLabel, { color: sendColor }]} numberOfLines={1}>В 1С</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

const ItemsSection = React.memo(function ItemsSection({
  listRef,
  ListComponent,
  listScrollProps,
  contentContainerStyle,
  filteredItems,
  generalDiscountPercent,
  currency,
  readOnly,
  mutationLocked,
  pendingItemPriceKeys,
  itemMessages,
  itemWarnings,
  onEditItem,
  onRemoveItem,
  onOpenImages,
}: {
  listRef: React.RefObject<any>;
  ListComponent?: React.ComponentType<FlatListProps<any>>;
  listScrollProps?: Pick<FlatListProps<any>,'testID'|'contentOffset'|'onScroll'|'scrollEventThrottle'|'showsVerticalScrollIndicator'>;
  contentContainerStyle: any;
  filteredItems: any[];
  generalDiscountPercent: any;
  currency: string;
  readOnly: boolean;
  mutationLocked: boolean;
  pendingItemPriceKeys?: ReadonlySet<string>;
  itemMessages: Record<string, string[]>;
  itemWarnings: Record<string, string[]>;
  onEditItem: (key: string) => void;
  onRemoveItem: (key: string) => void;
  onOpenImages: (item: any) => void;
}) {
  const renderItem = React.useCallback(({ item, index }: { item: any; index: number }) => (
    <LineItemCard
      item={item}
      index={index}
      generalDiscountPercent={generalDiscountPercent}
      currency={currency}
      readOnly={readOnly}
      mutationLocked={mutationLocked}
      pricePending={pendingItemPriceKeys?.has(item.key) === true}
      lineMessages={itemMessages[item.key] || EMPTY_LINE_MESSAGES}
      lineWarnings={itemWarnings?.[item.key] || EMPTY_LINE_MESSAGES}
      onEditItem={onEditItem}
      onRemoveItem={onRemoveItem}
      onOpenImages={onOpenImages}
    />
  ), [currency, generalDiscountPercent, itemMessages, itemWarnings, pendingItemPriceKeys, mutationLocked, onEditItem, onOpenImages, onRemoveItem, readOnly]);
  const keyExtractor = React.useCallback((item: any) => String(item.key), []);
  const ListComponentWithRef=(ListComponent??FlatList) as typeof FlatList;

  return (
    <ListComponentWithRef
      {...listScrollProps}
      ref={listRef}
      style={[styles.editorPageScroll, styles.itemsFlatSection]}
      contentContainerStyle={contentContainerStyle}
      data={filteredItems}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      initialNumToRender={9}
      maxToRenderPerBatch={7}
      updateCellsBatchingPeriod={36}
      windowSize={7}
      removeClippedSubviews={Platform.OS === 'android'}
    />
  );
});


function equalStringLists(left: string[], right: string[]) {
  return left === right || (
    left.length === right.length
    && left.every((value, index) => value === right[index])
  );
}

function areLineItemCardPropsEqual(previous: any, next: any) {
  return previous.item === next.item
    && previous.index === next.index
    && previous.generalDiscountPercent === next.generalDiscountPercent
    && previous.currency === next.currency
    && previous.readOnly === next.readOnly
    && previous.pricePending === next.pricePending
    && previous.mutationLocked === next.mutationLocked
    && previous.onEditItem === next.onEditItem
    && previous.onRemoveItem === next.onRemoveItem
    && previous.onOpenImages === next.onOpenImages
    && equalStringLists(previous.lineMessages, next.lineMessages)
    && equalStringLists(previous.lineWarnings, next.lineWarnings);
}

const LineItemCard = React.memo(function LineItemCard({
  item,
  index,
  generalDiscountPercent,
  currency,
  readOnly: documentReadOnly,
  mutationLocked,
  pricePending,
  lineMessages,
  lineWarnings,
  onEditItem,
  onRemoveItem,
  onOpenImages,
}: {
  item: any;
  index: number;
  generalDiscountPercent: any;
  currency: string;
  readOnly: boolean;
  mutationLocked: boolean;
  pricePending: boolean;
  lineMessages: string[];
  lineWarnings: string[];
  onEditItem: (key: string) => void;
  onRemoveItem: (key: string) => void;
  onOpenImages: (item: any) => void;
}) {
  const effectivePrice = getEffectiveBasePrice(item);
  const priceUnknown = effectivePrice == null || (pricePending && effectivePrice <= 0 && !hasManualPrice(item));
  const displayedPrice = getDisplayedUnitPriceValue(item);
  const lineTotalAmount = documentReadOnly&&typeof item.readOnlyLineAmount==='number'&&Number.isFinite(item.readOnlyLineAmount)?item.readOnlyLineAmount:computeLineTotal(item, generalDiscountPercent);
  const hasDocumentAmount = documentReadOnly && Number.isFinite(item.readOnlyLineAmount);
  const lineTotal = priceUnknown && !hasDocumentAmount ? '—' : formatMoney(lineTotalAmount, currency);
  const lineProfitAvailable = !priceUnknown && canComputeLineProfit(item);
  const lineProfitAmount = lineProfitAvailable
    ? computeLineProfit(item, generalDiscountPercent, lineTotalAmount)
    : 0;
  const lineProfit = formatMoney(lineProfitAmount, currency);
  const lineMarkupPercent = computeLineMarkupPercent(item, generalDiscountPercent, lineTotalAmount);
  const lineProfitLabel = lineMarkupPercent === null
    ? lineProfit
    : `${lineProfit} (${formatMarkupPercent(lineMarkupPercent)})`;
  const lineProfitColor = lineProfitAmount < 0 ? '#DC2626' : '#16A34A';
  const packageLabelText = linePackageShortLabel(item);
  const muteValidation = documentReadOnly;
  const visibleLineMessages = muteValidation ? [] : pricePending && priceUnknown
    ? lineMessages.filter(message => message !== MISSING_SELLING_PRICE_MESSAGE && message !== 'Цена должна быть больше 0.')
    : lineMessages;
  const visibleLineWarnings = muteValidation ? [] : lineWarnings;
  const hasErrors = visibleLineMessages.length > 0;
  const hasWarnings = visibleLineWarnings.length > 0;
  const cancelled = isCancelledDraftItem(item);
  const cancelReason = getDraftItemCancelReason(item);
  const issueText = cancelled ? `Отменено${cancelReason ? `: ${cancelReason}` : ''}` : ([...visibleLineMessages, ...visibleLineWarnings][0] || '');
  const manualPrice = hasManualPrice(item);
  const readOnly = documentReadOnly || mutationLocked || cancelled;
  const stockAvailable = stockAvailableValue(item.stock);
  const stockValue = stockAvailable === null
    ? '—'
    : (formatStockQuantity(stockAvailable, item.baseUnit) || '—');
  const receiptPrice = item.receiptPrice === null || item.receiptPrice === undefined
    ? null
    : Number(item.receiptPrice);
  const receiptPriceValue = receiptPrice === null || !Number.isFinite(receiptPrice)
    ? '—'
    : formatMoney(receiptPrice * getPackageMultiplier(item), item.currency || currency);
  const handlePress = React.useCallback(() => onEditItem(item.key), [item.key, onEditItem]);
  const handleRemove = React.useCallback(() => onRemoveItem(item.key), [item.key, onRemoveItem]);
  const handleOpenImages = React.useCallback(() => onOpenImages(item), [item, onOpenImages]);
  const metricIconColor = readOnly ? 'rgba(71, 85, 105, 0.58)' : '#475569';
  return (
    <Pressable accessibilityRole="button" onPress={handlePress} style={({ pressed }) => [styles.productPreviewCard, cancelled && styles.productPreviewCardCancelled, !cancelled && (hasErrors || hasWarnings) && styles.productPreviewCardInvalid, issueText && styles.productPreviewCardWithIssue, readOnly && styles.productPreviewCardReadOnly, pressed && styles.flatPressed]}>
      <View style={[styles.productPreviewMedia, readOnly && styles.productPreviewMediaReadOnly]}>
        <ProductThumb
          item={item}
          style={[styles.productPreviewImage, readOnly && styles.productPreviewImageReadOnly]}
          iconSize={34}
          iconColor={readOnly ? 'rgba(37, 99, 235, 0.42)' : '#2563EB'}
          onPress={handleOpenImages}
        />
        <View style={[styles.productPreviewIndexBadge, readOnly && styles.productPreviewIndexBadgeReadOnly]}>
          <Text style={[styles.productPreviewIndex, readOnly && styles.productPreviewIndexReadOnly]}>{index + 1}</Text>
        </View>
      </View>
      <View style={styles.productPreviewBody}>
        {!readOnly ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Удалить товар"
            onPress={(event) => {
              event.stopPropagation();
              handleRemove();
            }}
            hitSlop={8}
            style={({ pressed }) => [styles.productPreviewRemoveButton, pressed && styles.flatPressed]}
          >
            <MaterialCommunityIcons name="close" size={15} color="#64748B" />
          </Pressable>
        ) : null}
        <Text style={[styles.productPreviewTitle, readOnly && styles.productPreviewTitleReadOnly]} numberOfLines={2}>{item.productName}</Text>
        <View style={styles.productPreviewMetrics}>
          <View style={styles.productPreviewMetric}>
            <MaterialCommunityIcons name="warehouse" size={13} color={metricIconColor} />
            <Text style={[styles.productPreviewMetricValue, readOnly && styles.productPreviewMetaReadOnly]} numberOfLines={1}>{stockValue}</Text>
          </View>
          <View style={styles.productPreviewMetric}>
            <MaterialCommunityIcons name="cash-multiple" size={13} color={metricIconColor} />
            <Text style={[styles.productPreviewMetricValue, readOnly && styles.productPreviewMetaReadOnly]} numberOfLines={1}>{receiptPriceValue}</Text>
          </View>
          {lineProfitAvailable ? (
            <View style={[styles.productPreviewProfitRow, readOnly && styles.productPreviewProfitReadOnly]}>
              <MaterialCommunityIcons name={lineProfitAmount < 0 ? 'trending-down' : 'trending-up'} size={12} color={lineProfitColor} />
              <Text
                style={[styles.productPreviewProfit, { color: lineProfitColor }]}
                accessibilityLabel={`Прибыль ${lineProfit}${lineMarkupPercent === null ? '' : `, наценка ${formatMarkupPercent(lineMarkupPercent)}`}`}
                numberOfLines={1}
              >{lineProfitLabel}</Text>
            </View>
          ) : null}
        </View>
        <View style={styles.productPreviewBottomRow}>
          <View style={styles.productPreviewFormulaRow}>
            <Text style={[styles.productPreviewQuantity, readOnly && styles.productPreviewQuantityReadOnly]} numberOfLines={1}>{item.quantity}</Text>
            <Text style={[styles.productPreviewPackage, readOnly && styles.productPreviewMetaReadOnly]} numberOfLines={1}>{packageLabelText}</Text>
            <Text style={[styles.productPreviewFormulaSeparator, readOnly && styles.productPreviewFormulaSeparatorReadOnly]}>×</Text>
            {manualPrice ? <MaterialCommunityIcons name="pencil-outline" size={12} color={hasErrors || hasWarnings ? '#DC2626' : '#64748B'} /> : null}
            {priceUnknown && pricePending ? <SellingPriceSkeleton /> : (
              <Text style={[styles.productPreviewPrice, readOnly && styles.productPreviewPriceReadOnly]} numberOfLines={1}>
                {priceUnknown ? '—' : `${displayedPrice} ${(currency || DEFAULT_ORDER_CURRENCY).toUpperCase() === 'RUB' ? '₽' : currency || DEFAULT_ORDER_CURRENCY}`}
              </Text>
            )}
          </View>
          <View style={styles.productPreviewTotals}>
            <Text style={[styles.productPreviewTotal, readOnly && styles.productPreviewTotalReadOnly]} numberOfLines={1}>{lineTotal}</Text>
          </View>
        </View>
        {issueText ? (
          <Text style={[styles.productPreviewIssueText, cancelled && styles.productPreviewCancelledText]} numberOfLines={1}>{issueText}</Text>
        ) : null}
      </View>
    </Pressable>
  );
}, areLineItemCardPropsEqual);

function SellingPriceSkeleton() {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel="Загрузка цены" accessibilityState={{ busy: true }}>
      <Skeleton colorMode="light" radius={3} width={58} height={14} />
    </View>
  );
}

function ProductThumb({
  item,
  style,
  iconSize,
  iconColor = '#2563EB',
  onPress,
}: {
  item: any;
  style: any;
  iconSize: number;
  iconColor?: string;
  onPress?: () => void;
}) {
  const imageUri = getDraftItemImageUri(item);
  const imageCacheKey = React.useMemo(() => getProductImageCacheKey(item, imageUri, 'thumb'), [imageUri, item]);
  const recyclingKey = imageCacheKey || item?.productGuid || item?.guid || imageUri;
  const imageSource = React.useMemo(() => (imageUri ? { uri: imageUri, cacheKey: imageCacheKey || undefined } : null), [imageCacheKey, imageUri]);
  const imageAlreadyFailed = !!imageCacheKey && failedProductImageUris.has(imageCacheKey);
  const loadingDelayRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const cacheCheckedRef = React.useRef(false);
  const [loading, setLoading] = React.useState(false);
  const [failed, setFailed] = React.useState(imageAlreadyFailed);

  const clearLoadingDelay = React.useCallback(() => {
    if (loadingDelayRef.current) {
      clearTimeout(loadingDelayRef.current);
      loadingDelayRef.current = null;
    }
  }, []);

  const scheduleLoadingIndicator = React.useCallback(() => {
    clearLoadingDelay();
    if (!imageCacheKey || loadedProductImageUris.has(imageCacheKey) || failedProductImageUris.has(imageCacheKey)) return;
    loadingDelayRef.current = setTimeout(() => {
      loadingDelayRef.current = null;
      if (cacheCheckedRef.current && !loadedProductImageUris.has(imageCacheKey) && !failedProductImageUris.has(imageCacheKey)) {
        setLoading(true);
      }
    }, 180);
  }, [clearLoadingDelay, imageCacheKey]);

  React.useEffect(() => {
    const nextFailed = !!imageCacheKey && failedProductImageUris.has(imageCacheKey);
    const nextLoaded = !!imageCacheKey && loadedProductImageUris.has(imageCacheKey);
    let cancelled = false;
    cacheCheckedRef.current = false;
    clearLoadingDelay();
    setLoading(false);
    setFailed(nextFailed);
    if (!imageCacheKey || nextLoaded || nextFailed) {
      cacheCheckedRef.current = true;
      return () => {
        cancelled = true;
        clearLoadingDelay();
      };
    }
    hasCachedProductImage(imageCacheKey, imageUri)
      .then((cached) => {
        if (cancelled) return;
        cacheCheckedRef.current = true;
        if (cached) {
          loadedProductImageUris.add(imageCacheKey);
          setLoading(false);
          return;
        }
        scheduleLoadingIndicator();
      })
      .catch(() => {
        if (cancelled) return;
        cacheCheckedRef.current = true;
        scheduleLoadingIndicator();
      });
    return () => {
      cancelled = true;
      clearLoadingDelay();
    };
  }, [clearLoadingDelay, imageCacheKey, imageUri, scheduleLoadingIndicator]);

  React.useEffect(() => {
    if (!imageCacheKey || !loading || failed) return undefined;
    const timeout = setTimeout(() => {
      failedProductImageUris.add(imageCacheKey);
      setFailed(true);
      setLoading(false);
    }, 12000);
    return () => clearTimeout(timeout);
  }, [failed, imageCacheKey, loading]);

  const handleImageLoaded = React.useCallback(() => {
    clearLoadingDelay();
    if (imageCacheKey) {
      loadedProductImageUris.add(imageCacheKey);
      failedProductImageUris.delete(imageCacheKey);
    }
    cacheCheckedRef.current = true;
    setFailed(false);
    setLoading(false);
  }, [clearLoadingDelay, imageCacheKey]);

  const handleImageError = React.useCallback(() => {
    clearLoadingDelay();
    if (imageCacheKey) {
      failedProductImageUris.add(imageCacheKey);
      loadedProductImageUris.delete(imageCacheKey);
    }
    cacheCheckedRef.current = true;
    setFailed(true);
    setLoading(false);
  }, [clearLoadingDelay, imageCacheKey]);

  const content = (
    <>
      {imageSource && !failed ? (
        <ExpoImage
          source={imageSource}
          style={styles.productImageObject}
          contentFit="contain"
          cachePolicy="memory-disk"
          recyclingKey={recyclingKey}
          onDisplay={handleImageLoaded}
          onLoad={handleImageLoaded}
          onLoadEnd={() => {
            clearLoadingDelay();
            setLoading(false);
          }}
          onError={handleImageError}
        />
      ) : (
        <View style={styles.productImagePlaceholderFill}>
          <MaterialCommunityIcons name="image-outline" size={iconSize} color={iconColor} />
        </View>
      )}
      {imageSource && loading && !failed ? (
        <View pointerEvents="none" style={styles.productImageLoadingOverlay}>
          <ActivityIndicator size={iconSize >= 40 ? 22 : 16} color="#2563EB" />
        </View>
      ) : null}
    </>
  );

  if (!onPress || !imageSource) {
    return <View style={[style, styles.productImageFrame]}>{content}</View>;
  }

  return (
    <Pressable
      accessibilityRole="imagebutton"
      accessibilityLabel="Открыть изображение товара"
      onPress={(event) => {
        event.stopPropagation?.();
        onPress();
      }}
      style={({ pressed }) => [style, styles.productImageFrame, pressed && styles.productImagePressed]}
    >
      {content}
    </Pressable>
  );
}

function CompactSearchbar({
  inputRef,
  style,
  inputStyle,
  value,
  onChangeText,
  placeholder,
  onFocus,
  onBlur,
  inputComponent,
  autoFocus,
  editable = true,
  loading = false,
  debounceMs = 260,
  trailingAction,
}: {
  inputRef?: React.Ref<any>;
  style: any;
  inputStyle: any;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  onFocus?: () => void;
  onBlur?: () => void;
  inputComponent?: React.ComponentType<any>;
  autoFocus?: boolean;
  editable?: boolean;
  loading?: boolean;
  debounceMs?: number;
  trailingAction?: React.ReactNode;
}) {
  const InputComponent = (inputComponent || TextInput) as any;
  const innerInputRef = React.useRef<any>(null);
  const focusedRef = React.useRef(false);
  const commitTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const [inputText, setInputText] = React.useState(value);

  const setInputRef = React.useCallback((node: any) => {
    innerInputRef.current = node;
    assignComposedRef(inputRef, node);
  }, [inputRef]);

  const clearCommitTimer = React.useCallback(() => {
    if (!commitTimerRef.current) return;
    clearTimeout(commitTimerRef.current);
    commitTimerRef.current = null;
  }, []);

  React.useEffect(() => {
    if (value === inputText) return;
    if (!focusedRef.current || value === '') setInputText(value);
  }, [inputText, value]);

  React.useEffect(() => () => clearCommitTimer(), [clearCommitTimer]);

  const commitText = React.useCallback((next: string, immediate = false) => {
    clearCommitTimer();
    if (immediate || debounceMs <= 0) {
      onChangeText(next);
      return;
    }
    commitTimerRef.current = setTimeout(() => {
      commitTimerRef.current = null;
      onChangeText(next);
    }, debounceMs);
  }, [clearCommitTimer, debounceMs, onChangeText]);

  const handleChangeText = React.useCallback((next: string) => {
    // Android IMEs own composing text. Keep the visible value in sync immediately,
    // and debounce only the expensive search request.
    setInputText(next);
    commitText(next);
  }, [commitText]);

  const clearSearch = React.useCallback(() => {
    setInputText('');
    commitText('', true);
  }, [commitText]);

  const handleFocus = React.useCallback(() => {
    focusedRef.current = true;
    onFocus?.();
  }, [onFocus]);

  const handleBlur = React.useCallback(() => {
    focusedRef.current = false;
    commitText(inputText, true);
    onBlur?.();
  }, [commitText, inputText, onBlur]);

  return (
    <View style={[styles.compactSearchShell, style]}>
      <MaterialCommunityIcons name="magnify" size={18} color="#475569" />
      <InputComponent
        ref={setInputRef}
        style={[styles.compactSearchInputBase, inputStyle]}
        value={inputText}
        onChangeText={handleChangeText}
        onSubmitEditing={() => commitText(inputText, true)}
        placeholder={placeholder}
        onFocus={handleFocus}
        onBlur={handleBlur}
        placeholderTextColor="#64748B"
        {...SEARCH_TEXT_INPUT_PROPS}
        autoFocus={autoFocus}
        editable={editable}
      />
      {loading ? (
        <View style={styles.compactSearchLoading}>
          <ActivityIndicator size={14} color="#2563EB" />
        </View>
      ) : null}
      {editable && inputText ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Очистить поиск"
          hitSlop={4}
          onPress={clearSearch}
          style={({ pressed }) => [styles.compactSearchClear, pressed && styles.flatPressed]}
        >
          <MaterialCommunityIcons name="close" size={16} color="#475569" />
        </Pressable>
      ) : null}
      {trailingAction ? <View style={styles.compactSearchTrailing}>{trailingAction}</View> : null}
    </View>
  );
}

export function ProductLineEditorSheet({
  styles,
  visible,
  topOffset,
  item,
  rowNumber,
  workspace,
  allowZeroQuantity = false,
  metadataLoading = false,
  pendingLineInput,
  onClose,
  onOpenImages,
}: {
  styles: any;
  visible: boolean;
  topOffset: number;
  item: any | null;
  rowNumber: number;
  workspace: any;
  allowZeroQuantity?: boolean;
  metadataLoading?: boolean;
  pendingLineInput: React.RefObject<PendingLineInputReader | null>;
  onClose: () => void;
  onOpenImages: (item: any) => void;
}) {
  const { width, height } = useWindowDimensions();
  const lastItemRef = React.useRef(item);
  const lastRowNumberRef = React.useRef(rowNumber);
  if (item) lastItemRef.current = item;
  if (rowNumber > 0) lastRowNumberRef.current = rowNumber;
  const displayedItem = item || lastItemRef.current;
  const [scrollOffset, setScrollOffset] = React.useState(0);
  const [priceInputValue, setPriceInputValue] = React.useState('');
  const [priceFocused, setPriceFocused] = React.useState(false);
  const [headerHeight, setHeaderHeight] = React.useState(0);
  const [scrollViewportHeight, setScrollViewportHeight] = React.useState(0);
  const [scrollContentHeight, setScrollContentHeight] = React.useState(0);
  const [footerHeight, setFooterHeight] = React.useState(0);
  const [keyboardVisible, setKeyboardVisible] = React.useState(false);
  const [quantityInputValue, setQuantityInputValue] = React.useState(() => String(item?.quantity ?? ''));
  const priceInputRef = React.useRef<any>(null);
  const currentDisplayedPrice = getEffectiveBasePrice(displayedItem) == null ? '' : getDisplayedUnitPriceValue(displayedItem);
  const displayedItemKey = displayedItem?.key || displayedItem?.productGuid || '';
  const sourceQuantityValue = String(displayedItem?.quantity ?? '');
  const quantityValueRef = React.useRef(quantityInputValue);
  const quantityItemKeyRef = React.useRef(displayedItemKey);
  const quantitySourceValueRef = React.useRef(sourceQuantityValue);
  const quantityCommitTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const priceCommitTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingPricePatchRef = React.useRef<{ key: string; patch: Record<string, unknown> } | null>(null);
  const setItemPatchRef = React.useRef(workspace.setItemPatch);
  setItemPatchRef.current = workspace.setItemPatch;

  const commitQuantity = React.useCallback(() => {
    if (quantityCommitTimerRef.current) {
      clearTimeout(quantityCommitTimerRef.current);
      quantityCommitTimerRef.current = null;
    }
    const targetKey = quantityItemKeyRef.current;
    const nextValue = quantityValueRef.current;
    if (!targetKey || nextValue === quantitySourceValueRef.current) return;
    setItemPatchRef.current(targetKey, { quantity: nextValue });
  }, []);

  const scheduleQuantityCommit = React.useCallback(() => {
    if (quantityCommitTimerRef.current) clearTimeout(quantityCommitTimerRef.current);
    quantityCommitTimerRef.current = setTimeout(() => {
      quantityCommitTimerRef.current = null;
      const targetKey = quantityItemKeyRef.current;
      const nextValue = quantityValueRef.current;
      if (!targetKey || nextValue === quantitySourceValueRef.current) return;
      setItemPatchRef.current(targetKey, { quantity: nextValue });
    }, 180);
  }, []);

  const updateQuantityLocally = React.useCallback((nextValue: string) => {
    quantityValueRef.current = nextValue;
    setQuantityInputValue(nextValue);
    scheduleQuantityCommit();
  }, [scheduleQuantityCommit]);

  const commitPrice = React.useCallback(() => {
    if (priceCommitTimerRef.current) {
      clearTimeout(priceCommitTimerRef.current);
      priceCommitTimerRef.current = null;
    }
    const pending = pendingPricePatchRef.current;
    if (pending?.key) setItemPatchRef.current(pending.key, pending.patch);
    if (pendingPricePatchRef.current === pending) pendingPricePatchRef.current = null;
  }, []);

  const schedulePriceCommit = React.useCallback((key: string, patch: Record<string, unknown>) => {
    pendingPricePatchRef.current = { key, patch };
    if (priceCommitTimerRef.current) clearTimeout(priceCommitTimerRef.current);
    priceCommitTimerRef.current = setTimeout(() => {
      commitPrice();
    }, 180);
  }, [commitPrice]);

  // System navigation can close this editor without pressing a sheet button.
  React.useLayoutEffect(() => {
    if (!visible) {
      commitQuantity();
      commitPrice();
    }
  }, [visible, commitQuantity, commitPrice]);

  // Read at error-boundary cleanup, before the debounced quantity/price can
  // reach workspace state. Ordinary typing still only renders this sheet.
  React.useLayoutEffect(() => {
    pendingLineInput.current = draft => {
      if (!visible || !item || workspace.readOnly || workspace.mutationLocked) return draft;
      const price = pendingPricePatchRef.current;
      const patch: Partial<DraftItem> = price && price.key === item.key ? {...price.patch} : {};
      if (quantityCommitTimerRef.current && quantityItemKeyRef.current === item.key) {
        patch.quantity = quantityValueRef.current;
      }
      return withPendingLineInput(draft, workspace.draft, item, patch, allowZeroQuantity);
    };
  });

  const previousDisplayedItemKeyRef = React.useRef(displayedItemKey);
  const visibleRef = React.useRef(false);
  React.useEffect(() => {
    if (visible && !visibleRef.current) {
      setScrollOffset(0);
      previousDisplayedItemKeyRef.current = displayedItemKey;
      setPriceFocused(false);
      setPriceInputValue(currentDisplayedPrice);
      quantityItemKeyRef.current = displayedItemKey;
      quantitySourceValueRef.current = sourceQuantityValue;
      quantityValueRef.current = sourceQuantityValue;
      setQuantityInputValue(sourceQuantityValue);
    }
    visibleRef.current = visible;
  }, [currentDisplayedPrice, displayedItemKey, sourceQuantityValue, visible]);
  React.useEffect(() => {
    if (quantityItemKeyRef.current !== displayedItemKey) {
      commitQuantity();
      commitPrice();
      quantityItemKeyRef.current = displayedItemKey;
      quantitySourceValueRef.current = sourceQuantityValue;
      quantityValueRef.current = sourceQuantityValue;
      setQuantityInputValue(sourceQuantityValue);
      return;
    }
    if (!quantityCommitTimerRef.current && quantityValueRef.current !== sourceQuantityValue) {
      quantityValueRef.current = sourceQuantityValue;
      setQuantityInputValue(sourceQuantityValue);
    }
    quantitySourceValueRef.current = sourceQuantityValue;
  }, [commitPrice, commitQuantity, displayedItemKey, sourceQuantityValue]);
  React.useEffect(() => () => {
    commitQuantity();
    commitPrice();
  }, [commitPrice, commitQuantity]);
  React.useEffect(() => {
    if (!visible) {
      setKeyboardVisible(false);
      return undefined;
    }
    const showSubscription = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hideSubscription = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, [visible]);
  React.useEffect(() => {
    if (!priceFocused) setPriceInputValue(currentDisplayedPrice);
  }, [currentDisplayedPrice, priceFocused]);
  React.useEffect(() => {
    if (!visible) return;
    if (previousDisplayedItemKeyRef.current === displayedItemKey) return;
    previousDisplayedItemKeyRef.current = displayedItemKey;
    setPriceFocused(false);
    setPriceInputValue(currentDisplayedPrice);
  }, [currentDisplayedPrice, displayedItemKey, visible]);

  if (!displayedItem) return null;

  const localManualPrice = priceFocused
    ? (priceInputValue === '' ? displayedItem.manualPrice : displayedUnitPriceToBasePriceInput(priceInputValue, displayedItem))
    : displayedItem.manualPrice;
  const displayedItemWithLocalEdits = quantityInputValue === sourceQuantityValue && !priceFocused
    ? displayedItem
    : { ...displayedItem, quantity: quantityInputValue, manualPrice: localManualPrice };
  const readOnly = !!workspace.readOnly || !!workspace.mutationLocked || isCancelledDraftItem(displayedItemWithLocalEdits);
  const qtyValid = readOnly || (allowZeroQuantity && !hasPositiveQuantity(displayedItemWithLocalEdits))
    ? true
    : isValidQuantityValue(displayedItemWithLocalEdits);
  const currentManualPrice = displayedItemWithLocalEdits.manualPrice || '';
  const priceValid = readOnly || !currentManualPrice || isValidManualPriceValue(currentManualPrice);
  const displayedPrice = currentDisplayedPrice;
  const showPriceSkeleton = !priceFocused && !hasManualPrice(displayedItem)
    && workspace.pendingItemPriceKeys?.has(displayedItem.key) === true;
  const priceInputDisplayValue = priceFocused && previousDisplayedItemKeyRef.current === displayedItemKey
    ? priceInputValue
    : displayedPrice;
  const lineTotalAmount = computeLineTotal(displayedItemWithLocalEdits, workspace.draft.generalDiscountPercent);
  const lineTotal = getEffectiveBasePrice(displayedItemWithLocalEdits) == null ? '—'
    : formatMoney(lineTotalAmount, displayedItem.currency || workspace.draft.currency);
  const lineProfitAvailable = canComputeLineProfit(displayedItemWithLocalEdits);
  const lineProfitAmount = lineProfitAvailable
    ? computeLineProfit(displayedItemWithLocalEdits, workspace.draft.generalDiscountPercent, lineTotalAmount)
    : 0;
  const lineProfit = formatMoney(
    lineProfitAmount,
    displayedItem.currency || workspace.draft.currency
  );
  const lineMarkupPercent = computeLineMarkupPercent(
    displayedItemWithLocalEdits,
    workspace.draft.generalDiscountPercent,
    lineTotalAmount
  );
  const lineProfitLabel = lineMarkupPercent === null
    ? lineProfit
    : `${lineProfit} (${formatMarkupPercent(lineMarkupPercent)})`;
  const lineProfitColor = lineProfitAmount < 0 ? '#DC2626' : '#16A34A';
  const article = displayedItem.productArticle || displayedItem.productSku || displayedItem.productCode || '—';
  const stock = formatStockInlineLabel(displayedItem.stock, displayedItem.baseUnit) || '—';
  const receiptPrice = displayedItem.receiptPrice === null || displayedItem.receiptPrice === undefined
    ? '—'
    : formatMoney(displayedItem.receiptPrice, displayedItem.currency || workspace.draft.currency);
  const basePackageOption = { guid: null as string | null, label: unitLabel(displayedItem.baseUnit) || 'шт' };
  const packageOptions = [
    basePackageOption,
    ...(displayedItem.packages || []).map((pack: any) => ({ guid: pack.guid as string, label: packageLabel(pack, displayedItem) })),
  ];
  const packageMetadataLoading = metadataLoading && !displayedItem.packagesLoaded;
  const selectedPackageGuid = displayedItem.packageGuid || null;
  const halfControlWidth = Math.max(120, (width - 32) / 2);
  const contentNeedsScroll = scrollViewportHeight > 0 && scrollContentHeight > scrollViewportHeight + 2;
  const bottomReserve = keyboardVisible ? 0 : 8;
  const measuredContentHeight = headerHeight && scrollContentHeight && footerHeight
    ? headerHeight + scrollContentHeight + footerHeight + bottomReserve
    : undefined;
  const preferredSheetHeight = Math.min(
    Math.round(height * 0.62),
    Math.max(keyboardVisible ? 360 : 420, measuredContentHeight || (keyboardVisible ? 380 : 420))
  );

  return (
    <PickerBottomSheet
      styles={styles}
      visible={visible}
      topOffset={topOffset}
      title="Позиция"
      screenSessionKey={displayedItemKey}
      onClose={() => {
        commitQuantity();
        commitPrice();
        onClose();
      }}
      showHeader={false}
      sheetStyle={styles.productEditorSheet}
      overlayHandle
      preferredHeight={preferredSheetHeight}
      minHeight={0}
      fastDismiss
      headerContent={(closeSheet) => (
        <View style={styles.productEditorHeaderBlock} onLayout={(event) => setHeaderHeight(Math.ceil(event.nativeEvent.layout.height))}>
          <View style={styles.productEditorMediaRow}>
            <View style={styles.productEditorImageWrap}>
              <ProductThumb item={displayedItem} style={styles.productEditorImage} iconSize={40} onPress={() => onOpenImages(displayedItem)} />
              <View style={styles.productPreviewIndexBadge}>
                <Text style={styles.productPreviewIndex}>{lastRowNumberRef.current}</Text>
              </View>
            </View>
            <View style={styles.productEditorInfo}>
              <View style={styles.productEditorInfoRow}>
                <Text style={styles.productEditorInfoLabel}>Артикул</Text>
                <Text style={styles.productEditorInfoValue} numberOfLines={1}>{article}</Text>
              </View>
              <View style={styles.productEditorInfoRow}>
                <Text style={styles.productEditorInfoLabel}>Остаток</Text>
                <Text style={styles.productEditorInfoValue} numberOfLines={1}>{stock}</Text>
              </View>
              <View style={styles.productEditorInfoRow}>
                <Text style={styles.productEditorInfoLabel}>Себестоимость</Text>
                <Text style={styles.productEditorInfoValue} numberOfLines={1}>{receiptPrice}</Text>
              </View>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Закрыть" onPress={closeSheet} style={({ pressed }) => [styles.productEditorCloseButton, pressed && styles.flatPressed]}>
              <MaterialCommunityIcons name="close" size={22} color="#475569" />
            </Pressable>
          </View>
          <Text style={styles.productEditorTitle} numberOfLines={2}>{displayedItem.productName}</Text>
        </View>
      )}
      contentScrollOffset={scrollOffset}
      enableContentDrag
    >
      <View
        style={styles.productEditorContent}
        onLayout={(event: LayoutChangeEvent) => {
          const nextHeight = Math.ceil(event.nativeEvent.layout.height);
          setScrollViewportHeight(nextHeight);
          setScrollContentHeight(nextHeight);
        }}
      >
        <View style={styles.productEditorFieldsRow}>
          <View style={[styles.productEditorAdaptiveField, { width: halfControlWidth }]}>
            <Text style={[styles.productEditorLabel, readOnly && styles.productEditorLabelReadOnly]}>Упаковка</Text>
            {packageMetadataLoading ? (
              <View style={[styles.productEditorPackageReadonly, readOnly && styles.productEditorReadOnlySoftSurface]}>
                <ActivityIndicator size={16} color="#2563EB" />
                <Text style={[styles.productEditorPackageReadonlyText, readOnly && styles.productEditorReadOnlyMutedText]} numberOfLines={1}>Загружаю упаковки</Text>
              </View>
            ) : packageOptions.length === 1 ? (
              <View style={[styles.productEditorPackageReadonly, readOnly && styles.productEditorReadOnlySoftSurface]}>
                <Text style={[styles.productEditorPackageReadonlyText, readOnly && styles.productEditorReadOnlyMutedText]} numberOfLines={1}>{packageOptions[0].label}</Text>
              </View>
            ) : (
              <View style={[styles.productEditorPackageRow, readOnly && styles.productEditorReadOnlySurface]}>
                {packageOptions.map((option) => {
                  const selected = selectedPackageGuid === option.guid;
                  return (
                    <Pressable
                      key={option.guid || '__base__'}
                      disabled={readOnly}
                      onPress={() => workspace.setItemPackage(displayedItem.key, option.guid)}
                      style={({ pressed }) => [
                        styles.productEditorPackageButton,
                        selected && styles.productEditorPackageButtonActive,
                        readOnly && styles.productEditorReadOnlyButton,
                        selected && readOnly && styles.productEditorReadOnlyButtonActive,
                        pressed && !readOnly && styles.flatPressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.productEditorPackageText,
                          selected && styles.productEditorPackageTextActive,
                          readOnly && styles.productEditorReadOnlyText,
                        ]}
                        numberOfLines={1}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
          <View style={[styles.productEditorAdaptiveField, { width: halfControlWidth }]}>
            <Text style={[styles.productEditorLabel, readOnly && styles.productEditorLabelReadOnly]}>Цена за единицу</Text>
            <View style={[styles.productEditorPriceBox, !priceValid && styles.productEditorPriceBoxInvalid, readOnly && styles.productEditorReadOnlySurface]}>
              <SheetTextInput
                ref={priceInputRef}
                value={showPriceSkeleton ? '' : priceInputDisplayValue}
                placeholder={showPriceSkeleton ? '' : readOnly ? '—' : 'Введите цену'}
                placeholderTextColor="#94A3B8"
                keyboardType="decimal-pad"
                selectTextOnFocus
                onFocus={() => {
                  setPriceInputValue(displayedPrice);
                  setPriceFocused(true);
                }}
                onBlur={() => {
                  commitPrice();
                  setPriceFocused(false);
                  if (!priceInputValue.trim()) setPriceInputValue('0');
                }}
                editable={!readOnly}
                onChangeText={(value: string) => {
                  const nextValue = normalizePriceInput(value, priceInputValue);
                  setPriceInputValue(nextValue);
                  const manualPrice = nextValue === '' ? '0' : displayedUnitPriceToBasePriceInput(nextValue, displayedItem);
                  schedulePriceCommit(displayedItem.key, {
                    manualPrice,
                    priceTypeGuid: manualPrice.trim() ? null : workspace.draft.priceTypeGuid ?? null,
                    priceTypeName: manualPrice.trim() ? 'Произвольный' : workspace.draft.priceTypeName ?? null,
                  });
                }}
                style={[styles.productEditorPriceInput, styles.productEditorPriceInputContent, readOnly && styles.productEditorReadOnlyInputText]}
              />
              {showPriceSkeleton ? <View pointerEvents="none" style={styles.productEditorPriceSkeleton}>
                <SellingPriceSkeleton />
              </View> : null}
              <Text style={[styles.productEditorCurrency, readOnly && styles.productEditorReadOnlyMutedText]}>₽</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Вернуть цену из прайса документа"
                disabled={readOnly}
                onPress={() => {
                  if (priceCommitTimerRef.current) clearTimeout(priceCommitTimerRef.current);
                  priceCommitTimerRef.current = null;
                  pendingPricePatchRef.current = null;
                  priceInputRef.current?.blur?.();
                  setPriceFocused(false);
                  setPriceInputValue('');
                  workspace.resetItemPriceType(displayedItem.key);
                }}
                hitSlop={6}
                style={({ pressed }) => [styles.productEditorPriceReset, readOnly && styles.productEditorReadOnlyIconButton, pressed && !readOnly && styles.flatPressed]}
              >
                <MaterialCommunityIcons name="refresh" size={18} color={readOnly ? 'rgba(37, 99, 235, 0.42)' : '#2563EB'} />
              </Pressable>
            </View>
          </View>
        </View>

      </View>

      <View style={styles.productEditorFooter} onLayout={(event) => setFooterHeight(Math.ceil(event.nativeEvent.layout.height))}>
        <View style={styles.productEditorFooterTotalWrap}>
          <Text style={styles.productEditorFooterTotalLabel}>Сумма позиции</Text>
          <View style={styles.productEditorFooterTotalRow}>
            <Text style={styles.productEditorFooterTotal}>{lineTotal}</Text>
            {lineProfitAvailable ? (
              <View style={styles.productEditorFooterProfitRow}>
                <MaterialCommunityIcons name={lineProfitAmount < 0 ? 'trending-down' : 'trending-up'} size={13} color={lineProfitColor} />
                <Text
                  style={[styles.productEditorFooterProfit, { color: lineProfitColor }]}
                  accessibilityLabel={`Прибыль ${lineProfit}${lineMarkupPercent === null ? '' : `, наценка ${formatMarkupPercent(lineMarkupPercent)}`}`}
                  numberOfLines={1}
                >{lineProfitLabel}</Text>
              </View>
            ) : null}
          </View>
        </View>
        <View style={[styles.productEditorFooterQuantity, { width: halfControlWidth }]}>
          <Text style={[styles.productEditorLabel, readOnly && styles.productEditorLabelReadOnly]}>Количество</Text>
          <View style={[styles.productEditorQtyStepper, !qtyValid && styles.invalidInputOutline, readOnly && styles.productEditorReadOnlySurface]}>
            <Pressable disabled={readOnly} onPress={() => updateQuantityLocally(quantityStep(displayedItemWithLocalEdits, -1))} style={({ pressed }) => [styles.productEditorQtyButton, readOnly && styles.productEditorReadOnlyStepButton, pressed && !readOnly && styles.flatPressed]}>
              <MaterialCommunityIcons name="minus" size={21} color={readOnly ? 'rgba(37, 99, 235, 0.42)' : '#2563EB'} />
            </Pressable>
            <SheetTextInput
              value={quantityInputValue}
              keyboardType="decimal-pad"
              selectTextOnFocus
              editable={!readOnly}
              onChangeText={(value: string) => updateQuantityLocally(normalizeQuantityInput(displayedItemWithLocalEdits, value))}
              onBlur={commitQuantity}
              style={[styles.productEditorQtyInput, styles.productEditorQtyInputContent, readOnly && styles.productEditorReadOnlyInputSurface, readOnly && styles.productEditorReadOnlyInputText]}
            />
            <Pressable disabled={readOnly} onPress={() => updateQuantityLocally(quantityStep(displayedItemWithLocalEdits, 1))} style={({ pressed }) => [styles.productEditorQtyButton, readOnly && styles.productEditorReadOnlyStepButton, pressed && !readOnly && styles.flatPressed]}>
              <MaterialCommunityIcons name="plus" size={22} color={readOnly ? 'rgba(37, 99, 235, 0.42)' : '#2563EB'} />
            </Pressable>
          </View>
        </View>
      </View>
    </PickerBottomSheet>
  );
}

function orderStatusTone(status: string) {
  if (status === 'DEBT') return styles.orderStatusDanger;
  if (status === 'CANCELLED' || status === 'REJECTED') return styles.orderStatusDanger;
  if (status === 'SENT' || status === 'SENT_TO_1C' || status === 'POSTED' || status === 'COMPLETED' || status === 'CLOSED' || status === 'CONFIRMED') return styles.orderStatusSuccess;
  if (
    status === 'QUEUED' ||
    status === 'AWAITING_APPROVAL' ||
    status === 'AWAITING_ADVANCE_BEFORE_SUPPLY' ||
    status === 'READY_FOR_SUPPLY' ||
    status === 'AWAITING_PREPAYMENT_BEFORE_SHIPMENT' ||
    status === 'AWAITING_SUPPLY' ||
    status === 'READY_FOR_SHIPMENT' ||
    status === 'SHIPPING_IN_PROGRESS' ||
    status === 'AWAITING_PAYMENT_AFTER_SHIPMENT' ||
    status === 'READY_TO_CLOSE' ||
    status === 'TO_SUPPLY' ||
    status === 'TO_SHIP' ||
    status === 'IN_RESERVE' ||
    status === 'TO_FULFILLMENT'
  ) return styles.orderStatusInfo;
  return styles.orderStatusNeutral;
}

function orderStatusIcon(status: string) {
  if (status === 'DEBT') return { name: 'cash-remove', color: '#B91C1C' };
  if (status === 'CANCELLED') return { name: 'close-circle', color: '#B91C1C' };
  if (status === 'REJECTED') return { name: 'alert-circle-outline', color: '#B91C1C' };
  if (status === 'QUEUED') return { name: 'clock-outline', color: '#1D4ED8' };
  if (status === 'AWAITING_APPROVAL') return { name: 'file-clock-outline', color: '#1D4ED8' };
  if (status === 'AWAITING_ADVANCE_BEFORE_SUPPLY') return { name: 'cash-clock', color: '#1D4ED8' };
  if (status === 'READY_FOR_SUPPLY') return { name: 'package-variant-closed-check', color: '#1D4ED8' };
  if (status === 'AWAITING_PREPAYMENT_BEFORE_SHIPMENT') return { name: 'cash-clock', color: '#1D4ED8' };
  if (status === 'AWAITING_SUPPLY') return { name: 'package-variant', color: '#1D4ED8' };
  if (status === 'READY_FOR_SHIPMENT') return { name: 'truck-check-outline', color: '#1D4ED8' };
  if (status === 'SHIPPING_IN_PROGRESS') return { name: 'truck-fast-outline', color: '#1D4ED8' };
  if (status === 'AWAITING_PAYMENT_AFTER_SHIPMENT') return { name: 'cash-clock', color: '#1D4ED8' };
  if (status === 'READY_TO_CLOSE') return { name: 'check-decagram-outline', color: '#1D4ED8' };
  if (status === 'TO_SUPPLY') return { name: 'package-variant-closed', color: '#1D4ED8' };
  if (status === 'TO_SHIP') return { name: 'truck-outline', color: '#1D4ED8' };
  if (status === 'IN_RESERVE') return { name: 'lock-outline', color: '#1D4ED8' };
  if (status === 'TO_FULFILLMENT') return { name: 'clipboard-check-outline', color: '#1D4ED8' };
  if (status === 'NOT_CONFIRMED') return { name: 'file-alert-outline', color: '#334155' };
  if (status === 'CLOSED') return { name: 'lock-check-outline', color: '#166534' };
  if (status === 'SENT' || status === 'SENT_TO_1C') return { name: 'cloud-upload-outline', color: '#166534' };
  if (status === 'POSTED' || status === 'COMPLETED' || status === 'CONFIRMED') return { name: 'check-circle', color: '#166534' };
  return { name: 'file-document-edit-outline', color: '#334155' };
}

function orderHasVisibleProblem(order: ClientOrder) {
  return Boolean(
    (order.shipmentProhibited && !order.isPostedIn1c) ||
      order.lastExportError ||
      order.last1cError ||
      order.syncState === 'ERROR' ||
      order.syncState === 'CONFLICT' ||
      order.status === 'REJECTED'
  );
}

function countActiveOrderFilters(filters: any) {
  return [
    Array.isArray(filters.statuses) && filters.statuses.length ? 'statuses' : '',
    filters.counterpartyGuid,
    filters.amountMin,
    filters.amountMax,
    filters.deliveryDateFrom,
    filters.deliveryDateTo,
    filters.updatedFrom,
    filters.updatedTo,
    filters.itemsMin,
    filters.itemsMax,
    filters.syncState,
    filters.organizationGuid,
    filters.warehouseGuid,
    filters.priceTypeGuid,
    filters.hasNumber1c,
    filters.onlyProblems ? 'onlyProblems' : '',
  ].filter(Boolean).length;
}

function filterStatusIcon(status: string) {
  if (!status) return { name: 'filter-variant', color: '#2563EB' };
  return orderStatusIcon(status);
}

type FilterSelectOption = { value: string; label: string; icon?: string; color?: string };

function FilterFieldFrame({
  styles,
  icon,
  children,
  right,
  onPress,
}: {
  styles: any;
  icon: string;
  children: React.ReactNode;
  right?: React.ReactNode;
  onPress?: () => void;
}) {
  const content = (
    <>
      <View style={styles.filtersFieldIconSlot}>
        <MaterialCommunityIcons name={icon as any} size={18} color="#475569" />
      </View>
      <View style={styles.filtersFieldContent}>{children}</View>
      {right ? <View style={styles.filtersFieldRightSlot}>{right}</View> : null}
    </>
  );
  if (onPress) {
    return <Pressable onPress={onPress} style={styles.filtersUnifiedField}>{content}</Pressable>;
  }
  return <View style={styles.filtersUnifiedField}>{content}</View>;
}

function FilterSelectField({
  styles,
  label,
  value,
  options,
  onChange,
}: {
  styles: any;
  label: string;
  value: string;
  options: FilterSelectOption[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const selected = options.find((item) => item.value === value) || options[0];
  const filled = !!value;
  return (
    <View>
      <Text style={styles.filtersFieldLabel}>{label}</Text>
      <FilterFieldFrame
        styles={styles}
        icon={selected.icon || 'filter-variant'}
        onPress={() => setOpen((prev) => !prev)}
        right={filled ? (
          <Pressable
            onPress={(event) => {
              event.stopPropagation();
              onChange('');
              setOpen(false);
            }}
            hitSlop={8}
            style={styles.filtersInlineClear}
          >
            <MaterialCommunityIcons name="close" size={18} color="#475569" />
          </Pressable>
        ) : (
          <MaterialCommunityIcons name={open ? 'chevron-up' : 'chevron-down'} size={18} color="#64748B" />
        )}
      >
        <Text style={styles.filtersSelectText} numberOfLines={1}>{selected.label}</Text>
      </FilterFieldFrame>
      {open ? (
        <Surface mode="flat" style={styles.filtersSelectMenu}>
          {options.map((item) => {
            const optionSelected = item.value === value;
            return (
              <Pressable
                key={item.value || 'all'}
                onPress={() => {
                  onChange(item.value);
                  setOpen(false);
                }}
                style={[styles.filtersSelectOption, optionSelected && styles.filtersSelectOptionSelected]}
              >
                <MaterialCommunityIcons name={(item.icon || 'filter-variant') as any} size={16} color={item.color || '#64748B'} />
                <Text style={[styles.filtersSelectOptionText, optionSelected && styles.filtersSelectOptionTextSelected]} numberOfLines={1}>
                  {item.label}
                </Text>
                {optionSelected ? <MaterialCommunityIcons name="check" size={16} color="#2563EB" /> : null}
              </Pressable>
            );
          })}
        </Surface>
      ) : null}
    </View>
  );
}

function FilterLookupField<T extends { guid: string; name: string }>({
  styles,
  label,
  icon,
  selected,
  placeholder,
  search,
  onChange,
  onInputFocus,
  onFieldLayout,
}: {
  styles: any;
  label: string;
  icon: string;
  selected: T | null;
  placeholder: string;
  search: (args: { search: string; limit: number; offset: number }) => Promise<{ items: T[] }>;
  onChange: (value: T | null) => void;
  onInputFocus?: (inputRef: FilterKeyboardInputRef) => void;
  onFieldLayout?: (event: LayoutChangeEvent) => void;
}) {
  const inputRef = React.useRef<any>(null);
  const [queryText, setQueryText] = React.useState(selected?.name || '');
  const [items, setItems] = React.useState<T[]>([]);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    setQueryText(selected?.name || '');
  }, [selected?.guid, selected?.name]);

  React.useEffect(() => {
    const normalized = queryText.trim();
    if (!normalized || normalized === (selected?.name || '')) {
      setItems([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      if (!cancelled) setLoading(true);
    }, 180);
    const requestTimer = setTimeout(() => {
      void search({ search: normalized, limit: 8, offset: 0 })
        .then((result) => {
          if (!cancelled) setItems(Array.isArray(result.items) ? result.items : []);
        })
        .catch(() => {
          if (!cancelled) setItems([]);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      clearTimeout(requestTimer);
      setLoading(false);
    };
  }, [queryText, search, selected?.name]);

  return (
    <View onLayout={onFieldLayout}>
      <Text style={styles.filtersFieldLabel}>{label}</Text>
      <FilterFieldFrame
        styles={styles}
        icon={icon}
        right={
          selected || queryText.trim()
            ? (
              <Pressable hitSlop={8} style={styles.filtersInlineClear} onPress={() => { setQueryText(''); setItems([]); onChange(null); }}>
                <MaterialCommunityIcons name="close" size={18} color="#475569" />
              </Pressable>
            )
            : loading
              ? <ActivityIndicator size={14} color="#64748B" />
              : undefined
        }
      >
        <TextInput
          ref={inputRef}
          value={queryText}
          onChangeText={(value: string) => {
            setQueryText(value);
            if (!value.trim()) onChange(null);
          }}
          placeholder={placeholder}
          placeholderTextColor="#64748B"
          style={styles.filtersInnerTextInputContent}
          {...SEARCH_TEXT_INPUT_PROPS}
          onFocus={() => onInputFocus?.(inputRef)}
        />
      </FilterFieldFrame>
      {items.length ? (
        <Surface mode="flat" style={styles.filtersSuggestions}>
          {items.map((item) => (
            <List.Item
              key={item.guid}
              title={item.name}
              titleNumberOfLines={1}
              titleStyle={styles.filtersSuggestionTitle}
              onPress={() => {
                setQueryText(item.name);
                onChange(item);
                setItems([]);
              }}
              style={styles.filtersSuggestionItem}
            />
          ))}
        </Surface>
      ) : null}
    </View>
  );
}

function FilterInputField({
  styles,
  label,
  value,
  onChange,
  placeholder,
  icon,
  keyboardType,
  onInputFocus,
}: {
  styles: any;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  icon: string;
  keyboardType?: 'default' | 'number-pad' | 'decimal-pad';
  onInputFocus?: (inputRef: FilterKeyboardInputRef) => void;
}) {
  const inputRef = React.useRef<any>(null);
  return (
    <View style={styles.filtersInputWrap}>
      <Text style={styles.filtersFieldLabel}>{label}</Text>
      <FilterFieldFrame
        styles={styles}
        icon={icon}
        right={value ? (
          <Pressable hitSlop={8} style={styles.filtersInlineClear} onPress={() => onChange('')}>
            <MaterialCommunityIcons name="close" size={18} color="#475569" />
          </Pressable>
        ) : null}
      >
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          keyboardType={keyboardType}
          placeholderTextColor="#64748B"
          style={styles.filtersInnerTextInputContent}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          onFocus={() => onInputFocus?.(inputRef)}
        />
      </FilterFieldFrame>
    </View>
  );
}

function OrdersScreenSkeleton({ styles }: { styles: any }) {
  return (
    <View style={styles.ordersScreenSkeleton}>
      <OrdersListSkeleton styles={styles} />
    </View>
  );
}

function OrdersListSkeleton({ styles }: { styles: any }) {
  return (
    <View style={styles.ordersSkeletonList}>
      {Array.from({ length: 6 }).map((_, index) => (
        <Surface key={index} mode="flat" style={styles.ordersSkeletonCard}>
          <View style={[styles.ordersSkeletonLine, styles.ordersSkeletonLineTitle, index % 2 === 1 && styles.ordersSkeletonLineTitleShort]} />
          <View style={[styles.ordersSkeletonLine, styles.ordersSkeletonLineWide]} />
          <View style={[styles.ordersSkeletonLine, styles.ordersSkeletonLineMeta]} />
        </Surface>
      ))}
    </View>
  );
}

function OrdersInitialLoadingState({ styles }: { styles: any }) {
  return <OrdersScreenSkeleton styles={styles} />;
}

function OrdersEmptyState({ styles, filtered }: { styles: any; filtered: boolean }) {
  return (
    <View style={styles.ordersEmptyState}>
      <View style={styles.ordersEmptyIcon}>
        <MaterialCommunityIcons name={filtered ? 'filter-off-outline' : 'file-document-outline'} size={22} color="#64748B" />
      </View>
      <Text style={styles.ordersEmptyTitle}>{filtered ? 'Ничего не найдено' : 'Документов нет'}</Text>
      <Text style={styles.ordersEmptySubtitle}>
        {filtered ? 'Измените поиск или фильтр.' : 'Создайте новый заказ.'}
      </Text>
    </View>
  );
}

function OrdersPaginationFooter({
  styles,
  loading,
  error,
  onRetry,
}: {
  styles: any;
  loading: boolean;
  error?: string | null;
  onRetry: () => void;
}) {
  if (error) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Повторить загрузку документов"
        disabled={loading}
        onPress={onRetry}
        style={({ pressed }) => [styles.ordersPaginationRetry, pressed && !loading && styles.flatPressed]}
      >
        {loading ? (
          <ActivityIndicator size={14} color="#2563EB" />
        ) : (
          <MaterialCommunityIcons name="reload" size={15} color="#2563EB" />
        )}
        <Text style={styles.ordersPaginationRetryText}>Повторить загрузку</Text>
      </Pressable>
    );
  }
  if (!loading) return null;
  return (
    <View style={styles.ordersPaginationLoading}>
      <ActivityIndicator size="small" color="#2563EB" />
    </View>
  );
}

function DocumentOpenSkeleton({ styles, section }: { styles: any; section: EditorSection }) {
  if (section === 'items') {
    return (
      <View style={styles.documentSkeleton} accessibilityLabel="Загрузка товаров">
        <View style={styles.documentItemsSkeletonList}>
          {[0, 1, 2, 3].map((index) => (
            <View key={index} style={styles.documentItemSkeletonRow}>
              <View style={styles.documentItemImageSkeleton} />
              <View style={styles.documentItemBodySkeleton}>
                <View style={[styles.documentSkeletonLine, { width: index % 2 ? '82%' : '68%' }]} />
                <View style={styles.documentItemMetaSkeletonRow}>
                  <View style={styles.documentItemMetaSkeleton} />
                  <View style={styles.documentItemMetaSkeletonShort} />
                </View>
                <View style={styles.documentItemBottomSkeletonRow}>
                  <View style={styles.documentItemQuantitySkeleton} />
                  <View style={styles.documentItemAmountSkeleton} />
                </View>
              </View>
            </View>
          ))}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.documentSkeleton} accessibilityLabel="Загрузка шапки документа">
      <View style={styles.documentHeaderSkeletonGrid}>
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <View key={index} style={styles.documentHeaderFieldSkeleton}>
            <View style={[styles.documentSkeletonLabel, { width: index % 3 === 0 ? '38%' : '28%' }]} />
            <View style={[styles.documentSkeletonLine, { width: index % 2 === 0 ? '76%' : '62%' }]} />
          </View>
        ))}
        <View style={styles.documentHeaderFieldSkeletonWide}>
          <View style={[styles.documentSkeletonLabel, { width: '24%' }]} />
          <View style={[styles.documentSkeletonLine, { width: '86%' }]} />
          <View style={[styles.documentSkeletonLine, styles.documentSkeletonLineShort]} />
        </View>
      </View>
    </View>
  );
}

function DocumentBusyOverlay({ styles, label }: { styles: any; label: string }) {
  return (
    <View pointerEvents="auto" style={styles.documentBusyOverlay}>
      <LiquidGlassSurface
        pointerEvents="none"
        style={styles.documentBusyBlur}
        borderColor="rgba(226, 232, 240, 0.24)"
        overlayColor="rgba(248, 250, 252, 0.68)"
        blurIntensity={30}
        blurTint="light"
        specularOpacity={0.12}
        depthOpacity={0.03}
      />
      <Surface mode="flat" style={styles.documentBusyCard}>
        <ActivityIndicator size={24} color="#2563EB" />
        <Text style={styles.documentBusyTitle}>{label}</Text>
      </Surface>
    </View>
  );
}


function OrdersToolbar({
  styles,
  workspace,
  disabled = false,
  refreshing = false,
  onBack,
  onOpenFilters,
}: {
  styles: any;
  workspace: any;
  disabled?: boolean;
  refreshing?: boolean;
  onBack: () => void;
  onOpenFilters: () => void;
}) {
  const filters = workspace.filters;
  const setFilters = workspace.setFilters;
  const activeFilters = countActiveOrderFilters(filters);
  const [searchDraft, setSearchDraft] = React.useState(filters.search);

  React.useEffect(() => {
    setSearchDraft(filters.search);
  }, [filters.search]);

  React.useEffect(() => {
    if (searchDraft === filters.search) return undefined;
    const timer = setTimeout(() => {
      setFilters((prev: any) => (
        prev.search === searchDraft ? prev : { ...prev, search: searchDraft }
      ));
    }, 280);
    return () => clearTimeout(timer);
  }, [filters.search, searchDraft, setFilters]);

  const commitSearch = React.useCallback((value: string) => {
    setFilters((prev: any) => (
      prev.search === value ? prev : { ...prev, search: value }
    ));
  }, [setFilters]);

  return (
    <Surface mode="flat" style={styles.ordersToolbar}>
      <View style={styles.ordersCompactToolbarRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Назад к сервисам"
          disabled={disabled}
          onPress={onBack}
          hitSlop={4}
          style={({ pressed }) => [
            styles.ordersBackButton,
            disabled && styles.ordersToolbarButtonDisabled,
            pressed && !disabled && styles.ordersBackButtonPressed,
          ]}
        >
          <MaterialCommunityIcons name="arrow-left" size={22} color="#334155" />
        </Pressable>
        <Searchbar
          mode="bar"
          style={styles.ordersSearchbar}
          inputStyle={styles.ordersSearchbarInput}
          value={searchDraft}
          onChangeText={setSearchDraft}
          onClearIconPress={() => {
            setSearchDraft('');
            commitSearch('');
          }}
          onSubmitEditing={() => commitSearch(searchDraft)}
          placeholder="Поиск по номеру или клиенту"
          editable={!disabled}
          loading={!disabled && !refreshing && workspace.loadingOrders && workspace.ordersInitialLoadDone}
          elevation={0}
          iconColor="#475569"
          icon={({ color }) => <MaterialCommunityIcons name="magnify" size={22} color={color} />}
          placeholderTextColor="#64748B"
          searchAccessibilityLabel="Поиск по номеру или клиенту"
          clearAccessibilityLabel="Очистить поиск"
          {...SEARCH_TEXT_INPUT_PROPS}
          right={() => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={activeFilters ? `Открыть фильтры, применено: ${activeFilters}` : 'Открыть фильтры'}
              disabled={disabled}
              onPress={onOpenFilters}
              hitSlop={4}
              style={({ pressed }) => [
                styles.ordersSearchFilterButton,
                disabled && styles.ordersToolbarButtonDisabled,
                pressed && !disabled && styles.ordersSearchFilterButtonPressed,
              ]}
            >
              <MaterialCommunityIcons name="tune-variant" size={22} color={activeFilters ? '#2563EB' : '#475569'} />
              {activeFilters ? (
                <View style={styles.ordersFilterBadge}>
                  <Text style={styles.ordersFilterBadgeText}>{activeFilters}</Text>
                </View>
              ) : null}
            </Pressable>
          )}
        />
      </View>
      {workspace.ordersError ? (
        <View accessibilityLiveRegion="polite" style={styles.ordersErrorBanner}>
          <MaterialCommunityIcons name="alert-circle-outline" size={17} color="#B91C1C" />
          <Text selectable style={styles.ordersErrorBannerText}>
            {normalizeClientOrderUserErrorMessage(workspace.ordersError, 'Не удалось загрузить список документов')}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Закрыть сообщение об ошибке"
            hitSlop={6}
            onPress={() => workspace.setOrdersError(null)}
            style={({ pressed }) => [styles.ordersErrorDismissButton, pressed && styles.flatPressed]}
          >
            <MaterialCommunityIcons name="close" size={17} color="#991B1B" />
          </Pressable>
        </View>
      ) : null}
      {Platform.OS === 'web' ? <SendDeviceOrdersButton
        count={workspace.queuedDeviceDraftsCount}
        online={workspace.online}
        sending={workspace.syncingDeviceDrafts}
        disabled={disabled || workspace.submitting}
        onPress={() => void workspace.syncDeviceDrafts({ force: true })}
      /> : null}
    </Surface>
  );
}

function OrdersBottomBar({
  styles,
  entranceProgress,
  safeBottom,
  summary,
  loadingMetrics,
  calculatingProfit,
  disabled,
  onCalculateProfit,
  onCreate,
}: {
  styles: any;
  entranceProgress: Animated.Value;
  safeBottom: number;
  summary: ClientOrdersTodaySummary | null;
  loadingMetrics: boolean;
  calculatingProfit: boolean;
  disabled: boolean;
  onCalculateProfit: () => void;
  onCreate: () => void;
}) {
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const surfaceColor = withColorOpacity(backgroundColor, 0.9);
  const borderColor = withColorOpacity(textColor, 0.18);
  const createOpacity = entranceProgress.interpolate({
    inputRange: [0, 0.12, 0.65, 1],
    outputRange: [0, 0.2, 1, 1],
    extrapolate: 'clamp',
  });
  const createTranslateY = entranceProgress.interpolate({
    inputRange: [0, 0.65, 1],
    outputRange: [50, 0, 0],
    extrapolate: 'clamp',
  });
  const currency = summary?.currency || 'RUB';
  const ordersCount = summary ? String(Math.max(0, Math.trunc(Number(summary.ordersCount) || 0))) : '—';
  const clientsCount = summary ? String(Math.max(0, Math.trunc(Number(summary.clientsCount) || 0))) : '—';
  const totalAmount = summary && Number.isFinite(Number(summary.totalAmount))
    ? formatMoney(Number(summary.totalAmount), currency)
    : '—';
  const profit = summary?.profitAvailable && Number.isFinite(Number(summary.profit))
    ? formatMoney(Number(summary.profit), currency)
    : null;
  const markupPercent = getOrderMarkupPercent(summary);
  const profitColor = !summary?.profitAvailable
    ? '#64748B'
    : Number(summary.profit) < 0
      ? '#DC2626'
      : '#16A34A';

  return (
    <View style={styles.ordersBottomBar}>
      <Animated.View
        style={[
          styles.ordersBottomCreateWrap,
          { opacity: createOpacity, transform: [{ translateY: createTranslateY }] },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Создать новый заказ клиента"
          disabled={disabled}
          onPress={onCreate}
          style={({ pressed }) => [
            styles.ordersBottomCreateButton,
            disabled && styles.ordersToolbarButtonDisabled,
            pressed && !disabled && styles.flatPressed,
          ]}
        >
          <MaterialCommunityIcons name="file-document-plus-outline" size={23} color="#2563EB" />
          <Text style={styles.ordersBottomCreateText}>Новый заказ клиента</Text>
        </Pressable>
      </Animated.View>
      <LiquidGlassSurface
        borderColor={borderColor}
        overlayColor={surfaceColor}
        blurTint="light"
        blurIntensity={36}
        webBackdropFilter="blur(22px) saturate(160%)"
        style={[styles.ordersBottomGlass, { paddingBottom: Math.max(safeBottom, 8) + 8 }]}
      >
        <View style={styles.ordersBottomMetrics}>
          <View style={styles.ordersBottomMetricsRow}>
            <OrdersBottomMetric
              styles={styles}
              icon="file-document-outline"
              label="Заказы"
              value={ordersCount}
              loading={loadingMetrics}
              color="#2563EB"
            />
            <OrdersBottomMetric
              styles={styles}
              icon="cash-multiple"
              label="Сумма"
              value={totalAmount}
              loading={loadingMetrics}
              color="#2563EB"
            />
          </View>
          <View style={styles.ordersBottomMetricsRow}>
            <OrdersBottomMetric
              styles={styles}
              icon="account-multiple-outline"
              label="Клиенты"
              value={clientsCount}
              loading={loadingMetrics}
              color="#7C3AED"
            />
            <OrdersBottomMetric
              styles={styles}
              icon="chart-line"
              label="Прибыль"
              labelSuffix={markupPercent === null ? null : formatMarkupPercent(markupPercent)}
              value={profit ?? 'Рассчитать'}
              loading={loadingMetrics || (calculatingProfit && profit === null)}
              color={profitColor}
              action={profit === null && !loadingMetrics && !calculatingProfit ? onCalculateProfit : undefined}
            />
          </View>
        </View>
        <ReadSnapshotLabel hint={summaryFreshnessHint(summary)} label={summary?.refreshPending ? 'Предыдущие данные · обновляются' : 'Предыдущие данные'} />
      </LiquidGlassSurface>
    </View>
  );
}

function OrdersBottomMetric({
  styles,
  icon,
  label,
  labelSuffix,
  value,
  loading,
  color,
  action,
}: {
  styles: any;
  icon: string;
  label: string;
  labelSuffix?: string | null;
  value: string;
  loading: boolean;
  color: string;
  action?: () => void;
}) {
  const content = (
    <View style={[styles.ordersBottomMetric, action && styles.ordersBottomMetricPressable]}>
      <View style={styles.ordersBottomMetricIcon}>
        <MaterialCommunityIcons name={icon as any} size={20} color={color} />
      </View>
      <View style={styles.ordersBottomMetricText}>
        <View style={styles.metricLabelRow}>
          <Text style={styles.ordersBottomMetricLabel} numberOfLines={1}>{label}</Text>
          {labelSuffix ? <Text style={[styles.metricLabelSuffix, { color }]} numberOfLines={1}>{labelSuffix}</Text> : null}
        </View>
        {loading
          ? <View style={styles.ordersBottomMetricValueSkeleton} />
          : (
            <Text
              style={[styles.ordersBottomMetricValue, action && styles.ordersBottomMetricAction, { color }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.72}
            >
              {value}
            </Text>
          )}
      </View>
    </View>
  );
  return action ? (
    <Pressable accessibilityRole="button" accessibilityLabel="Рассчитать прибыль" onPress={action} style={({ pressed }) => [styles.ordersBottomMetricActionWrap, pressed && styles.flatPressed]}>
      {content}
    </Pressable>
  ) : content;
}

const PRIMARY_ORDER_FILTER_STATUSES = ['DRAFT', 'QUEUED', 'TO_SHIP', 'SHIPPING_IN_PROGRESS', 'IN_RESERVE', 'CLOSED', 'CANCELLED'];

function emptyUiOrderFilters(search = '') {
  return {
    search,
    statuses: [] as string[],
    counterpartyGuid: '',
    amountMin: '',
    amountMax: '',
    deliveryDateFrom: '',
    deliveryDateTo: '',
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

function FilterDateField({
  styles,
  label,
  value,
  onChange,
}: {
  styles: any;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <View style={styles.filtersInputWrap}>
      <Text style={styles.filtersFieldLabel}>{label}</Text>
      <DateTimeInput
        value={value || undefined}
        includeTime={false}
        quickActions={false}
        allowClear
        onClear={() => onChange('')}
        onChange={(iso) => onChange(String(iso || '').slice(0, 10))}
        renderTrigger={({ open, displayValue }) => (
          <FilterFieldFrame
            styles={styles}
            icon="calendar-outline"
            onPress={open}
            right={value ? (
              <Pressable
                hitSlop={8}
                style={styles.filtersInlineClear}
                onPress={(event) => {
                  event.stopPropagation();
                  onChange('');
                }}
              >
                <MaterialCommunityIcons name="close" size={18} color="#475569" />
              </Pressable>
            ) : (
              <MaterialCommunityIcons name="calendar-month-outline" size={18} color="#64748B" />
            )}
          >
            <Text style={styles.filtersSelectText} numberOfLines={1}>{displayValue || 'Не выбрано'}</Text>
          </FilterFieldFrame>
        )}
      />
    </View>
  );
}

function FilterStatusMultiField({
  styles,
  labels,
  value,
  onChange,
}: {
  styles: any;
  labels: Record<string, string>;
  value: string[];
  onChange: (value: string[]) => void;
}) {
  const [showAll, setShowAll] = React.useState(false);
  const selected = new Set(value || []);
  const allOptions = Object.entries(labels).map(([status, label]) => ({ status, label }));
  const primary = PRIMARY_ORDER_FILTER_STATUSES
    .filter((status) => labels[status])
    .map((status) => ({ status, label: labels[status] }));
  const options = showAll ? allOptions : primary;
  const toggle = (status: string) => {
    const next = new Set(selected);
    if (next.has(status)) next.delete(status);
    else next.add(status);
    onChange(Array.from(next));
  };
  return (
    <View>
      <View style={styles.filtersSectionHeaderRow}>
        <Text style={styles.filtersFieldLabel}>Статус документа</Text>
        {selected.size ? (
          <Pressable onPress={() => onChange([])} hitSlop={8}>
            <Text style={styles.filtersLinkText}>Сбросить</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.filtersStatusGrid}>
        {options.map((item) => {
          const active = selected.has(item.status);
          const icon = filterStatusIcon(item.status);
          return (
            <Pressable
              key={item.status}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: active }}
              onPress={() => toggle(item.status)}
              style={({ pressed }) => [styles.filtersStatusChip, active && styles.filtersStatusChipActive, pressed && styles.flatPressed]}
            >
              <MaterialCommunityIcons name={icon.name as any} size={15} color={active ? '#2563EB' : icon.color} />
              <Text style={[styles.filtersStatusChipText, active && styles.filtersStatusChipTextActive]} numberOfLines={1}>{item.label}</Text>
              {active ? <MaterialCommunityIcons name="check" size={14} color="#2563EB" /> : null}
            </Pressable>
          );
        })}
      </View>
      <Pressable onPress={() => setShowAll((prev) => !prev)} style={styles.filtersShowAllButton}>
        <Text style={styles.filtersShowAllText}>{showAll ? 'Скрыть редкие статусы' : 'Показать все статусы'}</Text>
        <MaterialCommunityIcons name={showAll ? 'chevron-up' : 'chevron-down'} size={18} color="#2563EB" />
      </Pressable>
    </View>
  );
}

function OrdersFiltersFullscreen({
  styles,
  visible,
  filters,
  statusLabels,
  syncLabels,
  organizations,
  filterOrganization,
  filterCounterparty,
  filterWarehouse,
  filterPriceType,
  searchCounterparties,
  searchWarehouses,
  searchPriceTypes,
  onApply,
  onReset,
  onClose,
}: {
  styles: any;
  visible: boolean;
  topOffset: number;
  filters: any;
  statusLabels: Record<string, string>;
  syncLabels: Record<string, string>;
  organizations: ClientOrderOrganization[];
  filterOrganization: ClientOrderOrganization | null;
  filterCounterparty: ClientOrderCounterpartyOption | null;
  filterWarehouse: ClientOrderWarehouseOption | null;
  filterPriceType: ClientOrderPriceTypeOption | null;
  searchCounterparties: (args: { search: string; limit: number; offset: number }) => Promise<{ items: ClientOrderCounterpartyOption[] }>;
  searchWarehouses: (args: { search: string; limit: number; offset: number }) => Promise<{ items: ClientOrderWarehouseOption[] }>;
  searchPriceTypes: (args: { search: string; limit: number; offset: number }) => Promise<{ items: ClientOrderPriceTypeOption[] }>;
  onApply: (value: {
    filters: any;
    organization: ClientOrderOrganization | null;
    counterparty: ClientOrderCounterpartyOption | null;
    warehouse: ClientOrderWarehouseOption | null;
    priceType: ClientOrderPriceTypeOption | null;
  }) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = React.useState<any>(filters);
  const [draftOrganization, setDraftOrganization] = React.useState<ClientOrderOrganization | null>(filterOrganization);
  const [draftCounterparty, setDraftCounterparty] = React.useState<ClientOrderCounterpartyOption | null>(filterCounterparty);
  const [draftWarehouse, setDraftWarehouse] = React.useState<ClientOrderWarehouseOption | null>(filterWarehouse);
  const [draftPriceType, setDraftPriceType] = React.useState<ClientOrderPriceTypeOption | null>(filterPriceType);
  const [showAdvanced, setShowAdvanced] = React.useState(false);
  const [lookupKind, setLookupKind] = React.useState<'status' | 'organization' | 'counterparty' | 'warehouse' | null>(null);

  React.useEffect(() => {
    if (!visible) return;
    setDraft({ ...filters, statuses: Array.isArray(filters.statuses) ? filters.statuses : [] });
    setDraftOrganization(filterOrganization || organizations.find((item) => item.guid === filters.organizationGuid) || null);
    setDraftCounterparty(filterCounterparty);
    setDraftWarehouse(filterWarehouse);
    setDraftPriceType(filterPriceType);
    setShowAdvanced(false);
    setLookupKind(null);
  }, [filterCounterparty, filterOrganization, filterPriceType, filterWarehouse, filters, organizations, visible]);

  React.useEffect(() => {
    if (!visible || Platform.OS === 'web') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (lookupKind) {
        setLookupKind(null);
        return true;
      }
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [lookupKind, onClose, visible]);

  const patchDraft = React.useCallback((patch: Record<string, unknown>) => {
    setDraft((prev: any) => ({ ...prev, ...patch }));
  }, []);

  const searchOrganizations = React.useCallback(async ({ search, limit, offset }: { search: string; limit: number; offset: number }) => {
    const normalized = search.trim().toLocaleLowerCase('ru');
    const source = normalized
      ? organizations.filter((item) => [item.name, item.code, item.guid].some((value) => String(value || '').toLocaleLowerCase('ru').includes(normalized)))
      : organizations;
    return { items: source.slice(offset, offset + limit) };
  }, [organizations]);

  const resetDraft = React.useCallback(() => {
    const next = emptyUiOrderFilters(filters.search || '');
    setDraft(next);
    setDraftOrganization(null);
    setDraftCounterparty(null);
    setDraftWarehouse(null);
    setDraftPriceType(null);
    onReset();
  }, [filters.search, onReset]);

  const applyDraft = React.useCallback(() => {
    onApply({
      filters: {
        ...draft,
        statuses: Array.isArray(draft.statuses) ? draft.statuses : [],
        organizationGuid: draftOrganization?.guid || '',
        counterpartyGuid: draftCounterparty?.guid || '',
        warehouseGuid: draftWarehouse?.guid || '',
        priceTypeGuid: draftPriceType?.guid || '',
      },
      organization: draftOrganization,
      counterparty: draftCounterparty,
      warehouse: draftWarehouse,
      priceType: draftPriceType,
    });
  }, [draft, draftCounterparty, draftOrganization, draftPriceType, draftWarehouse, onApply]);

  const syncOptions = React.useMemo<FilterSelectOption[]>(() => [
    { value: '', label: 'Любая синхронизация', icon: 'sync', color: '#2563EB' },
    ...Object.entries(syncLabels).map(([value, label]) => ({
      value,
      label: String(label),
      icon: value === 'ERROR' || value === 'CONFLICT' || value === 'FAILED' ? 'alert-circle-outline' : 'sync',
      color: value === 'ERROR' || value === 'CONFLICT' || value === 'FAILED' ? '#B91C1C' : '#64748B',
    })),
  ], [syncLabels]);
  const numberOptions = React.useMemo<FilterSelectOption[]>(() => [
    { value: '', label: 'Любой номер 1С', icon: 'numeric', color: '#2563EB' },
    { value: 'yes', label: 'Есть номер 1С', icon: 'check-circle-outline', color: '#166534' },
    { value: 'no', label: 'Без номера 1С', icon: 'minus-circle-outline', color: '#B91C1C' },
  ], []);
  const draftStatuses = React.useMemo(
    () => (Array.isArray(draft.statuses) ? draft.statuses.filter(Boolean) : []),
    [draft.statuses]
  );
  const statusFieldValue = React.useMemo(() => {
    if (!draftStatuses.length) return 'Все статусы';
    if (draftStatuses.length === 1) return statusLabels[draftStatuses[0]] || draftStatuses[0];
    return `${draftStatuses.length} выбрано`;
  }, [draftStatuses, statusLabels]);

  if (!visible) return null;

  return (
    <Portal>
      <View style={styles.filtersFullscreenRoot}>
        <Surface mode="flat" style={[styles.filtersFullscreenHeader, { paddingTop: Math.max(insets.top, 10) + 8 }]}>
          <View style={styles.filtersFullscreenHeaderRow}>
            <Text style={styles.filtersFullscreenTitle}>Фильтр документов</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Закрыть фильтр" onPress={onClose} style={({ pressed }) => [styles.filtersCloseButton, pressed && styles.flatPressed]}>
              <MaterialCommunityIcons name="close" size={22} color="#0F172A" />
            </Pressable>
          </View>
        </Surface>

        <ScrollView
          style={styles.filtersFullscreenScroll}
          contentContainerStyle={[styles.filtersFullscreenContent, { paddingBottom: Math.max(insets.bottom, 10) + 84 }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <View style={styles.filtersDocumentFieldsBlock}>
            <FlatDocumentField
              label="Статус документа"
              value={statusFieldValue}
              icon="filter-variant"
              onPress={() => setLookupKind('status')}
              onReset={draftStatuses.length ? () => patchDraft({ statuses: [] }) : undefined}
              resetIcon="close"
            />
            <FlatDocumentField
              label="Организация"
              value={draftOrganization?.name || 'Все организации'}
              icon="office-building-outline"
              onPress={() => setLookupKind('organization')}
              onReset={draftOrganization ? () => {
                setDraftOrganization(null);
                patchDraft({ organizationGuid: '' });
              } : undefined}
              resetIcon="close"
            />
            <FlatDocumentField
              label="Контрагент"
              value={draftCounterparty?.name || 'Все контрагенты'}
              icon="account-outline"
              onPress={() => setLookupKind('counterparty')}
              onReset={draftCounterparty ? () => {
                setDraftCounterparty(null);
                patchDraft({ counterpartyGuid: '' });
              } : undefined}
              resetIcon="close"
            />
            <FlatDocumentField
              label="Склад"
              value={draftWarehouse?.name || 'Все склады'}
              icon="warehouse"
              onPress={() => setLookupKind('warehouse')}
              onReset={draftWarehouse ? () => {
                setDraftWarehouse(null);
                patchDraft({ warehouseGuid: '' });
              } : undefined}
              resetIcon="close"
            />
          </View>

          <View style={styles.filtersAmountRow}>
            <FilterDateField styles={styles} label="Отгрузка с" value={draft.deliveryDateFrom || ''} onChange={(deliveryDateFrom) => patchDraft({ deliveryDateFrom })} />
            <FilterDateField styles={styles} label="Отгрузка по" value={draft.deliveryDateTo || ''} onChange={(deliveryDateTo) => patchDraft({ deliveryDateTo })} />
          </View>

          <View style={styles.filtersAmountRow}>
            <FilterInputField styles={styles} label="Сумма от" value={draft.amountMin || ''} onChange={(amountMin) => patchDraft({ amountMin })} placeholder="От" icon="cash" keyboardType="decimal-pad" />
            <FilterInputField styles={styles} label="Сумма до" value={draft.amountMax || ''} onChange={(amountMax) => patchDraft({ amountMax })} placeholder="До" icon="cash" keyboardType="decimal-pad" />
          </View>

          <Pressable onPress={() => setShowAdvanced((prev) => !prev)} style={styles.filtersAdvancedToggle}>
            <Text style={styles.filtersAdvancedToggleText}>{showAdvanced ? 'Скрыть дополнительные фильтры' : 'Показать все фильтры'}</Text>
            <MaterialCommunityIcons name={showAdvanced ? 'chevron-up' : 'chevron-down'} size={20} color="#2563EB" />
          </Pressable>

          {showAdvanced ? (
            <View style={styles.filtersAdvancedBlock}>
              <FilterSelectField styles={styles} label="Синхронизация" value={draft.syncState || ''} options={syncOptions} onChange={(syncState) => patchDraft({ syncState })} />
              <FilterFieldFrame
                styles={styles}
                icon="alert-circle-outline"
                onPress={() => patchDraft({ onlyProblems: !draft.onlyProblems })}
                right={draft.onlyProblems ? <MaterialCommunityIcons name="check" size={18} color="#2563EB" /> : <MaterialCommunityIcons name="chevron-right" size={18} color="#94A3B8" />}
              >
                <Text style={[styles.filtersToggleText, draft.onlyProblems && styles.filtersToggleTextActive]}>Только проблемные</Text>
              </FilterFieldFrame>
              <FilterLookupField
                styles={styles}
                label="Вид цены"
                icon="tag-outline"
                selected={draftPriceType}
                placeholder="Начните вводить вид цены"
                search={searchPriceTypes}
                onChange={(priceType) => {
                  setDraftPriceType(priceType);
                  patchDraft({ priceTypeGuid: priceType?.guid || '' });
                }}
              />
              <View style={styles.filtersAmountRow}>
                <FilterDateField styles={styles} label="Изменен от" value={draft.updatedFrom || ''} onChange={(updatedFrom) => patchDraft({ updatedFrom })} />
                <FilterDateField styles={styles} label="Изменен до" value={draft.updatedTo || ''} onChange={(updatedTo) => patchDraft({ updatedTo })} />
              </View>
              <View style={styles.filtersAmountRow}>
                <FilterInputField styles={styles} label="Позиций от" value={draft.itemsMin || ''} onChange={(itemsMin) => patchDraft({ itemsMin })} placeholder="От" icon="format-list-numbered" keyboardType="number-pad" />
                <FilterInputField styles={styles} label="Позиций до" value={draft.itemsMax || ''} onChange={(itemsMax) => patchDraft({ itemsMax })} placeholder="До" icon="format-list-numbered" keyboardType="number-pad" />
              </View>
              <FilterSelectField styles={styles} label="Номер 1С" value={draft.hasNumber1c || ''} options={numberOptions} onChange={(hasNumber1c) => patchDraft({ hasNumber1c })} />
            </View>
          ) : null}
        </ScrollView>

        <Surface mode="flat" style={[styles.filtersFullscreenFooter, { paddingBottom: Math.max(insets.bottom, 10) + 8 }]}>
          <PaperButton mode="outlined" onPress={resetDraft} style={styles.filtersFullscreenFooterButton} labelStyle={styles.filtersFullscreenFooterLabel} contentStyle={styles.filtersFullscreenFooterContent}>
            Сбросить
          </PaperButton>
          <PaperButton mode="contained" onPress={applyDraft} buttonColor="#2563EB" textColor="#FFFFFF" style={styles.filtersFullscreenFooterButton} labelStyle={styles.filtersFullscreenFooterLabel} contentStyle={styles.filtersFullscreenFooterContent}>
            Готово
          </PaperButton>
        </Surface>
        {lookupKind === 'status' ? (
          <FilterStatusPickerPanel
            styles={styles}
            topInset={insets.top}
            bottomInset={insets.bottom}
            labels={statusLabels}
            value={draftStatuses}
            onChange={(statuses) => patchDraft({ statuses })}
            onApply={applyDraft}
            onClose={() => setLookupKind(null)}
          />
        ) : lookupKind ? (
          <FilterLookupPickerPanel
            renderSearch={(props) => <CompactSearchbar {...props} />}
            styles={styles}
            topInset={insets.top}
            bottomInset={insets.bottom}
            title={lookupKind === 'organization' ? 'Организация' : lookupKind === 'warehouse' ? 'Склад' : 'Контрагент'}
            icon={lookupKind === 'organization' ? 'office-building-outline' : lookupKind === 'warehouse' ? 'warehouse' : 'account-outline'}
            selectedGuid={lookupKind === 'organization' ? draftOrganization?.guid : lookupKind === 'warehouse' ? draftWarehouse?.guid : draftCounterparty?.guid}
            placeholder={lookupKind === 'organization' ? 'Название или код' : lookupKind === 'warehouse' ? 'Название склада' : 'Название, ИНН или КПП'}
            search={(lookupKind === 'organization' ? searchOrganizations : lookupKind === 'warehouse' ? searchWarehouses : searchCounterparties) as any}
            onApply={applyDraft}
            onReset={() => {
              if (lookupKind === 'organization') {
                setDraftOrganization(null);
                patchDraft({ organizationGuid: '' });
              } else if (lookupKind === 'warehouse') {
                setDraftWarehouse(null);
                patchDraft({ warehouseGuid: '' });
              } else if (lookupKind === 'counterparty') {
                setDraftCounterparty(null);
                patchDraft({ counterpartyGuid: '' });
              }
            }}
            onClose={() => setLookupKind(null)}
            onSelect={(item: any) => {
              if (lookupKind === 'organization') {
                const organization = item as ClientOrderOrganization;
                setDraftOrganization(organization);
                patchDraft({ organizationGuid: organization.guid });
              } else if (lookupKind === 'warehouse') {
                const warehouse = item as ClientOrderWarehouseOption;
                setDraftWarehouse(warehouse);
                patchDraft({ warehouseGuid: warehouse.guid });
              } else {
                const counterparty = item as ClientOrderCounterpartyOption;
                setDraftCounterparty(counterparty);
                patchDraft({ counterpartyGuid: counterparty.guid });
              }
            }}
          />
        ) : null}
      </View>
    </Portal>
  );
}

function FilterStatusPickerPanel({
  styles,
  topInset,
  bottomInset,
  labels,
  value,
  onChange,
  onApply,
  onClose,
}: {
  styles: any;
  topInset: number;
  bottomInset: number;
  labels: Record<string, string>;
  value: string[];
  onChange: (value: string[]) => void;
  onApply: () => void;
  onClose: () => void;
}) {
  const [showAll, setShowAll] = React.useState(false);
  const selected = React.useMemo(() => new Set(value || []), [value]);
  const allOptions = React.useMemo(() => Object.entries(labels).map(([status, label]) => ({ status, label })), [labels]);
  const primary = React.useMemo(() => PRIMARY_ORDER_FILTER_STATUSES
    .filter((status) => labels[status])
    .map((status) => ({ status, label: labels[status] })), [labels]);
  const options = showAll ? allOptions : primary;
  const toggleStatus = React.useCallback((status: string) => {
    const next = new Set(selected);
    if (next.has(status)) next.delete(status);
    else next.add(status);
    onChange(Array.from(next));
  }, [onChange, selected]);

  return (
    <View style={styles.filtersLookupOverlay}>
      <Surface mode="flat" style={[styles.filtersFullscreenHeader, { paddingTop: Math.max(topInset, 10) + 8 }]}>
        <View style={styles.filtersFullscreenHeaderRow}>
          <View style={styles.filtersLookupTitleRow}>
            <MaterialCommunityIcons name="filter-variant" size={20} color="#2563EB" />
            <Text style={styles.filtersFullscreenTitle}>Статус документа</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Закрыть выбор статусов" onPress={onClose} style={({ pressed }) => [styles.filtersCloseButton, pressed && styles.flatPressed]}>
            <MaterialCommunityIcons name="close" size={22} color="#0F172A" />
          </Pressable>
        </View>
      </Surface>
      <View style={styles.filtersStatusPickerToolbar}>
        <Pressable onPress={() => onChange([])} disabled={!selected.size} style={({ pressed }) => [styles.filtersStatusResetButton, !selected.size && styles.disabled, pressed && !!selected.size && styles.flatPressed]}>
          <Text style={styles.filtersStatusResetText}>Сбросить</Text>
        </Pressable>
        <Pressable onPress={() => setShowAll((prev) => !prev)} style={({ pressed }) => [styles.filtersStatusResetButton, pressed && styles.flatPressed]}>
          <Text style={styles.filtersStatusResetText}>{showAll ? 'Основные' : 'Все статусы'}</Text>
        </Pressable>
      </View>
      <ScrollView
        style={styles.filtersLookupList}
        contentContainerStyle={[styles.filtersLookupListContent, { paddingBottom: Math.max(bottomInset, 10) + 86 }]}
      >
        {options.map((item) => {
          const active = selected.has(item.status);
          const icon = filterStatusIcon(item.status);
          return (
            <Pressable
              key={item.status}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: active }}
              onPress={() => toggleStatus(item.status)}
              style={({ pressed }) => [styles.filtersLookupRow, active && styles.filtersLookupRowSelected, pressed && styles.flatPressed]}
            >
              <MaterialCommunityIcons name={icon.name as any} size={19} color={active ? '#2563EB' : icon.color} />
              <View style={styles.filtersLookupRowText}>
                <Text style={styles.filtersLookupRowTitle} numberOfLines={1}>{item.label}</Text>
              </View>
              {active ? (
                <MaterialCommunityIcons name="check-circle" size={21} color="#16A34A" />
              ) : (
                <MaterialCommunityIcons name="checkbox-blank-circle-outline" size={21} color="#CBD5E1" />
              )}
            </Pressable>
          );
        })}
      </ScrollView>
      <Surface mode="flat" style={[styles.filtersFullscreenFooter, { paddingBottom: Math.max(bottomInset, 10) + 8 }]}>
        <PaperButton mode="outlined" onPress={() => onChange([])} disabled={!selected.size} style={styles.filtersFullscreenFooterButton} labelStyle={styles.filtersFullscreenFooterLabel} contentStyle={styles.filtersFullscreenFooterContent}>
          Сбросить
        </PaperButton>
        <PaperButton mode="contained" onPress={onApply} buttonColor="#2563EB" textColor="#FFFFFF" style={styles.filtersFullscreenFooterButton} labelStyle={styles.filtersFullscreenFooterLabel} contentStyle={styles.filtersFullscreenFooterContent}>
          Готово
        </PaperButton>
      </Surface>
    </View>
  );
}


function OrdersFiltersBottomSheet({
  styles,
  visible,
  topOffset,
  status,
  amountMin,
  amountMax,
  deliveryDateFrom,
  deliveryDateTo,
  updatedFrom,
  updatedTo,
  itemsMin,
  itemsMax,
  syncState,
  organizationGuid,
  hasNumber1c,
  onlyProblems,
  statusLabels,
  syncLabels,
  organizations,
  filterCounterparty,
  filterWarehouse,
  filterPriceType,
  onStatusChange,
  onAmountMinChange,
  onAmountMaxChange,
  onDeliveryDateFromChange,
  onDeliveryDateToChange,
  onUpdatedFromChange,
  onUpdatedToChange,
  onItemsMinChange,
  onItemsMaxChange,
  onSyncStateChange,
  onOrganizationChange,
  onHasNumber1cChange,
  onOnlyProblemsChange,
  onCounterpartyChange,
  onWarehouseChange,
  onPriceTypeChange,
  searchCounterparties,
  searchWarehouses,
  searchPriceTypes,
  onReset,
  onClose,
}: {
  styles: any;
  visible: boolean;
  topOffset: number;
  status: string;
  amountMin: string;
  amountMax: string;
  deliveryDateFrom: string;
  deliveryDateTo: string;
  updatedFrom: string;
  updatedTo: string;
  itemsMin: string;
  itemsMax: string;
  syncState: string;
  organizationGuid: string;
  hasNumber1c: string;
  onlyProblems: boolean;
  statusLabels: Record<string, string>;
  syncLabels: Record<string, string>;
  organizations: ClientOrderOrganization[];
  filterCounterparty: ClientOrderCounterpartyOption | null;
  filterWarehouse: ClientOrderWarehouseOption | null;
  filterPriceType: ClientOrderPriceTypeOption | null;
  onStatusChange: (status: string) => void;
  onAmountMinChange: (value: string) => void;
  onAmountMaxChange: (value: string) => void;
  onDeliveryDateFromChange: (value: string) => void;
  onDeliveryDateToChange: (value: string) => void;
  onUpdatedFromChange: (value: string) => void;
  onUpdatedToChange: (value: string) => void;
  onItemsMinChange: (value: string) => void;
  onItemsMaxChange: (value: string) => void;
  onSyncStateChange: (value: string) => void;
  onOrganizationChange: (value: string) => void;
  onHasNumber1cChange: (value: string) => void;
  onOnlyProblemsChange: (value: boolean) => void;
  onCounterpartyChange: (counterparty: ClientOrderCounterpartyOption | null) => void;
  onWarehouseChange: (warehouse: ClientOrderWarehouseOption | null) => void;
  onPriceTypeChange: (priceType: ClientOrderPriceTypeOption | null) => void;
  searchCounterparties: (args: { search: string; limit: number; offset: number }) => Promise<{ items: ClientOrderCounterpartyOption[] }>;
  searchWarehouses: (args: { search: string; limit: number; offset: number }) => Promise<{ items: ClientOrderWarehouseOption[] }>;
  searchPriceTypes: (args: { search: string; limit: number; offset: number }) => Promise<{ items: ClientOrderPriceTypeOption[] }>;
  onReset: () => void;
  onClose: () => void;
}) {
  const [filtersScrollOffset, setFiltersScrollOffset] = React.useState(0);
  const [keyboardVisible, setKeyboardVisible] = React.useState(false);
  const { height: windowHeight } = useWindowDimensions();
  const filtersScrollRef = React.useRef<any>(null);
  const filtersKeyboardTopRef = React.useRef<number | null>(null);
  const filtersFocusedFieldRef = React.useRef<FilterKeyboardFieldKey | null>(null);
  const filtersFocusedInputRef = React.useRef<FilterKeyboardInputRef | null>(null);
  const filtersFieldLayoutsRef = React.useRef<Partial<Record<FilterKeyboardFieldKey, { y: number; height: number }>>>({});
  const filtersFocusTimersRef = React.useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const insets = useSafeAreaInsets();
  const filtersFooterBottomPadding = Math.max(insets.bottom, 10) + 8;
  const filtersKeyboardPadding = Math.min(420, Math.max(280, Math.round(windowHeight * 0.36)));
  const filtersContentBottomPadding = keyboardVisible ? filtersKeyboardPadding : 10;

  const clearFiltersFocusTimers = React.useCallback(() => {
    filtersFocusTimersRef.current.forEach((timer) => clearTimeout(timer));
    filtersFocusTimersRef.current = [];
  }, []);

  const scrollFilterFieldIntoView = React.useCallback((key: FilterKeyboardFieldKey, inputRef?: FilterKeyboardInputRef | null) => {
    const keyboardTop = filtersKeyboardTopRef.current;
    if (keyboardTop === null) return;
    const field = filtersFieldLayoutsRef.current[key];
    const scrollView = filtersScrollRef.current;
    const scrollResponder = scrollView?.getScrollResponder?.() || scrollView;
    const inputNode = inputRef?.current;

    const liftField = () => {
      setKeyboardVisible(true);
      if (inputNode && scrollResponder?.scrollResponderScrollNativeHandleToKeyboard) {
        try {
          scrollResponder.scrollResponderScrollNativeHandleToKeyboard(inputNode, 112, true);
          return;
        } catch {
          // Fallback ниже использует сохранённую позицию поля.
        }
      }
      if (field) {
        scrollView?.scrollTo?.({
          y: Math.max(0, field.y - 72),
          animated: true,
        });
      }
    };

    if (!inputNode) {
      if (field) liftField();
      return;
    }
    measureTargetInWindow(inputNode, (rect) => {
      const fieldBottom = rect.y + rect.height;
      const visibleBottom = keyboardTop - 24;
      if (fieldBottom <= visibleBottom) return;
      liftField();
    });
  }, []);

  const scheduleFilterFieldScroll = React.useCallback((key: FilterKeyboardFieldKey, inputRef?: FilterKeyboardInputRef) => {
    filtersFocusedFieldRef.current = key;
    filtersFocusedInputRef.current = inputRef || null;
    clearFiltersFocusTimers();
    [0, 80, 180, 320, 520, 760].forEach((delay) => {
      const timer = setTimeout(() => scrollFilterFieldIntoView(key, inputRef || filtersFocusedInputRef.current), delay);
      filtersFocusTimersRef.current.push(timer);
    });
  }, [clearFiltersFocusTimers, scrollFilterFieldIntoView]);

  const handleFilterFieldLayout = React.useCallback((key: FilterKeyboardFieldKey, event: LayoutChangeEvent) => {
    const { y, height } = event.nativeEvent.layout;
    filtersFieldLayoutsRef.current[key] = { y, height };
  }, []);

  React.useEffect(() => {
    if (visible) {
      setFiltersScrollOffset(0);
      filtersFocusedFieldRef.current = null;
      filtersFocusedInputRef.current = null;
    } else {
      setKeyboardVisible(false);
      filtersKeyboardTopRef.current = null;
      clearFiltersFocusTimers();
    }
  }, [clearFiltersFocusTimers, visible]);

  React.useEffect(() => {
    const showSubscription = Keyboard.addListener('keyboardDidShow', (event) => {
      filtersKeyboardTopRef.current = event.endCoordinates?.screenY ?? null;
      const focusedField = filtersFocusedFieldRef.current;
      if (focusedField) {
        scheduleFilterFieldScroll(focusedField, filtersFocusedInputRef.current || undefined);
      }
    });
    const hideSubscription = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardVisible(false);
      filtersKeyboardTopRef.current = null;
      filtersFocusedFieldRef.current = null;
      filtersFocusedInputRef.current = null;
      clearFiltersFocusTimers();
    });
    return () => {
      showSubscription.remove();
      hideSubscription.remove();
      clearFiltersFocusTimers();
    };
  }, [clearFiltersFocusTimers, scheduleFilterFieldScroll]);

  const statusOptions = React.useMemo<FilterSelectOption[]>(() => [
    { value: '', label: 'Все статусы', icon: 'filter-variant', color: '#2563EB' },
    ...Object.entries(statusLabels).map(([value, label]) => ({ value, label: String(label), icon: filterStatusIcon(value).name, color: filterStatusIcon(value).color })),
  ], [statusLabels]);
  const syncOptions = React.useMemo<FilterSelectOption[]>(() => [
    { value: '', label: 'Любая синхронизация', icon: 'sync', color: '#2563EB' },
    ...Object.entries(syncLabels).map(([value, label]) => ({ value, label: String(label), icon: value === 'ERROR' || value === 'FAILED' ? 'alert-circle-outline' : 'sync', color: value === 'ERROR' || value === 'FAILED' ? '#B91C1C' : '#64748B' })),
  ], [syncLabels]);
  const organizationOptions = React.useMemo<FilterSelectOption[]>(() => [
    { value: '', label: 'Все организации', icon: 'office-building-outline', color: '#2563EB' },
    ...organizations.map((item) => ({ value: item.guid, label: item.name, icon: 'office-building-outline', color: '#64748B' })),
  ], [organizations]);
  const numberOptions = React.useMemo<FilterSelectOption[]>(() => [
    { value: '', label: 'Любой номер 1С', icon: 'numeric', color: '#2563EB' },
    { value: 'yes', label: 'Есть номер 1С', icon: 'check-circle-outline', color: '#166534' },
    { value: 'no', label: 'Без номера 1С', icon: 'minus-circle-outline', color: '#B91C1C' },
  ], []);

  return (
    <PickerBottomSheet
      styles={styles}
      visible={visible}
      topOffset={topOffset}
      title="Фильтры"
      onClose={onClose}
      minHeight={360}
      sheetStyle={styles.filtersPickerSheet}
      contentScrollOffset={filtersScrollOffset}
      enableContentDrag
      closeDragDistance={8}
      closeOnDragMove
      initialSnapIndex={1}
      keyboardTopInset={topOffset}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      androidKeyboardInputMode="adjustPan"
      enableBlurKeyboardOnGesture
    >
      <SheetScrollView
        ref={filtersScrollRef}
        style={styles.filtersScroll}
        contentContainerStyle={[styles.filtersForm, { paddingBottom: filtersContentBottomPadding }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        nestedScrollEnabled
        scrollEventThrottle={16}
        onScroll={(event: NativeSyntheticEvent<NativeScrollEvent>) => setFiltersScrollOffset(event.nativeEvent.contentOffset.y <= 1 ? 0 : 2)}
      >
        <FilterSelectField styles={styles} label="Статус" value={status} options={statusOptions} onChange={onStatusChange} />
        <FilterSelectField styles={styles} label="Синхронизация" value={syncState} options={syncOptions} onChange={onSyncStateChange} />
        <FilterSelectField styles={styles} label="Номер 1С" value={hasNumber1c} options={numberOptions} onChange={onHasNumber1cChange} />
        <FilterFieldFrame
          styles={styles}
          icon="alert-circle-outline"
          onPress={() => onOnlyProblemsChange(!onlyProblems)}
          right={onlyProblems ? (
            <Pressable
              onPress={(event) => {
                event.stopPropagation();
                onOnlyProblemsChange(false);
              }}
              hitSlop={8}
              style={styles.filtersInlineClear}
            >
              <MaterialCommunityIcons name="close" size={18} color="#475569" />
            </Pressable>
          ) : (
            <MaterialCommunityIcons name="chevron-right" size={18} color="#94A3B8" />
          )}
        >
          <Text style={[styles.filtersToggleText, onlyProblems && styles.filtersToggleTextActive]}>Только проблемные</Text>
        </FilterFieldFrame>
        <View style={styles.filtersAmountRow} onLayout={(event) => handleFilterFieldLayout('deliveryDates', event)}>
          <FilterInputField styles={styles} label="Дата отгрузки от" value={deliveryDateFrom} onChange={onDeliveryDateFromChange} placeholder="От" icon="calendar-outline" onInputFocus={(inputRef) => scheduleFilterFieldScroll('deliveryDates', inputRef)} />
          <FilterInputField styles={styles} label="Дата отгрузки до" value={deliveryDateTo} onChange={onDeliveryDateToChange} placeholder="До" icon="calendar-outline" onInputFocus={(inputRef) => scheduleFilterFieldScroll('deliveryDates', inputRef)} />
        </View>
        <View style={styles.filtersAmountRow} onLayout={(event) => handleFilterFieldLayout('updatedDates', event)}>
          <FilterInputField styles={styles} label="Дата изменения от" value={updatedFrom} onChange={onUpdatedFromChange} placeholder="От" icon="calendar-clock-outline" onInputFocus={(inputRef) => scheduleFilterFieldScroll('updatedDates', inputRef)} />
          <FilterInputField styles={styles} label="Дата изменения до" value={updatedTo} onChange={onUpdatedToChange} placeholder="До" icon="calendar-clock-outline" onInputFocus={(inputRef) => scheduleFilterFieldScroll('updatedDates', inputRef)} />
        </View>
        <View style={styles.filtersAmountRow} onLayout={(event) => handleFilterFieldLayout('amount', event)}>
          <FilterInputField styles={styles} label="Сумма от" value={amountMin} onChange={onAmountMinChange} placeholder="От" icon="cash" keyboardType="decimal-pad" onInputFocus={(inputRef) => scheduleFilterFieldScroll('amount', inputRef)} />
          <FilterInputField styles={styles} label="Сумма до" value={amountMax} onChange={onAmountMaxChange} placeholder="До" icon="cash" keyboardType="decimal-pad" onInputFocus={(inputRef) => scheduleFilterFieldScroll('amount', inputRef)} />
        </View>
        <View style={styles.filtersAmountRow} onLayout={(event) => handleFilterFieldLayout('items', event)}>
          <FilterInputField styles={styles} label="Позиций от" value={itemsMin} onChange={onItemsMinChange} placeholder="От" icon="format-list-numbered" keyboardType="number-pad" onInputFocus={(inputRef) => scheduleFilterFieldScroll('items', inputRef)} />
          <FilterInputField styles={styles} label="Позиций до" value={itemsMax} onChange={onItemsMaxChange} placeholder="До" icon="format-list-numbered" keyboardType="number-pad" onInputFocus={(inputRef) => scheduleFilterFieldScroll('items', inputRef)} />
        </View>
        <FilterLookupField styles={styles} label="Контрагент" icon="account-outline" selected={filterCounterparty} placeholder="Начните вводить название" search={searchCounterparties} onChange={onCounterpartyChange} onFieldLayout={(event) => handleFilterFieldLayout('counterparty', event)} onInputFocus={(inputRef) => scheduleFilterFieldScroll('counterparty', inputRef)} />
        <FilterSelectField styles={styles} label="Организация" value={organizationGuid} options={organizationOptions} onChange={onOrganizationChange} />
        <FilterLookupField styles={styles} label="Склад" icon="warehouse" selected={filterWarehouse} placeholder="Начните вводить склад" search={searchWarehouses} onChange={onWarehouseChange} onFieldLayout={(event) => handleFilterFieldLayout('warehouse', event)} onInputFocus={(inputRef) => scheduleFilterFieldScroll('warehouse', inputRef)} />
        <FilterLookupField styles={styles} label="Вид цены" icon="tag-outline" selected={filterPriceType} placeholder="Начните вводить вид цены" search={searchPriceTypes} onChange={onPriceTypeChange} onFieldLayout={(event) => handleFilterFieldLayout('priceType', event)} onInputFocus={(inputRef) => scheduleFilterFieldScroll('priceType', inputRef)} />
      </SheetScrollView>
      <View style={[styles.filtersSheetActions, { paddingBottom: filtersFooterBottomPadding }]}>
        <PaperButton mode="outlined" onPress={onReset} style={styles.filtersSheetActionButton} labelStyle={styles.filtersSheetActionLabel} contentStyle={styles.filtersSheetActionContent}>
          Сбросить
        </PaperButton>
        <PaperButton mode="contained" onPress={onClose} buttonColor="#0F172A" textColor="#FFFFFF" style={styles.filtersSheetActionButton} labelStyle={styles.filtersSheetActionLabel} contentStyle={styles.filtersSheetActionContent}>
          Готово
        </PaperButton>
      </View>
    </PickerBottomSheet>
  );
}

const OrderCard = React.memo(function OrderCard({
  wide,
  order,
  onPressOrder,
  onContextAction,
  loading = false,
  disabled = false,
}: {
  wide: boolean;
  order: ClientOrder;
  onPressOrder: (order: ClientOrder) => void;
  onContextAction: (order: ClientOrder, action: OrderListContextAction) => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  const scale = React.useRef(new Animated.Value(1)).current;
  const displayStatus = getOrderDisplayStatus(order);
  const isDeviceOrder = order.origin === 'device';
  const offlineDraftStatus = String((order as any).offlineDraftStatus || 'ON_DEVICE');
  const isPlainDeviceDraft = isDeviceOrder && offlineDraftStatus === 'ON_DEVICE';
  const isApplicationOnlyDraft = !order.number1c;
  const hasDebtProblem = displayStatus === 'DEBT';
  const statusTone = hasDebtProblem ? displayStatus
    : isPlainDeviceDraft ? 'DRAFT'
      : isDeviceOrder ? 'QUEUED' : displayStatus;
  const statusIcon = isPlainDeviceDraft && !hasDebtProblem
    ? orderStatusIcon('DRAFT')
    : isDeviceOrder && !hasDebtProblem
    ? { name: 'cellphone-check', color: '#1D4ED8' }
    : orderStatusIcon(displayStatus);
  const submittedVersion = isDeviceOrder ? submittedVersionOf(order) : null;
  const submissionError = isDeviceOrder ? persistedOrderSubmissionError(order, { includeSubmittedVersion: false }) : null;
  const hasProblem = hasDebtProblem || !!submissionError || (!isDeviceOrder && orderHasVisibleProblem(order));
  const itemsCount = getClientOrderItemsCount(order);
  const offlineStatusLabel: Record<string, string> = {
    ON_DEVICE: 'Черновик',
    READY_TO_SEND: 'В очереди на устройстве',
    PRICE_REVIEW: 'Цены изменились',
    NEEDS_EDIT: 'Требует исправления',
    SENDING: 'Отправляется',
    API_ACCEPTED: 'Принят API · обработка',
    SEND_ERROR: 'Ошибка отправки',
  };
  const statusLabel = isDeviceOrder && !hasDebtProblem
    ? amendmentStatusLabel(order) || offlineStatusLabel[offlineDraftStatus] || 'Черновик'
    : getOrderDisplayStatusLabelWithQueue(order);
  const invoice = getClientOrderInvoicePresentation(order);
  const profitAvailable = order.profitAvailable === true
    && order.profit !== null
    && order.profit !== undefined
    && Number.isFinite(Number(order.profit));
  const profit = profitAvailable ? Number(order.profit) : null;
  const markupPercent = getOrderMarkupPercent(order);
  const listProfit = profit === null ? null : formatOrderProfitFigure(profit, order.currency, markupPercent);
  const interactionDisabled = disabled || loading;
  const queuedForSending = order.syncState === 'QUEUED';
  const sendFailed = !!(
    (order.last1cError || order.lastExportError)
    && (order.number1c || order.sentTo1cAt || Number(order.exportAttempts || 0) > 0)
  );
  const isDraft = order.status === 'DRAFT' || (!order.number1c && (order.origin === 'device' || order.origin === 'local'));
  const canSend = !queuedForSending
    && !order.hasRealization
    && order.status !== 'CANCELLED'
    && ((isDraft && !order.readOnly) || sendFailed);
  const invoiceAvailable = !!order.invoiceDownloadAvailable || getDownloadableClientOrderInvoices(order).length > 0;
  const canRequestInvoice = !isDraft
    && !queuedForSending
    && order.status !== 'CANCELLED'
    && !!getClientOrderInvoiceIdentifier(order)
    && !invoiceAvailable;
  const contextItems = React.useMemo<ContextMenuItem<OrderListContextAction>[]>(() => [
    {
      key: 'order-share',
      label: 'Поделиться с клиентом',
      action: 'order-share',
      icon: 'link-outline',
      onSelect: () => onContextAction(order, 'order-share'),
    },
    {
      key: 'submit',
      label: submittedVersion ? 'Проверить и отправить изменения' : sendFailed ? 'Проверить и отправить' : 'Отправить в 1С',
      action: 'submit',
      icon: sendFailed ? 'refresh-outline' : 'cloud-upload-outline',
      visible: canSend,
      onSelect: () => onContextAction(order, 'submit'),
    },
    {
      key: 'unqueue',
      label: 'Отменить отправку',
      action: 'unqueue',
      icon: 'close-circle-outline',
      visible: queuedForSending,
      destructive: true,
      onSelect: () => onContextAction(order, 'unqueue'),
    },
    {
      key: 'copy',
      label: 'Копировать',
      action: 'copy',
      icon: 'copy-outline',
      onSelect: () => onContextAction(order, 'copy'),
    },
    {
      key: 'invoice-download',
      label: 'Скачать счёт',
      action: 'invoice-download',
      icon: 'download-outline',
      visible: invoiceAvailable,
      onSelect: () => onContextAction(order, 'invoice-download'),
    },
    {
      key: 'invoice-share',
      label: 'Отправить счёт',
      action: 'invoice-share',
      icon: 'share-social-outline',
      visible: invoiceAvailable,
      onSelect: () => onContextAction(order, 'invoice-share'),
    },
    {
      key: 'invoice-request',
      label: 'Запросить счёт',
      action: 'invoice-request',
      icon: 'document-text-outline',
      visible: canRequestInvoice,
      disabled: invoice.pending || !!order.invoiceRequestPending,
      onSelect: () => onContextAction(order, 'invoice-request'),
    },
  ], [canRequestInvoice, canSend, invoice.pending, invoiceAvailable, onContextAction, order, queuedForSending, sendFailed]);
  const animateScale = React.useCallback((value: number) => {
    Animated.spring(scale, {
      toValue: value,
      speed: 42,
      bounciness: 0,
      useNativeDriver: true,
    }).start();
  }, [scale]);
  return (
    <ContextMenuTrigger items={contextItems} disabled={interactionDisabled}>
      {(contextTriggerProps) => (
        <Animated.View style={[styles.orderCardPressable, { transform: [{ scale }] }]}>
          <Pressable
            {...(contextTriggerProps as any)}
            accessibilityRole="button"
            accessibilityLabel={`${orderTitle(order)}. Удерживайте для действий`}
            disabled={interactionDisabled}
            onPress={() => onPressOrder(order)}
            onPressIn={() => {
              if (!interactionDisabled) animateScale(0.986);
            }}
            onPressOut={() => animateScale(1)}
            style={({ pressed }) => [pressed && !interactionDisabled && styles.orderCardPressed]}
          >
        <Surface
          mode="flat"
          style={[
            styles.orderCardPaper,
            isApplicationOnlyDraft && styles.orderCardPaperLocal,
            hasProblem && styles.orderCardPaperProblem,
            loading && styles.orderCardPaperLoading,
          ]}
        >
          <View style={styles.orderCardContentPaper}>
        <View style={styles.orderCardBody}>
          <View style={[styles.orderCardTopRow, wide && { alignItems: 'center', gap: 16 }]}>
            {wide ? (
              <>
                <View style={{flex: 1.25, minWidth: 0, gap: 4}}>
                  <Text style={styles.orderTitle} numberOfLines={2}>{order.counterparty?.name || 'Контрагент не выбран'}</Text>
                  <Text style={styles.orderMetaCompact} numberOfLines={1}>{orderTitle(order)} · {itemsCount} поз.</Text>
                </View>
                <Text style={[styles.orderMetaCompact, {flex: 1.1, fontSize: 14, lineHeight: 19}]} numberOfLines={3}>
                  {getClientOrderDeliveryType(order.deliveryMethod) === 'pickup' ? 'Самовывоз'
                    : order.deliveryAddress?.fullAddress || order.deliveryAddress?.name || '—'}
                </Text>
                <View style={{flex: 0.78, minWidth: 0, gap: 3}}>
                  <Text style={[styles.orderStatusText, {color: statusIcon.color, fontSize: 14, lineHeight: 18}]} numberOfLines={2}>{statusLabel}</Text>
                  <Text style={styles.orderMetaCompact}>{formatDateOnly(order.deliveryDate)}</Text>
                  {invoice.visible && <Text style={[styles.orderMetaCompact, {color: invoice.color}]}>{invoice.listLabel}</Text>}
                </View>
              </>
            ) : (
              <View style={styles.orderTitleWrap}>
              <View style={styles.orderDocumentRow}>
                <MaterialCommunityIcons name="file-document-outline" size={13} color="#2563EB" />
                <Text style={styles.orderTitle} numberOfLines={1}>{orderTitle(order)}</Text>
              </View>
              <View style={styles.orderCounterpartyRow}>
                <View style={styles.orderCounterpartyIcon}>
                  <MaterialCommunityIcons name="account-outline" size={12} color="#64748B" />
                </View>
                <Text style={styles.orderCounterparty} numberOfLines={1}>{order.counterparty?.name || 'Контрагент не выбран'}</Text>
              </View>
            </View>
            )}
            <View style={[styles.orderAmountWrap, wide && {width: 165}]}>
              <Text style={[styles.orderAmount, wide && {fontSize: 17, lineHeight: 21, color: '#0F172A'}]} numberOfLines={1}>{formatMoney(order.totalAmount || 0, order.currency)}</Text>
              {listProfit && <OrderProfitBadge figure={listProfit} edgeExtension={12} />}
              <ReadSnapshotLabel hint={orderProfitFreshnessHint(order)} label="Предыдущий расчёт" />
            </View>
          </View>
          {submittedVersion ? (
            <Text style={styles.orderMetaCompact}>
              {submittedVersion.number1c ? 'В 1С' : 'В API'}: {submittedVersion.itemsCount} поз. · {formatMoney(submittedVersion.totalAmount || 0, order.currency)}
              {' · '}На телефоне: {itemsCount} поз.
            </Text>
          ) : null}
          {!wide && (
          <View style={styles.orderCardBottomRow}>
            <View style={[styles.orderStatusPill, orderStatusTone(statusTone), hasProblem && styles.orderStatusProblem]}>
              <MaterialCommunityIcons name={statusIcon.name as any} size={14} color={statusIcon.color} />
              <Text style={[styles.orderStatusText, { color: statusIcon.color }]} numberOfLines={1}>
                {statusLabel}
              </Text>
            </View>
            <View style={styles.orderMetaRow}>
              <View style={styles.orderMetaItem}>
                <MaterialCommunityIcons name="format-list-numbered" size={13} color="#64748B" />
                <Text style={styles.orderMetaCompact} numberOfLines={1}>{itemsCount} поз.</Text>
              </View>
              <View style={styles.orderMetaItem}>
                <MaterialCommunityIcons name="truck-outline" size={13} color="#64748B" />
                <Text style={styles.orderMetaCompact} numberOfLines={1}>{formatDateOnly(order.deliveryDate)}</Text>
              </View>
              {invoice.visible ? (
                <View style={styles.orderMetaItem}>
                  <MaterialCommunityIcons name={invoice.icon as any} size={13} color={invoice.color} />
                  <Text style={[styles.orderMetaCompact, { color: invoice.color }]} numberOfLines={1}>
                    {invoice.listLabel}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
          )}
          {hasProblem ? (
            <View style={styles.orderProblemRow}>
              <MaterialCommunityIcons name="alert-circle-outline" size={14} color="#B91C1C" />
              <Text style={styles.orderProblemText} numberOfLines={2}>
                {order.shipmentProhibited && !order.isPostedIn1c && !submittedVersion?.isPostedIn1c
                  ? (order.debtReason || 'Контрагент имеет просроченную задолженность')
                  : normalizeClientOrderUserErrorMessage(submissionError || order.lastExportError || order.last1cError, 'Документ требует проверки')}
              </Text>
            </View>
          ) : null}
        </View>
          </View>
          {loading ? (
            <View pointerEvents="none" style={styles.orderCardLoadingOverlay}>
              <View style={styles.orderCardLoadingScrim} />
              <ActivityIndicator size={22} color="#2563EB" />
            </View>
          ) : null}
        </Surface>
          </Pressable>
        </Animated.View>
      )}
    </ContextMenuTrigger>
  );
});

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 12, gap: 10 },
  referenceOverlay: { ...StyleSheet.absoluteFill, zIndex: 380, elevation: 380 },
  referencePane: { position: 'absolute', left: 0, bottom: 0, borderRightWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  editorStage: { flex: 1, minHeight: 0, zIndex: 1 },
  editorStageHidden: { ...StyleSheet.absoluteFill, opacity: 0 },
  editorPager: { flex: 1, minHeight: 0, width: '100%' },
  editorPagerPage: { flex: 1, minHeight: 0 },
  editorPageScroll: { flex: 1, minHeight: 0 },
  editorItemsContent: { flexGrow: 1 },
  ordersStage: { flex: 1 },
  ordersStageHidden: { ...StyleSheet.absoluteFill, opacity: 0 },
  ordersContent: { paddingHorizontal: 0, paddingVertical: 4, gap: 0, paddingBottom: 150 },
  ordersStickyToolbar: { flexShrink: 0, paddingTop: 8, paddingBottom: 8, backgroundColor: 'transparent', zIndex: 2 },
  contentTablet: { maxWidth: 760, alignSelf: 'center', width: '100%' },
  panelCard: { borderColor: '#DBEAFE', overflow: 'hidden' },
  cardContent: { paddingTop: 0, paddingBottom: 0 },
  panel: { borderRadius: 18, borderWidth: 1, borderColor: '#DBEAFE', padding: 12, gap: 10, shadowColor: '#0F172A', shadowOpacity: 0.06, shadowRadius: 12, elevation: 2 },
  cardStack: { gap: 0 },
  documentHeaderSlot: { gap: 7 },
  documentTopTitleRow: { flex: 1, minWidth: 0, minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 7 },
  documentTopStatusButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  documentTopQueueBadge: { position: 'absolute', top: -5, right: -7, minWidth: 18, height: 18, borderRadius: 999, paddingHorizontal: 4, backgroundColor: '#2563EB', borderWidth: 1.5, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  documentTopQueueBadgeText: { color: '#FFFFFF', fontSize: 9.5, lineHeight: 11, fontWeight: '900', includeFontPadding: false },
  documentTopTitle: { flex: 1, minWidth: 0, color: '#0F172A', fontSize: 15.5, lineHeight: 19, fontWeight: '900', includeFontPadding: false },
  documentTopStatusSkeleton: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#E2E8F0' },
  documentTopNumberSkeleton: { flex: 1, maxWidth: 190, height: 17, borderRadius: 6, backgroundColor: '#E2E8F0' },
  documentTopActionSkeleton: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#E2E8F0' },
  documentStatusMenuPaper: { borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#FFFFFF' },
  documentStatusMenuText: { fontSize: 13, lineHeight: 17, fontWeight: '900' },
  documentStatusMenuErrorText: { color: '#B91C1C' },
  documentHeaderRightActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  documentHeaderMoreButton: { width: 40, height: 40, borderRadius: 12, borderWidth: 1, borderColor: '#D8E2F0', backgroundColor: '#F8FAFC', alignItems: 'center', justifyContent: 'center' },
  documentHeaderTopMoreButton: { width: 32, height: 32, borderRadius: 10, borderWidth: 1, borderColor: '#D8E2F0', backgroundColor: '#F8FAFC', alignItems: 'center', justifyContent: 'center' },
  documentTabsRow: { minHeight: MOBILE_ORDER_DOCUMENT_TABS_HEIGHT },
  documentTabIndicator: { position: 'absolute', left: 3, top: 3, bottom: 3, borderRadius: 9, backgroundColor: '#DBEAFE', shadowColor: '#1D4ED8', shadowOpacity: 0.14, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  documentTab: { flex: 1, minWidth: 0, minHeight: MOBILE_ORDER_DOCUMENT_TABS_HEIGHT - 2 * ORDER_DOCUMENT_SEGMENT_INSET, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 4 },
  documentTabContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  documentTabIcon: { width: 16, height: 16, position: 'relative', alignItems: 'center', justifyContent: 'center' },
  documentTabIconLayer: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  documentTabText: { flexShrink: 1, fontSize: 13, fontWeight: '600', includeFontPadding: false },
  documentTabCountBadge: { minWidth: 20, minHeight: 18, borderRadius: 9, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
  documentTabCountSkeleton: { width: 20, height: 18, borderRadius: 9 },
  documentTabCountText: { fontSize: 11, lineHeight: 13, fontWeight: '600', includeFontPadding: false, fontVariant: ['tabular-nums'] },
  documentErrorBanner: { minHeight: 40, borderRadius: 10, borderWidth: 1, borderColor: '#FECACA', backgroundColor: '#FEF2F2', paddingLeft: 10, paddingRight: 4, paddingVertical: 6, flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  documentErrorBannerText: { flex: 1, minWidth: 0, color: '#B91C1C', fontSize: 12.5, lineHeight: 17, fontWeight: '800' },
  documentErrorDismissButton: { width: 30, height: 30, marginTop: -1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  invoicePickerList: { paddingHorizontal: 10, paddingVertical: 8, gap: 6 },
  invoicePickerItem: { minHeight: 58, borderRadius: 8, borderWidth: 1, borderColor: '#D8E2F0', backgroundColor: '#FFFFFF', paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 9 },
  invoicePickerIcon: { width: 32, height: 32, borderRadius: 8, backgroundColor: '#FEF2F2', alignItems: 'center', justifyContent: 'center' },
  invoicePickerText: { flex: 1, minWidth: 0 },
  invoicePickerTitle: { color: '#0F172A', fontSize: 13, lineHeight: 17, fontWeight: '900' },
  invoicePickerMeta: { marginTop: 2, color: '#64748B', fontSize: 11, lineHeight: 14, fontWeight: '700' },
  documentBottomBar: { paddingTop: DOCUMENT_PICKER_HEIGHT, flexShrink: 0, width: '100%', zIndex: 80, paddingHorizontal: 8 },
  documentBottomBarWide: { paddingHorizontal: 16 },
  documentBottomFullWidth: { maxWidth: 680 },
  documentTrayWide: { maxWidth: 680, paddingHorizontal: 12, paddingTop: 6,
    borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, elevation: 0, shadowOpacity: 0 },
  documentContentWide: { minHeight: 48 },
  documentBottomTray: {
    position: 'relative', zIndex: 2, alignSelf: 'center', width: '100%', maxWidth: 760,
    borderRadius: 20, paddingHorizontal: 8, paddingTop: 8, paddingBottom: 6,
    elevation: 3, shadowOpacity: 0.14, shadowRadius: 12, shadowOffset: { width: 0, height: 3 },
  },
  documentBottomProductPickerWrap: { position: 'absolute', left: 0, right: 0, top: 0, zIndex: 1, alignItems: 'center', paddingHorizontal: APP_TOOLBAR_LAYOUT.inset },
  documentBottomProductPickerContent: { width: '100%', maxWidth: 744 },
  documentBottomContent: { width: '100%', maxWidth: 744, alignSelf: 'center', minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: APP_TOOLBAR_LAYOUT.gap },
  documentBottomContentCompact: { gap: 6 },
  documentBottomContentStacked: { minHeight: 0, flexDirection: 'column', alignItems: 'stretch', gap: 8 },
  documentBottomInfo: { flex: 1, minWidth: 0 },
  documentBottomInfoStacked: { flex: 0, width: '100%' },
  documentBottomMetricsGrid: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 4 },
  documentBottomMetricsGridWide: { flexWrap: 'nowrap' },
  documentBottomMetric: { flexGrow: 1, flexShrink: 1, flexBasis: '47%', minWidth: 0, minHeight: 29, paddingHorizontal: 1, paddingVertical: 1, flexDirection: 'row', alignItems: 'center', gap: 5 },
  documentBottomMetricWide: { flexBasis: 0 },
  documentBottomMetricCompact: { paddingHorizontal: 0, gap: 4 },
  documentBottomMetricStacked: { minHeight: 36 },
  documentBottomMetricIcon: { width: 22, height: 26, alignItems: 'center', justifyContent: 'center' },
  documentBottomMetricTextWrap: { flex: 1, minWidth: 0 },
  documentBottomMetricLabel: { flexShrink: 1, fontSize: 11, lineHeight: 13, fontWeight: '500', includeFontPadding: false },
  documentBottomMetricLabelCompact: { fontSize: 10, lineHeight: 11 },
  documentBottomMetricValue: { fontSize: 14, lineHeight: 16, fontWeight: '600', fontVariant: ['tabular-nums'], includeFontPadding: false },
  documentBottomTotalValue: { fontSize: 15, fontWeight: '700' },
  documentBottomMetricAction: { textDecorationLine: 'underline' },
  documentBottomMetricValueSkeleton: { width: '54%', maxWidth: 85, height: 14, marginVertical: 1, borderRadius: 5 },
  documentBottomProfitBadge: { minHeight: 16 },
  documentBottomActions: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
  documentBottomActionsStacked: { alignSelf: 'flex-end' },
  documentBottomActionButton: { minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  documentBottomSaveButton: { width: 44, height: 44 },
  documentBottomSubmitButton: { minWidth: 71, flexDirection: 'row', paddingHorizontal: 9, gap: 5 },
  documentBottomSubmitButtonCompact: { minWidth: 62, paddingHorizontal: 7, gap: 4 },
  documentBottomSubmitLabel: { fontSize: 13, fontWeight: '700' },
  flatPressed: { opacity: 0.78 },
  compactSearchShell: { height: 34, minHeight: 34, flexDirection: 'row', alignItems: 'center', paddingLeft: 8, paddingRight: 2, gap: 6, overflow: 'hidden' },
  compactSearchInputBase: { flex: 1, minWidth: 0, height: 32, paddingHorizontal: 0, paddingVertical: 0, margin: 0, color: '#0F172A', fontSize: 13, lineHeight: 16, fontWeight: '800', includeFontPadding: false, textAlignVertical: 'center' },
  compactSearchLoading: { width: 24, height: 28, alignItems: 'center', justifyContent: 'center' },
  compactSearchClear: { width: 28, height: 28, marginRight: 0, alignItems: 'center', justifyContent: 'center' },
  compactSearchTrailing: { height: 32, flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  flatField: { minHeight: 52, borderWidth: 0, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E2E8F0', backgroundColor: 'transparent', borderRadius: 0, paddingLeft: 8, paddingRight: 5, paddingVertical: 6, flexDirection: 'row', alignItems: 'center' },
  flatFieldInvalid: { borderBottomWidth: 1.5, borderBottomColor: '#F87171', backgroundColor: '#FFF8F8' },
  flatFieldIcon: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', marginRight: 7 },
  flatFieldTextWrap: { flex: 1, minWidth: 0, justifyContent: 'center' },
  flatFieldLabelRow: { minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
  flatFieldLabel: { marginBottom: 1, fontSize: 10.5, color: '#64748B', fontWeight: '900', textTransform: 'uppercase' },
  flatFieldValue: { fontSize: 13, lineHeight: 16, color: '#0F172A', fontWeight: '900' },
  flatFieldLabelDebtBadge: { marginBottom: 1, flexShrink: 0, color: '#B91C1C', fontSize: 10.5, lineHeight: 13, fontWeight: '900' },
  flatFieldHelper: { marginTop: 2, fontSize: 11, lineHeight: 13, color: '#64748B', fontWeight: '700' },
  flatFieldDebtText: { color: '#B91C1C' },
  flatFieldActions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  flatFieldAction: { width: 30, height: 30, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  invoiceReadyField: { minHeight: 58, paddingRight: 0 },
  invoiceFileActions: { flexDirection: 'row', alignItems: 'stretch', alignSelf: 'stretch', gap: 0, marginLeft: 0 },
  invoiceFileAction: { width: 48, minHeight: 44, borderRadius: 0, borderWidth: 0, backgroundColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  invoiceFileActionDivider: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: 'rgba(148, 163, 184, 0.55)' },
  flatSegmentedField: { minHeight: 58, borderWidth: 0, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E2E8F0', backgroundColor: 'transparent', borderRadius: 0, paddingLeft: 8, paddingRight: 6, paddingVertical: 6, flexDirection: 'row', alignItems: 'center' },
  flatSegmentedContent: { flex: 1, minWidth: 0, gap: 4 },
  flatSegmentedHeader: { minHeight: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  flatSegmentedControl: { minHeight: 30, borderRadius: 0, borderWidth: 0, overflow: 'hidden', flexDirection: 'row', gap: 3, backgroundColor: 'transparent' },
  flatSegmentedOption: { flex: 1, minWidth: 0, minHeight: 28, borderRadius: 7, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center', borderWidth: 0 },
  flatSegmentedOptionLast: { borderRightWidth: 0 },
  flatSegmentedOptionActive: { backgroundColor: '#DBEAFE' },
  flatSegmentedOptionDisabled: { backgroundColor: 'transparent' },
  flatSegmentedOptionActiveReadOnly: { backgroundColor: 'rgba(219, 234, 254, 0.58)' },
  flatSegmentedOptionText: { color: '#334155', fontSize: 11.5, lineHeight: 14, fontWeight: '900', includeFontPadding: false },
  flatSegmentedOptionTextActive: { color: '#1D4ED8' },
  flatSegmentedOptionTextActiveReadOnly: { color: 'rgba(29, 78, 216, 0.72)' },
  flatSegmentedUnsupported: { color: '#B45309', fontSize: 10.5, lineHeight: 13, fontWeight: '800', includeFontPadding: false },
  flatResetButton: { width: 42, alignSelf: 'stretch', minHeight: 48, borderWidth: 1, borderColor: '#D8E2F0', backgroundColor: '#FFFFFF', borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  flatDateInput: { borderWidth: 1, borderColor: '#D8E2F0', backgroundColor: '#FFFFFF', borderRadius: 4, paddingHorizontal: 8, paddingTop: 5, paddingBottom: 6, gap: 3 },
  flatCommentInput: { width: '100%', alignSelf: 'stretch', minHeight: 58, backgroundColor: 'transparent', fontSize: 13 },
  flatCommentInputContent: { width: '100%', minHeight: 58, paddingTop: 8, paddingBottom: 8, textAlignVertical: 'top' },
  flatInputOutline: { borderRadius: 4, borderColor: '#D8E2F0' },
  readOnlyFieldSurface: { borderBottomColor: 'rgba(203, 213, 225, 0.64)', backgroundColor: 'transparent' },
  readOnlyFieldLabel: { color: 'rgba(100, 116, 139, 0.6)' },
  readOnlyFieldValue: { color: 'rgba(15, 23, 42, 0.62)' },
  readOnlyInputContent: { color: 'rgba(15, 23, 42, 0.62)' },
  readOnlyInputOutline: { borderColor: 'transparent' },
  title: { fontSize: 19, fontWeight: '900', color: '#1F2937' },
  subtitle: { color: '#64748B', fontSize: 12, fontWeight: '700' },
  input: { minHeight: 42, borderRadius: 9, borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 12, color: '#0F172A', fontWeight: '800', backgroundColor: '#FFFFFF' },
  comment: { minHeight: 86, textAlignVertical: 'top', paddingTop: 10 },
  commentInputPaper: { minHeight: 86, backgroundColor: '#FFFFFF' },
  inputOutlinePaper: { borderRadius: 8, borderColor: '#CBD5E1' },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  inlineRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mobileMenuWrap: { position: 'relative' },
  mobileMenuPaper: { borderRadius: 16, backgroundColor: '#FFFFFF' },
  menuAnchorButton: { margin: 0, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DBEAFE' },
  mobileMenuItem: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 8 },
  mobileMenuItemText: { fontSize: 14, fontWeight: '800' },
  panelHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  iconButtonPaper: { margin: 0, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DBEAFE' },
  iconButton: { width: 38, height: 38, borderRadius: 10, borderWidth: 1, borderColor: '#DBEAFE', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  iconButtonDanger: { width: 38, height: 38, borderRadius: 10, borderWidth: 1, borderColor: '#FECACA', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  action: { minHeight: 40, borderRadius: 10, borderWidth: 1, borderColor: '#BFDBFE', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#FFFFFF' },
  actionPaper: { borderRadius: 12 },
  actionPaperLabel: { fontSize: 13, fontWeight: '900' },
  actionPrimary: { backgroundColor: '#0F172A', borderColor: '#0F172A' },
  actionDanger: { backgroundColor: '#DC2626', borderColor: '#DC2626' },
  actionSuccess: { backgroundColor: '#16A34A', borderColor: '#16A34A' },
  actionText: { color: '#2563EB', fontWeight: '900', fontSize: 13 },
  actionTextOnDark: { color: '#FFFFFF' },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  segmentedPaper: { flex: 1 },
  segmentRow: { flex: 1, flexDirection: 'row', padding: 3, borderRadius: 12, backgroundColor: '#EEF2FF', gap: 4 },
  segment: { flex: 1, minHeight: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  segmentActive: { backgroundColor: '#FFFFFF' },
  segmentText: { color: '#64748B', fontWeight: '900' },
  segmentTextActive: { color: '#2563EB' },
  itemCountBadge: { minHeight: 34, borderRadius: 12, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 5 },
  itemCountChip: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  itemCountBadgeText: { color: '#2563EB', fontWeight: '900', fontSize: 13 },
  filterGroup: { gap: 8 },
  statusChipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterChip: { backgroundColor: '#F8FAFC' },
  ordersToolbar: { backgroundColor: 'transparent', borderRadius: 0, borderWidth: 0, padding: 0, gap: 0, marginBottom: 1 },
  ordersErrorBanner: { minHeight: 38, marginTop: 7, borderRadius: 10, borderWidth: 1, borderColor: '#FECACA', backgroundColor: '#FEF2F2', paddingLeft: 9, paddingRight: 3, paddingVertical: 6, flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  ordersErrorBannerText: { flex: 1, minWidth: 0, color: '#B91C1C', fontSize: 12, lineHeight: 16, fontWeight: '800' },
  ordersErrorDismissButton: { width: 28, height: 26, alignItems: 'center', justifyContent: 'center' },
  filtersPickerSheet: { paddingHorizontal: 0, paddingBottom: 0 },
  filtersScroll: { flex: 1, minHeight: 0 },
  filtersForm: { gap: 7, paddingHorizontal: 8, paddingBottom: 10 },
  filtersSection: { gap: 7 },
  filtersSectionTitle: { display: 'none' },
  filtersFieldLabel: { marginBottom: 3, fontSize: 10.5, lineHeight: 12, color: '#64748B', fontWeight: '800', textTransform: 'uppercase', includeFontPadding: false },
  filtersUnifiedField: { height: 42, borderRadius: 4, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF', paddingLeft: 8, paddingRight: 8, flexDirection: 'row', alignItems: 'center', overflow: 'hidden' },
  filtersFieldIconSlot: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  filtersFieldContent: { flex: 1, minWidth: 0, height: 40, justifyContent: 'center' },
  filtersFieldRightSlot: { width: 24, height: 28, alignItems: 'center', justifyContent: 'center', marginLeft: 6 },
  filtersSelectField: { height: 42, borderRadius: 4, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF', paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', gap: 8 },
  filtersSelectText: { width: '100%', minWidth: 0, fontSize: 12, lineHeight: 16, fontWeight: '800', color: '#0F172A', includeFontPadding: false },
  filtersSelectMenu: { marginTop: 3, borderRadius: 4, borderWidth: 1, borderColor: '#D8E2F0', backgroundColor: '#FFFFFF', overflow: 'hidden' },
  filtersSelectOption: { minHeight: 34, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 1, borderBottomColor: '#EEF2F7' },
  filtersSelectOptionSelected: { backgroundColor: '#EFF6FF' },
  filtersSelectOptionText: { flex: 1, minWidth: 0, fontSize: 11.5, fontWeight: '800', color: '#334155' },
  filtersSelectOptionTextSelected: { color: '#1D4ED8', fontWeight: '900' },
  filtersInlineClear: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  filtersInputWrap: { flex: 1, minWidth: 0 },
  filtersTextInput: { height: 42, backgroundColor: '#FFFFFF', fontSize: 12 },
  filtersTextInputContent: { fontSize: 12, fontWeight: '800', color: '#0F172A' },
  filtersInnerTextInput: { height: 40, minHeight: 40, backgroundColor: 'transparent', margin: 0, padding: 0 },
  filtersInnerTextInputContent: { width: '100%', height: 40, minHeight: 40, paddingHorizontal: 0, paddingVertical: 0, paddingTop: 3, margin: 0, fontSize: 12, lineHeight: 16, fontWeight: '800', color: '#0F172A', includeFontPadding: false, textAlignVertical: 'center' },
  filtersInputOutline: { borderRadius: 4, borderColor: '#CBD5E1' },
  filtersSuggestions: { marginTop: 3, borderWidth: 1, borderColor: '#D8E2F0', borderRadius: 4, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  filtersSuggestionItem: { minHeight: 34, paddingVertical: 0 },
  filtersSuggestionTitle: { fontSize: 11.5, fontWeight: '800', color: '#0F172A' },
  filtersAmountRow: { flexDirection: 'row', gap: 6 },
  filtersAmountInput: { flex: 1 },
  filtersToggle: { height: 42, borderRadius: 4, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF', paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', gap: 8 },
  filtersToggleActive: { borderColor: '#BFDBFE', backgroundColor: '#EFF6FF' },
  filtersToggleText: { width: '100%', minWidth: 0, fontSize: 12, lineHeight: 16, fontWeight: '800', color: '#334155', includeFontPadding: false },
  filtersToggleTextActive: { color: '#1D4ED8' },
  filtersSheetActions: { flexShrink: 0, flexDirection: 'row', gap: 6, paddingTop: 8, paddingHorizontal: 8, borderTopWidth: 1, borderTopColor: '#E2E8F0', backgroundColor: '#FFFFFF' },
  filtersSheetActionButton: { flex: 1, borderRadius: 4, borderColor: '#CBD5E1' },
  filtersSheetActionContent: { height: 34 },
  filtersSheetActionLabel: { fontSize: 12, fontWeight: '900', marginVertical: 0 },
  filtersFullscreenRoot: { ...StyleSheet.absoluteFill, zIndex: 360, elevation: 360, backgroundColor: '#F8FAFC' },
  filtersFullscreenHeader: { borderBottomWidth: 1, borderBottomColor: '#E2E8F0', backgroundColor: '#FFFFFF', paddingHorizontal: 14, paddingBottom: 10 },
  filtersFullscreenHeaderRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  filtersFullscreenTitle: { flex: 1, color: '#0F172A', fontSize: 18, lineHeight: 22, fontWeight: '900' },
  filtersCloseButton: { width: 40, height: 40, borderRadius: 13, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  filtersFullscreenScroll: { flex: 1 },
  filtersFullscreenContent: { paddingHorizontal: 14, paddingTop: 14, gap: 12 },
  filtersFullscreenFooter: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#E2E8F0', backgroundColor: '#FFFFFF' },
  filtersFullscreenFooterButton: { flex: 1, borderRadius: 12, borderColor: '#CBD5E1' },
  filtersFullscreenFooterContent: { minHeight: 44 },
  filtersFullscreenFooterLabel: { fontSize: 13, fontWeight: '900', marginVertical: 0 },
  filtersDocumentFieldsBlock: { gap: 8 },
  filtersLookupOverlay: { ...StyleSheet.absoluteFill, zIndex: 380, elevation: 380, backgroundColor: '#F8FAFC' },
  filtersLookupTitleRow: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  filtersLookupSearchArea: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 8, backgroundColor: '#F8FAFC' },
  filtersLookupSearch: { height: 40, borderRadius: 10, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF', elevation: 0 },
  productPickerFullscreenList: { flex: 1, minHeight: 0, backgroundColor: '#FFFFFF' },
  productPickerClearSelectionButton: { width: 44, height: 44, borderRadius: 12, borderWidth: 1, borderColor: '#FCA5A5', backgroundColor: '#FEF2F2', alignItems: 'center', justifyContent: 'center' },
  productPickerInitialLoader: { minHeight: 220, flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  filtersLookupList: { flex: 1 },
  filtersLookupListContent: { paddingHorizontal: 14, gap: 6 },
  filtersLookupStateRow: { minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  filtersLookupEmpty: { paddingVertical: 22, color: '#64748B', fontSize: 13, lineHeight: 17, fontWeight: '800', textAlign: 'center' },
  filtersLookupRow: { minHeight: 52, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#FFFFFF', paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10 },
  filtersLookupRowSelected: { borderColor: '#93C5FD', backgroundColor: '#EFF6FF' },
  filtersLookupRowText: { flex: 1, minWidth: 0, gap: 2 },
  filtersLookupRowTitle: { color: '#0F172A', fontSize: 13, lineHeight: 17, fontWeight: '900' },
  filtersLookupRowMeta: { color: '#64748B', fontSize: 11, lineHeight: 14, fontWeight: '800' },
  filtersStatusPickerToolbar: { minHeight: 52, paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#F8FAFC' },
  filtersStatusResetButton: { minHeight: 34, borderRadius: 999, borderWidth: 1, borderColor: '#BFDBFE', backgroundColor: '#EFF6FF', paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  filtersStatusResetText: { color: '#2563EB', fontSize: 12, lineHeight: 15, fontWeight: '900' },
  filtersSectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  filtersLinkText: { color: '#2563EB', fontSize: 12, lineHeight: 15, fontWeight: '900' },
  filtersStatusGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filtersStatusChip: { maxWidth: '100%', minHeight: 34, borderRadius: 999, borderWidth: 1, borderColor: '#D8E2F0', backgroundColor: '#FFFFFF', paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 6 },
  filtersStatusChipActive: { borderColor: '#93C5FD', backgroundColor: '#EFF6FF' },
  filtersStatusChipText: { maxWidth: 190, color: '#334155', fontSize: 12, lineHeight: 15, fontWeight: '800' },
  filtersStatusChipTextActive: { color: '#1D4ED8' },
  filtersShowAllButton: { alignSelf: 'flex-start', minHeight: 32, borderRadius: 999, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, backgroundColor: '#EFF6FF' },
  filtersShowAllText: { color: '#2563EB', fontSize: 12, lineHeight: 15, fontWeight: '900' },
  filtersAdvancedToggle: { minHeight: 42, borderRadius: 12, borderWidth: 1, borderColor: '#BFDBFE', backgroundColor: '#EFF6FF', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  filtersAdvancedToggleText: { color: '#1D4ED8', fontSize: 13, lineHeight: 17, fontWeight: '900' },
  filtersAdvancedBlock: { gap: 12 },
  ordersTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ordersTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  ordersSubtitle: { marginTop: 1, fontSize: 10.5, fontWeight: '700', color: '#64748B' },
  ordersCompactToolbarRow: { minHeight: 44, flexDirection: 'row', gap: 7, alignItems: 'center' },
  ordersSearchbar: { flex: 1, height: 44, minHeight: 44, maxHeight: 44, backgroundColor: '#F4F6F8', borderRadius: 14, borderWidth: 1, borderColor: '#E5EAF0', elevation: 0 },
  ordersSearchbarInput: { height: 42, minHeight: 0, maxHeight: 42, paddingVertical: 0, marginVertical: 0, fontSize: 14, lineHeight: 18, color: '#0F172A', fontWeight: '800', includeFontPadding: false, textAlignVertical: 'center' },
  ordersActionRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  ordersBackButton: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, borderColor: '#E5EAF0', backgroundColor: '#F4F6F8', alignItems: 'center', justifyContent: 'center' },
  ordersBackButtonPressed: { backgroundColor: '#E9EDF2', transform: [{ scale: 0.97 }] },
  ordersSearchFilterButton: { width: 40, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  ordersSearchFilterButtonPressed: { backgroundColor: '#E5EAF0' },
  ordersToolbarButtonDisabled: { opacity: 0.56 },
  ordersFilterBadge: { position: 'absolute', top: 1, right: 0, minWidth: 17, height: 17, borderRadius: 999, paddingHorizontal: 3, backgroundColor: '#2563EB', borderWidth: 1.5, borderColor: '#F4F6F8', alignItems: 'center', justifyContent: 'center' },
  ordersFilterBadgeText: { color: '#FFFFFF', fontSize: 9, lineHeight: 11, fontWeight: '900' },
  ordersBottomBar: { position: 'absolute', left: 0, right: 0, bottom: 0, width: '100%', zIndex: 30, elevation: 16, borderTopLeftRadius: 22, borderTopRightRadius: 22, shadowColor: '#0F172A', shadowOpacity: 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: -6 } },
  ordersBottomGlass: { position: 'relative', zIndex: 2, elevation: 2, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 10, paddingTop: 8 },
  ordersBottomCreateWrap: { position: 'absolute', left: 10, right: 10, top: -52, height: 44, zIndex: 1, elevation: 0 },
  ordersBottomCreateButton: { width: '100%', height: 44, borderRadius: 12, borderWidth: 1, borderColor: '#93C5FD', backgroundColor: '#EFF6FF', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, shadowColor: '#0F172A', shadowOpacity: 0.09, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 0 },
  ordersBottomCreateText: { color: '#1D4ED8', fontSize: 14.5, lineHeight: 18, fontWeight: '900', includeFontPadding: false },
  ordersBottomMetrics: { minHeight: 88, justifyContent: 'center', rowGap: 2 },
  ordersBottomMetricsRow: { flexDirection: 'row', alignItems: 'center', columnGap: 10 },
  ordersBottomMetric: { flex: 1, minWidth: 0, minHeight: 42, paddingHorizontal: 6, flexDirection: 'row', alignItems: 'center', gap: 7 },
  ordersBottomMetricPressable: { width: '100%' },
  ordersBottomMetricActionWrap: { flex: 1, minWidth: 0 },
  ordersBottomMetricIcon: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  ordersBottomMetricText: { flex: 1, minWidth: 0, gap: 2 },
  ordersBottomMetricLabel: { color: '#64748B', fontSize: 10.5, lineHeight: 12, fontWeight: '900', textTransform: 'uppercase', includeFontPadding: false },
  ordersBottomMetricValue: { color: '#0F172A', fontSize: 14.5, lineHeight: 17, fontWeight: '900', includeFontPadding: false },
  ordersBottomMetricAction: { textDecorationLine: 'underline' },
  ordersBottomMetricValueSkeleton: { width: '58%', height: 14, borderRadius: 5, backgroundColor: '#DCE4ED' },
  ordersEmptyState: { minHeight: 148, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 22, gap: 6 },
  ordersEmptyIcon: { width: 42, height: 42, borderRadius: 999, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
  ordersEmptyTitle: { color: '#334155', fontSize: 14, lineHeight: 18, fontWeight: '900', includeFontPadding: false },
  ordersEmptySubtitle: { color: '#64748B', fontSize: 12, lineHeight: 15, fontWeight: '700', includeFontPadding: false, textAlign: 'center' },
  ordersPaginationLoading: { minHeight: 30, alignItems: 'center', justifyContent: 'center', paddingVertical: 4 },
  ordersPaginationRetry: { alignSelf: 'center', minHeight: 32, borderRadius: 999, borderWidth: 1, borderColor: '#BFDBFE', backgroundColor: '#FFFFFF', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  ordersPaginationRetryText: { color: '#2563EB', fontSize: 12, lineHeight: 15, fontWeight: '900', includeFontPadding: false },
  ordersScreenSkeleton: { gap: 0 },
  ordersSkeletonToolbar: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  ordersSkeletonSearch: { flex: 1, height: 44, borderRadius: 12, borderWidth: 1, borderColor: '#D8E2F0', backgroundColor: '#EEF4FB' },
  ordersSkeletonAction: { width: 44, height: 44, borderRadius: 12, borderWidth: 1, borderColor: '#D8E2F0', backgroundColor: '#EEF4FB' },
  ordersSkeletonActionPrimary: { borderColor: '#BBF7D0', backgroundColor: '#DCFCE7' },
  ordersSkeletonList: { gap: 0 },
  ordersSkeletonCard: { minHeight: 95, borderRadius: 0, borderBottomWidth: 1, borderBottomColor: '#E2E8F0', backgroundColor: '#FFFFFF', paddingHorizontal: 12, paddingVertical: 13, justifyContent: 'center', gap: 9 },
  ordersSkeletonLine: { borderRadius: 5, backgroundColor: '#EEF2F7' },
  ordersSkeletonLineTitle: { width: '46%', height: 14, backgroundColor: '#E2E8F0' },
  ordersSkeletonLineTitleShort: { width: '38%' },
  ordersSkeletonLineWide: { width: '72%', height: 12 },
  ordersSkeletonLineMeta: { width: '54%', height: 11, backgroundColor: '#F1F5F9' },
  documentSkeleton: { flex: 1, minHeight: 360, paddingTop: 8 },
  documentHeaderSkeletonGrid: { gap: 0 },
  documentHeaderFieldSkeleton: { minHeight: 58, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E2E8F0', backgroundColor: 'transparent', paddingHorizontal: 10, paddingVertical: 8, justifyContent: 'center', gap: 7 },
  documentHeaderFieldSkeletonWide: { minHeight: 88, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E2E8F0', backgroundColor: 'transparent', paddingHorizontal: 10, paddingVertical: 10, justifyContent: 'center', gap: 8 },
  documentSkeletonLabel: { height: 9, borderRadius: 4, backgroundColor: '#E2E8F0' },
  documentSkeletonLine: { height: 15, borderRadius: 5, backgroundColor: '#EEF2F7' },
  documentSkeletonLineShort: { width: '58%' },
  documentItemsSkeletonList: { gap: 0, backgroundColor: '#FFFFFF' },
  documentItemSkeletonRow: { minHeight: 104, borderBottomWidth: 1, borderBottomColor: '#E2E8F0', paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 10 },
  documentItemImageSkeleton: { width: 78, height: 78, borderRadius: 8, backgroundColor: '#E2E8F0' },
  documentItemBodySkeleton: { flex: 1, minWidth: 0, gap: 9 },
  documentItemMetaSkeletonRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  documentItemMetaSkeleton: { width: 82, height: 12, borderRadius: 5, backgroundColor: '#EEF2F7' },
  documentItemMetaSkeletonShort: { width: 58, height: 12, borderRadius: 5, backgroundColor: '#F1F5F9' },
  documentItemBottomSkeletonRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  documentItemQuantitySkeleton: { width: 92, height: 15, borderRadius: 5, backgroundColor: '#EEF2F7' },
  documentItemAmountSkeleton: { width: 74, height: 17, borderRadius: 5, backgroundColor: '#DBEAFE' },
  documentBusyOverlay: { ...StyleSheet.absoluteFill, zIndex: 260, elevation: 260, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
  documentBusyBlur: { ...StyleSheet.absoluteFill, borderWidth: 0 },
  documentBusyCard: { minWidth: 164, minHeight: 92, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(191, 219, 254, 0.82)', backgroundColor: 'rgba(255, 255, 255, 0.86)', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 18, paddingVertical: 16, shadowColor: '#0F172A', shadowOpacity: 0.13, shadowRadius: 22, shadowOffset: { width: 0, height: 12 }, elevation: 18 },
  documentBusyTitle: { color: '#0F172A', fontSize: 13, lineHeight: 17, fontWeight: '900', textAlign: 'center' },
  ordersPrimaryButton: { width: 30, minWidth: 30, borderRadius: 4 },
  ordersSecondaryButton: { width: 30, minWidth: 30, borderRadius: 4, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF' },
  ordersButtonContent: { width: 30, height: 30, paddingHorizontal: 0 },
  ordersPrimaryButtonLabel: { fontSize: 10.5, fontWeight: '900', marginVertical: 0, marginHorizontal: 0 },
  ordersSecondaryButtonLabel: { fontSize: 10.5, fontWeight: '900', marginVertical: 0, marginHorizontal: 0, color: '#2563EB' },
  orderStat: { flex: 1, minHeight: 28, borderRadius: 4, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#FFFFFF', paddingHorizontal: 7, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  orderStatValue: { fontSize: 13, fontWeight: '900', color: '#0F172A', lineHeight: 15 },
  orderStatLabel: { fontSize: 9.5, fontWeight: '800', color: '#64748B', textTransform: 'uppercase' },
  orderCardPressable: { width: '100%' },
  orderCardPressed: { opacity: 0.92 },
  orderCardPaper: { position: 'relative', borderRadius: 0, borderWidth: 0, borderBottomWidth: 1, borderBottomColor: '#E2E8F0', backgroundColor: '#FFFFFF', overflow: 'hidden' },
  orderCardPaperLocal: { borderBottomColor: '#BFDBFE', backgroundColor: '#F8FBFF' },
  orderCardPaperProblem: { borderBottomColor: '#FECACA', backgroundColor: '#FFF7F7' },
  orderCardPaperLoading: { borderBottomColor: '#BFDBFE' },
  orderCardContentPaper: { padding: 0, paddingHorizontal: 0, paddingVertical: 0 },
  orderStatusRail: { width: 3, backgroundColor: '#E2E8F0' },
  orderStatusRailSelected: { backgroundColor: '#2563EB' },
  orderCardBody: { flex: 1, minWidth: 0, paddingHorizontal: 12, paddingVertical: 10, gap: 7 },
  orderCardTopRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  orderTitleWrap: { flex: 1, minWidth: 0, gap: 4 },
  orderAmountWrap: { maxWidth: 138, alignItems: 'flex-end', gap: 2 },
  orderCardBottomRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  orderCard: { borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#FFFFFF', padding: 12, gap: 7 },
  orderDocumentRow: { alignSelf: 'flex-start', maxWidth: '100%', minHeight: 20, paddingHorizontal: 0, paddingVertical: 0, flexDirection: 'row', alignItems: 'center', gap: 5 },
  orderTitle: { flexShrink: 1, minWidth: 0, fontSize: 14.5, fontWeight: '900', color: '#0F172A', lineHeight: 18 },
  orderAmount: { fontSize: 14, lineHeight: 17, fontWeight: '900', color: '#2563EB' },
  orderProfitRow: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 2 },
  orderProfit: { flexShrink: 1, fontSize: 10.5, lineHeight: 13, fontWeight: '900' },
  orderStatusBadge: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center', borderRadius: 999, paddingHorizontal: 0, paddingVertical: 0 },
  orderStatusPill: { flexShrink: 0, minHeight: 24, borderRadius: 999, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 4 },
  orderStatusProblem: { backgroundColor: '#FEE2E2' },
  orderStatusText: { fontSize: 11, lineHeight: 14, fontWeight: '900' },
  orderStatusNeutral: { backgroundColor: '#F1F5F9' },
  orderStatusNeutralText: { color: '#334155' },
  orderStatusInfo: { backgroundColor: '#DBEAFE' },
  orderStatusInfoText: { color: '#1D4ED8' },
  orderStatusSuccess: { backgroundColor: '#DCFCE7' },
  orderStatusSuccessText: { color: '#166534' },
  orderStatusDanger: { backgroundColor: '#FEE2E2' },
  orderStatusDangerText: { color: '#B91C1C' },
  orderCounterpartyRow: { minHeight: 20, paddingLeft: 0, paddingRight: 0, flexDirection: 'row', alignItems: 'center', gap: 5 },
  orderCounterpartyIcon: { width: 17, height: 17, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  orderCounterparty: { flex: 1, minWidth: 0, fontSize: 12.5, color: '#334155', fontWeight: '800', lineHeight: 15 },
  orderMetaRow: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'nowrap', gap: 6, alignItems: 'center' },
  orderMetaItem: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  orderMetaCompact: { fontSize: 11.5, color: '#64748B', fontWeight: '800', lineHeight: 14 },
  orderMetricsRow: { flexDirection: 'row', gap: 6 },
  orderMetric: { flex: 1, minWidth: 0, borderRadius: 6, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 7, paddingVertical: 5 },
  orderMetricLabel: { fontSize: 9, fontWeight: '900', color: '#64748B', textTransform: 'uppercase' },
  orderMetricValue: { marginTop: 2, fontSize: 11.5, fontWeight: '900', color: '#0F172A' },
  orderProblemRow: { minHeight: 24, borderRadius: 8, backgroundColor: '#FEF2F2', paddingHorizontal: 7, flexDirection: 'row', alignItems: 'center', gap: 5 },
  orderProblemText: { flex: 1, minWidth: 0, fontSize: 11, lineHeight: 14, fontWeight: '800', color: '#B91C1C' },
  orderCardLoadingOverlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', zIndex: 4, elevation: 4 },
  orderCardLoadingScrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(248, 250, 252, 0.78)' },
  orderMeta: { fontSize: 12, color: '#64748B', fontWeight: '700' },
  loadMoreButton: { marginTop: 2, borderRadius: 12, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF' },
  pillPaper: { backgroundColor: '#F1F5F9' },
  pill: { borderRadius: 999, backgroundColor: '#F1F5F9', paddingHorizontal: 8, paddingVertical: 4 },
  pillText: { fontSize: 11, color: '#334155', fontWeight: '800' },
  pillSuccess: { backgroundColor: '#DCFCE7' },
  pillDanger: { backgroundColor: '#FEE2E2' },
  pillSuccessText: { color: '#166534' },
  pillDangerText: { color: '#B91C1C' },
  selection: { borderRadius: 12, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF', overflow: 'hidden' },
  selectionCompact: { paddingVertical: 7 },
  selectionContentPaper: { padding: 12, gap: 4 },
  selectionRipple: { paddingHorizontal: 12, paddingVertical: 10 },
  selectionLabel: { fontSize: 10, color: '#64748B', fontWeight: '900', textTransform: 'uppercase', letterSpacing: 0.4 },
  selectionValue: { fontSize: 14, color: '#0F172A', fontWeight: '900' },
  selectionValueRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  detailsButton: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  detailsButtonPaper: { margin: 0 },
  lineList: { backgroundColor: 'transparent', paddingTop: 0, gap: 0 },
  productPreviewCard: { height: 96, borderRadius: 0, borderWidth: 0, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E2E8F0', backgroundColor: 'transparent', overflow: 'hidden', flexDirection: 'row', alignItems: 'stretch' },
  productPreviewCardReadOnly: { borderBottomColor: 'rgba(203, 213, 225, 0.64)', backgroundColor: 'transparent' },
  productPreviewCardCancelled: { borderBottomColor: '#CBD5E1', backgroundColor: 'rgba(248, 250, 252, 0.58)' },
  productPreviewCardInvalid: { borderBottomWidth: 1.5, borderBottomColor: '#EF4444', backgroundColor: '#FFF8F8' },
  productPreviewCardWithIssue: { height: 114 },
  productPreviewMedia: { width: 84, height: '100%', backgroundColor: 'transparent', overflow: 'visible', alignItems: 'center', justifyContent: 'center' },
  productPreviewMediaReadOnly: { backgroundColor: 'transparent' },
  productPreviewIndexBadge: { position: 'absolute', top: 7, left: 7, minWidth: 22, height: 20, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.88)', alignItems: 'center', justifyContent: 'center' },
  productPreviewIndexBadgeReadOnly: { backgroundColor: 'rgba(255, 255, 255, 0.64)' },
  productPreviewIndex: { color: '#2563EB', fontSize: 11, fontWeight: '900', textAlign: 'center', lineHeight: 14 },
  productPreviewIndexReadOnly: { color: 'rgba(37, 99, 235, 0.58)' },
  productPreviewImage: { width: 72, height: 72, borderRadius: 8, backgroundColor: '#F1F5F9' },
  productPreviewImageReadOnly: { backgroundColor: 'rgba(241, 245, 249, 0.5)', opacity: 0.72 },
  productImagePlaceholder: { alignItems: 'center', justifyContent: 'center' },
  productImageFrame: { position: 'relative', overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  productImageObject: { ...StyleSheet.absoluteFill },
  productImagePlaceholderFill: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  productImageLoadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(248, 250, 252, 0.74)',
  },
  productImagePressed: { opacity: 0.82 },
  productGalleryOverlay: { ...StyleSheet.absoluteFill, zIndex: 80, elevation: 80, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0B1220' },
  productGalleryBackdrop: { ...StyleSheet.absoluteFill, backgroundColor: '#0B1220' },
  productGalleryCard: { maxWidth: '100%', maxHeight: '100%', borderRadius: 0, borderWidth: 0, backgroundColor: '#0B1220', overflow: 'hidden' },
  productGalleryHeader: { position: 'absolute', left: 10, right: 10, zIndex: 3, minHeight: 50, paddingLeft: 13, paddingRight: 7, paddingVertical: 6, borderRadius: 16, backgroundColor: 'rgba(15, 23, 42, 0.82)', flexDirection: 'row', alignItems: 'center', gap: 10 },
  productGalleryTitleWrap: { flex: 1, minWidth: 0 },
  productGalleryTitle: { color: '#FFFFFF', fontSize: 14, lineHeight: 18, fontWeight: '900' },
  productGallerySubtitle: { marginTop: 1, color: '#CBD5E1', fontSize: 11, lineHeight: 14, fontWeight: '800' },
  productGalleryHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  productGalleryCounter: { minWidth: 38, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.12)', color: '#FFFFFF', fontSize: 11, lineHeight: 14, fontWeight: '900', textAlign: 'center' },
  productGalleryCloseButton: { width: 36, height: 36, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  productGallerySlide: { position: 'relative', backgroundColor: '#0B1220', alignItems: 'center', justifyContent: 'center' },
  productGalleryImage: { ...StyleSheet.absoluteFill },
  productGalleryLoader: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(11, 18, 32, 0.66)' },
  productGalleryEmpty: { alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 18 },
  productGalleryEmptyText: { color: '#64748B', fontSize: 12, lineHeight: 16, fontWeight: '800', textAlign: 'center' },
  productGalleryThumbsScroll: { position: 'absolute', left: 0, right: 0, zIndex: 3, maxHeight: 70 },
  productGalleryThumbs: { paddingHorizontal: 12, paddingVertical: 8, gap: 8, borderRadius: 16, backgroundColor: 'rgba(15, 23, 42, 0.72)' },
  productGalleryThumb: { width: 54, height: 54, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)', backgroundColor: '#FFFFFF', overflow: 'hidden' },
  productGalleryThumbActive: { borderColor: '#2563EB', borderWidth: 2 },
  productGalleryThumbImage: { width: '100%', height: '100%' },
  productPreviewBody: { flex: 1, minWidth: 0, justifyContent: 'center', paddingLeft: 10, paddingRight: 10, paddingVertical: 8, gap: 4 },
  productPreviewTitleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  productPreviewTitle: { color: '#0F172A', fontSize: 13, fontWeight: '900', lineHeight: 16, paddingRight: 28 },
  productPreviewTitleReadOnly: { color: 'rgba(15, 23, 42, 0.62)' },
  productPreviewRemoveButton: { position: 'absolute', top: 6, right: 6, width: 26, height: 26, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  productPreviewMeta: { color: '#64748B', fontSize: 11, fontWeight: '700', lineHeight: 14, paddingRight: 2 },
  productPreviewMetaReadOnly: { color: 'rgba(100, 116, 139, 0.58)' },
  productPreviewMetrics: { minHeight: 14, flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 2 },
  productPreviewMetric: { minWidth: 0, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 4 },
  productPreviewMetricValue: { minWidth: 0, flexShrink: 1, color: '#475569', fontSize: 11, fontWeight: '700', lineHeight: 14 },
  productPreviewBottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  productPreviewFormulaRow: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'baseline', gap: 3 },
  productPreviewQuantity: { color: '#334155', fontSize: 13, fontWeight: '900', lineHeight: 16, includeFontPadding: false },
  productPreviewQuantityReadOnly: { color: 'rgba(15, 23, 42, 0.62)' },
  productPreviewPackage: { maxWidth: 44, color: '#64748B', fontSize: 12, fontWeight: '900', lineHeight: 15, includeFontPadding: false },
  productPreviewFormulaSeparator: { color: '#94A3B8', fontSize: 12, fontWeight: '800', lineHeight: 15, includeFontPadding: false },
  productPreviewFormulaSeparatorReadOnly: { color: 'rgba(148, 163, 184, 0.54)' },
  productPreviewPrice: { flexShrink: 1, minWidth: 0, color: '#334155', fontSize: 13, fontWeight: '900', lineHeight: 16, includeFontPadding: false },
  productPreviewPriceReadOnly: { color: 'rgba(15, 23, 42, 0.62)' },
  productPreviewTotals: { flexShrink: 0, maxWidth: 118, alignItems: 'flex-end', justifyContent: 'center' },
  productPreviewProfitRow: { minWidth: 0, maxWidth: '46%', marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 3 },
  productPreviewProfit: { flexShrink: 1, fontSize: 10.5, fontWeight: '900', lineHeight: 12, textAlign: 'right', includeFontPadding: false },
  productPreviewProfitReadOnly: { opacity: 0.68 },
  productPreviewTotal: { maxWidth: 112, color: '#2563EB', fontSize: 14, fontWeight: '900', lineHeight: 17, textAlign: 'right', includeFontPadding: false },
  productPreviewTotalReadOnly: { color: 'rgba(37, 99, 235, 0.58)' },
  productPreviewIssueText: { color: '#DC2626', fontSize: 10.5, fontWeight: '800', lineHeight: 13, marginTop: 2 },
  productPreviewCancelledText: { color: '#64748B' },
  productEditorSheet: { borderTopLeftRadius: 18, borderTopRightRadius: 18, borderWidth: 0, paddingTop: 0, overflow: 'hidden', shadowOpacity: 0.08, shadowRadius: 20, shadowOffset: { width: 0, height: -4 } },
  productEditorScroll: { flex: 1, minHeight: 0 },
  productEditorContent: { flexShrink: 0, paddingTop: 12, paddingBottom: 10, gap: 10 },
  productEditorHeaderBlock: { flexShrink: 0, position: 'relative', borderBottomWidth: 1, borderBottomColor: '#E2E8F0', backgroundColor: '#FFFFFF' },
  productEditorHeaderBlockReadOnly: { borderBottomColor: 'rgba(226, 232, 240, 0.66)', backgroundColor: 'rgba(255, 255, 255, 0.66)' },
  productEditorMediaRow: { position: 'relative', height: 142, flexDirection: 'row', alignItems: 'stretch', paddingLeft: 156, paddingRight: 42 },
  productEditorImageWrap: { position: 'absolute', top: 0, left: 0, width: 156, height: 142, overflow: 'hidden', backgroundColor: '#F3F4F6', borderTopLeftRadius: 18, borderRightWidth: 1, borderRightColor: '#E2E8F0' },
  productEditorImageWrapReadOnly: { backgroundColor: 'rgba(241, 245, 249, 0.56)', borderRightColor: 'rgba(226, 232, 240, 0.66)' },
  productEditorImage: { width: 156, height: 142, borderRadius: 0, backgroundColor: '#F3F4F6' },
  productEditorImageReadOnly: { backgroundColor: 'rgba(241, 245, 249, 0.5)', opacity: 0.72 },
  productEditorCloseButton: { position: 'absolute', top: 8, right: 8, width: 30, height: 30, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center', zIndex: 3 },
  productEditorCloseButtonReadOnly: { backgroundColor: 'rgba(255, 255, 255, 0.62)' },
  productEditorInfo: { flex: 1, minWidth: 0, paddingLeft: 12, paddingRight: 0, paddingVertical: 14, justifyContent: 'center', gap: 9 },
  productEditorInfoRow: { gap: 1 },
  productEditorInfoLabel: { color: '#64748B', fontSize: 9.5, lineHeight: 12, fontWeight: '800', textTransform: 'uppercase' },
  productEditorInfoValue: { color: '#0F172A', fontSize: 12, lineHeight: 15, fontWeight: '800' },
  productEditorTitle: { color: '#0F172A', fontSize: 15, fontWeight: '800', lineHeight: 19, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12 },
  productEditorLabel: { color: '#64748B', fontSize: 11, lineHeight: 14, fontWeight: '800', textTransform: 'uppercase' },
  productEditorLabelReadOnly: { color: 'rgba(100, 116, 139, 0.58)' },
  productEditorFieldsRow: { paddingHorizontal: 12, flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  productEditorAdaptiveField: { flexGrow: 0, flexShrink: 0, gap: 5 },
  productEditorQtyStepper: { width: '100%', height: 52, borderRadius: 5, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF', overflow: 'hidden', flexDirection: 'row', alignItems: 'center' },
  productEditorQtyButton: { width: 40, height: 50, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F8FAFC' },
  productEditorQtyInput: { flex: 1, height: 50, minHeight: 50, backgroundColor: '#FFFFFF', textAlign: 'center' },
  productEditorQtyInputContent: { height: 50, paddingHorizontal: 0, fontSize: 18, color: '#0F172A', fontWeight: '800', textAlign: 'center' },
  productEditorInputOutline: { borderWidth: 0, borderRadius: 0, borderColor: 'transparent' },
  productEditorPackageRow: { width: '100%', height: 52, borderRadius: 5, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC', flexDirection: 'row', overflow: 'hidden', padding: 2 },
  productEditorPackageReadonly: { width: '100%', height: 52, borderRadius: 5, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  productEditorPackageReadonlyText: { color: '#64748B', fontSize: 11, fontWeight: '800' },
  productEditorPackageButton: { flex: 1, minWidth: 0, height: 46, borderRadius: 3, borderWidth: 1, borderColor: 'transparent', backgroundColor: 'transparent', paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center' },
  productEditorPackageButtonActive: { borderColor: '#2563EB', backgroundColor: '#FFFFFF' },
  productEditorPackageText: { color: '#64748B', fontSize: 11, fontWeight: '700' },
  productEditorPackageTextActive: { color: '#2563EB', fontWeight: '900' },
  productEditorPriceSkeleton: { position: 'absolute', left: 10, alignSelf: 'center' },
  productEditorPriceBox: { height: 52, borderRadius: 5, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', paddingRight: 3 },
  productEditorPriceBoxInvalid: { borderColor: '#DC2626', backgroundColor: '#FEF2F2' },
  productEditorPriceInput: { flex: 1, height: 50, minHeight: 50, backgroundColor: 'transparent' },
  productEditorPriceInputContent: { height: 50, paddingHorizontal: 7, fontSize: 17, color: '#0F172A', fontWeight: '800', textAlign: 'center' },
  productEditorCurrency: { marginRight: 7, color: '#64748B', fontSize: 16, fontWeight: '700' },
  productEditorPriceReset: { width: 32, height: 36, borderLeftWidth: 1, borderLeftColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center' },
  productEditorFooter: { borderTopWidth: 1, borderTopColor: '#E2E8F0', backgroundColor: '#FFFFFF', paddingHorizontal: 12, paddingTop: 9, paddingBottom: 12, flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  productEditorReadOnlySurface: { borderColor: 'rgba(203, 213, 225, 0.6)', backgroundColor: 'rgba(255, 255, 255, 0.62)' },
  productEditorReadOnlySoftSurface: { borderColor: 'rgba(226, 232, 240, 0.66)', backgroundColor: 'rgba(248, 250, 252, 0.56)' },
  productEditorReadOnlyButton: { opacity: 0.74 },
  productEditorReadOnlyButtonActive: { borderColor: 'rgba(37, 99, 235, 0.36)', backgroundColor: 'rgba(255, 255, 255, 0.5)' },
  productEditorReadOnlyText: { color: 'rgba(15, 23, 42, 0.58)' },
  productEditorReadOnlyMutedText: { color: 'rgba(100, 116, 139, 0.58)' },
  productEditorReadOnlyInputText: { color: 'rgba(15, 23, 42, 0.62)' },
  productEditorReadOnlyIconButton: { borderLeftColor: 'rgba(226, 232, 240, 0.62)' },
  productEditorReadOnlyStepButton: { backgroundColor: 'rgba(248, 250, 252, 0.5)' },
  productEditorReadOnlyInputSurface: { backgroundColor: 'rgba(255, 255, 255, 0.35)' },
  productEditorFooterReadOnly: { borderTopColor: 'rgba(226, 232, 240, 0.66)', backgroundColor: 'rgba(255, 255, 255, 0.66)' },
  productEditorReadOnlyTotalText: { color: 'rgba(15, 23, 42, 0.66)' },
  productEditorFooterTotalWrap: { flex: 1, minWidth: 0, gap: 4 },
  productEditorFooterTotalLabel: { color: '#2563EB', fontSize: 11, lineHeight: 14, fontWeight: '900', textTransform: 'uppercase' },
  productEditorFooterTotalRow: { height: 52, justifyContent: 'center', alignItems: 'flex-start', gap: 1 },
  productEditorFooterTotal: { color: '#0F172A', fontSize: 22, lineHeight: 25, fontWeight: '900' },
  productEditorFooterProfitRow: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 15 },
  productEditorFooterProfit: { flexShrink: 1, fontSize: 11.5, lineHeight: 14, fontWeight: '900', includeFontPadding: false },
  productEditorFooterQuantity: { flexGrow: 0, flexShrink: 0, marginLeft: 'auto', gap: 4 },
  lineHeaderRow: { minHeight: 24, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 6, paddingVertical: 4, backgroundColor: '#F8FAFC', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  lineHeaderText: { fontSize: 9, color: '#64748B', fontWeight: '900', textTransform: 'uppercase' },
  lineHeaderNo: { width: 36 },
  lineHeaderTitle: { flex: 1 },
  lineHeaderQty: { width: 74, textAlign: 'center' },
  lineHeaderTotal: { width: 90, textAlign: 'right' },
  lineHeaderPack: { width: 82, textAlign: 'center' },
  lineHeaderPriceType: { flex: 1, textAlign: 'left' },
  lineHeaderPrice: { width: 84, textAlign: 'center' },
  lineCardPaper: { borderBottomWidth: 1, borderBottomColor: '#E2E8F0', backgroundColor: '#FFFFFF' },
  productFlatCard: { marginHorizontal: 4, marginTop: 4, borderWidth: 1, borderColor: '#D8E2F0', borderRadius: 5, backgroundColor: '#FFFFFF', padding: 7, gap: 8 },
  productCardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  productTitleBlock: { flex: 1, minWidth: 0 },
  productTitleLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 5 },
  productCardTitle: { flex: 1, minWidth: 0, color: '#0F172A', fontWeight: '900', fontSize: 12, lineHeight: 15 },
  productCardMeta: { marginTop: 2, marginLeft: 21, fontSize: 10, color: '#64748B', fontWeight: '800', lineHeight: 12 },
  productTotalBlock: { maxWidth: 112, alignItems: 'flex-end', paddingTop: 1 },
  productTotalLabel: { fontSize: 8.5, color: '#64748B', fontWeight: '900', textTransform: 'uppercase' },
  productTotalValue: { marginTop: 2, color: '#2563EB', fontWeight: '900', fontSize: 12, lineHeight: 14 },
  productDeleteButton: { width: 24, height: 24, borderRadius: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F8FAFC' },
  lineCardContentPaper: { paddingHorizontal: 6, paddingVertical: 6 },
  lineRow: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  lineTopCompact: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  lineDeletePaper: { width: 20, height: 20, margin: 0, marginLeft: -2 },
  lineDeleteFlat: { width: 22, height: 28, alignItems: 'center', justifyContent: 'center' },
  lineDeleteCompact: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center', marginLeft: -2 },
  lineNoCompact: { width: 15, color: '#64748B', fontWeight: '900', fontSize: 10.5, textAlign: 'center' },
  productFlatIndex: { minWidth: 16, height: 16, borderRadius: 4, backgroundColor: '#EFF6FF', color: '#2563EB', fontSize: 9.5, fontWeight: '900', textAlign: 'center', lineHeight: 16 },
  lineTitleCompact: { color: '#111827', fontWeight: '900', fontSize: 11.5, lineHeight: 14 },
  lineMetaCompact: { marginTop: 1, fontSize: 10, color: '#64748B', fontWeight: '700' },
  lineTotalCompact: { width: 88, color: '#2563EB', fontWeight: '900', fontSize: 11.5, paddingLeft: 4, textAlign: 'right' },
  lineControlsRow: { flexDirection: 'row', alignItems: 'center', paddingLeft: 42, paddingTop: 6 },
  lineControlsGrid: { marginTop: 6, paddingLeft: 42, flexDirection: 'row', alignItems: 'flex-start', gap: 5, flexWrap: 'wrap' },
  productControlsGrid: { flexDirection: 'row', alignItems: 'flex-start', flexWrap: 'wrap', gap: 7 },
  productControl: { width: '31%', minWidth: 82, gap: 3 },
  productControlWide: { width: '44%', minWidth: 126, gap: 3 },
  productControlFull: { flex: 1, minWidth: 148, gap: 3 },
  productQtyStepper: { height: 32, flexDirection: 'row', alignItems: 'center', gap: 2 },
  productStepperButton: { width: 27, height: 30, borderRadius: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0' },
  productQtyInput: { backgroundColor: '#FFFFFF', textAlign: 'center', fontSize: 11.5 },
  productPriceInput: { height: 32, backgroundColor: '#FFFFFF', fontSize: 11.5 },
  productInputOutline: { borderRadius: 4, borderColor: '#CBD5E1' },
  productStaticField: { height: 32, borderRadius: 4, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#F8FAFC', paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  productSelectField: { height: 32, borderRadius: 4, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF', paddingHorizontal: 8, justifyContent: 'center' },
  productPriceTypeRow: { height: 32, flexDirection: 'row', alignItems: 'center', gap: 4 },
  productPriceTypeField: { flex: 1, minWidth: 0 },
  productResetButton: { width: 30, height: 32, borderRadius: 4, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  productFieldText: { color: '#0F172A', fontSize: 10.5, fontWeight: '900' },
  lineControlCell: { gap: 2 },
  lineControlCellPack: { minWidth: 56 },
  lineControlCellPriceType: { flex: 1, minWidth: 118 },
  lineControlCellPrice: { minWidth: 74 },
  lineControlLabel: { fontSize: 8.5, color: '#64748B', fontWeight: '900', textTransform: 'uppercase' },
  stepperCompact: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  stepButtonPaper: { margin: 0, borderWidth: 0, backgroundColor: '#FFFFFF' },
  stepButtonCompact: { borderRadius: 7, borderWidth: 1, borderColor: '#CBD5E1', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  stepTextCompact: { fontSize: 15, color: '#334155', fontWeight: '900' },
  smallInputPaper: { backgroundColor: '#FFFFFF', textAlign: 'center', fontSize: 11.5 },
  smallInputOutlinePaper: { borderRadius: 4, borderColor: '#CBD5E1' },
  invalidInputOutline: { borderColor: '#DC2626' },
  smallInputCompact: { flex: 1, borderRadius: 7, borderWidth: 1, borderColor: '#CBD5E1', textAlign: 'center', fontWeight: '900', fontSize: 12, color: '#0F172A', backgroundColor: '#FFFFFF', paddingHorizontal: 4, paddingVertical: 0 },
  compactField: { borderRadius: 4, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF', paddingHorizontal: 7, flexDirection: 'row', alignItems: 'center', gap: 4 },
  compactStaticField: { backgroundColor: '#F8FAFC', alignSelf: 'flex-start' },
  compactButtonPaper: { borderRadius: 4, justifyContent: 'center' },
  compactButtonContent: { paddingHorizontal: 6 },
  compactButtonLabel: { fontSize: 10, fontWeight: '800', marginHorizontal: 0, marginVertical: 0 },
  compactPackField: { justifyContent: 'space-between' },
  compactPriceTypeField: { flex: 1, justifyContent: 'space-between' },
  compactFieldText: { flex: 1, fontSize: 10.5, color: '#0F172A', fontWeight: '800' },
  priceTypeButtonWrap: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' },
  priceTypeButtonPaper: { flex: 1, minWidth: 0, borderRadius: 4 },
  compactResetButton: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
  compactResetButtonPaper: { width: 24, height: 24, margin: 0, marginLeft: 2 },
  smallPriceInputPaper: { backgroundColor: '#FFFFFF', fontSize: 11.5 },
  smallPriceInputCompact: { borderRadius: 7, borderWidth: 1, borderColor: '#CBD5E1', fontWeight: '800', fontSize: 11.5, color: '#0F172A', backgroundColor: '#FFFFFF', paddingHorizontal: 8, paddingVertical: 0, textAlign: 'left' },
  lineErrorCompact: { paddingLeft: 42, paddingTop: 4, fontSize: 10, lineHeight: 12, color: '#B91C1C', fontWeight: '700' },
  lineCard: { borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#FFFFFF', padding: 10, gap: 10 },
  lineTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  lineDelete: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  lineNo: { width: 28, color: '#64748B', fontWeight: '900', paddingTop: 4 },
  lineTitle: { color: '#111827', fontWeight: '900', fontSize: 14 },
  lineTotal: { color: '#111827', fontWeight: '900', fontSize: 15 },
  lineGrid: { gap: 8 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepButton: { width: 34, height: 34, borderRadius: 8, borderWidth: 1, borderColor: '#BFDBFE', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  stepText: { fontSize: 18, color: '#2563EB', fontWeight: '900' },
  smallInput: { flex: 1, height: 36, borderRadius: 8, borderWidth: 1, borderColor: '#CBD5E1', textAlign: 'center', fontWeight: '900', color: '#0F172A', backgroundColor: '#FFFFFF' },
  priceInput: { height: 42 },
  invalidInput: { borderColor: '#DC2626', backgroundColor: '#FEF2F2' },
  total: { fontSize: 18, color: '#111827', fontWeight: '900' },
  itemsFlatSection: { backgroundColor: 'transparent' },
  itemsToolbarWrap: { position: 'relative', backgroundColor: '#FFFFFF', zIndex: 30, paddingHorizontal: 10, paddingTop: 7, paddingBottom: 9, borderBottomLeftRadius: 18, borderBottomRightRadius: 18 },
  itemsToolbarHeaderWrap: { position: 'relative', backgroundColor: '#FFFFFF', zIndex: 2 },
  itemsFlatToolbar: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFFFFF', zIndex: 2 },
  itemsSearchFlat: { flex: 1, height: 36, backgroundColor: '#F8FAFC', borderRadius: 9, borderWidth: 1, borderColor: '#D8E2F0', elevation: 0 },
  itemsSearchFlatInput: { fontSize: 13, color: '#0F172A', fontWeight: '700' },
  itemsToolbarButton: { width: 36, height: 36, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  itemsToolbarButtonSuccess: { backgroundColor: '#16A34A' },
  itemsToolbarButtonDanger: { backgroundColor: '#DC2626' },
  itemsSearchResults: { position: 'absolute', top: 47, left: 10, right: 10, zIndex: 30, elevation: 12, maxHeight: 224, borderWidth: 1, borderColor: '#D8E2F0', backgroundColor: 'rgba(255,255,255,0.96)', overflow: 'hidden', borderRadius: 12, shadowColor: '#0F172A', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } },
  itemsSearchResultsPortal: { position: 'absolute', zIndex: 999, elevation: 18, maxHeight: 224, borderWidth: 1, borderColor: '#D8E2F0', backgroundColor: 'rgba(255,255,255,0.98)', overflow: 'hidden', borderRadius: 12, shadowColor: '#0F172A', shadowOpacity: 0.14, shadowRadius: 14, shadowOffset: { width: 0, height: 8 } },
  itemsSearchResultsScroll: { maxHeight: 224 },
  itemsSearchStateRow: { minHeight: 34, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  itemsSearchStateText: { paddingHorizontal: 8, paddingVertical: 8, color: '#64748B', fontSize: 11.5, fontWeight: '800' },
  itemsSearchErrorText: { paddingHorizontal: 8, paddingVertical: 8, color: '#B91C1C', fontSize: 11.5, fontWeight: '800' },
  itemsSearchResultRow: { minHeight: 42, paddingHorizontal: 8, paddingVertical: 5, borderTopWidth: 1, borderTopColor: '#EEF2F7', flexDirection: 'row', alignItems: 'center', gap: 8 },
  itemsSearchResultIcon: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  itemsSearchResultThumbWrap: { width: 34, height: 34, flexShrink: 0, position: 'relative' },
  itemsSearchResultThumb: { width: 34, height: 34, borderRadius: 8, backgroundColor: 'transparent' },
  itemsSearchResultThumbBadge: { position: 'absolute', right: -3, bottom: -3, width: 15, height: 15, borderRadius: 999, borderWidth: 1.5, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  itemsSearchResultThumbBadgeAdd: { backgroundColor: '#2563EB' },
  itemsSearchResultThumbBadgeSelected: { backgroundColor: '#16A34A' },
  itemsSearchResultTextWrap: { flex: 1, minWidth: 0 },
  itemsSearchResultTitle: { color: '#0F172A', fontSize: 12, fontWeight: '900', lineHeight: 15 },
  itemsSearchResultMeta: { marginTop: 1, color: '#64748B', fontSize: 10.5, fontWeight: '700', lineHeight: 13 },
  itemsSearchLoadMoreSpacer: { height: 8 },
  searchbar: { backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1, borderColor: '#CBD5E1', elevation: 0 },
  searchbarInput: { minHeight: 0, fontSize: 14, color: '#0F172A' },
  pickerToolbar: { paddingHorizontal: 8, paddingTop: 6, paddingBottom: 4, gap: 6 },
  pickerBottomSheetWrap: { position: 'absolute', zIndex: 14, bottom: 0 },
  pickerBottomSheet: { width: '100%', height: '100%', borderTopLeftRadius: 8, borderTopRightRadius: 8, borderWidth: 1, borderColor: '#D8E2F0', backgroundColor: '#FFFFFF', paddingTop: 5, paddingBottom: 8, gap: 0, shadowColor: '#0F172A', shadowOpacity: 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: -6 }, elevation: 14 },
  pickerBottomSheetHandle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 999, backgroundColor: '#D0D5DD', marginBottom: 12 },
  pickerBottomSheetHeader: { minHeight: 44, paddingLeft: 16, paddingRight: 12, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pickerBottomSheetTitleRow: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  pickerBottomSheetHeaderActions: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: 8 },
  pickerBottomSheetTitle: { flex: 1, minWidth: 0, fontSize: 16, lineHeight: 20, fontWeight: '800', color: '#111827' },
  pickerBottomSheetClose: { width: 36, height: 36, borderRadius: 999, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  pickerBottomSheetBody: { flex: 1, minHeight: 0, gap: 0 },
  pickerBottomSheetNativeBackground: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  pickerBottomSheetNativeHandle: { paddingTop: 8, backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  pickerBottomSheetNativeContent: { flex: 1, minHeight: 0, backgroundColor: '#FFFFFF' },
  pickerBottomSheetNativeHandleOverlay: { position: 'absolute', top: 0, left: 0, right: 0, height: 0, paddingTop: 0, backgroundColor: 'transparent', zIndex: 10 },
  pickerBottomSheetHandleOverlay: { position: 'absolute', top: 10, left: '50%', marginLeft: -18, marginBottom: 0, zIndex: 10 },
  pickerSearchInput: {},
  pickerSearchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pickerScroll: { flex: 1, minHeight: 0 },
  pickerSearchFlat: { flex: 1, minWidth: 0, height: 34, backgroundColor: '#FFFFFF', borderRadius: 4, borderWidth: 1, borderColor: '#CBD5E1', elevation: 0 },
  productPickerSearchFlat: { flex: 1, minWidth: 0 },
  pickerSearchInputFlat: { fontSize: 13, color: '#0F172A', fontWeight: '800' },
  pickerListContent: { paddingBottom: 20, flexGrow: 1 },
  pickerFlatRow: { minHeight: 54, borderBottomWidth: 1, borderBottomColor: '#E2E8F0', backgroundColor: '#FFFFFF', paddingLeft: 10, paddingRight: 8, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 8 },
  pickerAddressChoice: { flex: 1, minWidth: 0, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  pickerAddressAction: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  pickerAddressFooter: { backgroundColor: '#FFFFFF', paddingHorizontal: 14, paddingTop: 10, gap: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#CBD5E1' },
  warehouseGroupHeader: { minHeight: 38, paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#D8E2F0', backgroundColor: '#F1F5F9', flexDirection: 'row', alignItems: 'center', gap: 7 },
  warehouseGroupHeaderText: { color: '#334155', fontSize: 12, lineHeight: 16, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 0.35 },
  productPickerRow: { minHeight: 84, paddingLeft: 5, paddingRight: 10, paddingVertical: 2, gap: 8 },
  pickerFlatRowSelected: { borderColor: '#BFDBFE', backgroundColor: '#EFF6FF' },
  productPickerThumb: { width: 80, height: 80, borderRadius: 10, backgroundColor: 'transparent' },
  productPickerQuantityThumb: { width: '100%', flex: 1, borderRadius: 6, backgroundColor: 'transparent' },
  productPickerThumbDisabled: { opacity: 0.55 },
  pickerFlatTextWrap: { flex: 1, minWidth: 0 },
  pickerFlatTitle: { color: '#0F172A', fontSize: 12.5, fontWeight: '900', lineHeight: 15 },
  pickerFlatTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pickerFlatTitleDebt: { color: '#991B1B', flexShrink: 1 },
  pickerDebtBadge: { color: '#B91C1C', fontSize: 10, lineHeight: 14, fontWeight: '900', backgroundColor: '#FEE2E2', borderRadius: 999, paddingHorizontal: 7, paddingVertical: 1 },
  pickerFlatMeta: { marginTop: 1, color: '#64748B', fontSize: 10.5, fontWeight: '800', lineHeight: 12.5 },
  productPickerMetaRow: { marginTop: 3, minWidth: 0, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 10, rowGap: 2 },
  productPickerMetaRowCompact: { marginTop: 1, columnGap: 7, flexWrap: 'nowrap' },
  productPickerMetaItem: { minWidth: 0, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 3 },
  productPickerMetaValue: { minWidth: 0, flexShrink: 1, color: '#64748B', fontSize: 10.5, lineHeight: 13, fontWeight: '800', includeFontPadding: false },
  productPickerMetaValueCompact: { fontSize: 10, lineHeight: 12 },
  productPickerSelectedText: { marginTop: 3, color: '#1D4ED8', fontSize: 11, lineHeight: 13, fontWeight: '900' },
  productPickerAlreadyText: { marginTop: 3, color: '#B91C1C', fontSize: 11, lineHeight: 13, fontWeight: '900' },
  pickerRowSurface: { backgroundColor: '#FFFFFF' },
  pickerRowTitle: { color: '#111827', fontSize: 15, fontWeight: '800' },
  pickerRowMeta: { color: '#64748B', fontSize: 12, fontWeight: '600' },
  pickerRowDisabled: { color: '#B91C1C' },
  pickerRowChevron: { alignSelf: 'center', marginVertical: 10 },
  pickerFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14 },
  pickerFooterText: { color: '#64748B', fontSize: 12, fontWeight: '700' },
  productCard: { borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#FFFFFF', padding: 12, gap: 7 },
  disabled: { opacity: 0.55 },
  infoText: { color: '#64748B', fontWeight: '700', textAlign: 'center', padding: 16 },
  referenceSection: { borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', padding: 12, gap: 8 },
  referenceScroll: { flex: 1, minHeight: 0 },
  referenceSheetContent: { gap: 8, paddingBottom: 10 },
  referenceRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  referenceLabel: { width: 120, color: '#64748B', fontWeight: '900', fontSize: 12 },
  referenceValue: { flex: 1, color: '#0F172A', fontWeight: '700', fontSize: 12 },
  error: { color: '#B91C1C', backgroundColor: '#FEE2E2', borderRadius: 10, padding: 10, fontWeight: '800' },
  dialogPaper: { borderRadius: 16, backgroundColor: '#FFFFFF' },
  confirmDialogPaper: { maxWidth: 430, width: '90%', alignSelf: 'center', borderRadius: 28, backgroundColor: '#FFFFFF', overflow: 'hidden' },
  confirmDialogContent: { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 16, gap: 14 },
  confirmDialogTitle: { color: '#0F172A', fontSize: 22, lineHeight: 27, fontWeight: '900', textAlign: 'center', paddingTop: 6, paddingHorizontal: 4 },
  confirmDialogMessage: { color: '#475569', fontSize: 14, lineHeight: 20, textAlign: 'center', fontWeight: '700' },
  confirmDialogActions: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 2, flexWrap: 'wrap' },
  confirmDialogTextButton: { flex: 1, borderRadius: 14, borderColor: '#CBD5E1', minWidth: 140 },
  confirmDialogPrimaryButton: { flex: 1, borderRadius: 14, minWidth: 140 },
  confirmDialogButtonContent: { minHeight: 46, paddingHorizontal: 8 },
  confirmDialogButtonLabel: { marginVertical: 0, fontSize: 13, fontWeight: '900' },
  modalBackdropPaper: { flex: 1, margin: 0, justifyContent: 'flex-end' },
  modalBackdropPaperFull: { justifyContent: 'flex-end' },
  modalSheetPaper: { maxHeight: '86%', borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: '#FFFFFF', overflow: 'hidden' },
  modalSheetPaperFull: { height: '100%', borderTopLeftRadius: 0, borderTopRightRadius: 0 },
  sheetHeader: { minHeight: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 16, paddingRight: 8 },
  sheetTitle: { fontSize: 20, fontWeight: '900', color: '#111827' },
  sheetCloseButton: { margin: 0 },
  sheetBody: { flex: 1, minHeight: 0, padding: 14, gap: 12 },
});
