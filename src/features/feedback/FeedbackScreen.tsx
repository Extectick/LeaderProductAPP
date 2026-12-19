import { useLocalSearchParams, useRouter } from 'expo-router';
import { useIsFocused } from 'expo-router/react-navigation';
import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, FlatList, Keyboard, ScrollView, StyleSheet, useWindowDimensions, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useServerStatus } from '@/src/shared/network/useServerStatus';
import { AuthContext } from '@/context/AuthContext';
import { HelpComposer, type HelpLocalFile } from '../help/components/HelpComposer';
import type { HelpTicketMenuAnchor } from '../help/helpTicketMenu';
import { FeedbackTicketMenu } from './FeedbackTicketMenu';
import { HelpKeyboardFrame } from '../help/components/HelpKeyboardFrame';
import { HelpPhotoPortalProvider } from '../help/components/HelpPhotoPortal';
import { HelpChatHeader } from '../help/components/HelpChatHeader';
import { HelpHeaderFrame } from '../help/components/HelpHeaderFrame';
import { HelpMessageBubble } from '../help/components/HelpMessageBubble';
import { HelpAudioPlaybackProvider, useHelpAudioController } from '../help/HelpAudioPlayback';
import { HelpGallery } from '../help/components/HelpMedia';
import { Ionicons } from '@expo/vector-icons';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useAppSceneUnderlayMotion } from '@/components/Navigation/AppSceneTransition';
import { HelpChatEntry, type HelpChatEntryHandle } from '../help/components/HelpChatEntry';
import { HelpEmptyConversation } from '../help/components/HelpEmptyConversation';
import { OrderDocumentSegmentedTrack } from '../clientOrders/components/OrderDocumentSegmentedTrack';
import { HelpIcon, HelpPrimaryButton } from '../help/components/HelpPrimitives';
import { HelpTimeline } from '../help/components/HelpTimeline';
import { HelpTicketRow } from '../help/components/HelpTicketRow';
import { publishHelpActivity } from '../help/helpActivity';
import { holdHelpAttachmentFiles } from '../help/helpAttachmentDrafts';
import { helpClientId } from '../help/helpStorage';
import { captureHelpClientContext } from '../help/helpClientContextRuntime';
import { useHelpReducedMotion, useHelpTheme } from '../help/helpTheme';
import type { HelpAttachment } from '../help/helpApi';
import { asHelpMessage, asHelpTicket, categoryLabels, feedbackApi, statusLabels, type Category, type Detail, type FilterStatus, type Status, type Ticket } from './feedbackApi';
import { HelpApiError } from '../help/helpApi';
import { clearFeedbackLists, persistFeedbackList, readFeedbackList } from './feedbackListDisk';
import { mergeFeedbackDetail } from './feedbackHistory';
import { cacheFeedbackDetail, clearCachedFeedbackHistory, readCachedFeedbackDetail } from './feedbackHistoryCache';
import { isFeedbackDeleted, subscribeDeletedFeedback, useFeedbackSession, type FeedbackListSnapshot } from './feedbackSession';
import { helpListDate } from '../help/helpUiUtils';
import { subscribeFeedbackNotices } from './feedbackPush';
import { clearPending, detachFeedbackPending, emptyDraft, outboxFilesKey, serializeFeedbackComposer, readDraft, readFiles, readPending, writeDraft, writeFiles, writePending, type Draft, type Pending } from './feedbackStorage';

const noop = () => {};
const asyncNoop = async () => {};
const errorText = (error: unknown) => error instanceof Error ? error.message : 'Не удалось выполнить действие.';
const supportedImage = /^image\/(jpeg|png|webp)$/i;
const supportedAudio = /^audio\/(mp4|webm|ogg)(?:\s*;.*)?$/i;
const isVoice = (file: HelpLocalFile) => supportedAudio.test(file.mimeType || '');
const attachmentError = 'Прикрепите до четырёх файлов по 5 МБ. Поддерживаются скриншоты PNG, JPEG, WebP и одно голосовое сообщение.';
const validAttachments = (files: HelpLocalFile[]) => files.length <= 4 && files.filter(isVoice).length <= 1 &&
  files.every(file => (supportedImage.test(file.mimeType || '') || isVoice(file)) && (file.size ?? 0) <= 5 * 1024 * 1024);
const needsAttachments = (pending: Pending, files: HelpLocalFile[]) => !pending.payload.attachmentIds &&
  (files.length !== pending.fileCount || files.some(isVoice) !== Boolean(pending.hasVoice));
const staffStatuses = ['IN_PROGRESS', 'NEEDS_INFO', 'PLANNED', 'CLOSED'] as const;
type Scope = 'mine' | 'queue';

function FeedbackPlayback({ userId, ticketId, onError, children }: {
  userId: number; ticketId: number | null; onError: (message: string) => void; children: React.ReactNode;
}) {
  const playback = useHelpAudioController({ userId, ticketId, onError });
  return <HelpAudioPlaybackProvider value={playback}>{children}</HelpAudioPlaybackProvider>;
}

function FeedbackSegments<T extends string>({ labels, value, onSelect, disabled }: {
  labels: Record<T, string>; value: T | null; onSelect: (key: T) => void; disabled?: boolean;
}) {
  const c = useHelpTheme();
  const keys = Object.keys(labels) as T[];
  return <OrderDocumentSegmentedTrack count={keys.length} selectedIndex={value ? keys.indexOf(value) : -1}
    style={{ marginHorizontal: 10, marginVertical: 6 }}>
    {keys.map(key => <Pressable key={key} accessibilityRole="radio" accessibilityState={{ checked: key === value, disabled }}
      disabled={disabled} onPress={() => onSelect(key)}
      style={{ flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: key === value ? c.accent : c.muted, fontWeight: '600', textAlign: 'center' }}>{labels[key]}</Text>
    </Pressable>)}
  </OrderDocumentSegmentedTrack>;
}

function Action({ label, onPress, selected, disabled }: {
  label: string; onPress: () => void; selected?: boolean; disabled?: boolean;
}) {
  const c = useHelpTheme();
  return <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled }} disabled={disabled}
    onPress={onPress} style={{ padding: 10, borderRadius: 12, backgroundColor: selected ? c.soft : 'transparent' }}>
    <Text style={{ color: disabled ? c.muted : c.accentText, fontWeight: '600' }}>{label}</Text>
  </Pressable>;
}

const feedbackDetailCheckedAt = new WeakMap<Detail, number>();

function FeedbackChat({ userId, id, summary, visible, entrySettled, canManage, onBack, onCreated, onRead }: {
  userId: number; id: number | 'new'; summary?: Ticket; visible: boolean; entrySettled: boolean; canManage: boolean; onBack: () => void; onCreated: (id: number) => void; onRead: (id: number) => void;
}) {
  const api = useMemo(() => feedbackApi(userId), [userId]);
  const chat = String(id);
  const focused = useIsFocused() && visible;
  const network = useServerStatus();
  const c = useHelpTheme();
  const session = useFeedbackSession();
  const [detail, setDetail] = useState<Detail | undefined>(() => id === 'new' || isFeedbackDeleted(userId, id) ? undefined : session.details.get(id));
  const [accessDenied, setAccessDenied] = useState(false);
  const refreshVersion = useRef(0);
  const fetching = useRef(false);
  const detailRef = useRef(detail);
  const [diskChecked, setDiskChecked] = useState(Boolean(detail));
  const denied = useRef(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const fetchingOlder = useRef(false);
  const historyCursor = detail?.nextBeforeId;
  const initialDraft: Draft = id === 'new' ? { ...emptyDraft, category: 'BUG' } : emptyDraft;
  const [openingDraft] = useState(() => session.drafts.get(chat));
  const [draft, setDraft] = useState(openingDraft ?? initialDraft);
  const [files, setFiles] = useState<HelpLocalFile[]>([]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [menu, setMenu] = useState<HelpTicketMenuAnchor | null>(null);
  const menuButton = useRef<View>(null);
  const [gallery, setGallery] = useState<{ images: HelpAttachment[]; index: number }>();
  const lock = useRef(false);
  const live = useRef(true);
  const composer = useRef({ draft: initialDraft, files: [] as HelpLocalFile[], pending: null as Pending | null, queuedFiles: [] as HelpLocalFile[] });
  const hydration = useRef<Promise<void>>(Promise.resolve());
  const writable = useRef(false);
  const early = useRef({ text: false, category: false, files: false });
  const opened = useRef(false);
  const earlyTextPrefix = useRef<string | null>(null);
  const draftRevision = useRef(0);
  const fileRevision = useRef(0);
  const visibleFiles = pending ? composer.current.queuedFiles : files;
  const readCursor = useRef(0);
  const replayed = useRef<string | undefined>(undefined);

  React.useLayoutEffect(() => {
    live.current = true;
    if (!opened.current) {
      opened.current = true;
      hydration.current = serializeFeedbackComposer(userId, chat, async () => {
        const [saved, attachments, stored] = await Promise.all([readDraft(userId, chat), readFiles(userId, chat), readPending(userId, chat)]);
        const state = composer.current;
        state.pending = stored;
        if (stored) {
          if (!stored.detached) state.pending = await detachFeedbackPending(userId, chat, stored, attachments);
          state.queuedFiles = await readFiles(userId, outboxFilesKey(chat, stored));
        }
        const restored = stored && !stored.detached ? emptyDraft : saved;
        state.draft = { ...restored, category: restored.category ?? initialDraft.category };
        state.files = stored && !stored.detached ? [] : attachments;
        if (!live.current) return;
        setDraft(current => ({
          text: early.current.text ? current.text : state.draft.text,
          category: early.current.category ? current.category : state.draft.category,
        }));
        if (!early.current.files) setFiles(state.files);
        setPending(state.pending);
        setReady(true);
      });
      void hydration.current.catch(error => { if (live.current) setError(errorText(error)); });
    }
    return () => { live.current = false; };
  }, [chat, id, userId]);

  React.useLayoutEffect(() => {
    if (!ready) return;
    session.drafts.delete(chat);
    if (!pending && !accessDenied && draft.text) {
      session.drafts.set(chat, draft);
      if (session.drafts.size > 12) {
        const oldest = session.drafts.keys().next();
        if (!oldest.done) session.drafts.delete(oldest.value);
      }
    }
  }, [accessDenied, chat, draft, pending, ready, session]);

  const rememberDetail = useCallback((result: Detail) => {
    session.details.delete(result.ticket.id);
    session.details.set(result.ticket.id, result);
    if (session.details.size > 12) {
      const oldest = session.details.keys().next();
      if (!oldest.done) session.details.delete(oldest.value);
    }
  }, [session]);

  const acceptPage = useCallback((page: Detail, beforeId?: number) => {
    if (isFeedbackDeleted(userId, page.ticket.id)) return;
    const prior = detailRef.current;
    const result = mergeFeedbackDetail(prior, page, beforeId);
    const checkedAt = beforeId === undefined ? Date.now() : prior && feedbackDetailCheckedAt.get(prior);
    if (checkedAt !== undefined) feedbackDetailCheckedAt.set(result, checkedAt);
    denied.current = false;
    setAccessDenied(false);
    detailRef.current = result;
    rememberDetail(result);
    setDetail(result);
    void cacheFeedbackDetail(userId, page, beforeId).catch(noop);
  }, [rememberDetail, userId]);

  useEffect(() => {
    if (id === 'new' || detailRef.current || isFeedbackDeleted(userId, id)) return;
    let active = true;
    void readCachedFeedbackDetail(userId, id).then(cached => {
      if (!active || denied.current || !cached || isFeedbackDeleted(userId, id)) return;
      const fresh = detailRef.current;
      const result = fresh ? mergeFeedbackDetail(cached, fresh) : cached;
      const checkedAt = fresh && feedbackDetailCheckedAt.get(fresh);
      if (checkedAt !== undefined) feedbackDetailCheckedAt.set(result, checkedAt);
      detailRef.current = result;
      rememberDetail(result);
      setDetail(result);
      setError('');
    }).catch(noop).finally(() => { if (active) setDiskChecked(true); });
    return () => { active = false; };
  }, [id, rememberDetail, userId]);

  const revokeDetail = useCallback((error: unknown) => {
    if (id === 'new' || !(error instanceof HelpApiError) || ![401, 403, 404].includes(error.status)) return false;
    denied.current = true;
    detailRef.current = undefined;
    session.details.delete(id);
    if (error.status === 401) {
      session.details.clear();
      session.lists.clear();
    } else {
      for (const [key, list] of session.lists) {
        if (list.tickets.some(ticket => ticket.id === id))
          session.lists.set(key, { ...list, tickets: list.tickets.filter(ticket => ticket.id !== id) });
      }
    }
    void clearCachedFeedbackHistory(userId, error.status === 401 ? undefined : id).catch(noop);
    void clearFeedbackLists(userId, error.status === 401 ? undefined : id).catch(noop);
    setAccessDenied(true); setDetail(undefined); setMenu(null); setGallery(undefined);
    return true;
  }, [id, session, userId]);

  useEffect(() => {
    if (id === 'new') return;
    const remove = (deletedId: number) => {
      if (deletedId !== id) return;
      revokeDetail(new HelpApiError('Обращение удалено', 404));
      setError('Обращение удалено');
    };
    if (isFeedbackDeleted(userId, id)) remove(id);
    return subscribeDeletedFeedback(userId, remove);
  }, [id, revokeDetail, userId]);

  const refresh = useCallback(async () => {
    if (id === 'new' || isFeedbackDeleted(userId, id) || lock.current || fetching.current) return;
    fetching.current = true;
    const version = ++refreshVersion.current;
    try {
      const result = await api.detail(id);
      if (live.current && !lock.current && version === refreshVersion.current) {
        acceptPage(result);
        setError('');
      }
    } catch (error) {
      if (!live.current || version !== refreshVersion.current) return;
      if (revokeDetail(error) || !detailRef.current) setError(errorText(error));
    } finally {
      fetching.current = false;
    }
  }, [acceptPage, api, id, revokeDetail, userId]);

  const summaryRef = useRef(summary);
  summaryRef.current = summary;
  useEffect(() => {
    if (!focused || id === 'new') return;
    const release = publishHelpActivity({}, { userId, ticketId: id, service: 'feedback' });
    const cached = detailRef.current;
    const checkedAt = cached && feedbackDetailCheckedAt.get(cached);
    if (!cached || !checkedAt || Date.now() - checkedAt >= 6000 ||
        (summaryRef.current && (summaryRef.current.updatedAt > cached.ticket.updatedAt ||
          (summaryRef.current.lastMessage?.id ?? 0) > (cached.messages.at(-1)?.id ?? 0)))) void refresh();
    const timer = setInterval(() => void refresh(), 6000);
    const unsubscribe = subscribeFeedbackNotices(notice => {
      if (notice.recipientUserId === userId && notice.ticketId === id) void refresh();
    });
    return () => { clearInterval(timer); unsubscribe(); release(); };
  }, [focused, id, refresh, userId]);

  const markVisibleRead = useCallback((lastId: number) => {
    if (!focused || !lastId || id === 'new' || lastId <= readCursor.current) return;
    readCursor.current = lastId;
    void api.read(id, lastId).then(() => onRead(id)).catch(() => {
      if (readCursor.current === lastId) readCursor.current = 0;
    });
  }, [api, focused, id, onRead]);

  function recordDraft(patch: Partial<Draft>) {
    if (lock.current || pending) return;
    const firstTextEdit = patch.text !== undefined && !early.current.text && !ready && !openingDraft;
    const needsPrefix = firstTextEdit || earlyTextPrefix.current !== null;
    if (firstTextEdit) earlyTextPrefix.current = '';
    if (patch.text !== undefined) early.current.text = true;
    if (patch.category !== undefined) early.current.category = true;
    const revision = ++draftRevision.current;
    setDraft(current => ({ ...current, ...patch }));
    void serializeFeedbackComposer(userId, chat, async () => {
      await hydration.current;
      const state = composer.current;
      const savedText = state.draft.text;
      const next = { ...state.draft, ...patch };
      // The input initially contains only the new edit. Preserve older text.
      if (firstTextEdit) earlyTextPrefix.current = savedText ? `${savedText}\n\n` : '';
      if (patch.text !== undefined && needsPrefix) next.text = (earlyTextPrefix.current ?? '') + patch.text;
      state.draft = next;
      await writeDraft(userId, chat, next);
      if (live.current && revision === draftRevision.current) {
        earlyTextPrefix.current = null;
        setDraft(next);
      }
    }).catch(error => { if (live.current) setError(errorText(error)); });
  }

  function selectFiles(next: HelpLocalFile[]) {
    if (lock.current) return;
    if (!validAttachments(next)) { setError(attachmentError); return; }
    early.current.files = true;
    const revision = ++fileRevision.current;
    const release = holdHelpAttachmentFiles(next);
    if (!pending) setFiles(next);
    const prior = visibleFiles;
    void serializeFeedbackComposer(userId, chat, async () => {
      await hydration.current;
      const state = composer.current;
      const current = pending ? state.queuedFiles : state.files;
      const retained = current.filter(file => !prior.some(previous => previous.uri === file.uri) || next.some(item => item.uri === file.uri));
      const merged = [...retained, ...next.filter(file => !prior.some(item => item.uri === file.uri) && !current.some(item => item.uri === file.uri))];
      if (!validAttachments(merged) && live.current) setError(attachmentError);
      if (pending) state.queuedFiles = merged;
      else state.files = merged;
      await writeFiles(userId, pending ? outboxFilesKey(chat, pending) : chat, merged);
      if (live.current && revision === fileRevision.current) setFiles([...state.files]);
    }).catch(error => { if (live.current) setError(errorText(error)); }).finally(release);
  }

  async function run(action: () => Promise<void>) {
    if (lock.current) return false;
    refreshVersion.current++;
    lock.current = true; setBusy(true); setError('');
    try { await action(); return true; }
    catch (error) { if (live.current) setError(errorText(error)); return false; }
    finally { lock.current = false; if (live.current) setBusy(false); }
  }

  async function send(voice?: HelpLocalFile, selectedFiles?: HelpLocalFile[]) {
    if (!writable.current || !live.current || lock.current) return false;
    const release = holdHelpAttachmentFiles([...(selectedFiles ?? []), ...(voice ? [voice] : [])]);
    let queuedVoice = false;
    let delivered = false;
    return run(() => serializeFeedbackComposer(userId, chat, async () => {
      await hydration.current;
      const state = composer.current;
      let submission = state.pending;
      const freshDraftWhileQueued = submission && !pending && (voice || selectedFiles || state.draft.text || state.files.length);
      if (!live.current || !writable.current || freshDraftWhileQueued) {
        const picked = [...(selectedFiles ?? []), ...(voice ? [voice] : [])];
        if (picked.length && !pending) {
          const merged = [...new Map([...state.files, ...picked].map(file => [file.uri, file])).values()];
          await writeFiles(userId, chat, merged);
          state.files = merged;
          queuedVoice = Boolean(voice);
          if (live.current) setFiles(merged);
        }
        if (freshDraftWhileQueued) throw new Error('Сначала завершите предыдущую отправку. Черновик сохранён.');
        return;
      }
      let attachments = submission ? state.queuedFiles : state.files;
      if (selectedFiles) attachments = [...attachments.filter(file => !selectedFiles.some(item => item.uri === file.uri)), ...selectedFiles];
      if (voice) attachments = [...attachments.filter(file => file.uri !== voice.uri), voice];
      if (!submission) {
        const category = state.draft.category ?? 'BUG';
        const text = state.draft.text.trim();
        if (text.length > 20000) throw new Error('Сообщение должно содержать не больше 20 000 символов.');
        if (!text && !attachments.length) throw new Error('Введите сообщение, запишите голосовое или прикрепите скриншот.');
        if (!validAttachments(attachments)) throw new Error(attachmentError);
        attachments = await writeFiles(userId, chat, attachments);
        if (!validAttachments(attachments)) throw new Error(attachmentError);
        const app = captureHelpClientContext(String(userId)).app;
        submission = {
          fileCount: attachments.length,
          hasVoice: attachments.some(isVoice),
          payload: {
            clientTicketId: helpClientId(), clientMessageId: helpClientId(), category, text,
            subject: text.split(/\r?\n/)[0].slice(0, 200).trim() || categoryLabels[category],
            appVersion: app.version ?? app.nativeVersion, otaVersion: app.updateId, platform: app.platform,
          },
        };
        replayed.current = `${submission.payload.clientMessageId}:${network.lastChangedAt}`;
        await writePending(userId, chat, submission);
        state.pending = submission;
        state.queuedFiles = attachments;
        queuedVoice = Boolean(voice);
        if (live.current) setPending(submission);
      }
      if (!submission.detached) {
        submission = await detachFeedbackPending(userId, chat, submission, attachments);
        state.pending = submission;
        state.draft = initialDraft;
        state.files = [];
        if (live.current) { setDraft(initialDraft); setFiles([]); setPending(submission); }
      }
      queuedVoice ||= Boolean(voice && submission.hasVoice && state.queuedFiles.some(file => file.uri === voice.uri));
      if (!submission.payload.attachmentIds && submission.fileCount) {
        if (!validAttachments(attachments)) throw new Error(attachmentError);
        if (needsAttachments(submission, attachments)) throw new Error('Добавьте вложения заново, чтобы повторить отправку.');
        if (voice || selectedFiles) {
          attachments = await writeFiles(userId, outboxFilesKey(chat, submission), attachments);
          state.queuedFiles = attachments;
          queuedVoice = Boolean(voice);
          if (live.current) setFiles([...state.files]);
        }
        const uploaded = await api.upload(attachments);
        submission = { ...submission, payload: { ...submission.payload, attachmentIds: uploaded.map(file => file.id) } };
        await writePending(userId, chat, submission);
        state.pending = submission;
        if (live.current) setPending(submission);
      }
      const { clientMessageId, text, attachmentIds } = submission.payload;
      const result = id === 'new' ? await api.create(submission.payload) : await api.send(id, { clientMessageId, text, attachmentIds });
      await clearPending(userId, chat);
      await writeFiles(userId, outboxFilesKey(chat, submission), []).catch(noop);
      delivered = true;
      state.pending = null;
      state.queuedFiles = [];
      if (!live.current) return;
      setPending(null);
      acceptPage(result);
      if (id === 'new' && !state.draft.text && !state.files.length) onCreated(result.ticket.id);
    })).then(() => delivered || queuedVoice).finally(release);
  }

  function change(action: 'claim' | 'status' | 'reopen', status?: Status) {
    if (id === 'new') return;
    setMenu(null);
    void run(async () => {
      const result = await api.action(id, action, status);
      if (live.current) {
        acceptPage(result);
      }
    });
  }

  const loadedTicket = detail?.ticket;
  const ticket = accessDenied ? undefined :
    summary && (!loadedTicket || summary.updatedAt > loadedTicket.updatedAt) ? summary : loadedTicket;
  const assigned = ticket?.assigneeId === userId;
  const owner = ticket?.ownerId === userId;
  const canSend = id === 'new' || Boolean(ticket && ticket.status !== 'CLOSED' && (owner || assigned));
  React.useLayoutEffect(() => { writable.current = canSend; }, [canSend]);
  const needsFiles = Boolean(pending && needsAttachments(pending, visibleFiles));
  const needsVoice = Boolean(needsFiles && pending?.hasVoice && !visibleFiles.some(isVoice));
  const sendLatest = useRef(send);
  React.useLayoutEffect(() => { sendLatest.current = send; });
  useEffect(() => {
    if (!canSend || !ready || !pending || needsFiles || !focused || !network.isReachable || busy) return;
    const attempt = `${pending.payload.clientMessageId}:${network.lastChangedAt}`;
    if (replayed.current === attempt) return;
    replayed.current = attempt;
    void sendLatest.current();
  }, [busy, canSend, focused, needsFiles, network.isReachable, network.lastChangedAt, pending, ready]);

  const messages = useMemo(() => detail?.messages.map(asHelpMessage) ?? [], [detail?.messages]);

  const renderMessage = useCallback((item: ReturnType<typeof asHelpMessage>) => <HelpMessageBubble message={item} userId={userId} open canInteract={false}
        selected={false} highlighted={false} solution={false} resolve={api.resolve}
        onMenu={noop} onDismissMenu={noop} onReply={noop} onCopy={noop} onEdit={noop} onForward={noop}
        onReaction={noop} onQuote={noop} onImage={(images, index) => setGallery({ images, index })}
        onFile={noop} onCloseTicket={noop} onRequestIt={noop} onError={setError} />, [api.resolve, userId]);

  return <FeedbackPlayback userId={userId} ticketId={focused && id !== 'new' ? id : null} onError={setError}>
    <HelpChatHeader onBack={onBack} number={id === 'new' ? undefined : id}
      title={ticket?.subject || (id === 'new' ? 'Новое обращение' : 'Обращение')}
      numberDetail={ticket ? `${categoryLabels[ticket.category]} · ${statusLabels[ticket.status]}` : undefined}
      meta={ticket?.assigneeName || ''}
      menuAnchorRef={menuButton} menuActive={menu !== null} onMenu={ticket ? () => {
        Keyboard.dismiss();
        menuButton.current?.measureInWindow((x, y, width, height) => setMenu({x: x + width, y: y + height}));
      } : undefined} />
    {id === 'new' ? <HelpEmptyConversation content={draft.category === 'SUGGESTION' ? {
      icon: <Ionicons name="bulb-outline" size={36} color="#fff" />,
      title: 'Что можно улучшить?', subtitle: 'Расскажите, чего вам не хватает и как это поможет в работе.',
    } : {
      icon: <Ionicons name="bug-outline" size={36} color="#fff" />,
      title: 'Что пошло не так?', subtitle: 'Опишите, что вы делали и какая ошибка возникла. Можно приложить скриншот.',
    }} /> : <HelpTimeline standalone entrySettled={entrySettled} messages={messages} nativeID={`feedback-timeline-${chat}`} headerHeight={0} dockHeight={0}
      active={focused} online={network.isReachable} hasOlder={Boolean(historyCursor)} loadingOlder={loadingOlder}
      loading={!detail && !error} showInitialLoader={diskChecked} onRead={markVisibleRead} onFollow={noop}
      onHighlight={noop} onError={setError} onSave={noop} loadNewer={asyncNoop} onLatest={refresh} onDate={asyncNoop}
      loadOlder={async () => {
        if (!historyCursor || fetchingOlder.current || denied.current) return;
        fetchingOlder.current = true;
        setLoadingOlder(true);
        try {
          const page = await api.detail(id, historyCursor);
          if (live.current && !denied.current) acceptPage(page, historyCursor);
        } catch (error) {
          if (live.current) { revokeDetail(error); setError(errorText(error)); }
        } finally {
          fetchingOlder.current = false;
          if (live.current) setLoadingOlder(false);
        }
      }}
      renderMessage={renderMessage}
    />}
    {!!error && <Text accessibilityRole="alert" style={{ color: c.text, padding: 12 }}>{error}</Text>}
    {id !== 'new' && !detail && error ? <Action label="Повторить загрузку" onPress={() => void refresh()} /> : null}
    {id === 'new' && <FeedbackSegments<Category> labels={categoryLabels} value={draft.category}
      disabled={busy || Boolean(pending)} onSelect={category => recordDraft({ category })} />}
    {canSend && pending && !needsFiles ? <Action label={busy ? 'Отправляется…' : 'Повторить отправку'} disabled={busy} onPress={() => void send()} /> : null}
    {canSend && (!pending || needsFiles) && <HelpComposer disabled={busy}
      disableVoice={(id === 'new' && !draft.category) || Boolean(pending && !needsVoice)} mode="message" rating={0} onRating={noop} onCancelMode={noop} onCancelQuote={noop} voiceDraftKey={`feedback:${userId}:${chat}`}
      onResize={noop} value={pending ? '' : draft.text} onChange={text => { if (!pending) recordDraft({ text }); }}
      files={visibleFiles} onFiles={selectFiles} onSend={send} busy={busy} screenActive={focused}
      inputHint={needsVoice ? 'Запишите голосовое заново' : needsFiles ? 'Прикрепите скриншоты заново' : 'Сообщение'}
      sendBlocked={(id === 'new' && !draft.category) || (needsFiles && !needsVoice && !visibleFiles.length)} error={setError} />}
    {focused && gallery && <HelpGallery attachments={gallery.images} initialIndex={gallery.index} resolve={api.resolve}
      onClose={() => setGallery(undefined)} onError={setError} />}
    {focused && ticket && menu && <FeedbackTicketMenu ticket={ticket} anchor={menu} busy={busy} userId={userId}
      canManage={detail?.canManage ?? canManage} onAction={change} onClose={() => setMenu(null)} />}
  </FeedbackPlayback>;
}

const filterButtonHeight = 48;
const filterOptions: readonly FilterStatus[] = ['OPEN', ...staffStatuses];

function StatusFilter({ selected, onApply, onClose, expanded, onExpand }: {
  expanded: boolean; onExpand?: () => void;
  selected: FilterStatus[]; onApply: (next: FilterStatus[]) => void; onClose: () => void;
}) {
  const c = useHelpTheme();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState(selected);
  React.useLayoutEffect(() => { if (expanded) setDraft(selected); }, [expanded, selected]);
  const reduced = useHelpReducedMotion();
  const progress = useSharedValue(0);
  const listHeight = Math.min(48 * filterOptions.length, Math.max(48, height - insets.top - insets.bottom - 172));
  useEffect(() => {
    progress.value = withTiming(expanded ? 1 : 0, {
      duration: reduced ? 0 : expanded ? 310 : 245, easing: Easing.bezier(.22, .8, .25, 1),
    });
  }, [expanded, progress, reduced]);
  // Clip a fixed-size surface at the bottom edge. The list never lays out mid-transition.
  const travel = listHeight + 12 + filterButtonHeight;
  const closedOffset = onExpand ? travel : travel + filterButtonHeight;
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - progress.value) * closedOffset }] }));
  const dim = useAnimatedStyle(() => ({ opacity: progress.value }));
  const arrow = useAnimatedStyle(() => ({ transform: [{ rotate: `${progress.value * 180}deg` }] }));
  const row = (key: FilterStatus) => {
    const checked = draft.includes(key);
    return <Pressable key={key} accessibilityRole="checkbox" accessibilityLabel={statusLabels[key]}
      accessibilityState={{ checked }}
      onPress={() => setDraft(current => filterOptions.filter(status =>
        status === key ? !current.includes(key) : current.includes(status)))}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', height: 44,
        marginVertical: 2, marginHorizontal: 8, borderRadius: 12, paddingHorizontal: 14,
        backgroundColor: c.elevated, opacity: pressed ? .7 : 1 })}>
      <Text style={{ flex: 1, fontSize: 16, color: c.text }}>{statusLabels[key]}</Text>
      <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={22} color={checked ? c.accent : c.muted} />
    </Pressable>;
  };
  const list = (
    <ScrollView style={{ height: listHeight, flexShrink: 0 }}>
      {filterOptions.map(row)}
    </ScrollView>
  );
  return <>
    <Reanimated.View pointerEvents={expanded ? 'auto' : 'none'} accessibilityElementsHidden={!expanded}
      importantForAccessibility={expanded ? 'auto' : 'no-hide-descendants'}
      style={[StyleSheet.absoluteFill, { backgroundColor: '#00000032' }, dim]}>
      <Pressable accessibilityLabel="Закрыть фильтр" onPress={onClose} style={StyleSheet.absoluteFill} />
    </Reanimated.View>
    <View pointerEvents={expanded || onExpand ? 'box-none' : 'none'} accessibilityElementsHidden={!expanded && !onExpand}
      importantForAccessibility={expanded || onExpand ? 'auto' : 'no-hide-descendants'} style={{ position: 'absolute', bottom: insets.bottom + 12, left: 12, right: 12,
      height: travel + filterButtonHeight, borderRadius: filterButtonHeight / 2, overflow: 'hidden' }}>
      <Reanimated.View pointerEvents="box-none" style={[{ backgroundColor: c.panel, borderRadius: filterButtonHeight / 2 }, motion]}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded }}
          onPress={() => {
            if (expanded) return onClose();
            onExpand?.();
          }}
          style={({ pressed }) => ({ ...filterStyles.button, backgroundColor: selected.length !== filterOptions.length ? c.soft : c.elevated, opacity: pressed ? .65 : 1 })}>
          <Ionicons name="options-outline" size={22} color={c.accent} />
          <Text style={{ fontWeight: '600', fontSize: 16, color: c.text }}>
            {selected.length !== filterOptions.length ? `Фильтр · ${selected.length}` : 'Фильтр'}
          </Text>
          <Reanimated.View style={[{ position: 'absolute', right: 16 }, arrow]}>
            <Ionicons name="chevron-up" size={20} color={c.muted} />
          </Reanimated.View>
        </Pressable>
        <View pointerEvents={expanded ? 'auto' : 'none'} accessibilityElementsHidden={!expanded}
          importantForAccessibility={expanded ? 'auto' : 'no-hide-descendants'}>
          {list}
          <Pressable accessibilityRole="button" onPress={() => onApply(draft)}
            style={({ pressed }) => [filterStyles.button, { marginTop: 12, backgroundColor: c.accent, opacity: pressed ? .8 : 1 }]}>
            <Ionicons name="checkmark-outline" size={22} color="#fff" />
            <Text style={{ fontSize: 16, fontWeight: '600', color: '#fff' }}>Применить</Text>
          </Pressable>
        </View>
      </Reanimated.View>
    </View>
  </>;
}

const filterStyles = StyleSheet.create({
  button: { height: filterButtonHeight, borderRadius: filterButtonHeight / 2, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 8 },
});

const emptyTickets: Ticket[] = [];
const feedbackTicketKey = (ticket: Ticket) => String(ticket.id);
const feedbackListStyle = { flex: 1 };
const emptyListStyle = { flexGrow: 1, justifyContent: 'center' as const };

const FeedbackListRow = React.memo(function FeedbackListRow({ ticket, dateNow, onOpen, onMenu }: {
  ticket: Ticket; dateNow: number; onOpen: (id: number) => void; onMenu: (id: number, anchor: HelpTicketMenuAnchor) => void;
}) {
  return <HelpTicketRow anchorLongPress onMenu={anchor => { if (anchor) onMenu(ticket.id, anchor); }} ticket={asHelpTicket(ticket)} dateNow={dateNow} diagnostics={false}
    hideMessagePreview={ticket.status === 'CLOSED' && ticket.lastMessage?.authorRole === 'SYSTEM' &&
      ticket.lastMessage.text === `Статус: ${statusLabels.CLOSED}`}
    badge={statusLabels[ticket.status]}
    leadingUser={{ id: ticket.assigneeId ?? ticket.ownerId, name: ticket.assigneeName || 'ИТ', avatarUrl: null }}
    onPress={() => onOpen(ticket.id)} />;
});

function FeedbackWorkspace({ userId, target, fromKanban }: { userId: number; target: number | null; fromKanban: boolean }) {
  const router = useRouter();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  const c = useHelpTheme();
  const api = useMemo(() => feedbackApi(userId), [userId]);
  const session = useFeedbackSession();
  const [scope, setScope] = useState<Scope>(() => session.canManage ? 'queue' : 'mine');
  const [statuses, setStatuses] = useState<FilterStatus[]>(() => [...filterOptions]);
  const [filterOpen, setFilterOpen] = useState(false);
  const [active, setActive] = useState<number | 'new' | null>(target);
  const [retainedId, setRetainedId] = useState<number | null>(null);
  const sceneId = active ?? (retainedId !== null && session.details.has(retainedId) ? retainedId : null);
  const listKey = scope + ':' + statuses.join(',');
  const snapshot = session.lists.get(listKey);
  const tickets = snapshot?.tickets ?? emptyTickets;
  const cursor = snapshot?.cursor ?? null;
  const canManage = session.canManage ?? false;
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);
  const error = failure?.key === listKey ? failure.message : '';
  const loading = !snapshot && statuses.length > 0;
  const [revision, setRevision] = useState(0);
  const [, updateList] = React.useReducer(value => value + 1, 0);
  const entry = useRef<HelpChatEntryHandle>(null);
  const leavingKanbanChat = useRef(false);
  const [settledId, setSettledId] = useState<typeof active>(null);
  const chatEntered = useCallback(() => setSettledId(active), [active]);
  const progress = useSharedValue(0);
  const [width, setWidth] = useState(0);
  const listMotion = useAppSceneUnderlayMotion(progress, active !== null, width);
  const inbox = scope === 'queue';
  const pending = useRef<{ refreshing: boolean; paging: boolean; pageVersion: number } | null>(null);

  const [previousTarget, setPreviousTarget] = useState(target);
  const [dateNow, setDateNow] = useState(Date.now);
  if (target !== previousTarget) {
    setPreviousTarget(target);
    if (target) {
      setFilterOpen(false);
      setActive(target);
    }
  }

  useEffect(() => subscribeDeletedFeedback(userId, () => updateList()), [userId]);

  const save = useCallback((next: FeedbackListSnapshot) => {
    const tickets = next.tickets.filter(ticket => !isFeedbackDeleted(userId, ticket.id));
    if (tickets.length !== next.tickets.length) next = { ...next, tickets };
    const previous = session.lists.get(listKey);
    if (previous !== next) {
      session.lists.set(listKey, next);
      if (statuses.length === filterOptions.length && session.canManage !== undefined) {
        void persistFeedbackList(userId, scope, next, session.canManage).catch(noop);
      }
      updateList();
    }
  }, [listKey, scope, session, statuses, userId]);

  useEffect(() => {
    if (!focused || active !== null || !statuses.length) return;
    const request = { refreshing: false, paging: false, pageVersion: 0 };
    pending.current = request;
    let serverAnswered = false;
    if (statuses.length === filterOptions.length && !session.lists.has(listKey)) {
      void readFeedbackList(userId, scope).then(saved => {
        if (!saved || serverAnswered || pending.current !== request || session.lists.has(listKey)) return;
        const firstLoad = session.canManage === undefined;
        session.lists.set(listKey, { ...saved, tickets: saved.tickets.filter(ticket => !isFeedbackDeleted(userId, ticket.id)) });
        setFailure(null);
        if (firstLoad) session.canManage = saved.canManage;
        if (firstLoad && saved.canManage && scope === 'mine') setScope('queue');
        updateList();
      }).catch(noop);
    }
    async function refresh() {
      if (request.refreshing || request.paging) return;
      request.refreshing = true;
      const pageVersion = request.pageVersion;
      try {
        const page = await api.list(scope, undefined, statuses);
        if (pending.current !== request || request.pageVersion !== pageVersion) return;
        serverAnswered = true;
        const previous = session.lists.get(listKey);
        const previousById = new Map(previous?.tickets.map(ticket => [ticket.id, ticket]));
        const firstIds = new Set(page.tickets.map(ticket => ticket.id));
        const first = page.tickets.map(ticket => {
          const known = previousById.get(ticket.id);
          return known && JSON.stringify(known) === JSON.stringify(ticket) ? known : ticket;
        });
        const keepTail = Boolean(previous?.paginated && page.nextCursor);
        const rows = keepTail && previous
          ? [...first, ...previous.tickets.filter(ticket => !firstIds.has(ticket.id))]
          : first;
        const nextCursor = keepTail && previous ? previous.cursor : page.nextCursor;
        const firstLoad = session.canManage === undefined;
        const managementChanged = session.canManage !== page.canManage;
        if (managementChanged && !page.canManage) setRetainedId(null);
        session.canManage = page.canManage;
        setFailure(null);
        const now = Date.now();
        setDateNow(then => {
          const beforeDate = new Date(then);
          const nowDate = new Date(now);
          const changed = rows.some(ticket => {
            const date = ticket.lastMessage?.createdAt ?? ticket.createdAt;
            return helpListDate(date, beforeDate) !== helpListDate(date, nowDate);
          });
          return changed ? now : then;
        });
        if (!previous || previous.cursor !== nextCursor || previous.paginated !== keepTail ||
            previous.tickets.length !== rows.length || rows.some((ticket, index) => ticket !== previous.tickets[index])) {
          save({ tickets: rows, cursor: nextCursor, paginated: keepTail });
        } else if (managementChanged) {
          updateList();
        }
        if (firstLoad && page.canManage) setScope('queue');
      } catch (error) {
        if (pending.current === request && request.pageVersion === pageVersion) {
          if (error instanceof HelpApiError && [401, 403].includes(error.status)) {
            serverAnswered = true;
            void clearFeedbackLists(userId).catch(noop);
            void clearCachedFeedbackHistory(userId).catch(noop);
            session.lists.clear();
            session.details.clear();
            session.canManage = undefined;
            if (scope === 'queue') setScope('mine');
            updateList();
          }
          if (!session.lists.has(listKey)) setFailure({ key: listKey, message: errorText(error) });
        }
      } finally {
        request.refreshing = false;
      }
    }
    void refresh();
    const timer = setInterval(() => void refresh(), 10000);
    const unsubscribe = subscribeFeedbackNotices(notice => {
      if (notice.recipientUserId === userId) void refresh();
    });
    return () => { pending.current = null; clearInterval(timer); unsubscribe(); };
  }, [active, api, focused, listKey, revision, save, scope, session, statuses, userId]);

  const loadMore = useCallback(async () => {
    const request = pending.current;
    if (!request || request.paging || !cursor) return;
    request.paging = true;
    request.pageVersion += 1;
    try {
      const page = await api.list(scope, cursor, statuses);
      if (pending.current !== request) return;
      const current = session.lists.get(listKey);
      if (!current) return;
      const seen = new Set(current.tickets.map(ticket => ticket.id));
      const added = page.tickets.filter(ticket => !seen.has(ticket.id));
      save({ tickets: added.length ? [...current.tickets, ...added] : current.tickets,
        cursor: page.nextCursor, paginated: true });
      setFailure(null);
    } catch (error) {
      if (pending.current === request) setFailure({ key: listKey, message: errorText(error) });
    } finally {
      request.paging = false;
    }
  }, [api, cursor, listKey, save, scope, session, statuses]);

  const back = useCallback(() => {
    if (fromKanban) {
      if (leavingKanbanChat.current) return true;
      leavingKanbanChat.current = true;
      Keyboard.dismiss();
      void (entry.current?.dismiss() ?? Promise.resolve(true)).then(finished => {
        if (!finished) {
          leavingKanbanChat.current = false;
          return;
        }
        if (router.canGoBack()) router.back();
        else router.replace('/services/kanban');
      });
      return true;
    }
    if (filterOpen && active === null) { setFilterOpen(false); return true; }
    if (active !== null) {
      Keyboard.dismiss();
      void (entry.current?.dismiss() ?? Promise.resolve(true)).then(finished => {
        if (!finished) return;
        setRetainedId(typeof active === 'number' ? active : null);
        setActive(null);
        if (target) router.setParams({ feedbackId: undefined, ticketId: undefined });
      });
    } else if (router.canGoBack()) router.back();
    else router.replace('/services');
    return true;
  }, [active, filterOpen, fromKanban, router, target]);

  useEffect(() => {
    if (!focused) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', back);
    return () => subscription.remove();
  }, [back, focused]);

  const markRead = useCallback((id: number) => {
    for (const [key, current] of session.lists) {
      if (!current.tickets.some(ticket => ticket.id === id && (ticket.unreadCount ?? Number(Boolean(ticket.unread))))) continue;
      session.lists.set(key, { ...current, tickets: current.tickets.map(ticket =>
        ticket.id === id ? { ...ticket, unreadCount: 0 } : ticket) });
      if (key === listKey) updateList();
    }
  }, [listKey, session]);

  const filtered = statuses.length !== filterOptions.length;
  const visible = useMemo(() => filtered ? tickets.filter(ticket =>
    statuses.includes(ticket.status === 'NEW' ? 'OPEN' : ticket.status)) : tickets, [filtered, statuses, tickets]);
  const [rowMenu, setRowMenu] = useState<{id:number; anchor:HelpTicketMenuAnchor} | null>(null);
  const openRowMenu = useCallback((id:number, anchor:HelpTicketMenuAnchor) => setRowMenu({id, anchor}), []);
  const menuTicket = rowMenu && visible.find(ticket => ticket.id === rowMenu.id);
  const actionPending = useRef(false);
  async function changeFromList(action: 'claim' | 'status' | 'reopen', status?: Status) {
    if (!menuTicket || actionPending.current) return;
    actionPending.current = true;
    setRowMenu(null);
    try {
      const page = await api.action(menuTicket.id, action, status);
      const result = mergeFeedbackDetail(session.details.get(menuTicket.id), page);
      session.details.set(menuTicket.id, result);
      void cacheFeedbackDetail(userId, page).catch(noop);
      setRetainedId(current => current === menuTicket.id ? null : current);
      for (const [key, list] of session.lists) {
        if (list.tickets.some(ticket => ticket.id === menuTicket.id)) {
          session.lists.set(key, {...list, tickets: list.tickets.map(ticket => ticket.id === menuTicket.id ? result.ticket : ticket)});
        }
      }
      setRevision(value => value + 1);
    } catch (error) {
      setFailure({key:listKey, message:errorText(error)});
    } finally {
      actionPending.current = false;
    }
  }
  const renderItem = useCallback(({ item }: { item: Ticket }) =>
    <FeedbackListRow ticket={item} dateNow={dateNow} onOpen={setActive} onMenu={openRowMenu} />, [dateNow, openRowMenu]);
  const footer = useMemo(() => cursor ? <Action label="Загрузить ещё" onPress={loadMore} /> : null, [cursor, loadMore]);
  const empty = useMemo(() => error ? null : loading ? <ActivityIndicator color={c.accent} /> :
    <HelpEmptyConversation content={{
      icon: <Ionicons name={inbox ? 'file-tray-outline' : 'chatbubbles-outline'} size={36} color="#fff" />,
      title: filtered ? 'Нет подходящих обращений' : 'Обращений пока нет',
      subtitle: filtered ? 'Выберите другие статусы или покажите все обращения.' :
        inbox ? 'Здесь появятся обращения сотрудников.' : 'Сообщите об ошибке или предложите улучшение.',
    }} />, [c.accent, error, filtered, inbox, loading]);

  const safe = { paddingTop: insets.top, paddingBottom: insets.bottom };
  if (fromKanban && target !== null) {
    return <HelpChatEntry ref={entry} ready onEntered={chatEntered} backgroundColor={c.background}>
      <HelpPhotoPortalProvider>
        <HelpKeyboardFrame enabled={focused && settledId === target} style={{ flex: 1, paddingTop: insets.top }} bottomInset={insets.bottom}>
          <FeedbackChat key={target} visible entrySettled={settledId === target} summary={tickets.find(ticket => ticket.id === target)}
            onBack={back} id={target} userId={userId} canManage={canManage}
            onCreated={setActive} onRead={markRead} />
        </HelpKeyboardFrame>
      </HelpPhotoPortalProvider>
    </HelpChatEntry>;
  }
  return <View style={{ flex: 1, overflow: 'hidden', backgroundColor: c.background }}
    onLayout={event => setWidth(event.nativeEvent.layout.width)}>
    <Reanimated.View style={[{ flex: 1 }, safe, listMotion]} pointerEvents={active === null ? 'auto' : 'none'}
      accessibilityElementsHidden={active !== null} importantForAccessibility={active === null ? 'auto' : 'no-hide-descendants'}>
      <HelpHeaderFrame onBack={back} reserveEyebrow eyebrow="Пожелания и ошибки"
        title={inbox ? 'Входящие' : 'Мои обращения'}
        trailing={canManage && <HelpIcon name={inbox ? 'person-outline' : 'file-tray-outline'}
          label={inbox ? 'Личные обращения' : 'Входящие'} onPress={() => {
            setFailure(null); setScope(inbox ? 'mine' : 'queue');
          }} />} />
      {!!error && <View style={{ paddingHorizontal: 12 }}>
        <Text accessibilityRole="alert" style={{ color: c.text }}>{error}</Text>
        <Action label="Повторить" onPress={() => { setFailure(null); setRevision(value => value + 1); }} />
      </View>}
      <FlatList key={listKey} style={feedbackListStyle} data={visible} keyExtractor={feedbackTicketKey}
        contentContainerStyle={!visible.length ? emptyListStyle : undefined}
        ListEmptyComponent={empty} ListFooterComponent={footer} renderItem={renderItem} />
      {inbox ? <View style={{ height: 72 }} /> : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 }}>
        <HelpIcon name="options-outline" size={23} active={filtered}
          label={filtered ? `Фильтр по статусам, выбрано ${statuses.length}` : 'Фильтр по статусам'}
          color={filtered ? c.accent : c.text} onPress={() => setFilterOpen(true)}
          style={{ width: filterButtonHeight, height: filterButtonHeight, borderRadius: filterButtonHeight / 2, backgroundColor: c.elevated }} />
        <View style={{ flex: 1 }}>
          <HelpPrimaryButton text="Новое обращение" onPress={() => setActive('new')} />
        </View>
      </View>}
      {focused && active === null && rowMenu && menuTicket && <FeedbackTicketMenu key={menuTicket.id} ticket={menuTicket}
        userId={userId} canManage={canManage} anchor={rowMenu.anchor} busy={actionPending.current}
        onClose={() => setRowMenu(null)} onAction={changeFromList} />}
      <StatusFilter selected={statuses}
        expanded={filterOpen && active === null} onExpand={inbox ? () => setFilterOpen(true) : undefined} onClose={() => setFilterOpen(false)}
        onApply={next => {
          setFilterOpen(false);
          if (next.length === statuses.length && next.every(value => statuses.includes(value))) return;
          setFailure(null); setStatuses(next);
        }} />
    </Reanimated.View>
    {sceneId !== null && <View style={StyleSheet.absoluteFill} pointerEvents={active !== null ? 'box-none' : 'none'}
      accessibilityElementsHidden={active === null} importantForAccessibility={active === null ? 'no-hide-descendants' : 'auto'}>
      <HelpChatEntry ref={entry} present={active !== null} progress={progress} initialWidth={width} ready onEntered={chatEntered} backgroundColor={c.background}>
        <HelpPhotoPortalProvider>
        <HelpKeyboardFrame enabled={focused && active !== null} style={{flex:1, paddingTop:insets.top}} bottomInset={insets.bottom}>
          <FeedbackChat key={sceneId} visible={active !== null} entrySettled={settledId === sceneId} summary={tickets.find(ticket => ticket.id === sceneId)} onBack={back} id={sceneId} userId={userId} canManage={canManage}
            onCreated={setActive} onRead={markRead} />
        </HelpKeyboardFrame>
        </HelpPhotoPortalProvider>
      </HelpChatEntry>
    </View>}
  </View>;
}

export default function FeedbackScreen() {
  const auth = useContext(AuthContext);
  const profile = auth?.isAuthenticated ? auth.profile : null;
  const { feedbackId, ticketId, from } = useLocalSearchParams<{ feedbackId?: string; ticketId?: string; from?: string }>();
  const parsed = Number(feedbackId ?? ticketId);
  const target = Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  return auth?.isAuthenticated && profile?.id ? <FeedbackWorkspace key={profile.id} userId={profile.id} target={target} fromKanban={target !== null && from === 'kanban'} /> : null;
}
