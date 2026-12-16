import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { appWebControlProps, appWebControlContentProps } from '@/components/ui/appWebInteraction';
import { APP_TOOLBAR_LAYOUT } from '@/components/ui/appToolbarLayout';
import { helpDevRef } from '../helpDiagnostics';
import { useHelpReducedMotion, useHelpTheme } from '../helpTheme';

type Props = {
  active: boolean;
  onPress: () => void;
  activeLabel?: string;
  label?: string;
  morphToClose?: boolean;
  testID?: string;
  busy?: boolean;
  disabled?: boolean;
  color?: string;
  anchorRef?: React.RefObject<View | null>;
};

/** Keep the same animation value when the menu opens or closes. */
export function HelpMoreCloseButton({ active, onPress, activeLabel = 'Закрыть', label = 'Действия с обращением',
  morphToClose = true, testID = 'help-header-more-close', busy = false, disabled = false, color, anchorRef }: Props) {
  const colors = useHelpTheme();
  const reduced = useHelpReducedMotion();
  const showClose = active && morphToClose;
  const progress = useRef(new Animated.Value(showClose ? 1 : 0)).current;

  useEffect(() => {
    progress.stopAnimation();
    if (reduced) {
      progress.setValue(showClose ? 1 : 0);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: showClose ? 1 : 0,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [showClose, reduced, progress]);

  return (
    <Pressable {...appWebControlProps()} ref={anchorRef ?? (node => helpDevRef('header.menu', node))}
      testID={testID} accessibilityRole="button" accessibilityLabel={showClose ? activeLabel : label}
      accessibilityState={{ expanded: active, ...(busy ? { busy: true } : {}), ...(disabled ? { disabled: true } : {}) }}
      disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: colors.panel, opacity: disabled ? 0.38 : pressed ? 0.65 : 1 }]}>
      <Animated.View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={[StyleSheet.absoluteFill, styles.icon, {
          opacity: progress.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 0, 0] }),
          transform: [
            { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] }) },
            { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0.65] }) },
          ],
        }]}>
        <Ionicons {...appWebControlContentProps()} name="ellipsis-horizontal" size={24} color={color ?? colors.text} />
      </Animated.View>
      <Animated.View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={[StyleSheet.absoluteFill, styles.icon, {
          opacity: progress.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 0, 1] }),
          transform: [
            { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ['-90deg', '0deg'] }) },
            { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.65, 1] }) },
          ],
        }]}>
        <Ionicons {...appWebControlContentProps()} name="close-outline" size={26} color={color ?? colors.text} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: APP_TOOLBAR_LAYOUT.actionSize, height: APP_TOOLBAR_LAYOUT.actionSize, borderRadius: APP_TOOLBAR_LAYOUT.actionSize / 2,
    alignItems: 'center', justifyContent: 'center' },
  icon: { alignItems: 'center', justifyContent: 'center' },
});
