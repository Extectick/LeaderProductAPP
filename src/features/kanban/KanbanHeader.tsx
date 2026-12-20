import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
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

export function KanbanViewSwitch({ listSelected, colors, onChange }: {
  listSelected: boolean; colors: Palette; onChange: (listSelected: boolean) => void;
}) {
  return (
    <View style={styles.switchRow}>
      <Pressable onPress={() => onChange(false)} accessible={false}>
        <Text style={[styles.label, { color: listSelected ? colors.secondaryText : colors.text }]}>Канбан</Text>
      </Pressable>
      <Switch accessibilityLabel="Список чатов" value={listSelected} onValueChange={onChange}
        trackColor={{ false: colors.inputBorder, true: colors.tint }} thumbColor="#fff" />
      <Pressable onPress={() => onChange(true)} accessible={false}>
        <Text style={[styles.label, { color: listSelected ? colors.text : colors.secondaryText }]}>Список чатов</Text>
      </Pressable>
    </View>
  );
}

export function KanbanHeaderAction({ label, icon, colors, onPress }: {
  label: string; icon: keyof typeof Ionicons.glyphMap; colors: Palette; onPress: () => void;
}) {
  const foreground = colors.text;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.action, { backgroundColor: pressed ? colors.inputBorder : colors.cardBackground }]}>
      <Ionicons name={icon} size={15} color={foreground} />
      <Text style={[styles.label, { color: foreground }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingBottom: 5 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 5, minHeight: 34, borderRadius: 7 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40 },
  label: { fontSize: 11, fontWeight: '600' },
});
