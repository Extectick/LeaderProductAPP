import { placeTicket, type DeletedTicket, type Ticket } from './board';

export type TicketSnapshot = { ticket: DeletedTicket; trashed: boolean; preservePosition?: boolean };
export type HistoryEntry = {
  ticketId: number;
  historyId?: string;
  before: TicketSnapshot;
  after: TicketSnapshot;
};
export type Direction = 'undo' | 'redo';
export type HistoryEffect = { entry: HistoryEntry; direction?: Direction };
export type HistoryStacks = Record<Direction, HistoryEntry[]>;

export function projectHistory(history: HistoryStacks, effects: HistoryEffect[]): HistoryStacks {
  const planned = { undo: [...history.undo], redo: [...history.redo] };
  for (const { entry, direction } of effects) {
    if (!direction) {
      planned.undo.push(entry);
      planned.redo.length = 0;
    } else {
      planned[direction].pop();
      planned[direction === 'undo' ? 'redo' : 'undo'].push(entry);
    }
  }
  return planned;
}

export function projectTicket(tickets: Ticket[], snapshot: TicketSnapshot, trash: boolean): Ticket[] {
  const { ticket, trashed } = snapshot;
  const existing = tickets.find(row => row.id === ticket.id);
  if (trashed !== trash) return existing ? tickets.filter(row => row.id !== ticket.id) : tickets;
  const { beforeId, ...rest } = ticket;
  const projected = existing ? {
    ...existing,
    subject: ticket.subject,
    status: ticket.status,
    assigneeId: ticket.assigneeId,
    assigneeName: ticket.assigneeName,
    assigneeAvatarUrl: ticket.assigneeAvatarUrl,
    canRestore: ticket.canRestore,
  } : rest;
  const updated = existing ? tickets.map(row => row.id === ticket.id ? projected : row) : [...tickets, projected];
  return trash || (existing && snapshot.preservePosition) ? updated : placeTicket(updated, { id: ticket.id, status: ticket.status, beforeId: beforeId ?? null });
}

export function effectSnapshot({ entry, direction }: HistoryEffect) {
  return direction === 'undo' ? entry.before : entry.after;
}
