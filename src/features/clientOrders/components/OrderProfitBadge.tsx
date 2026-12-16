import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import { withColorOpacity, type formatOrderProfitFigure } from '../lib/orderPresentation';

type Props = {
  figure: NonNullable<ReturnType<typeof formatOrderProfitFigure>>;
  accessibilityLabel?: string;
  edgeExtension?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function OrderProfitBadge({ figure, accessibilityLabel, edgeExtension, style, testID }: Props) {
  const { dark, green, danger, muted } = useAppSurfaceTheme();
  const neutral = dark ? muted : '#475569';
  const colors = dark ? { success: green, danger, neutral } : { success: '#166338', danger: '#A52E32', neutral };
  const ink = colors[figure.tone];

  return (
    <View testID={testID} pointerEvents="none" accessible={accessibilityLabel ? true : undefined}
      accessibilityRole={accessibilityLabel ? 'text' : undefined} accessibilityLabel={accessibilityLabel}
      style={[styles.badge, edgeExtension !== undefined && styles.edgeBadge, style]}>
      <LinearGradient pointerEvents="none"
        colors={[withColorOpacity(ink, 0.02), withColorOpacity(ink, 0.13)]}
        start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }}
        style={[
          StyleSheet.absoluteFill, styles.surface,
          edgeExtension !== undefined && {
            right: -edgeExtension, borderTopRightRadius: 0, borderBottomRightRadius: 0,
            borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: withColorOpacity(ink, 0.34),
          },
        ]} />
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.15}
        style={[styles.text, styles.amount, { color: ink }]}>{figure.amountText}</Text>
      {figure.markupText ? (
        <>
          <View style={[styles.divider, { backgroundColor: withColorOpacity(neutral, 0.35) }]} />
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.15}
            style={[styles.text, styles.markup, { color: neutral }]}>{figure.markupText}</Text>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { minWidth: 0, maxWidth: '100%', alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6 },
  edgeBadge: { alignSelf: 'flex-end', paddingLeft: 7, paddingRight: 0 },
  surface: { borderRadius: 6 },
  text: { fontSize: 9, lineHeight: 12, fontVariant: ['tabular-nums'], includeFontPadding: false, textAlign: 'right' },
  amount: { flexShrink: 1, minWidth: 0, fontWeight: '700' },
  divider: { width: StyleSheet.hairlineWidth, height: 7, flexShrink: 0 },
  markup: { flexShrink: 1, fontWeight: '500' },
});
