import type { Ticket as FeedbackTicket } from '../feedback/feedbackApi';

export const columns = [
  { key: 'OPEN', title: 'Новое' },
  { key: 'IN_PROGRESS', title: 'В работе' },
  { key: 'NEEDS_INFO', title: 'Нужно уточнение' },
  { key: 'PLANNED', title: 'Запланировано' },
  { key: 'CLOSED', title: 'Закрыто' },
] as const;

export const categoryLabels = { BUG: 'Ошибка', SUGGESTION: 'Предложение' } as const;
export type Status = (typeof columns)[number]['key'];
export type Ticket = {
  id: number;
  subject: string;
  category: keyof typeof categoryLabels;
  status: Status;
  ownerId: number;
  ownerName: string | null;
  assigneeId: number | null;
  assigneeName: string | null;
  updatedAt: string;
  unreadCount: number;
  canDelete?: boolean;
  canRestore?: boolean;
  canAssign?: boolean;
  canRename?: boolean;
  createdAt?: string;
  ownerAvatarUrl?: string | null;
  assigneeAvatarUrl?: string | null;
  adminComment?: string | null;
  canEditComment?: boolean;
  lastMessage?: FeedbackTicket['lastMessage'];
  lastMessageText?: string | null;
  lastMessageAt?: string | null;
};

export type PendingAction = {
  requestId: string;
  ticketId: number;
  action: 'delete' | 'complete';
  remainingMs: number | null;
  mode?: 'untilNextAction';
};

export type Board = { tickets: Ticket[]; userId: number; pending?: PendingAction[] };

export function projectTickets(tickets: Ticket[], actions: PendingAction[]): Ticket[] {
  const byTicket = new Map(actions.map(action => [action.ticketId, action.action]));
  return tickets.flatMap(ticket => {
    const action = byTicket.get(ticket.id);
    if (action === 'delete') return [];
    return [action === 'complete' ? { ...ticket, status: 'CLOSED' } : ticket];
  });
}

export function allowedStatuses(ticket: Ticket, viewerId: number): Status[] {
  const owner = ticket.ownerId === viewerId;
  if (!owner && ticket.assigneeId !== null && ticket.assigneeId !== viewerId) return [];
  if (!owner && ticket.status === 'CLOSED') return [ticket.assigneeId === null ? 'OPEN' : 'IN_PROGRESS'];
  return columns.map(({ key }) => key).filter((key) => key !== ticket.status);
}

export type Move = { status: Status; beforeId: number | null };
export type TicketMove = Move & { id: number };

export function placeTicket(tickets: Ticket[], move: TicketMove): Ticket[] {
  const ticket = tickets.find(row => row.id === move.id);
  if (!ticket || move.beforeId === move.id) return tickets;
  const remaining = tickets.filter(row => row.id !== move.id);
  const index = move.beforeId === null ? -1
    : remaining.findIndex(row => row.id === move.beforeId && row.status === move.status);
  const updated = {
    ...ticket,
    status: move.status,
    ...(move.status === 'OPEN' && ticket.status !== 'OPEN' ? { assigneeId: null, assigneeName: null, assigneeAvatarUrl: null } : {}),
  };
  if (index < 0) return [...remaining, updated];
  return [...remaining.slice(0, index), updated, ...remaining.slice(index)];
}

export function canMoveTicket(ticket: Ticket, status: Status, viewerId: number) {
  if (status !== ticket.status) return allowedStatuses(ticket, viewerId).includes(status);
  return ticket.ownerId === viewerId || ticket.assigneeId === null || ticket.assigneeId === viewerId;
}
