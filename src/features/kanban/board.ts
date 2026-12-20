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
