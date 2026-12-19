import { Platform } from 'react-native';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { API_BASE_URL } from '@/utils/config';
import { assertSQLiteAvailable, manageSQLiteConnection, withSQLiteActivity } from '@/src/shared/storage/sqliteLifecycle';
import { withSQLiteWriteTransaction } from '@/src/shared/storage/sqliteWriteQueue';
import type { Detail } from './feedbackApi';
import { mergeFeedbackDetail } from './feedbackHistory';

const scopeFor = (userId: number) => JSON.stringify([API_BASE_URL, userId]);
let opening: Promise<SQLiteDatabase> | undefined;

function database() {
  assertSQLiteAvailable();
  opening ??= withSQLiteActivity(async () => {
    const db = await openDatabaseAsync('feedback-history-v1.db', { useNewConnection: true });
    try {
      await db.execAsync(`PRAGMA journal_mode = WAL;
        PRAGMA busy_timeout = 5000;
        CREATE TABLE IF NOT EXISTS feedback_details (
          scope TEXT NOT NULL,
          ticket_id INTEGER NOT NULL,
          data TEXT NOT NULL,
          PRIMARY KEY (scope, ticket_id)
        );`);
      manageSQLiteConnection(db, () => { opening = undefined; });
      return db;
    } catch (error) {
      await db.closeAsync().catch(() => {});
      throw error;
    }
  }).catch(error => {
    opening = undefined;
    throw error;
  });
  return opening;
}

async function readDetail(db: SQLiteDatabase, scope: string, ticketId: number) {
  const row = await db.getFirstAsync<{ data: string }>(
    'SELECT data FROM feedback_details WHERE scope = ? AND ticket_id = ?', scope, ticketId,
  );
  if (!row) return undefined;
  try {
    const detail = JSON.parse(row.data) as Detail;
    return detail.ticket.id === ticketId && Array.isArray(detail.messages) ? detail : undefined;
  } catch {
    return undefined;
  }
}

export async function readCachedFeedbackDetail(userId: number, ticketId: number) {
  if (Platform.OS === 'web') return undefined;
  return readDetail(await database(), scopeFor(userId), ticketId);
}

export async function cacheFeedbackDetail(userId: number, page: Detail, beforeId?: number) {
  if (Platform.OS === 'web') return;
  const scope = scopeFor(userId);
  const id = page.ticket.id;
  await withSQLiteWriteTransaction(await database(), async tx => {
    const previous = await readDetail(tx, scope, id);
    if (beforeId !== undefined && !previous) return;
    const detail = mergeFeedbackDetail(previous, page, beforeId);
    if (detail === previous) return;
    await tx.runAsync(
      'INSERT OR REPLACE INTO feedback_details (scope, ticket_id, data) VALUES (?, ?, ?)',
      scope, id, JSON.stringify(detail),
    );
  });
}

export async function clearCachedFeedbackHistory(userId: number, ticketId?: number) {
  if (Platform.OS === 'web') return;
  const scope = scopeFor(userId);
  await withSQLiteWriteTransaction(await database(), async tx => {
    if (ticketId === undefined) await tx.runAsync('DELETE FROM feedback_details WHERE scope = ?', scope);
    else await tx.runAsync('DELETE FROM feedback_details WHERE scope = ? AND ticket_id = ?', scope, ticketId);
  });
}
