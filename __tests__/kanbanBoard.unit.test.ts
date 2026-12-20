import { allowedStatuses, columns, projectTickets, placeTicket, canMoveTicket, nextTicketId, restorePosition, type Ticket } from '../src/features/kanban/board';

const ticket: Ticket = {
  id: 5, subject: 'Обращение', category: 'BUG', status: 'OPEN',
  ownerId: 1, ownerName: 'Автор', assigneeId: null, assigneeName: null,
  updatedAt: '2026-12-19T01:00:00.000Z', unreadCount: 0,
};

test('shows all five feedback statuses in workflow order', () => {
  expect(columns.map(({ key }) => key)).toEqual(['OPEN', 'IN_PROGRESS', 'NEEDS_INFO', 'PLANNED', 'CLOSED']);
});

test.each([null, 1, 2])('owner can move from any status when assignee is %s', assigneeId => {
  const statuses = columns.map(({ key }) => key);
  for (const status of statuses) {
    expect(allowedStatuses({ ...ticket, status, assigneeId }, 1))
      .toEqual(statuses.filter(target => target !== status));
  }
});

test('other viewers retain the original restricted reopen targets', () => {
  const closed = { ...ticket, status: 'CLOSED' as const };
  expect(allowedStatuses(closed, 2)).toEqual(['OPEN']);
  expect(allowedStatuses({ ...closed, assigneeId: 2 }, 2)).toEqual(['IN_PROGRESS']);
  expect(allowedStatuses({ ...closed, assigneeId: 2 }, 3)).toEqual([]);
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

test('uses the requested anchor for same-column and cross-column placement', () => {
  const tickets: Ticket[] = [ticket, { ...ticket, id: 6 }, { ...ticket, id: 7, status: 'PLANNED' }];
  const reordered = placeTicket(tickets, { id: 6, status: 'OPEN', beforeId: 5 });
  expect(reordered.map(row => row.id)).toEqual([6, 5, 7]);
  const moved = placeTicket(reordered, { id: 7, status: 'OPEN', beforeId: 5 });
  expect(moved.map(row => row.id)).toEqual([6, 7, 5]);
  expect(placeTicket(moved, { id: 7, status: 'OPEN', beforeId: null }).map(row => row.id)).toEqual([6, 5, 7]);
  expect(tickets.map(row => row.id)).toEqual([5, 6, 7]);
});

test('projects successive moves after releasing an assignee in OPEN', () => {
  const assigned: Ticket = { ...ticket, status: 'IN_PROGRESS', assigneeId: 2, assigneeName: 'Исполнитель' };
  const opened = placeTicket([assigned], { id: assigned.id, status: 'OPEN', beforeId: null });
  expect(opened[0]).toMatchObject({ status: 'OPEN', assigneeId: null, assigneeName: null });
  expect(canMoveTicket(opened[0], 'PLANNED', 2)).toBe(true);
  expect(placeTicket(opened, { id: assigned.id, status: 'PLANNED', beforeId: null })[0]).toMatchObject({
    status: 'PLANNED', assigneeId: null,
  });
});

test('projects the actor as assignee on a non-owner move and restricts reopening', () => {
  const viewer = { id: 2, name: 'Исполнитель', avatarUrl: '/avatar' };
  const [closed] = placeTicket([ticket], { id: ticket.id, status: 'CLOSED', beforeId: null }, viewer);
  expect(closed).toMatchObject({ assigneeId: 2, assigneeName: 'Исполнитель', assigneeAvatarUrl: '/avatar' });
  expect(canMoveTicket(closed, 'OPEN', viewer.id)).toBe(false);
  expect(canMoveTicket(closed, 'IN_PROGRESS', viewer.id)).toBe(true);
  const [working] = placeTicket([closed], { id: ticket.id, status: 'IN_PROGRESS', beforeId: null }, viewer);
  expect(working).toMatchObject({ status: 'IN_PROGRESS', assigneeId: viewer.id });
});

test('restores a deleted card at its previous position before the remaining neighbor', () => {
  const tickets = [ticket, { ...ticket, id: 6 }, { ...ticket, id: 7 }];
  const deleted = { ...tickets[1], beforeId: nextTicketId(tickets, tickets[1]) };
  expect(restorePosition([tickets[0], tickets[2]], deleted)).toEqual(tickets);
});
