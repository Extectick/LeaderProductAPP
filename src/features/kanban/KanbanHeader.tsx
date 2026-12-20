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

export function KanbanViewSwitch({ listSelected, colors, onChange }: {
  listSelected: boolean; colors: Palette; onChange: (listSelected: boolean) => void;
}) {
  return (
    <View style={[styles.switchRow, { backgroundColor: colors.cardBackground }]}>
      {[false, true].map(list => {
        const selected = listSelected === list;
        return (
          <Pressable key={String(list)} accessibilityRole="button" accessibilityState={{ selected }}
            onPress={() => onChange(list)}
            style={({ pressed }) => [styles.segment, { borderColor: selected ? colors.tint : 'transparent', opacity: pressed ? 0.65 : 1 }]}>
            <Text style={[styles.label, { color: selected ? colors.text : colors.secondaryText }]}>{list ? 'Список' : 'Канбан'}</Text>
          </Pressable>
        );
      })}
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
      style={({ pressed }) => [styles.action, { opacity: pressed ? 0.65 : 1 }]}>
      <Ionicons name={icon} size={15} color={foreground} />
      <Text style={[styles.label, { color: foreground }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingBottom: 5 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 5, minHeight: 34, borderRadius: 7 },
  switchRow: { flexDirection: 'row', padding: 2, borderRadius: 9 },
  segment: { minHeight: 34, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 10, borderRadius: 7, borderWidth: 1 },
  label: { fontSize: 11, fontWeight: '600' },
});
