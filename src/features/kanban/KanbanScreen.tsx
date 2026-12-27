import { resolveProfileAvatar, UserAvatar } from '@/components/Profile/UserAvatar';
import { useEntityCards } from '@/src/features/entityCards/EntityCardContext';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import { HelpDropdownAction } from '../help/components/HelpDropdown';
import { HelpSheetAction, HelpSheetHandle } from '../help/components/HelpPrimitives';
import { clearDeletedFeedbackMarker, useFeedbackSession } from '../feedback/feedbackSession';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOptionalLastServiceRoute } from '@/src/features/navigation/LastServiceRouteContext';
import { Colors, type ThemeKey } from '@/constants/Colors';
import { AuthContext } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { httpRequest } from '@/src/shared/api/httpClient';
import { Ionicons } from '@expo/vector-icons';
import { useIsFocused } from 'expo-router/react-navigation';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useContext, useEffect, useRef, useState, type ComponentProps } from 'react';
import {
  BackHandler, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions,
} from 'react-native';
import { ActivityIndicator } from 'react-native-paper';
import { BoardPinch, ColumnScroll, Draggable, DropColumn, DropPlaceholder, useBoardDragScroll, type MenuAnchor } from './KanbanDrag';
import { KanbanAssigneeSwitch, KanbanHeader, KanbanHeaderAction, KanbanViewSwitch } from './KanbanHeader';
import { ColumnRibbon, KanbanCard, KanbanCompleteIcon, columnColors } from './KanbanBoardPresentation';
import { KanbanDetailsLayer, KanbanMenuLayer } from './KanbanLayers';
import { KanbanChatList } from './KanbanChatList';
import { kanbanStatusIcons } from './kanbanStatusIcons';
import { KanbanTrashIcon } from './KanbanTrashIcon';
import { connectKanban } from './kanbanSocket';
import { appLayoutMode } from '@/src/shared/layout/appLayout';
import { effectSnapshot, projectHistory, projectTicket, type Direction, type HistoryEffect, type HistoryEntry } from './kanbanHistory';

import { columns, allowedStatuses, categoryLabels, type Ticket, type Status, type Board, type PendingAction, projectTickets, placeTicket, canMoveTicket, type Move, type BoardPerson, type DeletedTicket, nextTicketId, archiveReturnStatus, selectTickets } from './board';

type TicketChange = { ok: boolean; updatedAt: string; status: Status; assigneeId: number | null; assigneeName?: string | null; assigneeAvatarUrl?: string | null; historyId?: string; subject?: string; adminComment?: string | null; beforeId?: number | null; trashed?: boolean; ticket?: Ticket };
type Assignee = BoardPerson;
type Edit = Move | { comment: string } | 'delete' | 'restore' | { assignee: Assignee | null } | { subject: string };
type Change = Edit | { replay: Direction; entry: HistoryEntry };
type Operation = { ticket: DeletedTicket; change: Change; effect?: HistoryEffect };
const HISTORY_LIMIT = 100;
const historyByProfile = new Map<number, { undo: HistoryEntry[]; redo: HistoryEntry[]; versions: Map<number, string>; trashed: Map<number, DeletedTicket> }>();

function getHistory(userId: number) {
  const history = historyByProfile.get(userId) ?? { undo: [], redo: [], versions: new Map<number, string>(), trashed: new Map<number, DeletedTicket>() };
  historyByProfile.set(userId, history);
  return history;
}

type Palette = (typeof Colors)[ThemeKey];

export default function KanbanScreen() {
  const auth = useContext(AuthContext);
  const userId = Number(auth?.profile?.id);
  const profile = auth?.profile;
  const viewer = {
    id: userId,
    name: [profile?.lastName, profile?.firstName, profile?.middleName].filter(Boolean).join(' '),
    avatarUrl: resolveProfileAvatar(profile),
  };
  return auth?.isAuthenticated && userId > 0 ? <KanbanBoard key={userId} viewer={viewer} /> : null;
}

function KanbanBoard({ viewer }: { viewer: BoardPerson }) {
  const userId = viewer.id;
  const { theme } = useTheme();
  const colors = Colors[theme as ThemeKey] ?? Colors.light;
  const feedbackSession = useFeedbackSession();
  const surface = useAppSurfaceTheme();
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const router = useRouter();
  const focused = useIsFocused();
  const entities = useEntityCards();
  const lastService = useOptionalLastServiceRoute();
  const [viewMode, setViewMode] = useState<'board' | 'list' | 'archive' | 'trash'>('board');
  const [mineOnly, setMineOnly] = useState(false);
  const [chatFromBoard, setChatFromBoard] = useState(false);
  const [workspaceWidth, setWorkspaceWidth] = useState(0);
  const [listActive, setListActive] = useState<number | 'new' | null>(null);
  const knownListTicket = useRef<number | null>(null);
  const canSplitChat = Platform.OS === 'web' && appLayoutMode(width) === 'wide' &&
    (workspaceWidth || width) >= 960;
  const chatView = viewMode === 'list' || viewMode === 'archive';
  const showTrash = useRef(false);
  const trashRead = useRef<AbortController | null>(null);
  const [trash, renderTrash] = useState<Ticket[]>([]);
  const trashRef = useRef<Ticket[]>([]);
  const setTrash = useCallback((next: Ticket[] | ((current: Ticket[]) => Ticket[])) => {
    trashRef.current = typeof next === 'function' ? next(trashRef.current) : next;
    renderTrash(trashRef.current);
  }, []);
  const [trashLoading, setTrashLoading] = useState(false);
  const [boardWidth, setBoardWidth] = useState(width);
  const [zoomColumnWidth, setZoomColumnWidth] = useState<number | null>(null);
  const minColumnWidth = Math.max(1, boardWidth / columns.length);
  const maxColumnWidth = width < 900
    ? Math.max(minColumnWidth, 180, Math.min(boardWidth - 36, 345))
    : minColumnWidth;
  const columnWidth = Math.max(minColumnWidth, Math.min(maxColumnWidth, zoomColumnWidth ?? maxColumnWidth));
  const compactBoard = columnWidth < 155;
  const dragScroll = useBoardDragScroll({
    viewportWidth: boardWidth, columnWidth, minColumnWidth, maxColumnWidth,
    onColumnWidthChange: setZoomColumnWidth,
  });
  const [board, renderBoard] = useState<Board | null>(null);
  const boardRef = useRef<Board | null>(null);
  const setBoard = useCallback((next: Board | null | ((current: Board | null) => Board | null)) => {
    boardRef.current = typeof next === 'function' ? next(boardRef.current) : next;
    renderBoard(boardRef.current);
  }, []);
  const queue = useRef<Operation[]>([]);
  const [operations, setOperations] = useState<Operation[]>([]);
  const writeFlight = useRef<Promise<void> | null>(null);
  const moving = useRef(false);
  const [actions, setActions] = useState<PendingAction[]>([]);
  const history = getHistory(userId);
  const [quick, setQuick] = useState<HistoryEntry | null>(null);
  const [queuedUndo, setQueuedUndo] = useState<string | null>(null);
  const [assignees, setAssignees] = useState<Assignee[] | null>(null);
  const assigneesCache = useRef<Assignee[] | null>(null);
  const assigneesRead = useRef<AbortController | null>(null);
  const [assignLoading, setAssignLoading] = useState(false);
  const [assignmentId, setAssignmentId] = useState<number | null>(null);
  const [assigneeSearch, setAssigneeSearch] = useState('');
  const [details, setDetails] = useState<{ id: number; comment: string; updatedAt: string } | null>(null);
  const [rename, setRename] = useState<{ ticket: Ticket; subject: string } | null>(null);
  const mobileMenu = Platform.OS !== 'web' || width < 600;
  const commitFlight = useRef<Promise<boolean> | null>(null);
  const actionsRef = useRef<PendingAction[]>([]);
  const [menu, setMenu] = useState<{ id: number; anchor?: MenuAnchor; page?: 'move' } | null>(null);
  const [deletion, setDeletion] = useState<Ticket | null>(null);
  const currentDragId = useRef<number | null>(null);
  const [dragId, setDragId] = useState<number | null>(null);
  const [trashHovered, setTrashHovered] = useState(false);
  const [completeHovered, setCompleteHovered] = useState(false);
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
    queue.current = [];
    setOperations([]);
    setListActive(null);
    setChatFromBoard(false);
    setQuick(null);
    trashRead.current?.abort();
    trashRead.current = null;
    setTrash([]);
    setTrashLoading(false);
    assigneesRead.current?.abort();
    assigneesRead.current = null;
    assigneesCache.current = null;
    setAssignees(null);
    setAssignLoading(false);
    setDetails(null);
    updateActions([]);
    setDeletion(null);
    dragging.current = false;
    setDragId(null);
    setDropTarget(null);
    setMenu(null);
    setAssignmentId(null);
    setRename(null);
    setLoadError('Доступ к канбану выдаёт администратор.');
  }, [setBoard, setTrash, updateActions]);

  const loadTrash = useCallback(async () => {
    if (!active.current || !showTrash.current || pending.current) return;
    trashRead.current?.abort();
    const controller = new AbortController();
    trashRead.current = controller;
    setTrashLoading(true);
    try {
      const response = await httpRequest<undefined, { tickets: Ticket[] }>('/api/kanban/trash', {
        expectedUserId: userId, signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if ([401, 403, 404].includes(response.status)) {
        deny();
      } else if (response.ok && response.data) {
        setTrash(response.data.tickets);
      } else {
        setError(response.message || 'Не удалось загрузить корзину.');
      }
    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(failure instanceof Error ? failure.message : 'Не удалось загрузить корзину.');
      }
    } finally {
      if (trashRead.current === controller) {
        trashRead.current = null;
        setTrashLoading(false);
      }
    }
  }, [deny, setTrash, userId]);

  const load = useCallback(async function refresh() {
    if (!active.current) return;
    dirty.current = true;
    if (pending.current || moving.current || dragging.current || commitFlight.current || readRef.current) return;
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
        for (const ticket of response.data.tickets) clearDeletedFeedbackMarker(userId, ticket.id);
        updateActions(incoming);
        setBoard(response.data);
        setLoadError('');
        if (!dirty.current) void loadTrash();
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
  }, [deny, loadTrash, setBoard, updateActions, userId]);

  const loadAssignees = useCallback(async (showError = false) => {
    if (assigneesCache.current !== null || assigneesRead.current) return;
    const controller = new AbortController();
    assigneesRead.current = controller;
    setAssignLoading(true);
    try {
      const response = await httpRequest<undefined, { assignees: Assignee[] }>('/api/kanban/assignees', {
        expectedUserId: userId, signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (!response.ok || !response.data) throw new Error(response.message || 'Не удалось загрузить исполнителей.');
      assigneesCache.current = response.data.assignees;
      setAssignees(response.data.assignees);
    } catch (failure) {
      if (!controller.signal.aborted && showError) setError(failure instanceof Error ? failure.message : 'Не удалось загрузить исполнителей.');
    } finally {
      if (assigneesRead.current === controller) {
        assigneesRead.current = null;
        setAssignLoading(false);
      }
    }
  }, [userId]);

  useEffect(() => {
    void loadAssignees();
    return () => {
      assigneesRead.current?.abort();
      assigneesRead.current = null;
    };
  }, [loadAssignees]);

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
      setAssignmentId(null);
      setRename(null);
      setDetails(null);
      setDeletion(null);
      connection.disconnect();
      trashRead.current?.abort();
      trashRead.current = null;
      setTrashLoading(false);
      setTrash([]);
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
    const previousActions = actionsRef.current;
    const work = (async () => {
      for (const action of previousActions) {
        if (action.mode !== 'untilNextAction') continue;
        try {
          const response = await httpRequest<object, TicketChange>(
            `/api/kanban/pending/${action.requestId}/commit`,
            { method: 'POST', expectedUserId: userId, body: {} },
          );
          if (!response.ok || !response.data?.ok) {
            if (response.status === 401) deny();
            setError(response.message || 'Не удалось применить предыдущее действие.');
            return false;
          }
          if (response.data.updatedAt) {
            const change = response.data;
            const ticket = boardRef.current?.tickets.find(row => row.id === action.ticketId);
            const beforeId = ticket ? ticketPosition(ticket) : null;
            const after = ticket ? {
              ...ticket, ...change.ticket, updatedAt: change.updatedAt, status: change.status ?? ticket.status,
              subject: change.subject ?? change.ticket?.subject ?? ticket.subject,
              assigneeId: change.assigneeId === undefined ? ticket.assigneeId : change.assigneeId,
              assigneeName: change.assigneeName === undefined ? ticket.assigneeName : change.assigneeName,
              assigneeAvatarUrl: change.assigneeAvatarUrl === undefined ? ticket.assigneeAvatarUrl : change.assigneeAvatarUrl,
              canRestore: change.trashed ? ticket.canDelete : false,
              beforeId: change.beforeId === undefined ? beforeId : change.beforeId,
            } : undefined;
            if (change.trashed && after) history.trashed.set(after.id, after);
            applyChange(action.ticketId, { ...change, ticket: after });
            if (ticket && after) {
              remember(ticket.id, change, {
                ticketId: ticket.id,
                before: { ticket: { ...ticket, beforeId }, trashed: false },
                after: { ticket: after, trashed: Boolean(change.trashed) },
              });
            }
          } else {
            setBoard(current => current && { ...current, tickets: projectTickets(current.tickets, [action]) });
          }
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
    if (pending.current || moving.current) return;
    if (await commitActions() && active.current) {
      setQuick(null);
      next();
    }
  }

  useEffect(() => {
    if (!actions.some(action => action.mode !== 'untilNextAction')) return;
    const refresh = setInterval(() => void load(), 1100);
    return () => clearInterval(refresh);
  }, [actions, load]);

  function onDragChange(id: number | null) {
    currentDragId.current = id;
    dragging.current = id !== null;
    setDragId(id);
    setTrashHovered(false);
    setCompleteHovered(false);
    if (id === null && dirty.current) void load();
  }

  const selected = board?.tickets.find((ticket) => ticket.id === menu?.id);
  const assignmentTicket = board?.tickets.find(ticket => ticket.id === assignmentId);
  const projected = projectOperations(board?.tickets ?? [], operations, false);
  const detailTicket = board?.tickets.find(ticket => ticket.id === details?.id);
  const detailsOpen = Boolean(details && detailTicket);
  const closeDetails = useCallback(() => {
    if (!busy) setDetails(null);
  }, [busy]);

  function handleBack() {
    if (entities.isOpen) entities.back();
    else if (deletion) setDeletion(null);
    else if (rename) {
      if (!busy) setRename(null);
    } else if (assignmentTicket) setAssignmentId(null);
    else if (menu) setMenu(null);
    else if (detailsOpen) closeDetails();
    else if (chatFromBoard && listActive !== null) closeChat();
    else {
      const openHome = () => {
        lastService?.clearLastServiceRoute();
        router.replace('/services');
      };
      // In-flight writes own their queue and continue after the screen loses focus.
      if (moving.current || pending.current) openHome();
      else void continueBoard(openHome);
    }
  }

  const backHandler = useRef(handleBack);
  backHandler.current = handleBack;
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      backHandler.current();
      return true;
    });
    return () => subscription.remove();
  }, []));
  const dragged = projected.find(ticket => ticket.id === dragId);
  const viewerId = board?.userId ?? userId;
  const choices = selected ? allowedStatuses(selected, viewerId) : [];

  function applyChange(ticketId: number, change: TicketChange, assignee?: Assignee | null, move?: Move) {
    const assigneeName = change.assigneeName ?? (assignee?.id === change.assigneeId ? assignee.name : undefined)
      ?? assignees?.find(user => user.id === change.assigneeId)?.name;
    const update = (ticket: Ticket): Ticket => ({
      ...ticket,
      adminComment: change.adminComment === undefined ? ticket.adminComment : change.adminComment,
      subject: change.subject ?? change.ticket?.subject ?? ticket.subject, status: change.status ?? ticket.status, updatedAt: change.updatedAt,
      assigneeId: change.assigneeId === undefined ? ticket.assigneeId : change.assigneeId,
      assigneeAvatarUrl: change.assigneeAvatarUrl !== undefined ? change.assigneeAvatarUrl
        : change.assigneeId === undefined || change.assigneeId === ticket.assigneeId ? ticket.assigneeAvatarUrl
        : assignee?.avatarUrl ?? change.ticket?.assigneeAvatarUrl ?? null,
      assigneeName: change.assigneeId === undefined ? ticket.assigneeName : change.assigneeId === null ? null
        : assigneeName ?? (ticket.assigneeId === change.assigneeId ? ticket.assigneeName : null),
    });
    setBoard(current => {
      if (!current) return current;
      const present = current.tickets.some(ticket => ticket.id === ticketId);
      const tickets = change.trashed ? current.tickets.filter(ticket => ticket.id !== ticketId)
        : !present && change.ticket ? [...current.tickets, change.ticket]
        : current.tickets.map(ticket => ticket.id === ticketId ? update(ticket) : ticket);
      return { ...current, tickets: move ? placeTicket(tickets, { id: ticketId, ...move }) : tickets };
    });
    setTrash(current => change.trashed === false ? current.filter(ticket => ticket.id !== ticketId)
      : change.trashed && change.ticket ? [...current.filter(ticket => ticket.id !== ticketId), change.ticket]
      : current);
  }

  function remember(ticketId: number, change: TicketChange, entry?: HistoryEntry) {
    if (change.historyId && entry) {
      entry.historyId = change.historyId;
      history.undo.push(entry);
      if (history.undo.length > HISTORY_LIMIT) history.undo.shift();
    }
    history.versions.set(ticketId, change.updatedAt);
    history.redo.length = 0;
    for (const id of history.versions.keys()) {
      if (!history.undo.some(entry => entry.ticketId === id)) {
        history.versions.delete(id);
        history.trashed.delete(id);
      }
    }
  }

  function beginMutation() {
    pending.current = true;
    trashRead.current?.abort();
    trashRead.current = null;
    setTrashLoading(false);
    readRef.current?.abort();
    readRef.current = null;
    setBusy(true);
    setError('');
    setMenu(null);
    setAssignmentId(null);
    setDeletion(null);
  }

  function finishMutation() {
    pending.current = false;
    setBusy(false);
    void load();
  }

  async function requestUndo(action: PendingAction) {
    const response = await httpRequest<object, { ok: boolean }>(
      `/api/kanban/pending/${action.requestId}/undo`, {
        method: 'POST', expectedUserId: userId, body: {},
      },
    );
    if (response.status === 401) { deny(); return; }
    if (!response.ok || !response.data?.ok) throw new Error(response.message || 'Не удалось отменить действие.');
    updateActions(actionsRef.current.filter(row => row.requestId !== action.requestId));
  }

  async function sendChange(ticket: DeletedTicket, change: Change, effect?: HistoryEffect) {
    const assignment = typeof change === 'object' && 'assignee' in change ? change : undefined;
    const replay = typeof change === 'object' && 'replay' in change ? change : undefined;
    const renameChange = typeof change === 'object' && 'subject' in change ? change : undefined;
    const move = typeof change === 'object' && 'status' in change ? change : undefined;
    const comment = typeof change === 'object' && 'comment' in change ? change : undefined;
    const base = `/api/kanban/tickets/${ticket.id}`;
    const path = replay ? `/api/kanban/history/${replay.entry.historyId}/${replay.replay}`
      : comment ? `${base}/comment` : renameChange ? `${base}/subject` : assignment ? `${base}/assignee` : change === 'delete' ? `${base}/trash` : change === 'restore' ? `${base}/restore` : base;
    const payload = replay || change === 'delete' || change === 'restore' ? {}
      : comment ?? renameChange ?? move ?? { assigneeId: assignment?.assignee?.id ?? null };
    const response = await httpRequest<object, TicketChange>(path, {
      method: replay || change === 'delete' || change === 'restore' ? 'POST' : 'PATCH',
      expectedUserId: userId, body: { ...payload, updatedAt: ticket.updatedAt },
    });
    if (response.status === 401) {
      deny();
      return;
    }
    if (response.status === 409) {
      forgetTicketHistory(ticket.id);
      throw new Error('Обращение изменилось. Доска обновлена.');
    }
    if (!response.ok || !response.data?.ok) throw new Error(response.message || 'Не удалось изменить задачу.');
    if (!boardRef.current) return;
    const result = response.data;
    const trashed = result.trashed ?? (change === 'delete' ? true : change === 'restore' ? false : undefined);
    const beforeId = result.beforeId === undefined
      ? (trashed ? nextTicketId(boardRef.current?.tickets ?? [], ticket) : history.trashed.get(ticket.id)?.beforeId)
      : result.beforeId;
    const changedTicket = { ...ticket, beforeId, subject: result.subject ?? ticket.subject, status: result.status ?? ticket.status, updatedAt: result.updatedAt,
      canRestore: trashed ? ticket.canDelete : false,
      assigneeId: result.assigneeId === undefined ? ticket.assigneeId : result.assigneeId,
      assigneeName: result.assigneeName === undefined ? ticket.assigneeName : result.assigneeName,
      assigneeAvatarUrl: result.assigneeAvatarUrl === undefined ? ticket.assigneeAvatarUrl : result.assigneeAvatarUrl };
    if (!replay && history.versions.has(ticket.id) && history.versions.get(ticket.id) !== ticket.updatedAt) {
      forgetTicketHistory(ticket.id);
    }
    if (trashed) history.trashed.set(ticket.id, changedTicket);
    else if (trashed === false) {
      history.trashed.delete(ticket.id);
      clearDeletedFeedbackMarker(userId, ticket.id);
    }
    applyChange(ticket.id, { ...result, trashed, ticket: result.ticket ?? changedTicket }, assignment?.assignee,
      beforeId === undefined || trashed ? move : { status: result.status, beforeId });
    if (replay) {
      history[replay.replay].pop();
      history[replay.replay === 'undo' ? 'redo' : 'undo'].push(replay.entry);
      history.versions.set(ticket.id, result.updatedAt);
    } else if (comment) {
      if (history.versions.has(ticket.id)) history.versions.set(ticket.id, result.updatedAt);
    } else {
      const entry = effect?.entry;
      if (entry) {
        const accepted = result.ticket ?? changedTicket;
        entry.after = {
          ticket: {
            ...accepted, beforeId: beforeId === undefined ? entry.after.ticket.beforeId : beforeId,
            assigneeName: result.assigneeName === undefined && assignment
              ? assignment.assignee?.name ?? null : accepted.assigneeName,
            assigneeAvatarUrl: result.assigneeAvatarUrl === undefined && assignment
              ? assignment.assignee?.avatarUrl ?? null : accepted.assigneeAvatarUrl,
          },
          trashed: trashed ?? false, preservePosition: entry.after.preservePosition,
        };
      }
      remember(ticket.id, result, entry);
    }
    return result;
  }

  function ticketPosition(ticket: Ticket) {
    return nextTicketId(boardRef.current?.tickets ?? [], ticket);
  }

  function projectOperations(tickets: Ticket[], operations: Operation[], trash: boolean) {
    return operations.reduce((rows, operation) => operation.effect
      ? projectTicket(rows, effectSnapshot(operation.effect), trash) : rows, tickets);
  }

  function currentTicket(id: number) {
    return boardRef.current?.tickets.find(ticket => ticket.id === id)
      ?? trashRef.current.find(ticket => ticket.id === id)
      ?? history.trashed.get(id);
  }

  function queueOperation(operation: Operation) {
    queue.current = [...queue.current, operation];
    setOperations(queue.current);
    if (writeFlight.current) return writeFlight.current;
    moving.current = true;
    trashRead.current?.abort();
    trashRead.current = null;
    setTrashLoading(false);
    readRef.current?.abort();
    readRef.current = null;
    setError('');
    const work = (async () => {
      try {
        if (!await commitActions()) { setQuick(null); return; }
        while (queue.current.length) {
          const job = queue.current[0];
          const { change } = job;
          const replay = typeof change === 'object' && 'replay' in change ? change : undefined;
          const latest = currentTicket(job.ticket.id);
          const expectedVersion = replay ? history.versions.get(job.ticket.id)
            : typeof change === 'object' && 'status' in change ? latest?.updatedAt
            : job.ticket.updatedAt;
          if (!latest || !expectedVersion || latest.updatedAt !== expectedVersion ||
              (replay && (!replay.entry.historyId || history[replay.replay].at(-1) !== replay.entry))) {
            forgetTicketHistory(job.ticket.id);
            throw new Error('Обращение изменилось. Это действие больше недоступно.');
          }
          const accepted = await sendChange(latest, change, job.effect);
          if (!accepted) return;
          if (change === 'delete' && !accepted.historyId) setQuick(null);
          if (typeof change === 'object' && 'comment' in change) setDetails(null);
          queue.current = queue.current.slice(1);
          setOperations(queue.current);
        }
      } catch (failure) {
        setQuick(null);
        if (active.current) setError(failure instanceof Error ? failure.message : 'Не удалось изменить задачу.');
      } finally {
        queue.current = [];
        setOperations([]);
        moving.current = false;
        writeFlight.current = null;
        finishMutation();
      }
    })();
    writeFlight.current = work;
    return work;
  }

  function mutate(ticket: DeletedTicket, change: Edit) {
    if (pending.current || moving.current || commitFlight.current) return Promise.resolve();
    const assignment = typeof change === 'object' && 'assignee' in change ? change : undefined;
    const renameChange = typeof change === 'object' && 'subject' in change ? change : undefined;
    if (change === 'delete' ? !ticket.canDelete : change === 'restore' ? !ticket.canRestore : assignment ? !canAssign(ticket) : renameChange ? !ticket.canRename :
      'comment' in change && !ticket.canEditComment) {
      setError('У вас нет прав на это действие с обращением.');
      return Promise.resolve();
    }
    const before = change === 'restore' ? { ...ticket, beforeId: history.trashed.get(ticket.id)?.beforeId ?? ticket.beforeId }
      : { ...ticket, beforeId: ticketPosition(ticket) };
    const assigneeId = assignment ? assignment.assignee?.id ?? null : ticket.assigneeId;
    if ((assignment && assigneeId === ticket.assigneeId) || renameChange?.subject === ticket.subject) {
      if (renameChange) setRename(null);
      if (assignment) setAssignmentId(null);
      return Promise.resolve();
    }
    const status = !assignment || assigneeId === ticket.assigneeId || ticket.status === 'CLOSED' ? ticket.status
      : assigneeId === null ? 'OPEN' : ticket.status === 'OPEN' ? 'IN_PROGRESS' : ticket.status;
    const after = { ...before, status,
      beforeId: status === ticket.status ? before.beforeId : boardRef.current?.tickets.find(row => row.status === status)?.id ?? null,
      subject: renameChange?.subject ?? ticket.subject,
      assigneeId,
      assigneeName: assignment ? assignment.assignee?.name ?? null : ticket.assigneeName,
      assigneeAvatarUrl: assignment ? assignment.assignee?.avatarUrl ?? null : ticket.assigneeAvatarUrl,
      canRestore: change === 'delete' ? ticket.canDelete : false };
    const preservePosition = Boolean(renameChange || (assignment && status === ticket.status));
    const entry = typeof change === 'object' && 'comment' in change ? undefined : {
      ticketId: ticket.id,
      before: { ticket: before, trashed: change === 'restore', preservePosition },
      after: { ticket: after, trashed: change === 'delete', preservePosition },
    };
    beginMutation();
    if (renameChange) setRename(null);
    setQuick(change === 'delete' ? entry ?? null : null);
    return queueOperation({ ticket, change, effect: entry && { entry } });
  }

  function replayHistory(direction: Direction, required?: HistoryEntry) {
    if (!boardRef.current || (commitFlight.current && !writeFlight.current) ||
        (pending.current && !writeFlight.current)) return false;
    const effects = queue.current.flatMap(operation => operation.effect ? [operation.effect] : []);
    const entry = projectHistory(history, effects)[direction].at(-1);
    if (!entry || (required && entry !== required)) return false;
    const ticket = currentTicket(entry.ticketId);
    if (!ticket || (!effects.some(effect => effect.entry.ticketId === ticket.id) &&
        ticket.updatedAt !== history.versions.get(ticket.id))) {
      forgetTicketHistory(entry.ticketId);
      setQuick(null);
      setError('Обращение изменилось. Это действие больше недоступно.');
      return true;
    }
    setQuick(null);
    setMenu(null);
    void queueOperation({ ticket, change: { replay: direction, entry }, effect: { entry, direction } });
    return true;
  }

  async function undo(action: PendingAction) {
    if (pending.current || moving.current || commitFlight.current || !actionsRef.current.some(row => row.requestId === action.requestId)) return;
    beginMutation();
    setQueuedUndo(action.requestId);
    try {
      await requestUndo(action);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Не удалось отменить действие.');
    } finally {
      setQueuedUndo(null);
      finishMutation();
    }
  }

  function forgetTicketHistory(id: number) {
    history.undo = history.undo.filter(entry => entry.ticketId !== id);
    history.redo = history.redo.filter(entry => entry.ticketId !== id);
    history.versions.delete(id);
    history.trashed.delete(id);
  }

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    function onKeyDown(event: KeyboardEvent) {
      if (!active.current || menu || details || deletion || rename || assignmentId !== null || dragging.current || event.defaultPrevented ||
          event.isComposing || event.repeat || event.altKey || !(event.ctrlKey || event.metaKey)) return;
      if (event.composedPath().some(node => node instanceof HTMLElement &&
        (node.isContentEditable || node.matches('input,textarea,select,[role=textbox]')))) return;
      const key = event.code === 'KeyZ' ? 'z' : event.code === 'KeyY' ? 'y' : event.key.toLowerCase();
      const direction = key === 'z' ? (event.shiftKey ? 'redo' : 'undo') : key === 'y' && !event.shiftKey ? 'redo' : null;
      if (!direction) return;
      const last = actionsRef.current.filter(action => action.action === 'delete').at(-1);
      if (direction === 'undo' && last && !writeFlight.current && !commitFlight.current &&
          !pending.current) {
        event.preventDefault();
        void undo(last);
        return;
      }
      if (replayHistory(direction)) event.preventDefault();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  });

  function enqueueMove(id: number, move: Move) {
    if (pending.current || actionsRef.current.some(action => action.ticketId === id)) return;
    const tickets = projectOperations(boardRef.current?.tickets ?? [], queue.current, false);
    const ticket = tickets.find(row => row.id === id);
    if (!ticket || !canMoveTicket(ticket, move.status, viewerId)) return;
    const beforeId = nextTicketId(tickets, ticket);
    if (ticket.status === move.status && beforeId === move.beforeId) return;
    const moved = placeTicket([ticket], { id, ...move }, viewer)[0];
    const entry = {
      ticketId: id,
      before: { ticket: { ...ticket, beforeId }, trashed: false },
      after: { ticket: { ...moved, beforeId: move.beforeId }, trashed: false },
    };
    setQuick(move.status === 'CLOSED' || ticket.status === 'CLOSED' ? entry : null);
    setMenu(null);
    void queueOperation({ ticket, change: move, effect: { entry } });
  }

  function drop(id: number, action: Status | 'delete', beforeId: number | null = null) {
    if (!dragging.current || id !== currentDragId.current) return;
    const ticket = projected.find(item => item.id === id);
    if (action !== 'delete') enqueueMove(id, { status: action, beforeId });
    else if (!moving.current && ticket && !pending.current && !actions.some(row => row.ticketId === id)) {
      setDropTarget('delete');
      void mutate(ticket, action).finally(() => setDropTarget(null));
    }
  }

  function selectView(mode: typeof viewMode) {
    if (mode === viewMode) return;
    setListActive(null);
    setChatFromBoard(false);
    knownListTicket.current = null;
    showTrash.current = mode === 'trash';
    setViewMode(mode);
    if (showTrash.current && board) void loadTrash();
    else {
      trashRead.current?.abort();
      trashRead.current = null;
      setTrashLoading(false);
    }
  }

  function closeChat() {
    if (chatFromBoard) selectView('board');
    else setListActive(null);
  }

  function openTicket(ticket: Ticket) {
    void continueBoard(() => {
      if (!canSplitChat) {
        router.push({ pathname: '/services/feedback', params: { feedbackId: String(ticket.id), from: 'kanban' } });
        return;
      }
      if (viewMode === 'board') {
        selectView('list');
        setChatFromBoard(true);
      }
      knownListTicket.current = ticket.id;
      setListActive(ticket.id);
    });
  }

  function canAssign(ticket: Ticket) {
    return ticket.canAssign === true;
  }

  function openAssignees(ticket: Ticket) {
    if (!canAssign(ticket)) return;
    if (assignmentId !== ticket.id) setAssigneeSearch('');
    setMenu(null);
    setAssignmentId(ticket.id);
    void loadAssignees(true);
  }

  function openNewTask() {
    void continueBoard(() => {
      if (viewMode === 'list' && canSplitChat) setListActive('new');
      else router.push({ pathname: '/services/feedback', params: { feedbackId: 'new', from: 'kanban' } });
    });
  }

  const handleChatRead = useCallback((id: number) => {
    setBoard(current => current && {
      ...current, tickets: current.tickets.map(ticket =>
        ticket.id === id && ticket.unreadCount ? { ...ticket, unreadCount: 0 } : ticket),
    });
  }, [setBoard]);

  function canOpenMenu(ticket: Ticket) {
    return !busy && !moving.current && !actions.some(row => row.ticketId === ticket.id);
  }

  const visibleTickets = projectTickets(projected, actions.filter(action => action.requestId !== queuedUndo));
  const visibleTasks = selectTickets(visibleTickets, viewMode === 'archive', mineOnly ? viewerId : null);
  const selectionPresent = typeof listActive === 'number' && visibleTasks.some(ticket => ticket.id === listActive);
  useEffect(() => {
    if (typeof listActive !== 'number') knownListTicket.current = null;
    else if (selectionPresent) knownListTicket.current = listActive;
    else if (knownListTicket.current === listActive) {
      setListActive(null);
      setChatFromBoard(false);
    }
  }, [listActive, selectionPresent]);
  const visibleTrash = projectOperations(trash, operations, true);
  const undoable = actions.filter(action => action.requestId !== queuedUndo &&
    (action.mode === 'untilNextAction' || (action.remainingMs ?? 0) > 0));
  const canDropDelete = Boolean(dragged?.canDelete);
  const canDropComplete = Boolean(dragged && dragged.status !== 'CLOSED' && canMoveTicket(dragged, 'CLOSED', viewerId));
  const archiveStatus = selected ? archiveReturnStatus(selected, viewerId) : null;

  function canReturnFromArchive(ticket: Ticket) {
    return canOpenMenu(ticket) && archiveReturnStatus(ticket, viewerId) !== null;
  }

  function returnFromArchive(ticket: Ticket) {
    const status = archiveReturnStatus(ticket, viewerId);
    if (status && canOpenMenu(ticket)) enqueueMove(ticket.id, { status, beforeId: null });
  }

  type MenuAction = ComponentProps<typeof HelpSheetAction> & { icon: keyof typeof Ionicons.glyphMap };
  const menuActions: MenuAction[] = [];
  if (selected && menu?.page === 'move') {
    menuActions.push({ label: 'Назад', icon: 'chevron-back', onPress: () => setMenu({ ...menu, page: undefined }) });
    columns.filter(column => choices.includes(column.key)).forEach(column => {
      menuActions.push({
        label: column.title,
        icon: kanbanStatusIcons[column.key],
        onPress: () => void enqueueMove(selected.id, { status: column.key, beforeId: null }),
      });
    });
  } else if (selected && menu) {
    menuActions.push({
      label: 'Подробнее', icon: 'information-circle-outline', onPress: () => {
        setMenu(null);
        setError('');
        setDetails({ id: selected.id, updatedAt: selected.updatedAt, comment: selected.adminComment ?? '' });
      },
    });
    if (archiveStatus) menuActions.push({
      label: 'Вернуть из архива', icon: 'arrow-undo-outline',
      onPress: () => returnFromArchive(selected),
    });
    if (selected.status !== 'CLOSED' && choices.includes('CLOSED')) menuActions.push({
      label: 'Завершить', icon: 'checkmark-circle-outline',
      onPress: () => enqueueMove(selected.id, { status: 'CLOSED', beforeId: null }),
    });
    if (selected.status !== 'CLOSED' && columns.some(column => choices.includes(column.key))) menuActions.push({
      label: 'Переместить', icon: 'swap-horizontal', trailing: 'chevron-forward',
      onPress: () => setMenu({ ...menu, page: 'move' }),
    });
    if (canAssign(selected)) menuActions.push({
      label: 'Назначить исполнителя', icon: 'person-add-outline', trailing: 'chevron-forward',
      onPress: () => openAssignees(selected),
    });
    if (selected.canRename) menuActions.push({
      label: 'Переименовать таску', icon: 'pencil-outline',
      onPress: () => { setMenu(null); setError(''); setRename({ ticket: selected, subject: selected.subject }); },
    });
    if (selected.canDelete) menuActions.push({
      label: 'Удалить', icon: 'trash-outline', destructive: true,
      onPress: () => { setMenu(null); setDeletion(selected); },
    });
  }

  const feedback = error || loadError ? (
    <Text accessibilityLiveRegion="polite" style={[styles.feedback, { color: colors.error }]}>{error || loadError}</Text>
  ) : null;
  const header = (
    <KanbanHeader
        title={{ board: 'Канбан', list: 'Входящие', archive: 'Архив', trash: 'Корзина' }[viewMode]}
        onBack={handleBack}
        actions={<>
          {viewMode !== 'archive' && <KanbanHeaderAction icon="add" label="Новая задача" colors={colors} onPress={openNewTask} />}
          <KanbanViewSwitch colors={colors} listSelected={viewMode === 'archive' || viewMode === 'trash' ? null : viewMode === 'list'}
            onChange={list => selectView(list ? 'list' : 'board')} />
          <KanbanHeaderAction icon="archive-outline" label="Архив" colors={colors}
            selected={viewMode === 'archive'} onPress={() => selectView('archive')} />
          {viewMode !== 'trash' && <KanbanAssigneeSwitch colors={colors} mineOnly={mineOnly} onChange={setMineOnly} />}
        </>}
      />
  );

  return (
    <View onLayout={event => setWorkspaceWidth(event.nativeEvent.layout.width)}
      style={[styles.page, { backgroundColor: colors.background, paddingBottom: bottom }]}>
      {(!board || !chatView) && header}
      {!board ? (
        <View style={styles.center}>
          {loadError ? <Text accessibilityRole="alert" style={{ color: colors.text }}>{loadError}</Text>
            : <ActivityIndicator color={colors.tint} accessibilityLabel="Загружаем канбан" />}
        </View>
      ) : (
        <>
          {!chatView && feedback}
          {viewMode === 'trash' ? <ScrollView contentContainerStyle={styles.chatList}>
            {trashLoading ? <ActivityIndicator color={colors.tint} /> : null}
            {!trashLoading && visibleTrash.length === 0 ? <Text style={{ color: colors.secondaryText }}>Корзина пуста</Text> : null}
            {visibleTrash.map(ticket => <View key={ticket.id} style={[styles.chatRow, { borderColor: colors.inputBorder }]}>
              <Ionicons name="trash-outline" size={20} color={colors.secondaryText} />
              <Text numberOfLines={1} style={[styles.taskTitle, styles.chatTitle, { color: colors.text }]}>{ticket.subject}</Text>
              {ticket.canRestore ? <Action label="Восстановить" icon="arrow-undo-outline" colors={colors} compact disabled={busy}
                onPress={() => void mutate(ticket, 'restore')} /> : null}
            </View>)}
          </ScrollView> : chatView ? <KanbanChatList
            header={<>{header}{feedback}</>} archived={viewMode === 'archive'}
            tickets={visibleTasks} focused={focused} userId={userId} canManage={feedbackSession.canManage}
            splitView={canSplitChat} active={listActive}
            onBack={chatFromBoard ? closeChat : undefined}
            onRestore={returnFromArchive} canRestore={canReturnFromArchive}
            onCreated={id => { knownListTicket.current = null; setListActive(id); void load(); }}
            onRead={handleChatRead}
            onOpen={openTicket} canOpenMenu={canOpenMenu}
            onMenu={(ticket, anchor) => { if (canOpenMenu(ticket)) setMenu({ id: ticket.id, anchor }); }}
          /> : <BoardPinch><ScrollView horizontal {...dragScroll} onLayout={(event) => setBoardWidth(event.nativeEvent.layout.width)} style={styles.board} contentContainerStyle={styles.columns}>
            {columns.map((column, index) => {
              const tickets = visibleTasks.filter(ticket => ticket.status === column.key);
              const ribbon = columnColors[index];
              return (
                <View key={column.key} style={[
                  styles.column, { width: columnWidth },
                  index > 0 && { borderLeftWidth: 1, borderStyle: 'dashed', borderLeftColor: colors.inputBorder },
                ]}>
                  <DropColumn enabled={!dragged || canMoveTicket(dragged, column.key, viewerId)}
                    onDropTask={(id, beforeId) => drop(id, column.key, beforeId)}>
                    <ColumnRibbon status={column.key} title={column.title} count={tickets.length} color={ribbon} compact={compactBoard} />
                    <ColumnScroll nestedScrollEnabled contentContainerStyle={[styles.cards, compactBoard && styles.cardsCompact]}>
                      {tickets.map((ticket) => {
                        const movable = !actions.some(row => row.ticketId === ticket.id) &&
                          (canMoveTicket(ticket, ticket.status, viewerId) || ticket.canDelete);
                        return <Draggable key={ticket.id} id={ticket.id} enabled={Boolean(movable && !busy)}
                          onOpen={() => openTicket(ticket)} menuEnabled={canOpenMenu(ticket)} onDragChange={onDragChange} onMenu={(anchor) => {
                            if (canOpenMenu(ticket)) setMenu({ id: ticket.id, anchor });
                          }}>
                          <KanbanCard ticket={ticket} colors={colors} compact={compactBoard}
                            menuEnabled={canOpenMenu(ticket)} onOpen={() => openTicket(ticket)} />
                        </Draggable>;
                      })}
                      <DropPlaceholder />
                    </ColumnScroll>
                  </DropColumn>
                </View>
              );
            })}
          </ScrollView></BoardPinch>}
        </>
      )}
      {dragged || dropTarget || quick || undoable.length > 0 ? (
        <View style={[styles.targets, { bottom: bottom + 20 }]} pointerEvents="box-none">
          {(dragged || dropTarget) && <View style={styles.targetRow} pointerEvents="box-none">
            <DropColumn bare enabled={canDropDelete} onDropHover={setTrashHovered} onDropTask={id => drop(id, 'delete')}>
              <View testID="kanban-delete-target" style={styles.target} accessibilityLabel="Удалить">
                <KanbanTrashIcon color={colors.error} open={canDropDelete && trashHovered}
                  disabled={Boolean(dragged && !canDropDelete)} />
              </View>
            </DropColumn>
            <DropColumn bare enabled={canDropComplete} onDropHover={setCompleteHovered} onDropTask={id => drop(id, 'CLOSED')}>
              <View testID="kanban-complete-target" style={styles.target} accessibilityLabel="Завершить">
                <KanbanCompleteIcon color={colors.tint} hovered={completeHovered} disabled={!canDropComplete} />
              </View>
            </DropColumn>
          </View>}
          <View style={styles.targetSlot} pointerEvents="box-none">
            {quick ? <Pressable accessibilityRole="button"
              accessibilityLabel="Отменить" style={styles.undo} onPress={() => replayHistory('undo', quick)}>
              <Text style={[styles.undoLabel, { color: colors.tint, backgroundColor: colors.background }]}>Отменить</Text>
            </Pressable> : null}
            {undoable.map(action => <Pressable key={action.requestId} accessibilityRole="button" disabled={busy}
              accessibilityLabel={`Отменить действие для обращения №${action.ticketId}`}
              style={styles.undo} onPress={() => void undo(action)}>
              <Text style={[styles.undoLabel, { color: colors.tint, backgroundColor: colors.background }]}>Отменить</Text>
            </Pressable>)}
          </View>
        </View>
      ) : null}
      {selected && menu ? <KanbanMenuLayer mobile={mobileMenu} anchor={menu.anchor} actionCount={menuActions.length} onClose={() => setMenu(null)}>
        {mobileMenu ? (
          <ScrollView style={{ flexGrow: 0, maxHeight: Math.max(60, height - top - Math.max(24, bottom + 16) - 104) }}
            contentContainerStyle={styles.menuActions}>
            {menuActions.map(action => <HelpSheetAction key={action.label} {...action} />)}
          </ScrollView>
        ) : menuActions.map(action => <HelpDropdownAction key={action.label} {...action} />)}
      </KanbanMenuLayer> : null}
      {details && detailTicket ? <KanbanDetailsLayer mobile={mobileMenu} onClose={closeDetails} covered={entities.isOpen}>
          <View accessibilityViewIsModal testID={mobileMenu ? 'kanban-details-sheet' : undefined}
            style={mobileMenu
              ? [styles.detailsDialog, styles.detailsSheet, { backgroundColor: surface.panel, paddingBottom: Math.max(12, bottom) }]
              : [styles.dialog, styles.detailsDialog, { backgroundColor: colors.cardBackground, borderColor: colors.inputBorder }]}>
            {mobileMenu ? <HelpSheetHandle /> : null}
            <ScrollView keyboardShouldPersistTaps="handled" style={mobileMenu ? styles.detailsScroll : undefined} contentContainerStyle={styles.detailsContent}>
              <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>{detailTicket.subject}</Text>
              <Text style={{ color: colors.secondaryText }}>№{detailTicket.id} · {categoryLabels[detailTicket.category]}</Text>
              {[
                { role: 'Автор', id: detailTicket.ownerId, name: detailTicket.ownerName, avatar: detailTicket.ownerAvatarUrl },
                { role: 'Исполнитель', id: detailTicket.assigneeId, name: detailTicket.assigneeName, avatar: detailTicket.assigneeAvatarUrl },
              ].map(person => <View key={person.role} style={styles.detailPerson}>
                <Text style={{ color: colors.secondaryText }}>{person.role}:</Text>
                {person.id ? <Pressable accessibilityRole="link" style={[styles.action, styles.detailPersonLink]} onPress={() => {
                  entities.openEntity({ v: 1, source: 'app', kind: 'user', id: String(person.id) }, person.name ?? undefined);
                }}>
                  <UserAvatar identityKey={person.id} uri={person.avatar} size={32} initials={person.name?.slice(0, 1)} />
                  <Text style={{ color: colors.text, flex: 1 }}>{person.name || `Пользователь №${person.id}`}</Text>
                  <Ionicons name="chevron-forward" size={14} color={colors.secondaryText} />
                </Pressable> : <Text style={{ color: colors.text }}>Не назначен</Text>}
              </View>)}
              {(detailTicket.canEditComment || detailTicket.adminComment) ? <>
                <Text style={{ color: colors.secondaryText }}>Комментарий администратора</Text>
                {detailTicket.canEditComment ? <TextInput accessibilityLabel="Комментарий администратора" multiline maxLength={20000}
                  style={[styles.input, styles.messageInput, styles.detailInput, { color: colors.text, borderColor: colors.inputBorder }]}
                  value={details.comment} editable={!busy}
                  onChangeText={comment => setDetails(current => current && { ...current, comment })} />
                  : <Text style={{ color: colors.text }}>{detailTicket.adminComment}</Text>}
              </> : null}
              {error ? <Text accessibilityRole="alert" style={{ color: colors.error }}>{error}</Text> : null}
            </ScrollView>
            <View style={styles.dialogActions}>
              {detailTicket.canEditComment ? <Action label="Сохранить" colors={colors} compact
                disabled={busy || details.comment.trim() === (detailTicket.adminComment ?? '')}
                onPress={() => void mutate({ ...detailTicket, updatedAt: details.updatedAt }, { comment: details.comment.trim() })} /> : null}
              <Action label={detailTicket.canEditComment ? 'Отменить' : 'Закрыть'} colors={colors} compact disabled={busy} onPress={closeDetails} />
            </View>
          </View>
      </KanbanDetailsLayer> : null}
      {assignmentTicket ? <Modal transparent visible onRequestClose={() => setAssignmentId(null)}>
        <View style={styles.overlay}>
          <View accessibilityViewIsModal style={[styles.dialog, { backgroundColor: colors.cardBackground, borderColor: colors.inputBorder }]}>
            <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Назначить исполнителя</Text>
            <TextInput accessibilityLabel="Поиск исполнителя" placeholder="Поиск исполнителя" placeholderTextColor={colors.secondaryText}
              style={[styles.input, { color: colors.text, borderColor: colors.inputBorder }]}
              value={assigneeSearch} onChangeText={setAssigneeSearch} />
            {assignLoading ? <ActivityIndicator color={colors.tint} /> : null}
            {!assignLoading && !assignees ? <Action label="Повторить загрузку" colors={colors} onPress={() => void openAssignees(assignmentTicket)} /> : null}
            <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: Math.min(360, height / 3) }}>
              {assignmentTicket.assigneeId !== null ? <Action label="Снять исполнителя" colors={colors}
                onPress={() => void mutate(assignmentTicket, { assignee: null })} /> : null}
              {assignees?.filter(user => user.id !== assignmentTicket.assigneeId
                && user.name.toLocaleLowerCase().includes(assigneeSearch.trim().toLocaleLowerCase())).map(user =>
                <Action key={user.id} label={user.name} icon="person-outline" colors={colors}
                  onPress={() => void mutate(assignmentTicket, { assignee: user })} />)}
            </ScrollView>
            <Action label="Отмена" colors={colors} onPress={() => setAssignmentId(null)} />
          </View>
        </View>
      </Modal> : null}
      {rename ? <Modal transparent visible onRequestClose={() => { if (!busy) setRename(null); }}>
        <View style={styles.overlay}>
          <View accessibilityViewIsModal style={[styles.dialog, { backgroundColor: colors.cardBackground, borderColor: colors.inputBorder }]}>
            <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Переименовать таску</Text>
            <TextInput accessibilityLabel="Название" placeholder="Название" placeholderTextColor={colors.secondaryText}
              style={[styles.input, { color: colors.text, borderColor: colors.inputBorder }]}
              editable={!busy} maxLength={200} value={rename.subject} onChangeText={subject => setRename({ ...rename, subject })} />
            {error ? <Text accessibilityRole="alert" style={{ color: colors.error }}>{error}</Text> : null}
            <View style={styles.dialogActions}>
              <Action label="Сохранить" colors={colors} compact disabled={busy || !rename.subject.trim() || rename.subject.trim() === rename.ticket.subject}
                onPress={() => void mutate(rename.ticket, { subject: rename.subject.trim() })} />
              <Action label="Отменить" colors={colors} compact disabled={busy} onPress={() => setRename(null)} />
            </View>
          </View>
        </View>
      </Modal> : null}
      {deletion ? <Modal transparent visible onRequestClose={() => setDeletion(null)}>
        <View style={styles.overlay}>
          <View accessibilityViewIsModal style={[styles.dialog, { backgroundColor: colors.cardBackground, borderColor: colors.inputBorder }]}>
            <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Перенести обращение в корзину?</Text>
            <Text style={{ color: colors.secondaryText }}>№{deletion.id} · {deletion.subject}</Text>
            <Text style={{ color: colors.secondaryText }}>Обращение можно восстановить из корзины.</Text>
            <Action label="Перенести в корзину" icon="trash-outline" colors={colors} destructive onPress={() => void mutate(deletion, 'delete')} />
            <Action label="Отмена" colors={colors} onPress={() => setDeletion(null)} />
          </View>
        </View>
      </Modal> : null}
    </View>
  );
}

function Action({ label, icon, trailing, colors, destructive, disabled, compact, onPress }: {
  label: string; icon?: keyof typeof Ionicons.glyphMap; colors: Palette;
  trailing?: keyof typeof Ionicons.glyphMap; destructive?: boolean; disabled?: boolean; compact?: boolean; onPress: () => void;
}) {
  const foreground = destructive ? colors.error : colors.text;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.action, {
        backgroundColor: pressed ? colors.inputBorder : 'transparent', opacity: disabled ? 0.5 : 1,
      }]}>
      {icon ? <Ionicons name={icon} size={17} color={foreground} /> : null}
      <Text style={{ color: foreground, fontWeight: '600', fontSize: 14, flex: compact ? undefined : 1 }}>{label}</Text>
      {trailing ? <Ionicons name={trailing} size={14} color={colors.secondaryText} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, gap: 12 },
  chatList: { paddingHorizontal: 16, paddingBottom: 16 },
  chatRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  chatTitle: { flex: 1, gap: 4 },
  feedback: { paddingHorizontal: 12, paddingBottom: 8 },
  board: { flex: 1 },
  columns: { flexGrow: 1, alignItems: 'stretch' },
  column: { minHeight: 0, minWidth: 0, flexShrink: 0 },
  cards: { width: '100%', minWidth: 0, gap: 8, paddingHorizontal: 8, paddingBottom: 12 },
  cardsCompact: { gap: 4, paddingHorizontal: 2 },
  taskTitle: { fontSize: 15, fontWeight: '700' },
  action: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36, paddingHorizontal: 8, borderRadius: 6 },
  targets: { position: 'absolute', alignSelf: 'center', width: 240, maxWidth: '96%', alignItems: 'center' },
  menuActions: { gap: 10 },
  target: { minWidth: 78, minHeight: 64, alignItems: 'center', justifyContent: 'center' },
  targetRow: { flexDirection: 'row', width: 192, minHeight: 64 },
  targetSlot: { alignItems: 'center' },
  undo: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  undoLabel: { fontWeight: '700', fontSize: 15, fontVariant: ['tabular-nums'], padding: 4, borderRadius: 4 },
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 12, backgroundColor: '#0008' },
  detailsDialog: { maxHeight: '100%' },
  detailsSheet: { width: '100%', paddingHorizontal: 18, borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: 'hidden' },
  detailsScroll: { flexGrow: 0, flexShrink: 1 },
  detailsContent: { gap: 4 },
  detailInput: { fontSize: 16 },
  detailPerson: { flexDirection: 'row', alignItems: 'center' },
  detailPersonLink: { flex: 1 },
  dialogActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  dialog: { width: '100%', maxWidth: 420, gap: 4, padding: 10, borderRadius: 12, borderWidth: 1 },
  input: { borderWidth: 1, borderRadius: 8, padding: 10 },
  messageInput: { minHeight: 90, textAlignVertical: 'top' },
  heading: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
});
