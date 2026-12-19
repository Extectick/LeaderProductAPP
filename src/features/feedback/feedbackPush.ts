export type FeedbackNotice = {
  type: 'FEEDBACK';
  eventId: number;
  ticketId: number;
  recipientUserId: number;
};

export function parseFeedbackNotice(input: unknown): FeedbackNotice | null {
  if (!input || typeof input !== 'object') return null;
  const {type, eventId, ticketId, recipientUserId} = input as FeedbackNotice;
  if (type !== 'FEEDBACK' || ![eventId, ticketId, recipientUserId].every(id => Number.isSafeInteger(id) && id > 0)) return null;
  return {type, eventId, ticketId, recipientUserId};
}

export function feedbackNotificationRoute(ticketId: number) {
  return {pathname: '/services/feedback' as const, params: {ticketId: String(ticketId)}};
}

const listeners = new Set<(notice: FeedbackNotice) => void>();
export function emitFeedbackNotice(notice: FeedbackNotice) {
  for (const listener of listeners) listener(notice);
}
export function subscribeFeedbackNotices(listener: (notice: FeedbackNotice) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
