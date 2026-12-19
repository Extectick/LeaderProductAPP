import { allowedStatuses, columns, projectTickets, type Ticket } from '../src/features/kanban/board';

const ticket: Ticket = {
  id: 5, subject: 'Обращение', category: 'BUG', status: 'OPEN',
  ownerId: 1, ownerName: 'Автор', assigneeId: null, assigneeName: null,
  updatedAt: '2026-12-19T01:00:00.000Z', unreadCount: 0,
};

test('shows all five feedback statuses in workflow order', () => {
  expect(columns.map(({ key }) => key)).toEqual(['OPEN', 'IN_PROGRESS', 'NEEDS_INFO', 'PLANNED', 'CLOSED']);
});

test('owner can close and then reopen to the correct status', () => {
  expect(allowedStatuses(ticket, 1)).toEqual(['CLOSED']);
  expect(allowedStatuses({ ...ticket, status: 'CLOSED' }, 1)).toEqual(['OPEN']);
  expect(allowedStatuses({ ...ticket, status: 'CLOSED', assigneeId: 2 }, 1)).toEqual(['IN_PROGRESS']);
});

test('manager can pick up an unassigned ticket but cannot move another manager’s ticket', () => {
  expect(allowedStatuses(ticket, 2)).toContain('IN_PROGRESS');
  const assigned = { ...ticket, status: 'IN_PROGRESS' as const, assigneeId: 2 };
  expect(allowedStatuses(assigned, 3)).toEqual([]);
  expect(allowedStatuses(assigned, 2)).toContain('OPEN');
});

test('projects independent pending actions without changing original tickets', () => {
  const tickets = [ticket, { ...ticket, id: 6 }, { ...ticket, id: 7 }];
  const completed = { ticketId: 6, action: 'complete' as const, requestId: 'a', remainingMs: 9500 };
  const deleted = { ticketId: 5, action: 'delete' as const, requestId: 'b', remainingMs: 5700 };
  expect(projectTickets(tickets, [completed, deleted]).map(({ id, status }) => [id, status]))
    .toEqual([[6, 'CLOSED'], [7, 'OPEN']]);
  expect(projectTickets(tickets, [completed]).map(({ id }) => id)).toEqual([5, 6, 7]);
  expect(tickets.every(({ status }) => status === 'OPEN')).toBe(true);
});
