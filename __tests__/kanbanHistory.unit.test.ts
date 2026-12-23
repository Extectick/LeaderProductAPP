import { effectSnapshot, projectHistory, projectTicket, type HistoryEntry } from '../src/features/kanban/kanbanHistory';
import type { Ticket } from '../src/features/kanban/board';

const first: Ticket = {
  id: 1, subject: 'Первая', category: 'BUG', status: 'OPEN', ownerId: 1, ownerName: 'Автор',
  assigneeId: null, assigneeName: null, updatedAt: '2026-12-23T12:00:00Z', unreadCount: 0,
};
const second = { ...first, id: 2, subject: 'Вторая' };
const move: HistoryEntry = {
  ticketId: 1,
  before: { ticket: { ...first, beforeId: 2 }, trashed: false },
  after: { ticket: { ...first, status: 'PLANNED', beforeId: null }, trashed: false },
};
const assign: HistoryEntry = {
  ticketId: 2, historyId: 'assigned',
  before: { ticket: { ...second, beforeId: null }, trashed: false },
  after: { ticket: { ...second, status: 'IN_PROGRESS', assigneeId: 3, assigneeName: 'Менеджер', beforeId: null }, trashed: false },
};

test('plans rapid undo and redo with an unconfirmed move at the head of history', () => {
  const confirmed = { undo: [assign], redo: [] };
  const writes = [
    { entry: move },
    { entry: move, direction: 'undo' },
    { entry: assign, direction: 'undo' },
    { entry: assign, direction: 'redo' },
    { entry: move, direction: 'redo' },
  ] as const;
  expect(projectHistory(confirmed, [...writes].slice(0, 3))).toEqual({ undo: [], redo: [move, assign] });
  expect(projectHistory(confirmed, [...writes])).toEqual({ undo: [assign, move], redo: [] });
  expect(confirmed).toEqual({ undo: [assign], redo: [] });
  expect(writes.reduce((rows, write) => projectTicket(rows, effectSnapshot(write), false),
    [first, assign.after.ticket])).toMatchObject([
    { id: 2, status: 'IN_PROGRESS', assigneeId: 3 }, { id: 1, status: 'PLANNED' },
  ]);
});

test('undo inserts a trashed card before its original neighbor and removes it from trash', () => {
  const deletion: HistoryEntry = {
    ticketId: 1,
    before: move.before,
    after: { ticket: { ...first, beforeId: 2, canRestore: true }, trashed: true },
  };
  const removed = projectTicket([first, second], deletion.after, false);
  const trash = projectTicket([], deletion.after, true);
  expect(removed).toEqual([second]);
  expect(trash).toEqual([{ ...first, canRestore: true }]);
  expect(projectTicket(removed, deletion.before, false)).toEqual([first, second]);
  expect(projectTicket(trash, deletion.before, true)).toEqual([]);
});

test('a rename preserves live chat state and leaves the current row order intact', () => {
  const confirmed = [{ ...second }, { ...first, unreadCount: 3 }];
  const optimistic = projectTicket(confirmed, {
    ticket: { ...first, subject: 'Новое название', beforeId: 2 }, trashed: false, preservePosition: true,
  }, false);
  expect(optimistic).toEqual([second, { ...confirmed[1], subject: 'Новое название', assigneeAvatarUrl: undefined, canRestore: undefined }]);
});
