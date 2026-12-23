import { useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HelpDropdown } from '../help/components/HelpDropdown';
import { helpTicketMenuFrame, type HelpTicketMenuAnchor } from '../help/helpTicketMenu';
import { HelpMobileSheet } from '../help/components/HelpPrimitives';
import { useHelpKeyboardInset } from '../help/useHelpKeyboardInset';
import { KanbanMenuClickBoundary } from './KanbanMenuClickBoundary';

export function KanbanMenuLayer({ children, mobile, anchor, actionCount, onClose }: {
  children: ReactNode;
  mobile: boolean;
  anchor?: HelpTicketMenuAnchor;
  actionCount: number;
  onClose: () => void;
}) {
  const viewport = useWindowDimensions();
  if (mobile) {
    return <HelpMobileSheet title="Действия с обращением" resizable={false} onClose={onClose} Boundary={KanbanMenuClickBoundary}>
      {children}
    </HelpMobileSheet>;
  }
  const position = anchor ?? { x: (viewport.width - 264) / 2, y: (viewport.height - actionCount * 48 - 10) / 2 };
  const frame = helpTicketMenuFrame(position, viewport, actionCount);
  return (
    <HelpDropdown {...frame} testID="kanban-ticket-dropdown" label="Закрыть действия с обращением" onClose={onClose}>
      <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: Math.max(48, viewport.height - frame.top - 18) }}>
        <KanbanMenuClickBoundary>{children}</KanbanMenuClickBoundary>
      </ScrollView>
    </HelpDropdown>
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
  scrim: { backgroundColor: '#0008' },
  detailsBounds: { flex: 1 },
  centeredDetails: { justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12 },
  bottomDetails: { justifyContent: 'flex-end' },
});
