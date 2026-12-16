import React from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, Text, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { AppConversationListRow } from './AppConversationListRow';
import { useAppSurfaceTheme } from './appSurfaceTokens';
import { APP_TOOLBAR_LAYOUT as toolbar } from './appToolbarLayout';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];
type Props = Omit<PressableProps, 'children' | 'style'> & {
  title: string;
  caption?: string;
  detail?: string | null;
  icon?: IconName;
  leading?: React.ReactNode;
  trailingIcon?: IconName | null;
  selected?: boolean;
  selectedBackgroundColor?: string;
  warning?: string;
  inset?: number;
  style?: StyleProp<ViewStyle>;
  onContextMenu?: (event: unknown) => void;
};

export const AppPickerListRow = React.memo(function AppPickerListRow({
  title, caption, detail, icon, leading, trailingIcon, selected = false,
  selectedBackgroundColor, warning, inset = 0, style, ...pressableProps
}: Props) {
  const colors = useAppSurfaceTheme();
  const indicator = trailingIcon === undefined && selected ? 'check' : trailingIcon;
  const leadingContent = leading ?? (icon ? (
    <View style={[styles.icon, { backgroundColor: colors.panel }]}>
      <MaterialCommunityIcons name={icon} size={18} color={selected ? colors.accentText : colors.muted} />
    </View>
  ) : null);

  return (
    <View>
      <AppConversationListRow
        {...pressableProps}
        accessibilityLabel={pressableProps.accessibilityLabel ?? [caption, title, detail, warning].filter(Boolean).join('. ')}
        reducedMotion
        selected={selected}
        style={[
          styles.row,
          inset > 0 && { paddingLeft: toolbar.inset + inset },
          selected && selectedBackgroundColor ? { backgroundColor: selectedBackgroundColor } : null,
          style,
        ]}
      >
        <View style={styles.layout}>
          {leadingContent}
          <View style={styles.text}>
            {caption ? <Text numberOfLines={1} style={[styles.detail, { color: colors.muted }]}>{caption}</Text> : null}
            <Text numberOfLines={2} style={[styles.title, { color: warning ? colors.danger : colors.text }]}>{title}</Text>
            {warning ? (
              <View style={styles.detailRow}>
                {detail ? <Text numberOfLines={2} style={[styles.detail, styles.warningDetail, { color: colors.muted }]}>{detail}</Text> : null}
                <View style={styles.warning}>
                  <MaterialCommunityIcons name="alert-circle-outline" size={12} color={colors.danger} />
                  <Text style={[styles.warningText, { color: colors.danger }]}>{warning}</Text>
                </View>
              </View>
            ) : detail ? <Text numberOfLines={2} style={[styles.detail, { color: colors.muted }]}>{detail}</Text> : null}
          </View>
          {indicator ? (
            <MaterialCommunityIcons name={indicator} size={19} color={selected ? colors.accentText : colors.muted} />
          ) : null}
        </View>
      </AppConversationListRow>
      <View
        pointerEvents="none"
        style={[styles.divider, { backgroundColor: colors.line, left: toolbar.inset + inset }]}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  row: { minHeight: 52, paddingHorizontal: toolbar.inset, paddingVertical: 7 },
  layout: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: 14, lineHeight: 19, fontWeight: '600', includeFontPadding: false },
  detail: { fontSize: 12, lineHeight: 16, includeFontPadding: false },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  warningDetail: { flex: 1, minWidth: 0 },
  warning: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  warningText: { fontSize: 11, lineHeight: 14, fontWeight: '600', includeFontPadding: false },
  divider: { position: 'absolute', bottom: 0, right: toolbar.inset, height: StyleSheet.hairlineWidth },
});
