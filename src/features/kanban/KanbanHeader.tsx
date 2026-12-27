import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Easing, I18nManager, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, type ThemeKey } from '@/constants/Colors';
import { HelpHeaderFrame } from '../help/components/HelpHeaderFrame';
import { useHelpReducedMotion } from '../help/helpTheme';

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
  listSelected: boolean | null; colors: Palette; onChange: (listSelected: boolean) => void;
}) {
  const { fontScale } = useWindowDimensions();
  const reducedMotion = useHelpReducedMotion();
  const [switchWidth, setSwitchWidth] = useState(0);
  const position = useRef(new Animated.Value(Number(listSelected))).current;
  const segmentWidth = Math.max(0, (switchWidth - 2) / 2);
  const travel = I18nManager.isRTL ? -segmentWidth : segmentWidth;
  const translateX = position.interpolate({ inputRange: [0, 1], outputRange: [0, travel] });

  useEffect(() => {
    if (reducedMotion) {
      position.setValue(Number(listSelected));
      return;
    }
    const animation = Animated.timing(position, {
      toValue: Number(listSelected),
      duration: 190,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [listSelected, position, reducedMotion]);

  const isDark = colors === Colors.dark;
  const trackColor = isDark ? colors.disabledBackground : '#E8E9E7';
  const selectedColor = isDark ? colors.buttonDisabled : colors.cardBackground;

  return (
    <View onLayout={({ nativeEvent }) => setSwitchWidth(nativeEvent.layout.width)}
      style={[styles.switchRow, { width: 136 * Math.max(1, fontScale) }]}>
      <View pointerEvents="none" style={[styles.track, { backgroundColor: trackColor }]} />
      <Animated.View pointerEvents="none" style={[styles.highlight, {
        backgroundColor: selectedColor,
        opacity: listSelected === null ? 0 : 1,
        width: Math.max(0, segmentWidth - 2),
        transform: [{ translateX: reducedMotion ? Number(listSelected) * travel : translateX }],
      }]} />
      {[false, true].map(list => {
        const selected = listSelected === list;
        return (
          <Pressable key={String(list)} accessibilityRole="button" accessibilityState={{ selected }}
            onPress={() => onChange(list)}
            style={styles.segment}>
            <Text style={[styles.switchLabel, { color: colors.text }]}>
              {list ? 'Список' : 'Канбан'}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function KanbanAssigneeSwitch({ mineOnly, colors, onChange }: {
  mineOnly: boolean; colors: Palette; onChange: (mineOnly: boolean) => void;
}) {
  return (
    <View style={[styles.assigneeSwitch, {
      backgroundColor: colors === Colors.dark ? colors.disabledBackground : '#E8E9E7',
    }]}>
      {[false, true].map(mine => (
        <Pressable key={String(mine)} accessibilityRole="button"
          accessibilityLabel={mine ? 'Мои' : 'Все'}
          accessibilityHint={mine ? 'Назначенные вам задачи и задачи без исполнителя' : undefined}
          accessibilityState={{ selected: mineOnly === mine }} onPress={() => onChange(mine)}
          style={[styles.assigneeSegment, mineOnly === mine && {
            backgroundColor: colors === Colors.dark ? colors.buttonDisabled : colors.cardBackground,
          }]}>
          <Text style={[styles.label, { color: colors.text }]}>{mine ? 'Мои' : 'Все'}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function KanbanHeaderAction({ label, icon, colors, onPress, selected, disabled, accessibilityLabel }: {
  label: string; icon: keyof typeof Ionicons.glyphMap; colors: Palette; onPress: () => void;
  selected?: boolean; disabled?: boolean; accessibilityLabel?: string;
}) {
  const foreground = selected ? colors.tint : colors.text;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.action, {
        backgroundColor: selected ? colors.disabledBackground : undefined,
        opacity: disabled || pressed ? 0.65 : 1,
      }]}>
      <Ionicons name={icon} size={15} color={foreground} />
      <Text style={[styles.label, { color: foreground }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 0, paddingHorizontal: 12, paddingBottom: 5 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 5, minHeight: 34, borderRadius: 7 },
  assigneeSwitch: { flexDirection: 'row', borderRadius: 999, padding: 2 },
  assigneeSegment: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, minHeight: 28, borderRadius: 999 },
  switchRow: { flexDirection: 'row', maxWidth: '100%', paddingHorizontal: 1 },
  track: { position: 'absolute', top: 7, bottom: 7, left: 0, right: 0, borderRadius: 999 },
  highlight: { position: 'absolute', top: 9, bottom: 9, start: 2, borderRadius: 999 },
  segment: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  switchLabel: { fontSize: 12, fontWeight: '600', textAlign: 'center' },
  label: { fontSize: 11, fontWeight: '600' },
});
