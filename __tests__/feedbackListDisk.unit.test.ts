import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { SQLiteTestDatabase } from './helpers/sqliteTestDatabase';

const sqliteTest = Number(process.versions.node.split('.')[0]) >= 22 ? test : test.skip;
const mockDir = mkdtempSync(join(tmpdir(), 'feedback-list-'));
const mockHandles: SQLiteTestDatabase[] = [];
jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: async (name: string) => {
    const {SQLiteTestDatabase} = require('./helpers/sqliteTestDatabase');
    const db = new SQLiteTestDatabase(require('node:path').join(mockDir, name));
    mockHandles.push(db);
    return db;
  },
}));
jest.mock('../utils/config', () => ({API_BASE_URL: 'https://dev.test'}));

const store = () => require('../src/features/feedback/feedbackListDisk') as typeof import('../src/features/feedback/feedbackListDisk');
afterAll(async () => {
  for (const handle of mockHandles.splice(0)) await handle.closeAsync();
  rmSync(mockDir, { recursive: true, force: true });
});

sqliteTest('reopens the saved list after JS restart and clears only the selected account', async () => {
  const first = store();
  const list = {tickets: [], cursor: null, paginated: false};
  await first.persistFeedbackList(11, 'mine', list, false);
  await first.persistFeedbackList(12, 'queue', list, true);
  for (const handle of mockHandles.splice(0)) await handle.closeAsync();
  jest.resetModules();
  const reopened = store();
  expect(await reopened.readFeedbackList(11, 'mine')).toEqual({...list, canManage: false});
  expect(await reopened.readFeedbackList(11, 'queue')).toBeNull();
  await reopened.clearFeedbackLists(11);
  expect(await reopened.readFeedbackList(11, 'mine')).toBeNull();
  expect(await reopened.readFeedbackList(12, 'queue')).toEqual({...list, canManage: true});
});
