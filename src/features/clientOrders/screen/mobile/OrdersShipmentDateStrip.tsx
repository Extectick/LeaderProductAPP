import React from 'react';
import {
  ActivityIndicator, Animated, Easing, FlatList, Platform, Pressable, ScrollView, StyleSheet, Text, View,
  type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewProps,
} from 'react-native';
import { APP_TOOLBAR_LAYOUT } from '@/components/ui/appToolbarLayout';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import { useHelpReducedMotion } from '@/src/features/help/helpTheme';
import { getShipmentDayLabel } from '../../lib/orderShipmentDates';

export const ORDERS_SHIPMENT_STRIP_HEIGHT = 36;

const DAY_WIDTH = 62;
const PILL_WIDTH = DAY_WIDTH - 6;
const PILL_HEIGHT = 28;
const inset = APP_TOOLBAR_LAYOUT.inset;
const spokenDate = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric',
});

type Props = {
  days: readonly string[];
  today: string;
  activeDay: {
    getSnapshot: () => string | null;
    subscribe: (listener: () => void) => () => void;
  };
  disabled?: boolean;
  loadingDays: boolean;
  busyDay: string | null;
  onSelect: (day: string) => void;
};

const keyForDay = (day: string) => day;
const dayLayout = (_data: ArrayLike<string> | null | undefined, index: number) => ({
  length: DAY_WIDTH, offset: inset + DAY_WIDTH * index, index,
});

type ShipmentPillProps = { day: string; position: number; color: string; reduceMotion: boolean };

function ShipmentSelectionPill({ day, position, color, reduceMotion }: ShipmentPillProps) {
  const [translateX] = React.useState(() => new Animated.Value(position));
  const previousDay = React.useRef(day);

  React.useLayoutEffect(() => {
    const changedDay = previousDay.current !== day;
    previousDay.current = day;
    if (!changedDay || reduceMotion) {
      translateX.setValue(position);
      return;
    }
    const animation = Animated.timing(translateX, {
      toValue: position,
      duration: 170,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
      isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [day, position, reduceMotion, translateX]);

  return (
    <Animated.View
      testID="orders-shipment-days-indicator"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.indicator, { backgroundColor: color, transform: [{ translateX }] }]}
    />
  );
}

const ShipmentRailScroller = React.forwardRef<React.ComponentRef<typeof ScrollView>, ScrollViewProps & { pill: ShipmentPillProps | null }>(
  function ShipmentRailScroller({ children, pill, ...props }, ref) {
    return (
      <ScrollView {...props} ref={ref}>
        {pill ? <ShipmentSelectionPill {...pill} /> : null}
        {children}
      </ScrollView>
    );
  },
);

const ShipmentDayTab = React.memo(function ShipmentDayTab({ day, today, selected, busy, disabled, onSelect }: {
  day: string;
  today: string;
  selected: boolean;
  busy: boolean;
  disabled: boolean;
  onSelect: (day: string) => void;
}) {
  const colors = useAppSurfaceTheme();
  const label = React.useMemo(() => getShipmentDayLabel(day, today), [day, today]);
  const date = React.useMemo(() => spokenDate.format(new Date(`${day}T00:00:00Z`)), [day]);
  const relative = label === 'Сегодня' || label === 'Вчера' || label === 'Завтра';

  return (
    <Pressable
      testID={`orders-shipment-day-${day}`}
      accessibilityRole="tab"
      accessibilityLabel={relative ? `${label}, ${date}` : date}
      accessibilityState={{ selected, busy, disabled: disabled || busy }}
      disabled={disabled || busy}
      onPress={() => onSelect(day)}
      style={({ pressed }) => [styles.day, pressed && styles.pressed]}
    >
      <Text style={[styles.label, { color: selected ? colors.accentText : colors.muted }, selected && styles.selected, busy && styles.busyLabel]}
        numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {label}
      </Text>
      {busy ? (
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.tabLoader}>
          <ActivityIndicator size="small" color={colors.accentText} style={styles.loaderScale} />
        </View>
      ) : null}
    </Pressable>
  );
});

export const OrdersShipmentDateStrip = React.memo(function OrdersShipmentDateStrip({ days, today, activeDay: selection, disabled = false, loadingDays, busyDay, onSelect }: Props) {
  const activeDay = React.useSyncExternalStore(selection.subscribe, selection.getSnapshot, selection.getSnapshot);
  const colors = useAppSurfaceTheme();
  const reduceMotion = useHelpReducedMotion();
  const list = React.useRef<FlatList<string>>(null);
  const offset = React.useRef(0);
  const userScrolling = React.useRef(false);
  const dragging = React.useRef(false);
  const manuallyPositioned = React.useRef(false);
  const endDragTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const previousActiveDay = React.useRef<string | undefined>(undefined);
  const selectDay = React.useRef(onSelect);
  React.useLayoutEffect(() => { selectDay.current = onSelect; }, [onSelect]);
  const [width, setWidth] = React.useState(0);
  const activeIndex = React.useMemo(() => activeDay ? days.indexOf(activeDay) : -1, [activeDay, days]);
  const totalWidth = days.length * DAY_WIDTH + inset * 2;

  React.useEffect(() => () => clearTimeout(endDragTimer.current), []);
  React.useEffect(() => {
    if (!activeDay || activeIndex < 0) {
      previousActiveDay.current = undefined;
      return;
    }
    if (!width) return;
    const initial = previousActiveDay.current === undefined;
    if (previousActiveDay.current !== activeDay) {
      previousActiveDay.current = activeDay;
      manuallyPositioned.current = userScrolling.current;
    }
    if (manuallyPositioned.current || !list.current) return;

    const start = dayLayout(null, activeIndex).offset;
    if (start >= offset.current && start + DAY_WIDTH <= offset.current + width) return;
    const maxOffset = Math.max(0, totalWidth - width);
    const centered = Math.max(0, Math.min(maxOffset, start + (DAY_WIDTH - width) / 2));
    list.current.scrollToOffset({ offset: centered, animated: !initial && !reduceMotion });
  }, [activeDay, activeIndex, reduceMotion, totalWidth, width]);

  const startDrag = React.useCallback(() => {
    clearTimeout(endDragTimer.current);
    dragging.current = true;
    userScrolling.current = true;
    manuallyPositioned.current = true;
  }, []);

  const finishScroll = React.useCallback(() => {
    if (dragging.current) return;
    clearTimeout(endDragTimer.current);
    userScrolling.current = false;
  }, []);

  const finishDrag = React.useCallback(() => {
    dragging.current = false;
    // Momentum can start just after the drag ends. A short fallback covers a drag without momentum.
    endDragTimer.current = setTimeout(finishScroll, 120);
  }, [finishScroll]);

  const handleScroll = React.useCallback(({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
    const maxOffset = Math.max(0, contentSize.width - layoutMeasurement.width);
    // Ignore elastic rebound from either edge when mapping movement to older dates.
    offset.current = Math.max(0, Math.min(maxOffset, contentOffset.x));
  }, []);

  const handleSelect = React.useCallback((day: string) => selectDay.current(day), []);
  const renderDay = React.useCallback(({ item }: { item: string }) => (
    <ShipmentDayTab day={item} today={today} selected={item === activeDay} busy={item === busyDay} disabled={disabled} onSelect={handleSelect} />
  ), [activeDay, busyDay, disabled, handleSelect, today]);
  // Keep the shared indicator in the content so manual scrolling tracks it on the native thread.
  const renderScrollComponent = React.useCallback((props: ScrollViewProps) => (
    <ShipmentRailScroller {...props} pill={activeDay && activeIndex >= 0 ? {
      day: activeDay,
      position: dayLayout(null, activeIndex).offset + (DAY_WIDTH - PILL_WIDTH) / 2,
      color: colors.soft,
      reduceMotion,
    } : null} />
  ), [activeDay, activeIndex, colors.soft, reduceMotion]);

  if (!days.length) {
    return loadingDays ? <View style={[styles.strip, styles.loading]}>
      <ActivityIndicator size="small" color={colors.muted} accessibilityLabel="Загружаются даты отгрузки" />
    </View> : null;
  }

  return (
    <View testID="orders-shipment-days" accessibilityRole="tablist" accessibilityLabel="Дата отгрузки" style={styles.strip}>
      <FlatList
        ref={list}
        horizontal
        data={days}
        renderItem={renderDay}
        keyExtractor={keyForDay}
        getItemLayout={dayLayout}
        renderScrollComponent={renderScrollComponent}
        removeClippedSubviews={false}
        initialNumToRender={8}
        windowSize={5}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        onLayout={event => setWidth(event.nativeEvent.layout.width)}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        onScrollBeginDrag={startDrag}
        onScrollEndDrag={finishDrag}
        onMomentumScrollBegin={() => clearTimeout(endDragTimer.current)}
        onMomentumScrollEnd={finishScroll}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  strip: { height: ORDERS_SHIPMENT_STRIP_HEIGHT },
  content: { paddingHorizontal: inset },
  day: { width: DAY_WIDTH, height: ORDERS_SHIPMENT_STRIP_HEIGHT, alignItems: 'center', justifyContent: 'center', paddingBottom: 2 },
  loading: { alignItems: 'center', justifyContent: 'center' },
  tabLoader: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  loaderScale: { transform: [{ scale: 0.65 }] },
  pressed: { opacity: 0.65 },
  label: { fontSize: 12, lineHeight: 16, fontWeight: '500', fontVariant: ['tabular-nums'], includeFontPadding: false },
  selected: { fontWeight: '700' },
  busyLabel: { opacity: 0.35 },
  indicator: { position: 'absolute', left: 0, top: (ORDERS_SHIPMENT_STRIP_HEIGHT - PILL_HEIGHT) / 2 - 1,
    width: PILL_WIDTH, height: PILL_HEIGHT, borderRadius: PILL_HEIGHT / 2 },
});
