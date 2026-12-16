import React from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import { PANEL_BLUR, PANEL_BLUR_EXTENSION } from '@/components/ui/appBlurTokens';
import { APP_TOOLBAR_LAYOUT } from '@/components/ui/appToolbarLayout';
import { HelpPrimaryButton } from '@/src/features/help/components/HelpPrimitives';
import { useHelpReducedMotion } from '@/src/features/help/helpTheme';
import type { ClientOrdersTodaySummary } from '@/utils/clientOrdersService';
import { formatMoney, getOrderMarkupPercent } from '../../lib/clientOrdersShared';
import { resolveStoredBooleanDefaultTrue, serializeStoredBoolean } from '../../lib/clientOrdersPrefs';
import { formatMarkupPercent } from '../../lib/orderPresentation';

const metricsExpandedKey = 'client-orders:metrics-expanded';
const toggleHeight = 26;
const metricHeight = 38;
const gridGap = 2;
const gridTopInset = 12;
const gridBottomInset = 4;
const gridMinHeight = gridTopInset + metricHeight * 2 + gridGap + gridBottomInset;
const resizeDuration = 220;
const metricsRadius = 16;
const createRadius = APP_TOOLBAR_LAYOUT.actionSize / 2;



export function getOrdersListBackdropProps(lightweight: boolean) {
  // Keep the list's BlurTargetView mounted when switching both edges to gradients.
  return {
    lightweightHeader: lightweight,
    footerBackdropMode: lightweight ? 'gradient' : 'blur',
    headerEdgeMaterial: PANEL_BLUR,
    footerEdgeMaterial: PANEL_BLUR,
    headerBackdropExtension: PANEL_BLUR_EXTENSION,
    footerBackdropHeight: APP_TOOLBAR_LAYOUT.actionSize + PANEL_BLUR_EXTENSION,
  } as const;
}

export function useOrdersMetricsExpanded() {
  const [expanded, setExpanded] = React.useState<boolean | null>(null);
  const current = React.useRef<boolean | null>(null);

  React.useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(metricsExpandedKey).catch(() => null).then(value => {
      if (!active) return;
      current.current = resolveStoredBooleanDefaultTrue(value);
      setExpanded(current.current);
    });
    return () => { active = false; };
  }, []);

  const toggle = React.useCallback(() => {
    if (current.current === null) return;
    const next = !current.current;
    current.current = next;
    setExpanded(next);
    void AsyncStorage.setItem(metricsExpandedKey, serializeStoredBoolean(next)).catch(() => {});
  }, []);

  return { expanded, toggle };
}

export function getOrdersDockContentMinHeight(expanded: boolean) {
  return APP_TOOLBAR_LAYOUT.actionSize + (expanded ? gridMinHeight : toggleHeight);
}

type Props = {
  wide?: boolean;
  entranceProgress: Animated.Value;
  onHeight: (height: number) => void;
  summary: ClientOrdersTodaySummary | null;
  loadingMetrics: boolean;
  calculatingProfit: boolean;
  disabled: boolean;
  expanded: boolean | null;
  onToggle: () => void;
  onCalculateProfit: () => void;
  onCreate: () => void;
};

export function OrdersListDock({ entranceProgress, onHeight, summary, loadingMetrics, calculatingProfit,
  disabled, expanded, onToggle, onCalculateProfit, onCreate, wide = false }: Props) {
  const colors = useAppSurfaceTheme();
  const reduceMotion = useHelpReducedMotion();
  const progress = useSharedValue(expanded === true ? 1 : 0);
  const gridHeight = useSharedValue(gridMinHeight);
  const restored = React.useRef(expanded !== null);
  const transition = React.useRef(0);
  const resizing = React.useRef(false);
  const measuredHeight = React.useRef(0);
  const reportHeight = React.useCallback((height: number) => {
    if (height <= 0) return;
    measuredHeight.current = height;
    if (!resizing.current) onHeight(height);
  }, [onHeight]);
  const finishResize = React.useCallback((id: number) => {
    if (transition.current !== id) return;
    resizing.current = false;
    if (measuredHeight.current > 0) onHeight(measuredHeight.current);
  }, [onHeight]);

  React.useLayoutEffect(() => {
    if (expanded === null) return;
    const id = ++transition.current;
    const next = expanded ? 1 : 0;
    const animate = restored.current && !reduceMotion;
    restored.current = true;
    if (animate) {
      resizing.current = true;
      progress.value = withTiming(next, { duration: resizeDuration, easing: Easing.inOut(Easing.cubic) }, finished => {
        if (finished) runOnJS(finishResize)(id);
      });
    } else {
      progress.value = next;
      finishResize(id);
    }
    return () => {
      transition.current += 1;
      cancelAnimation(progress);
    };
  }, [expanded, finishResize, progress, reduceMotion]);

  const panelMotion = useAnimatedStyle(() => ({
    height: toggleHeight + (gridHeight.value - toggleHeight) * progress.value,
  }));
  const createSurfaceMotion = useAnimatedStyle(() => ({
    borderTopLeftRadius: createRadius * (1 - progress.value),
    borderTopRightRadius: createRadius * (1 - progress.value),
  }));
  const gridMotion = useAnimatedStyle(() => ({ opacity: Math.max(0, (progress.value - 0.25) / 0.75) }));
  const pillMotion = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - progress.value * 2.5) }));
  const arrowMotion = useAnimatedStyle(() => ({ transform: [{ rotate: `${progress.value * 180}deg` }] }));
  const createOpacity = entranceProgress.interpolate({ inputRange: [0, 0.12, 0.65, 1], outputRange: [0, 0.2, 1, 1], extrapolate: 'clamp' });
  const createTranslateY = entranceProgress.interpolate({ inputRange: [0, 0.65, 1], outputRange: [12, 0, 0], extrapolate: 'clamp' });
  const currency = summary?.currency || 'RUB';
  const ordersCount = summary ? String(Math.max(0, Math.trunc(Number(summary.ordersCount) || 0))) : '—';
  const clientsCount = summary ? String(Math.max(0, Math.trunc(Number(summary.clientsCount) || 0))) : '—';
  const total = summary && Number.isFinite(Number(summary.totalAmount)) ? formatMoney(Number(summary.totalAmount), currency) : '—';
  const profit = summary?.profitAvailable && Number.isFinite(Number(summary.profit)) ? formatMoney(Number(summary.profit), currency) : null;
  const markup = getOrderMarkupPercent(summary);
  const profitColor = profit === null ? colors.accentText : Number(summary?.profit) < 0 ? colors.danger : colors.green;

  return (
    <View testID="orders-list-dock" style={wide ? styles.wideContent : styles.content} onLayout={event => reportHeight(event.nativeEvent.layout.height)}>
      <Reanimated.View testID="orders-metrics-panel" pointerEvents="box-none" style={[styles.panel, panelMotion]}>
        <Reanimated.View pointerEvents="none" style={[styles.collapsedPill, { backgroundColor: colors.panel }, pillMotion]} />
        <Reanimated.View testID="orders-metrics-grid" accessibilityElementsHidden={!expanded}
          importantForAccessibility={expanded ? 'auto' : 'no-hide-descendants'} pointerEvents={expanded ? 'auto' : 'none'}
          onLayout={event => { gridHeight.value = Math.max(gridMinHeight, event.nativeEvent.layout.height); }}
          style={[styles.grid, { backgroundColor: colors.panel }, gridMotion]}>
          <View style={styles.row}>
            <Metric icon="file-document-outline" label="Заказы" value={ordersCount} loading={loadingMetrics} color={colors.accentText} />
            <Metric icon="cash-multiple" label="Сумма" value={total} loading={loadingMetrics} color={colors.accentText} />
          </View>
          <View style={styles.row}>
            <Metric icon="account-multiple-outline" label="Клиенты" value={clientsCount} loading={loadingMetrics} color={colors.accentText} />
            <Metric icon="chart-line" label="Прибыль" value={profit ?? formatMoney(0, currency)} color={profitColor}
              labelSuffix={markup === null ? null : formatMarkupPercent(markup)}
              loading={loadingMetrics || (calculatingProfit && profit === null)}
              action={profit === null && !disabled && !loadingMetrics && !calculatingProfit ? onCalculateProfit : undefined} />
          </View>
        </Reanimated.View>
        <Pressable
          testID="orders-metrics-toggle"
          accessibilityRole="button"
          accessibilityLabel={expanded ? 'Свернуть показатели заказов' : 'Развернуть показатели заказов'}
          accessibilityState={{ expanded: expanded === true, disabled: expanded === null }}
          disabled={expanded === null}
          onPress={onToggle}
          hitSlop={expanded ? { bottom: 18 } : undefined}
          style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}
        >
          <Reanimated.View pointerEvents="none" style={arrowMotion}>
            <Ionicons name="chevron-up" size={22} color={colors.muted} />
          </Reanimated.View>
        </Pressable>
      </Reanimated.View>
      <Animated.View style={reduceMotion ? undefined : { opacity: createOpacity, transform: [{ translateY: createTranslateY }] }}>
        <HelpPrimaryButton text="Новый заказ клиента" onPress={onCreate} disabled={disabled} surfaceStyle={createSurfaceMotion} />
      </Animated.View>
    </View>
  );
}

function Metric({ icon, label, labelSuffix, value, loading, color, action }: {
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name']; label: string; labelSuffix?: string | null;
  value: string; loading: boolean; color: string; action?: () => void;
}) {
  const colors = useAppSurfaceTheme();
  const content = (
    <>
      <View style={styles.metricIcon} accessible={false}>
        <MaterialCommunityIcons name={icon} size={18} color={color} />
      </View>
      <View style={styles.metricText}>
        <View style={styles.labelRow}>
          <Text style={[styles.label, { color: colors.muted }]} numberOfLines={1}>{label}</Text>
          {labelSuffix ? <Text style={[styles.labelSuffix, { color }]} numberOfLines={1}>{labelSuffix}</Text> : null}
        </View>
        {loading ? <View style={[styles.skeleton, { backgroundColor: colors.line }]} /> : (
          <Text style={[styles.value, { color }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
            {value}
          </Text>
        )}
      </View>
    </>
  );
  return action ? (
    <Pressable accessibilityRole="button" accessibilityLabel="Рассчитать прибыль" onPress={action}
      style={({ pressed }) => [styles.metric, pressed && styles.pressed]}>{content}</Pressable>
  ) : <View style={styles.metric}>{content}</View>;
}

const styles = StyleSheet.create({
  wideContent: { width: '100%', maxWidth: 496, alignSelf: 'center', paddingHorizontal: 8 },
  content: { width: '100%', maxWidth: 744, alignSelf: 'center', paddingHorizontal: 8 },
  panel: { zIndex: 1, overflow: 'hidden', borderTopLeftRadius: metricsRadius, borderTopRightRadius: metricsRadius },
  collapsedPill: {
    position: 'absolute', top: 0, alignSelf: 'center', width: 56, height: toggleHeight,
    borderTopLeftRadius: toggleHeight / 2, borderTopRightRadius: toggleHeight / 2,
  },
  toggle: { position: 'absolute', top: 0, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', width: 56, height: toggleHeight },
  pressed: { opacity: 0.65 },
  grid: { position: 'absolute', top: 0, left: 0, right: 0,
    paddingHorizontal: 12, paddingTop: gridTopInset, paddingBottom: gridBottomInset, gap: gridGap },
  row: { flexDirection: 'row', alignItems: 'stretch', gap: APP_TOOLBAR_LAYOUT.gap },
  metric: { flex: 1, minWidth: 0, minHeight: metricHeight, paddingHorizontal: 4, flexDirection: 'row', alignItems: 'center', gap: 8 },
  metricIcon: { width: 22, alignItems: 'center', justifyContent: 'center' },
  metricText: { flex: 1, minWidth: 0, gap: 1 },
  labelRow: { minWidth: 0, flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  label: { fontSize: 11, lineHeight: 14, fontWeight: '500', includeFontPadding: false, flexShrink: 1 },
  labelSuffix: { fontSize: 10.5, lineHeight: 12, fontWeight: '700', includeFontPadding: false, flexShrink: 1 },
  value: { fontSize: 14, lineHeight: 17, fontWeight: '600', fontVariant: ['tabular-nums'], includeFontPadding: false },
  skeleton: { width: '58%', height: 17, borderRadius: 5 },
});
