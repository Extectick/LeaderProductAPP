import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Portal, Text, Tooltip } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import type { ClientOrderProduct } from '@/utils/clientOrdersService';
import { formatMoney } from '../../lib/clientOrdersShared';
import { formatStockInlineLabel, stockAvailableValue, stockMyReservedValue } from '../../lib/clientOrdersUi';
import { purchaseHistoryDays } from '../../lib/customerPurchaseHistory';
import type { ProductQuantityChange } from '../../lib/productPickerQuantity';
import { ProductPickerQuantityControl } from './ProductPickerQuantityControl';
import { ProductListRow } from '@/src/shared/ui/ProductListRow';
import { productMetricFreshness, productMetricPending } from '../../lib/productFreshness';

const metricSpecs = {
  stock: { icon: 'warehouse', title: 'Доступный остаток' },
  sale: { icon: 'cash-multiple', title: 'Цена продажи' },
  cost: { icon: 'chart-bar', title: 'Себестоимость' },
} as const;

type MetricProps = {
  item: ClientOrderProduct;
  id: keyof typeof metricSpecs;
  enabled?: boolean;
  compact?: boolean;
  prominent?: boolean;
};

// Compare before formatting. A photo arriving for a recycled cell should not
// reformat three numbers and their freshness timestamps.
function sameMetric(a: MetricProps, b: MetricProps) {
  if (a.id !== b.id || a.enabled !== b.enabled || a.compact !== b.compact || a.prominent !== b.prominent) return false;
  const x = a.item, y = b.item;
  if (x === y) return true;
  if (x.guid !== y.guid) return false;
  const xf = x.freshness, yf = y.freshness;
  if (xf !== yf) {
    if (!xf || !yf || xf.stale !== yf.stale || xf.refreshPaused !== yf.refreshPaused) return false;
    if (a.id === 'cost') {
      if (xf.receiptPricePending !== yf.receiptPricePending || xf.receiptPriceStatus !== yf.receiptPriceStatus ||
          xf.receiptPriceCheckedAt !== yf.receiptPriceCheckedAt) return false;
    } else {
      if (xf.commercialPending !== yf.commercialPending) return false;
      if (a.id === 'stock' ? xf.stockStatus !== yf.stockStatus || xf.stockCheckedAt !== yf.stockCheckedAt
        : xf.priceStatus !== yf.priceStatus || xf.commercialCheckedAt !== yf.commercialCheckedAt) return false;
    }
  }
  if (a.id === 'stock') return stockAvailableValue(x.stock) === stockAvailableValue(y.stock)
    && stockMyReservedValue(x.stock) === stockMyReservedValue(y.stock)
    && x.baseUnit?.symbol === y.baseUnit?.symbol && x.baseUnit?.name === y.baseUnit?.name;
  return x.currency === y.currency && (a.id === 'sale' ? x.basePrice === y.basePrice : x.receiptPrice === y.receiptPrice);
}

// Paper Tooltip installs a Dimensions listener and an extra native wrapper
// per metric. On Android mount the portal only for an actual long press.
function AndroidMetric({ label, title, busy, children, guid }: React.PropsWithChildren<{
  label: string; title: string; busy: boolean; guid: string;
}>) {
  const [hint, show] = React.useState<{ guid: string; y: number; title: string } | null>(null);
  const colors = useAppSurfaceTheme();
  const hide = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useEffect(() => () => {
    if (hide.current !== null) clearTimeout(hide.current);
  }, []);
  function dismissAfter(ms: number) {
    if (hide.current !== null) clearTimeout(hide.current);
    hide.current = setTimeout(() => { hide.current = null; show(null); }, ms);
  }
  return <Pressable accessible accessibilityLabel={label} accessibilityState={{busy}} style={styles.metric}
    onLongPress={({nativeEvent}) => {
      // A cell can be recycled or the gesture can be cancelled before pressOut.
      dismissAfter(6000);
      show({guid, y: nativeEvent.pageY, title});
    }}
    onPressOut={() => { if (hide.current !== null) dismissAfter(1500); }}>
    {children}
    {hint && hint.guid === guid && hint.title === title ? <Portal>
      <View pointerEvents="none" style={[styles.hint, {top: hint.y > 118 ? hint.y - 84 : hint.y + 24}]}>
        <Text accessibilityLiveRegion="polite" style={[styles.hintText, {backgroundColor: colors.text, color: colors.background}]}>{title}</Text>
      </View>
    </Portal> : null}
  </Pressable>;
}

const MetricIcon = React.memo(MaterialCommunityIcons);

const ProductPickerMetric = React.memo(function ProductPickerMetric({ item, id, enabled = true, compact, prominent }: MetricProps) {
  const kind = id === 'sale' ? 'price' : id;
  const pending = enabled && productMetricPending(item, kind);
  const spec = metricSpecs[id];
  const value = !enabled || pending ? '—' : id === 'stock' ? formatStockInlineLabel(item.stock, item.baseUnit) || '—'
    : formatMoney(id === 'sale' ? item.basePrice : item.receiptPrice, item.currency);
  const metric = pending ? { title: `${id === 'cost' ? 'Цена поступления' : spec.title}: загружается`, value }
    : productMetricFreshness(item, kind, spec.title, value);
  const colors = useAppSurfaceTheme();
  const label = pending ? metric.title : `${metric.title}: ${metric.value}`;
  const content = <>
      <MetricIcon name={spec.icon} size={prominent ? 17 : compact ? 12 : 14} color={colors.muted} />
      {pending ? <View testID={`product-metric-loading-${id}`} style={[styles.placeholder, {
        width: prominent ? 66 : 48, height: prominent ? 18 : compact ? 9 : 12,
        marginVertical: prominent ? 3 : 2, backgroundColor: colors.line,
      }]} /> : <Text style={[styles.metricValue, compact && styles.metricValueCompact, prominent && styles.saleValue,
        { color: prominent ? colors.text : colors.muted }]}
        numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{metric.value}</Text>}
  </>;
  if (Platform.OS === 'android') return <AndroidMetric guid={item.guid} title={metric.title} label={label} busy={pending}>
    {content}
  </AndroidMetric>;
  return <Tooltip title={metric.title}>
    <View accessible accessibilityLabel={label} accessibilityState={{busy: pending}} style={styles.metric}>{content}</View>
  </Tooltip>;
}, sameMetric);

export function ProductPickerMetrics({ item, hasPriceType, hasWarehouse, compact = false }: {
  item: ClientOrderProduct; hasPriceType: boolean; hasWarehouse: boolean; compact?: boolean;
}) {
  return <View style={[styles.metrics, compact && styles.metricsCompact]}>
    <ProductPickerMetric item={item} id="stock" enabled={hasWarehouse} compact={compact} />
    <ProductPickerMetric item={item} id="sale" enabled={hasPriceType} compact={compact} />
    <ProductPickerMetric item={item} id="cost" compact={compact} />
  </View>;
}

export const ProductPickerRow = React.memo(function ProductPickerRow({ item, lastPurchasedDate = item.lastPurchasedDate, quantity, unit, fractional, renderThumbnail,
  disabled = false, selected = false, hasPriceType, hasWarehouse, onOpen, onLongPress, onChangeQuantity,
}: {
  lastPurchasedDate?: string | null;
  item: ClientOrderProduct; quantity: number; unit: string; fractional: boolean; renderThumbnail: (item: ClientOrderProduct) => React.ReactNode;
  disabled?: boolean; selected?: boolean; hasPriceType: boolean; hasWarehouse: boolean;
  onOpen: (item: ClientOrderProduct) => void; onLongPress: (item: ClientOrderProduct) => void;
  onChangeQuantity: (item: ClientOrderProduct, change: ProductQuantityChange) => void;
}) {
  const colors = useAppSurfaceTheme();
  const longPressed = React.useRef(false);
  const historyDays = lastPurchasedDate ? purchaseHistoryDays(lastPurchasedDate) : null;
  const thumbnail = React.useMemo(() => renderThumbnail(item), [item, renderThumbnail]);
  return <ProductListRow selected={selected} testID={`product-row-${item.guid}`} thumbnailTestID={`product-thumbnail-${item.guid}`} thumbnail={
    <>
      {thumbnail}
      {historyDays !== null ? <View style={styles.historyBadge} pointerEvents="none" accessible
        accessibilityLabel={historyDays === 0 ? 'Брал сегодня' : `Брал ${historyDays} дн. назад`} testID={`product-history-${item.guid}`}>
        <MaterialCommunityIcons name="history" size={13} color="#15803D" />
        <Text style={styles.historyText} numberOfLines={1}>{historyDays} дн.</Text>
      </View> : null}
    </>
    }>
    <Pressable disabled={disabled} accessibilityRole="button" accessibilityLabel={item.name}
      onPressIn={() => { longPressed.current = false; }}
      onLongPress={() => { longPressed.current = true; onLongPress(item); }} delayLongPress={280}
      onPress={() => { if (!longPressed.current) onOpen(item); }}>
      <Text style={[styles.title, { color: colors.text }]} numberOfLines={3}>{item.name}</Text>
    </Pressable>
    <View style={styles.details}>
      <View style={styles.metricRow}>
        <ProductPickerMetric item={item} id="sale" enabled={hasPriceType} prominent />
        <ProductPickerMetric item={item} id="stock" enabled={hasWarehouse} />
      </View>
      <View style={styles.metricRow}>
        <ProductPickerMetric item={item} id="cost" />
        <ProductPickerQuantityControl item={item} quantity={quantity} unit={unit}
          fractional={fractional} disabled={disabled} onChangeQuantity={onChangeQuantity} />
      </View>
    </View>
  </ProductListRow>;
});

const styles = StyleSheet.create({
  details: { alignSelf: 'stretch' },
  metricRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  title: { fontSize: 14, lineHeight: 19, fontWeight: '600' },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 9, rowGap: 3, marginTop: 2 },
  metricsCompact: { marginTop: 1, columnGap: 7 },
  hint: { position: 'absolute', left: 12, right: 12, alignItems: 'center' },
  hintText: { fontSize: 13, lineHeight: 17, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 6 },
  placeholder: { borderRadius: 3 },
  metric: { flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1 },
  metricValue: { flexShrink: 1, fontSize: 12, lineHeight: 16, fontWeight: '600' },
  metricValueCompact: { fontSize: 10, lineHeight: 13 },
  saleValue: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
  historyBadge: { position: 'absolute', top: 0, left: 0, maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: 'rgba(240, 253, 244, 0.94)', borderRadius: 4, paddingHorizontal: 4, paddingVertical: 2 },
  historyText: { flexShrink: 1, color: '#15803D', fontSize: 10, lineHeight: 14, fontWeight: '600' },
});
