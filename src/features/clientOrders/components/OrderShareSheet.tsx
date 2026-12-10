import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import { HelpSheet } from '@/src/features/help/components/HelpPrimitives';
import type { useOrderShareActions } from '../hooks/useOrderShareActions';

type Sharing = Pick<ReturnType<typeof useOrderShareActions>, 'dismiss' | 'run' | 'working' | 'options' | 'feedback' | 'loadingCache'>;
type Action = Parameters<Sharing['run']>[0];
type ActionIcon = React.ComponentProps<typeof MaterialCommunityIcons>['name'];
const icons: Record<Action, ActionIcon> = { link: 'link-variant', xlsx: 'file-excel-outline', docx: 'file-word-outline' };

export function OrderShareSheet({ online, sharing }: { online: boolean; sharing: Sharing }) {
  const theme = useAppSurfaceTheme();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [atTop, setAtTop] = React.useState(true);
  const { dismiss, run, working, options, feedback, loadingCache } = sharing;
  const disabled = working !== null;
  const hasSavedFile = options.some(option => option.file);
  const status = feedback || (!online && !hasSavedFile
    ? loadingCache ? 'Ищу сохранённые файлы…' : 'Подключитесь к сети, чтобы подготовить предложение.'
    : '');

  const actionRow = (action: Action, label: string, file?: Parameters<Sharing['run']>[1], note?: string | null) => (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, busy: working === action }}
      disabled={disabled}
      onPress={() => void run(action, file)}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.soft }]}
    >
      <View style={[styles.icon, { backgroundColor: theme.soft }]}>
        <MaterialCommunityIcons name={icons[action]} size={23} color={theme.accentText} />
      </View>
      <View style={styles.labels}>
        <Text style={[styles.label, { color: disabled && working !== action ? theme.muted : theme.text }]}>{label}</Text>
        {note ? <Text style={[styles.note, { color: theme.muted }]}>{note}</Text> : null}
      </View>
      {working === action ? <ActivityIndicator size="small" color={theme.accentText} /> : null}
    </Pressable>
  );

  return (
    <HelpSheet title="Поделиться с клиентом" onClose={dismiss} scrollOffset={atTop ? 0 : 1}>
      <ScrollView
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={32}
        onScroll={event => setAtTop(event.nativeEvent.contentOffset.y <= 1)}
        style={{ maxHeight: Math.max(100, height - insets.top - insets.bottom - 160) }}
      >
        {online || hasSavedFile ? (
          <View style={[styles.actions, { backgroundColor: theme.incoming }]}>
            {online ? actionRow('link', 'Скопировать ссылку') : null}
            {options.map(({ format, name, file, cachedLabel }) => (
              <React.Fragment key={format}>
                {online ? actionRow(format, `Отправить ${name}`) : null}
                {file && (!online || feedback && !working)
                  ? actionRow(format, `Отправить сохранённый ${name}`, file, cachedLabel)
                  : null}
              </React.Fragment>
            ))}
          </View>
        ) : null}
        {status ? <Text accessibilityLiveRegion="polite" style={[styles.status, { color: theme.muted }]}>{status}</Text> : null}
      </ScrollView>
    </HelpSheet>
  );
}

const styles = StyleSheet.create({
  actions: { borderRadius: 16, overflow: 'hidden' },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, gap: 12 },
  icon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  labels: { flex: 1, gap: 3 },
  label: { fontSize: 16, lineHeight: 22 },
  note: { fontSize: 13, lineHeight: 18 },
  status: { fontSize: 14, lineHeight: 20, paddingHorizontal: 12, paddingTop: 12 },
});
