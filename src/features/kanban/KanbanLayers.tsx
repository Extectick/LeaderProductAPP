import { useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HelpMobileSheet } from '../help/components/HelpPrimitives';
import { useHelpKeyboardInset } from '../help/useHelpKeyboardInset';
import { KanbanMenuClickBoundary } from './KanbanMenuClickBoundary';

export function KanbanMenuLayer({ children, mobile, anchored, onClose }: {
  children: ReactNode; mobile: boolean; anchored: boolean; onClose: () => void;
}) {
  if (mobile) {
    return <HelpMobileSheet title="Действия с обращением" resizable={false} onClose={onClose} Boundary={KanbanMenuClickBoundary}>
      {children}
    </HelpMobileSheet>;
  }
  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose}>
      <View style={anchored ? styles.popupLayer : styles.centered}>
        <Pressable style={[StyleSheet.absoluteFill, !anchored && styles.scrim]} onPress={onClose} accessibilityLabel="Закрыть меню" />
        {children}
      </View>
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
    <View ref={layer} onLayout={measure} style={[StyleSheet.absoluteFill, styles.scrim]} pointerEvents={covered ? 'none' : 'auto'}
      accessibilityElementsHidden={covered} importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}>
      <View style={[styles.detailsBounds, mobile ? styles.bottomDetails : styles.centeredDetails, {
        paddingTop: top + 12, paddingBottom: mobile ? keyboardInset : Math.max(bottom, keyboardInset) + 12,
      }]}>
        {children}
      </View>
    </View>
  );
  if (Platform.OS === 'web') return <Modal transparent visible onRequestClose={onClose}>{content}</Modal>;
  if (mobile && Platform.OS === 'ios') return (
    <KeyboardAvoidingView behavior="padding" style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <View style={styles.detailsBounds}>{content}</View>
    </KeyboardAvoidingView>
  );
  // The entity viewer is a portal above the screen. Keep the draft mounted beneath it.
  return content;
}

const styles = StyleSheet.create({
  popupLayer: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 12 },
  scrim: { backgroundColor: '#0008' },
  detailsBounds: { flex: 1 },
  centeredDetails: { justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12 },
  bottomDetails: { justifyContent: 'flex-end' },
});
