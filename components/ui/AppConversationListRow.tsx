import React from 'react';
import { Pressable, StyleSheet, View, type PressableProps } from 'react-native';
import { APP_TOOLBAR_LAYOUT } from './appToolbarLayout';
import { useAppSurfaceTheme } from './appSurfaceTokens';

export const APP_CONVERSATION_ROW_MIN_HEIGHT = 76;

type Props = PressableProps & {
  children: React.ReactNode;
  leading?: React.ReactNode;
  edgeColor?: string;
  selected?: boolean;
  muted?: boolean;
  reducedMotion?: boolean;
  backgroundColor?: string;
  ids?: { root?: string };
};

export function AppConversationListRow({
  children,
  leading,
  edgeColor,
  selected,
  muted = false,
  reducedMotion = false,
  backgroundColor,
  ids,
  disabled = false,
  accessibilityRole = 'button',
  accessibilityState,
  style,
  ...props
}: Props) {
  const colors = useAppSurfaceTheme();
  return (
    <Pressable
      {...props}
      testID={ids?.root ?? props.testID}
      disabled={disabled}
      accessibilityRole={accessibilityRole}
      accessibilityState={{ selected, disabled: Boolean(disabled), ...accessibilityState }}
      style={state => ({
        ...styles.row,
        opacity: disabled ? 0.5 : 1,
        backgroundColor: selected ? colors.soft
          : backgroundColor ?? (muted ? colors.closedBackground : state.pressed ? colors.soft : 'transparent'),
        transform: [{ scaleY: state.pressed && !reducedMotion ? 0.988 : 1 }],
        ...StyleSheet.flatten(typeof style === 'function' ? style(state) : style),
      })}
    >
      {edgeColor ? (
        <View testID="app-conversation-row-edge" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
          style={[styles.edge, { backgroundColor: edgeColor }]} />
      ) : null}
      {leading != null ? <View style={styles.leading}>{leading}</View> : null}
      <View style={styles.body}>{children}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: APP_CONVERSATION_ROW_MIN_HEIGHT,
    paddingHorizontal: APP_TOOLBAR_LAYOUT.inset,
    paddingVertical: 12,
    gap: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  leading: { width: 52, height: 48, justifyContent: 'center' },
  body: { flex: 1, minWidth: 0 },
  edge: {
    position: 'absolute', left: 0, top: 6, bottom: 6, width: 5, opacity: 0.62,
    borderTopRightRadius: 5, borderBottomRightRadius: 5,
  },
});
