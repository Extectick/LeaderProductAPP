import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { APP_TOOLBAR_LAYOUT } from '@/components/ui/appToolbarLayout';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';

const dayAndMonth = new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC', day: 'numeric', month: 'long' });

export const OrdersShipmentDateHeading = React.memo(function OrdersShipmentDateHeading({ day, today }: {
  day: string | null;
  today: string;
}) {
  const colors = useAppSurfaceTheme();
  const date = day ? new Date(`${day}T00:00:00Z`) : null;
  const year = day?.slice(0, 4);
  const showYear = year && year !== today.slice(0, 4);
  const label = date ? `${dayAndMonth.format(date)}${showYear ? ` ${year}` : ''}` : 'Без даты отгрузки';

  return (
    <View style={[styles.row, { backgroundColor: colors.panel }]}>
      <Text accessibilityRole="header" style={[styles.label, { color: colors.muted }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  row: { paddingHorizontal: APP_TOOLBAR_LAYOUT.inset, paddingVertical: 5 },
  label: { fontSize: 11, lineHeight: 15, fontWeight: '600', fontVariant: ['tabular-nums'], includeFontPadding: false },
});
