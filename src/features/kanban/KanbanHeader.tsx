import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, type ThemeKey } from '@/constants/Colors';
import { HelpHeaderFrame } from '../help/components/HelpHeaderFrame';

type Palette = (typeof Colors)[ThemeKey];

export function KanbanHeader({ onBack, actions, title = 'Канбан' }: {
  onBack: () => void; actions: ReactNode; title?: string;
}) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: top }}>
      <HelpHeaderFrame onBack={onBack} reserveEyebrow eyebrow="Пожелания и ошибки" title={title} />
      <View style={styles.actions}>{actions}</View>
    </View>
  );
}

export function KanbanHeaderAction({ label, shortLabel, icon, colors, selected, onPress }: {
  label: string; shortLabel?: string; icon: keyof typeof Ionicons.glyphMap; colors: Palette; selected?: boolean; onPress: () => void;
}) {
  const foreground = selected ? colors.tint : colors.text;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { selected }} onPress={onPress}
      style={({ pressed }) => [styles.action, { backgroundColor: selected || pressed ? colors.inputBorder : 'transparent' }]}>
      <Ionicons name={icon} size={15} color={foreground} />
      <Text style={[styles.label, { color: foreground }]}>{shortLabel ?? label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 2, paddingHorizontal: 8, paddingBottom: 5 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 5, minHeight: 34, borderRadius: 7 },
  label: { fontSize: 11, fontWeight: '600' },
});
