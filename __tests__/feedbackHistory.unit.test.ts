import { mergeFeedbackDetail } from '../src/features/feedback/feedbackHistory';
import type { Detail, Message } from '../src/features/feedback/feedbackApi';

const message = (id: number): Message => ({
  id, ticketId: 8, authorId: 1, authorName: 'Автор', authorRole: 'OWNER', text: String(id), createdAt: '', attachments: [],
});
const detail: Detail = {
  ticket: {id: 8, ownerId: 1, assigneeId: null, category: 'BUG', subject: 'Тема', status: 'OPEN', createdAt: '', updatedAt: ''},
  messages: [message(1), message(2)], nextBeforeId: null, canManage: false,
};

test('a quiet refresh preserves the chat and its rendered rows', () => {
  expect(mergeFeedbackDetail(detail, JSON.parse(JSON.stringify(detail)))).toBe(detail);
});

test('a later page refresh keeps older rows while applying real changes', () => {
  const update = {...detail, ticket: {...detail.ticket, subject: 'Уточнение'}, messages: [message(2), message(3)]};
  const result = mergeFeedbackDetail(detail, update);
  expect(result.ticket.subject).toBe('Уточнение');
  expect(result.messages.map(m => m.id)).toEqual([1,2,3]);
  expect(result.messages[0]).toBe(detail.messages[0]);
  expect(result.messages[1]).toBe(detail.messages[1]);
});

test('older pages advance the cursor and refreshes preserve the downloaded range', () => {
  const latest = {...detail, messages: [message(4), message(5)], nextBeforeId: 4};
  const older = {...detail, messages: [message(2), message(3)], nextBeforeId: 2};
  const loaded = mergeFeedbackDetail(latest, older, 4);
  expect(loaded.messages.map(m => m.id)).toEqual([2, 3, 4, 5]);
  expect(mergeFeedbackDetail(loaded, latest)).toBe(loaded);
  expect(mergeFeedbackDetail(loaded, {...detail, messages: [message(1)]}, 2).nextBeforeId).toBeNull();
});

test('a disjoint latest page reopens pagination through the missed range', () => {
  const result = mergeFeedbackDetail(detail, {...detail, messages: [message(5), message(6)], nextBeforeId: 5});
  expect(result.nextBeforeId).toBe(5);
  expect(result.messages.map(m => m.id)).toEqual([1, 2, 5, 6]);
});

test('a refreshed tail keeps earlier rows, applies edits and merges gaps', () => {
  const history = {...detail, messages: [1, 2, 4, 5].map(message)};
  const refresh = (ids: number[]) => ({...detail, messages: ids.map(message)});
  expect(mergeFeedbackDetail(history, refresh([2, 4, 5]))).toBe(history);
  const edited = refresh([2, 4, 5]);
  edited.messages[1].text = 'Исправлено';
  const result = mergeFeedbackDetail(history, edited);
  expect(result.messages[0]).toBe(history.messages[0]);
  expect(result.messages[2].text).toBe('Исправлено');
  expect(mergeFeedbackDetail(history, refresh([2, 3, 5])).messages.map(m => m.id)).toEqual([1, 2, 3, 4, 5]);
});
