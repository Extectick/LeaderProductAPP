import React from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import type { FlashListProps, FlashListRef } from '@shopify/flash-list';

type ListElement<Row> = React.ReactElement<FlashListProps<Row> & React.RefAttributes<FlashListRef<Row>>>;

const MAX_LAYOUT_WAIT_MS = 3_500;

type Slide<Row> = {
  previousVersion: number;
  previousList: ListElement<Row>;
  distance: number;
  progress: Animated.Value;
};

export function OrdersShipmentViewport<Row>({ windowKey, enabled, reducedMotion, direction, list }: {
  windowKey: string;
  enabled: boolean;
  reducedMotion: boolean;
  direction: -1 | 1;
  list: ListElement<Row>;
}) {
  const [motion, setMotion] = React.useState<{ key: string; version: number; slide: Slide<Row> | null }>(
    { key: windowKey, version: 0, slide: null },
  );
  const lastList = React.useRef(list);
  const viewportHeight = React.useRef(0);
  const animating = React.useRef<Slide<Row> | null>(null);
  const frame = React.useRef(0);

  if (motion.key !== windowKey) {
    // Keep the last painted recycler mounted at its real scroll offset. If a
    // second jump overtakes an incoming layout, keep the same visible recycler.
    const previous = motion.slide && animating.current !== motion.slide
      ? { version: motion.slide.previousVersion, list: motion.slide.previousList }
      : { version: motion.version, list: lastList.current };
    const canStage = enabled && viewportHeight.current > 0
      && Boolean(previous.list.props.data?.length && list.props.data?.length);
    setMotion({ key: windowKey, version: motion.version + 1, slide: canStage ? {
      previousVersion: previous.version,
      previousList: previous.list,
      distance: reducedMotion ? 0 : direction * viewportHeight.current,
      progress: new Animated.Value(0),
    } : null });
  } else if (!enabled && motion.slide) {
    setMotion({ ...motion, slide: null });
  }

  const { slide } = motion;
  React.useLayoutEffect(() => { lastList.current = list; }, [list]);
  React.useLayoutEffect(() => () => {
    cancelAnimationFrame(frame.current);
    if (animating.current === slide) animating.current = null;
    slide?.progress.stopAnimation();
  }, [slide]);
  React.useEffect(() => {
    if (!slide) return;
    const timer = setTimeout(() => {
      if (animating.current === slide) return;
      setMotion(current => current.slide === slide ? { ...current, slide: null } : current);
    }, MAX_LAYOUT_WAIT_MS);
    return () => clearTimeout(timer);
  }, [slide]);

  const onLoad: NonNullable<FlashListProps<Row>['onLoad']> = info => {
    list.props.onLoad?.(info);
    if (!slide || animating.current === slide) return;
    cancelAnimationFrame(frame.current);
    // FlashList issues its initial native scroll during layout. Let that frame
    // settle before moving the incoming list into the viewport.
    frame.current = requestAnimationFrame(() => {
      const finish = () => setMotion(current => current.slide === slide ? { ...current, slide: null } : current);
      if (!slide.distance || reducedMotion) {
        finish();
        return;
      }
      animating.current = slide;
      Animated.timing(slide.progress, {
        toValue: 1, duration: 320, easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web', isInteraction: false,
      }).start(({ finished }) => {
        if (finished) finish();
      });
    });
  };

  const from = slide?.progress.interpolate({ inputRange: [0, 1], outputRange: [0, -slide.distance] });
  const to = slide?.progress.interpolate({ inputRange: [0, 1], outputRange: [slide.distance, 0] });

  return (
    <View style={styles.viewport} onLayout={event => { viewportHeight.current = event.nativeEvent.layout.height; }}>
      {slide ? (
        <Animated.View key={slide.previousVersion} testID="orders-shipment-outgoing" pointerEvents="none"
          accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
          style={[StyleSheet.absoluteFill, { transform: [{ translateY: from ?? 0 }] }]}
        >
          {React.cloneElement(slide.previousList, {
            ref: null, nativeID: undefined, scrollEnabled: false,
            onLoad: undefined, onLayout: undefined, onScroll: undefined,
            onScrollBeginDrag: undefined, onScrollEndDrag: undefined, onContentSizeChange: undefined,
          })}
        </Animated.View>
      ) : null}
      <Animated.View key={motion.version} testID="orders-shipment-current" pointerEvents={slide ? 'none' : 'auto'}
        accessibilityElementsHidden={Boolean(slide)} importantForAccessibility={slide ? 'no-hide-descendants' : 'auto'}
        style={[StyleSheet.absoluteFill, { opacity: slide?.distance === 0 ? 0 : 1, transform: [{ translateY: to ?? 0 }] }]}
      >
        {React.cloneElement(list, { onLoad })}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({ viewport: { flex: 1, overflow: 'hidden' } });
