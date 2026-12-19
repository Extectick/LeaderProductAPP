import { purgeDeletedFeedback } from '../feedback/feedbackSession';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOptionalLastServiceRoute } from '@/src/features/navigation/LastServiceRouteContext';
import { Colors, type ThemeKey } from '@/constants/Colors';
import { AuthContext } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { httpRequest } from '@/src/shared/api/httpClient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions,
} from 'react-native';
import { ActivityIndicator } from 'react-native-paper';
import { Draggable, DropColumn, type MenuAnchor } from './KanbanDrag';
import { connectKanban } from './kanbanSocket';

import { columns, allowedStatuses, categoryLabels, type Ticket, type Status, type Board, type PendingAction, projectTickets } from './board';

type MoveHistory = { ticketId: number; before: Status; after: Status; version: string };
type Redo = { ticketId: number; status: Status | "delete"; version: string; move?: MoveHistory };

function createRequestId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, char => {
    const random = Math.floor(Math.random() * 16);
    return (char === 'x' ? random : (random & 3) | 8).toString(16);
  });
}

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
  const [actions, setActions] = useState<PendingAction[]>([]);
  const moveHistory = useRef<MoveHistory | null>(null);
  const redoHistory = useRef<Redo | null>(null);
  const commitFlight = useRef<Promise<boolean> | null>(null);
  const actionsRef = useRef<PendingAction[]>([]);
  const [menu, setMenu] = useState<{ id: number; anchor?: MenuAnchor } | null>(null);
  const [deletion, setDeletion] = useState<Ticket | null>(null);
  const [dragId, setDragId] = useState<number | null>(null);
  const [dropTarget, setDropTarget] = useState<PendingAction['action'] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const active = useRef(false);
  const dragging = useRef(false);
  const dirty = useRef(false);
  const pending = useRef(false);
  const readRef = useRef<AbortController | null>(null);
  const retry = useRef<ReturnType<typeof setTimeout> | null>(null);

  const updateActions = useCallback((entries: PendingAction[]) => {
    actionsRef.current = entries;
    setActions(entries);
  }, []);

  const deny = useCallback(() => {
    readRef.current?.abort();
    readRef.current = null;
    dirty.current = false;
    if (retry.current) clearTimeout(retry.current);
    retry.current = null;
    setBoard(null);
    updateActions([]);
    setDeletion(null);
    dragging.current = false;
    setDragId(null);
    setDropTarget(null);
    setMenu(null);
    setLoadError('Доступ к канбану выдаёт администратор.');
  }, [updateActions]);

  const load = useCallback(async function refresh() {
    if (!active.current) return;
    dirty.current = true;
    if (pending.current || dragging.current || commitFlight.current || readRef.current) return;
    dirty.current = false;
    if (retry.current) clearTimeout(retry.current);
    retry.current = null;
    const controller = new AbortController();
    readRef.current = controller;
    try {
      const response = await httpRequest<undefined, Board>('/api/kanban/board?mode=untilNextAction', { expectedUserId: userId, signal: controller.signal });
      if (controller.signal.aborted) return;
      if ([401, 403, 404].includes(response.status)) {
        deny();
      } else if (response.ok && response.data) {
        if (dragging.current) {
          dirty.current = true;
          return;
        }
        const incoming = response.data.pending ?? [];
        for (const action of actionsRef.current) {
          if (action.action === 'delete' && !incoming.some(row => row.requestId === action.requestId) &&
              !response.data.tickets.some(ticket => ticket.id === action.ticketId)) {
            purgeDeletedFeedback(userId, action.ticketId);
          }
        }
        updateActions(incoming);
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
  }, [deny, updateActions, userId]);

  useFocusEffect(useCallback(() => {
    active.current = true;
    void load();
    const connection = connectKanban(userId, () => void load(), deny);
    return () => {
      active.current = false;
      dragging.current = false;
      setDragId(null);
      setDropTarget(null);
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

  function commitActions() {
    if (commitFlight.current) return commitFlight.current;
    if (!actionsRef.current.length) return Promise.resolve(true);
    readRef.current?.abort();
    readRef.current = null;
    const work = (async () => {
      for (const action of actionsRef.current) {
        if (action.mode !== 'untilNextAction') continue;
        try {
          const response = await httpRequest<object, { ok: boolean }>(
            `/api/kanban/pending/${action.requestId}/commit`,
            { method: 'POST', expectedUserId: userId, body: {} },
          );
          if (!response.ok || !response.data?.ok) {
            if (response.status === 401) deny();
            setError(response.message || 'Не удалось применить предыдущее действие.');
            return false;
          }
          if (action.action === 'delete') purgeDeletedFeedback(userId, action.ticketId);
          setBoard(current => current && { ...current, tickets: projectTickets(current.tickets, [action]) });
          updateActions(actionsRef.current.filter(row => row.requestId !== action.requestId));
        } catch {
          setError('Не удалось применить предыдущее действие.');
          return false;
        }
      }
      return true;
    })().finally(() => {
      commitFlight.current = null;
      void load();
    });
    commitFlight.current = work;
    return work;
  }

  async function continueBoard(next: () => void) {
    if (pending.current) return;
    redoHistory.current = null;
    if (await commitActions() && active.current) next();
  }

  useEffect(() => {
    if (!actions.some(action => action.mode !== 'untilNextAction')) return;
    const refresh = setInterval(() => void load(), 1100);
    return () => clearInterval(refresh);
  }, [actions, load]);

  function onDragChange(id: number | null) {
    dragging.current = id !== null;
    setDragId(id);
    if (id !== null) {
      redoHistory.current = null;
      void commitActions();
    }
    if (id === null && dirty.current) void load();
  }

  const selected = board?.tickets.find((ticket) => ticket.id === menu?.id);
  const dragged = board?.tickets.find((ticket) => ticket.id === dragId);
  const viewerId = board?.userId ?? userId;
  const choices = selected ? allowedStatuses(selected, viewerId) : [];

  async function mutate(ticket: Ticket, status: Status | 'delete', replay?: 'undo' | 'redo') {
    if (pending.current) return;
    if (status === ticket.status) return;
    if (!replay && (status === 'delete' ? !ticket.canDelete : !allowedStatuses(ticket, viewerId).includes(status))) {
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
      if (!await commitActions()) return;
      if (!replay) redoHistory.current = null;
      if (status === 'delete' || (status === 'CLOSED' && !replay)) {
        const requestId = createRequestId();
        const action = status === 'delete' ? 'delete' : 'complete';
        const response = await httpRequest<{
          action: PendingAction['action']; updatedAt: string; confirm?: 'DELETE_FEEDBACK'; requestId: string; mode: 'untilNextAction';
        }, { ok: boolean; requestId: string; remainingMs: null }>(
          `/api/kanban/tickets/${ticket.id}/pending`, {
            method: 'POST', expectedUserId: userId,
            body: { action, updatedAt: ticket.updatedAt, requestId, mode: 'untilNextAction', confirm: action === 'delete' ? 'DELETE_FEEDBACK' : undefined },
          },
        );
        if (!active.current) return;
        if (response.status === 401) deny();
        else if (response.ok && response.data?.ok && response.data.requestId === requestId) {
          moveHistory.current = null;
          redoHistory.current = null;
          updateActions([{ requestId, ticketId: ticket.id, action, mode: 'untilNextAction', remainingMs: null }]);
        } else setError(response.message || fallback);
        return;
      }

      const response = await httpRequest<{ status: Status; updatedAt: string }, { ok: boolean; updatedAt?: string; previousStatus?: Status }>(
        `/api/kanban/tickets/${ticket.id}`, {
          method: 'PATCH', expectedUserId: userId, body: { status, updatedAt: ticket.updatedAt },
        },
      );
      if (!active.current) return;
      if (response.status === 401) deny();
      else if (response.ok && response.data?.ok) {
        const version = response.data.updatedAt;
        if (version) {
          if (replay === 'undo') {
            moveHistory.current = null;
            redoHistory.current = { ticketId: ticket.id, status: ticket.status, version, move: {
              ticketId: ticket.id, before: status, after: ticket.status, version,
            }};
          } else {
            redoHistory.current = null;
            moveHistory.current = { ticketId: ticket.id, before: response.data.previousStatus ?? ticket.status, after: status, version };
          }
        }
        setBoard(current => current && ({
          ...current,
          tickets: current.tickets.map(item => item.id === ticket.id ? {
            ...item, status, updatedAt: version ?? item.updatedAt, assigneeName: status === 'OPEN' && item.ownerId !== viewerId ? null : item.assigneeName,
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

  async function undo(action: PendingAction) {
    if (pending.current || commitFlight.current || !actionsRef.current.some(row => row.requestId === action.requestId)) return;
    pending.current = true;
    readRef.current?.abort();
    readRef.current = null;
    setBusy(true);
    setError('');
    try {
      const response = await httpRequest<object, { ok: boolean }>(
        `/api/kanban/pending/${action.requestId}/undo`, {
          method: 'POST', expectedUserId: userId, body: {},
        },
      );
      if (!active.current) return;
      if (response.status === 401) deny();
      else if (response.ok && response.data?.ok) {
        const version = board?.tickets.find(ticket => ticket.id === action.ticketId)?.updatedAt;
        redoHistory.current = version
          ? { ticketId: action.ticketId, status: action.action === "delete" ? "delete" : "CLOSED", version }
          : null;
        updateActions(actionsRef.current.filter(row => row.requestId !== action.requestId));
      } else setError(response.message || 'Не удалось отменить действие.');
    } catch {
      if (active.current) setError('Не удалось отменить действие.');
    } finally {
      pending.current = false;
      setBusy(false);
      void load();
    }
  }

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    function onKeyDown(event: KeyboardEvent) {
      if (!active.current || pending.current || commitFlight.current || busy || menu || deletion || dragging.current || event.defaultPrevented ||
          event.isComposing || event.repeat || event.altKey || !(event.ctrlKey || event.metaKey)) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role=textbox]')) return;
      const key = event.code === 'KeyZ' ? 'z' : event.code === 'KeyY' ? 'y' : event.key.toLowerCase();
      if (key === 'z' && !event.shiftKey) {
        const last = actionsRef.current.at(-1);
        if (last) {
          event.preventDefault();
          void undo(last);
          return;
        }
        const move = moveHistory.current;
        const ticket = board?.tickets.find(row => row.id === move?.ticketId);
        if (move && ticket && ticket.updatedAt === move.version) {
          event.preventDefault();
          void mutate(ticket, move.before, 'undo');
        }
      } else if ((key === 'z' && event.shiftKey) || (key === 'y' && !event.shiftKey)) {
        const redo = redoHistory.current;
        const ticket = board?.tickets.find(row => row.id === redo?.ticketId);
        if (!ticket || !redo || ticket.updatedAt !== redo.version) return;
        event.preventDefault();
        if (redo.status === 'delete') {
          if (ticket.canDelete) setDeletion(ticket);
        } else void mutate(ticket, redo.status, redo.move ? 'redo' : undefined);
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  });

  function drop(id: number, action: Status | 'delete') {
    if (!dragging.current || id !== dragId) return;
    const ticket = board?.tickets.find(item => item.id === id);
    if (ticket && !pending.current && !actions.some(row => row.ticketId === id)) {
      const target = action === 'delete' ? 'delete' : action === 'CLOSED' ? 'complete' : null;
      if (target) setDropTarget(target);
      void mutate(ticket, action).finally(() => {
        if (target) setDropTarget(null);
      });
    }
    // The dragged element can move to another column before the browser fires dragend.
    onDragChange(null);
  }

  const ticketsOnBoard = projectTickets(board?.tickets ?? [], actions);
  const undoable = actions.filter(action => action.mode === "untilNextAction" || (action.remainingMs ?? 0) > 0);
  const canDropDelete = Boolean(dragged?.canDelete);
  const canDropComplete = Boolean(dragged && allowedStatuses(dragged, viewerId).includes('CLOSED'));

  return (
    <View style={[styles.page, { backgroundColor: colors.background, paddingTop: top, paddingBottom: bottom }]}>
      <View style={[styles.header, { borderBottomColor: colors.inputBorder }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="К сервисам" style={({ pressed }) => [
          styles.back, { opacity: pressed ? 0.65 : 1 },
        ]} onPress={() => {
          void continueBoard(() => {
            lastService?.clearLastServiceRoute();
            router.replace('/services');
          });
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
              const tickets = ticketsOnBoard.filter((ticket) => ticket.status === column.key);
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
                        const movable = !actions.some(row => row.ticketId === ticket.id) &&
                          (allowedStatuses(ticket, viewerId).length > 0 || ticket.canDelete);
                        const card = (
                          <View style={[styles.task, { borderColor: colors.inputBorder, backgroundColor: colors.cardBackground }]}>
                            <Pressable accessibilityRole="button"
                              accessibilityHint={movable ? 'Долгое нажатие открывает действия' : undefined}
                              onLongPress={Platform.OS !== 'web' && movable && !busy ? () => setMenu({ id: ticket.id }) : undefined}
                              onPress={() => void continueBoard(() => router.push({
                              pathname: '/services/feedback', params: { feedbackId: String(ticket.id), from: 'kanban' },
                            }))} style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1, gap: 5 })}>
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
      {dragged || dropTarget || undoable.length > 0 ? (
        <View style={[styles.targets, { bottom: bottom + 20 }]} pointerEvents="box-none">
          <View style={styles.targetRow} pointerEvents="box-none">
            {(['delete', 'complete'] as const).map(kind => {
              const isDelete = kind === 'delete';
              const permitted = isDelete ? canDropDelete : canDropComplete;
              const entries = undoable.filter(action => action.action === kind);
              return <View key={kind} style={styles.targetSlot} pointerEvents="box-none">
                {dragged || dropTarget === kind || entries.length ? <DropColumn bare onDropTask={id => {
                  if (permitted) drop(id, isDelete ? 'delete' : 'CLOSED');
                }}>
                  <View style={styles.target} accessibilityLabel={isDelete ? 'Удалить' : 'Завершить'}>
                    <Ionicons name={isDelete ? 'trash-outline' : 'checkmark-circle-outline'} size={50}
                      color={isDelete ? colors.error : colors.success} style={{ opacity: dragged && !permitted ? 0.35 : 1 }} />
                  </View>
                </DropColumn> : null}
                {entries.map(action => <Pressable key={action.requestId} accessibilityRole="button" disabled={busy}
                  accessibilityLabel={`Отменить ${isDelete ? 'удаление' : 'завершение'} обращения №${action.ticketId}`}
                  style={styles.undo} onPress={() => void undo(action)}>
                  <Text style={[styles.undoLabel, { color: colors.tint, backgroundColor: colors.background }]}>Отменить</Text>
                </Pressable>)}
              </View>;
            })}
          </View>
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
            <Text style={{ color: colors.secondaryText }}>Обращение, переписка и вложения будут удалены у всех. Отмена доступна до следующего действия на доске.</Text>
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
  targets: { position: 'absolute', alignSelf: 'center', width: 240, maxWidth: '96%', alignItems: 'center' },
  targetRow: { flexDirection: 'row', gap: 24 },
  target: { minWidth: 78, minHeight: 64, alignItems: 'center', justifyContent: 'center' },
  targetSlot: { width: 108, minHeight: 108, alignItems: 'center' },
  undo: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  undoLabel: { fontWeight: '700', fontSize: 15, fontVariant: ['tabular-nums'], padding: 4, borderRadius: 4 },
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 12, backgroundColor: '#0008' },
  dialog: { width: '100%', maxWidth: 420, gap: 4, padding: 10, borderRadius: 12, borderWidth: 1 },
  heading: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
});
