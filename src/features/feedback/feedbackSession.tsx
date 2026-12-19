import React, { createContext, useContext, useMemo, type ReactNode } from 'react';
import { AuthContext } from '@/context/AuthContext';
import type { Draft } from './feedbackStorage';
import type { Detail, Ticket } from './feedbackApi';
import { clearCachedFeedbackHistory } from './feedbackHistoryCache';
import { clearFeedbackLists } from './feedbackListDisk';

export type FeedbackListSnapshot = {
  tickets: Ticket[];
  cursor: string | null;
  paginated: boolean;
};

const deletedTickets = new Map<number, Set<number>>();
const deletionListeners = new Set<(userId: number, ticketId: number) => void>();

export function isFeedbackDeleted(userId: number, ticketId: number) {
  return deletedTickets.get(userId)?.has(ticketId) ?? false;
}

export function clearDeletedFeedbackMarker(userId: number, ticketId: number) {
  deletedTickets.get(userId)?.delete(ticketId);
}

export function subscribeDeletedFeedback(userId: number, listener: (ticketId: number) => void) {
  const notice = (owner: number, ticketId: number) => { if (owner === userId) listener(ticketId); };
  deletionListeners.add(notice);
  return () => { deletionListeners.delete(notice); };
}

export function purgeDeletedFeedback(userId: number, ticketId: number) {
  let ids = deletedTickets.get(userId);
  if (!ids) deletedTickets.set(userId, ids = new Set());
  ids.add(ticketId);
  void clearCachedFeedbackHistory(userId, ticketId).catch(() => {});
  void clearFeedbackLists(userId, ticketId).catch(() => {});
  for (const listener of deletionListeners) listener(userId, ticketId);
}

const FeedbackSessionContext = createContext<{
  details: Map<number, Detail>;
  lists: Map<string, FeedbackListSnapshot>;
  drafts: Map<string, Draft>;
  canManage: boolean | undefined;
} | null>(null);

export function FeedbackSessionProvider({ children }: { children: ReactNode }) {
  const auth = useContext(AuthContext);
  const userId = auth?.isAuthenticated ? auth.profile?.id : undefined;
  const session = useMemo(() => userId ? {
    details: new Map<number, Detail>(),
    lists: new Map<string, FeedbackListSnapshot>(),
    drafts: new Map<string, Draft>(),
    canManage: undefined,
  } : null, [userId]);

  React.useEffect(() => {
    if (!session || !userId) return;
    return subscribeDeletedFeedback(userId, ticketId => {
      session.details.delete(ticketId);
      session.drafts.delete(String(ticketId));
      for (const [key, list] of session.lists) {
        if (list.tickets.some(ticket => ticket.id === ticketId)) {
          session.lists.set(key, { ...list, tickets: list.tickets.filter(ticket => ticket.id !== ticketId) });
        }
      }
    });
  }, [session, userId]);

  return <FeedbackSessionContext.Provider value={session}>{children}</FeedbackSessionContext.Provider>;
}

export function useFeedbackSession() {
  const session = useContext(FeedbackSessionContext);
  if (!session) throw new Error('Feedback requires an authenticated session');
  return session;
}
