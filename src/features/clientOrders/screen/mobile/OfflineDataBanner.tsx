import React from 'react';
import { StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';

function timestamp(value: string | null) {
  return value && Number.isFinite(Date.parse(value))
    ? new Date(value).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })
    : null;
}

export function OfflineProductDataNote({ online, syncedAt }: { online: boolean; syncedAt: string | null }) {
  if (online) return null;
  const date = timestamp(syncedAt);
  return <Text testID="offline-product-freshness" style={styles.productNote}>
    {date ? `Цены и остатки обновлены ${date}` : 'Офлайн-данные цен и остатков ещё не загружены'}
  </Text>;
}

const styles = StyleSheet.create({
  productNote: { paddingHorizontal: 12, paddingVertical: 3, color: '#64748B', fontSize: 11, lineHeight: 14 },
});
