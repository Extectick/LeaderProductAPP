import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import type { HelpLocalFile } from '../help/components/HelpComposer';
import { holdHelpAttachmentFiles, loadHelpAttachmentDraft, saveHelpAttachmentDraft } from '../help/helpAttachmentDrafts';
import type { Category, Create } from './feedbackApi';

export type Draft = { text: string; category: Category | null };
export type Pending = { payload: Create; fileCount: number; hasVoice?: boolean; detached?: boolean };
export const emptyDraft: Draft = { text: '', category: null };

const key = (userId: number, chat: string, type: string) => `feedback:v1:${userId}:${chat}:${type}`;
const attachmentKey = (chat: string) => `feedback:${chat}`;
const webDrafts = new Map<string, { files: HelpLocalFile[]; release: () => void }>();
export const readDraft = async (userId: number, chat: string): Promise<Draft> => {
  const value = await AsyncStorage.getItem(key(userId, chat, 'draft'));
  return value ? JSON.parse(value) : emptyDraft;
};
export const writeDraft = (userId: number, chat: string, draft: Draft) =>
  AsyncStorage.setItem(key(userId, chat, 'draft'), JSON.stringify(draft));
export const readPending = async (userId: number, chat: string): Promise<Pending | null> => {
  const value = await AsyncStorage.getItem(key(userId, chat, 'outbox'));
  return value ? JSON.parse(value) : null;
};
export const writePending = (userId: number, chat: string, pending: Pending) =>
  AsyncStorage.setItem(key(userId, chat, 'outbox'), JSON.stringify(pending));
export const clearPending = (userId: number, chat: string) => AsyncStorage.removeItem(key(userId, chat, 'outbox'));
export const readFiles = (userId: number, chat: string) => Platform.OS === 'web'
  ? Promise.resolve(webDrafts.get(key(userId, chat, 'files'))?.files ?? [])
  : loadHelpAttachmentDraft(userId, attachmentKey(chat));

export function writeFiles(userId: number, chat: string, files: HelpLocalFile[]) {
  if (Platform.OS !== 'web') return saveHelpAttachmentDraft(userId, attachmentKey(chat), files);
  const storageKey = key(userId, chat, 'files');
  const previous = webDrafts.get(storageKey);
  if (files.length) webDrafts.set(storageKey, { files: [...files], release: holdHelpAttachmentFiles(files) });
  else webDrafts.delete(storageKey);
  previous?.release();
  return Promise.resolve(files);
}

// A chat can remount while a previous instance is still saving or sending.
const operations = new Map<string, Promise<unknown>>();

export function serializeFeedbackComposer<T>(userId: number, chat: string, action: () => Promise<T>): Promise<T> {
  const scope = key(userId, chat, 'composer');
  const next = (operations.get(scope) ?? Promise.resolve()).catch(() => {}).then(action);
  operations.set(scope, next);
  const release = () => { if (operations.get(scope) === next) operations.delete(scope); };
  void next.then(release, release);
  return next;
}

export const outboxFilesKey = (chat: string, pending: Pending) => `${chat}:outbox:${pending.payload.clientMessageId}`;

export async function detachFeedbackPending(userId: number, chat: string, pending: Pending, files: HelpLocalFile[]) {
  const scope = outboxFilesKey(chat, pending);
  if (!pending.payload.attachmentIds && files.length) await writeFiles(userId, scope, files);
  await writeDraft(userId, chat, emptyDraft);
  await writeFiles(userId, chat, []);
  const detached = { ...pending, detached: true };
  await writePending(userId, chat, detached);
  return detached;
}
