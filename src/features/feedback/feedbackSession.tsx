import React, { createContext, useContext, useMemo, type ReactNode } from 'react';
import { AuthContext } from '@/context/AuthContext';
import type { Draft } from './feedbackStorage';
import type { Detail, Ticket } from './feedbackApi';

export type FeedbackListSnapshot = {
  tickets: Ticket[];
  cursor: string | null;
  paginated: boolean;
};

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

  return <FeedbackSessionContext.Provider value={session}>{children}</FeedbackSessionContext.Provider>;
}

export function useFeedbackSession() {
  const session = useContext(FeedbackSessionContext);
  if (!session) throw new Error('Feedback requires an authenticated session');
  return session;
}
