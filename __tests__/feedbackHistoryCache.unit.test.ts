import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Detail, Message } from '../src/features/feedback/feedbackApi';
import { cacheFeedbackDetail, clearCachedFeedbackHistory, readCachedFeedbackDetail } from '../src/features/feedback/feedbackHistoryCache';

const mockDirectory = mkdtempSync(join(tmpdir(), 'leader-feedback-history-'));
const mockClosers: (() => Promise<void>)[] = [];
jest.mock('@/utils/config', () => ({ API_BASE_URL: 'https://feedback.test' }));
jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: async (name: string) => {
    const { SQLiteTestDatabase } = require('./helpers/sqliteTestDatabase');
    const db = new SQLiteTestDatabase(require("node:path").join(mockDirectory, name));
    mockClosers.push(() => db.closeAsync());
    return db;
  },
}));

afterAll(async () => {
  for (const close of mockClosers.splice(0)) await close();
  rmSync(mockDirectory, { recursive: true, force: true });
});

const sqliteTest = Number(process.versions.node.split('.')[0]) >= 22 ? test : test.skip;
const page = (ticketId: number, ids: number[], nextBeforeId: number | null): Detail => ({
  ticket: { id: ticketId, ownerId: 1, assigneeId: null, category: 'BUG', subject: 'Тема', status: 'OPEN', createdAt: '', updatedAt: '' },
  messages: ids.map((id): Message => ({ id, ticketId, authorId: 1, authorName: 'Автор', authorRole: 'OWNER', text: String(id), createdAt: '', attachments: [] })),
  nextBeforeId,
  canManage: false,
});

sqliteTest('persists merged history and revokes only the requested ticket or account', async () => {
  await Promise.all([
    cacheFeedbackDetail(1, page(9, [4, 5], 4)),
    cacheFeedbackDetail(2, page(9, [8], null)),
    cacheFeedbackDetail(1, page(10, [11], null)),
  ]);
  await cacheFeedbackDetail(1, page(9, [1, 2], null), 4);
  await cacheFeedbackDetail(1, page(9, [4, 5], 4));
  expect(await readCachedFeedbackDetail(1, 9)).toMatchObject({
    messages: [{ id: 1 }, { id: 2 }, { id: 4 }, { id: 5 }], nextBeforeId: null,
  });

  await clearCachedFeedbackHistory(1, 9);
  await cacheFeedbackDetail(1, page(9, [1, 2], null), 4);
  expect(await readCachedFeedbackDetail(1, 9)).toBeUndefined();
  expect(await readCachedFeedbackDetail(1, 10)).toBeDefined();
  await clearCachedFeedbackHistory(1);
  expect(await readCachedFeedbackDetail(1, 10)).toBeUndefined();
  expect(await readCachedFeedbackDetail(2, 9)).toMatchObject({ messages: [{ id: 8 }] });
});

sqliteTest('a fresh JS runtime reads previously opened messages from the same SQLite file', async () => {
  await cacheFeedbackDetail(31, page(14, [21, 22], null));
  await jest.isolateModulesAsync(async () => {
    const disk = require('../src/features/feedback/feedbackHistoryCache') as typeof import('../src/features/feedback/feedbackHistoryCache');
    expect((await disk.readCachedFeedbackDetail(31, 14))?.messages.map(row => row.id)).toEqual([21, 22]);
    expect(await disk.readCachedFeedbackDetail(32, 14)).toBeUndefined();
  });
});
