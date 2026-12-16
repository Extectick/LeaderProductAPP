import React from 'react';
import { Pressable, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { ActivityIndicator, Button as PaperButton, Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { AppListPanelActionButton } from '@/components/ui/AppListPanel';
import { type getClientOrderProductsBatch, type ClientOrderProduct, type PickerImage } from '@/utils/clientOrdersService';
import { type DraftItem } from '../../lib/clientOrdersShared';
import { formatProductTransferLabel } from '../../lib/clientOrdersUi';
import { productPickerAnchor, productPickerInitialPosition } from '../../lib/productPickerWindow';
import { productPickerQuantity, type ProductQuantityChange } from '../../lib/productPickerQuantity';
import { productWithCachedPhoto } from '../../lib/productImageCache';
import { usePickerViewport } from '../../hooks/usePickerViewport';
import { ProductThumb, PickerPhotoPause } from './ProductThumb';
import { InfoText } from './ClientOrdersMobileUi';
import { SearchPickerScreen, type SearchPickerFilter } from './SearchPickerScreen';
import { ProductPickerRow } from './ProductPickerRow';

// A photo pause changes only context consumers, not the list or search bar.
const ProductSearchScreen = React.memo(SearchPickerScreen) as typeof SearchPickerScreen;

export const ProductPickerFullscreenPanel = React.memo(function ProductPickerFullscreenPanel({
  styles,
  visible,
  topInset,
  bottomInset,
  onClose,
  search,
  onSearchChange,
  searchInputRef,
  listRef,
  anchor,
  loading,
  appendLoading,
  hasLoadedOnce,
  loadError,
  edgeErrors = 0,
  onRetryProducts,
  onInvalidPage,
  onPaused,
  inStockOnly,
  onToggleInStockOnly,
  purchasedOnly,
  onTogglePurchasedOnly,
  purchaseHistoryReady,
  refreshVisible,
  onRetryHistory,
  items,
  selectedProducts,
  purchaseDates,
  imageContext,
  onImages,
  onVisibleProducts,
  orderItems,
  autoFocus = true,
  hasOrderContext,
  hasPriceType,
  hasWarehouse,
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
  transferringSelection,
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
  anchor: ReturnType<typeof productPickerAnchor>;
  loading: boolean;
  appendLoading: boolean;
  hasLoadedOnce: boolean;
  loadError: boolean;
  edgeErrors?: number;
  onRetryProducts: (prepend?:boolean) => void;
  onInvalidPage: () => void;
  onPaused: (ids: string[]) => void;
  inStockOnly: boolean;
  onToggleInStockOnly: () => void;
  purchasedOnly: boolean;
  onTogglePurchasedOnly: () => void;
  purchaseHistoryReady: boolean;
  refreshVisible: 'local' | ReadonlySet<string> | null;
  onRetryHistory?: () => void;
  items: ClientOrderProduct[];
  selectedProducts: ReadonlyMap<string, ClientOrderProduct | null>;
  purchaseDates: ReadonlyMap<string, string>;
  imageContext: (Omit<Parameters<typeof getClientOrderProductsBatch>[0], 'productGuids'> & { userId: number }) | null;
  onImages: (products: PickerImage[]) => void;
  onVisibleProducts: (products: ClientOrderProduct[]) => void;
  orderItems: DraftItem[];
  autoFocus?: boolean;
  hasOrderContext: boolean;
  hasPriceType: boolean;
  hasWarehouse: boolean;
  onPressProduct: (item: ClientOrderProduct) => void;
  onLongPressProduct: (item: ClientOrderProduct) => void;
  onChangeQuantity: (item: ClientOrderProduct, change: ProductQuantityChange) => void;
  mutationLocked: boolean;
  onOpenImages: (item: ClientOrderProduct) => void;
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => number | undefined;
  onMomentumScrollEnd: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onLayout: (event: LayoutChangeEvent) => void;
  onContentSizeChange: (width: number, height: number) => void;
  onEndReached: () => void;
  onScrollBeginDrag: () => void;
  selectedCount: number;
  transferringSelection: boolean;
  onTransfer: () => void;
  onClearSelection: () => void;
}) {
  // Keep row callbacks stable while the draft and its totals update in the background.
  const rowActions = React.useRef({ onPressProduct, onLongPressProduct, onOpenImages });
  React.useLayoutEffect(() => { rowActions.current = { onPressProduct, onLongPressProduct, onOpenImages }; }, [onPressProduct, onLongPressProduct, onOpenImages]);
  const openProduct = React.useCallback((item: ClientOrderProduct) => rowActions.current.onPressProduct(item), []);
  const longPressProduct = React.useCallback((item: ClientOrderProduct) => rowActions.current.onLongPressProduct(item), []);
  const renderThumbnail = React.useCallback((item: ClientOrderProduct) => (
    <ProductThumb item={item} style={styles.productPickerQuantityThumb} iconSize={24} onPress={uri => rowActions.current.onOpenImages(productWithCachedPhoto(item, uri))} />
  ), [styles]);
  const orderLines = React.useMemo(() => {
    const lines = new Map<string, DraftItem[]>();
    for (const line of orderItems) {
      const group = lines.get(line.productGuid) || [];
      group.push(line);
      lines.set(line.productGuid, group);
    }
    return lines;
  }, [orderItems]);
  const hasSearch = !!search.trim();
  const isResetLoading = loading && !appendLoading;
  const showInitialLoader = isResetLoading && hasOrderContext && !hasLoadedOnce && !items.length && !hasSearch;
  const showSearchLoader = isResetLoading && hasOrderContext && !showInitialLoader;
  const showFooterLoader = appendLoading && !!items.length;
  // Keep scrolling local to the picker. Only ask for missing photos after the viewport settles.
  const [fastScroll, setFastScroll] = React.useState(false);
  const resumeTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const resumePhotos = React.useCallback(() => {
    if (resumeTimer.current === null) return;
    clearTimeout(resumeTimer.current);
    resumeTimer.current = null;
    setFastScroll(false);
  }, []);
  React.useEffect(() => () => {
    if (resumeTimer.current !== null) clearTimeout(resumeTimer.current);
  }, []);
  const trackScroll = React.useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const speed = onScroll(event) ?? 0;
    if (speed < 1.8) return;
    if (resumeTimer.current === null) setFastScroll(true);
    else clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(resumePhotos, 150);
  }, [onScroll, resumePhotos]);
  const endScroll = React.useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    resumePhotos();
    onMomentumScrollEnd(event);
  }, [resumePhotos, onMomentumScrollEnd]);
  const onViewableItemsChanged = usePickerViewport(items, search, imageContext, refreshVisible, onImages, onVisibleProducts, onInvalidPage, onPaused, fastScroll);
  const [initialPosition] = React.useState(() => productPickerInitialPosition(anchor, items));
  const listProps = React.useMemo(() => ({
    ...initialPosition,
    nestedScrollEnabled: true,
    onViewableItemsChanged,
    viewabilityConfig: { minimumViewTime: 200, itemVisiblePercentThreshold: 1 },
  }), [initialPosition, onViewableItemsChanged]);
  const rowState = React.useMemo(() => ({ selectedProducts, orderLines, purchaseDates, mutationLocked,
    hasPriceType, hasWarehouse, hasOrderContext }), [selectedProducts, orderLines, purchaseDates, mutationLocked,
    hasPriceType, hasWarehouse, hasOrderContext]);
  const keyExtractor = React.useCallback((item: ClientOrderProduct, index: number) => item.guid || item.code || item.name || `product-${index}`, []);
  const renderProductItem = React.useCallback(({ item }: { item: ClientOrderProduct }) => {
    const { quantity, unit, fractional } = productPickerQuantity(orderLines.get(item.guid) || [], item);
    return <ProductPickerRow
      lastPurchasedDate={purchaseDates.get(item.guid.toLowerCase()) ?? null}
      item={item}
      selected={!!item.guid && selectedProducts.has(item.guid)}
      disabled={mutationLocked || !hasOrderContext}
      quantity={quantity}
      unit={unit}
      fractional={fractional}
      hasPriceType={hasPriceType}
      hasWarehouse={hasWarehouse}
      onOpen={openProduct}
      onLongPress={longPressProduct}
      onChangeQuantity={onChangeQuantity}
      renderThumbnail={renderThumbnail}
    />;
  }, [
    hasPriceType,
    hasWarehouse,
    longPressProduct,
    renderThumbnail,
    openProduct,
    orderLines,
    purchaseDates,
    mutationLocked,
    hasOrderContext,
    onChangeQuantity,
    selectedProducts,
  ]);
  const listHeader = React.useMemo(() => (
    <>
      {!hasOrderContext ? <InfoText styles={styles} text="Сначала выберите организацию и контрагента." /> : null}
      {hasOrderContext && onRetryHistory ? <PaperButton compact icon="refresh" onPress={onRetryHistory}>Повторить загрузку истории</PaperButton> : null}
      {edgeErrors & 1 ? <PaperButton compact icon="refresh" onPress={() => onRetryProducts(true)}>Загрузить предыдущие товары</PaperButton> : null}
      {loadError ? <PaperButton compact icon="refresh" onPress={() => onRetryProducts()}>Не удалось загрузить товары. Повторить</PaperButton> : null}
      {showInitialLoader ? (
        <View style={styles.productPickerInitialLoader}>
          <ActivityIndicator size="large" color="#2563EB" />
        </View>
      ) : null}
    </>
  ), [hasOrderContext, showInitialLoader, styles, onRetryHistory, loadError, edgeErrors, onRetryProducts]);
  const listEmpty = React.useMemo(() => {
    if (isResetLoading || !hasOrderContext || loadError || (purchasedOnly && !purchaseHistoryReady)) return null;
    return <Text style={styles.filtersLookupEmpty}>Ничего не найдено.</Text>;
  }, [hasOrderContext, isResetLoading, styles, loadError, purchasedOnly, purchaseHistoryReady]);
  const listFooter = React.useMemo(() => {
    if (!showFooterLoader && (edgeErrors & 2)) return (
      <PaperButton compact icon="refresh" onPress={() => onRetryProducts(false)}>Загрузить следующие товары</PaperButton>
    );
    if (!showFooterLoader) return items.some(item => item.freshness?.refreshPaused)
      ? <PaperButton compact icon="refresh" onPress={() => onRetryProducts()}>Обновить цены</PaperButton> : null;
    return (
      <View style={styles.filtersLookupStateRow}>
        <ActivityIndicator size="small" color="#2563EB" />
      </View>
    );
  }, [showFooterLoader, styles, items, edgeErrors, onRetryProducts]);
  const filters = React.useMemo<SearchPickerFilter[]>(() => ([
    {
      key: 'in-stock',
      label: 'С остатками',
      icon: 'warehouse',
      selectedIcon: 'warehouse',
      selected: inStockOnly,
      onPress: onToggleInStockOnly,
      accessibilityLabel: 'Показывать только товары с остатком',
      tone: 'success',
    },
    {
      key: 'purchased', label: 'Клиент уже брал',
      icon: 'history', selectedIcon: 'history', selected: purchasedOnly,
      disabled: !hasOrderContext || (!purchaseHistoryReady && !purchasedOnly),
      onPress: onTogglePurchasedOnly, accessibilityLabel: 'Только товары, которые клиент уже брал',
    },
  ]), [inStockOnly, onToggleInStockOnly, purchasedOnly, onTogglePurchasedOnly, purchaseHistoryReady, hasOrderContext]);
  const footer = React.useMemo(() => selectedCount > 0 ? (
    <View style={styles.productPickerFooter}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Очистить подборку"
        onPress={onClearSelection}
        style={({ pressed }) => [styles.productPickerClearSelectionButton, pressed && styles.flatPressed]}
      >
        <MaterialCommunityIcons name="trash-can-outline" size={20} color="#B91C1C" />
      </Pressable>
      <View style={styles.productPickerFooterAction}>
        <AppListPanelActionButton disabled={transferringSelection} text={transferringSelection ? 'Загрузка товаров…' : formatProductTransferLabel(selectedCount)} icon="arrow-down-circle-outline" onPress={onTransfer} />
      </View>
    </View>
  ) : null, [selectedCount, transferringSelection, onClearSelection, onTransfer, styles]);
  if (!visible) return null;

  return (
    <PickerPhotoPause.Provider value={fastScroll}>
      <ProductSearchScreen<ClientOrderProduct>
        visible
        pickerKey="product"
        topInset={topInset}
        bottomInset={bottomInset}
        title="Подбор товаров"
        titleIcon="cube-outline"
        onClose={onClose}
        search={search}
        onSearchChange={onSearchChange}
        debounceMs={imageContext || isResetLoading ? 190 : 100}
        searchPlaceholder="Поиск товара"
        searchAccessibilityLabel="Поиск товара"
        searchInputRef={searchInputRef}
        autoFocus={autoFocus && hasOrderContext}
        searchLoading={showSearchLoader}
        filters={filters}
        data={items}
        extraData={rowState}
        keyExtractor={keyExtractor}
        renderItem={renderProductItem}
        listRef={listRef}
        listStyle={styles.productPickerFullscreenList}
        contentContainerStyle={styles.pickerListContent}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        ListFooterComponent={listFooter}
        onScroll={trackScroll}
        onMomentumScrollEnd={endScroll}
        onLayout={onLayout}
        onContentSizeChange={onContentSizeChange}
        onScrollBeginDrag={onScrollBeginDrag}
        onEndReached={onEndReached}
        listProps={listProps}
        footer={footer}
      />
    </PickerPhotoPause.Provider>
  );
});
