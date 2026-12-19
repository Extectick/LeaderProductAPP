import { Platform } from 'react-native';
import { API_BASE_URL } from '@/utils/config';
import { readAccountValue, writeAccountValue } from '../help/helpHistoryDatabase';
import type { FeedbackListSnapshot } from './feedbackSession';

type Scope = 'mine' | 'queue';
type StoredList = FeedbackListSnapshot & { canManage: boolean };
const scopeKey = (userId: number) => `feedback-list:v1:${encodeURIComponent(API_BASE_URL)}:${userId}`;
const writes = new Map<number, Promise<void>>();

function serialize(userId: number, action: () => Promise<void>) {
  if (Platform.OS === 'web') return Promise.resolve();
  const queued = (writes.get(userId) ?? Promise.resolve()).then(action);
  const tail = queued.catch(() => {});
  writes.set(userId, tail);
  void tail.then(() => { if (writes.get(userId) === tail) writes.delete(userId); });
  return queued;
}

export async function readFeedbackList(userId: number, scope: Scope): Promise<StoredList | null> {
  if (Platform.OS === 'web') return null;
  await writes.get(userId);
  const data = await readAccountValue(scopeKey(userId), scope);
  if (!data) return null;
  const list: StoredList | null = JSON.parse(data);
  return list && Array.isArray(list.tickets) && typeof list.canManage === 'boolean' ? list : null;
}

export function persistFeedbackList(userId: number, scope: Scope, list: FeedbackListSnapshot, canManage: boolean) {
  return serialize(userId, () => writeAccountValue(scopeKey(userId), scope, JSON.stringify({ ...list, canManage })));
}

export function clearFeedbackLists(userId: number, ticketId?: number) {
  return serialize(userId, async () => {
    const owner = scopeKey(userId);
    for (const scope of ['mine', 'queue']) {
      if (ticketId === undefined) {
        await writeAccountValue(owner, scope, 'null');
        continue;
      }
      const value = await readAccountValue(owner, scope);
      const list: StoredList | null = value ? JSON.parse(value) : null;
      if (list && list.tickets.some(ticket => ticket.id === ticketId)) {
        await writeAccountValue(owner, scope, JSON.stringify({ ...list, tickets: list.tickets.filter(ticket => ticket.id !== ticketId) }));
      }
    }
  });
}
