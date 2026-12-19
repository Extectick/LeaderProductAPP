import React from 'react';
import { Animated, Easing, Platform, StyleSheet, View, type ViewProps } from 'react-native';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import { useHelpReducedMotion } from '@/src/features/help/helpTheme';

export const ORDER_DOCUMENT_SEGMENT_INSET = 3;

type Props = Pick<ViewProps, 'accessibilityLabel' | 'accessibilityRole' | 'style'> & {
  count: number;
  selectedIndex: number;
  children: React.ReactNode;
  disabled?: boolean;
  pagerProgress?: Animated.AnimatedAddition<number>;
};

/** A single thumb for both committed choices and native pager motion. */
export function OrderDocumentSegmentedTrack({
  count, selectedIndex, children, disabled, pagerProgress, style, ...accessibility
}: Props) {
  const colors = useAppSurfaceTheme();
  const reduceMotion = useHelpReducedMotion();
  const [width, setWidth] = React.useState(0);
  const [choiceProgress] = React.useState(() => new Animated.Value(Math.max(0, selectedIndex)));
  const previousIndex = React.useRef(selectedIndex);
  const hasSelection = selectedIndex >= 0 && selectedIndex < count;

  React.useLayoutEffect(() => {
    const previous = previousIndex.current;
    previousIndex.current = selectedIndex;
    if (pagerProgress || reduceMotion || !hasSelection || previous < 0 || previous === selectedIndex || width <= 0) {
      choiceProgress.setValue(Math.max(0, selectedIndex));
      return;
    }
    const animation = Animated.timing(choiceProgress, {
      toValue: selectedIndex,
      duration: 170,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
      isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [choiceProgress, hasSelection, pagerProgress, reduceMotion, selectedIndex, width]);

  const segmentWidth = count > 0 ? width / count : 0;
  const lastIndex = Math.max(1, count - 1);
  const translateX = React.useMemo(() => (pagerProgress ?? choiceProgress).interpolate({
    inputRange: [0, lastIndex],
    outputRange: [0, segmentWidth * lastIndex],
    extrapolate: 'clamp',
  }), [choiceProgress, lastIndex, pagerProgress, segmentWidth]);
  const thumbColor = {
    backgroundColor: disabled ? colors.background : colors.outgoing,
    borderColor: colors.line,
  };
  const fixedThumb = width <= 0 || reduceMotion;

  return (
    <View {...accessibility} style={[styles.track, { backgroundColor: colors.panel }, style]}>
      <View testID="order-segment-rail" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={styles.rail} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
        {hasSelection && (fixedThumb ? (
          <View testID="order-segment-thumb" style={[styles.thumb, thumbColor, { left: `${selectedIndex * 100 / count}%`, width: `${100 / count}%` }]} />
        ) : (
          <Animated.View testID="order-segment-thumb" style={[styles.thumb, thumbColor, { width: segmentWidth, transform: [{ translateX }] }]} />
        ))}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { minHeight: 36, flexDirection: 'row', padding: ORDER_DOCUMENT_SEGMENT_INSET, borderRadius: 999, overflow: 'hidden' },
  rail: {
    position: 'absolute', top: ORDER_DOCUMENT_SEGMENT_INSET, right: ORDER_DOCUMENT_SEGMENT_INSET,
    bottom: ORDER_DOCUMENT_SEGMENT_INSET, left: ORDER_DOCUMENT_SEGMENT_INSET,
  },
  thumb: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 999, borderWidth: StyleSheet.hairlineWidth },
});
