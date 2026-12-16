import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';

export function OrdersListPageStatus({ direction, edgeOffset, loading, error, onRetry }: {
  direction: 'newer' | 'older';
  edgeOffset: number;
  loading: boolean;
  error?: string | null;
  onRetry: () => void;
}) {
  const colors = useAppSurfaceTheme();
  if (!loading && !error) return null;
  const edgeStyle = direction === 'newer' ? { top: edgeOffset } : { bottom: edgeOffset };
  return (
    <View testID={`orders-page-status-${direction}`} pointerEvents={error && !loading ? 'box-none' : 'none'}
      style={[styles.overlay, edgeStyle]}>
      {loading ? (
        <View style={[styles.progress, { backgroundColor: colors.panel }]}>
          <ActivityIndicator accessibilityLabel="Загрузка заказов" size={14} color={colors.accentText} />
        </View>
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel="Повторить загрузку документов" onPress={onRetry}
          style={({ pressed }) => [styles.retry, { backgroundColor: colors.panel, borderColor: colors.line }, pressed && styles.pressed]}>
          <MaterialCommunityIcons name="reload" size={15} color={colors.accentText} />
          <Text style={[styles.label, { color: colors.accentText }]}>Повторить загрузку</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  progress: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  retry: { minHeight: 32, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12,
    flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { fontSize: 12, lineHeight: 15, fontWeight: '700', includeFontPadding: false },
  pressed: { opacity: 0.72 },
});
