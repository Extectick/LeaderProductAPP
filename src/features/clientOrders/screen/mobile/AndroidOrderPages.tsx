import React from 'react';
import { StyleSheet, View } from 'react-native';

// Keep visited pages measured (including their scroll positions), but never
// wait for a native pager command to reveal the selected tab.
export function AndroidOrderPages({ section, header, items }: {
  section: 'header' | 'items';
  header: React.ReactNode;
  items: React.ReactNode;
}) {
  return <View style={styles.viewport}>
    {(['header', 'items'] as const).map(page => {
      const selected = page === section;
      return <View key={page} collapsable={false}
        pointerEvents={selected ? 'auto' : 'none'}
        importantForAccessibility={selected ? 'auto' : 'no-hide-descendants'}
        style={selected ? StyleSheet.absoluteFill : styles.hidden}>
        {page === 'header' ? header : items}
      </View>;
    })}
  </View>;
}

const styles = StyleSheet.create({
  viewport: { flex: 1, minHeight: 0 },
  hidden: { ...StyleSheet.absoluteFill, opacity: 0 },
});
