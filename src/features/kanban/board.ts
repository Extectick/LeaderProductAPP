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
};

export type Board = { tickets: Ticket[]; userId: number };

export function allowedStatuses(ticket: Ticket, viewerId: number): Status[] {
  const owner = ticket.ownerId === viewerId;
  if (!owner && ticket.assigneeId !== null && ticket.assigneeId !== viewerId) return [];
  if (ticket.status === 'CLOSED') return [ticket.assigneeId === null ? 'OPEN' : 'IN_PROGRESS'];
  if (owner) return ['CLOSED'];
  return columns.map(({ key }) => key).filter((key) => key !== ticket.status);
}
