import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated, Modal, Platform, Pressable, StyleSheet, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useHelpKeyboardInset } from '../help/useHelpKeyboardInset';
import { KanbanMenuClickBoundary } from './KanbanMenuClickBoundary';

export function KanbanMenuLayer({ children, mobile, anchored, onClose }: {
  children: ReactNode; mobile: boolean; anchored: boolean; onClose: () => void;
}) {
  const slide = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!mobile) return;
    const animation = Animated.timing(slide, {
      toValue: 0, duration: 180, useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [mobile, slide]);

  const layer = (
    <View style={mobile ? styles.sheetLayer : anchored ? styles.popupLayer : styles.centered}>
      <Pressable
        style={[StyleSheet.absoluteFill, (mobile || !anchored) && styles.scrim]}
        onPress={onClose}
        accessibilityLabel="Закрыть меню"
      />
      {mobile ? (
        <Animated.View style={{ transform: [{ translateY: slide.interpolate({
          inputRange: [0, 1], outputRange: [0, 260],
        }) }] }}>
          {children}
        </Animated.View>
      ) : children}
    </View>
  );
  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose}>
      {mobile ? <KanbanMenuClickBoundary>{layer}</KanbanMenuClickBoundary> : layer}
    </Modal>
  );
}

export function KanbanDetailsLayer({ children, covered, mobile, onClose }: {
  children: ReactNode; covered: boolean; mobile: boolean; onClose: () => void;
}) {
  const { top, bottom } = useSafeAreaInsets();
  const layer = useRef<View>(null);
  const [keyboardInset, setKeyboardInset] = useState(0);
  const measure = useHelpKeyboardInset(layer, !covered, setKeyboardInset);
  const content = (
    <View ref={layer} onLayout={measure} style={[StyleSheet.absoluteFill, styles.details]} pointerEvents={covered ? 'none' : 'auto'}
      accessibilityElementsHidden={covered} importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}>
      <View style={[styles.detailsBounds, !mobile && styles.centeredDetails, {
        paddingTop: top + 12, paddingBottom: Math.max(bottom, keyboardInset) + 12,
      }]}>
        {children}
      </View>
    </View>
  );
  if (Platform.OS === 'web') return <Modal transparent visible onRequestClose={onClose}>{content}</Modal>;
  // The entity viewer is a portal above the screen. Keep the draft mounted beneath it.
  return content;
}

const styles = StyleSheet.create({
  sheetLayer: { flex: 1, justifyContent: 'flex-end' },
  popupLayer: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 12 },
  scrim: { backgroundColor: '#0008' },
  details: { backgroundColor: '#0008' },
  centeredDetails: { justifyContent: 'center' },
  detailsBounds: { flex: 1, alignItems: 'center', paddingHorizontal: 12 },
});
