import { useEditorPerformance } from './lib/editorPerformance';
import { useLineEditorDiagnostics, useOrderSaveDiagnostics } from './lib/orderEditorDiagnostics';
import { useOrderListBackdrop } from './hooks/useOrderListBackdrop';
import { countActiveOrderFilters, OrdersFiltersFullscreen } from './OrdersFiltersFullscreen';
import { useOrderLoopStage } from './screen/orderLoopStage';
import { withPendingLineInput, type PendingLineInputReader } from './lib/pendingLineInput';
import {defaultsUnavailableMessage} from './lib/defaultSuggestions';
import { PRODUCT_PICKER_PAGE_SIZE, ProductPickerWindow, productPageNearEdge, samplePickerScroll, productPickerAnchor } from './lib/productPickerWindow';
import { pausePendingProducts, patchPickerProducts } from './lib/productFreshness';
﻿import TabBarSpacer from '@/components/Navigation/TabBarSpacer';
import { useOptionalTabBarVisibility } from '@/components/Navigation/TabBarVisibilityContext';
import { useNotificationViewport } from '@/context/NotificationViewportContext';
import DateTimeInput from '@/components/ui/DateTimeInput';
import { OrderShareSheet } from './components/OrderShareSheet';
import { CoveredOrderEditor } from './screen/mobile/CoveredOrderEditor';
import { hasPriceReview } from './lib/priceReview';
import { persistedOrderSubmissionError, submittedVersionOf } from './lib/orderSubmissionPresentation';
import { isLegacyDraftConflict } from './lib/orderAmendmentReview';
import { getClientOrderItems } from './lib/orderItems';
import { DraftProductSelection, draftSelectionKey, remainingSelection } from './lib/draftProductSelection';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '@/utils/config';
import { OrderProfitBadge } from './components/OrderProfitBadge';
import { useOrderShareActions } from './hooks/useOrderShareActions';
import { useOrderDocumentNavigation } from './hooks/useOrderDocumentNavigation';
import { useOrderAction } from './hooks/useOrderAction';
import { useDeliveryAddressOperation } from './hooks/useDeliveryAddressOperation';
import { DeliveryAddressCommentSheet } from './screen/mobile/DeliveryAddressCommentSheet';
import { DeliveryAddressEditor } from './screen/mobile/DeliveryAddressEditor';
import { syncOfflineDeliveryAddresses } from './offline/offlineOrdersSync';
import {
  deliveryAddressIdentity, deliveryAddressLabel, deliveryLocationChanged, sameDeliveryAddress,
  type DeliveryAddressCommand, type DeliveryAddressPoint, type DeliveryAddressReceipt,
} from './lib/deliveryAddressEditor';
import ContextMenuTrigger from '@/components/ui/ContextMenuTrigger';
import type { ContextMenuItem } from '@/components/ui/ContextMenu';
import { AppConversationListRow } from '@/components/ui/AppConversationListRow';
import { AppPickerListRow } from '@/components/ui/AppPickerListRow';
import { AppListPanel, AppListPanelActionButton } from '@/components/ui/AppListPanel';
import { useHeaderContentTopInset } from '@/components/Navigation/useHeaderContentTopInset';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import { LiquidGlassSurface } from '@/components/ui/LiquidGlassSurface';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import {
  MobileOrderDocumentHeader,
  MOBILE_ORDER_DOCUMENT_ACTION_SIZE,
  MOBILE_ORDER_DOCUMENT_HEADER_HEIGHT,
  MOBILE_ORDER_DOCUMENT_TABS_HEIGHT,
} from './components/MobileOrderDocumentHeader';
import { MobileOrderStatus } from './components/MobileOrderStatus';
import { ORDER_DOCUMENT_SEGMENT_INSET, OrderDocumentSegmentedTrack } from './components/OrderDocumentSegmentedTrack';
import { getClientOrderDeliveryType, canComputeLineProfit, computeLineProfit, computeLineMarkupPercent, computeLineTotal, formatDateTime, formatMoney, getClientOrderDisplayNumber, getDisplayedUnitPriceValue, getEffectiveBasePrice, MISSING_SELLING_PRICE_MESSAGE, getClientOrdersResponsiveMetrics, getOrderDisplayStatusLabelWithQueue, getDraftItemCancelReason, getPackageMultiplier, hasManualPrice, buildNewItem, isCancelledDraftItem, isValidManualPriceValue, isValidQuantityValue, isWeightDraftItem, displayedUnitPriceToBasePriceInput, normalizePriceInput, normalizeQuantityInput, resolveClientOrdersDocumentBottomBarLayout, resolveClientOrdersEditorTier, resolveClientOrdersLayoutTier, type ClientOrdersDocumentBottomBarLayout, type DraftItem, DEFAULT_ORDER_CURRENCY } from './lib/clientOrdersShared';
import {
  formatDateOnly,
  formatStockQuantity,
  formatStockInlineLabel,
  buildWarehousePickerRows,
  getPickerItemMeta,
  getPickerItemTitle,
  getSelectedPickerGuid,
  orderReferenceRows,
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
import { CounterpartyPicker } from './screen/mobile/CounterpartyPicker';
import { useOrderPickerPreference } from './hooks/useOrderPickerPreference';
import {
  getClientOrderInvoiceActionLabel,
  getClientOrderInvoiceIdentifier,
  getClientOrderInvoicePresentation,
  hasClientOrderInvoiceDocument,
  isClientOrderInvoiceRequestForOrder,
  getDownloadableClientOrderInvoices,
  saveClientOrderInvoicePdf,
  shareClientOrderInvoicePdf,
} from './lib/clientOrderInvoices';
import { useClientOrdersWorkspace } from './hooks/useClientOrdersWorkspace';
import { useCustomerPurchaseHistory } from './hooks/useCustomerPurchaseHistory';
import { ProductPickerSnapshot } from './lib/productPickerSnapshot';
import { ProductPickerFullscreenPanel } from './screen/mobile/ProductPickerFullscreenPanel';
import { getClientOrderInvoices, getClientOrderProductsBatch, getClientOrderReferenceDetails, requestClientOrderInvoice } from '@/utils/clientOrdersService';
import type { PickerImage, ClientOrder, ClientOrderCounterpartyOption, ClientOrderDeliveryAddressOption, ClientOrderInvoice, ClientOrderOrganization, ClientOrderPriceTypeOption, ClientOrderProduct, ClientOrderReferenceDetails, ClientOrderReferenceKind, ClientOrderWarehouseOption } from '@/utils/clientOrdersService';
import { useServerStatus } from '@/src/shared/network/useServerStatus';
import { orderTitle, normalizeClientOrderUserErrorMessage, formatOrderProfitFigure, withColorOpacity } from './lib/orderPresentation';
import { OrdersListPageStatus } from './screen/mobile/OrdersListPageStatus';
import { ORDERS_LIST_CARD_MIN_HEIGHT, OrderListCard, OrderListSeparator, type OrderListContextAction } from './screen/mobile/OrderListCard';
import { setAutomaticUpdateChecksPaused } from '@/src/shared/appUpdate/automaticUpdateChecks';
import { catalogRevision, subscribeCatalog } from '../productCatalog/catalogRevision';
import { missingCatalogProducts, getCatalogProductsByGuids, scheduleProductCatalogSync } from '@/src/features/productCatalog';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurTargetView } from 'expo-blur';
import { ProductThumb } from './screen/mobile/ProductThumb';
import { useOrderScreenActivity } from './hooks/useOrderScreenActivity';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { AndroidOrderPages } from './screen/mobile/AndroidOrderPages';
import PagerView, {
  type ClientOrdersPagerRef,
  type PagerViewOnPageSelectedEvent,
} from './ClientOrdersPager';
import { Alert, Animated, Dimensions, findNodeHandle, FlatList, Keyboard, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text as NativeText, TextInput, UIManager, useWindowDimensions, View } from 'react-native';
import type { FlatListProps, GestureResponderEvent, LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, ScrollViewProps, StyleProp, ViewStyle } from 'react-native';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { AppEdgeBlur } from '@/components/ui/AppScreenBlur';
import { PANEL_BLUR, PANEL_BLUR_EXTENSION } from '@/components/ui/appBlurTokens';
import { guidedOrderLayout, orderReferencePane, useNewOrderPicker } from './screen/mobile/orderReferencePane';
import { APP_LAYOUT } from '@/src/shared/layout/appLayout';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActivityIndicator, Button as PaperButton, Menu, Surface, Text } from 'react-native-paper';
import {
  ConfirmDialog,
  InfoText,
  PickerBottomSheet,
  PickerBottomSheetScrollView,
  PickerBottomSheetTextInput,
  SheetModal,
} from './screen/mobile/ClientOrdersMobileUi';
import {
  SearchPickerScreen,

} from './screen/mobile/SearchPickerScreen';


import { ProductImageGalleryModal, getProductGalleryImages, type ProductGalleryImage } from './screen/mobile/ProductImageGalleryModal';
import { productThumbnailUri, productWithCachedPhoto } from './lib/productImageCache';
import { ORDERS_LIST_ERROR_MIN_HEIGHT, OrdersListError, OrdersListHeader } from './screen/mobile/OrdersListHeader';
import { ORDERS_SHIPMENT_STRIP_HEIGHT, OrdersShipmentDateStrip } from './screen/mobile/OrdersShipmentDateStrip';
import { OrdersShipmentDateHeading } from './screen/mobile/OrdersShipmentDateHeading';
import { OrdersShipmentViewport } from './screen/mobile/OrdersShipmentViewport';
import { useOrdersShipmentNavigation } from './screen/mobile/useOrdersShipmentNavigation';
import { useOrdersShipmentDays } from './screen/mobile/useOrdersShipmentDays';
import { formatShipmentDay, getShipmentDay, groupOrdersByShipmentDay } from './lib/orderShipmentDates';
import { getAnchoredOrdersBottomPadding, isNearOrdersPageEdge, type OrdersPageDirection } from './lib/orderListPagination';
import { OrdersListCatalog } from './screen/mobile/OrdersListCatalog';
import { getOrdersDockContentMinHeight, getOrdersListBackdropProps, OrdersListDock, useOrdersMetricsExpanded } from './screen/mobile/OrdersListDock';
import { APP_TOOLBAR_LAYOUT } from '@/components/ui/appToolbarLayout';
import { useHelpReducedMotion } from '@/src/features/help/helpTheme';
import { HelpIcon } from '@/src/features/help/components/HelpPrimitives';

type ScreenMode = 'orders' | 'editor';
type ShipmentOrderRow = ReturnType<typeof groupOrdersByShipmentDay<ClientOrder>>[number];
const shipmentOrderRowKey = ({ order }: ShipmentOrderRow) => order.guid;
const shipmentOrderRowType = ({ heading }: ShipmentOrderRow) => heading ? 'date-start' : 'order';

function ShipmentOrderSeparator({ trailingItem }: { trailingItem?: ShipmentOrderRow }) {
  return trailingItem?.heading ? null : <OrderListSeparator />;
}
type EditorSection = 'header' | 'items';
// Keep the animated picker button inside its parent's Android touch bounds.
const DOCUMENT_PICKER_HEIGHT = APP_TOOLBAR_LAYOUT.actionSize + 2;
type DocumentOpeningState = 'existing' | 'copy' | null;
type PickerKind = ClientOrdersPickerKind;
type InvoiceFileAction = 'download' | 'share';
type ClientOrdersMobileScreenProps = {
  onExit: () => void;
  routeLeaving: boolean;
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
const IN_STOCK_KEY = 'clientOrders.productPicker.inStockOnly';
const COUNTERPARTY_MANAGER_ONLY_KEY = 'clientOrders.counterpartyPicker.managerOnly';
const SheetScrollView = (PickerBottomSheetScrollView || ScrollView) as any;
const SheetTextInput = (PickerBottomSheetTextInput || TextInput) as any;
const NativeAnimatedPagerView = Animated.createAnimatedComponent(PagerView);
// Keep the recycler and its scroll offset while the editor owns the screen.
const OrdersListPanel = React.memo(AppListPanel, (previous, next) => !previous.active && !next.active);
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

const LINE_ITEM_SCROLL_ESTIMATE = 116;
const CLIENT_ORDER_UPDATE_CHECK_BLOCKER = 'client-order-document';
const EMPTY_LINE_MESSAGES: string[] = [];
let lastClientOrdersListScrollY = 0;
type WindowRect = { x: number; y: number; width: number; height: number };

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
function productImagePatchFromSource(source?: Partial<ClientOrderProduct> | null) {
  if (!source || !productThumbnailUri(source)) return null;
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
function pickerShouldAutofocusSearch(kind: PickerKind | null) {
  return kind === 'organization' || kind === 'counterparty' || kind === 'priceType' || kind === 'product';
}

// Keep the last committed body inert until the idle unmount. In particular,
// cancelling an opening must not mount the previous order behind the list.
const EditorBody = React.memo(function EditorBody({ children }: {
  active: boolean;
  children: React.ReactNode;
}) {
  return <>{children}</>;
}, (_, next) => !next.active);

const OrdersListStage = React.memo(function OrdersListStage({ visible, children }: {
  visible: boolean;
  children: React.ReactNode;
}) {
  return (
    <View
      pointerEvents={visible ? 'auto' : 'none'}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
      style={[StyleSheet.absoluteFill, !visible && styles.ordersStageHidden]}
    >
      {children}
    </View>
  );
// Retain the recycler's layout and scroll position while ignoring editor updates.
}, (previous, next) => !previous.visible && !next.visible);

export default function ClientOrdersMobileScreen({ onExit, routeLeaving, registerBackOverlayHandler }: ClientOrdersMobileScreenProps) {
  const { orderGuid: startOrderGuidParam } = useLocalSearchParams<{ orderGuid?: string | string[] }>();
  const startOrderGuid = React.useMemo(() => {
    const value = Array.isArray(startOrderGuidParam) ? startOrderGuidParam[0] : startOrderGuidParam;
    return String(value || '').trim().toLowerCase();
  }, [startOrderGuidParam]);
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
  const [openingDocument, setOpeningDocument] = React.useState<DocumentOpeningState>(null);
  const modeRef = React.useRef<ScreenMode>(mode);
  modeRef.current = mode;
  const screenFocused = useOrderScreenActivity() && !routeLeaving;
  const pendingLineInput = React.useRef<PendingLineInputReader | null>(null);
  const activeSelection = React.useRef<DraftProductSelection | null>(null);
  const workspace = useClientOrdersWorkspace({
    pendingLineInput,
    pickerSelection: activeSelection,
    confirmDiscard: requestDiscardConfirm,
    screenMode: mode,
    editorOpening: !!openingDocument,
    verifyOrdersOnEntry: true,
    sortBy: 'shipmentDate',
    isScreenActive: screenFocused,
  });
  const lastVisibleOrdersRef = React.useRef({ userId: workspace.offlineUserId, orders: workspace.orders });
  const visibleOrders = mode === 'orders' || lastVisibleOrdersRef.current.userId !== workspace.offlineUserId
    ? workspace.orders : lastVisibleOrdersRef.current.orders;
  React.useLayoutEffect(() => {
    if (mode === 'orders') lastVisibleOrdersRef.current = { userId: workspace.offlineUserId, orders: visibleOrders };
  }, [mode, visibleOrders, workspace.offlineUserId]);
  const groupedOrders = React.useMemo(() => groupOrdersByShipmentDay(visibleOrders), [visibleOrders]);
  const ordersWindowAnchorIndex = React.useMemo(() => workspace.shipmentWindowDay
    ? groupedOrders.findIndex(row => row.day === workspace.shipmentWindowDay && row.heading)
    : -1, [groupedOrders, workspace.shipmentWindowDay]);
  const loadedShipmentDays = React.useMemo(() => groupedOrders.flatMap(row => row.day && row.heading ? [row.day] : []), [groupedOrders]);
  const shipmentDateIndex = useOrdersShipmentDays({
    filters: workspace.filters,
    userId: workspace.offlineUserId,
    managerScope: workspace.shipmentManagerScope,
    workingPeriodDay: workspace.shipmentWorkingPeriodDay,
    // Pause network activity in the editor without replacing the mounted rail
    // with a shorter list and resetting its horizontal scroll position.
    active: screenFocused && mode === 'orders' && !routeLeaving,
    enabled: workspace.filtersHydrated && workspace.online,
    loadedDays: loadedShipmentDays,
    offlineDays: !workspace.online ? workspace.cachedOfflineShipmentDays : undefined,
  });
  const hasOlderOrders = workspace.online && workspace.hasMoreOrders;
  const showShipmentDays = shipmentDateIndex.days.length > 0 || shipmentDateIndex.loading;
  const reducedMotion = useHelpReducedMotion();
  const { isAdmin, isCheckingAdmin } = useIsAdmin();
  const canOpenDesignTest = __DEV__ && isAdmin && !isCheckingAdmin && workspace.offlineUserId !== 'anonymous';
  const router = useRouter();
  const { isReachable } = useServerStatus();
  const topInset = useHeaderContentTopInset({ compact: true, hasSubtitle: false, extraGap: 2 });
  const { headerBottomOffset } = useNotificationViewport();
  const tabBarVisibility = useOptionalTabBarVisibility();
  const setTabBarHidden = tabBarVisibility?.setHidden;
  const listColors = useAppSurfaceTheme();
  const { width, height, fontScale } = useWindowDimensions();
  const { top: safeTop, bottom: safeBottom, left = 0, right = 0 } = useSafeAreaInsets();
  const ordersWidth = Math.min(APP_LAYOUT.catalogMaxWidth, width - 2 * Math.max(left, right));
  const wideOrders = ordersWidth >= 800 * Math.max(1, fontScale || 1);
  const screen = Dimensions.get('screen');
  const guidedOrder = guidedOrderLayout(wideOrders, width, height, Math.min(screen.width, screen.height));
  const ordersFrame = React.useMemo(() => width >= 720
    ? { ...styles.contentTablet, maxWidth: ordersWidth }
    : undefined, [width, ordersWidth]);
  const ordersInitialHeaderHeight = safeTop + APP_TOOLBAR_LAYOUT.top + APP_TOOLBAR_LAYOUT.actionSize
    + APP_TOOLBAR_LAYOUT.bottom + (showShipmentDays ? ORDERS_SHIPMENT_STRIP_HEIGHT : 0)
    + (workspace.ordersError ? ORDERS_LIST_ERROR_MIN_HEIGHT : 0);
  const layoutTier = resolveClientOrdersLayoutTier(width);
  const editorTier = resolveClientOrdersEditorTier(width);
  const ui = React.useMemo(() => getClientOrdersResponsiveMetrics(layoutTier, editorTier), [layoutTier, editorTier]);
  const documentBottomBarLayout = resolveClientOrdersDocumentBottomBarLayout(width, fontScale);
  const [editorMounted, setEditorMounted] = React.useState(false);
  const [bothPagesMounted, setBothPagesMounted] = React.useState(false);
  const [section, setSection] = React.useState<EditorSection>('header');
  React.useEffect(() => {
    setAutomaticUpdateChecksPaused(CLIENT_ORDER_UPDATE_CHECK_BLOCKER, mode === 'editor');
    return () => setAutomaticUpdateChecksPaused(CLIENT_ORDER_UPDATE_CHECK_BLOCKER, false);
  }, [mode]);
  const [ordersRefreshing, setOrdersRefreshing] = React.useState(false);
  const [pickerKind, setPickerKind] = React.useState<PickerKind | null>(null);
  const [pickerSearch, setPickerSearch] = React.useState('');
  const [pickerItems, setPickerItems] = React.useState<any[]>([]);
  const [products] = React.useState(() => new ProductPickerWindow<ClientOrderProduct>());
  const pickerRising = React.useRef(false);
  const pickerVelocity = React.useRef({ at: 0, speed: 0 });
  const [edgeErrors, setEdgeErrors] = React.useState(0);
  const [pickerOffset, setPickerOffset] = React.useState(0);
  const [pickerHasMore, setPickerHasMore] = React.useState(false);
  const [pickerLoading, setPickerLoading] = React.useState(false);
  const [pickerLoadError, setPickerLoadError] = React.useState(false);
  const [pickerReferencePending, setPickerReferencePending] = React.useState(false);
  const [pickerAppendLoading, setPickerAppendLoading] = React.useState(false);
  const [pickerHasLoadedOnce, setPickerHasLoadedOnce] = React.useState(false);
  const addressScope = JSON.stringify([workspace.offlineUserId, workspace.draft.counterpartyGuid]);
  const activeAddressScope = React.useRef(addressScope);
  const [addressList, setAddressList] = React.useState<{ scope: string; canAdd: boolean } | null>(null);
  const { flags: addressFlags, isHidden, setHidden } = workspace.addressPreferences;
  const [showHidden, setShowHidden] = React.useState(false);
  const addressCustomer = workspace.draft.counterpartyGuid;
  const [addressEditor, setAddressEditor] = React.useState<{ scope: string; commentOnly?: boolean; address: ClientOrderDeliveryAddressOption | null } | null>(null);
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
  const [designTestUserId, setDesignTestUserId] = React.useState<string | null>(null);
  const ordersCatalogOpen = canOpenDesignTest && designTestUserId === workspace.offlineUserId;
  React.useEffect(() => {
    if (designTestUserId !== null && (!canOpenDesignTest || designTestUserId !== workspace.offlineUserId)) setDesignTestUserId(null);
  }, [canOpenDesignTest, designTestUserId, workspace.offlineUserId]);
  const [inspectorOpen, setInspectorOpen] = React.useState(false);
  const [draftHistoryOpen, setDraftHistoryOpen] = React.useState(false);
  const hasDraftHistory = !!workspace.archivedDrafts?.length;
  const [deleteDocumentOverlayVisible, setDeleteDocumentOverlayVisible] = React.useState(false);
  const [filterOrganization, setFilterOrganization] = React.useState<ClientOrderOrganization | null>(null);
  const [filterCounterparty, setFilterCounterparty] = React.useState<ClientOrderCounterpartyOption | null>(null);
  const [filterWarehouse, setFilterWarehouse] = React.useState<ClientOrderWarehouseOption | null>(null);
  const [filterPriceType, setFilterPriceType] = React.useState<ClientOrderPriceTypeOption | null>(null);
  const [inStockOnly, toggleInStockOnly] = useOrderPickerPreference(IN_STOCK_KEY);
  const [purchasedOnly, setPurchasedOnly] = React.useState(false);
  const purchaseHistory = useCustomerPurchaseHistory({
    userId: workspace.offlineUserId,
    organizationGuid: workspace.draft.organizationGuid,
    counterpartyGuid: workspace.draft.counterpartyGuid,
    enabled: pickerKind === 'product', online: workspace.online,
  });
  const purchaseHistoryRevision = purchasedOnly ? purchaseHistory.snapshot?.fetchedAt || 'missing' : '';
  const purchaseHistoryReadyForFilter = !purchasedOnly || purchaseHistory.ready;
  const [counterpartyManagerOnly, toggleManagerOnly] = useOrderPickerPreference(COUNTERPARTY_MANAGER_ONLY_KEY);
  const [linePriceTarget, setLinePriceTarget] = React.useState<string | null>(null);
  const sidePicker = orderReferencePane(wideOrders, mode === 'editor' && section === 'header', pickerKind, linePriceTarget);
  const editorInteractive = mode === 'editor' && (!pickerKind || sidePicker);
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
  const [pendingProductItem, showPendingProduct] = React.useState<DraftItem | null>(null);
  // A price blur and quantity confirmation can arrive before React commits.
  // Keep the latest unsaved row available to both events, never to render.
  const pendingProductRef = React.useRef<DraftItem | null>(null);
  const setPendingProductItem = React.useCallback((change: React.SetStateAction<DraftItem | null>) => {
    const next = typeof change === 'function' ? change(pendingProductRef.current) : change;
    if (pendingProductRef.current === next) return;
    pendingProductRef.current = next;
    showPendingProduct(next);
  }, []);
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
    mode === 'editor' ? (section === 'items' ? 'editor-items' : 'editor-header') : 'orders'
  );
  const [referenceLoading, setReferenceLoading] = React.useState(false);
  const [referenceError, setReferenceError] = React.useState<string | null>(null);
  const [referenceDetails, setReferenceDetails] = React.useState<ClientOrderReferenceDetails | null>(null);
  const [referenceScrollOffset, setReferenceScrollOffset] = React.useState(0);
  const [editorKeyboardVisible, setEditorKeyboardVisible] = React.useState(false);
  const ordersScrollRef = React.useRef<FlashListRef<ShipmentOrderRow>>(null);
  const ordersWindowDirection = React.useRef<-1 | 1>(1);
  const lastOrdersWindow = React.useRef(workspace.shipmentWindowKey);
  const ordersWindowHasUserScrolled = React.useRef(false);
  const ordersTopGesture = React.useRef<{ id: string; x: number; y: number } | null>(null);
  React.useEffect(() => () => {
    if (lastOrdersWindow.current) lastClientOrdersListScrollY = 0;
  }, []);
  const {
    activeDay: visibleShipmentDay, jumpToDay: jumpToShipmentDay,
    measureHeader: measureOrdersHeader, updateVisibleDay: updateVisibleShipmentDay,
    cancelJump: cancelShipmentJump, resetWindow: resetShipmentNavigation,
  } = useOrdersShipmentNavigation(groupedOrders, ordersScrollRef, ordersInitialHeaderHeight, mode === 'orders' && screenFocused && !routeLeaving, !reducedMotion);
  const ordersScrollId = React.useId();
  const [ordersDockContentHeight, setOrdersDockContentHeight] = React.useState(0);
  const { expanded: ordersMetricsExpanded, toggle: toggleOrdersMetrics } = useOrdersMetricsExpanded();
  const editorScrollRef = React.useRef<any>(null);
  const editorItemsScrollRef = React.useRef<any>(null);
  const editorBlurTarget = React.useRef<View>(null);
  const editorItemsNoticeHeight = React.useRef(0);
  const editorPagerRef = React.useRef<ClientOrdersPagerRef | null>(null);
  const [ordersBottomBarEntrance] = React.useState(() => new Animated.Value(0));
  const [editorPagerOffset] = React.useState(() => new Animated.Value(0));
  const [editorPagerPosition] = React.useState(() => new Animated.Value(0));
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
  const productSource = React.useRef<'local' | 'api' | undefined>(undefined);
  const [preview, setPreview] = React.useState<{context: string; search: string; items: ClientOrderProduct[]} | null>(null);
  const [refreshVisible, setRefreshVisible] = React.useState<'local' | ReadonlySet<string> | null>(null);
  const pickerSearchInputRef = React.useRef<any>(null);
  const pickerFocusTimersRef = React.useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const pickerAutoFocusSuppressedRef = React.useRef(false);
  const pickerListRef = React.useRef<any>(null);
  const pickerSkipNextResetLoadRef = React.useRef(false);
  const productPickerSnapshotRef = React.useRef(new ProductPickerSnapshot());
  const [pickerAnchor, setPickerAnchor] = React.useState<ReturnType<typeof productPickerAnchor>>();
  React.useEffect(() => {
    if (pickerKind || !pickerItems.length) return;
    const snapshot = productPickerSnapshotRef.current;
    const timer = setTimeout(() => {
      if (pickerKindRef.current || snapshot.remainingMs()) return;
      snapshot.invalidate();
      products.clear();
      setPickerAnchor(undefined);
      setPickerItems([]);
      setRefreshVisible(null);
    }, snapshot.remainingMs());
    return () => clearTimeout(timer);
  }, [pickerKind, pickerItems, products]);
  const pickerScrollYRef = React.useRef(0);
  const pickerScrollMetricsRef = React.useRef({ y: 0, contentHeight: 0, viewportHeight: 0 });
  React.useEffect(() => {
    if (mode === 'editor' || !editorMounted) return;

    let idleTask: ScheduledIdleTask | null = null;
    const frame = requestAnimationFrame(() => {
      idleTask = scheduleIdleTask(() => {
        if (modeRef.current !== 'orders') return;
        setEditorMounted(false);
        // Product rows are reusable within one document, not across customers.
        if (!pickerKindRef.current) {
          productPickerSnapshotRef.current.invalidate();
          products.clear();
          setPickerItems(rows => rows.length ? [] : rows);
        }
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      idleTask?.cancel();
    };
  }, [editorMounted, mode, products]);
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
    if (invoiceDownloadAvailable && invoiceRequestPendingGuid === selectedInvoiceOrderGuid) {
      setInvoiceRequestPendingGuid(null);
    }
  }, [invoiceDownloadAvailable, invoiceRequestPendingGuid, selectedInvoiceOrderGuid]);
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
  const downloadInvoiceFromDocument = useOrderAction(() => {
    void openInvoiceActions('download');
  });
  const shareInvoiceFromDocument = useOrderAction(() => {
    void openInvoiceActions('share');
  });
  const requestInvoiceFromDocument = useOrderAction(() => {
    void requestInvoiceNow();
  });
  const ordersViewportHeightRef = React.useRef(0);
  const ordersContentHeightRef = React.useRef(0);

  const catalogVersion = React.useSyncExternalStore(subscribeCatalog, catalogRevision, catalogRevision);
  const productPickerContextSignature = React.useMemo(() => ([
    catalogVersion,
    workspace.offlineUserId,
    workspace.draft.clientOrderId || workspace.draft.guid || '',
    workspace.online ? 'api' : 'local',
    workspace.draft.organizationGuid || '',
    workspace.draft.counterpartyGuid || '',
    workspace.draft.agreementGuid || '',
    workspace.draft.warehouseGuid || '',
    workspace.draft.priceTypeGuid || '',
    inStockOnly ? 'stock' : 'all',
    purchasedOnly ? `purchased:${purchaseHistoryRevision}` : 'any-purchase',
  ].join(':')), [
    catalogVersion,
    inStockOnly,
    purchasedOnly,
    purchaseHistoryRevision,
    workspace.draft.clientOrderId,
    workspace.draft.guid,
    workspace.offlineUserId,
    workspace.online,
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
  const previewItems = screenFocused && !routeLeaving && pickerKind === 'product' && preview?.context === productPickerContextSignature
    && preview.search === pickerSearch && pickerLoading && !pickerAppendLoading ? preview.items : null;
  const visiblePickerItems = React.useMemo(() => {
    if (pickerKind === 'deliveryAddress') {
      if (addressList?.scope !== addressScope) return [];
      const rows = showHidden || !addressFlags.allowAddressHide ? pickerItems : pickerItems.filter(item => !isHidden(addressCustomer, item));
      return orderReferenceRows(rows, sidePicker ? null : selectedPickerGuid);
    }
    if (pickerKind === 'product') {
      if (!productPickerSnapshotRef.current.matches(productPickerContextSignature)) return [];
      return pickerItems;
    }
    if (pickerKind === 'warehouse') {
      return buildWarehousePickerRows(pickerItems as ClientOrderWarehouseOption[]);
    }
    return orderReferenceRows(pickerItems, sidePicker ? null : selectedPickerGuid);
  }, [addressCustomer, addressFlags.allowAddressHide, isHidden, showHidden, addressList?.scope, addressScope, pickerItems, pickerKind, selectedPickerGuid, sidePicker, productPickerContextSignature]);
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
  React.useLayoutEffect(() => {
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
  const showOrdersBottomBar = mode === 'orders';
  const ordersBottomMetricsLoading = workspace.loadingTodaySummary && !workspace.todaySummary;
  const activeOrderFilters = React.useMemo(() => countActiveOrderFilters(workspace.filters), [workspace.filters]);
  const hasActiveOrderFilters = activeOrderFilters > 0;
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
  const loadOlderOrders = React.useCallback(() => {
    if (
      mode !== 'orders' ||
      !screenFocused || routeLeaving ||
      showOrdersInitialLoading ||
      !workspace.ordersCacheHydrated ||
      workspace.loadingOrders ||
      workspace.jumpingToShipmentDay ||
      workspace.loadingMoreOrders ||
      !hasOlderOrders
    ) {
      return;
    }
    const day = lastOrdersWindow.current;
    const canContinue = () => modeRef.current === 'orders' && day === lastOrdersWindow.current
      && isNearOrdersPageEdge('older', lastClientOrdersListScrollY,
      ordersViewportHeightRef.current, ordersContentHeightRef.current);
    void workspace.loadMoreOrders().then(result => {
      if (result && !Array.isArray(result) && !result.rowsChanged && result.hasMore && canContinue()) {
        void workspace.loadMoreOrders();
      }
    });
  }, [
    mode,
    screenFocused,
    routeLeaving,
    showOrdersInitialLoading,
    hasOlderOrders,
    workspace.loadMoreOrders,
    workspace.ordersCacheHydrated,
    workspace.jumpingToShipmentDay,
    workspace.loadingMoreOrders,
    workspace.loadingOrders,
  ]);

  const loadNewerOrders = React.useCallback(() => {
    if (mode === 'orders' && screenFocused && !routeLeaving && workspace.online
      && workspace.hasNewerOrders && !workspace.loadingNewerOrders && !workspace.jumpingToShipmentDay) {
      const day = lastOrdersWindow.current;
      const canContinue = () => modeRef.current === 'orders' && day === lastOrdersWindow.current
        && isNearOrdersPageEdge('newer', lastClientOrdersListScrollY,
        ordersViewportHeightRef.current, ordersContentHeightRef.current);
      void workspace.loadNewerOrders().then(result => {
        if (result && !result.rowsChanged && result.hasMore && canContinue()) void workspace.loadNewerOrders();
      });
    }
  }, [mode, routeLeaving, screenFocused, workspace.hasNewerOrders, workspace.jumpingToShipmentDay,
    workspace.loadNewerOrders, workspace.loadingNewerOrders, workspace.online]);

  const handleOrdersListLoaded = React.useCallback(() => {
    updateVisibleShipmentDay();
  }, [updateVisibleShipmentDay]);

  React.useLayoutEffect(() => {
    if (lastOrdersWindow.current === workspace.shipmentWindowKey) return;
    lastOrdersWindow.current = workspace.shipmentWindowKey;
    ordersWindowHasUserScrolled.current = false;
    lastClientOrdersListScrollY = 0;
    ordersContentHeightRef.current = 0;
    resetShipmentNavigation(workspace.shipmentWindowDay);
  }, [resetShipmentNavigation, workspace.shipmentWindowDay, workspace.shipmentWindowKey]);

  const prefetchOrdersNearEdge = React.useCallback((direction: OrdersPageDirection,
    offset = lastClientOrdersListScrollY,
    viewport = ordersViewportHeightRef.current,
    content = ordersContentHeightRef.current,
  ) => {
    if (modeRef.current !== 'orders') return;
    if (workspace.shipmentWindowDay && !ordersWindowHasUserScrolled.current
      && (direction === 'newer' || content > viewport)) return;
    if (!isNearOrdersPageEdge(direction, offset, viewport, content)) return;
    if (direction === 'newer') {
      if (!workspace.ordersPrependError) loadNewerOrders();
    } else if (!workspace.ordersAppendError) {
      loadOlderOrders();
    }
  }, [loadNewerOrders, loadOlderOrders, workspace.ordersAppendError, workspace.ordersPrependError, workspace.shipmentWindowDay]);

  const handleOrdersBeginDrag = React.useCallback(({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    ordersScrollRestoreRequestRef.current += 1;
    ordersScrollRestoredOnceRef.current = true;
    ordersWindowHasUserScrolled.current = true;
    cancelShipmentJump();
    const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
    prefetchOrdersNearEdge('newer', contentOffset.y, layoutMeasurement.height, contentSize.height);
    prefetchOrdersNearEdge('older', contentOffset.y, layoutMeasurement.height, contentSize.height);
  }, [cancelShipmentJump, prefetchOrdersNearEdge]);

  // Defer a single head check until the user can actually see that page.
  const checkHeadOnReturn = React.useRef(false);
  const refreshHead = useOrderAction(() => {
    if (!checkHeadOnReturn.current || lastClientOrdersListScrollY > 32
      || modeRef.current !== 'orders' || !screenFocused || routeLeaving) return;
    checkHeadOnReturn.current = false;
    void workspace.refreshStaleOrders();
  });
  React.useEffect(() => {
    if (mode !== 'orders' || !screenFocused) {
      checkHeadOnReturn.current = true;
      return;
    }
    if (!checkHeadOnReturn.current || workspace.shipmentWindowDay || routeLeaving) return;
    const task = scheduleIdleTask(refreshHead);
    return () => task.cancel();
  }, [mode, refreshHead, routeLeaving, screenFocused, workspace.shipmentWindowDay]);

  const { lightweight, observe: observeScroll } = useOrderListBackdrop(reducedMotion);
  const handleOrdersScroll = React.useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (modeRef.current !== 'orders') return;
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const nextOffset = Math.max(0, contentOffset.y);
    const delta = nextOffset - lastClientOrdersListScrollY;
    observeScroll?.(delta);
    lastClientOrdersListScrollY = nextOffset;
    if (nextOffset <= 32 && delta < 0 && checkHeadOnReturn.current) refreshHead();
    ordersViewportHeightRef.current = layoutMeasurement.height;
    ordersContentHeightRef.current = contentSize.height;
    updateVisibleShipmentDay(contentOffset.y);
    if (delta !== 0) prefetchOrdersNearEdge(delta < 0 ? 'newer' : 'older');
  }, [observeScroll, prefetchOrdersNearEdge, refreshHead, updateVisibleShipmentDay]);

  const handleOrdersTouchStart = React.useCallback(({ nativeEvent }: GestureResponderEvent) => {
    const point = nativeEvent.touches.length === 1 ? nativeEvent.touches[0] : undefined;
    ordersTopGesture.current = point && workspace.hasNewerOrders && lastClientOrdersListScrollY <= 16
      ? { id: point.identifier, x: point.pageX, y: point.pageY } : null;
  }, [workspace.hasNewerOrders]);

  const handleOrdersTouchEnd = React.useCallback(({ nativeEvent }: GestureResponderEvent) => {
    const start = ordersTopGesture.current;
    ordersTopGesture.current = null;
    if (!start || workspace.ordersPrependError) return;
    const end = nativeEvent.changedTouches.find(point => point.identifier === start.id);
    const dy = end ? end.pageY - start.y : 0;
    if (end && dy >= 20 && dy > Math.abs(end.pageX - start.x)) loadNewerOrders();
  }, [loadNewerOrders, workspace.ordersPrependError]);

  const handleOrdersEndDrag = React.useCallback(({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const direction = (nativeEvent.velocity?.y ?? 0) * (Platform.OS === 'android' ? 1 : -1);
    if (direction !== 0) prefetchOrdersNearEdge(direction > 0 ? 'newer' : 'older', nativeEvent.contentOffset.y,
      nativeEvent.layoutMeasurement.height, nativeEvent.contentSize.height);
  }, [prefetchOrdersNearEdge]);

  const restoreOrdersScrollPosition = React.useCallback(() => {
    const targetY = Math.max(0, lastClientOrdersListScrollY);
    if (targetY <= 1) {
      ordersScrollRestoredOnceRef.current = true;
      return;
    }
    const requestId = ++ordersScrollRestoreRequestRef.current;
    const restore = () => {
      const list = ordersScrollRef.current;
      if (!list || ordersScrollRestoreRequestRef.current !== requestId || modeRef.current !== 'orders') return;
      ordersScrollRestoredOnceRef.current = true;
      if (Math.abs(list.getAbsoluteLastScrollOffset() - targetY) <= 1) return;
      list.scrollToOffset({ offset: targetY, animated: false });
    };
    const frame = requestAnimationFrame(restore);
    const retry = setTimeout(restore, 80);
    const finalRetry = setTimeout(restore, 220);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(retry);
      clearTimeout(finalRetry);
    };
  }, []);

  const handleOrdersListLayout = React.useCallback((event: LayoutChangeEvent) => {
    if (modeRef.current !== 'orders') return;
    ordersViewportHeightRef.current = event.nativeEvent.layout.height;
    prefetchOrdersNearEdge('older');
  }, [prefetchOrdersNearEdge]);

  const handleOrdersContentSizeChange = React.useCallback((_width: number, contentHeight: number) => {
    if (modeRef.current !== 'orders') return;
    ordersContentHeightRef.current = contentHeight;
    updateVisibleShipmentDay();
    prefetchOrdersNearEdge('older');
  }, [prefetchOrdersNearEdge, updateVisibleShipmentDay]);

  const prefetchAfterLayout = React.useEffectEvent(() => {
    // Refill after the recycler lays out a short page, even if the user has
    // stopped dragging. The lane owns in-flight deduplication and errors.
    if (!ordersWindowHasUserScrolled.current) return;
    const offset = ordersScrollRef.current?.getAbsoluteLastScrollOffset() ?? lastClientOrdersListScrollY;
    prefetchOrdersNearEdge('newer', offset);
    prefetchOrdersNearEdge('older', offset);
  });
  React.useEffect(() => {
    const frame = requestAnimationFrame(() => prefetchAfterLayout());
    return () => cancelAnimationFrame(frame);
  }, [groupedOrders, mode]);

  const refreshOrdersList = React.useCallback(async () => {
    if (ordersRefreshing) return;
    setOrdersRefreshing(true);
    try {
      await workspace.refreshOrders();
    } finally {
      setOrdersRefreshing(false);
    }
  }, [ordersRefreshing, workspace.refreshOrders]);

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
    return restoreOrdersScrollPosition();
  }, [mode, restoreOrdersScrollPosition, showOrdersInitialLoading, workspace.ordersInitialLoadDone]);
  const clearEditorFocusTimers = React.useCallback(() => {
    editorFocusTimersRef.current.forEach((timer) => clearTimeout(timer));
    editorFocusTimersRef.current = [];
  }, []);

  const scrollEditorInputIntoView = React.useCallback((target: unknown) => {
    const keyboardTop = editorKeyboardTopRef.current;
    if (keyboardTop === null) return;
    const scrollView = editorScrollRef.current;
    const scrollResponder = scrollView?.getScrollResponder?.() || scrollView;
    measureTargetInWindow(target, (rect) => {
      if ((pickerKindRef.current && !sidePicker) || target !== editorFocusedTargetRef.current || keyboardTop !== editorKeyboardTopRef.current) return;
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
  }, [sidePicker]);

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
    if (mode !== 'editor') return;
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
    };
  }, [clearEditorFocusTimers, mode, scheduleEditorInputScroll]);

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

  const openPicker = React.useCallback((kind: PickerKind, lineKey?: string) => {
    if (sidePicker && pickerKindRef.current === kind && !lineKey) return;
    if (sidePicker) suppressPickerAutoFocus();
    // Invalidate the previous picker request synchronously. Without this an
    // organization response can arrive between the tap on "Подбор товаров"
    // and the next effect, replacing the product rows with stale data.
    pickerRequestIdRef.current += 1;
    pickerProductRequestRef.current?.abort();
    pickerKindRef.current = kind;
    // The header stays mounted. Leave its native offset alone when search closes.
    editorFocusedTargetRef.current = null;
    editorKeyboardTopRef.current = null;
    setEditorKeyboardVisible(false);
    clearEditorFocusTimers();
    pickerAutoFocusSuppressedRef.current = false;
    clearPickerFocusTimers();
    const shouldRestoreProductPicker = productPickerSnapshotRef.current.open(kind, productPickerContextSignature);
    setPickerKind(kind);
    setLinePriceTarget(kind === 'priceType' && lineKey ? lineKey : null);
    if (shouldRestoreProductPicker) {
      setRefreshVisible(productSource.current === 'local' ? 'local' : products.snapshotIds());
      pickerAppendLoadingRef.current = false;
      setPickerAppendLoading(false);
      pickerLoadSignatureRef.current = '';
      pickerSkipNextResetLoadRef.current = true;
      products.resetFailures();
      setEdgeErrors(0);
      setPickerLoadError(false);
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
    setPickerAnchor(undefined);
  }, [
    clearEditorFocusTimers,
    clearPickerFocusTimers,
    sidePicker,
    suppressPickerAutoFocus,
    products,
    productPickerContextSignature,
  ]);

  const handlePickerSearchChange = React.useCallback((value: string) => {
    if (value === pickerSearch) return;
    pickerRequestIdRef.current += 1;
    pickerProductRequestRef.current?.abort();
    productPickerSnapshotRef.current.invalidate();
    setPreview(null);
    setPickerSearch(value);
    setPickerOffset(0);
    setPickerHasMore(false);
    pickerScrollYRef.current = 0;
    pickerScrollMetricsRef.current = { y: 0, contentHeight: 0, viewportHeight: pickerScrollMetricsRef.current.viewportHeight };
    pickerAppendLoadingRef.current = false;
    pickerLoadSignatureRef.current = '';
    scrollPickerListToTop(false);
  }, [scrollPickerListToTop, pickerSearch]);

  const { searchAgreements, searchContracts, searchDeliveryAddresses,
    searchPriceTypes, searchProducts, searchWarehouses } = workspace;
  const pickerOrganizations = workspace.settings?.organizations;
  const loadPickerPage = React.useCallback(async (kind: PickerKind, search: string, offset = 0, append = false, preserveAddresses = false, prepend = false) => {
    if (!screenFocused || routeLeaving || kind === 'counterparty' || kind === 'filterCounterparty') return;
    const pageSize = kind === 'product' ? PRODUCT_PICKER_PAGE_SIZE : kind === 'warehouse' ? 100 : PAGE_SIZE;
    // A selection in an open pane must not invalidate its own search or appended pages.
    const contextSignature = sidePicker
      ? kind === 'organization' ? '' : [workspace.draft.organizationGuid, workspace.draft.counterpartyGuid].join(':')
      : [
      workspace.draft.organizationGuid || '',
      workspace.draft.counterpartyGuid || '',
      workspace.draft.agreementGuid || '',
      workspace.draft.warehouseGuid || '',
      workspace.draft.priceTypeGuid || '',
    ].join(':');
    const productFilter = kind === 'product' ? productPickerContextSignature : 'all';
    const networkState = kind === 'deliveryAddress' || kind === 'product' ? workspace.online : '';
    const queryKey = JSON.stringify([kind, workspace.offlineUserId, contextSignature, search, productFilter, networkState]);
    const signature = queryKey + '|' + offset + (prepend ? 'previous' : append ? 'append' : 'reset');
    if (sidePicker && !append && pickerLoadSignatureRef.current.startsWith(queryKey + '|')) return;
    if ((append && pickerAppendLoadingRef.current) || pickerLoadSignatureRef.current === signature) return;
    if (append) {
      pickerAppendLoadingRef.current = true;
      setPickerAppendLoading(true);
    } else {
      pickerAppendLoadingRef.current = false;
      setPickerAppendLoading(false);
    }
    pickerLoadSignatureRef.current = signature;
    const requestId = ++pickerRequestIdRef.current;
    pickerProductRequestRef.current?.abort();
    const controller = new AbortController();
    pickerProductRequestRef.current = controller;
    let referencePageGuids = new Set<string>();
    setPickerReferencePending(false);
    const reconcilePickerAddresses = (addresses: ClientOrderDeliveryAddressOption[]) => {
      setAddressEditor(previous => {
        if (previous?.scope !== addressScope || !previous.address) return previous;
        const id = deliveryAddressIdentity(previous.address);
        const current = addresses.find(address => deliveryAddressIdentity(address) === id);
        return current && current !== previous.address ? { ...previous, address: current } : previous;
      });
      const active = currentAddressDraft.current;
      const selected = active.selections.deliveryAddress;
      if (!selected || active.readOnly || active.selectedOrderSynced) return;
      const fresh = addresses.find(item => sameDeliveryAddress(selected, item));
      if (!fresh) return;
      if (deliveryLocationChanged(selected, fresh)) {
        active.setDeliveryAddress(null);
        setAddressSelectionNotice({ scope: addressScope, message: 'Место доставки изменилось. Подтвердите адрес для этого заказа.' });
      } else if (fresh.guid !== selected.guid || fresh.version !== selected.version
        || fresh.addressId !== selected.addressId || fresh.latitude !== selected.latitude || fresh.longitude !== selected.longitude
        || fresh.deliveryComment !== selected.deliveryComment || fresh.comment !== selected.comment) {
        active.refreshSelectedDeliveryAddress(fresh);
      }
    };
    const referenceReadOptions = {signal: controller.signal, expectedUserId: Number(workspace.offlineUserId) > 0 ? Number(workspace.offlineUserId) : undefined,
      onRefresh: (fresh: {items: any[]; meta: any; canAdd?: boolean; canManage?: boolean}) => {
        if (controller.signal.aborted || pickerRequestIdRef.current !== requestId) return;
        if (kind === 'deliveryAddress') {
          if (activeAddressScope.current !== addressScope) return;
          if (fresh.meta.accessDenied || fresh.canAdd !== undefined || fresh.canManage !== undefined) {
            setAddressList({scope: addressScope, canAdd: !fresh.meta.accessDenied && (fresh.canAdd ?? fresh.canManage) === true});
          }
          if (!fresh.meta.accessDenied) reconcilePickerAddresses(fresh.items);
        }
        setPickerReferencePending(!!fresh.meta.pending);
        if (kind === 'priceType') setPickerLoadError(!!fresh.meta.refreshPaused);
        if (fresh.meta.accessDenied) {setPickerItems([]); setPickerHasMore(false); return;}
        const previous = referencePageGuids;
        referencePageGuids = new Set(fresh.items.map(item => item.guid));
        setPickerItems(current => {
          const merged = [...current.filter(item => !previous.has(item.guid)), ...fresh.items];
          return kind === 'deliveryAddress' ? sortDeliveryAddressOptions(merged) : merged;
        });
        setPickerOffset(offset + fresh.items.length);
        setPickerHasMore(!fresh.meta.pending && (typeof fresh.meta.hasMore === 'boolean' ? fresh.meta.hasMore : hasMorePage(fresh.items.length, pageSize, offset, fresh.meta.total)));
      }};

    if (!append) {
      setPreview(null);
      productSource.current = undefined;
      setRefreshVisible(null);
      productPickerSnapshotRef.current.invalidate();
      products.clear();
      setPickerAnchor(undefined);
      pickerRising.current = false;
      pickerVelocity.current = { at: 0, speed: 0 };
      if (!preserveAddresses) setPickerItems([]);
    } else if (kind === 'product') {
      setPickerItems(products.pausePending(pausePendingProducts));
    }
    if (!append) setEdgeErrors(0);
    const receiveProducts = (items: ClientOrderProduct[], meta: {nextOffset?: number; hasMore?: boolean; total?: number}, refresh: boolean) => {
      const next = meta.nextOffset != null && Number.isFinite(meta.nextOffset) && meta.nextOffset > offset
        ? meta.nextOffset : offset + items.length;
      const more = meta.hasMore ?? hasMorePage(items.length, pageSize, offset, meta.total);
      setPickerItems(products.receive(prepend ? 'previous' : 'next', offset, items, more ? next : null, refresh));
      setEdgeErrors(Number(products.failed(true)) + 2 * Number(products.failed(false)));
      setPickerOffset(products.next ?? 0);
      setPickerHasMore(products.next !== null || products.previous !== undefined);
      selection.hydratePage(items);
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
      const pageStartedAt = kind === 'product' ? Date.now() : 0;
      let result: any;
      if (kind === 'organization') {
        const all = pickerOrganizations || [];
        const filtered = all.filter((item) => matchesTokenSearch(item, search));
        result = { items: filtered.slice(offset, offset + pageSize), meta: { total: filtered.length } };
      } else if (kind === 'agreement') result = await searchAgreements({ organizationGuid: workspace.draft.organizationGuid || undefined, counterpartyGuid: workspace.draft.counterpartyGuid || undefined, search, limit: pageSize, offset }, referenceReadOptions);
      else if (kind === 'contract') result = await searchContracts({ organizationGuid: workspace.draft.organizationGuid || undefined, counterpartyGuid: workspace.draft.counterpartyGuid || undefined, search, limit: pageSize, offset }, referenceReadOptions);
      else if (kind === 'warehouse') result = await searchWarehouses({ organizationGuid: workspace.draft.organizationGuid || undefined, counterpartyGuid: workspace.draft.counterpartyGuid || undefined, search, limit: pageSize, offset }, referenceReadOptions);
      else if (kind === 'deliveryAddress') result = await searchDeliveryAddresses(
        { organizationGuid: workspace.draft.organizationGuid || undefined, counterpartyGuid: workspace.draft.counterpartyGuid || undefined, search, limit: pageSize, offset },
        referenceReadOptions,
        preserveAddresses,
      );
      else if (kind === 'priceType') result = await searchPriceTypes({ search, limit: pageSize, offset }, referenceReadOptions);
      else result = await searchProducts({ search, organizationGuid: workspace.draft.organizationGuid || undefined, counterpartyGuid: workspace.draft.counterpartyGuid, agreementGuid: workspace.draft.agreementGuid || undefined, warehouseGuid: workspace.draft.warehouseGuid || undefined, priceTypeGuid: workspace.draft.priceTypeGuid || undefined, inStockOnly, purchasedOnly, historyUserId: workspace.offlineUserId, historyFetchedAt: purchaseHistoryRevision || undefined, limit: pageSize, offset }, {
        signal: controller.signal,
        expectedUserId: referenceReadOptions.expectedUserId,
        pageSource: append ? productSource.current : undefined,
        visibleRefresh: true,
        onPreview: append ? undefined : (items) => {
          if (!controller.signal.aborted && pickerRequestIdRef.current === requestId && pickerKindRef.current === kind) {
            setPreview({context: productPickerContextSignature, search, items});
          }
        },
        onRefresh: (fresh) => {
          if (controller?.signal.aborted || pickerRequestIdRef.current !== requestId || pickerKindRef.current !== kind) return;
          if (fresh.meta.accessDenied) {
            products.clear();
            productPickerSnapshotRef.current.invalidate();
            setPickerItems([]);
            setPickerHasMore(false);
            return;
          }
          receiveProducts(fresh.items, fresh.meta, true);
        },
      });
      if (pickerRequestIdRef.current !== requestId || pickerKindRef.current !== kind) return;
      if (kind === 'deliveryAddress') {
        if (activeAddressScope.current !== addressScope || (result?.localOffline && preserveAddresses)) return;
        setAddressList({ scope: addressScope, canAdd: (result?.canAdd ?? result?.canManage) === true });
        if (!result?.localOffline) reconcilePickerAddresses(result?.items ?? []);
      }
      const items = result?.items || [];
      if (kind !== 'product') {
        referencePageGuids = new Set(items.map((item: any) => item.guid));
        setPickerReferencePending(!!result?.meta?.pending);
        if (kind === 'priceType') setPickerLoadError(!!result?.meta?.refreshPaused);
      }
      if (kind !== 'product' && append && items.length === 0) {
        setPickerHasMore(false);
        return;
      }
      if (!append) {
        scrollPickerListToTop(false);
      }
      const nextItems = kind === 'deliveryAddress' ? sortDeliveryAddressOptions(items) : items;
      if (kind === 'product') {
        // If the user reversed during a slow request, keep the page they
        // are reading rather than evicting it from the opposite edge.
        if (append && products.size > PRODUCT_PICKER_PAGE_SIZE * 3) {
          const list = pickerListRef.current;
          const visible = list?.getLayout?.(0) && list.computeVisibleIndices();
          if (visible && (prepend ? visible.endIndex >= products.size / 2 : visible.startIndex < products.size / 2)) {
            controller.abort();
            pickerLoadSignatureRef.current = '';
            return;
          }
        }
        products.observePageLatency(Date.now() - pageStartedAt);
        if (!append) {
          productSource.current = result.localCatalog ? 'local' : 'api';
          setRefreshVisible(result.localCatalog ? 'local' : null);
          productPickerSnapshotRef.current.loaded(productPickerContextSignature);
        }
        receiveProducts(items, result.meta, false);
      } else setPickerItems((prev) => {
        if (!append) return nextItems;
        const known = new Set(prev.map((item) => item?.guid || item?.id || `${item?.name || ''}|${item?.fullAddress || ''}`));
        const merged = [...prev, ...nextItems.filter((item: any) => !known.has(item?.guid || item?.id || `${item?.name || ''}|${item?.fullAddress || ''}`))];
        return kind === 'deliveryAddress' ? sortDeliveryAddressOptions(merged) : merged;
      });
      if (kind !== 'product') {
        setPickerOffset(offset + items.length);
        setPickerHasMore(hasMorePage(items.length, pageSize, offset, result?.meta?.total));
      }
    } catch {
      if (pickerRequestIdRef.current === requestId && pickerKindRef.current === kind) {
        if (kind === 'product' && append) {
          products.fail(prepend, offset);
          setEdgeErrors(Number(products.failed(true)) + 2 * Number(products.failed(false)));
        } else {
          setPickerHasMore(false);
          setPickerLoadError(true);
        }
        pickerLoadSignatureRef.current = '';
      }
    } finally {
      if (append && pickerRequestIdRef.current === requestId && pickerKindRef.current === kind) {
        pickerAppendLoadingRef.current = false;
        setPickerAppendLoading(false);
      }
      if (pickerRequestIdRef.current === requestId && pickerKindRef.current === kind) {
        if (!append && kind === 'product') { setPreview(null); setPickerHasLoadedOnce(true); }
        setPickerLoading(false);
      }
    }
  }, [
    products,
    selection,
    addressScope,
    screenFocused,
    routeLeaving,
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
    searchAgreements,
    searchContracts,
    searchDeliveryAddresses,
    searchPriceTypes,
    searchProducts,
    searchWarehouses,
    pickerOrganizations,
    sidePicker,
    productPickerContextSignature,
    scrollPickerListToTop,
  ]);

  const pauseVisibleProducts = React.useCallback((ids: string[]) => {
    const pending = new Set(ids);
    setPickerItems(rows => rows.map(item => pending.has(item.guid) && item.freshness && !item.freshness.refreshPaused
      ? { ...item, freshness: { ...item.freshness, refreshPaused: true } } : item));
  }, []);
  const invalidateProductPage = React.useCallback(() => {
    if (pickerKindRef.current !== 'product') return;
    pickerRequestIdRef.current++;
    pickerProductRequestRef.current?.abort();
    pickerLoadSignatureRef.current = '';
    pickerAppendLoadingRef.current = false;
    setEdgeErrors(0);
    productPickerSnapshotRef.current.invalidate();
    products.clear();
    setPickerItems([]);
    setPreview(null);
    setPickerHasMore(false);
    setPickerLoading(false);
    setPickerAppendLoading(false);
    setPickerLoadError(true);
  }, [products]);

  const retryProductPage = useOrderAction((prepend?: boolean) => {
    if (pickerAppendLoadingRef.current || pickerLoading) return;
    const offset = prepend ? products.previous : products.next;
    if (prepend !== undefined && (offset == null || !products.failed(prepend))) return;
    pickerLoadSignatureRef.current = '';
    void loadPickerPage('product', pickerSearch, prepend === undefined ? 0 : offset!, prepend !== undefined, false, !!prepend);
  });
  const togglePurchasedOnly = React.useCallback(() => setPurchasedOnly(prev => !prev), []);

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
  const canAddAddress = addressFlags.allowAddressCreate && canDraftAddress && (!workspace.online || (addressList?.scope === addressScope && addressList.canAdd));
  const addressActionBusy = !addressOperation.loaded || addressOperation.working || !!addressOperation.pending;
  const openAddressEditor = React.useCallback((address: ClientOrderDeliveryAddressOption | null, commentOnly = false) => {
    Keyboard.dismiss();
    addressOperation.clearMessage();
    setAddressEditor({ scope: addressScope, address, commentOnly });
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

  const addressConflict = pickerKind === 'deliveryAddress' && addressOperation.code === 'ADDRESS_VERSION_CONFLICT';
  React.useEffect(() => {
    if (!pickerKind) return;
    if (!screenFocused || routeLeaving) {
      pickerRequestIdRef.current += 1;
      pickerProductRequestRef.current?.abort();
      pickerLoadSignatureRef.current = '';
      pickerAppendLoadingRef.current = false;
      pickerSkipNextResetLoadRef.current = false;
      return;
    }
    if (pickerSkipNextResetLoadRef.current) {
      pickerSkipNextResetLoadRef.current = false;
      return;
    }
    // Coalesce transient picker changes in the same commit before clearing a page.
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled || pickerKindRef.current !== pickerKind) return;
      if (addressConflict) pickerLoadSignatureRef.current = '';
      return loadPickerPage(pickerKind, pickerSearch, 0, false, addressConflict);
    });
    return () => { cancelled = true; };
  }, [addressConflict, loadPickerPage, pickerKind, pickerSearch, screenFocused, routeLeaving]);
  React.useEffect(() => () => {
    pickerRequestIdRef.current += 1;
    pickerProductRequestRef.current?.abort();
  }, []);
  React.useEffect(() => {
    if (!pickerKind) return undefined;
    if (wideOrders || !pickerShouldAutofocusSearch(pickerKind)) return undefined;
    if (pickerNeedsOrderContext(pickerKind) && (!workspace.draft.organizationGuid || !workspace.draft.counterpartyGuid)) return undefined;
    if (pickerAutoFocusSuppressedRef.current) return undefined;

    clearPickerFocusTimers();
    const focusSearch = () => {
      if (pickerAutoFocusSuppressedRef.current || pickerSearchInputRef.current?.isFocused?.()) return;
      pickerSearchInputRef.current?.focus?.();
    };
    pickerFocusTimersRef.current = [140, 320].map((delay) => setTimeout(focusSearch, delay));
    return clearPickerFocusTimers;
  }, [
    clearPickerFocusTimers,
    wideOrders,
    pickerKind,
    workspace.draft.counterpartyGuid,
    workspace.draft.organizationGuid,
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
    setPreview(null);
    suppressPickerAutoFocus();
    pickerRequestIdRef.current += 1;
    if (pickerKindRef.current !== 'product') setPickerItems([]);
    else setPickerAnchor(productPickerAnchor(pickerListRef.current));
    pickerKindRef.current = null;
    pickerVisit.current += 1;
    pickerAppendLoadingRef.current = false;
    setPickerAppendLoading(false);
    pickerLoadSignatureRef.current = '';
    pickerSkipNextResetLoadRef.current = false;
    setPickerKind(null);
    setShowHidden(false);
    setLinePriceTarget(null);
    setAddressEditor(null);
    setPickerLoading(false);
  }, [suppressPickerAutoFocus]);
  const closeTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useLayoutEffect(() => () => {
    if (closeTimer.current != null) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  }, [pickerKind, sidePicker]);
  const requestClosePicker = React.useCallback(() => {
    if (sidePicker && !reducedMotion) {
      const closing = pickerKindRef.current;
      const finish = () => {
        if (closing && pickerKindRef.current === closing && closeTimer.current != null) {
          clearTimeout(closeTimer.current);
          closeTimer.current = null;
          closePicker();
        }
      };
      if (closeTimer.current != null) return;
      suppressPickerAutoFocus();
      closeTimer.current = setTimeout(finish, 260);
      Animated.timing(paneProgress, { toValue: 0, duration: 200, useNativeDriver: true })
        .start(({ finished }) => { if (finished) finish(); });
    } else closePicker();
  }, [sidePicker, reducedMotion, suppressPickerAutoFocus, paneProgress, closePicker]);
  const newOrder = useNewOrderPicker(
    guidedOrder && mode === 'editor' && section === 'header' && !routeLeaving,
    workspace.draft.organizationGuid, pickerKind, openPicker, workspace.draft.counterpartyGuid,
    {
      ready: getClientOrderDeliveryType(workspace.draft.deliveryMethod) === 'pickup' || !!workspace.draft.deliveryAddressGuid,
      pending: workspace.documentHeaderLoadingState.deliveryMethod || workspace.documentHeaderLoadingState.deliveryAddress,
      closePicker,
    },
  );
  const deliveryChoice = guidedOrder && sidePicker && pickerKind === 'deliveryAddress';
  const pickupSelected = deliveryChoice && getClientOrderDeliveryType(workspace.draft.deliveryMethod) === 'pickup';
  React.useLayoutEffect(() => {
    if (!guidedOrder && pickerKind && pickerKind === newOrder.step) {
      closePicker();
    } else if (!deliveryChoice && pickerKind === 'deliveryAddress' && getClientOrderDeliveryType(workspace.draft.deliveryMethod) === 'pickup') {
      closePicker();
    }
  }, [guidedOrder, deliveryChoice, newOrder.step, pickerKind, workspace.draft.deliveryMethod, closePicker]);
  const prepareEditorPage = useOrderAction((page: EditorSection) => {
    const index = page === 'items' ? 1 : 0;
    editorPagerTargetRef.current = index;
    editorPagerPosition.setValue(index);
    editorPagerOffset.setValue(0);
    setBothPagesMounted(false);
    setSection(page);
  });
  const showEditor = useOrderAction((page: EditorSection, reason: 'new' | 'existing' | 'copy') => {
    if (reason === 'copy') {
      Keyboard.dismiss();
      setActionsMenuOpen(false);
      setStatusMenuOpen(false);
      setConfirmDialog(null);
    }
    if (reason === 'new') {
      if (guidedOrder) newOrder.begin();
      editorPagerRef.current?.setPageWithoutAnimation(0);
      editorScrollRef.current?.scrollTo({ y: 0, animated: false });
    }
    prepareEditorPage(page);
    setEditorMounted(true);
    setOpeningDocument(reason === 'new' ? null : reason);
    setMode('editor');
  });
  const finishNavigation = useOrderAction((next: ScreenMode, restore?: EditorSection) => {
    if (restore && next === 'editor') prepareEditorPage(restore);
    setOpeningDocument(null);
    setMode(next);
  });
  const { busy: navigationBusy, openingOrderGuid, cancelOpeningOrder, createDocument, selectOrderByGuid, openDocumentCopy } =
    useOrderDocumentNavigation({ workspace, mode, section, startOrderGuid, showEditor, finish: finishNavigation });
  const { confirmDiscardIfNeeded } = workspace;
  const closeDocumentToOrders = React.useCallback(() => {
    if (modeRef.current !== 'editor' || cancelOpeningOrder() || discardConfirmResolveRef.current) return;
    const leaveDocument = () => {
      Keyboard.dismiss();
      editorKeyboardTopRef.current = null;
      editorFocusedTargetRef.current = null;
      setEditorKeyboardVisible(false);
      setOpeningDocument(null);
      setMode('orders');
    };
    if (!workspace.dirty) {
      leaveDocument();
      return;
    }
    void confirmDiscardIfNeeded().then((canLeave: boolean) => {
      if (!canLeave) return;
      leaveDocument();
    });
  }, [cancelOpeningOrder, confirmDiscardIfNeeded, workspace.dirty]);
  const orderSharing = useOrderShareActions(workspace);
  const openOrderShare = useOrderAction(() => {
    setActionsMenuOpen(false);
    orderSharing.open();
  });
  const closeTopOverlay = React.useCallback(() => {
    if (discardConfirmResolveRef.current) {
      closeDiscardConfirm('cancel');
      return true;
    }
    if (confirmDialog) {
      setConfirmDialog(null);
      return true;
    }
    if (draftHistoryOpen) {
      setDraftHistoryOpen(false);
      return true;
    }
    if (orderSharing.dialogOpen) {
      orderSharing.close();
      return true;
    }
    if (invoicePickerOpen) {
      setInvoicePickerOpen(false);
      setInvoicePickerContext(null);
      return true;
    }
    if (productGallery) {
      setProductGallery(null);
      return true;
    }
    if (pendingProductItem || editingItemKey) {
      setPendingProductItem(null);
      setEditingItemKey(null);
      return true;
    }
    if (referenceOpen) {
      setReferenceOpen(false);
      return true;
    }
    if (inspectorOpen) {
      setInspectorOpen(false);
      return true;
    }
    if (actionsMenuOpen || statusMenuOpen) {
      setActionsMenuOpen(false);
      setStatusMenuOpen(false);
      return true;
    }
    if (pickerKind === 'deliveryAddress' && addressEditor?.scope === addressScope) {
      setAddressEditor(null);
      return true;
    }
    if (cancelOpeningOrder()) return true;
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
  }, [actionsMenuOpen, statusMenuOpen, inspectorOpen, closeDiscardConfirm, confirmDialog, addressEditor?.scope, addressScope, pendingProductItem, setPendingProductItem, cancelOpeningOrder, closeDocumentToOrders, draftHistoryOpen, editingItemKey, filtersOpen, invoicePickerOpen, mode, orderSharing.close, orderSharing.dialogOpen, pickerKind, productGallery, referenceOpen, requestClosePicker]);

  React.useEffect(() => {
    if (!registerBackOverlayHandler) return undefined;
    registerBackOverlayHandler(closeTopOverlay);
    return () => registerBackOverlayHandler(null);
  }, [closeTopOverlay, registerBackOverlayHandler]);

  const maybeLoadMorePickerItems = React.useCallback((metrics?: Partial<{ y: number; contentHeight: number; viewportHeight: number }>) => {
    if (!pickerKind || pickerKindRef.current !== pickerKind || !screenFocused || routeLeaving
      || pickerLoading || !pickerHasMore || pickerAppendLoadingRef.current) return;
    const current = pickerScrollMetricsRef.current;
    const y = Math.max(0, metrics?.y ?? current.y);
    const contentHeight = Math.max(0, metrics?.contentHeight ?? current.contentHeight);
    const viewportHeight = Math.max(0, metrics?.viewportHeight ?? current.viewportHeight);
    if (!viewportHeight || !contentHeight) return;
    if (pickerKind === 'product') {
      if (!productPickerSnapshotRef.current.matches(productPickerContextSignature)) return;
      const request = productPageNearEdge(products, y, contentHeight, viewportHeight, pickerRising.current, pickerVelocity.current.speed);
      if (!request || products.failed(request.prepend)) return;
      // A whole-page prepend can leave the previous scroll event's pixels
      // stale until native anchoring finishes. Confirm proximity by index.
      // FlashList throws before its layout manager mounts on reopen.
      const list = pickerListRef.current;
      if (products.size && !list?.getLayout?.(0)) return;
      const visible = products.size ? list.computeVisibleIndices() : undefined;
      if (visible && (request.prepend ? visible.startIndex : products.size - visible.endIndex - 1) > PRODUCT_PICKER_PAGE_SIZE / 2) return;
      void loadPickerPage('product', pickerSearch, request.offset, true, false, request.prepend);
      return;
    }
    if (contentHeight - y - viewportHeight <= 320) void loadPickerPage(pickerKind, pickerSearch, pickerOffset, true);
  }, [loadPickerPage, pickerHasMore, pickerKind, pickerLoading, pickerOffset, pickerSearch, productPickerContextSignature, products, routeLeaving, screenFocused]);

  const handlePickerScroll = React.useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const y = Math.max(0, contentOffset.y || 0);
    const contentHeight = Math.max(0, contentSize.height || 0);
    const viewportHeight = Math.max(0, layoutMeasurement.height || 0);
    const distance = Math.abs(y - pickerScrollYRef.current);
    const metrics = pickerScrollMetricsRef.current;
    if (!distance && contentHeight === metrics.contentHeight && viewportHeight === metrics.viewportHeight) return;
    if (distance && (metrics.contentHeight === contentHeight || pickerKindRef.current !== 'product' || distance < viewportHeight)) {
      pickerRising.current = y < pickerScrollYRef.current;
    }
    if (pickerKindRef.current === 'product') {
      samplePickerScroll(pickerVelocity.current, event.timeStamp, distance, viewportHeight, metrics.contentHeight !== contentHeight);
    }
    pickerScrollYRef.current = y;
    metrics.y = y;
    metrics.contentHeight = contentHeight;
    metrics.viewportHeight = viewportHeight;
    // The adaptive threshold is capped at four screens or 1,100 dp.
    if (pickerKindRef.current !== 'product' ||
        (pickerRising.current ? y : contentHeight - viewportHeight - y) <= Math.max(1100, viewportHeight * 4)) {
      maybeLoadMorePickerItems();
    }
    return pickerVelocity.current.speed;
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
    const offset = Math.max(0, editorItemsNoticeHeight.current + fallbackY - 8);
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
  }, [requestScrollToLineItem, setPendingProductItem, workspace]);

  const productEditorWorkspace = React.useMemo(() => {
    if (!pendingProductItem) return workspace;
    return {
      ...workspace,
      readOnly: !!workspace.mutationLocked,
      setItemPatch: (lineKey: string, patch: Partial<DraftItem>) => {
        const pending = pendingProductRef.current;
        if (!pending || pending.key !== lineKey || workspace.mutationLocked || workspace.readOnly) return;
        const updated = { ...pending, ...patch };
        if (!hasPositiveQuantity(updated)) return setPendingProductItem(updated);
        const nextKey = workspace.addDraftItem(updated);
        setPendingProductItem(null);
        setEditingItemKey(nextKey);
        requestScrollToLineItem(nextKey, workspace.draft.items.length);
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
  }, [pendingProductItem, requestScrollToLineItem, setPendingProductItem, workspace]);

  const selectPickerItem = React.useCallback(async (item: any, address?: ClientOrderDeliveryAddressOption) => {
    const selectedKind = pickerKind;
    const selectedLinePriceTarget = linePriceTarget;

    if (deliveryChoice) {
      setAddressSelectionNotice(null);
      const currentMethod = workspace.draft.deliveryMethod;
      workspace.patchDraft({ deliveryMethod: item
        ? (getClientOrderDeliveryType(currentMethod) === 'delivery' ? currentMethod : 'ДоКлиента')
        : 'Самовывоз' });
      workspace.setDeliveryAddress(item);
      return;
    }
    if (sidePicker && item.guid && item.guid === selectedPickerGuid &&
      (!address || address.guid === workspace.draft.deliveryAddressGuid)) return;
    if (!sidePicker && selectedKind !== 'product' && selectedKind !== newOrder.step) closePicker();

    if (selectedKind === 'filterCounterparty') {
      setFilterCounterparty(item);
      workspace.setFilters((prev) => ({ ...prev, counterpartyGuid: item.guid }));
    } else if (selectedKind === 'organization') await workspace.setOrganization(item);
    else if (selectedKind === 'counterparty') await workspace.setCounterparty(item, address);
    else if (selectedKind === 'agreement') await workspace.setAgreement(item);
    else if (selectedKind === 'contract') await workspace.setContract(item);
    else if (selectedKind === 'warehouse') workspace.setWarehouse(item);
    else if (selectedKind === 'deliveryAddress') {
      setAddressSelectionNotice(null);
      if (item && !workspace.draft.deliveryMethod) workspace.patchDraft({ deliveryMethod: 'ДоКлиента' });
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
    if (workspace.readOnly || workspace.mutationLocked) return;
    if (workspace.draft.items.some(line => line.productGuid === item.guid)) return;
    selection.toggle(item);
  }, [selection, workspace.draft.items, workspace.mutationLocked, workspace.readOnly]);

  const handleProductPickerPress = useOrderAction((item: ClientOrderProduct) => {
    if (workspace.readOnly || workspace.mutationLocked) return;
    if (workspace.draft.items.some(line => line.productGuid === item.guid && !isCancelledDraftItem(line))) {
      closePicker();
      openProductEditorForProduct(item);
      return;
    }
    const action = resolveProductPickerPressAction({
      product: item,
      orderItems: workspace.draft.items,
      selectedCount: selectedProducts.size,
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
  });

  const handleProductPickerLongPress = useOrderAction((item: ClientOrderProduct) => {
    const action = resolveProductPickerPressAction({
      product: item,
      orderItems: workspace.draft.items,
      selectedCount: selectedProducts.size,
      readOnly: workspace.readOnly,
      mutationLocked: workspace.mutationLocked,
      longPress: true,
    });
    if (action === 'toggleSelection') togglePickerProductSelection(item);
  });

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
      Alert.alert('Не удалось перенести товары', normalizeClientOrderUserErrorMessage(error instanceof Error ? error.message : error, 'Повторите перенос.'));
    } finally {
      if (transferInFlight.current === selection) transferInFlight.current = null;
      if (activeSelection.current === selection) setTransferringSelection(null);
    }
  });

  const selectOrder = React.useCallback(
    (order: ClientOrder) => selectOrderByGuid(order.guid),
    [selectOrderByGuid]
  );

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
      setConfirmDialog({
        title: 'В подборе остались товары',
        message: `Отмечено позиций: ${pendingCount}. Перенесите их в заказ или очистите подборку перед отправкой.`,
        confirmLabel: 'Открыть подбор',
        onConfirm: () => openPicker('product'),
      });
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
  useOrderSaveDiagnostics(!!workspace.saving, mode !== 'editor' ? undefined
    : workspace.mutationLocked ? 'mutation_in_progress' : workspace.readOnly ? 'order_read_only' : undefined);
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
        onConfirm: () => { void openDocumentCopy(); },
      });
      return;
    }
    void openDocumentCopy();
  });
  const confirmResetHeaderPriceType = useOrderAction(() => {
    if (workspace.readOnly || workspace.mutationLocked) return;
    setConfirmDialog({
      title: 'Сбросить вид цены?',
      message: '',
      confirmLabel: 'Сбросить',
      onConfirm: () => workspace.resetHeaderPriceTypeToDefault(),
    });
  });

  const documentNumber = workspace.draftMode
    ? 'Новый заказ'
    : workspace.selectedOrder
      ? orderTitle(workspace.selectedOrder)
      : workspace.draft.guid
        ? (formatDateOnly(workspace.draft.deliveryDate) === '—'
          ? getClientOrderDisplayNumber({ guid: workspace.draft.guid, clientOrderId: workspace.draft.clientOrderId })
          : `${getClientOrderDisplayNumber({ guid: workspace.draft.guid, clientOrderId: workspace.draft.clientOrderId })} от ${formatDateOnly(workspace.draft.deliveryDate)}`)
        : 'Без номера';
  const documentStatusOrder = workspace.draftMode ? null : workspace.selectedOrder;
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
  const pickerImageContext = React.useMemo(() => {
    const userId = Number(workspace.offlineUserId);
    if (pickerKind !== 'product' || mode !== 'editor' || !screenFocused || routeLeaving || openingDocument
      || !workspace.online || !(userId > 0) || !workspace.draft.counterpartyGuid) return null;
    return {
      userId,
      organizationGuid: workspace.draft.organizationGuid || undefined,
      counterpartyGuid: workspace.draft.counterpartyGuid,
      agreementGuid: workspace.draft.agreementGuid || undefined,
      warehouseGuid: workspace.draft.warehouseGuid || undefined,
      priceTypeGuid: workspace.draft.priceTypeGuid || undefined,
    };
  }, [mode, screenFocused, routeLeaving, openingDocument, pickerKind, workspace.online, workspace.offlineUserId,
    workspace.draft.organizationGuid, workspace.draft.counterpartyGuid, workspace.draft.agreementGuid,
    workspace.draft.warehouseGuid, workspace.draft.priceTypeGuid]);
  const applyVisibleProducts = React.useCallback((products: ClientOrderProduct[]) => {
    setPickerItems(rows => patchPickerProducts(rows, products));
    selection.hydratePage(products);
  }, [selection]);
  const applyPickerImages = React.useCallback((products: PickerImage[]) => {
    const byGuid = new Map(products.filter(product => productThumbnailUri(product)).map(product => [product.guid, product]));
    if (!byGuid.size) return;
    setPickerItems(current => {
      let next = current;
      for (let i = 0; i < current.length; i++) {
        const item = current[i];
        const source = byGuid.get(item.guid);
        if (!source || productThumbnailUri(item)) continue;
        if (next === current) next = current.slice();
        next[i] = mergeProductImageData(item, source);
      }
      return next;
    });
    setPendingProductItem(item => item && !productThumbnailUri(item)
      ? mergeProductImageData(item, byGuid.get(item.productGuid)) : item);
  }, [setPendingProductItem]);
  const openLineEditor = useOrderAction((lineKey: string) => {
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
    setEditingItemKey(lineKey);
  });
  const editingItemIndex = React.useMemo(() => editingItemKey
    ? workspace.draft.items.findIndex(item => item.key === editingItemKey) : -1, [editingItemKey, workspace.draft.items]);
  const editingItem = workspace.draft.items[editingItemIndex] ?? null;
  React.useLayoutEffect(() => {
    // Release the previous draft only on normal close. Error recovery needs
    // the reader during an unexpected unmount with a pending quantity/price.
    if (!editingItem && !pendingProductItem) pendingLineInput.current = null;
  }, [editingItem, pendingProductItem]);
  React.useEffect(() => {
    if (editingItemKey && !editingItem && !pendingProductItem) setEditingItemKey(null);
  }, [editingItem, editingItemKey, pendingProductItem]);
  const documentContentLoading = mode === 'editor' && (!!openingDocument || workspace.loadingDetail);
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
    canSaveOrder: workspace.canSaveOrder,
    canSubmitOrder: workspace.canSubmitOrder,
    copying: workspace.copying,
    hasEditableDocument: workspace.hasEditableDocument,
  }), [
    workspace.canSaveOrder,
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
          <View style={[styles.documentTopActionSkeleton, { backgroundColor: listColors.panel }]} />
        </View>
      );
    }
    return (
      <View style={styles.documentHeaderRightActions}>
        {!isReachable ? (
          <MaterialCommunityIcons name="wifi-off" size={18} color={listColors.muted} accessibilityLabel="Нет соединения" />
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
          canRequestInvoice={documentActionsWorkspace.readOnly && !!selectedInvoiceOrderGuid && !invoiceDownloadAvailable}
          invoiceRequestBusy={invoiceRequesting || invoiceGenerationPending || selectedInvoiceRequestPending}
          onRequestInvoice={() => { void requestInvoiceNow(); }}
        />
      </View>
    );
  }, [actionsMenuOpen, copyFromMenu, deleteDocumentFromMenu, documentActionsWorkspace, documentContentLoading, downloadableInvoices.length, hasDraftHistory, invoiceDownloadAvailable, invoiceGenerationPending, invoiceListLoading, invoiceRequesting, invoiceSharingId, isReachable, listColors.muted, listColors.panel, mode, openInvoiceActions, openOrderShare, removeOrCancel, requestInvoiceNow, saveDraftFromMenu, selectedInvoiceOrderGuid, selectedInvoiceRequestPending, submitFromMenu]);
  const handleEditorSectionChange = React.useCallback((nextSection: EditorSection) => {
    const nextTarget = nextSection === 'items' ? 1 : 0;
    const sectionChanged = nextTarget !== editorPagerTargetRef.current;
    if (!sectionChanged && Platform.OS !== 'android') return;
    Keyboard.dismiss();
    editorFocusedTargetRef.current = null;
    setEditorKeyboardVisible(false);

    editorPagerTargetRef.current = nextTarget;
    setBothPagesMounted(true);
    setSection(nextSection);
    if (editorPagerRef.current && !reducedMotion) {
      editorPagerRef.current.setPage(nextTarget);
    } else {
      editorPagerRef.current?.setPageWithoutAnimation(nextTarget);
      editorPagerPosition.setValue(nextTarget);
      editorPagerOffset.setValue(0);
    }
  }, [editorPagerOffset, editorPagerPosition, reducedMotion]);
  const handleEditorPageSelected = React.useCallback((event: PagerViewOnPageSelectedEvent) => {
    const nextTarget: 0 | 1 = event.nativeEvent.position >= 1 ? 1 : 0;
    // Native callbacks can arrive after the user has requested another page.
    if (nextTarget !== editorPagerTargetRef.current) return;
    editorPagerPosition.setValue(nextTarget);
    editorPagerOffset.setValue(0);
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
    if (openingDocument === 'copy') return <Text style={[styles.documentTopTitle, { color: listColors.text }]} numberOfLines={1}>Новый заказ</Text>;
    return (
      <DocumentHeaderTitleSlot
        styles={styles}
        loading={documentContentLoading}
        documentNumber={documentDisplayTitle}
        onCopyLink={openOrderShare}
        copyingLink={!!orderSharing.working}
        copyLinkDisabled={workspace.mutationLocked}
        statusOrder={documentStatusOrder}
        online={isReachable}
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
    documentStatusOrder,
    isReachable,
    listColors.text,
    mode,
    openingDocument,
    statusMenuOpen,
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
  }), [
    workspace.draft.agreementGuid,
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
  const measureChoice = useEditorPerformance(workspace.offlineUserId, screenFocused && mode === 'editor' && section === 'header',
    !!workspace.syncingOfflineData, !!workspace.loadingDefaults, !!workspace.saving, !!workspace.mutationLocked,
    !!workspace.readOnly, workspace.draft.deliveryMethod, workspace.draft.paymentForm);
  const headerWorkspace = React.useMemo(() => ({
    measureChoice,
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
    headerDraft, measureChoice,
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
  const isCounterpartyPicker = pickerKind === 'counterparty' || pickerKind === 'filterCounterparty';
  const pickerMissingOrderContext = pickerNeedsOrderContext(pickerKind) && (!workspace.draft.organizationGuid || !workspace.draft.counterpartyGuid);
  const pickerResetLoading = pickerLoading && !pickerAppendLoading;
  const pickerSearchLoading = pickerResetLoading && !pickerMissingOrderContext;
  const pickerFooterLoading = pickerAppendLoading && visiblePickerItems.length > 0;
  const renderReferencePickerItem = React.useCallback(({ item }: { item: any }) => {
    if (isWarehousePickerGroupRow(item)) {
      return (
        <View style={[styles.warehouseGroupHeader, { backgroundColor: listColors.panel }]} accessibilityRole="header">
          <Text style={[styles.warehouseGroupHeaderText, { color: listColors.muted }]}>{item.name}</Text>
        </View>
      );
    }
    const isAddress = pickerKind === 'deliveryAddress';
    const isSelected = !pickupSelected && ((!!selectedPickerGuid && selectedPickerGuid === item.guid)
      || (isAddress && sameDeliveryAddress(workspace.selections.deliveryAddress, item)));
    const addressId = isAddress ? deliveryAddressIdentity(item) : null;
    const canManage = !!addressId && !addressActionBusy
      && (workspace.online ? item.canManage === true : canDraftAddress);
    const row = {
      title: getPickerItemTitle(item),
      detail: getPickerItemMeta(pickerKind, item),
      selected: isSelected,
      onPress: () => void selectPickerItem(item),
      warning: item.shipmentProhibited ? 'Долг' : undefined,
    };
    if (isAddress) {
      const hidden = isHidden(addressCustomer, item);
      const addressActions: ContextMenuItem[] = [
        { key: 'comment-address', label: item.deliveryComment || item.comment ? 'Изменить комментарий' : 'Добавить комментарий',
          icon: 'chatbubble-outline', visible: addressFlags.allowAddressComment && canManage && (!workspace.online || item.version != null),
          onSelect: () => openAddressEditor(item, true) },
        { key: 'hide-address', label: hidden ? 'Показать адрес' : 'Скрыть адрес', icon: hidden ? 'eye-outline' : 'eye-off-outline',
          visible: addressFlags.allowAddressHide && !!addressId && canDraftAddress,
          onSelect: () => { void setHidden(addressCustomer, item, !hidden).catch(() => Alert.alert('Не удалось изменить видимость адреса')); } },
        { key: 'edit-address', visible: canManage && addressFlags.allowAddressEdit, label: 'Редактировать', icon: 'pencil-outline', onSelect: () => openAddressEditor(item) },
        {
          key: 'delete-address',
          label: 'Удалить',
          icon: 'trash-outline',
          destructive: true,
          visible: workspace.online && canManage && addressFlags.allowAddressDelete,
          onSelect: () => deleteAddress(item),
        },
      ];
      const showAddressActions = addressActions.some(action => action.visible);
      return (
        <ContextMenuTrigger key={addressId ?? row.title} items={addressActions} disabled={!showAddressActions}>
          {(triggerProps) => (
            <AppPickerListRow
              {...triggerProps}
              {...row}
              caption={hidden ? 'Скрыт' : undefined}
              selectedBackgroundColor={withColorOpacity(listColors.green, 0.15)}
              trailingIcon={sidePicker ? undefined : null}
              accessibilityHint={showAddressActions ? 'Удерживайте, чтобы открыть действия с адресом' : undefined}
            />
          )}
        </ContextMenuTrigger>
      );
    }
    return <AppPickerListRow {...row} />;
  }, [addressCustomer, addressFlags, isHidden, setHidden, addressActionBusy, canDraftAddress, deleteAddress, listColors, openAddressEditor, pickerKind, pickupSelected, selectPickerItem, selectedPickerGuid, sidePicker, workspace.online, workspace.selections.deliveryAddress]);
  const referencePickerHeader = React.useMemo(() => (
    pickerMissingOrderContext
      ? <InfoText styles={styles} text="Сначала выберите организацию и контрагента." />
      : deliveryChoice ? (
        <AppPickerListRow title="Самовывоз" icon="warehouse" selected={pickupSelected}
          onPress={() => void selectPickerItem(null)} />
      ) : null
  ), [pickerMissingOrderContext, deliveryChoice, pickupSelected, selectPickerItem]);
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

  // Keep the initial space inside each scroll view so the rows can move
  // underneath the stationary header and its blur.
  const editorTopPadding = Math.max(
    (Platform.OS === 'web' ? 0 : safeTop) + MOBILE_ORDER_DOCUMENT_HEADER_HEIGHT,
    // Another screen can still own the shared notification inset on return.
    Platform.OS === 'android' ? 0 : headerBottomOffset,
  );
  const showDocumentOpenLoader = documentContentLoading || !!workspace.pendingDetail;
  const defaultsNotice = !workspace.readOnly && workspace.draft.counterpartyGuid
    && !workspace.loadingDefaults && workspace.defaultsRefreshStatus !== 'waiting'
    ? defaultsUnavailableMessage(workspace.defaultsReadState) || (workspace.defaultsRefreshStatus === 'retry'
      ? 'Условия клиента пока не удалось уточнить. Уже выбранные значения сохранены.'
      : null)
    : null;
  const selectedProductsCount = selectedProducts.size;
  const editorNotices = React.useMemo(() => defaultsNotice || selectedProductsCount ? (
    <>
      {defaultsNotice ? <OrderEditorNotice
        text={defaultsNotice}
        action={workspace.defaultsPending ? { label: 'Повторить проверку', onPress: workspace.retryDefaults, disabled: workspace.loadingDefaults } : undefined}
      /> : null}
      {selectedProductsCount ? <OrderEditorNotice
        text={`В подборе осталось позиций: ${selectedProductsCount}`}
        action={{ label: 'Открыть подбор', onPress: () => openPicker('product'), disabled: workspace.readOnly || workspace.mutationLocked }}
      /> : null}
    </>
  ) : null, [defaultsNotice, selectedProductsCount, openPicker, workspace.defaultsPending, workspace.loadingDefaults, workspace.mutationLocked, workspace.readOnly, workspace.retryDefaults]);
  React.useLayoutEffect(() => {
    if (!editorNotices) editorItemsNoticeHeight.current = 0;
  }, [editorNotices]);
  const showDocumentDeleteOverlay = mode === 'editor' && deleteDocumentOverlayVisible;
  const [measuredTray, setMeasuredTray] = React.useState(0);
  const trayHeight = measuredTray || 96 + safeBottom;
  const trayInset = mode === 'editor' && !showDocumentOpenLoader ? trayHeight : 0;
  const frameWidth = wideOrders ? ordersWidth : Math.min(ordersWidth, 760);
  const frameMargin = Math.max(0, (width - frameWidth) / 2);
  const formWidth = Math.min(680, Math.round(frameWidth * 0.6), frameWidth - 360);
  const formMotion = React.useMemo(() => wideOrders ? {
    width: formWidth, alignSelf: 'center' as const,
    transform: [{ translateX: Animated.multiply(paneProgress, (frameWidth - formWidth) / 2) }],
  } : undefined, [wideOrders, formWidth, frameWidth, paneProgress]);
  const productPickerBottomInset = !workspace.readOnly && !workspace.mutationLocked ? DOCUMENT_PICKER_HEIGHT : 0;
  const editorHeaderBottomPadding = trayInset + (editorKeyboardVisible ? Math.max(16, editorKeyboardPadding) : 16);
  const editorItemsBottomPadding = trayInset + productPickerBottomInset + 16;
  const editorScrollProps = React.useMemo(() => ({
    contentInsetAdjustmentBehavior: 'never' as const,
    automaticallyAdjustContentInsets: false,
    automaticallyAdjustsScrollIndicatorInsets: false,
    scrollIndicatorInsets: { top: editorTopPadding },
  }), [editorTopPadding]);
  const editorItemsScrollProps = React.useMemo(() => ({
    ...editorScrollProps,
    ListHeaderComponent: editorNotices ? (
      <View onLayout={(event) => { editorItemsNoticeHeight.current = event.nativeEvent.layout.height; }}>
        {editorNotices}
      </View>
    ) : undefined,
  }), [editorNotices, editorScrollProps]);
  const editorHeaderContentStyle = React.useMemo(() => [
    styles.content,
    {
      paddingHorizontal: wideOrders ? APP_TOOLBAR_LAYOUT.inset : ui.pageX,
      paddingTop: editorTopPadding + 8,
      paddingBottom: editorHeaderBottomPadding,
      gap: 6,
    },
  ], [editorHeaderBottomPadding, editorTopPadding, wideOrders, ui.pageX]);
  const editorItemsContentStyle = React.useMemo(() => [
    styles.content,
    styles.editorItemsContent,
    {
      paddingHorizontal: ui.pageX,
      paddingTop: editorTopPadding,
      paddingBottom: editorItemsBottomPadding,
      gap: 0,
    },
  ], [editorItemsBottomPadding, editorTopPadding, ui.pageX]);
  const editorPagerScrollEnabled = screenFocused && mode === 'editor'
    && !actionsMenuOpen
    && !statusMenuOpen
    && !discardConfirm.open
    && !deleteDocumentOverlayVisible
    && !pickerKind
    && !editingItemKey
    && !pendingProductItem
    && !productGallery
    && !invoicePickerOpen
    && !referenceOpen
    && !filtersOpen
    && !inspectorOpen
    && !draftHistoryOpen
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
  // Keep native pager pages intact during picker searches, menu animations and
  // background polling. The hidden page mounts only after its first visit.
  const renderEditor = mode === 'editor' && !showDocumentOpenLoader;
  const renderHeaderPage = renderEditor && (bothPagesMounted || section === 'header');
  const renderItemsPage = renderEditor && (bothPagesMounted || section === 'items');
  const editorHeaderPage = React.useMemo(() => !renderHeaderPage ? null : (
    <Animated.View style={[styles.editorPageScroll, formMotion]}>
    <ScrollView
      {...editorScrollProps}
      ref={editorScrollRef}
      showsVerticalScrollIndicator={!wideOrders}
      style={styles.editorPageScroll}
      contentContainerStyle={editorHeaderContentStyle}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      scrollsChildToFocus={false}
    >
      {editorNotices}
      <HeaderSection
        wide={wideOrders}
        activePicker={sidePicker ? pickerKind : null}
        horizontalInset={wideOrders ? APP_TOOLBAR_LAYOUT.inset : ui.pageX}
        workspace={headerWorkspace}
        comment={workspace.draft.comment}
        pickerVisible={!!pickerKind && !sidePicker}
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
  ), [
    formMotion, renderHeaderPage, editorScrollProps, editorHeaderContentStyle, editorNotices, ui.pageX, wideOrders, sidePicker,
    headerWorkspace, workspace.draft.comment, pickerKind, openPicker, openReferenceDetails,
    handleHeaderCommentFocus, confirmResetHeaderPriceType, downloadInvoiceFromDocument,
    shareInvoiceFromDocument, requestInvoiceFromDocument, invoiceSharingAction, invoiceSharingId,
    invoiceListLoading, invoiceListLoadingAction, invoiceRequesting, invoiceGenerationPending,
    selectedInvoiceRequestPending,
  ]);
  // Copied orders keep their historical lines. A local miss is advisory: the
  // server may already have a newer product than this device.
  const checkCatalog = renderItemsPage && !workspace.readOnly
    && (!workspace.selectedOrder || workspace.selectedOrder.status === 'DRAFT' || workspace.selectedOrder.origin === 'device');
  const membershipKey = React.useMemo(() => checkCatalog
    ? JSON.stringify([...new Set(workspace.draft.items.filter(line => !line.isCancelled && line.productGuid)
      .map(line => line.productGuid.toLowerCase()))]) : '', [checkCatalog, workspace.draft.items]);
  const [unlisted, setUnlisted] = React.useState<{ key: string; version: number; missing: Set<string> } | null>(null);
  React.useEffect(() => {
    if (!membershipKey || membershipKey === '[]') return;
    let active = true;
    void missingCatalogProducts(JSON.parse(membershipKey)).then(missing => {
      if (active) setUnlisted({ key: membershipKey, version: catalogVersion, missing });
    }).catch(() => { if (active) setUnlisted(null); });
    return () => { active = false; };
  }, [membershipKey, catalogVersion, workspace.offlineUserId]);
  const itemWarnings = React.useMemo(() => {
    const warnings = workspace.validation.itemWarnings;
    if (!unlisted?.missing.size || unlisted.key !== membershipKey || unlisted.version !== catalogVersion) return warnings;
    const result = { ...warnings };
    for (const line of workspace.draft.items) {
      if (!line.isCancelled && unlisted.missing.has(line.productGuid?.toLowerCase()) && !workspace.validation.itemMessages[line.key]?.length) {
        result[line.key] = [...(warnings[line.key] ?? []), 'Товара нет в каталоге устройства. Проверьте позицию перед отправкой.'];
      }
    }
    return result;
  }, [unlisted, catalogVersion, membershipKey, workspace.validation.itemWarnings, workspace.validation.itemMessages, workspace.draft.items]);
  const editorItemsPage = React.useMemo(() => !renderItemsPage ? null : (
    <ItemsSection
      listRef={editorItemsScrollRef}
      listScrollProps={editorItemsScrollProps}
      onVisibleItems={section === 'items' ? workspace.enrichVisibleItems : undefined}
      contentContainerStyle={editorItemsContentStyle}
      filteredItems={filteredItems}
      generalDiscountPercent={workspace.draft.generalDiscountPercent}
      currency={workspace.draft.currency}
      readOnly={!!workspace.readOnly}
      mutationLocked={!!workspace.mutationLocked}
      pendingItemPriceKeys={workspace.pendingItemPriceKeys}
      pendingItemMetadataKeys={workspace.pendingItemMetadataKeys}
      itemMessages={workspace.validation.itemMessages}
      itemWarnings={itemWarnings}
      onEditItem={openLineEditor}
      onRemoveItem={workspace.removeItem}
      onOpenImages={openProductGallery}
    />
  ), [
    renderItemsPage, editorItemsScrollProps, section, workspace.enrichVisibleItems,
    editorItemsContentStyle, filteredItems, workspace.draft.generalDiscountPercent, workspace.draft.currency,
    workspace.readOnly, workspace.mutationLocked, workspace.pendingItemPriceKeys, workspace.pendingItemMetadataKeys,
    workspace.validation.itemMessages, itemWarnings,
    openLineEditor, workspace.removeItem, openProductGallery,
  ]);
  const editorPages = React.useMemo(() => !renderEditor ? null : (
    <GestureDetector gesture={editorPageSwipeGesture}>
      <View collapsable={false} style={styles.editorPager}>
      {Platform.OS === 'android' ? (
        <AndroidOrderPages section={section} header={editorHeaderPage} items={editorItemsPage} />
      ) : (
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
          pointerEvents={section === 'header' ? 'auto' : 'none'}
          accessibilityElementsHidden={section !== 'header'}
          importantForAccessibility={section === 'header' ? 'auto' : 'no-hide-descendants'}
          style={styles.editorPagerPage}
        >
          {editorHeaderPage}
        </View>
        <View
          key="items"
          collapsable={false}
          pointerEvents={section === 'items' ? 'auto' : 'none'}
          accessibilityElementsHidden={section !== 'items'}
          importantForAccessibility={section === 'items' ? 'auto' : 'no-hide-descendants'}
          style={styles.editorPagerPage}
        >
          {editorItemsPage}
        </View>
      </NativeAnimatedPagerView>
      )}
      </View>
    </GestureDetector>
  ), [renderEditor, editorPageSwipeGesture, section, editorPagerScrollHandler,
    handleEditorPageSelected, editorHeaderPage, editorItemsPage]);
  // Keep the latest committed handlers without invalidating every recycled
  // card when the editor, invoice polling or list pagination changes state.
  const handleOrderListItemPress = useOrderAction((order: ClientOrder) => {
    if (modeRef.current !== 'orders' || navigationBusy()) return;
    void selectOrder(order);
  });
  const handleOrderListContextAction = useOrderAction((order: ClientOrder, action: OrderListContextAction) => {
    if (modeRef.current !== 'orders' || navigationBusy()) return;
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
      void openDocumentCopy(order);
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
  });
  // The whole hidden stage already blocks touches and accessibility. Don't
  // toggle each row's opacity and spinner while opening a document above it.
  const listOpeningGuid = mode === 'orders' ? openingOrderGuid : null;
  const listOpening = mode === 'orders' && (!!openingOrderGuid || !!openingDocument);
  const orderListContextMenuDisabled = listOpening
    || workspace.submitting
    || workspace.copying
    || workspace.cancelling
    || invoiceRequestingGuids.size > 0
    || invoiceListLoading
    || !!invoiceSharingId;
  const showingSavedOrderSnapshot = workspace.showingSavedOrders || !workspace.online;
  const shipmentFrom = getShipmentDay(workspace.filters.deliveryDateFrom);
  const shipmentTo = getShipmentDay(workspace.filters.deliveryDateTo);
  const selectedShipmentDay = shipmentFrom === shipmentTo ? shipmentFrom : null;
  const goToShipmentDay = React.useCallback((day: string) => {
    ordersScrollRestoreRequestRef.current += 1;
    ordersScrollRestoredOnceRef.current = true;
    if (loadedShipmentDays.includes(day) && (!workspace.online || workspace.canScrollToVerifiedShipmentDay(day))) {
      workspace.cancelShipmentDayJump();
      jumpToShipmentDay(day);
      return;
    }
    const currentDay = visibleShipmentDay.getSnapshot();
    ordersWindowDirection.current = currentDay && day > currentDay ? -1 : 1;
    void workspace.jumpToShipmentDay(day, false, () => shipmentDateIndex.excludeCandidate(day));
  }, [jumpToShipmentDay, loadedShipmentDays, shipmentDateIndex.excludeCandidate, visibleShipmentDay,
    workspace.canScrollToVerifiedShipmentDay, workspace.cancelShipmentDayJump, workspace.jumpToShipmentDay, workspace.online]);
  const renderOrderListItem = React.useCallback(({ item: { order, day, heading } }: { item: ShipmentOrderRow }) => (
    <>
      {heading ? <OrdersShipmentDateHeading day={day} today={workspace.todayDateKey} /> : null}
      <OrderListCard
        wide={wideOrders}
        order={order}
        loading={listOpeningGuid === order.guid}
        disabled={orderListContextMenuDisabled}
        savedSnapshot={showingSavedOrderSnapshot}
        onPressOrder={handleOrderListItemPress}
        onContextAction={handleOrderListContextAction}
      />
    </>
  ), [wideOrders, handleOrderListContextAction, handleOrderListItemPress, listOpeningGuid, orderListContextMenuDisabled, showingSavedOrderSnapshot, workspace.todayDateKey]);
  const orderListEmptyComponent = React.useMemo(() => {
    if (showOrdersInitialLoading) return <OrdersInitialLoadingState styles={styles} />;
    if (!showOrdersEmptyState || workspace.ordersMeta.readState?.refreshPending) return null;
    if (workspace.ordersMeta.pending || workspace.ordersMeta.incomplete) {
      return <Text accessibilityLiveRegion="polite" style={{padding: 24}}>Данные списка неполные. Повторите обновление.</Text>;
    }
    return <OrdersEmptyState styles={styles} filtered={hasActiveOrderFilters} selectedShipmentDay={selectedShipmentDay} online={workspace.online} />;
  }, [hasActiveOrderFilters, selectedShipmentDay, showOrdersEmptyState, showOrdersInitialLoading, workspace.online, workspace.ordersMeta.pending, workspace.ordersMeta.incomplete, workspace.ordersMeta.readState?.refreshPending]);
  const orderListFooterComponent = React.useMemo(() => (
    <>
      {!workspace.showingSavedOrders && workspace.orders.length > 0 && workspace.ordersMeta.readState?.stale && !workspace.ordersMeta.readState.refreshPending ? <Text accessibilityLiveRegion="polite" style={{padding: 12}}>Данные списка неполные или устарели. Повторите обновление.</Text> : null}
      <TabBarSpacer />
    </>
  ), [workspace.orders.length, workspace.ordersMeta.readState, workspace.showingSavedOrders]);
  const orderListHeaderComponent = React.useMemo(() => workspace.showingSavedOrders ? (
    <Text accessibilityLiveRegion="polite" style={{ paddingHorizontal: 16, paddingVertical: 6, color: listColors.muted, fontSize: 12 }}>
      Сохранённый список заказов
    </Text>
  ) : null, [listColors.muted, workspace.showingSavedOrders]);

  return (
    <View pointerEvents={routeLeaving ? 'none' : 'auto'}
      style={[styles.screen, { backgroundColor: listColors.background }]}>
      <OrdersListStage key={workspace.offlineUserId} visible={mode === 'orders'}>
        <OrdersListPanel {...getOrdersListBackdropProps(lightweight)} active={screenFocused && mode === 'orders' && !filtersOpen && !ordersCatalogOpen} scrollRef={ordersScrollRef} scrollId={ordersScrollId}
          headerKey={`${showShipmentDays ? 'orders-with-dates' : 'orders-without-dates'}:${Boolean(workspace.ordersError)}`}
          topInset={safeTop} bottomInset={safeBottom} initialHeaderHeight={ordersInitialHeaderHeight} onHeaderHeight={measureOrdersHeader}
          ids={{ header: 'orders-list-header', backdrop: 'orders-list-header-backdrop' }}
          header={(
            <View style={ordersFrame}>
              <OrdersListHeader
                workspace={workspace}
                activeFilters={activeOrderFilters}
                disabled={listOpening}
                refreshing={ordersRefreshing}
                onBack={onExit}
                onOpenFilters={() => setFiltersOpen(true)}
                onOpenCatalog={canOpenDesignTest ? () => setDesignTestUserId(workspace.offlineUserId) : undefined}
              />
              <OrdersShipmentDateStrip
                days={shipmentDateIndex.days}
                today={workspace.todayDateKey}
                activeDay={visibleShipmentDay}
                loadingDays={shipmentDateIndex.loading}
                busyDay={workspace.jumpingToShipmentDay}
                disabled={!workspace.filtersHydrated || listOpening}
                onSelect={goToShipmentDay}
              />
              {workspace.ordersError ? (
                <OrdersListError key={`${workspace.offlineUserId}:${workspace.ordersErrorDiagnostic?.occurredAt ?? workspace.ordersError}`}
                  error={workspace.ordersError} diagnostic={workspace.ordersErrorDiagnostic} userId={Number(workspace.offlineUserId) || undefined}
                  onClose={() => workspace.setOrdersError(null)} />
              ) : null}
            </View>
          )}
          footerHorizontalInset={8}
          footerContentHeight={ordersDockContentHeight || getOrdersDockContentMinHeight(ordersMetricsExpanded === true)}
          footer={(
            <OrdersListDock
              wide={wideOrders}
              entranceProgress={ordersBottomBarEntrance}
              onHeight={setOrdersDockContentHeight}
              summary={workspace.todaySummary}
              loadingMetrics={ordersBottomMetricsLoading}
              calculatingProfit={workspace.calculatingTodayProfit}
              disabled={listOpening || workspace.mutationLocked}
              expanded={ordersMetricsExpanded}
              onToggle={toggleOrdersMetrics}
              onCalculateProfit={() => void workspace.refreshTodaySummary({ force: true })}
              onCreate={() => void createDocument()}
            />
          )}
          renderList={({ paddingTop, paddingBottom }) => (
            <View style={styles.ordersStage}>
              <OrdersShipmentViewport windowKey={workspace.shipmentWindowKey ?? 'latest-orders'}
                enabled={Boolean(workspace.shipmentWindowDay) && mode === 'orders' && screenFocused && !routeLeaving}
                reducedMotion={reducedMotion}
                direction={ordersWindowDirection.current}
                list={(
                  <FlashList
                    ref={ordersScrollRef}
                    nativeID={ordersScrollId}
                    data={groupedOrders}
                    renderItem={renderOrderListItem}
                    keyExtractor={shipmentOrderRowKey}
                    getItemType={shipmentOrderRowType}
                    initialScrollIndex={ordersWindowAnchorIndex >= 0 ? ordersWindowAnchorIndex : undefined}
                    initialScrollIndexParams={{ viewOffset: -paddingTop }}
                    ItemSeparatorComponent={ShipmentOrderSeparator}
                    style={ordersFrame}
                    contentContainerStyle={{ paddingTop, paddingBottom: ordersWindowAnchorIndex > 0
                      ? getAnchoredOrdersBottomPadding(height, paddingTop, paddingBottom,
                        groupedOrders.length - ordersWindowAnchorIndex, ORDERS_LIST_CARD_MIN_HEIGHT)
                      : paddingBottom }}
                    scrollEnabled={mode === 'orders'}
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag"
                    scrollEventThrottle={32}
                    onScroll={handleOrdersScroll}
                    onScrollBeginDrag={handleOrdersBeginDrag}
                    onScrollEndDrag={handleOrdersEndDrag}
                    onTouchStart={handleOrdersTouchStart}
                    onTouchEnd={handleOrdersTouchEnd}
                    onTouchCancel={() => { ordersTopGesture.current = null; }}
                    onLoad={handleOrdersListLoaded}
                    onLayout={handleOrdersListLayout}
                    onContentSizeChange={handleOrdersContentSizeChange}
                    ListEmptyComponent={orderListEmptyComponent}
                    ListHeaderComponent={orderListHeaderComponent}
                    ListFooterComponent={orderListFooterComponent}
                    drawDistance={480}
                    refreshControl={workspace.shipmentWindowDay || workspace.hasNewerOrders ? undefined : (
                      <RefreshControl
                        refreshing={ordersRefreshing}
                        onRefresh={refreshOrdersList}
                        progressViewOffset={paddingTop}
                        tintColor={listColors.accentText}
                        colors={[listColors.accentText]}
                        progressBackgroundColor={listColors.panel}
                      />
                    )}
                  />
                )}
              />
              <OrdersListPageStatus direction="newer" edgeOffset={paddingTop + 4}
                loading={workspace.loadingNewerOrders} error={workspace.ordersPrependError} onRetry={loadNewerOrders} />
              {!showOrdersInitialLoading && groupedOrders.length > 0 ? (
                <OrdersListPageStatus direction="older" edgeOffset={paddingBottom}
                  loading={workspace.loadingMoreOrders} error={workspace.ordersAppendError}
                  onRetry={() => void workspace.loadMoreOrders()} />
              ) : null}
            </View>
          )} />
      </OrdersListStage>
      <View pointerEvents={editorInteractive ? 'box-none' : 'none'}
        accessibilityElementsHidden={!editorInteractive}
        importantForAccessibility={editorInteractive ? 'auto' : 'no-hide-descendants'}
        style={[styles.documentFrame, { left: frameMargin, right: frameMargin }]}>
        {editorMounted ? (
          <BlurTargetView
            ref={editorBlurTarget}
            testID="mobile-order-document-viewport"
            pointerEvents={mode === 'editor' ? 'auto' : 'none'}
            accessibilityElementsHidden={mode !== 'editor'}
            importantForAccessibility={mode === 'editor' ? 'auto' : 'no-hide-descendants'}
            style={[styles.editorStage, mode !== 'editor' && styles.editorStageHidden]}
          >
            <EditorBody active={mode === 'editor'}>
            {openingDocument === 'copy' ? (
              <View testID="mobile-order-copy-loading" style={[styles.documentCopyLoading, { paddingTop: editorTopPadding }]}
                accessible accessibilityRole="progressbar" accessibilityLabel="Копирование заказа" accessibilityState={{ busy: true }}>
                <ActivityIndicator size={24} color={listColors.accentText} />
                <Text style={[styles.documentCopyLoadingLabel, { color: listColors.muted }]}>Копирование…</Text>
              </View>
            ) : showDocumentOpenLoader ? (
              <ScrollView
                {...editorScrollProps}
                style={styles.editorPageScroll}
                contentContainerStyle={section === 'items' ? editorItemsContentStyle : editorHeaderContentStyle}
              >
                {editorNotices}
                {workspace.pendingDetail && !workspace.pendingDetail.readState.refreshPending ? (
                  <OrderEditorNotice text="Данные заказа пока недоступны."
                    action={{ label: 'Проверить снова', onPress: workspace.retryDetailVerification }} />
                ) : <DocumentOpenSkeleton section={section} />}
              </ScrollView>
            ) : (
              editorPages ? (
                <CoveredOrderEditor covered={pickerKind === 'product'} userId={workspace.offlineUserId}
                  documentId={workspace.draft.clientOrderId || workspace.draft.guid}
                  readOnly={workspace.readOnly}>
                  {editorPages}
                </CoveredOrderEditor>
              ) : null
            )}
            </EditorBody>
          </BlurTargetView>
        ) : null}

        <MobileOrderDocumentHeader
          visible={screenFocused && editorInteractive && !productGallery}
          inactive={sidePicker}
          onBack={closeDocumentToOrders}
          titleSlot={documentHeaderTitleSlot}
          rightSlot={documentHeaderRightSlot}
          bottomSlot={documentHeaderSlot}
          blurTarget={editorBlurTarget}
        />
        {mode === 'editor' && !showDocumentOpenLoader ? (
          <Animated.View pointerEvents={sidePicker ? 'none' : 'box-none'}
            accessibilityElementsHidden={sidePicker}
            importantForAccessibility={sidePicker ? 'no-hide-descendants' : 'auto'}
            style={[styles.documentDock, wideOrders && {
            opacity: paneProgress.interpolate({ inputRange: [0, 0.65], outputRange: [1, 0], extrapolate: 'clamp' }),
          }]}
            onLayout={({nativeEvent}) => {
              const next = Math.ceil(nativeEvent.layout.height) - DOCUMENT_PICKER_HEIGHT;
              if (next > 0) setMeasuredTray(previous => previous === next ? previous : next);
            }}>
            {screenFocused && (!pickerKind || sidePicker) && !productGallery ? (
              <View pointerEvents="none" style={[StyleSheet.absoluteFill, {
                top: DOCUMENT_PICKER_HEIGHT - PANEL_BLUR_EXTENSION - (section === 'items' ? productPickerBottomInset : 0),
              }]}>
                <AppEdgeBlur target={editorBlurTarget} edge="top" dark={listColors.dark}
                  backgroundColor={listColors.background} {...PANEL_BLUR} />
              </View>
            ) : null}
            <DocumentBottomBar
              wide={wideOrders}
              styles={styles}
              workspace={workspace}
              section={section}
              pagerProgress={editorPagerProgress}
              safeBottom={safeBottom}
              layout={documentBottomBarLayout}
              onAddProduct={() => openPicker('product')}
              onSave={saveDraftImmediately}
              onSubmit={submitFromMenu}
            />
          </Animated.View>
        ) : null}
      </View>

      {showDocumentDeleteOverlay ? (
        <DocumentBusyOverlay styles={styles} label="Удаляю черновик" />
      ) : null}

      {filtersOpen ? <OrdersFiltersFullscreen
        filters={workspace.filters}
        statusLabels={workspace.statusLabels}
        organizations={workspace.settings?.organizations || []}
        filterOrganization={filterOrganization}
        filterCounterparty={filterCounterparty}
        filterWarehouse={filterWarehouse}
        filterPriceType={filterPriceType}
        searchCounterparties={workspace.searchCounterparties}
        customerUserId={Number(workspace.offlineUserId) || undefined}
        customerOnline={workspace.online}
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
      /> : null}

      {pickerKind === 'product' ? (
        <ProductPickerFullscreenPanel
          autoFocus={!wideOrders}
          styles={styles}
          visible
          topInset={safeTop}
          bottomInset={safeBottom}
          onClose={requestClosePicker}
          search={pickerSearch}
          onSearchChange={handlePickerSearchChange}
          searchInputRef={pickerSearchInputRef}
          listRef={pickerListRef}
          anchor={pickerAnchor}
          loading={pickerLoading}
          appendLoading={pickerAppendLoading}
          hasLoadedOnce={pickerHasLoadedOnce}
          loadError={pickerLoadError}
          edgeErrors={edgeErrors}
          onRetryProducts={retryProductPage}
          onInvalidPage={invalidateProductPage}
          onPaused={pauseVisibleProducts}
          inStockOnly={inStockOnly}
          onToggleInStockOnly={toggleInStockOnly}
          purchasedOnly={purchasedOnly}
          onTogglePurchasedOnly={togglePurchasedOnly}
          purchaseHistoryReady={purchaseHistory.ready}
          onRetryHistory={workspace.online && purchaseHistory.error ? purchaseHistory.refresh : undefined}
          items={previewItems ?? visiblePickerItems as ClientOrderProduct[]}
          selectedProducts={selectedProducts}
          purchaseDates={purchaseHistory.dates}
          imageContext={previewItems ? null : pickerImageContext}
          refreshVisible={refreshVisible}
          onImages={applyPickerImages}
          onVisibleProducts={applyVisibleProducts}
          orderItems={workspace.draft.items}
          hasOrderContext={!!workspace.draft.organizationGuid && !!workspace.draft.counterpartyGuid}
          hasPriceType={!!workspace.draft.priceTypeGuid}
          hasWarehouse={!!workspace.draft.warehouseGuid}
          onPressProduct={handleProductPickerPress}
          onLongPressProduct={handleProductPickerLongPress}
          onChangeQuantity={workspace.changePickerQuantity}
          mutationLocked={!!previewItems || workspace.readOnly || workspace.mutationLocked}
          onOpenImages={openProductGallery}
          onScroll={handlePickerScroll}
          onMomentumScrollEnd={handlePickerScroll}
          onLayout={handlePickerListLayout}
          onContentSizeChange={handlePickerContentSizeChange}
          onEndReached={handlePickerEndReached}
          onScrollBeginDrag={suppressPickerAutoFocus}
          selectedCount={selectedProducts.size}
          transferringSelection={transferringSelection === selection}
          onTransfer={transferSelectedProducts}
          onClearSelection={clearPickerProductSelection}
        />
      ) : pickerKind ? (
        <View style={styles.referenceOverlay} accessibilityViewIsModal={!sidePicker}
          pointerEvents={sidePicker ? 'box-none' : 'auto'}>
          <Animated.View testID="order-reference-pane" style={sidePicker ? [styles.referencePane, {
            backgroundColor: listColors.background, borderRightColor: listColors.line,
            width: frameWidth - formWidth, left: frameMargin, opacity: paneProgress,
            transform: [{ translateX: paneProgress.interpolate({ inputRange: [0, 1], outputRange: [-frameWidth * 0.16, 0] }) }],
            top: height - editorTopPadding - safeBottom >= 240 ? editorTopPadding - 4 : safeTop,
          }] : StyleSheet.absoluteFill}>
            {isCounterpartyPicker ? (
              <CounterpartyPicker sidePane={sidePicker} organizationGuid={workspace.draft.organizationGuid || undefined} topInset={sidePicker ? 0 : safeTop} bottomInset={safeBottom} selectedGuid={selectedPickerGuid}
                addressGuid={workspace.draft.deliveryAddressGuid} search={workspace.searchCounterparties}
                active={screenFocused && !routeLeaving} online={workspace.online}
                userId={Number(workspace.offlineUserId) || undefined}
                managerOnly={counterpartyManagerOnly} toggleManagerOnly={toggleManagerOnly}
                searchInputRef={pickerSearchInputRef} onClose={requestClosePicker} onSelect={selectPickerItem} />
            ) : (
              <SearchPickerScreen<any>
                visible={!!pickerKind}
                sidePane={sidePicker}
                pickerKey={pickerKind || 'reference'}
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
                autoFocus={!wideOrders && pickerShouldAutofocusSearch(pickerKind) && !pickerMissingOrderContext}
                searchLoading={pickerSearchLoading}
                filters={pickerKind === 'deliveryAddress' && addressFlags.allowAddressHide && canDraftAddress ? [{
                  key: 'hidden', label: 'Скрытые', icon: 'eye-off-outline', selectedIcon: 'eye-outline', accessibilityLabel: 'Показать скрытые адреса',
                  selected: showHidden, onPress: () => setShowHidden(value => !value),
                }] : undefined}
                data={visiblePickerItems}
                extraData={`${pickerKind}:${pickupSelected}:${selectedPickerGuid || ''}:${addressActionBusy}:${workspace.online}`}
                keyExtractor={(item, index) => String(item?.__warehouseGroupKey || item?.guid || item?.id || item?.name || item?.fullAddress || `${pickerKind}-${index}`)}
                renderItem={renderReferencePickerItem}
                listRef={pickerListRef}
                contentContainerStyle={styles.pickerListContent}
                ListHeaderComponent={referencePickerHeader}
                ListEmptyComponent={referencePickerEmpty}
                ListFooterComponent={referencePickerFooter}
                footer={pickerKind === 'deliveryAddress' && !pickerMissingOrderContext && (
                  addressSelectionNotice?.scope === addressScope || addressOperation.message || addressOperation.pending
                  || canAddAddress
                ) ? (
                  <View style={styles.pickerAddressFooter}>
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
                    {canAddAddress && (
                      <AppListPanelActionButton text="Добавить адрес" disabled={addressActionBusy} onPress={() => openAddressEditor(null)} />
                    )}
                  </View>
                ) : null}
                onScroll={handlePickerScroll}
                onMomentumScrollEnd={handlePickerScroll}
                onLayout={handlePickerListLayout}
                onContentSizeChange={handlePickerContentSizeChange}
                onScrollBeginDrag={suppressPickerAutoFocus}
                onEndReached={handlePickerEndReached}
                listProps={{ nestedScrollEnabled: true }}
              />
            )}
          </Animated.View>
        </View>
      ) : null}

      {pickerKind === 'deliveryAddress' && addressEditor?.scope === addressScope && addressEditor.commentOnly && addressEditor.address && addressFlags.allowAddressComment ? (
        <DeliveryAddressCommentSheet key={addressScope + deliveryAddressIdentity(addressEditor.address)} styles={styles}
          address={addressEditor.address} userId={workspace.offlineUserId} customer={addressCustomer} online={workspace.online}
          operation={addressOperation} onClose={() => setAddressEditor(null)} />
      ) : null}
      {pickerKind === 'deliveryAddress' && addressEditor?.scope === addressScope && !addressEditor.commentOnly &&
       (addressEditor.address ? addressFlags.allowAddressEdit : addressFlags.allowAddressCreate) ? (
        <DeliveryAddressEditor
          sidePanel={guidedOrder}
          key={`${addressScope}:${deliveryAddressIdentity(addressEditor.address) || 'new'}`}
          userId={workspace.offlineUserId}
          counterpartyGuid={workspace.draft.counterpartyGuid}
          existing={addressEditor.address}
          online={workspace.online}
          operation={addressOperation}
          onCoordinatesSaved={applyAddressCoordinates}
          onClose={() => setAddressEditor(null)}
        />
      ) : null}

      {invoicePickerOpen ? <PickerBottomSheet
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
      </PickerBottomSheet> : null}

      <SheetModal styles={styles} visible={inspectorOpen} onClose={() => setInspectorOpen(false)} title="Инспектор">
        <Text style={styles.orderMeta}>Revision: {workspace.draft.revision || '—'}</Text>
        <Text style={styles.orderMeta}>Статус: {workspace.selectedOrder ? getOrderDisplayStatusLabelWithQueue(workspace.selectedOrder) : '—'}</Text>
        <Text style={styles.orderMeta}>Sync state: {workspace.syncLabels[workspace.selectedOrder?.syncState || ''] || workspace.selectedOrder?.syncState || '—'}</Text>
        <Text style={styles.orderMeta}>Документ 1С: {workspace.selectedOrder?.number1c || 'Еще не создан'}</Text>
        {workspace.selectedOrder?.queuedAt ? <Text style={styles.orderMeta}>Поставлен в очередь: {formatDateTime(workspace.selectedOrder.queuedAt)}</Text> : null}
        {workspace.selectedOrder?.exportAttempts ? <Text style={styles.orderMeta}>Попыток отправки: {workspace.selectedOrder.exportAttempts}</Text> : null}
        {persistedOrderSubmissionError(workspace.selectedOrder)
          ? <Text style={styles.orderMeta}>{normalizeClientOrderUserErrorMessage(persistedOrderSubmissionError(workspace.selectedOrder))}</Text>
          : null}
      </SheetModal>
      <SheetModal styles={styles} visible={draftHistoryOpen && hasDraftHistory && mode === 'editor'} onClose={() => setDraftHistoryOpen(false)} title="Неотправленные правки">
        <ScrollView style={{maxHeight: 420}}>
          {workspace.archivedDrafts?.map((order: ClientOrder, index: number) => (
            <View key={`${order.clientRevision}-${order.updatedAt}-${index}`} style={{paddingVertical: 8, gap: 6}}>
              <Text style={styles.documentTopTitle}>{formatMoney(order.totalAmount || 0, order.currency)}</Text>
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
      {referenceOpen ? <PickerBottomSheet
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
      </PickerBottomSheet> : null}

      {pendingProductItem || editingItem ? <ProductLineEditorSheet
        bottomInset={safeBottom}
        key={(pendingProductItem || editingItem)?.key}
        pendingLineInput={pendingLineInput}
        styles={styles}
        visible
        topOffset={Math.max(topInset + 6, Math.round(height * 0.3))}
        item={pendingProductItem || editingItem}
        rowNumber={pendingProductItem ? workspace.draft.items.length + 1 : editingItemIndex >= 0 ? editingItemIndex + 1 : 0}
        workspace={productEditorWorkspace}
        allowZeroQuantity={!!pendingProductItem}
        metadataLoading={!!editingItemKey && metadataLoadingItemKeys.has(editingItemKey)}
        onClose={() => {
          setPendingProductItem(null);
          setEditingItemKey(null);
        }}
        onOpenImages={openProductGallery}
      /> : null}

      {productGallery ? <ProductImageGalleryModal
        gallery={productGallery}
        onClose={() => setProductGallery(null)}
      /> : null}

      {ordersCatalogOpen ? (
        <OrdersListCatalog onClose={() => setDesignTestUserId(null)} />
      ) : null}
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
  const colors=useAppSurfaceTheme();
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
  return <View testID="client-order-readonly-view" style={{flex:1,marginTop:contentTopInset,backgroundColor:colors.background}}>
    <View style={{paddingHorizontal:APP_TOOLBAR_LAYOUT.inset,paddingTop:8,gap:8}}>
      {order.date1c ? <Text selectable style={{fontSize:12,color:colors.muted}}>{formatDateTime(order.date1c)}</Text> : null}
      <OrderDocumentSegmentedTrack accessibilityRole="tablist" count={2} selectedIndex={section==='items'?1:0}>
        {(['header','items'] as const).map(key=><Pressable key={key} accessibilityRole="tab" accessibilityState={{selected:section===key}}
          onPress={()=>changeSection(key)} style={styles.flatSegmentedOption}>
          <Text numberOfLines={1} style={[styles.flatSegmentedOptionText,{color:section===key?colors.accentText:colors.muted}]}>{key==='header'?'Шапка':`Товары (${draft.items.length})`}</Text>
        </Pressable>)}
      </OrderDocumentSegmentedTrack>
    </View>
    {(order.sourceTruncated||order.commentTruncated)?<Text testID="client-order-source-truncated" style={{paddingHorizontal:16,paddingTop:8,color:colors.muted}}>{order.readOnlyReason||(order.commentTruncated?'Комментарий сокращён.':'Показана часть строк заказа.')}</Text>:null}
    {section==='header'?<ScrollComponent testID="client-order-readonly-header" style={{flex:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,paddingBottom:32}}
      contentOffset={{x:0,y:Math.max(0,scrollOffset)}} onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false}>
      <HeaderSection horizontalInset={16} workspace={workspace} comment={draft.comment} pickerVisible={false} openPicker={noop} openDetails={noop} onCommentFocus={noop} onResetHeaderPriceType={noop}
        onDownloadInvoice={noop} onShareInvoice={noop} onRequestInvoice={noop} invoiceDownloadBusy={false} invoiceShareBusy={false} invoiceRequesting={false} invoiceRequestPending={false} readOnlyPresentation />
    </ScrollComponent>:<ItemsSection listRef={listRef} ListComponent={ListComponent}
      listScrollProps={{testID:'client-order-readonly-items',contentOffset:{x:0,y:Math.max(0,scrollOffset)},onScroll,scrollEventThrottle:16,showsVerticalScrollIndicator:false}}
      contentContainerStyle={{padding:16,paddingBottom:32}} filteredItems={draft.items}
      generalDiscountPercent={draft.generalDiscountPercent} currency={draft.currency} readOnly mutationLocked itemMessages={{}} itemWarnings={{}}
      onEditItem={noop} onRemoveItem={noop} onOpenImages={noop}/>}
    <View style={{paddingHorizontal:16,paddingVertical:12,borderTopWidth:StyleSheet.hairlineWidth,borderColor:colors.line}}>
      <Text style={{fontSize:16,fontWeight:'600',color:colors.text}}>Итого: {formatMoney(order.totalAmount,currency)}</Text>
    </View>
  </View>;
}

type HeaderFieldsProps = {
  wide?: boolean;
  activePicker?: PickerKind | null;
  readOnlyPresentation?: boolean;
  workspace: any;
  openPicker: (kind: PickerKind, lineKey?: string) => void;
  openDetails: (kind: ClientOrderReferenceKind, guid?: string | null) => void;
  onResetHeaderPriceType: () => void;
  onDownloadInvoice: () => void;
  onShareInvoice: () => void;
  onRequestInvoice: () => void;
  invoiceDownloadBusy: boolean;
  invoiceShareBusy: boolean;
  invoiceRequesting: boolean;
  invoiceRequestPending: boolean;
};

// Deliver edits directly to the input without invalidating the memoized reference fields.
const HeaderCommentSlot = React.createContext<React.ReactNode>(null);
const HeaderSection = React.memo(function HeaderSection({
  horizontalInset, comment, pickerVisible, onCommentFocus, ...fields
}: HeaderFieldsProps & {
  horizontalInset: number;
  comment: string;
  pickerVisible: boolean;
  onCommentFocus: (targetOrEvent: any) => void;
}) {
  // Keep the gutter inside each row so its press surface reaches both edges.
  const fieldStyle = React.useMemo(() => [styles.flatField, { paddingHorizontal: horizontalInset }], [horizontalInset]);
  const { workspace, wide } = fields;
  const { patchDraft } = workspace;
  const readOnly = !!workspace.readOnly || !!workspace.mutationLocked;
  const commentInput = React.useMemo(() => (
    <HeaderCommentField fieldStyle={fieldStyle} comment={comment || ''} patchDraft={patchDraft}
      readOnly={readOnly} pickerVisible={pickerVisible} onCommentFocus={onCommentFocus} />
  ), [fieldStyle, comment, patchDraft, readOnly, pickerVisible, onCommentFocus]);
  return <View style={[styles.cardStack, !wide && { marginHorizontal: -horizontalInset }]}>
    <HeaderCommentSlot.Provider value={commentInput}>
      <HeaderFields {...fields} fieldStyle={fieldStyle} />
    </HeaderCommentSlot.Provider>
  </View>;
});

// The native input and its focus timer update independently of the selectors.
const HeaderFields = React.memo(function HeaderFields({
  activePicker, fieldStyle,
  workspace,
  openPicker,
  openDetails,
  onResetHeaderPriceType,
  onDownloadInvoice,
  onShareInvoice,
  onRequestInvoice,
  invoiceDownloadBusy,
  invoiceShareBusy,
  invoiceRequesting,
  invoiceRequestPending,
  readOnlyPresentation = false,
}: HeaderFieldsProps & { fieldStyle: StyleProp<ViewStyle> }) {
  const today = React.useMemo(() => {
    const next = new Date();
    next.setHours(0, 0, 0, 0);
    return next;
  }, []);
  const maxDate = React.useMemo(orderMaxDate, []);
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
  const { patchDraft, measureChoice } = workspace;
  const changePaymentForm = React.useCallback((value: string | null) => {
    measureChoice?.('payment');
    patchDraft({ paymentForm: value });
  }, [patchDraft, measureChoice]);
  const changeDeliveryMethod = React.useCallback((value: string | null) => {
    measureChoice?.('delivery');
    patchDraft({ deliveryMethod: value });
  }, [patchDraft, measureChoice]);
  const checking = workspace.loadingDefaults || Object.values(workspace.documentHeaderLoadingState).some(Boolean);
  const logistics = <>
      <FlatDocumentField fieldStyle={fieldStyle} label="Склад" value={workspace.selections.warehouse?.name || 'Выбрать'} icon="warehouse" selected={activePicker === 'warehouse'} onPress={() => openPicker('warehouse')} disabled={readOnly || missingOrderContext} invalid={showDependentRequiredErrors && !hasWarehouseValue} loading={workspace.documentHeaderLoadingState.warehouse} onDetails={() => openDetails('warehouse', workspace.draft.warehouseGuid || workspace.selections.warehouse?.guid)} />
      {getClientOrderDeliveryType(workspace.draft.deliveryMethod) !== 'pickup' && (
        <FlatDocumentField fieldStyle={fieldStyle} label="Адрес доставки" value={workspace.selections.deliveryAddress?.fullAddress || workspace.selections.deliveryAddress?.name || 'Выбрать'} helperText={deliveryAddressComment} icon="map-marker-outline" selected={activePicker === 'deliveryAddress'} onPress={() => openPicker('deliveryAddress')} disabled={readOnly || missingOrderContext} invalid={showDependentRequiredErrors && !hasDeliveryAddressValue} loading={workspace.documentHeaderLoadingState.deliveryAddress} onDetails={() => openDetails('delivery-address', workspace.draft.deliveryAddressGuid || workspace.selections.deliveryAddress?.guid)} />
      )}
  </>;
  return <FieldLoadingGroup active={!!checking}>
        <FlatDocumentField fieldStyle={fieldStyle} label="Организация" value={workspace.selections.organization?.name || 'Выбрать'} icon="office-building-outline" selected={activePicker === 'organization'} onPress={() => openPicker('organization')} disabled={readOnly} invalid={showRequiredErrors && !hasOrganizationValue} loading={workspace.documentHeaderLoadingState.organization} onDetails={() => openDetails('organization', workspace.draft.organizationGuid || workspace.selections.organization?.guid)} />
        <FlatDocumentField fieldStyle={fieldStyle} label="Контрагент" value={workspace.selections.counterparty?.name || 'Выбрать'} labelBadgeText={showCounterpartyDebt ? 'долг' : null} icon="account-outline" selected={activePicker === 'counterparty'} onPress={() => openPicker('counterparty')} disabled={readOnly} invalid={(showRequiredErrors && !hasCounterpartyValue) || showCounterpartyDebt} loading={workspace.documentHeaderLoadingState.counterparty} detailsVisible={hasCounterpartyValue && !readOnlyPresentation} onDetails={() => openDetails('counterparty', workspace.draft.counterpartyGuid || workspace.selections.counterparty?.guid)} />
        <FlatDocumentField fieldStyle={fieldStyle} label="Соглашение" value={workspace.selections.agreement?.name || 'Выбрать'} icon="file-document-outline" selected={activePicker === 'agreement'} onPress={() => openPicker('agreement')} disabled={readOnly || missingOrderContext} invalid={showDependentRequiredErrors && !hasAgreementValue} loading={workspace.documentHeaderLoadingState.agreement} onDetails={() => openDetails('agreement', workspace.draft.agreementGuid || workspace.selections.agreement?.guid)} />
        <FlatDocumentField fieldStyle={fieldStyle} label="Договор" value={workspace.selections.contract?.name || workspace.selections.contract?.number || 'Выбрать'} icon="file-sign" selected={activePicker === 'contract'} onPress={() => openPicker('contract')} disabled={readOnly || missingOrderContext} invalid={showDependentRequiredErrors && !hasContractValue} loading={workspace.documentHeaderLoadingState.contract} onDetails={() => openDetails('contract', workspace.draft.contractGuid || workspace.selections.contract?.guid)} />
        <FlatDocumentField
          fieldStyle={fieldStyle}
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
          fieldStyle={fieldStyle}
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
        <MemoFlatSegmentedField
          fieldStyle={fieldStyle}
          label="Форма оплаты"
          value={workspace.draft.paymentForm}
          choices={PAYMENT_FORM_CHOICES}
          icon="cash-multiple"
          disabled={readOnly || missingOrderContext}
          loading={workspace.documentHeaderLoadingState.paymentForm}
          onChange={changePaymentForm}
        />
        <MemoFlatSegmentedField
          fieldStyle={fieldStyle}
          label="Способ доставки"
          invalid={showRequiredErrors && !workspace.draft.deliveryMethod?.trim()}
          value={workspace.draft.deliveryMethod}
          choices={DELIVERY_METHOD_CHOICES}
          icon="truck-delivery-outline"
          disabled={readOnly || missingOrderContext}
          loading={workspace.documentHeaderLoadingState.deliveryMethod}
          onChange={changeDeliveryMethod}
        />
        {logistics}
        <FlatDateField
          fieldStyle={fieldStyle}
          label="Дата отгрузки"
          value={workspace.draft.deliveryDate || undefined}
          disabled={readOnly}
          loading={workspace.documentHeaderLoadingState.deliveryDate}
          invalid={showRequiredErrors && !workspace.draft.deliveryDate && !workspace.documentHeaderLoadingState.deliveryDate}
          minDate={today}
          maxDate={maxDate}
          onChange={(iso) => workspace.patchDraft({ deliveryDate: iso })}
        />
        <HeaderCommentSlot.Consumer>{input => input}</HeaderCommentSlot.Consumer>
  </FieldLoadingGroup>;
});

const HeaderCommentField = React.memo(function HeaderCommentField({
  fieldStyle, comment, patchDraft, readOnly, pickerVisible, onCommentFocus,
}: {
  fieldStyle: StyleProp<ViewStyle>;
  comment: string;
  patchDraft: (patch: { comment: string }) => void;
  readOnly: boolean;
  pickerVisible: boolean;
  onCommentFocus: (targetOrEvent: any) => void;
}) {
  const colors = useAppSurfaceTheme();
  const [commentFocusReleaseBlocked, setCommentFocusReleaseBlocked] = React.useState(false);
  const commentTargetRef = React.useRef<number | null>(null);
  const commentInputRef = React.useRef<TextInput>(null);
  const commentFocusBlocked = pickerVisible || commentFocusReleaseBlocked;
  React.useEffect(() => {
    if (pickerVisible) {
      setCommentFocusReleaseBlocked(true);
      commentTargetRef.current = null;
      commentInputRef.current?.blur?.();
      return undefined;
    }
    if (!commentFocusReleaseBlocked) return undefined;
    const timer = setTimeout(() => setCommentFocusReleaseBlocked(false), 450);
    return () => clearTimeout(timer);
  }, [commentFocusReleaseBlocked, pickerVisible]);

  return (
    <View testID="client-order-comment-field" style={[fieldStyle, { borderBottomColor: colors.line }]}>
      <View style={styles.flatFieldIcon}>
        <MaterialCommunityIcons name="comment-text-outline" size={20} color={colors.muted} />
      </View>
      <View style={styles.flatFieldTextWrap}>
        <Text style={[styles.flatFieldLabel, { color: colors.muted }]}>Комментарий</Text>
        {readOnly ? (
          <NativeText selectable={!!comment} style={[styles.flatCommentText, { color: comment ? colors.text : colors.muted }]}>
            {comment || '—'}
          </NativeText>
        ) : (
          <View onLayout={() => {
            if (commentTargetRef.current !== null) onCommentFocus(commentTargetRef.current);
          }}>
            {/* Let the text determine the height independently of the native input viewport. */}
            <NativeText accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
              numberOfLines={4} textBreakStrategy="simple" style={[styles.flatCommentText, styles.flatCommentMeasure]}>{`${comment}\u200B`}</NativeText>
            <TextInput
              ref={commentInputRef}
              accessibilityLabel="Комментарий"
              placeholder="Добавить"
              placeholderTextColor={colors.muted}
              value={comment}
              multiline
              textBreakStrategy="simple"
              underlineColorAndroid="transparent"
              editable={!commentFocusBlocked}
              onChangeText={(value) => patchDraft({ comment: value })}
              onFocus={(event) => {
                if (commentFocusBlocked) {
                  commentInputRef.current?.blur();
                  Keyboard.dismiss();
                  return;
                }
                commentTargetRef.current = event.nativeEvent.target;
                onCommentFocus(event.nativeEvent.target);
              }}
              onBlur={() => { commentTargetRef.current = null; }}
              style={[styles.flatCommentText, styles.flatCommentInput, { color: colors.text }]}
            />
          </View>
        )}
      </View>
    </View>
  );
});

const FieldPulse = React.createContext<Animated.Value | number>(0.6);

function FieldLoadingGroup({active, children}: React.PropsWithChildren<{active: boolean}>) {
  const reduced = useHelpReducedMotion();
  const [opacity] = React.useState(() => new Animated.Value(0.55));
  React.useEffect(() => {
    if (!active || reduced) return;
    const fade = (toValue: number) => Animated.timing(opacity, {
      toValue, duration: 760, useNativeDriver: Platform.OS !== 'web', isInteraction: false,
    });
    const animation = Animated.loop(Animated.sequence([fade(0.92), fade(0.55)]));
    const timer = setTimeout(() => animation.start(), 180);
    return () => {
      clearTimeout(timer);
      animation.stop();
      opacity.setValue(0.55);
    };
  }, [active, reduced, opacity]);
  return <FieldPulse.Provider value={reduced ? 0.75 : opacity}>{children}</FieldPulse.Provider>;
}

function FieldLoader({label, kind = 'hint'}: {label:string; kind?: 'hint' | 'value' | 'switch'}) {
  const colors = useAppSurfaceTheme();
  const opacity = React.useContext(FieldPulse);
  const width = label === 'Договор' || label === 'Дата отгрузки' ? '32%'
    : label === 'Вид цены' ? '44%' : '64%';
  return (
    <Animated.View accessible accessibilityRole="progressbar" accessibilityLabel={`Загрузка: ${label}`}
      pointerEvents="none" style={[{opacity}, kind === 'value' && styles.fieldLoadingValue]}>
      {kind === 'hint' ? (
        <View style={[styles.fieldLoadingHint, {backgroundColor: colors.accentText}]} />
      ) : kind === 'switch' ? (
        <View style={[styles.fieldLoadingSwitch, {backgroundColor: colors.line}]} />
      ) : (
        <View style={[styles.fieldLoadingBar, {width, backgroundColor: colors.line}]} />
      )}
    </Animated.View>
  );
}

function orderMaxDate() {
  const next = new Date();
  next.setMonth(next.getMonth() + 2);
  return next;
}

function FlatDateField({
  fieldStyle,
  label,
  value,
  disabled,
  invalid,
  loading,
  minDate,
  maxDate,
  onChange,
}: {
  fieldStyle: StyleProp<ViewStyle>;
  label: string;
  value?: string;
  disabled?: boolean;
  invalid?: boolean;
  loading?: boolean;
  minDate?: Date;
  maxDate?: Date;
  onChange: (iso: string) => void;
}) {
  const colors = useAppSurfaceTheme();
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
          accessibilityLabel={displayValue ? `${label}: ${displayValue}` : label}
          disabled={disabled}
          onPress={open}
          style={({ pressed }) => [fieldStyle, {
            borderBottomColor: invalid ? colors.danger : colors.line,
            backgroundColor: pressed && !disabled ? colors.soft : 'transparent',
          }]}
        >
          <View style={styles.flatFieldIcon}>
            <MaterialCommunityIcons name="calendar-month-outline" size={20} color={invalid ? colors.danger : colors.muted} />
          </View>
          <View style={styles.flatFieldTextWrap}>
            <View style={styles.flatFieldLabelRow}>
              <Text style={[styles.flatFieldLabel, { color: colors.muted }]}>{label}</Text>
              {loading && !!displayValue ? <FieldLoader label={label} /> : null}
            </View>
            {loading && !displayValue ? <FieldLoader label={label} kind="value" /> :
              <Text style={[styles.flatFieldValue, { color: disabled ? colors.muted : colors.text }]} numberOfLines={1}>{displayValue || 'Выбрать'}</Text>}
          </View>
        </Pressable>
      )}
    />
  );
}

function FlatDocumentField({
  selected = false,
  fieldStyle,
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
}: {
  fieldStyle: StyleProp<ViewStyle>;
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
  selected?: boolean;
  labelBadgeText?: string | null;
}) {
  const colors = useAppSurfaceTheme();
  const placeholder = loading && (!value || value === 'Выбрать');
  const showDetailsAction = Boolean(detailsVisible && onDetails);
  const valueColor = danger || labelBadgeText ? colors.danger : disabled ? colors.muted : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: loading }}
      disabled={disabled && !showDetailsAction}
      onPress={() => {
        if (!disabled) onPress();
      }}
      style={({ pressed }) => [fieldStyle, {
        borderBottomColor: invalid ? colors.danger : colors.line,
        backgroundColor: selected || (pressed && !disabled) ? colors.soft : 'transparent',
      }]}
    >
      <View style={styles.flatFieldIcon}>
        <MaterialCommunityIcons name={icon} size={20} color={invalid ? colors.danger : colors.muted} />
      </View>
      <View style={styles.flatFieldTextWrap}>
        <View style={styles.flatFieldLabelRow}>
          <Text style={[styles.flatFieldLabel, { color: colors.muted }]}>{label}</Text>
          {loading && !placeholder ? <FieldLoader label={label} /> : null}
          {labelBadgeText ? <Text style={[styles.flatFieldLabelDebtBadge, { color: colors.danger }]}>{labelBadgeText}</Text> : null}
        </View>
        {placeholder ? <FieldLoader label={label} kind="value" /> :
          <Text style={[styles.flatFieldValue, { color: valueColor }]} numberOfLines={2}>{value}</Text>}
        {helperText ? (
          <Text style={[styles.flatFieldHelper, { color: colors.muted }]} numberOfLines={2}>
            {helperText}
          </Text>
        ) : null}
      </View>
      {onReset || showDetailsAction ? (
        <View style={styles.flatFieldActions}>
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
              style={({ pressed }) => [styles.flatFieldAction, { backgroundColor: colors.panel }, pressed && !disabled && styles.flatPressed]}
            >
              <MaterialCommunityIcons name={resetIcon || 'refresh'} size={18} color={disabled ? colors.muted : colors.accentText} />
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
              style={({ pressed }) => [styles.flatFieldAction, { backgroundColor: colors.panel }, pressed && styles.flatPressed]}
            >
              <MaterialCommunityIcons name="magnify" size={19} color={colors.accentText} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}

function FlatSegmentedField({
  fieldStyle,
  label,
  value,
  choices,
  icon,
  invalid,
  disabled,
  loading,
  onChange,
}: {
  fieldStyle: StyleProp<ViewStyle>;
  label: string;
  value?: string | null;
  choices: SegmentedChoice[];
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  invalid?: boolean;
  disabled?: boolean;
  loading?: boolean;
  onChange: (value: string | null) => void;
}) {
  const colors = useAppSurfaceTheme();
  const unsupported = unsupportedChoiceValue(choices, value);
  const selectedIndex = unsupported ? -1 : choices.findIndex(choice => choiceKey(choice.value) === choiceKey(value));

  return (
    <View style={[fieldStyle, styles.flatSegmentedField, { borderBottomColor: invalid ? colors.danger : colors.line }]}>
      <View style={styles.flatFieldIcon}>
        <MaterialCommunityIcons name={icon} size={20} color={invalid ? colors.danger : colors.muted} />
      </View>
      <View style={styles.flatSegmentedContent}>
        <View style={styles.flatFieldLabelRow}>
          <Text style={[styles.flatFieldLabel, { color: invalid ? colors.danger : colors.muted }]}>{label}</Text>
          {loading ? <FieldLoader label={label} /> : null}
        </View>
        <OrderDocumentSegmentedTrack accessibilityRole="radiogroup" accessibilityLabel={label} count={choices.length}
          selectedIndex={selectedIndex} disabled={disabled}>
          {choices.map((choice, index) => {
            const selected = index === selectedIndex;
            return (
              <Pressable
                key={choiceKey(choice.value) || '__default__'}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected, disabled }}
                disabled={disabled}
                onPress={() => onChange(choice.value)}
                style={({ pressed }) => [
                  styles.flatSegmentedOption,
                  pressed && !disabled && styles.flatPressed,
                ]}
              >
                <Text style={[styles.flatSegmentedOptionText, {
                  color: !disabled && selected ? colors.accentText : colors.muted,
                }]} numberOfLines={1}>
                  {choice.label}
                </Text>
              </Pressable>
            );
          })}
        </OrderDocumentSegmentedTrack>
        {unsupported ? <Text style={[styles.flatFieldHelper, { color: colors.muted }]} numberOfLines={2}>Текущее из 1С: {unsupported}</Text> : null}
      </View>
    </View>
  );
}

const MemoFlatSegmentedField = React.memo(FlatSegmentedField);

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
}) {
  const colors = useAppSurfaceTheme();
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
      theme={{ colors: { onSurface: colors.text, onSurfaceVariant: colors.muted } }}
      anchor={(
        <HelpIcon name={actionsMenuOpen ? 'close-outline' : 'ellipsis-horizontal'}
          label={actionsMenuOpen ? 'Закрыть действия с заказом' : 'Действия с заказом'}
          color={colors.text} size={22} style={{ backgroundColor: colors.panel }}
          active={actionsMenuOpen} onPress={() => setActionsMenuOpen(!actionsMenuOpen)} />
      )}
      contentStyle={[styles.documentMenu, { backgroundColor: colors.elevated, borderColor: colors.line }]}
    >
      {!hideSave ? (
        <Menu.Item leadingIcon="content-save-outline" title={workspace.saving ? 'Сохраняю...' : 'Сохранить'} onPress={saveDraftFromMenu} disabled={!workspace.canSaveOrder || !workspace.validation.canSave} />
      ) : null}
      {onOpenDraftHistory ? <Menu.Item leadingIcon="history" title="Неотправленные правки" onPress={onOpenDraftHistory} /> : null}
      <Menu.Item leadingIcon="cloud-upload-outline" title={workspace.submitting ? 'Отправляю...' : 'Отправить в 1С'} onPress={submitFromMenu} disabled={workspace.readOnly || workspace.mutationLocked || !workspace.canSubmitOrder} />
      <Menu.Item leadingIcon="link-variant" title="Поделиться с клиентом" onPress={onShareOrder} disabled={workspace.mutationLocked} />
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
  statusOrder,
  online,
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
  statusOrder: ClientOrder | null;
  online: boolean;
  visible: boolean;
  onOpen: () => void;
  onClose: () => void;
}) {
  const colors = useAppSurfaceTheme();
  if (loading) {
    return (
      <View style={styles.documentTopTitleRow} accessible accessibilityRole="progressbar"
        accessibilityLabel="Загрузка документа" accessibilityState={{ busy: true }}>
        <View style={[styles.documentTopStatusSkeleton, { backgroundColor: colors.panel }]} />
        <View style={[styles.documentTopNumberSkeleton, { backgroundColor: colors.line }]} />
      </View>
    );
  }

  return (
    <View style={styles.documentTopTitleRow}>
      <MobileOrderStatus order={statusOrder} online={online} visible={visible} onOpen={onOpen} onClose={onClose} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${documentNumber}. Поделиться с клиентом`}
        accessibilityState={{ busy: copyingLink, disabled: copyLinkDisabled || copyingLink }}
        disabled={copyLinkDisabled || copyingLink}
        onPress={onCopyLink}
        style={({ pressed }) => [styles.documentTopTitleButton, pressed && styles.flatPressed]}
      >
        <Text style={[styles.documentTopTitle, { color: colors.text }]} numberOfLines={1} ellipsizeMode="tail">{documentNumber}</Text>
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
          {reviewLabel}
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

function DocumentBottomBar({
  styles,
  workspace,
  section,
  pagerProgress,
  safeBottom,
  layout,
  wide = false,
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
  const saveDisabled = !workspace.canSaveOrder || busy || !workspace.validation.canSave;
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
            <AppListPanelActionButton text="Подбор товаров" onPress={onAddProduct} />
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

export const ItemsSection = React.memo(function ItemsSection({
  listRef,
  ListComponent,
  listScrollProps,
  onVisibleItems,
  contentContainerStyle,
  filteredItems,
  generalDiscountPercent,
  currency,
  readOnly,
  mutationLocked,
  pendingItemPriceKeys,
  pendingItemMetadataKeys,
  itemMessages,
  itemWarnings,
  onEditItem,
  onRemoveItem,
  onOpenImages,
}: {
  listRef: React.RefObject<any>;
  ListComponent?: React.ComponentType<FlatListProps<any>>;
  onVisibleItems?: (rows: DraftItem[]) => void;
  listScrollProps?: Pick<FlatListProps<any>, 'testID' | 'contentOffset' | 'onScroll' | 'scrollEventThrottle'
    | 'showsVerticalScrollIndicator' | 'ListHeaderComponent' | 'contentInsetAdjustmentBehavior'
    | 'automaticallyAdjustContentInsets' | 'automaticallyAdjustsScrollIndicatorInsets' | 'scrollIndicatorInsets'>;
  contentContainerStyle: StyleProp<ViewStyle>;
  filteredItems: any[];
  generalDiscountPercent: any;
  currency: string;
  readOnly: boolean;
  mutationLocked: boolean;
  pendingItemPriceKeys?: ReadonlySet<string>;
  pendingItemMetadataKeys?: ReadonlySet<string>;
  itemMessages: Record<string, string[]>;
  itemWarnings: Record<string, string[]>;
  onEditItem: (key: string) => void;
  onRemoveItem: (key: string) => void;
  onOpenImages: (item: any) => void;
}) {
  // FlatList requires a stable viewability callback. Keep the last viewport
  // when the pager pre-mounts a hidden tab, but load it only once visible.
  const visibleIndices = React.useRef<number[]>([]);
  const currentItems = React.useRef(filteredItems);
  const visibleHandler = React.useRef(onVisibleItems);
  const visibleTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const scheduleVisible = React.useCallback(() => {
    if (visibleTimer.current) clearTimeout(visibleTimer.current);
    if (visibleHandler.current) visibleTimer.current = setTimeout(() => {
      visibleHandler.current?.(visibleIndices.current.map(index => currentItems.current[index]).filter(Boolean));
    }, 90);
  }, []);
  const onViewableItemsChanged = React.useCallback<NonNullable<FlatListProps<DraftItem>['onViewableItemsChanged']>>(({viewableItems}) => {
    visibleIndices.current = viewableItems.flatMap(token => token.index == null ? [] : [token.index]);
    scheduleVisible();
  }, [scheduleVisible]);
  React.useLayoutEffect(() => {
    currentItems.current = filteredItems;
    visibleHandler.current = onVisibleItems;
    scheduleVisible();
    return () => clearTimeout(visibleTimer.current);
  }, [onVisibleItems, scheduleVisible, filteredItems]);
  // Scroll padding positions the first item. Each row owns its horizontal
  // frame so the press surface can extend beyond the aligned content.
  const { scrollContentStyle, width, maxWidth, alignSelf, inset } = React.useMemo(() => {
    const { width, maxWidth, alignSelf, padding, paddingHorizontal, paddingVertical, ...scroll } =
      StyleSheet.flatten(contentContainerStyle) ?? {};
    return {
      scrollContentStyle: { paddingVertical: paddingVertical ?? padding, ...scroll },
      width, maxWidth, alignSelf, inset: paddingHorizontal ?? padding,
    };
  }, [contentContainerStyle]);
  // Top inset changes should move the list without re-rendering every product.
  const rowFrame = React.useMemo<ViewStyle>(() => ({
    width: width ?? '100%', maxWidth, alignSelf: alignSelf ?? 'center', paddingHorizontal: inset,
  }), [width, maxWidth, alignSelf, inset]);
  const renderItem = React.useCallback(({ item, index }: { item: any; index: number }) => (
    <LineItemCard
      manualSnapshot={item.manualPrice}
      baseSnapshot={item.basePrice}
      quantitySnapshot={item.quantity}
      item={item}
      index={index}
      frameStyle={rowFrame}
      generalDiscountPercent={generalDiscountPercent}
      currency={currency}
      readOnly={readOnly}
      mutationLocked={mutationLocked}
      pricePending={pendingItemPriceKeys?.has(item.key) === true}
      metadataPending={pendingItemMetadataKeys?.has(item.key) === true}
      lineMessages={itemMessages[item.key] || EMPTY_LINE_MESSAGES}
      lineWarnings={itemWarnings?.[item.key] || EMPTY_LINE_MESSAGES}
      onEditItem={onEditItem}
      onRemoveItem={onRemoveItem}
      onOpenImages={onOpenImages}
    />
  ), [currency, generalDiscountPercent, itemMessages, itemWarnings, pendingItemPriceKeys, pendingItemMetadataKeys, mutationLocked, onEditItem, onOpenImages, onRemoveItem, readOnly, rowFrame]);
  const keyExtractor = React.useCallback((item: any) => String(item.key), []);
  const ListComponentWithRef=(ListComponent??FlatList) as typeof FlatList;

  return (
    <ListComponentWithRef
      {...listScrollProps}
      onViewableItemsChanged={onViewableItemsChanged}
      ref={listRef}
      style={[styles.editorPageScroll, styles.itemsFlatSection]}
      contentContainerStyle={scrollContentStyle}
      ListHeaderComponentStyle={rowFrame}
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

function InvoiceRequestField({
  fieldStyle,
  workspace,
  readOnly,
  onDownload,
  onShare,
  onRequestInvoice,
  downloadBusy,
  shareBusy,
  requestBusy,
  requestPending,
}: {
  fieldStyle: StyleProp<ViewStyle>;
  workspace: any;
  readOnly: boolean;
  onDownload: () => void;
  onShare: () => void;
  onRequestInvoice: () => void;
  downloadBusy: boolean;
  shareBusy: boolean;
  requestBusy: boolean;
  requestPending: boolean;
}) {
  const colors = useAppSurfaceTheme();
  const divider = { borderBottomColor: colors.line };
  const actionSurface = { backgroundColor: colors.panel };
  const selectedOrder = hasClientOrderInvoiceDocument(workspace.selectedOrder)
    ? workspace.selectedOrder as ClientOrder
    : null;
  const committedAutoSend = !!workspace.draft.invoiceRequested;
  const [optimisticAutoSend, setOptimisticAutoSend] = React.useState(committedAutoSend);
  const optimisticAutoSendRef = React.useRef(committedAutoSend);
  const invoices = getDownloadableClientOrderInvoices(selectedOrder);
  const invoiceDownloadAvailable = invoices.length > 0 || !!selectedOrder?.invoiceDownloadAvailable;
  const hasPendingInvoice = requestPending || getClientOrderInvoicePresentation(selectedOrder).pending;
  const hasCounterparty = !!(
    workspace.draft.counterpartyGuid
    || workspace.selections.counterparty?.guid
  );
  const preferenceLoading = hasCounterparty && workspace.loadingDefaults;
  const autoSendDisabled = readOnly || !hasCounterparty || preferenceLoading;

  React.useEffect(() => {
    optimisticAutoSendRef.current = committedAutoSend;
    setOptimisticAutoSend(committedAutoSend);
  }, [committedAutoSend, workspace.draft.clientOrderId, workspace.draft.guid]);

  const toggle = () => {
    if (autoSendDisabled) return;
    const nextValue = !optimisticAutoSendRef.current;
    optimisticAutoSendRef.current = nextValue;
    // Keep the control responsive even when recalculating the full draft is expensive.
    // The draft update (and its later persistence) is deliberately low priority.
    setOptimisticAutoSend(nextValue);
    React.startTransition(() => {
      workspace.patchDraft({ invoiceRequested: nextValue });
    });
  };

  if (invoiceDownloadAvailable) {
    return (
      <View style={[fieldStyle, divider]}>
        <View style={styles.flatFieldIcon}>
          <MaterialCommunityIcons name="file-pdf-box" size={20} color={colors.green} />
        </View>
        <View style={styles.flatFieldTextWrap}>
          <Text style={[styles.flatFieldValue, { color: colors.text }]} numberOfLines={1}>Скачать счёт</Text>
        </View>
        <View style={styles.flatFieldActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Скачать счёт"
            disabled={downloadBusy || shareBusy}
            onPress={onDownload}
            style={({ pressed }) => [styles.flatFieldAction, actionSurface, pressed && !downloadBusy && !shareBusy && styles.flatPressed]}
          >
            {downloadBusy ? (
              <ActivityIndicator size={18} color={colors.accentText} />
            ) : (
              <MaterialCommunityIcons name="download-outline" size={20} color={colors.accentText} />
            )}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Поделиться счётом"
            disabled={downloadBusy || shareBusy}
            onPress={onShare}
            style={({ pressed }) => [styles.flatFieldAction, actionSurface, pressed && !downloadBusy && !shareBusy && styles.flatPressed]}
          >
            {shareBusy ? (
              <ActivityIndicator size={18} color={colors.accentText} />
            ) : (
              <MaterialCommunityIcons name="share-variant-outline" size={20} color={colors.accentText} />
            )}
          </Pressable>
        </View>
      </View>
    );
  }

  if (selectedOrder && workspace.readOnly) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={hasPendingInvoice ? 'Счёт формируется' : 'Запросить счёт'}
        disabled={requestBusy || hasPendingInvoice}
        onPress={onRequestInvoice}
        style={({ pressed }) => [fieldStyle, divider, pressed && !requestBusy && !hasPendingInvoice && { backgroundColor: colors.soft }]}
      >
        <View style={styles.flatFieldIcon}>
          <MaterialCommunityIcons name="file-download-outline" size={20} color={colors.muted} />
        </View>
        <View style={styles.flatFieldTextWrap}>
          <Text style={[styles.flatFieldValue, { color: colors.text }]} numberOfLines={1}>{hasPendingInvoice ? 'Счёт формируется' : 'Запросить счёт'}</Text>
        </View>
        <View style={[styles.flatFieldAction, actionSurface]}>
          {requestBusy || hasPendingInvoice ? (
            <ActivityIndicator size={18} color={colors.accentText} />
          ) : (
            <MaterialCommunityIcons name="cloud-download-outline" size={20} color={colors.accentText} />
          )}
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel="Отправлять счёт автоматически"
      accessibilityState={{ checked: optimisticAutoSend, disabled: autoSendDisabled, busy: preferenceLoading }}
      disabled={autoSendDisabled}
      onPress={toggle}
      style={({ pressed }) => [
        fieldStyle,
        divider,
        pressed && !autoSendDisabled && { backgroundColor: colors.soft },
      ]}
    >
      <View style={styles.flatFieldIcon}>
        <MaterialCommunityIcons name="receipt-text-outline" size={20} color={colors.muted} />
      </View>
      <View style={styles.flatFieldTextWrap}>
        <Text style={[styles.flatFieldValue, { color: autoSendDisabled ? colors.muted : colors.text }]} numberOfLines={2}>
          Отправлять счёт автоматически
        </Text>
      </View>
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.invoiceAutoSendControl}>
        {preferenceLoading ? <FieldLoader label="Отправлять счёт автоматически" kind="switch" /> : (
          <Switch value={optimisticAutoSend} disabled={autoSendDisabled}
            trackColor={{ false: colors.line, true: colors.accentText }}
            thumbColor={autoSendDisabled ? colors.panel : '#FFFFFF'} ios_backgroundColor={colors.line} />
        )}
      </View>
    </Pressable>
  );
}

function equalStringLists(left: string[], right: string[]) {
  return left === right || (
    left.length === right.length
    && left.every((value, index) => value === right[index])
  );
}

function areLineItemCardPropsEqual(previous: any, next: any) {
  return previous.item === next.item
    && previous.manualSnapshot === next.manualSnapshot
    && previous.baseSnapshot === next.baseSnapshot
    && previous.quantitySnapshot === next.quantitySnapshot
    && previous.index === next.index
    && previous.frameStyle === next.frameStyle
    && previous.generalDiscountPercent === next.generalDiscountPercent
    && previous.currency === next.currency
    && previous.readOnly === next.readOnly
    && previous.pricePending === next.pricePending
    && previous.metadataPending === next.metadataPending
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
  frameStyle,
  generalDiscountPercent,
  currency,
  readOnly: documentReadOnly,
  mutationLocked,
  pricePending,
  metadataPending,
  lineMessages,
  lineWarnings,
  onEditItem,
  onRemoveItem,
  onOpenImages,
}: {
  manualSnapshot: DraftItem['manualPrice'];
  baseSnapshot: DraftItem['basePrice'];
  quantitySnapshot: DraftItem['quantity'];
  item: DraftItem & { readOnlyLineAmount?: number };
  index: number;
  frameStyle: ViewStyle;
  generalDiscountPercent: any;
  currency: string;
  readOnly: boolean;
  mutationLocked: boolean;
  pricePending: boolean;
  metadataPending: boolean;
  lineMessages: string[];
  lineWarnings: string[];
  onEditItem: (key: string) => void;
  onRemoveItem: (key: string) => void;
  onOpenImages: (item: any) => void;
}) {
  const colors = useAppSurfaceTheme();
  const effectivePrice = getEffectiveBasePrice(item);
  const manualPrice = hasManualPrice(item);
  const displayedPrice = getDisplayedUnitPriceValue(item);
  const priceUnknown = effectivePrice == null || (pricePending && effectivePrice <= 0 && !manualPrice);
  const hasDocumentAmount = documentReadOnly && typeof item.readOnlyLineAmount === 'number' && Number.isFinite(item.readOnlyLineAmount);
  const lineTotalAmount = hasDocumentAmount
    ? item.readOnlyLineAmount!
    : computeLineTotal(item, generalDiscountPercent);
  const lineTotal = priceUnknown && !hasDocumentAmount ? '—' : formatMoney(lineTotalAmount, currency);
  const lineProfitAvailable = !priceUnknown && canComputeLineProfit(item);
  const lineProfitAmount = lineProfitAvailable
    ? computeLineProfit(item, generalDiscountPercent, lineTotalAmount)
    : 0;
  const lineProfit = formatMoney(lineProfitAmount, currency);
  const lineMarkupPercent = computeLineMarkupPercent(item, generalDiscountPercent, lineTotalAmount);
  const lineProfitFigure = lineProfitAvailable ? formatOrderProfitFigure(lineProfitAmount, currency, lineMarkupPercent) : null;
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
  const handleOpenImages = React.useCallback((uri?: string) => onOpenImages(productWithCachedPhoto(item, uri)), [item, onOpenImages]);
  const mainText = { color: cancelled ? colors.muted : colors.text };
  const secondaryText = { color: colors.muted };
  const hasIssue = !cancelled && (hasErrors || hasWarnings);
  const figuresInset = typeof frameStyle.paddingHorizontal === 'number' ? frameStyle.paddingHorizontal : 0;
  return (
    <Pressable accessibilityRole="button" onPress={handlePress}
      accessibilityHint={priceUnknown && !pricePending && !readOnly ? 'Указать цену' : undefined}
      style={({ pressed }) => ({ backgroundColor: pressed ? colors.soft : hasIssue ? withColorOpacity(colors.danger, 0.07) : 'transparent' })}>
      <View style={frameStyle}>
        <View style={[styles.productPreviewCard, issueText && styles.productPreviewCardWithIssue, { borderBottomColor: colors.line }]}>
          <View style={styles.productPreviewMedia}>
            <ProductThumb
              item={item}
              style={[styles.productPreviewImage, { backgroundColor: colors.panel }]}
              iconSize={34}
              iconColor={readOnly ? colors.muted : colors.accentText}
              onPress={handleOpenImages}
            />
            <View style={[styles.productPreviewIndexBadge, { backgroundColor: colors.panel }]}>
              <Text style={[styles.productPreviewIndex, secondaryText]}>{index + 1}</Text>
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
                style={({ pressed }) => [styles.productPreviewRemoveButton, { backgroundColor: colors.panel }, pressed && styles.flatPressed]}
              >
                <MaterialCommunityIcons name="close" size={15} color={colors.muted} />
              </Pressable>
            ) : null}
            <Text style={[styles.productPreviewTitle, !readOnly && styles.productPreviewTitleWithAction, mainText]} numberOfLines={2}>{item.productName}</Text>
            <View style={styles.productPreviewBottomRow}>
              <View style={styles.productPreviewDetails}>
                <View style={styles.productPreviewMetrics}>
                  <View style={styles.productPreviewMetric}>
                    <MaterialCommunityIcons name="warehouse" size={13} color={colors.muted} />
                    {metadataPending && stockValue === '—'
                      ? <LineMetricSkeleton id="order-item-stock-skeleton" width={38} height={15} />
                      : <Text style={[styles.productPreviewMetricValue, secondaryText]} numberOfLines={1}>{stockValue}</Text>}
                  </View>
                  <View style={styles.productPreviewMetric}>
                    <MaterialCommunityIcons name="cash-multiple" size={13} color={colors.muted} />
                    {metadataPending && receiptPriceValue === '—'
                      ? <LineMetricSkeleton id="order-item-receipt-skeleton" width={38} height={15} />
                      : <Text style={[styles.productPreviewMetricValue, secondaryText]} numberOfLines={1}>{receiptPriceValue}</Text>}
                  </View>
                </View>
                <View style={styles.productPreviewFormulaRow}>
                  <Text style={[styles.productPreviewQuantity, mainText]} numberOfLines={1}>{item.quantity}</Text>
                  <Text style={[styles.productPreviewPackage, secondaryText]} numberOfLines={1}>{packageLabelText}</Text>
                  <Text style={[styles.productPreviewFormulaSeparator, secondaryText]}>×</Text>
                  {manualPrice ? <MaterialCommunityIcons name="pencil-outline" size={12} color={hasIssue ? colors.danger : colors.muted} /> : null}
                  {priceUnknown && pricePending ? <SellingPriceSkeleton /> : (
                    <Text style={[styles.productPreviewPrice, mainText]} numberOfLines={1}>
                      {priceUnknown ? (readOnly ? '—' : 'Указать цену') : `${displayedPrice} ${(currency || DEFAULT_ORDER_CURRENCY).toUpperCase() === 'RUB' ? '₽' : currency || DEFAULT_ORDER_CURRENCY}`}
                    </Text>
                  )}
                </View>
              </View>
              <View style={styles.productPreviewTotals}>
                {pricePending && priceUnknown && !hasDocumentAmount ? (
                  <LineMetricSkeleton id="order-item-total-skeleton" width={64} height={18} />
                ) : (
                  <Text testID="order-item-total" style={[styles.productPreviewTotal, mainText]} numberOfLines={1}
                    adjustsFontSizeToFit minimumFontScale={0.75}>{lineTotal}</Text>
                )}
                {lineProfitFigure ? (
                  <OrderProfitBadge testID="order-item-profit" figure={lineProfitFigure} edgeExtension={figuresInset}
                    accessibilityLabel={`Прибыль ${lineProfit}${lineProfitFigure.markupText ? `, наценка ${lineProfitFigure.markupText}` : ''}`} />
                ) : metadataPending || pricePending ? (
                  <LineMetricSkeleton id="order-item-profit-skeleton" width={84} />
                ) : null}
              </View>
            </View>
            {issueText ? (
              <Text style={[styles.productPreviewIssueText, { color: cancelled ? colors.muted : colors.danger }]} numberOfLines={1}>{issueText}</Text>
            ) : null}
          </View>
        </View>
      </View>
    </Pressable>
  );
}, areLineItemCardPropsEqual);

function LineMetricSkeleton({ id, width, height = 14 }: { id: string; width: number; height?: number }) {
  const colors = useAppSurfaceTheme();
  return <View testID={id} style={{ width, height, maxWidth: '100%', flexShrink: 1, justifyContent: 'center' }}>
    <View style={[styles.documentSkeletonMeta, { backgroundColor: colors.line }]} />
  </View>;
}

function SellingPriceSkeleton() {
  const colors = useAppSurfaceTheme();
  return (
    <View testID="selling-price-skeleton" accessible accessibilityRole="progressbar" accessibilityLabel="Загрузка цены" accessibilityState={{ busy: true }}
      style={[styles.documentSkeletonLine, { width: 58, flexShrink: 1, backgroundColor: colors.line }]} />
  );
}

export function ProductLineEditorSheet({
  bottomInset = 0,
  styles,
  visible,
  topOffset,
  item,
  rowNumber,
  workspace,
  allowZeroQuantity = false,
  metadataLoading = false,
  pendingLineInput: pendingLineInputRef,
  onClose,
  onOpenImages,
}: {
  styles: any;
  visible: boolean;
  topOffset: number;
  item: any | null;
  rowNumber: number;
  workspace: any;
  bottomInset?: number;
  allowZeroQuantity?: boolean;
  metadataLoading?: boolean;
  pendingLineInput: React.RefObject<PendingLineInputReader | null>;
  onClose: () => void;
  onOpenImages: (item: any) => void;
}) {
  const colors = useAppSurfaceTheme();
  const { height } = useWindowDimensions();
  const bottomSheetStyles = React.useMemo(() => ({
    ...styles,
    pickerBottomSheetNativeBackground: [styles.pickerBottomSheetNativeBackground, { backgroundColor: colors.background }],
  }), [colors.background, styles]);
  const displayedItem = item;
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
  React.useLayoutEffect(() => { setItemPatchRef.current = workspace.setItemPatch; }, [workspace.setItemPatch]);

  const commitQuantity = React.useCallback(() => {
    if (quantityCommitTimerRef.current) {
      clearTimeout(quantityCommitTimerRef.current);
      quantityCommitTimerRef.current = null;
    }
    const targetKey = quantityItemKeyRef.current;
    const nextValue = quantityValueRef.current;
    if (!targetKey || nextValue === quantitySourceValueRef.current) return;
    const price = pendingPricePatchRef.current;
    if (price && price.key === targetKey) {
      if (priceCommitTimerRef.current) clearTimeout(priceCommitTimerRef.current);
      priceCommitTimerRef.current = null;
      pendingPricePatchRef.current = null;
      setItemPatchRef.current(targetKey, { ...price.patch, quantity: nextValue });
    } else {
      setItemPatchRef.current(targetKey, { quantity: nextValue });
    }
  }, []);

  const scheduleQuantityCommit = React.useCallback(() => {
    if (quantityCommitTimerRef.current) clearTimeout(quantityCommitTimerRef.current);
    quantityCommitTimerRef.current = setTimeout(commitQuantity, 180);
  }, [commitQuantity]);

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
    pendingPricePatchRef.current = null;
    if (pending?.key) setItemPatchRef.current(pending.key, pending.patch);
  }, []);

  const schedulePriceCommit = React.useCallback((key: string, patch: Record<string, unknown>) => {
    pendingPricePatchRef.current = { key, patch };
    if (priceCommitTimerRef.current) clearTimeout(priceCommitTimerRef.current);
    priceCommitTimerRef.current = setTimeout(() => {
      priceCommitTimerRef.current = null;
      const pending = pendingPricePatchRef.current;
      pendingPricePatchRef.current = null;
      if (pending?.key) setItemPatchRef.current(pending.key, pending.patch);
    }, 180);
  }, []);

  // Read at error-boundary cleanup, before the debounced quantity/price can
  // reach workspace state. Ordinary typing still only renders this sheet.
  React.useLayoutEffect(() => {
    pendingLineInputRef.current = draft => {
      if (!visible || !item || workspace.readOnly || workspace.mutationLocked) return draft;
      const price = pendingPricePatchRef.current;
      const patch: Partial<DraftItem> = price && price.key === item.key ? {...price.patch} : {};
      if (quantityCommitTimerRef.current && quantityItemKeyRef.current === item.key) {
        patch.quantity = quantityValueRef.current;
      }
      return withPendingLineInput(draft, workspace.draft, item, patch, allowZeroQuantity);
    };
  });

  React.useEffect(() => {
    if (!quantityCommitTimerRef.current && quantityValueRef.current !== sourceQuantityValue) {
      quantityValueRef.current = sourceQuantityValue;
      setQuantityInputValue(sourceQuantityValue);
    }
    quantitySourceValueRef.current = sourceQuantityValue;
  }, [sourceQuantityValue]);
  React.useEffect(() => () => {
    commitQuantity();
    commitPrice();
  }, [commitPrice, commitQuantity]);
  React.useEffect(() => {
    if (!visible) return undefined;
    const showSubscription = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hideSubscription = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, [visible]);
  const lineLock = workspace.mutationLocked ? 'mutation_in_progress'
    : workspace.readOnly ? 'order_read_only'
    : displayedItem && isCancelledDraftItem(displayedItem) ? 'line_cancelled' : undefined;
  const recordChange = useLineEditorDiagnostics(visible && !!displayedItem, lineLock);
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
  const priceInputDisplayValue = priceFocused
    ? priceInputValue
    : displayedPrice;
  const currency = (displayedItem.currency || workspace.draft.currency || DEFAULT_ORDER_CURRENCY).toUpperCase();
  const lineTotalAmount = computeLineTotal(displayedItemWithLocalEdits, workspace.draft.generalDiscountPercent);
  const lineTotal = getEffectiveBasePrice(displayedItemWithLocalEdits) == null ? '—'
    : formatMoney(lineTotalAmount, currency);
  const lineProfitAvailable = canComputeLineProfit(displayedItemWithLocalEdits);
  const lineProfitAmount = lineProfitAvailable
    ? computeLineProfit(displayedItemWithLocalEdits, workspace.draft.generalDiscountPercent, lineTotalAmount)
    : 0;
  const lineProfit = formatMoney(lineProfitAmount, currency);
  const lineMarkupPercent = computeLineMarkupPercent(
    displayedItemWithLocalEdits,
    workspace.draft.generalDiscountPercent,
    lineTotalAmount
  );
  const lineProfitFigure = lineProfitAvailable ? formatOrderProfitFigure(lineProfitAmount, currency, lineMarkupPercent) : null;
  const article = displayedItem.productArticle || displayedItem.productSku || displayedItem.productCode || '—';
  const stock = formatStockInlineLabel(displayedItem.stock, displayedItem.baseUnit) || '—';
  const receiptPrice = displayedItem.receiptPrice === null || displayedItem.receiptPrice === undefined
    ? '—'
    : formatMoney(displayedItem.receiptPrice, currency);
  const basePackageOption = { guid: null as string | null, label: unitLabel(displayedItem.baseUnit) || 'шт' };
  const packageOptions = [
    basePackageOption,
    ...(displayedItem.packages || []).map((pack: any) => ({ guid: pack.guid as string, label: packageLabel(pack, displayedItem) })),
  ];
  const packageMetadataLoading = metadataLoading && !displayedItem.packagesLoaded;
  const selectedPackageGuid = displayedItem.packageGuid || null;
  const contentNeedsScroll = scrollViewportHeight > 0 && scrollContentHeight > scrollViewportHeight + 2;
  const panelFill = { backgroundColor: colors.panel };
  const selectedFill = { backgroundColor: colors.soft };
  const textColor = { color: colors.text };
  const labelColor = { color: colors.muted };
  const controlColor = readOnly ? colors.muted : colors.accentText;
  const invalidSurface = { borderColor: colors.danger, backgroundColor: withColorOpacity(colors.danger, 0.08) };
  const bottomReserve = keyboardVisible ? 0 : 8;
  // Android can report zero while its three-button navigation bar overlays the sheet.
  const navigationInset = Platform.OS === 'android' && bottomInset === 0 ? 48 : bottomInset;
  const footerPaddingBottom = keyboardVisible ? 12 : Math.max(24, navigationInset + 16);
  const measuredContentHeight = headerHeight && scrollContentHeight && footerHeight
    ? headerHeight + scrollContentHeight + footerHeight + bottomReserve
    : undefined;
  const preferredSheetHeight = Math.min(
    Math.round(height * 0.62),
    Math.max(keyboardVisible ? 360 : 420, measuredContentHeight || (keyboardVisible ? 380 : 420))
  );

  return (
    <PickerBottomSheet
      screenSessionKey={displayedItemKey}
      styles={bottomSheetStyles}
      visible={visible}
      topOffset={topOffset}
      title="Позиция"
      onClose={() => {
        commitQuantity();
        commitPrice();
        onClose();
      }}
      showHeader={false}
      sheetStyle={[styles.productEditorSheet, { backgroundColor: colors.background }]}
      overlayHandle
      preferredHeight={preferredSheetHeight}
      minHeight={0}
      fastDismiss
      headerContent={(closeSheet) => (
        <View style={[styles.productEditorHeaderBlock, { borderBottomColor: colors.line }]} onLayout={(event) => setHeaderHeight(Math.ceil(event.nativeEvent.layout.height))}>
          <View style={styles.productEditorTitleRow}>
            <Text accessibilityRole="header" style={[styles.productEditorTitle, textColor]} numberOfLines={2}>{displayedItem.productName}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Закрыть позицию" onPress={closeSheet} hitSlop={4}
              style={({ pressed }) => [styles.productEditorCloseButton, panelFill, pressed && styles.flatPressed]}>
              <MaterialCommunityIcons name="close" size={22} color={colors.text} />
            </Pressable>
          </View>
          <View style={styles.productEditorMediaRow}>
            <View style={[styles.productEditorImageWrap, panelFill]}>
              <ProductThumb item={displayedItem} style={[styles.productEditorImage, panelFill]} iconSize={29} iconColor={colors.muted} onPress={uri => onOpenImages(productWithCachedPhoto(displayedItem, uri))} />
              {rowNumber > 0 ? <View style={[styles.productEditorIndexBadge, { backgroundColor: colors.background }]}>
                <Text style={[styles.productEditorIndexText, { color: colors.accentText }]}>{rowNumber}</Text>
              </View> : null}
            </View>
            <View style={styles.productEditorInfo}>
              <View style={styles.productEditorInfoRow}>
                <Text style={[styles.productEditorInfoLabel, labelColor]}>Артикул</Text>
                <Text style={[styles.productEditorInfoValue, textColor]} numberOfLines={1}>{article}</Text>
              </View>
              <View style={styles.productEditorInfoRow}>
                <Text style={[styles.productEditorInfoLabel, labelColor]}>Остаток</Text>
                <Text style={[styles.productEditorInfoValue, textColor]} numberOfLines={1}>{stock}</Text>
              </View>
              <View style={styles.productEditorInfoRow}>
                <Text style={[styles.productEditorInfoLabel, labelColor]}>Себестоимость</Text>
                <Text style={[styles.productEditorInfoValue, textColor]} numberOfLines={1}>{receiptPrice}</Text>
              </View>
            </View>
          </View>
        </View>
      )}
      contentScrollOffset={scrollOffset}
      enableContentDrag
    >
      <SheetScrollView
        style={styles.productEditorScroll}
        contentContainerStyle={styles.productEditorContent}
        onLayout={(event: LayoutChangeEvent) => setScrollViewportHeight(Math.ceil(event.nativeEvent.layout.height))}
        onContentSizeChange={(_width: number, contentHeight: number) => setScrollContentHeight(Math.ceil(contentHeight))}
        onScroll={Platform.OS === 'web' ? (event: NativeSyntheticEvent<NativeScrollEvent>) => {
          const nextOffset = event.nativeEvent.contentOffset.y;
          setScrollOffset(previous => (previous <= 1) === (nextOffset <= 1) ? previous : nextOffset);
        } : undefined}
        scrollEnabled={contentNeedsScroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.productEditorFieldsRow}>
          <View style={styles.productEditorAdaptiveField}>
            <Text style={[styles.productEditorLabel, labelColor]}>Упаковка</Text>
            {packageMetadataLoading ? (
              <View style={[styles.productEditorPackageReadonly, panelFill]} accessible accessibilityLabel="Загрузка упаковок" accessibilityState={{ busy: true }}>
                <ActivityIndicator size={16} color={colors.accentText} />
              </View>
            ) : packageOptions.length === 1 ? (
              <View style={[styles.productEditorPackageReadonly, panelFill]}>
                <Text style={[styles.productEditorPackageText, textColor]} numberOfLines={1}>{packageOptions[0].label}</Text>
              </View>
            ) : (
              <View style={[styles.productEditorPackageRow, panelFill]}>
                {packageOptions.map((option) => {
                  const selected = selectedPackageGuid === option.guid;
                  return (
                    <Pressable
                      key={option.guid || '__base__'}
                      accessibilityRole="button"
                      accessibilityLabel={`Упаковка: ${option.label}`}
                      accessibilityState={{ selected, disabled: readOnly }}
                      disabled={readOnly}
                      onPress={() => {
                        recordChange('package');
                        workspace.setItemPackage(displayedItem.key, option.guid);
                      }}
                      style={({ pressed }) => [
                        styles.productEditorPackageButton,
                        selected && selectedFill,
                        pressed && !readOnly && styles.flatPressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.productEditorPackageText,
                          { color: selected ? colors.accentText : colors.muted },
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
          <View style={styles.productEditorAdaptiveField}>
            <Text style={[styles.productEditorLabel, labelColor]}>Цена за единицу</Text>
            <View style={[styles.productEditorPriceBox, panelFill, priceFocused && { borderColor: colors.accentText }, !priceValid && invalidSurface]}>
              <SheetTextInput
                ref={priceInputRef}
                accessibilityLabel="Цена за единицу"
                value={showPriceSkeleton ? '' : priceInputDisplayValue}
                placeholder={showPriceSkeleton ? '' : readOnly ? '—' : 'Введите цену'}
                placeholderTextColor={colors.muted}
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
                  recordChange(nextValue === '' ? 'manual_price_empty' : 'manual_price');
                  setPriceInputValue(nextValue);
                  const manualPrice = nextValue === '' ? '0' : displayedUnitPriceToBasePriceInput(nextValue, displayedItem);
                  schedulePriceCommit(displayedItem.key, {
                    manualPrice,
                    priceTypeGuid: manualPrice.trim() ? null : workspace.draft.priceTypeGuid ?? null,
                    priceTypeName: manualPrice.trim() ? 'Произвольный' : workspace.draft.priceTypeName ?? null,
                  });
                }}
                style={[styles.productEditorPriceInput, textColor]}
              />
              {showPriceSkeleton ? <View pointerEvents="none" style={styles.productEditorPriceSkeleton}>
                <SellingPriceSkeleton />
              </View> : null}
              <Text style={[styles.productEditorCurrency, labelColor]}>{currency === 'RUB' ? '₽' : currency}</Text>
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
                  recordChange('reset_price');
                  workspace.resetItemPriceType(displayedItem.key);
                }}
                hitSlop={6}
                style={({ pressed }) => [styles.productEditorPriceReset, pressed && !readOnly && styles.flatPressed]}
              >
                <MaterialCommunityIcons name="refresh" size={18} color={controlColor} />
              </Pressable>
            </View>
          </View>
        </View>
      </SheetScrollView>

      <View testID="product-line-footer" style={[styles.productEditorFooter, { borderTopColor: colors.line, paddingBottom: footerPaddingBottom }]} onLayout={(event) => setFooterHeight(Math.ceil(event.nativeEvent.layout.height))}>
        <View style={styles.productEditorFooterTotalWrap}>
          <Text style={[styles.productEditorLabel, labelColor]}>Сумма позиции</Text>
          <View style={styles.productEditorFooterTotalRow}>
            {showPriceSkeleton && lineTotal === '—'
              ? <LineMetricSkeleton id="order-editor-total-skeleton" width={68} height={23} />
              : <Text style={[styles.productEditorFooterTotal, textColor]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{lineTotal}</Text>}
            {lineProfitFigure ? <OrderProfitBadge figure={lineProfitFigure} style={styles.productEditorFooterProfitBadge}
              accessibilityLabel={`Прибыль ${lineProfit}${lineProfitFigure.markupText ? `, наценка ${lineProfitFigure.markupText}` : ''}`} />
              : showPriceSkeleton || workspace.pendingItemMetadataKeys?.has(displayedItem.key)
                ? <LineMetricSkeleton id="order-editor-profit-skeleton" width={84} /> : null}
          </View>
        </View>
        <View style={styles.productEditorAdaptiveField}>
          <Text style={[styles.productEditorLabel, labelColor]}>Количество</Text>
          <View style={[styles.productEditorQtyStepper, panelFill, !qtyValid && invalidSurface]}>
            <Pressable accessibilityRole="button" accessibilityLabel="Уменьшить количество" disabled={readOnly} onPress={() => {
                recordChange('quantity');
                updateQuantityLocally(quantityStep(displayedItemWithLocalEdits, -1));
              }} style={({ pressed }) => [styles.productEditorQtyButton, pressed && !readOnly && styles.flatPressed]}>
              <MaterialCommunityIcons name="minus" size={20} color={controlColor} />
            </Pressable>
            <SheetTextInput
              accessibilityLabel="Количество"
              value={quantityInputValue}
              keyboardType="decimal-pad"
              selectTextOnFocus
              editable={!readOnly}
              onChangeText={(value: string) => {
                recordChange('quantity');
                updateQuantityLocally(normalizeQuantityInput(displayedItemWithLocalEdits, value));
              }}
              style={[styles.productEditorQtyInput, textColor]}
            />
            <Pressable accessibilityRole="button" accessibilityLabel="Увеличить количество" disabled={readOnly} onPress={() => {
                recordChange('quantity');
                updateQuantityLocally(quantityStep(displayedItemWithLocalEdits, 1));
              }} style={({ pressed }) => [styles.productEditorQtyButton, pressed && !readOnly && styles.flatPressed]}>
              <MaterialCommunityIcons name="plus" size={21} color={controlColor} />
            </Pressable>
          </View>
        </View>
      </View>
    </PickerBottomSheet>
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
  const colors = useAppSurfaceTheme();
  const placeholder = { backgroundColor: colors.panel };
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Загружаем заказы" style={styles.ordersSkeletonList}>
      {Array.from({ length: 6 }).map((_, index) => (
        <AppConversationListRow key={index} accessible={false} disabled style={{ opacity: 1, minHeight: 65, paddingVertical: 7 }}>
          <View style={styles.ordersSkeletonBody}>
            <View style={[styles.ordersSkeletonLine, styles.ordersSkeletonLineTitle, placeholder, index % 2 === 1 && styles.ordersSkeletonLineTitleShort]} />
            <View style={[styles.ordersSkeletonLine, styles.ordersSkeletonLineWide, placeholder]} />
            <View style={[styles.ordersSkeletonLine, styles.ordersSkeletonLineMeta, placeholder]} />
          </View>
        </AppConversationListRow>
      ))}
    </View>
  );
}

function OrdersInitialLoadingState({ styles }: { styles: any }) {
  return <OrdersScreenSkeleton styles={styles} />;
}

function OrdersEmptyState({ styles, filtered, selectedShipmentDay, online }: {
  styles: any; filtered: boolean; selectedShipmentDay: string | null; online: boolean;
}) {
  const colors = useAppSurfaceTheme();
  const title = selectedShipmentDay
    ? `На ${formatShipmentDay(selectedShipmentDay)} ${online ? 'заказов нет' : 'нет сохранённых заказов'}`
    : filtered ? 'Ничего не найдено' : 'Документов нет';
  return (
    <View style={styles.ordersEmptyState}>
      <View style={[styles.ordersEmptyIcon, { backgroundColor: colors.panel }]}>
        <MaterialCommunityIcons name={filtered ? 'filter-off-outline' : 'file-document-outline'} size={22} color={colors.muted} />
      </View>
      <Text style={[styles.ordersEmptyTitle, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.ordersEmptySubtitle, { color: colors.muted }]}>
        {selectedShipmentDay ? 'Выберите другую дату или измените фильтры.' : filtered ? 'Измените поиск или фильтр.' : 'Создайте новый заказ.'}
      </Text>
    </View>
  );
}

function OrderEditorNotice({ text, action }: {
  text: string;
  action?: { label: string; onPress: () => void; disabled?: boolean };
}) {
  const colors = useAppSurfaceTheme();
  return (
    <View style={[styles.editorNotice, { backgroundColor: colors.panel }]}>
      <Text accessibilityLiveRegion="polite" style={[styles.editorNoticeText, { color: colors.text }]}>{text}</Text>
      {action ? (
        <Pressable accessibilityRole="button" disabled={action.disabled} onPress={action.onPress} style={styles.editorNoticeAction}>
          <Text style={[styles.editorNoticeActionText, { color: action.disabled ? colors.muted : colors.accentText }]}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const DocumentOpenSkeleton = React.memo(function DocumentOpenSkeleton({ section }: { section: EditorSection }) {
  const colors = useAppSurfaceTheme();
  const soft = { backgroundColor: colors.panel };
  const solid = { backgroundColor: colors.line };
  const divider = { borderBottomColor: colors.line };

  if (section === 'items') {
    return (
      <View accessible accessibilityRole="progressbar" accessibilityLabel="Загрузка товаров" accessibilityState={{ busy: true }}>
        {[0, 1, 2, 3].map(index => (
          <View key={index} style={[styles.documentSkeletonProduct, solid]} />
        ))}
      </View>
    );
  }

  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel="Загрузка шапки документа" accessibilityState={{ busy: true }}>
      {(['72%', '64%', '51%', '46%', '59%', '67%'] as const).map(width => (
        <View key={width} style={[styles.flatField, divider]}>
          <View style={styles.flatFieldIcon}>
            <View style={[styles.documentSkeletonIcon, soft]} />
          </View>
          <View style={[styles.flatFieldTextWrap, styles.documentSkeletonField]}>
            <View style={[styles.documentSkeletonMeta, soft, { width: '25%' }]} />
            <View style={[styles.documentSkeletonLine, solid, { width }]} />
          </View>
        </View>
      ))}
    </View>
  );
});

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


const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 12, gap: 10 },
  documentFrame: { position: 'absolute', top: 0, bottom: 0 },
  documentDock: { position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 80 },
  referenceOverlay: { ...StyleSheet.absoluteFill, zIndex: 380, elevation: 380 },
  referencePane: { position: 'absolute', bottom: 0, borderRightWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  editorStage: { flex: 1, minHeight: 0, zIndex: 1 },
  documentCopyLoading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  documentCopyLoadingLabel: { fontSize: 13, fontWeight: '500' },
  editorStageHidden: { ...StyleSheet.absoluteFill, opacity: 0 },
  editorPager: { flex: 1, minHeight: 0, width: '100%' },
  editorPagerPage: { flex: 1, minHeight: 0 },
  editorPageScroll: { flex: 1, minHeight: 0 },
  editorItemsContent: { flexGrow: 1 },
  ordersStage: { flex: 1 },
  ordersStageHidden: { opacity: 0 },
  contentTablet: { maxWidth: 760, alignSelf: 'center', width: '100%' },
  panelCard: { borderColor: '#DBEAFE', overflow: 'hidden' },
  cardContent: { paddingTop: 0, paddingBottom: 0 },
  panel: { borderRadius: 18, borderWidth: 1, borderColor: '#DBEAFE', padding: 12, gap: 10, shadowColor: '#0F172A', shadowOpacity: 0.06, shadowRadius: 12, elevation: 2 },
  cardStack: { gap: 0 },
  documentHeaderSlot: { gap: 6 },
  documentTopTitleRow: { flex: 1, minWidth: 0, minHeight: MOBILE_ORDER_DOCUMENT_ACTION_SIZE, flexDirection: 'row', alignItems: 'center', gap: APP_TOOLBAR_LAYOUT.gap },
  documentTopTitleButton: { flex: 1, minWidth: 0, minHeight: MOBILE_ORDER_DOCUMENT_ACTION_SIZE, justifyContent: 'center' },
  documentTopTitle: { fontSize: 16, lineHeight: 20, fontWeight: '600', includeFontPadding: false },
  documentTopStatusSkeleton: { width: 34, height: 34, borderRadius: 17 },
  documentTopNumberSkeleton: { flex: 1, maxWidth: 165, height: 14, borderRadius: 7 },
  documentTopActionSkeleton: { width: MOBILE_ORDER_DOCUMENT_ACTION_SIZE, height: MOBILE_ORDER_DOCUMENT_ACTION_SIZE, borderRadius: MOBILE_ORDER_DOCUMENT_ACTION_SIZE / 2 },
  documentMenu: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth },
  documentHeaderRightActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  documentTabsRow: { minHeight: MOBILE_ORDER_DOCUMENT_TABS_HEIGHT },
  documentTab: { flex: 1, minWidth: 0, minHeight: MOBILE_ORDER_DOCUMENT_TABS_HEIGHT - 2 * ORDER_DOCUMENT_SEGMENT_INSET, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 4 },
  documentTabText: { flexShrink: 1, fontSize: 13, fontWeight: '600', includeFontPadding: false },
  documentTabCountBadge: { minWidth: 20, minHeight: 18, borderRadius: 9, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
  documentTabCountSkeleton: { width: 20, height: 18, borderRadius: 9 },
  documentTabCountText: { fontSize: 11, lineHeight: 13, fontWeight: '600', includeFontPadding: false, fontVariant: ['tabular-nums'] },
  documentErrorBanner: { minHeight: 40, borderRadius: 12, paddingLeft: 10, paddingRight: 4, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 8 },
  documentErrorBannerText: { flex: 1, minWidth: 0, fontSize: 13, lineHeight: 17, fontWeight: '500' },
  documentErrorDismissButton: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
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
  flatField: { minHeight: 52, borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 7, flexDirection: 'row', alignItems: 'center' },
  fieldLoadingValue: { height: 19, justifyContent: 'center' },
  fieldLoadingBar: { height: 10, borderRadius: 5, maxWidth: 220 },
  fieldLoadingSwitch: { width: 40, height: 20, borderRadius: 10 },
  fieldLoadingHint: { width: 16, height: 3, borderRadius: 2, opacity: 0.55 },
  flatFieldIcon: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  flatFieldTextWrap: { flex: 1, minWidth: 0, justifyContent: 'center', gap: 1 },
  flatFieldLabelRow: { minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
  flatFieldLabel: { fontSize: 11, lineHeight: 14, includeFontPadding: false },
  flatFieldValue: { fontSize: 14, lineHeight: 19, fontWeight: '600', includeFontPadding: false },
  flatFieldLabelDebtBadge: { flexShrink: 0, fontSize: 11, lineHeight: 14, fontWeight: '600', includeFontPadding: false },
  flatFieldHelper: { fontSize: 12, lineHeight: 16, includeFontPadding: false },
  flatFieldActions: { flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 6 },
  invoiceAutoSendControl: { width: 54, height: 38, marginLeft: 6, alignItems: 'flex-end', justifyContent: 'center' },
  flatFieldAction: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  invoiceFileActions: { flexDirection: 'row', alignItems: 'stretch', alignSelf: 'stretch', gap: 0, marginLeft: 0 },
  invoiceFileAction: { width: 48, minHeight: 44, borderRadius: 0, borderWidth: 0, backgroundColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  invoiceFileActionDivider: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: 'rgba(148, 163, 184, 0.55)' },
  flatSegmentedField: { minHeight: 62 },
  flatSegmentedContent: { flex: 1, minWidth: 0, gap: 4 },
  flatSegmentedOption: { flex: 1, minWidth: 0, minHeight: 30, borderRadius: 15, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
  flatSegmentedOptionText: { fontSize: 12, lineHeight: 16, fontWeight: '600', includeFontPadding: false },
  flatResetButton: { width: 42, alignSelf: 'stretch', minHeight: 48, borderWidth: 1, borderColor: '#D8E2F0', backgroundColor: '#FFFFFF', borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  flatDateInput: { borderWidth: 1, borderColor: '#D8E2F0', backgroundColor: '#FFFFFF', borderRadius: 4, paddingHorizontal: 8, paddingTop: 5, paddingBottom: 6, gap: 3 },
  flatCommentText: { fontSize: 14, lineHeight: 19, includeFontPadding: false },
  flatCommentMeasure: { minHeight: 19, opacity: 0 },
  flatCommentInput: { ...StyleSheet.absoluteFill, margin: 0, padding: 0, backgroundColor: 'transparent', textAlignVertical: 'top' },
  flatInputOutline: { borderRadius: 4, borderColor: '#D8E2F0' },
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
  productPickerFullscreenList: { flex: 1, minHeight: 0 },
  productPickerFooter: { flexDirection: 'row', alignItems: 'center', gap: APP_TOOLBAR_LAYOUT.gap },
  productPickerFooterAction: { flex: 1, minWidth: 0 },
  productPickerClearSelectionButton: { width: 44, height: 44, borderRadius: 12, borderWidth: 1, borderColor: '#FCA5A5', backgroundColor: '#FEF2F2', alignItems: 'center', justifyContent: 'center' },
  productPickerInitialLoader: { minHeight: 220, flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  filtersLookupStateRow: { minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  filtersLookupEmpty: { paddingVertical: 22, color: '#64748B', fontSize: 13, lineHeight: 17, fontWeight: '800', textAlign: 'center' },
  ordersTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ordersTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  ordersSubtitle: { marginTop: 1, fontSize: 10.5, fontWeight: '700', color: '#64748B' },
  ordersActionRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  ordersEmptyState: { minHeight: 148, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 22, gap: 6 },
  ordersEmptyIcon: { width: 42, height: 42, borderRadius: 999, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
  ordersEmptyTitle: { color: '#334155', fontSize: 14, lineHeight: 18, fontWeight: '900', includeFontPadding: false },
  ordersEmptySubtitle: { color: '#64748B', fontSize: 12, lineHeight: 15, fontWeight: '700', includeFontPadding: false, textAlign: 'center' },
  ordersScreenSkeleton: { gap: 0 },
  ordersSkeletonToolbar: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  ordersSkeletonSearch: { flex: 1, height: 44, borderRadius: 12, borderWidth: 1, borderColor: '#D8E2F0', backgroundColor: '#EEF4FB' },
  ordersSkeletonAction: { width: 44, height: 44, borderRadius: 12, borderWidth: 1, borderColor: '#D8E2F0', backgroundColor: '#EEF4FB' },
  ordersSkeletonActionPrimary: { borderColor: '#BBF7D0', backgroundColor: '#DCFCE7' },
  ordersSkeletonList: { gap: 0 },
  ordersSkeletonBody: { gap: 6 },
  ordersSkeletonLine: { borderRadius: 5 },
  ordersSkeletonLineTitle: { width: '46%', height: 14 },
  ordersSkeletonLineTitleShort: { width: '38%' },
  ordersSkeletonLineWide: { width: '72%', height: 12 },
  ordersSkeletonLineMeta: { width: '54%', height: 11 },
  documentSkeletonProduct: { height: 84, marginVertical: 6, borderRadius: 10 },
  documentSkeletonField: { gap: 5 },
  documentSkeletonIcon: { width: 18, height: 18, borderRadius: 5 },
  documentSkeletonLine: { height: 12, borderRadius: 4 },
  documentSkeletonMeta: { height: 8, borderRadius: 3 },
  editorNotice: { borderRadius: 14, marginBottom: 6, paddingHorizontal: 12, paddingVertical: 9, gap: 2 },
  editorNoticeText: { fontSize: 12, lineHeight: 17 },
  editorNoticeAction: { alignSelf: 'flex-start', minHeight: 36, justifyContent: 'center' },
  editorNoticeActionText: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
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
  orderStatusRail: { width: 3, backgroundColor: '#E2E8F0' },
  orderStatusRailSelected: { backgroundColor: '#2563EB' },
  orderCard: { borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#FFFFFF', padding: 12, gap: 7 },
  orderTitle: { flex: 1, minWidth: 0, fontSize: 13, lineHeight: 20 },
  orderStatusBadge: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center', borderRadius: 999, paddingHorizontal: 0, paddingVertical: 0 },
  orderMetricsRow: { flexDirection: 'row', gap: 6 },
  orderMetric: { flex: 1, minWidth: 0, borderRadius: 6, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 7, paddingVertical: 5 },
  orderMetricLabel: { fontSize: 9, fontWeight: '900', color: '#64748B', textTransform: 'uppercase' },
  orderMetricValue: { marginTop: 2, fontSize: 11.5, fontWeight: '900', color: '#0F172A' },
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
  productPreviewCard: { minHeight: 96, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'stretch' },
  productPreviewCardWithIssue: { minHeight: 108 },
  productPreviewMedia: { width: 82, alignItems: 'center', justifyContent: 'center' },
  productPreviewIndexBadge: { position: 'absolute', top: 7, left: 7, minWidth: 22, height: 20, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.88)', alignItems: 'center', justifyContent: 'center' },
  productPreviewIndex: { color: '#2563EB', fontSize: 11, fontWeight: '900', textAlign: 'center', lineHeight: 14 },
  productPreviewImage: { width: 72, height: 72, borderRadius: 10 },
  productImagePlaceholder: { alignItems: 'center', justifyContent: 'center' },
  productPreviewBody: { flex: 1, minWidth: 0, justifyContent: 'center', paddingLeft: 8, paddingVertical: 8, gap: 4 },
  productPreviewTitleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  productPreviewTitle: { fontSize: 14, fontWeight: '600', lineHeight: 19, includeFontPadding: false },
  productPreviewTitleWithAction: { paddingRight: 30 },
  productPreviewRemoveButton: { position: 'absolute', top: 5, right: 0, width: 25, height: 25, borderRadius: 13, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  productPreviewMeta: { color: '#64748B', fontSize: 11, fontWeight: '700', lineHeight: 14, paddingRight: 2 },
  productPreviewMetrics: { minHeight: 14, flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 2 },
  productPreviewMetric: { minWidth: 0, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 4 },
  productPreviewMetricValue: { minWidth: 0, flexShrink: 1, fontSize: 11, lineHeight: 15, includeFontPadding: false },
  productPreviewBottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  productPreviewDetails: { flex: 1, minWidth: 0, gap: 4 },
  productPreviewFormulaRow: { flexDirection: 'row', alignItems: 'baseline', gap: 3 },
  productPreviewQuantity: { fontSize: 12, fontWeight: '600', lineHeight: 16, includeFontPadding: false },
  productPreviewPackage: { maxWidth: 44, fontSize: 12, lineHeight: 16, includeFontPadding: false },
  productPreviewFormulaSeparator: { fontSize: 12, lineHeight: 16, includeFontPadding: false },
  productPreviewPrice: { flexShrink: 1, minWidth: 0, fontSize: 12, fontWeight: '600', lineHeight: 16, includeFontPadding: false },
  productPreviewTotals: { alignSelf: 'flex-start', minHeight: 33, maxWidth: '52%', minWidth: 0, alignItems: 'flex-end', gap: 1 },
  productPreviewTotal: { maxWidth: '100%', fontSize: 15, fontWeight: '700', lineHeight: 18, fontVariant: ['tabular-nums'], textAlign: 'right', includeFontPadding: false },
  productPreviewIssueText: { fontSize: 11, lineHeight: 15, includeFontPadding: false },
  productEditorSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 0, paddingTop: 0, overflow: 'hidden' },
  productEditorScroll: { flex: 1, minHeight: 0 },
  productEditorContent: { paddingVertical: 12, gap: 8 },
  productEditorHeaderBlock: { flexShrink: 0, borderBottomWidth: StyleSheet.hairlineWidth, paddingHorizontal: APP_TOOLBAR_LAYOUT.inset, paddingTop: 10, paddingBottom: 12, gap: 10 },
  productEditorTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  productEditorTitle: { flex: 1, minWidth: 0, fontSize: 16, lineHeight: 21, fontWeight: '700', includeFontPadding: false },
  productEditorCloseButton: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  productEditorMediaRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  productEditorImageWrap: { width: 88, height: 88, overflow: 'hidden', borderRadius: 12 },
  productEditorImage: { width: '100%', height: '100%', borderRadius: 12 },
  productEditorIndexBadge: { position: 'absolute', top: 4, left: 4, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  productEditorIndexText: { fontSize: 10, lineHeight: 13, fontWeight: '600', includeFontPadding: false },
  productEditorInfo: { flex: 1, minWidth: 0, gap: 5 },
  productEditorInfoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  productEditorInfoLabel: { flexShrink: 1, fontSize: 12, lineHeight: 16, includeFontPadding: false },
  productEditorInfoValue: { flexShrink: 1, fontSize: 13, lineHeight: 17, fontWeight: '600', fontVariant: ['tabular-nums'], includeFontPadding: false },
  productEditorLabel: { fontSize: 12, lineHeight: 16, fontWeight: '500', includeFontPadding: false },
  productEditorFieldsRow: { paddingHorizontal: APP_TOOLBAR_LAYOUT.inset, flexDirection: 'row', alignItems: 'flex-start', gap: APP_TOOLBAR_LAYOUT.gap },
  productEditorAdaptiveField: { flex: 1, minWidth: 0, gap: 5 },
  productEditorQtyStepper: { height: 48, borderRadius: 24, borderWidth: 1, borderColor: 'transparent', flexDirection: 'row', alignItems: 'center' },
  productEditorQtyButton: { width: 37, height: 46, alignItems: 'center', justifyContent: 'center' },
  productEditorQtyInput: { flex: 1, minWidth: 0, height: 46, paddingHorizontal: 0, paddingVertical: 0, fontSize: 16, lineHeight: 20, fontWeight: '600', fontVariant: ['tabular-nums'], textAlign: 'center' },
  productEditorPackageRow: { height: 48, borderRadius: 16, flexDirection: 'row', padding: 3, gap: 3 },
  productEditorPackageReadonly: { height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  productEditorPackageButton: { flex: 1, minWidth: 0, borderRadius: 13, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  productEditorPackageText: { fontSize: 13, lineHeight: 17, fontWeight: '600', includeFontPadding: false },
  productEditorPriceSkeleton: { position: 'absolute', left: 10, alignSelf: 'center' },
  productEditorPriceBox: { height: 48, borderRadius: 16, borderWidth: 1, borderColor: 'transparent', flexDirection: 'row', alignItems: 'center', paddingRight: 2 },
  productEditorPriceInput: { flex: 1, minWidth: 0, height: 46, paddingHorizontal: 8, paddingVertical: 0, fontSize: 15, lineHeight: 19, fontWeight: '600', fontVariant: ['tabular-nums'], textAlign: 'center' },
  productEditorCurrency: { fontSize: 12, lineHeight: 17, fontWeight: '500', includeFontPadding: false },
  productEditorPriceReset: { width: 32, height: 38, alignItems: 'center', justifyContent: 'center' },
  productEditorFooter: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: APP_TOOLBAR_LAYOUT.inset, paddingVertical: 12, flexDirection: 'row', alignItems: 'flex-start', gap: APP_TOOLBAR_LAYOUT.gap },
  productEditorFooterTotalWrap: { flex: 1, minWidth: 0, gap: 5 },
  productEditorFooterTotalRow: { minHeight: 48, paddingTop: 4, alignItems: 'flex-start', gap: 2 },
  productEditorFooterTotal: { fontSize: 19, lineHeight: 23, fontWeight: '700', fontVariant: ['tabular-nums'], includeFontPadding: false },
  productEditorFooterProfitBadge: { minHeight: 15 },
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
  itemsFlatToolbar: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFFFFF', zIndex: 2 },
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
  pickerListContent: { flexGrow: 1 },
  pickerAddressFooter: { gap: 8 },
  warehouseGroupHeader: { minHeight: 30, paddingHorizontal: APP_TOOLBAR_LAYOUT.inset, paddingVertical: 5, justifyContent: 'center' },
  warehouseGroupHeaderText: { flexShrink: 1, fontSize: 12, lineHeight: 16, fontWeight: '600' },
  productPickerRow: { minHeight: 84, paddingLeft: 5, paddingRight: 10, paddingVertical: 2, gap: 8 },
  productPickerThumb: { width: 80, height: 80, borderRadius: 10, backgroundColor: 'transparent' },
  productPickerQuantityThumb: { width: '100%', flex: 1, borderRadius: 6, backgroundColor: 'transparent' },
  productPickerThumbDisabled: { opacity: 0.55 },
  productPickerMetaRow: { marginTop: 3, minWidth: 0, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 10, rowGap: 2 },
  productPickerMetaRowCompact: { marginTop: 1, columnGap: 7, flexWrap: 'nowrap' },
  productPickerMetaItem: { minWidth: 0, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 3 },
  productPickerMetaValue: { minWidth: 0, flexShrink: 1, color: '#64748B', fontSize: 10.5, lineHeight: 13, fontWeight: '800', includeFontPadding: false },
  productPickerMetaValueCompact: { fontSize: 10, lineHeight: 12 },
  productPickerSelectedText: { marginTop: 3, color: '#1D4ED8', fontSize: 11, lineHeight: 13, fontWeight: '900' },
  productPickerAlreadyText: { marginTop: 3, color: '#B91C1C', fontSize: 11, lineHeight: 13, fontWeight: '900' },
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
