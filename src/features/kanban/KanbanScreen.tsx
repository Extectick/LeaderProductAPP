import { purgeDeletedFeedback } from '../feedback/feedbackSession';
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
  Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions,
} from 'react-native';
import { ActivityIndicator } from 'react-native-paper';
import { Draggable, DropColumn, type MenuAnchor } from './KanbanDrag';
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
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const router = useRouter();
  const lastService = useOptionalLastServiceRoute();
  const [boardWidth, setBoardWidth] = useState(width);
  const columnWidth = boardWidth >= 900
    ? Math.max(180, Math.floor(boardWidth / columns.length))
    : Math.max(180, Math.min(boardWidth - 36, 345));
  const [board, setBoard] = useState<Board | null>(null);
  const [menu, setMenu] = useState<{ id: number; anchor?: MenuAnchor } | null>(null);
  const [deletion, setDeletion] = useState<Ticket | null>(null);
  const [dragId, setDragId] = useState<number | null>(null);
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
    setDeletion(null);
    dragging.current = false;
    setDragId(null);
    setMenu(null);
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
      setDragId(null);
      setMenu(null);
      setDeletion(null);
      connection.disconnect();
      readRef.current?.abort();
      readRef.current = null;
      dirty.current = false;
      if (retry.current) clearTimeout(retry.current);
      retry.current = null;
    };
  }, [deny, load, userId]));

  function onDragChange(id: number | null) {
    dragging.current = id !== null;
    setDragId(id);
    if (id === null && dirty.current) void load();
  }

  const selected = board?.tickets.find((ticket) => ticket.id === menu?.id);
  const dragged = board?.tickets.find((ticket) => ticket.id === dragId);
  const viewerId = board?.userId ?? userId;
  const choices = selected ? allowedStatuses(selected, viewerId) : [];

  async function mutate(ticket: Ticket, status: Status | 'delete') {
    if (pending.current) return;
    if (status === ticket.status) return;
    if (status === 'delete' ? !ticket.canDelete : !allowedStatuses(ticket, viewerId).includes(status)) {
      setError('У вас нет прав на это действие с обращением.');
      return;
    }
    pending.current = true;
    // Stop a pre-mutation request from overwriting the new board after the response.
    readRef.current?.abort();
    readRef.current = null;
    setBusy(true);
    setError('');
    setMenu(null);
    setDeletion(null);
    const fallback = status === 'delete' ? 'Не удалось удалить обращение.' : 'Не удалось изменить статус.';
    try {
      const response = await httpRequest<{ status?: Status; updatedAt: string; confirm?: 'DELETE_FEEDBACK' }, { ok: boolean }>(
        `/api/kanban/tickets/${ticket.id}${status === 'delete' ? '/permanent' : ''}`, {
          method: status === 'delete' ? 'DELETE' : 'PATCH', expectedUserId: userId,
          body: status === 'delete' ? { updatedAt: ticket.updatedAt, confirm: 'DELETE_FEEDBACK' } : { status, updatedAt: ticket.updatedAt },
        },
      );
      if (status === 'delete' && response.ok && response.data?.ok) purgeDeletedFeedback(userId, ticket.id);
      if (!active.current) return;
      if (response.status === 401) deny();
      else if (response.ok && response.data?.ok) {
        setBoard(current => current && ({
          ...current,
          tickets: status === 'delete'
            ? current.tickets.filter(item => item.id !== ticket.id)
            : current.tickets.map(item => item.id === ticket.id ? {
              ...item, status, assigneeName: status === 'OPEN' && item.ownerId !== viewerId ? null : item.assigneeName,
            } : item),
        }));
      } else setError(response.status === 409
        ? 'Обращение изменилось. Доска обновлена.' : response.message || fallback);
    } catch {
      if (active.current) setError(fallback);
    } finally {
      pending.current = false;
      setBusy(false);
      void load();
    }
  }

  function drop(id: number, action: Status | 'delete') {
    const ticket = board?.tickets.find(item => item.id === id);
    if (ticket) {
      if (action === 'delete' && ticket.canDelete) setDeletion(ticket);
      else void mutate(ticket, action);
    }
    // The dragged element can move to another column before the browser fires dragend.
    onDragChange(null);
  }

  return (
    <View style={[styles.page, { backgroundColor: colors.background, paddingTop: top, paddingBottom: bottom }]}>
      <View style={[styles.header, { borderBottomColor: colors.inputBorder }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="К сервисам" style={({ pressed }) => [
          styles.back, { opacity: pressed ? 0.65 : 1 },
        ]} onPress={() => {
          lastService?.clearLastServiceRoute();
          router.replace('/services');
        }}>
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </Pressable>
        <Text accessibilityRole="header" style={[styles.pageTitle, { color: colors.text }]}>Канбан</Text>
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
                  styles.column, { width: columnWidth },
                  index > 0 && { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.inputBorder },
                ]}>
                  <DropColumn onDropTask={(id) => drop(id, column.key)}>
                    <View style={styles.columnHeader}>
                      <View style={[styles.dot, { backgroundColor: statusColor }]} />
                      <Text accessibilityRole="header" style={{ color: colors.text, fontWeight: '700', fontSize: 14, flexShrink: 1 }}>{column.title}</Text>
                      <Text style={[styles.count, { color: colors.secondaryText }]}>{tickets.length}</Text>
                    </View>
                    <ScrollView nestedScrollEnabled contentContainerStyle={styles.cards}>
                      {tickets.length === 0 ? <Text style={{ color: colors.secondaryText }}>Пока нет обращений</Text> : null}
                      {tickets.map((ticket) => {
                        const movable = allowedStatuses(ticket, viewerId).length > 0 || ticket.canDelete;
                        const card = (
                          <View style={[styles.task, { borderColor: colors.inputBorder, backgroundColor: colors.cardBackground }]}>
                            <Pressable accessibilityRole="button"
                              accessibilityHint={movable ? 'Долгое нажатие открывает действия' : undefined}
                              onLongPress={Platform.OS !== 'web' && movable && !busy ? () => setMenu({ id: ticket.id }) : undefined}
                              onPress={() => router.push({
                              pathname: '/services/feedback', params: { feedbackId: String(ticket.id), from: 'kanban' },
                            })} style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1, gap: 5 })}>
                              <Text style={{ color: colors.secondaryText }}>#{ticket.id} · {categoryLabels[ticket.category]}</Text>
                              <Text style={[styles.taskTitle, { color: colors.text }]}>{ticket.subject}</Text>
                              <Text style={{ color: colors.secondaryText }}>Автор: {ticket.ownerName || '—'}</Text>
                              <Text style={{ color: colors.secondaryText }}>{ticket.assigneeName ? `Исполнитель: ${ticket.assigneeName}` : 'Без исполнителя'}</Text>
                              {ticket.unreadCount > 0 ? <Text style={{ color: colors.tint }}>Непрочитано: {ticket.unreadCount}</Text> : null}
                            </Pressable>
                          </View>
                        );
                        return <Draggable key={ticket.id} id={ticket.id} enabled={Boolean(movable && !busy)}
                          onDragChange={onDragChange} onMenu={(anchor) => {
                            if (!busy && movable) setMenu({ id: ticket.id, anchor });
                          }}>{card}</Draggable>;
                      })}
                    </ScrollView>
                  </DropColumn>
                </View>
              );
            })}
          </ScrollView>
        </>
      )}
      {dragged ? (
        <View style={[styles.targets, { bottom: bottom + 20 }]} pointerEvents="box-none">
          {allowedStatuses(dragged, viewerId).includes('CLOSED') ? (
            <DropColumn onDropTask={(id) => drop(id, 'CLOSED')}>
              <View style={[styles.target, { backgroundColor: colors.cardBackground, borderColor: colors.success }]}>
                <Ionicons name="checkmark-circle-outline" size={23} color={colors.success} />
                <Text style={{ color: colors.text }}>Завершить</Text>
              </View>
            </DropColumn>
          ) : null}
          {dragged.canDelete ? (
            <DropColumn onDropTask={(id) => drop(id, 'delete')}>
              <View style={[styles.target, { backgroundColor: colors.cardBackground, borderColor: colors.error }]}>
                <Ionicons name="trash-outline" size={22} color={colors.error} />
                <Text style={{ color: colors.text }}>Удалить</Text>
              </View>
            </DropColumn>
          ) : null}
        </View>
      ) : null}
      {selected && menu ? <Modal transparent visible onRequestClose={() => setMenu(null)}>
        <View style={menu.anchor ? styles.popupLayer : styles.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setMenu(null)} accessibilityLabel="Закрыть меню" />
          <View accessibilityViewIsModal style={[
            styles.dialog, { backgroundColor: colors.cardBackground, borderColor: colors.inputBorder },
            menu.anchor && {
              position: 'absolute', width: 230,
              left: Math.max(8, Math.min(menu.anchor.x, width - 238)),
              top: Math.max(8, Math.min(menu.anchor.y, height - 44 * (choices.length + 2))),
            },
          ]}>
            <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]} numberOfLines={1}>{selected.subject}</Text>
            {columns.filter(column => column.key !== 'CLOSED' && choices.includes(column.key)).map(column =>
              <Action key={column.key} label={column.title} colors={colors} onPress={() => void mutate(selected, column.key)} />)}
            {choices.includes('CLOSED') ? <Action label="Завершить" icon="checkmark-circle-outline" colors={colors}
              onPress={() => void mutate(selected, 'CLOSED')} /> : null}
            {selected.canDelete ? <Action label="Удалить" icon="trash-outline" colors={colors} destructive
              onPress={() => { setMenu(null); setDeletion(selected); }} /> : null}
          </View>
        </View>
      </Modal> : null}
      {deletion ? <Modal transparent visible onRequestClose={() => setDeletion(null)}>
        <View style={styles.overlay}>
          <View accessibilityViewIsModal style={[styles.dialog, { backgroundColor: colors.cardBackground, borderColor: colors.inputBorder }]}>
            <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Удалить обращение?</Text>
            <Text style={{ color: colors.secondaryText }}>№{deletion.id} · {deletion.subject}</Text>
            <Text style={{ color: colors.secondaryText }}>Обращение, переписка и вложения будут удалены у всех. Восстановить их нельзя.</Text>
            <Action label="Удалить навсегда" icon="trash-outline" colors={colors} destructive onPress={() => void mutate(deletion, 'delete')} />
            <Action label="Отмена" colors={colors} onPress={() => setDeletion(null)} />
          </View>
        </View>
      </Modal> : null}
    </View>
  );
}

function Action({ label, icon, colors, destructive, onPress }: {
  label: string; icon?: keyof typeof Ionicons.glyphMap; colors: Palette;
  destructive?: boolean; onPress: () => void;
}) {
  const foreground = destructive ? colors.error : colors.text;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => [styles.action, {
        backgroundColor: colors.cardBackground,
        borderColor: colors.inputBorder,
        opacity: pressed ? 0.75 : 1,
      }]}>
      {icon ? <Ionicons name={icon} size={17} color={foreground} /> : null}
      <Text style={{ color: foreground, fontWeight: '600', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 44, borderBottomWidth: StyleSheet.hairlineWidth },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  pageTitle: { fontSize: 17, fontWeight: '700' },
  feedback: { paddingHorizontal: 12, paddingBottom: 8 },
  board: { flex: 1 },
  columns: { flexGrow: 1, alignItems: 'stretch' },
  column: { minHeight: 0 },
  columnHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, minHeight: 38 },
  count: { marginRight: 'auto', fontVariant: ['tabular-nums'] },
  dot: { width: 8, height: 8, borderRadius: 4 },
  cards: { gap: 8, paddingHorizontal: 10, paddingBottom: 12 },
  task: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 8 },
  taskTitle: { fontSize: 15, fontWeight: '700' },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 10, borderRadius: 9, borderWidth: 1 },
  popupLayer: { flex: 1 },
  targets: { position: 'absolute', alignSelf: 'center', width: 280, maxWidth: '96%', flexDirection: 'row', justifyContent: 'center', gap: 12 },
  target: { borderWidth: 1, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 18, alignItems: 'center', gap: 4, minWidth: 110 },
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 12, backgroundColor: '#0008' },
  dialog: { width: '100%', maxWidth: 420, gap: 4, padding: 10, borderRadius: 12, borderWidth: 1 },
  heading: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
});
