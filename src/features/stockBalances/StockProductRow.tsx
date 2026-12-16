import React from 'react';
import { Skeleton } from 'moti/skeleton';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { Image } from 'expo-image';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import { ProductListRow } from '@/src/shared/ui/ProductListRow';
import type { StockProduct } from './products';
import { availableQuantity, incomingCostHint, incomingCostText } from './incomingCost';

export const stockNumber = (value: number | null | undefined) => typeof value !== 'number' || !Number.isFinite(value) ? '—' : value.toLocaleString('ru-RU', { maximumFractionDigits: 3 });
export const productUnit = (item?: StockProduct | null) => item?.baseUnit?.symbol || item?.baseUnit?.name || '';
export function StockThumbnail({ item, onOpen, compact = false }: { item: StockProduct; onOpen: () => void; compact?: boolean }) {
  const colors = useAppSurfaceTheme();
  return <Pressable style={[styles.photo, compact && styles.compactPhoto]} accessibilityRole="button" accessibilityLabel={`Изображение ${item.name}`} disabled={!item.imageThumbUrl} onPress={event => { event.stopPropagation(); onOpen(); }}>
    {item.imageThumbUrl ? <Image source={{ uri: item.imageThumbUrl, cacheKey: `${item.guid}:${item.imageHash || ''}` }} style={[styles.image, compact && styles.compactPhoto]}
      contentFit="contain" cachePolicy="memory-disk" recyclingKey={item.guid} />
      : <View style={[styles.placeholder, { backgroundColor: colors.panel }]}><MaterialCommunityIcons name="image-outline" size={32} color={colors.muted} /></View>}
  </Pressable>;
}
export const StockProductRow = React.memo(function StockProductRow({ item, onOpen, onOpenImages }: {
  item: StockProduct; onOpen: (item: StockProduct) => void; onOpenImages: (item: StockProduct) => void;
}) {
  const colors = useAppSurfaceTheme();
  const unit = productUnit(item), cost = incomingCostText(item.incomingCost, unit);
  const available = availableQuantity(item);
  const costPending = item.incomingCostPending === true && cost === '—';
  return <ProductListRow onPress={() => onOpen(item)} thumbnail={<StockThumbnail item={item} onOpen={() => onOpenImages(item)} />}>
    <Pressable style={styles.content} onPress={event => { event.stopPropagation(); onOpen(item); }} accessibilityRole="button" accessibilityLabel={`Остатки ${item.name}`}>
      <View pointerEvents="none">
      <Text style={[styles.title, { color: colors.text }]} numberOfLines={3}>{item.name}</Text>
      <View style={styles.columns}>
        <View style={styles.available} accessibilityLabel={item.availabilityReason || 'Доступно с учётом вашего резерва'}>
          <Text style={[styles.label, { color: colors.muted }]}>Доступно</Text>
          <Text style={[styles.quantity, { color: colors.accentText }]}>{stockNumber(available)}{available === null ? '' : ` ${unit}`}</Text>
        </View>
        <View style={[styles.cost, { borderColor: colors.line }]} accessible accessibilityLabel={costPending ? 'Входящая цена: загружается' : `Входящая цена: ${cost}. ${incomingCostHint(item.incomingCost)}`} accessibilityState={{busy: costPending}}>
          <Text style={[styles.label, { color: colors.muted }]}>Входящая</Text>{costPending ? <View testID="incoming-cost-loading" style={{height: 27, justifyContent: 'center'}}>
            <Skeleton colorMode={colors.dark ? 'dark' : 'light'} radius={3} width={96} height={18} />
          </View> : <Text style={[styles.price, { color: colors.text }]}>{cost}</Text>}
        </View>
      </View>
      <View style={styles.footer}>
        <View style={styles.metric} accessible accessibilityLabel={`В наличии ${stockNumber(item.inStock)} ${unit}`}>
          <MaterialCommunityIcons name="warehouse" size={16} color={colors.muted} /><Text style={[styles.secondary, { color: colors.muted }]}>{stockNumber(item.inStock)} {unit}</Text>
        </View>
        <View style={[styles.footerDivider, { backgroundColor: colors.line }]} />
        <View style={styles.metric} accessible accessibilityLabel={`В резерве ${stockNumber(item.reserved)} ${unit}`}>
          <MaterialCommunityIcons name="lock-outline" size={15} color={colors.muted} /><Text style={[styles.secondary, { color: colors.muted }]}>{stockNumber(item.reserved)} {unit}</Text>
        </View>
      </View>
      </View>
    </Pressable>
  </ProductListRow>;
});
const styles = StyleSheet.create({
  compactPhoto: { minHeight: 80 },
  photo: { flex: 1, minHeight: 100 }, image: { width: '100%', height: '100%', minHeight: 100 },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { flex: 1, paddingVertical: 8 }, title: { fontSize: 14, lineHeight: 19, fontWeight: '600' },
  columns: { flexDirection: 'row', marginTop: 12 }, available: { flex: 1, minWidth: 0, paddingRight: 8 },
  cost: { flex: 1.25, minWidth: 0, borderLeftWidth: StyleSheet.hairlineWidth, paddingLeft: 10 },
  label: { fontSize: 11, lineHeight: 16 }, quantity: { fontSize: 20, lineHeight: 27, fontWeight: '700' },
  price: { fontSize: 18, lineHeight: 27, fontWeight: '700' },
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 10 },
  metric: { flexDirection: 'row', alignItems: 'center', gap: 4 }, secondary: { fontSize: 12, lineHeight: 18 },
  footerDivider: { width: StyleSheet.hairlineWidth, height: 14 },
});
