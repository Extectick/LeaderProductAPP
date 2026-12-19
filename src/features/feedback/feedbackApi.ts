import { feedbackRequest, loadHelpMedia, uploadHelpFiles } from '../help/helpApi';
import type { HelpAttachment, HelpMediaResolveOptions, HelpMessage, HelpTicket } from '../help/helpApi';
import type { HelpLocalFile } from '../help/components/HelpComposer';

export type Category = 'BUG' | 'SUGGESTION';
export type Status = 'NEW' | 'OPEN' | 'IN_PROGRESS' | 'NEEDS_INFO' | 'PLANNED' | 'CLOSED';
export type FilterStatus = Exclude<Status, 'NEW'>;
export const statusLabels: Record<Status, string> = {
  NEW: 'Новое', OPEN: 'Новое', IN_PROGRESS: 'В работе', NEEDS_INFO: 'Нужно уточнение',
  PLANNED: 'Запланировано', CLOSED: 'Закрыто',
};
export const categoryLabels: Record<Category, string> = { BUG: 'Ошибка', SUGGESTION: 'Предложение' };

type Attachment = Pick<HelpAttachment, 'id' | 'mimeType' | 'size' | 'url'> & Partial<HelpAttachment>;
export type Message = {
  id: number; ticketId: number; authorId: number | null; authorName: string | null;
  authorRole: 'OWNER' | 'IT' | 'SYSTEM'; text: string; createdAt: string; attachments: Attachment[];
};
export type Ticket = {
  id: number; ownerId: number; assigneeId: number | null; assigneeName?: string | null;
  category: Category; subject: string; description?: string; status: Status; createdAt: string; updatedAt: string;
  lastMessage?: Message | null; unreadCount?: number; unread?: boolean;
  appVersion?: string | null; otaVersion?: string | null; platform?: string | null;
};
export type Detail = { ticket: Ticket; messages: Message[]; nextBeforeId: number | null; canManage: boolean };
type Page = { tickets: Ticket[]; nextCursor: string | null; canManage: boolean };
export type Submission = { clientMessageId: string; text: string; attachmentIds?: string[] };
export type Create = Submission & { clientTicketId: string; category: Category; subject: string; appVersion?: string; otaVersion?: string; platform?: string };

export const feedbackApi = (userId: number) => ({
  list: (scope: 'mine' | 'queue', cursor?: string, statuses: readonly FilterStatus[] = []) =>
    feedbackRequest<Page>(userId, `/tickets?scope=${scope}&limit=50${statuses.length ? '&statuses=' + statuses.join(',') : ''}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`),
  detail: (id: number, beforeId?: number) =>
    feedbackRequest<Detail>(userId, `/tickets/${id}${beforeId ? `?beforeId=${beforeId}` : ''}`),
  create: (payload: Create) => feedbackRequest<Detail>(userId, '/tickets', 'POST', payload),
  send: (id: number, payload: Submission) => feedbackRequest<Detail>(userId, `/tickets/${id}/messages`, 'POST', payload),
  action: (id: number, action: 'claim' | 'status' | 'reopen', status?: Status) =>
    feedbackRequest<Detail>(userId, `/tickets/${id}/${action}`, 'POST', status ? { status } : {}),
  read: (id: number, lastMessageId: number) =>
    feedbackRequest<unknown>(userId, `/tickets/${id}/read`, 'POST', { lastMessageId }),
  upload: (files: HelpLocalFile[]) => uploadHelpFiles(files, userId, undefined, 'feedback'),
  resolve: (file: HelpAttachment, options?: HelpMediaResolveOptions) => loadHelpMedia(file, userId, options, 'feedback'),
});

// Shared chat components can reuse their memoized rows while the source DTO is unchanged.
const messageViews = new WeakMap<Message, HelpMessage>();
const ticketViews = new WeakMap<Ticket, HelpTicket>();

function feedbackMessageText({authorRole, authorName, text}: Message): string {
  if (authorRole !== 'SYSTEM' || !authorName?.trim()) return text;
  const actor = `Пользователь ${authorName.trim()}`;
  if (text === `Статус: ${statusLabels.CLOSED}`) return `${actor} закрыл обращение`;
  if (text === 'Обращение открыто повторно') return `${actor} снова открыл обращение`;
  if (text === 'Специалист взял обращение в работу') return `${actor} взял обращение в работу`;
  if (text.startsWith('Статус: ')) return `${actor} изменил статус на «${text.slice('Статус: '.length)}»`;
  return text;
}

export function asHelpMessage(message: Message): HelpMessage {
  const existing = messageViews.get(message);
  if (existing) return existing;
  const { id, ticketId, authorId, authorName, authorRole, createdAt } = message;
  const attachments = (message.attachments ?? []).map((file): HelpAttachment => ({
    ...file, kind: file.kind === 'AUDIO' ? 'AUDIO' : 'IMAGE',
    name: file.name || (file.kind === 'AUDIO' ? 'Голосовое сообщение' : 'Скриншот'),
  }));
  const view: HelpMessage = {
    id, ticketId, sequence: id, authorId, text: feedbackMessageText(message), createdAt, clientMessageId: null,
    author: authorId ? { id: authorId, name: authorName || '', avatarUrl: null } : null,
    authorRole: authorRole === 'OWNER' ? 'USER' : authorRole,
    kind: authorRole === 'SYSTEM' ? 'SYSTEM' : 'TEXT', editedAt: null, replyTo: null, replyToId: null,
    forwardedFromId: null, rating: null, reactions: [],
    attachments,
  };
  messageViews.set(message, view);
  return view;
}

export function asHelpTicket(ticket: Ticket): HelpTicket {
  const existing = ticketViews.get(ticket);
  if (existing) return existing;
  const view: HelpTicket = {
    id: ticket.id, number: ticket.id, title: ticket.subject || categoryLabels[ticket.category] || 'Обращение',
    status: ticket.status === 'CLOSED' ? 'CLOSED' : 'OPEN',
    ownerId: ticket.ownerId, createdAt: ticket.createdAt, updatedAt: ticket.updatedAt,
    closedAt: null, sourceTicket: null, sourceTicketId: null, itRequested: false,
    unreadCount: ticket.unreadCount ?? Number(Boolean(ticket.unread)), lastMessage: ticket.lastMessage ? asHelpMessage(ticket.lastMessage) : null,
    aiEnabled: false, canReopen: false, members: [],
  };
  ticketViews.set(ticket, view);
  return view;
}
