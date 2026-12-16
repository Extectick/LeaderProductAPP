import { PANEL_BLUR, PANEL_BLUR_EXTENSION } from '@/components/ui/appBlurTokens';
import { useFocusEffect } from 'expo-router';
import React from 'react';
import { Platform, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppHeaderOverlay } from '@/components/ui/AppHeaderOverlay';
import { AppEdgeBlur } from '@/components/ui/AppScreenBlur';
import { APP_TOOLBAR_LAYOUT } from '@/components/ui/appToolbarLayout';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import { useNotificationViewport } from '@/context/NotificationViewportContext';
import { HelpIcon } from '@/src/features/help/components/HelpPrimitives';
import { useServicesHeaderSlot } from '@/src/features/services/headerSlotContext';

export const MOBILE_ORDER_DOCUMENT_ACTION_SIZE = 40;
export const MOBILE_ORDER_DOCUMENT_TABS_HEIGHT = 38;
const footerGap = 4;
const bottomPadding = 6;
export const MOBILE_ORDER_DOCUMENT_HEADER_HEIGHT = APP_TOOLBAR_LAYOUT.top
  + MOBILE_ORDER_DOCUMENT_ACTION_SIZE + footerGap + MOBILE_ORDER_DOCUMENT_TABS_HEIGHT + bottomPadding;

type Props = {
  visible: boolean;
  inactive?: boolean;
  onBack: () => void;
  titleSlot: React.ReactNode;
  rightSlot: React.ReactNode;
  bottomSlot: React.ReactNode;
  blurTarget?: React.RefObject<View | null>;
};

export function MobileOrderDocumentHeader({ visible, inactive = false, onBack, titleSlot, rightSlot, bottomSlot, blurTarget }: Props) {
  const colors = useAppSurfaceTheme();
  const { top } = useSafeAreaInsets();
  const { setHeaderBottomOffset } = useNotificationViewport();
  const { setHeaderOverride } = useServicesHeaderSlot();
  // The route owns the list, picker and editor headers. Publishing editor JSX
  // from a layout effect used to make every changed action render the navigator.
  useFocusEffect(React.useCallback(() => {
    setHeaderOverride({ hidden: true });
    return () => setHeaderOverride(null);
  }, [setHeaderOverride]));
  const reportHeight = React.useCallback((event: LayoutChangeEvent) => {
    const { y, height } = event.nativeEvent.layout;
    setHeaderBottomOffset(y + height);
  }, [setHeaderBottomOffset]);
  React.useLayoutEffect(() => {
    if (visible) return () => setHeaderBottomOffset(0);
    return undefined;
  }, [visible, setHeaderBottomOffset]);

  if (!visible) return null;
  return (
    <AppHeaderOverlay
      id="mobile-order-document-header"
      backdropId="mobile-order-document-backdrop"
      onLayout={reportHeight}
      topInset={Platform.OS === 'web' ? 0 : top}
      backdropExtension={PANEL_BLUR_EXTENSION}
      backdrop={
        <AppEdgeBlur
          target={blurTarget}
          edge="bottom"
          backgroundColor={colors.background}
          dark={colors.dark}
          {...PANEL_BLUR}
        />
      }
    >
      <View style={styles.content} pointerEvents={inactive ? 'none' : 'auto'}
        accessibilityElementsHidden={inactive} importantForAccessibility={inactive ? 'no-hide-descendants' : 'auto'}>
        <View style={styles.toolbar}>
          <HelpIcon name="chevron-back" label="Назад" size={22} color={colors.text} onPress={onBack}
            style={{ backgroundColor: colors.panel }} />
          <View style={styles.title}>{titleSlot}</View>
          {rightSlot}
        </View>
        {bottomSlot ? <View style={styles.footer}>{bottomSlot}</View> : null}
      </View>
    </AppHeaderOverlay>
  );
}

const styles = StyleSheet.create({
  content: {
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: APP_TOOLBAR_LAYOUT.inset,
    paddingTop: APP_TOOLBAR_LAYOUT.top,
    paddingBottom: bottomPadding,
  },
  toolbar: {
    minHeight: MOBILE_ORDER_DOCUMENT_ACTION_SIZE,
    flexDirection: 'row',
    alignItems: 'center',
    gap: APP_TOOLBAR_LAYOUT.gap,
  },
  title: { flex: 1, minWidth: 0 },
  footer: { marginTop: footerGap },
});
