import { resolveProfileAvatar, UserAvatar } from '@/components/Profile/UserAvatar';
import { useEntityCards } from '@/src/features/entityCards/EntityCardContext';
import { clearDeletedFeedbackMarker } from '../feedback/feedbackSession';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOptionalLastServiceRoute } from '@/src/features/navigation/LastServiceRouteContext';
import { Colors, type ThemeKey } from '@/constants/Colors';
import { AuthContext } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { httpRequest } from '@/src/shared/api/httpClient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  BackHandler, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions,
} from 'react-native';
import { ActivityIndicator } from 'react-native-paper';
import { ColumnScroll, Draggable, DropColumn, DropPlaceholder, useBoardDragScroll, type MenuAnchor } from './KanbanDrag';
import { KanbanHeader, KanbanHeaderAction } from './KanbanHeader';
import { ColumnRibbon, KanbanCard, columnColors } from './KanbanBoardPresentation';
import { KanbanChatList } from './KanbanChatList';
import { connectKanban } from './kanbanSocket';

import { columns, allowedStatuses, categoryLabels, type Ticket, type Status, type Board, type PendingAction, projectTickets, placeTicket, canMoveTicket, type Move, type TicketMove, type BoardPerson, type DeletedTicket, nextTicketId, restorePosition } from './board';

type HistoryEntry = { ticketId: number; historyId: string };
type TicketChange = { ok: boolean; updatedAt: string; status: Status; assigneeId: number | null; assigneeName?: string | null; assigneeAvatarUrl?: string | null; historyId?: string; subject?: string; adminComment?: string | null; beforeId?: number | null; trashed?: boolean; ticket?: Ticket };
type Assignee = BoardPerson;
type Change = Move | { comment: string } | 'delete' | 'restore' | { assignee: Assignee | null } | { subject: string } | { replay: 'undo' | 'redo'; entry: HistoryEntry };
const HISTORY_LIMIT = 100;
const historyByProfile = new Map<number, { undo: HistoryEntry[]; redo: HistoryEntry[]; versions: Map<number, string>; trashed: Map<number, DeletedTicket> }>();

function getHistory(userId: number) {
  const history = historyByProfile.get(userId) ?? { undo: [], redo: [], versions: new Map<number, string>(), trashed: new Map<number, DeletedTicket>() };
  historyByProfile.set(userId, history);
  return history;
}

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
  const { width, height } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const router = useRouter();
  const entities = useEntityCards();
  const lastService = useOptionalLastServiceRoute();
  const [viewMode, setViewMode] = useState<'board' | 'list' | 'trash'>('board');
  const showTrash = useRef(false);
  const trashRead = useRef<AbortController | null>(null);
  const [trash, setTrash] = useState<Ticket[]>([]);
  const [trashLoading, setTrashLoading] = useState(false);
  const dragScroll = useBoardDragScroll();
  const [boardWidth, setBoardWidth] = useState(width);
  const [zoomedOut, setZoomedOut] = useState(false);
  const narrowBoard = width < 900;
  const overview = narrowBoard && zoomedOut;
  const menuWidth = Math.min(288, width - 24);
  const columnWidth = overview || !narrowBoard
    ? Math.floor(boardWidth / columns.length)
    : Math.max(180, Math.min(boardWidth - 36, 345));
  const [board, renderBoard] = useState<Board | null>(null);
  const boardRef = useRef<Board | null>(null);
  const setBoard = useCallback((next: Board | null | ((current: Board | null) => Board | null)) => {
    boardRef.current = typeof next === 'function' ? next(boardRef.current) : next;
    renderBoard(boardRef.current);
  }, []);
  const queue = useRef<TicketMove[]>([]);
  const [moves, setMoves] = useState<TicketMove[]>([]);
  const moving = useRef(false);
  const [actions, setActions] = useState<PendingAction[]>([]);
  const history = getHistory(userId);
  const [restoring, setRestoring] = useState<DeletedTicket | null>(null);
  const [hidden, setHidden] = useState<number | null>(null);
  const [quick, setQuick] = useState<{ ticket: DeletedTicket; action: PendingAction['action']; entry?: HistoryEntry } | null>(null);
  const quickInFlight = useRef(false);
  const [queuedUndo, setQueuedUndo] = useState<string | null>(null);
  const undoRequested = useRef<string | null>(null);
  const [assignees, setAssignees] = useState<Assignee[] | null>(null);
  const assigneesCache = useRef<Assignee[] | null>(null);
  const assigneesRead = useRef<AbortController | null>(null);
  const [assignLoading, setAssignLoading] = useState(false);
  const [assignmentId, setAssignmentId] = useState<number | null>(null);
  const [assigneeSearch, setAssigneeSearch] = useState('');
  const [details, setDetails] = useState<{ id: number; comment: string; updatedAt: string } | null>(null);
  const [rename, setRename] = useState<{ ticket: Ticket; subject: string } | null>(null);
  const mobileMenu = Platform.OS !== 'web' || width < 600;
  const [draft, setDraft] = useState<{ subject: string; text: string; requestId: string } | null>(null);
  const commitFlight = useRef<Promise<boolean> | null>(null);
  const actionsRef = useRef<PendingAction[]>([]);
  const [menu, setMenu] = useState<{ id: number; anchor?: MenuAnchor; page?: 'move' } | null>(null);
  const [deletion, setDeletion] = useState<Ticket | null>(null);
  const currentDragId = useRef<number | null>(null);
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
    queue.current = [];
    setMoves([]);
    setRestoring(null);
    setHidden(null);
    setQuick(null);
    trashRead.current?.abort();
    trashRead.current = null;
    setTrash([]);
    setTrashLoading(false);
    setDraft(null);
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
  }, [setBoard, updateActions]);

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
  }, [deny, userId]);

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
            const ticket = board?.tickets.find(row => row.id === action.ticketId);
            if (response.data.trashed && ticket) {
              history.trashed.set(ticket.id, {
                ...ticket, canRestore: ticket.canDelete, updatedAt: response.data.updatedAt,
                beforeId: nextTicketId(boardRef.current?.tickets ?? [], ticket),
              });
            }
            applyChange(action.ticketId, response.data);
            remember(action.ticketId, response.data);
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
    if (id === null && dirty.current) void load();
  }

  const selected = board?.tickets.find((ticket) => ticket.id === menu?.id);
  const assignmentTicket = board?.tickets.find(ticket => ticket.id === assignmentId);
  const projected = moves.reduce((tickets, move) => placeTicket(tickets, move, viewer), board?.tickets ?? []);
  const detailTicket = board?.tickets.find(ticket => ticket.id === details?.id);
  const detailsOpen = Boolean(details && detailTicket);
  const closeDetails = useCallback(() => {
    if (!busy) setDetails(null);
  }, [busy]);

  useFocusEffect(useCallback(() => {
    if (Platform.OS === 'web' || !detailsOpen || entities.isOpen) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      closeDetails();
      return true;
    });
    return () => subscription.remove();
  }, [closeDetails, detailsOpen, entities.isOpen]));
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

  function remember(ticketId: number, change: TicketChange) {
    if (change.historyId) {
      history.undo.push({ ticketId, historyId: change.historyId });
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

  async function sendChange(ticket: DeletedTicket, change: Change) {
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
    } else remember(ticket.id, result);
    return result;
  }

  async function mutate(ticket: Ticket, change: Change) {
    if (pending.current || moving.current) return;
    const assignment = typeof change === 'object' && 'assignee' in change ? change : undefined;
    const replay = typeof change === 'object' && 'replay' in change ? change : undefined;
    const renameChange = typeof change === 'object' && 'subject' in change ? change : undefined;
    if (!replay && (change === 'delete' ? !ticket.canDelete : change === 'restore' ? !ticket.canRestore : assignment ? !canAssign(ticket) : renameChange ? !ticket.canRename :
      'comment' in change && !ticket.canEditComment)) {
      setError('У вас нет прав на это действие с обращением.');
      return;
    }
    const kind = change === 'delete' ? 'delete' : null;
    beginMutation();
    quickInFlight.current = Boolean(kind);
    const beforeId = nextTicketId(boardRef.current?.tickets ?? [], ticket);
    const quickTicket = { ...ticket, beforeId };
    setQuick(kind ? { ticket: quickTicket, action: kind } : null);
    if (change === 'delete') setHidden(ticket.id);
    else if (replay && ticket.canRestore) setRestoring(history.trashed.get(ticket.id) ?? ticket);
    try {
      if (!await commitActions()) { setQuick(null); return; }
      const result = await sendChange(ticket, change);
      if (!result) { setQuick(null); return; }
      if (renameChange) setRename(null);
      if (typeof change === 'object' && 'comment' in change) setDetails(null);
      const entry = result.historyId ? { ticketId: ticket.id, historyId: result.historyId } : undefined;
      if (kind && entry) {
        if (undoRequested.current) {
          try {
            await sendChange({ ...ticket, updatedAt: result.updatedAt }, { replay: 'undo', entry });
            setQuick(null);
          } catch (failure) {
            setQuick({ ticket: { ...quickTicket, updatedAt: result.updatedAt }, action: kind, entry });
            throw failure;
          }
        } else setQuick({ ticket: { ...quickTicket, updatedAt: result.updatedAt }, action: kind, entry });
      } else setQuick(null);
    } catch (failure) {
      if (!undoRequested.current) setQuick(null);
      if (active.current) setError(failure instanceof Error ? failure.message : 'Не удалось изменить задачу.');
    } finally {
      undoRequested.current = null;
      quickInFlight.current = false;
      setQueuedUndo(null);
      setRestoring(null);
      setHidden(null);
      finishMutation();
    }
  }

  async function undoQuick() {
    if (!quick || undoRequested.current) return;
    if (quickInFlight.current) {
      undoRequested.current = String(quick.ticket.id);
      setQueuedUndo('quick');
      return;
    }
    if (quick.entry && !pending.current && !commitFlight.current) {
      const latest = board?.tickets.find(ticket => ticket.id === quick.ticket.id)
        ?? trash.find(ticket => ticket.id === quick.ticket.id) ?? history.trashed.get(quick.ticket.id);
      if (!latest || latest.updatedAt !== quick.ticket.updatedAt) {
        forgetTicketHistory(quick.ticket.id);
        setQuick(null);
        setError('Обращение изменилось. Это действие больше недоступно.');
        return;
      }
      beginMutation();
      setQueuedUndo('quick');
      try {
        await sendChange(latest, { replay: 'undo', entry: quick.entry });
        setQuick(null);
      } catch (failure) {
        if (active.current) setError(failure instanceof Error ? failure.message : 'Не удалось отменить действие.');
      } finally {
        setQueuedUndo(null);
        finishMutation();
      }
    }
  }

  async function undo(action: PendingAction) {
    if (pending.current || commitFlight.current || !actionsRef.current.some(row => row.requestId === action.requestId)) return;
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
      if (!active.current || menu || details || deletion || draft || rename || assignmentId !== null || dragging.current || event.defaultPrevented ||
          event.isComposing || event.repeat || event.altKey || !(event.ctrlKey || event.metaKey)) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role=textbox]')) return;
      const key = event.code === 'KeyZ' ? 'z' : event.code === 'KeyY' ? 'y' : event.key.toLowerCase();
      const direction = key === 'z' ? (event.shiftKey ? 'redo' : 'undo') : key === 'y' && !event.shiftKey ? 'redo' : null;
      if (!direction) return;
      if (direction === 'undo' && quick) {
        event.preventDefault();
        void undoQuick();
        return;
      }
      const last = actions.filter(action => action.action === 'delete').at(-1);
      if (direction === 'undo' && last) {
        event.preventDefault();
        void undo(last);
        return;
      }
      if (pending.current || moving.current || commitFlight.current) return;
      const entry = history[direction].at(-1);
      if (!entry) return;
      event.preventDefault();
      const ticket = board?.tickets.find(row => row.id === entry.ticketId) ?? trash.find(row => row.id === entry.ticketId)
        ?? history.trashed.get(entry.ticketId);
      if (!ticket || ticket.updatedAt !== history.versions.get(entry.ticketId)) {
        forgetTicketHistory(entry.ticketId);
        setError('Обращение изменилось. Это действие больше недоступно.');
        return;
      }
      void mutate(ticket, { replay: direction, entry });
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  });

  async function enqueueMove(id: number, move: Move) {
    if (pending.current || actionsRef.current.some(action => action.ticketId === id)) return;
    const tickets = queue.current.reduce((current, queued) => placeTicket(current, queued, viewer), boardRef.current?.tickets ?? []);
    const ticket = tickets.find(row => row.id === id);
    if (!ticket || !canMoveTicket(ticket, move.status, viewerId)) return;
    const column = tickets.filter(row => row.status === move.status);
    const index = column.findIndex(row => row.id === id);
    if (index >= 0 && (column[index + 1]?.id ?? null) === move.beforeId) return;
    queue.current = [...queue.current, { id, ...move }];
    setMoves(queue.current);
    setQuick(null);
    setMenu(null);
    if (moving.current) return;
    moving.current = true;
    readRef.current?.abort();
    readRef.current = null;
    setError('');
    try {
      if (!await commitActions()) return;
      while (queue.current.length) {
        const { id: ticketId, ...destination } = queue.current[0];
        const latest = boardRef.current?.tickets.find(row => row.id === ticketId);
        if (!latest) break;
        if (!await sendChange(latest, destination)) break;
        queue.current = queue.current.slice(1);
        setMoves(queue.current);
      }
    } catch (failure) {
      if (active.current) setError(failure instanceof Error ? failure.message : 'Не удалось переместить обращение.');
    } finally {
      moving.current = false;
      queue.current = [];
      setMoves([]);
      void load();
    }
  }

  function drop(id: number, action: Status | 'delete', beforeId: number | null = null) {
    if (!dragging.current || id !== currentDragId.current) return;
    const ticket = projected.find(item => item.id === id);
    if (action !== 'delete') void enqueueMove(id, { status: action, beforeId });
    else if (!moving.current && ticket && !pending.current && !actions.some(row => row.ticketId === id)) {
      setDropTarget('delete');
      void mutate(ticket, action).finally(() => setDropTarget(null));
    }
  }

  function selectView(mode: typeof viewMode) {
    showTrash.current = mode === 'trash';
    setViewMode(mode);
    if (showTrash.current && board) void loadTrash();
    else {
      trashRead.current?.abort();
      trashRead.current = null;
      setTrashLoading(false);
    }
  }

  function openTicket(ticket: Ticket) {
    void continueBoard(() => router.push({
      pathname: '/services/feedback', params: { feedbackId: String(ticket.id), from: 'kanban' },
    }));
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

  async function openNewTask() {
    await continueBoard(() => { setError(''); setDraft({ subject: '', text: '', requestId: createRequestId() }); });
  }

  async function createTask() {
    if (!draft || !draft.subject.trim() || pending.current || moving.current) return;
    beginMutation();
    try {
      const response = await httpRequest<object, { ok: boolean; ticketId: number }>('/api/kanban/tickets', {
        method: 'POST', expectedUserId: userId,
        body: { ...draft, subject: draft.subject.trim(), text: draft.text.trim() || draft.subject.trim() },
      });
      if (response.status === 401) { deny(); return; }
      if (!response.ok || !response.data?.ok) throw new Error(response.message || 'Не удалось создать задачу.');
      history.redo.length = 0;
      setDraft(null);
      router.push({ pathname: '/services/feedback', params: { feedbackId: String(response.data.ticketId), from: 'kanban' } });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Не удалось создать задачу.');
    } finally {
      finishMutation();
    }
  }

  function canOpenMenu(ticket: Ticket) {
    return !busy && !moving.current && !actions.some(row => row.ticketId === ticket.id);
  }

  const reverting = queuedUndo === 'quick' ? quick?.ticket : restoring;
  const displayedTickets = projected.filter(ticket => ticket.id !== hidden || reverting?.id === ticket.id)
    .map(ticket => ticket.id === reverting?.id ? reverting : ticket);
  const ticketsOnBoard = projectTickets(
    reverting ? restorePosition(displayedTickets, reverting) : displayedTickets,
    actions.filter(action => action.requestId !== queuedUndo),
  );
  const visibleTrash = trash.filter(ticket => ticket.id !== reverting?.id);
  const undoable = actions.filter(action => action.action === 'delete' && action.requestId !== queuedUndo).filter(action => action.mode === "untilNextAction" || (action.remainingMs ?? 0) > 0);
  const canDropDelete = Boolean(dragged?.canDelete);

  return (
    <View style={[styles.page, { backgroundColor: colors.background, paddingBottom: bottom }]}>
      <KanbanHeader
        title={viewMode === 'board' ? 'Канбан' : viewMode === 'list' ? 'Входящие' : 'Корзина'}
        onBack={() => void continueBoard(() => {
          lastService?.clearLastServiceRoute();
          if (router.canGoBack()) router.back();
          else router.replace('/services');
        })}
        actions={<>
          <KanbanHeaderAction icon="albums-outline" label="Доска" colors={colors} selected={viewMode === 'board'} onPress={() => selectView('board')} />
          <KanbanHeaderAction icon="chatbubbles-outline" label="Список чатов" shortLabel={width < 520 ? 'Чаты' : undefined} colors={colors} selected={viewMode === 'list'} onPress={() => selectView('list')} />
          <KanbanHeaderAction icon="add" label="Новая задача" shortLabel={width < 520 ? 'Создать' : undefined} colors={colors} onPress={() => void openNewTask()} />
          {narrowBoard && viewMode === 'board' ? <KanbanHeaderAction icon={overview ? 'expand-outline' : 'contract-outline'}
            label={overview ? 'Крупнее' : 'Обзор'} colors={colors} selected={overview} onPress={() => setZoomedOut(!overview)} /> : null}
        </>}
      />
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
          {viewMode === 'trash' ? <ScrollView contentContainerStyle={styles.chatList}>
            {trashLoading ? <ActivityIndicator color={colors.tint} /> : null}
            {!trashLoading && visibleTrash.length === 0 ? <Text style={{ color: colors.secondaryText }}>Корзина пуста</Text> : null}
            {visibleTrash.map(ticket => <View key={ticket.id} style={[styles.chatRow, { borderColor: colors.inputBorder }]}>
              <Ionicons name="trash-outline" size={20} color={colors.secondaryText} />
              <Text numberOfLines={1} style={[styles.taskTitle, styles.chatTitle, { color: colors.text }]}>{ticket.subject}</Text>
              {ticket.canRestore ? <Action label="Восстановить" icon="arrow-undo-outline" colors={colors} compact disabled={busy}
                onPress={() => void mutate(ticket, 'restore')} /> : null}
            </View>)}
          </ScrollView> : viewMode === 'list' ? <KanbanChatList
            tickets={ticketsOnBoard} onOpen={openTicket} canOpenMenu={canOpenMenu}
            onMenu={(ticket, anchor) => { if (canOpenMenu(ticket)) setMenu({ id: ticket.id, anchor }); }}
          /> : <ScrollView key={overview ? 'overview' : 'board'} horizontal {...dragScroll} scrollEnabled={!overview && dragScroll.scrollEnabled} onLayout={(event) => setBoardWidth(event.nativeEvent.layout.width)} style={styles.board} contentContainerStyle={styles.columns}>
            {columns.map((column, index) => {
              const tickets = ticketsOnBoard.filter(ticket => ticket.status === column.key);
              const ribbon = columnColors[index];
              return (
                <View key={column.key} style={[
                  styles.column, { width: columnWidth },
                  index > 0 && { borderLeftWidth: 1, borderStyle: 'dashed', borderLeftColor: colors.inputBorder },
                ]}>
                  <DropColumn enabled={!dragged || canMoveTicket(dragged, column.key, viewerId)}
                    onDropTask={(id, beforeId) => drop(id, column.key, beforeId)}>
                    <ColumnRibbon title={column.title} count={tickets.length} color={ribbon} overview={overview} />
                    <ColumnScroll nestedScrollEnabled contentContainerStyle={[styles.cards, overview && styles.cardsCompact]}>
                      {tickets.map((ticket) => {
                        const movable = !actions.some(row => row.ticketId === ticket.id) &&
                          (canMoveTicket(ticket, ticket.status, viewerId) || ticket.canDelete);
                        return <Draggable key={ticket.id} id={ticket.id} enabled={Boolean(movable && !busy)}
                          onOpen={() => openTicket(ticket)} menuEnabled={canOpenMenu(ticket)} onDragChange={onDragChange} onMenu={(anchor) => {
                            if (canOpenMenu(ticket)) setMenu({ id: ticket.id, anchor });
                          }}>
                          <KanbanCard ticket={ticket} colors={colors} assignedToViewer={ticket.assigneeId === userId} overview={overview}
                            menuEnabled={canOpenMenu(ticket)} onOpen={() => openTicket(ticket)} />
                        </Draggable>;
                      })}
                      <DropPlaceholder />
                    </ColumnScroll>
                  </DropColumn>
                </View>
              );
            })}
          </ScrollView>}
        </>
      )}
      {dragged || dropTarget || quick || undoable.length > 0 ? (
        <View style={[styles.targets, { bottom: bottom + 20 }]} pointerEvents="box-none">
          <View style={styles.targetSlot} pointerEvents="box-none">
            {dragged || (queuedUndo !== 'quick' && (dropTarget || quick?.action === 'delete')) || undoable.some(action => action.action === 'delete') ? (
              <DropColumn bare enabled={canDropDelete} onDropTask={id => drop(id, 'delete')}>
                <View style={styles.target} accessibilityLabel="Удалить">
                  <Ionicons name="trash-outline" size={50} color={colors.error}
                    style={{ opacity: dragged && !canDropDelete ? 0.35 : 1 }} />
                </View>
              </DropColumn>
            ) : null}
            {quick && queuedUndo !== 'quick' ? <Pressable accessibilityRole="button"
              accessibilityLabel="Отменить" style={styles.undo} onPress={() => void undoQuick()}>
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
      {selected && menu ? <Modal transparent visible animationType={mobileMenu ? 'slide' : 'none'} onRequestClose={() => setMenu(null)}>
        <View style={mobileMenu ? styles.sheetLayer : menu.anchor ? styles.popupLayer : styles.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setMenu(null)} accessibilityLabel="Закрыть меню" />
          <View accessibilityViewIsModal style={[
            styles.dialog, styles.contextMenu, { backgroundColor: colors.cardBackground, borderColor: colors.inputBorder },
            mobileMenu ? [styles.sheet, { paddingBottom: Math.max(12, bottom) }] : { width: menuWidth },
            !mobileMenu && menu.anchor && {
              position: 'absolute',
              left: Math.max(8, Math.min(menu.anchor.x, width - menuWidth - 8)),
              top: Math.max(8, Math.min(menu.anchor.y, height - 250)),
            },
          ]}>
            <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]} numberOfLines={1}>{selected.subject}</Text>
            {menu.page === 'move' ? <>
              <Action label="Назад" icon="chevron-back" colors={colors} onPress={() => setMenu({ ...menu, page: undefined })} />
              {columns.filter(column => choices.includes(column.key)).map(column =>
                <Action key={column.key} label={column.title} colors={colors} onPress={() => void enqueueMove(selected.id, { status: column.key, beforeId: null })} />)}
            </> : <>
              <Action label="Подробнее" icon="information-circle-outline" colors={colors}
                onPress={() => {
                  setMenu(null);
                  setError('');
                  setDetails({ id: selected.id, updatedAt: selected.updatedAt, comment: selected.adminComment ?? '' });
                }} />
              {choices.length > 0 ? <Action label="Переместить" icon="swap-horizontal" trailing="chevron-forward" colors={colors}
                onPress={() => setMenu({ ...menu, page: 'move' })} /> : null}
              {canAssign(selected) ? <Action label="Назначить исполнителя" icon="person-add-outline" trailing="chevron-forward" colors={colors}
                onPress={() => void openAssignees(selected)} /> : null}
              {selected.canRename ? <Action label="Переименовать таску" icon="pencil-outline" colors={colors}
                onPress={() => { setMenu(null); setError(''); setRename({ ticket: selected, subject: selected.subject }); }} /> : null}
              {selected.canDelete ? <Action label="Удалить" icon="trash-outline" colors={colors} destructive
                onPress={() => { setMenu(null); setDeletion(selected); }} /> : null}
            </>}
          </View>
        </View>
      </Modal> : null}
      {details && detailTicket ? <DetailsLayer onClose={closeDetails} covered={entities.isOpen}>
        <View style={styles.overlay}>
          <View accessibilityViewIsModal style={[styles.dialog, { backgroundColor: colors.cardBackground, borderColor: colors.inputBorder }]}>
            <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>{detailTicket.subject}</Text>
            <Text style={{ color: colors.secondaryText }}>№{detailTicket.id} · {categoryLabels[detailTicket.category]}</Text>
            {[
              { role: 'Автор', id: detailTicket.ownerId, name: detailTicket.ownerName, avatar: detailTicket.ownerAvatarUrl },
              { role: 'Исполнитель', id: detailTicket.assigneeId, name: detailTicket.assigneeName, avatar: detailTicket.assigneeAvatarUrl },
            ].map(person => <View key={person.role}>
              <Text style={{ color: colors.secondaryText }}>{person.role}</Text>
              {person.id ? <Pressable accessibilityRole="link" style={styles.action} onPress={() => {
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
                style={[styles.input, styles.messageInput, { color: colors.text, borderColor: colors.inputBorder }]}
                value={details.comment} editable={!busy}
                onChangeText={comment => setDetails(current => current && { ...current, comment })} />
                : <ScrollView style={{ maxHeight: height / 3 }}>
                  <Text style={{ color: colors.text }}>{detailTicket.adminComment}</Text>
                </ScrollView>}
            </> : null}
            {error ? <Text accessibilityRole="alert" style={{ color: colors.error }}>{error}</Text> : null}
            <View style={styles.dialogActions}>
              {detailTicket.canEditComment ? <Action label="Сохранить" colors={colors} compact
                disabled={busy || details.comment.trim() === (detailTicket.adminComment ?? '')}
                onPress={() => void mutate({ ...detailTicket, updatedAt: details.updatedAt }, { comment: details.comment.trim() })} /> : null}
              <Action label={detailTicket.canEditComment ? 'Отменить' : 'Закрыть'} colors={colors} compact disabled={busy} onPress={closeDetails} />
            </View>
          </View>
        </View>
      </DetailsLayer> : null}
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
      {draft ? <Modal transparent visible onRequestClose={() => { if (!busy) setDraft(null); }}>
        <View style={styles.overlay}>
          <View accessibilityViewIsModal style={[styles.dialog, { backgroundColor: colors.cardBackground, borderColor: colors.inputBorder }]}>
            <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Новая задача</Text>
            <TextInput accessibilityLabel="Название" placeholder="Название" placeholderTextColor={colors.secondaryText}
              style={[styles.input, { color: colors.text, borderColor: colors.inputBorder }]}
              editable={!busy} maxLength={200} value={draft.subject} onChangeText={subject => setDraft({ ...draft, subject })} />
            <TextInput accessibilityLabel="Первое сообщение" placeholder="Первое сообщение" placeholderTextColor={colors.secondaryText}
              style={[styles.input, styles.messageInput, { color: colors.text, borderColor: colors.inputBorder }]}
              editable={!busy} multiline maxLength={20000} value={draft.text} onChangeText={text => setDraft({ ...draft, text })} />
            {error ? <Text accessibilityRole="alert" style={{ color: colors.error }}>{error}</Text> : null}
            <Action label="Создать задачу" icon="add" colors={colors} disabled={busy || !draft.subject.trim()} onPress={() => void createTask()} />
            <Action label="Отмена" colors={colors} disabled={busy} onPress={() => setDraft(null)} />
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

function DetailsLayer({ children, covered, onClose }: { children: ReactNode; covered: boolean; onClose: () => void }) {
  if (Platform.OS === 'web') {
    return <Modal transparent visible onRequestClose={onClose}>{children}</Modal>;
  }
  // The native entity viewer is a bottom-sheet portal above the screen.
  return <View style={StyleSheet.absoluteFill}
    pointerEvents={covered ? 'none' : 'auto'}
    accessibilityElementsHidden={covered}
    importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}>
    {children}
  </View>;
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
  popupLayer: { flex: 1 },
  targets: { position: 'absolute', alignSelf: 'center', width: 240, maxWidth: '96%', alignItems: 'center' },
  sheetLayer: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#0008' },
  sheet: { maxWidth: '100%', borderBottomLeftRadius: 0, borderBottomRightRadius: 0, padding: 12 },
  target: { minWidth: 78, minHeight: 64, alignItems: 'center', justifyContent: 'center' },
  targetSlot: { width: 108, minHeight: 108, alignItems: 'center' },
  undo: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  undoLabel: { fontWeight: '700', fontSize: 15, fontVariant: ['tabular-nums'], padding: 4, borderRadius: 4 },
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 12, backgroundColor: '#0008' },
  dialogActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  dialog: { width: '100%', maxWidth: 420, gap: 4, padding: 10, borderRadius: 12, borderWidth: 1 },
  input: { borderWidth: 1, borderRadius: 8, padding: 10 },
  messageInput: { minHeight: 90, textAlignVertical: 'top' },
  contextMenu: { padding: 6, elevation: 8, boxShadow: '0 8px 30px #0003' },
  heading: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
});
