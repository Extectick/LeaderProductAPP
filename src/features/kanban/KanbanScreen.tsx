import { AppWorkspaceHeader } from '@/components/ui/AppWorkspaceHeader';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOptionalLastServiceRoute } from '@/src/features/navigation/LastServiceRouteContext';
import { Colors, type ThemeKey } from '@/constants/Colors';
import { AuthContext } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { httpRequest } from '@/src/shared/api/httpClient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useContext, useRef, useState } from 'react';
import {
  Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions,
} from 'react-native';
import { ActivityIndicator } from 'react-native-paper';
import { Draggable, DropColumn } from './KanbanDrag';
import { connectKanban } from './kanbanSocket';

import { columns, allowedStatuses, categoryLabels, type Ticket, type Status, type Board } from './board';

type Palette = (typeof Colors)[ThemeKey];

export default function KanbanScreen() {
  const auth = useContext(AuthContext);
  const userId = Number(auth?.profile?.id);
  return auth?.isAuthenticated && userId > 0 ? <KanbanBoard key={userId} userId={userId} /> : null;
}

function KanbanBoard({ userId }: { userId: number }) {
  const { theme } = useTheme();
  const colors = Colors[theme as ThemeKey] ?? Colors.light;
  const { width } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const router = useRouter();
  const lastService = useOptionalLastServiceRoute();
  const [boardWidth, setBoardWidth] = useState(width);
  const wide = boardWidth >= 900;
  const [board, setBoard] = useState<Board | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const active = useRef(false);
  const dragging = useRef(false);
  const dirty = useRef(false);
  const pending = useRef(false);
  const readRef = useRef<AbortController | null>(null);
  const retry = useRef<ReturnType<typeof setTimeout> | null>(null);

  const deny = useCallback(() => {
    readRef.current?.abort();
    readRef.current = null;
    dirty.current = false;
    if (retry.current) clearTimeout(retry.current);
    retry.current = null;
    setBoard(null);
    setSelectedId(null);
    setLoadError('Доступ к канбану выдаёт администратор.');
  }, []);

  const load = useCallback(async function refresh() {
    if (!active.current) return;
    dirty.current = true;
    if (pending.current || dragging.current || readRef.current) return;
    dirty.current = false;
    if (retry.current) clearTimeout(retry.current);
    retry.current = null;
    const controller = new AbortController();
    readRef.current = controller;
    try {
      const response = await httpRequest<undefined, Board>('/api/kanban/board', { expectedUserId: userId, signal: controller.signal });
      if (controller.signal.aborted) return;
      if ([401, 403, 404].includes(response.status)) {
        deny();
      } else if (response.ok && response.data) {
        if (dragging.current) {
          dirty.current = true;
          return;
        }
        setBoard(response.data);
        setLoadError('');
      } else {
        setLoadError('Не удалось загрузить доску. Ожидаем подключения.');
        retry.current = setTimeout(() => void refresh(), 5_000);
      }
    } finally {
      if (readRef.current === controller) {
        readRef.current = null;
        if (dirty.current && !dragging.current) void refresh();
      }
    }
  }, [deny, userId]);

  useFocusEffect(useCallback(() => {
    active.current = true;
    void load();
    const connection = connectKanban(userId, () => void load(), deny);
    return () => {
      active.current = false;
      dragging.current = false;
      connection.disconnect();
      readRef.current?.abort();
      readRef.current = null;
      dirty.current = false;
      if (retry.current) clearTimeout(retry.current);
      retry.current = null;
    };
  }, [deny, load, userId]));

  function onDragChange(value: boolean) {
    dragging.current = value;
    if (!value && dirty.current) void load();
  }

  const selected = board?.tickets.find((ticket) => ticket.id === selectedId);
  const viewerId = board?.userId ?? userId;

  async function move(ticket: Ticket, status: Status) {
    if (pending.current || !allowedStatuses(ticket, viewerId).includes(status)) return;
    pending.current = true;
    setBusy(true);
    setError('');
    setSelectedId(null);
    try {
      const response = await httpRequest<{ status: Status; updatedAt: string }, { ok: boolean }>(
        `/api/kanban/tickets/${ticket.id}`, { method: 'PATCH', expectedUserId: userId,
          body: { status, updatedAt: ticket.updatedAt } },
      );
      if (!active.current) return;
      if (response.status === 401 || response.status === 403) deny();
      else if (!response.ok) setError(response.status === 409
        ? 'Обращение изменилось. Доска обновлена.' : response.message || 'Не удалось изменить статус.');
    } catch {
      if (active.current) setError('Не удалось изменить статус.');
    } finally {
      pending.current = false;
      setBusy(false);
      void load();
    }
  }

  return (
    <View style={[styles.page, { backgroundColor: colors.background, paddingTop: top, paddingBottom: bottom }]}>
      <View style={[styles.header, { borderBottomColor: colors.inputBorder }]}>
        <AppWorkspaceHeader colors={{ panel: colors.cardBackground, text: colors.text, muted: colors.secondaryText }} contentSurface="plain"
          leading={<Action label="К сервисам" icon="arrow-back" iconOnly colors={colors} onPress={() => {
            lastService?.clearLastServiceRoute();
            router.replace('/services');
          }} />}>
          <Text accessibilityRole="header" style={[styles.pageTitle, { color: colors.text }]}>Канбан</Text>
        </AppWorkspaceHeader>
      </View>
      {!board ? (
        <View style={styles.center}>
          {loadError ? <Text accessibilityRole="alert" style={{ color: colors.text }}>{loadError}</Text>
            : <ActivityIndicator color={colors.tint} accessibilityLabel="Загружаем канбан" />}
        </View>
      ) : (
        <>
          {error || loadError ? (
            <Text accessibilityLiveRegion="polite" style={[styles.feedback, { color: colors.error }]}>{error || loadError}</Text>
          ) : null}
          <ScrollView horizontal onLayout={(event) => setBoardWidth(event.nativeEvent.layout.width)} style={styles.board} contentContainerStyle={styles.columns}>
            {columns.map((column, index) => {
              const tickets = board.tickets.filter((ticket) => ticket.status === column.key);
              const statusColor = [colors.secondaryText, colors.tint, colors.tint, colors.tint, colors.success][index];
              return (
                <View key={column.key} style={[
                  styles.column, { width: wide ? Math.max(240, (boardWidth - 24 - 12 * (columns.length - 1)) / columns.length) : Math.max(180, Math.min(boardWidth - 44, 345)),
                    borderColor: colors.inputBorder, backgroundColor: colors.cardBackground },
                ]}>
                  <DropColumn onDropTask={(id) => {
                    const ticket = board.tickets.find((item) => item.id === id);
                    if (ticket) void move(ticket, column.key);
                  }}>
                    <View style={styles.columnHeader}>
                      <View style={[styles.dot, { backgroundColor: statusColor }]} />
                      <Text accessibilityRole="header" style={{ color: colors.text, fontWeight: '700', fontSize: 16 }}>{column.title}</Text>
                      <Text style={[styles.count, { color: colors.secondaryText }]}>{tickets.length}</Text>
                    </View>
                    <ScrollView nestedScrollEnabled contentContainerStyle={styles.cards}>
                      {tickets.length === 0 ? <Text style={{ color: colors.secondaryText }}>Пока нет обращений</Text> : null}
                      {tickets.map((ticket) => {
                        const movable = allowedStatuses(ticket, viewerId).length > 0;
                        const card = (
                          <View style={[styles.task, { borderColor: colors.inputBorder, backgroundColor: colors.background }]}>
                            <Pressable accessibilityRole="button" onPress={() => router.push({
                              pathname: '/services/feedback', params: { feedbackId: String(ticket.id), from: 'kanban' },
                            })} style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1, gap: 5 })}>
                              <Text style={{ color: colors.secondaryText }}>#{ticket.id} · {categoryLabels[ticket.category]}</Text>
                              <Text style={[styles.taskTitle, { color: colors.text }]}>{ticket.subject}</Text>
                              <Text style={{ color: colors.secondaryText }}>Автор: {ticket.ownerName || '—'}</Text>
                              <Text style={{ color: colors.secondaryText }}>{ticket.assigneeName ? `Исполнитель: ${ticket.assigneeName}` : 'Без исполнителя'}</Text>
                              {ticket.unreadCount > 0 ? <Text style={{ color: colors.tint }}>Непрочитано: {ticket.unreadCount}</Text> : null}
                            </Pressable>
                            {movable ? <Action label="Изменить статус" icon="swap-horizontal" colors={colors} compact disabled={busy}
                              onPress={() => setSelectedId(ticket.id)} /> : null}
                          </View>
                        );
                        return movable && !busy ? (
                          <Draggable key={ticket.id} id={ticket.id} onDragChange={onDragChange}>{card}</Draggable>
                        ) : <View key={ticket.id}>{card}</View>;
                      })}
                    </ScrollView>
                  </DropColumn>
                </View>
              );
            })}
          </ScrollView>
        </>
      )}
      {selected ? <Modal transparent visible onRequestClose={() => setSelectedId(null)}>
        <View style={styles.overlay}>
          <View accessibilityViewIsModal style={[styles.dialog, { backgroundColor: colors.cardBackground }]}>
            <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Изменить статус</Text>
            {columns.filter((column) => allowedStatuses(selected, viewerId).includes(column.key)).map((column) =>
              <Action key={column.key} label={column.title} colors={colors} onPress={() => void move(selected, column.key)} />)}
            <Action label="Отмена" colors={colors} onPress={() => setSelectedId(null)} />
          </View>
        </View>
      </Modal> : null}
    </View>
  );
}

function Action({ label, icon, colors, disabled, compact, iconOnly, onPress }: {
  label: string; icon?: keyof typeof Ionicons.glyphMap; colors: Palette;
  disabled?: boolean; compact?: boolean; iconOnly?: boolean; onPress: () => void;
}) {
  const foreground = colors.text;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.action, compact && styles.compactAction, iconOnly && styles.iconAction, {
        backgroundColor: colors.cardBackground,
        borderColor: colors.inputBorder,
        opacity: disabled ? 0.5 : pressed ? 0.75 : 1,
      }]}>
      {icon ? <Ionicons name={icon} size={17} color={foreground} /> : null}
      {iconOnly ? null : <Text style={{ color: foreground, fontWeight: '600', fontSize: compact ? 12 : 14 }}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, gap: 12 },
  header: { borderBottomWidth: StyleSheet.hairlineWidth },
  pageTitle: { fontSize: 20, fontWeight: '700' },
  feedback: { paddingHorizontal: 12, paddingBottom: 8 },
  board: { flex: 1 },
  columns: { padding: 12, gap: 12 },
  column: { borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  columnHeader: { flexDirection: 'row', alignItems: 'center', gap: 7, padding: 10, minHeight: 56 },
  count: { marginRight: 'auto', fontVariant: ['tabular-nums'] },
  dot: { width: 8, height: 8, borderRadius: 4 },
  cards: { gap: 8, paddingHorizontal: 10, paddingBottom: 12 },
  task: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 8 },
  taskTitle: { fontSize: 15, fontWeight: '700' },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 10, borderRadius: 9, borderWidth: 1 },
  compactAction: { minHeight: 34, paddingHorizontal: 7, gap: 4 },
  iconAction: { width: 40, paddingHorizontal: 0, justifyContent: 'center', borderRadius: 20 },
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 12, backgroundColor: '#0008' },
  dialog: { width: '100%', maxWidth: 420, gap: 8, padding: 16, borderRadius: 16 },
  heading: { fontSize: 19, fontWeight: '700', flexShrink: 1 },
});
