import { shareHelpItems } from '../help/helpViewCache';
import type { Detail } from './feedbackApi';

function mergeMessages(current: Detail['messages'], incoming: Detail['messages'], older: boolean) {
  if (!incoming.length) return current;
  // Polling normally returns the same last page of a much longer local history.
  const start = current.length - incoming.length;
  if (!older && start >= 0 && current[start].id === incoming[0].id &&
      current[current.length - 1].id === incoming[incoming.length - 1].id) {
    const tail = start === 0 ? current : current.slice(start);
    const updated = shareHelpItems(tail, incoming);
    if (updated === tail) return current;
    if (updated.every((message, index) => message.id === tail[index].id)) {
      return start === 0 ? updated : current.slice(0, start).concat(updated);
    }
  }
  const byId = new Map(current.map(message => [message.id, message]));
  for (const message of incoming) {
    if (!older || !byId.has(message.id)) byId.set(message.id, message);
  }
  return shareHelpItems(current, [...byId.values()].sort((a, b) => a.id - b.id));
}

/** Preserve fetched messages and keep the cursor at the first unfilled range. */
export function mergeFeedbackDetail(current: Detail | undefined, page: Detail, beforeId?: number): Detail {
  if (!current || current.ticket.id !== page.ticket.id) return page;

  const older = beforeId !== undefined;
  const messages = mergeMessages(current.messages, page.messages, older);
  const metadata = current.ticket.updatedAt > page.ticket.updatedAt ? current : page;
  const [ticket] = shareHelpItems([current.ticket], [metadata.ticket]);
  const latestStartsAfterCache = (page.messages[0]?.id ?? 0) > (current.messages.at(-1)?.id ?? 0);
  let nextBeforeId = current.nextBeforeId;
  if (older ? beforeId === current.nextBeforeId : latestStartsAfterCache || page.nextBeforeId === null) {
    nextBeforeId = page.nextBeforeId;
  }
  if (ticket === current.ticket && messages === current.messages && metadata.canManage === current.canManage &&
      nextBeforeId === current.nextBeforeId) return current;
  return { ticket, messages, canManage: metadata.canManage, nextBeforeId };
}
