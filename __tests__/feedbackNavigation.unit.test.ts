import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { BackHandler, StyleSheet, Text } from 'react-native';
import { AuthContext } from '../context/AuthContext';
import FeedbackScreen from '../src/features/feedback/FeedbackScreen';
import { FeedbackSessionProvider, purgeDeletedFeedback } from '../src/features/feedback/feedbackSession';
import type { Detail, Ticket } from '../src/features/feedback/feedbackApi';
import { readDraft, writeDraft } from '../src/features/feedback/feedbackStorage';
import { feedbackRequest, uploadHelpFiles } from '../src/features/help/helpApi';
import { helpClientId } from '../src/features/help/helpStorage';
import { readFeedbackList } from '../src/features/feedback/feedbackListDisk';
import { readCachedFeedbackDetail } from '../src/features/feedback/feedbackHistoryCache';

jest.mock('../src/features/feedback/feedbackListDisk', () => ({
  readFeedbackList: jest.fn(async () => null), persistFeedbackList: async () => {}, clearFeedbackLists: async () => {},
}));
jest.mock('../src/features/feedback/feedbackHistoryCache', () => ({
  readCachedFeedbackDetail: jest.fn(async () => undefined), cacheFeedbackDetail: async () => {}, clearCachedFeedbackHistory: async () => {},
}));

jest.mock('../context/AuthContext', () => ({ AuthContext: require('react').createContext(null) }));
const mockRoute = { params: {}, canGoBack: jest.fn(() => true), back: jest.fn(), replace: jest.fn(), dismissTo: jest.fn(), setParams: jest.fn() };
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockRoute.params,
  useRouter: () => mockRoute,
}));
jest.mock('expo-router/react-navigation', () => ({ useIsFocused: () => true }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: require('react-native').View },
  useSharedValue: (value: number) => require('react').useRef({ value }).current,
  useAnimatedStyle: (style: () => unknown) => style(),
  withTiming: (value: number) => value,
  Easing: { bezier: () => undefined, out: () => undefined },
}));
jest.mock('../components/Navigation/AppSceneTransition', () => ({ useAppSceneUnderlayMotion: () => null }));
jest.mock('../src/shared/network/useServerStatus', () => ({ useServerStatus: () => ({ isReachable: true }) }));
jest.mock('../src/features/help/helpApi', () => ({
  feedbackRequest: jest.fn(),
  uploadHelpFiles: jest.fn(),
  HelpApiError: class extends Error { status: number; constructor(message: string, code: number) { super(message); this.status = code; } },
}));
jest.mock('../src/features/help/helpTheme', () => ({ useHelpTheme: () => ({}), useHelpReducedMotion: () => true }));
jest.mock('../src/features/help/helpActivity', () => ({ publishHelpActivity: () => () => {} }));
jest.mock('../src/features/help/helpAttachmentDrafts', () => ({
  holdHelpAttachmentFiles: () => () => {},
  saveHelpAttachmentDraft: async (_user: number, _key: string, files: unknown[]) => files,
}));
jest.mock('../src/features/help/helpStorage', () => ({ helpClientId: jest.fn() }));
jest.mock('../src/features/help/helpClientContextRuntime', () => ({
  captureHelpClientContext: () => ({ app: {} }),
}));
jest.mock('../src/features/help/helpDiagnostics', () => ({ helpDevRef: jest.fn() }));
jest.mock('../src/features/help/HelpAudioPlayback', () => ({
  HelpAudioPlaybackProvider: ({ children }: { children: React.ReactNode }) => children,
  useHelpAudioController: () => ({}),
}));
jest.mock('../src/features/help/components/HelpChatEntry', () => ({ HelpChatEntry: 'ChatEntry' }));
jest.mock('../src/features/help/components/HelpTimeline', () => ({ HelpTimeline: 'Timeline' }));
jest.mock('../src/features/help/components/HelpChatHeader', () => ({ HelpChatHeader: 'ChatHeader' }));
jest.mock('../src/features/help/components/HelpHeaderFrame', () => ({ HelpHeaderFrame: 'ListHeader' }));
jest.mock('../src/features/help/components/HelpComposer', () => ({ HelpComposer: 'Composer' }));
jest.mock('../src/features/help/components/HelpEmptyConversation', () => ({ HelpEmptyConversation: 'EmptyConversation' }));
jest.mock('../src/features/help/components/HelpMessageBubble', () => ({}));
jest.mock('../src/features/help/components/HelpMedia', () => ({}));
jest.mock('../src/features/help/components/HelpAssistantAvatar', () => ({ HelpAssistantAvatar: 'AssistantAvatar' }));
jest.mock('../src/features/help/components/HelpPrimitives', () => ({
  HelpAvatar: 'Avatar', HelpIcon: 'Icon', HelpPrimaryButton: 'PrimaryButton',
}));
jest.mock('../src/features/clientOrders/components/OrderDocumentSegmentedTrack', () => ({}));
jest.mock('../src/features/feedback/feedbackStorage', () => ({
  ...jest.requireActual('../src/features/feedback/feedbackStorage'),
  readDraft: jest.fn(async () => ({ category: null, text: '' })),
  writeDraft: jest.fn(async () => {}),
  readFiles: async () => [],
  readPending: async () => null,
}));

const stamp = '2026-11-07T09:00:00Z';
const ticket: Ticket = {
  id: 42, ownerId: 7, assigneeId: 9, assigneeName: 'ИТ', category: 'BUG',
  subject: 'Печать накладной', status: 'IN_PROGRESS', createdAt: stamp, updatedAt: stamp,
};
const detail: Detail = {
  ticket, canManage: false, nextBeforeId: null,
  messages: [{ id: 11, ticketId: 42, authorId: 7, authorName: 'Сотрудник', authorRole: 'OWNER',
    text: 'Ошибка при печати', createdAt: stamp, attachments: [] }],
};
const page = { tickets: [ticket], canManage: false, nextCursor: null };

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(complete => { resolve = complete; });
  return { promise, resolve };
}

const auth = { isAuthenticated: true, profile: { id: 7 } } as React.ContextType<typeof AuthContext>;
let view: TestRenderer.ReactTestRenderer;
const host = (type: string) => view.root.findByType(type as React.ElementType);
const row = () => view.root.findAll(node => node.props.testID === 'help-ticket-row-42' &&
  typeof node.props.style === 'function')[0];

function screen(visible = true) {
  return React.createElement(AuthContext.Provider, { value: auth },
    React.createElement(FeedbackSessionProvider, null, visible ? React.createElement(FeedbackScreen) : null));
}

beforeEach(() => {
  jest.useFakeTimers();
  mockRoute.params = {};
  mockRoute.canGoBack.mockReturnValue(true);
  mockRoute.back.mockClear();
  mockRoute.replace.mockClear();
  mockRoute.dismissTo.mockClear();
  mockRoute.setParams.mockClear();
  jest.mocked(feedbackRequest).mockReset();
});
afterEach(async () => {
  if (view) await act(async () => view.unmount());
  jest.useRealTimers();
});

test('pressing a row starts the transition with its title before history arrives', async () => {
  const history = deferred<Detail>();
  jest.mocked(feedbackRequest).mockResolvedValueOnce(page).mockReturnValueOnce(history.promise);
  await act(async () => { view = TestRenderer.create(screen()); });
  await act(async () => row().props.onPress());
  expect(host('ChatEntry').props.ready).toBe(true);
  expect(host('ChatHeader').props.title).toBe(ticket.subject);
  expect(host('Timeline').props.loading).toBe(true);
  expect(feedbackRequest).toHaveBeenLastCalledWith(7, '/tickets/42');
  await act(async () => history.resolve(detail));
  expect(host('Timeline').props.loading).toBe(false);
});

test('reopening a fresh chat uses the local history before the next background refresh', async () => {
  const refresh = deferred<Detail>();
  jest.mocked(feedbackRequest)
    .mockResolvedValueOnce(page).mockResolvedValueOnce(detail)
    .mockResolvedValueOnce(page).mockReturnValueOnce(refresh.promise);
  await act(async () => { view = TestRenderer.create(screen()); });
  await act(async () => row().props.onPress());
  await act(async () => jest.advanceTimersByTime(1));
  const originalTimeline = host('Timeline');
  await act(async () => host('ChatHeader').props.onBack());
  expect(host('Timeline')).toBe(originalTimeline);
  expect(host('Timeline').props.active).toBe(false);
  await act(async () => row().props.onPress());
  await act(async () => jest.advanceTimersByTime(1));

  expect(host('Timeline')).toBe(originalTimeline);
  expect(host('Timeline').props.active).toBe(true);
  expect(jest.mocked(feedbackRequest).mock.calls.filter(([, path]) => path === '/tickets/42')).toHaveLength(1);
  expect(host('Timeline').props.loading).toBe(false);
  expect(host('Timeline').props.messages).toEqual([expect.objectContaining({ text: 'Ошибка при печати' })]);
  await act(async () => jest.advanceTimersByTime(6000));
  expect(feedbackRequest).toHaveBeenLastCalledWith(7, '/tickets/42');
  await act(async () => refresh.resolve({ ...detail, messages: [
    ...detail.messages, { ...detail.messages[0], id: 12, text: 'Печать восстановлена' },
  ] }));
  expect(host('Timeline').props.messages).toEqual(expect.arrayContaining([
    expect.objectContaining({ text: 'Печать восстановлена' }),
  ]));
});

test('reentering the service keeps the known list visible during a pending refresh', async () => {
  const refresh = deferred<typeof page>();
  jest.mocked(feedbackRequest).mockResolvedValueOnce(page).mockReturnValueOnce(refresh.promise);
  await act(async () => { view = TestRenderer.create(screen()); });
  expect(row()).toBeDefined();
  await act(async () => view.update(screen(false)));
  await act(async () => view.update(screen()));

  expect(feedbackRequest).toHaveBeenCalledTimes(2);
  expect(row()).toBeDefined();
  await act(async () => refresh.resolve({ ...page, tickets: [] }));
  expect(row()).toBeUndefined();
});

test('a feedback row layers its status over the avatar and exposes it to accessibility', async () => {
  jest.mocked(feedbackRequest).mockResolvedValueOnce(page);
  await act(async () => { view = TestRenderer.create(screen()); });

  const badge = row().findAllByType(Text).find(node => node.props.children === 'В работе');
  const avatar = row().findByType('Avatar' as React.ElementType);
  expect(badge).toBeDefined();
  expect(row().props.accessibilityLabel).toContain('В работе');
  let overlay = badge?.parent;
  while (overlay && StyleSheet.flatten(overlay.props.style)?.position !== 'absolute') overlay = overlay.parent;
  expect(overlay).toBeTruthy();
  const overlayStyle = StyleSheet.flatten(overlay?.props.style);
  expect(overlayStyle.zIndex).toBeGreaterThan(0);
  expect(overlayStyle.bottom).toBeLessThanOrEqual(0);
  while (overlay?.parent && overlay.parent.props.style === overlay.props.style) overlay = overlay.parent;
  expect(overlay?.parent?.findAll(node => node === avatar)).toHaveLength(1);
});

test('reentering with saved pages keeps the older rows and their cursor', async () => {
  const firstPage = { ...page, nextCursor: 'first' };
  const secondTicket = { ...ticket, id: 41, subject: 'Вторая страница' };
  const refresh = deferred<typeof firstPage>();
  jest.mocked(feedbackRequest)
    .mockResolvedValueOnce(firstPage)
    .mockResolvedValueOnce({ ...page, tickets: [secondTicket], nextCursor: 'second' })
    .mockReturnValueOnce(refresh.promise)
    .mockResolvedValueOnce({ ...page, tickets: [] });
  await act(async () => { view = TestRenderer.create(screen()); });

  const loadMore = () => view.root.findAll(node => node.props.accessibilityRole === 'button' && typeof node.props.onPress === 'function' &&
    node.findAllByType(Text).some(text => text.props.children === 'Загрузить ещё')).at(-1);
  await act(async () => loadMore()?.props.onPress());
  await act(async () => view.update(screen(false)));
  await act(async () => view.update(screen()));
  const secondRow = () => view.root.findAll(node => node.props.testID === 'help-ticket-row-41');
  expect(secondRow()).not.toHaveLength(0);
  await act(async () => refresh.resolve(firstPage));
  expect(secondRow()).not.toHaveLength(0);

  await act(async () => loadMore()?.props.onPress());
  expect(feedbackRequest).toHaveBeenLastCalledWith(7, expect.stringContaining('cursor=second'));
});

test('signing out clears the cached list for the next login with the same account', async () => {
  const refresh = deferred<typeof page>();
  jest.mocked(feedbackRequest).mockResolvedValueOnce(page).mockReturnValueOnce(refresh.promise);
  await act(async () => { view = TestRenderer.create(screen()); });
  expect(row()).toBeDefined();
  await act(async () => view.update(React.createElement(AuthContext.Provider, {
    value: { ...auth!, isAuthenticated: false },
  }, React.createElement(FeedbackSessionProvider, null, React.createElement(FeedbackScreen)))));
  await act(async () => view.update(screen()));
  expect(row()).toBeUndefined();
  await act(async () => refresh.resolve(page));
  expect(row()).toBeDefined();
});

test('the composer accepts burst edits while its saved draft loads', async () => {
  const saved = deferred<Awaited<ReturnType<typeof readDraft>>>();
  const firstWrite = deferred<void>();
  jest.mocked(readDraft).mockReturnValueOnce(saved.promise);
  jest.mocked(writeDraft).mockReturnValueOnce(firstWrite.promise);
  jest.mocked(feedbackRequest).mockResolvedValueOnce(page).mockResolvedValueOnce(detail);
  await act(async () => { view = TestRenderer.create(screen()); });
  await act(async () => row().props.onPress());
  expect(host('Composer').props.disabled).toBe(false);
  await act(async () => host('Composer').props.onChange('Первое'));
  await act(async () => host('Composer').props.onChange('Последнее'));
  await act(async () => saved.resolve({ category: null, text: 'Сохранено' }));
  expect(host('Composer').props.value).toBe('Последнее');
  await act(async () => firstWrite.resolve());
  expect(host('Composer').props.value).toBe('Сохранено\n\nПоследнее');
});

test('a cold service session can open a saved conversation before the network answers', async () => {
  jest.mocked(readFeedbackList).mockResolvedValueOnce({ tickets: [ticket], canManage: false, cursor: null, paginated: false });
  jest.mocked(readCachedFeedbackDetail).mockResolvedValueOnce(detail);
  jest.mocked(feedbackRequest).mockReturnValue(new Promise(() => {}));
  await act(async () => { view = TestRenderer.create(screen()); });
  expect(row()).toBeDefined();
  await act(async () => row().props.onPress());
  expect(host('Timeline').props.loading).toBe(false);
  expect(host('Timeline').props.messages[0].text).toBe('Ошибка при печати');
  expect(host('Composer').props.disabled).toBeFalsy();
});

describe('feedback dropdown actions', () => {
  const menu = (userId: number, canManage: boolean, selected: Ticket = ticket) => {
    const { FeedbackTicketMenu } = require('../src/features/feedback/FeedbackTicketMenu');
    const action = jest.fn();
    return { action, element: React.createElement(FeedbackTicketMenu, { ticket: selected, userId, canManage,
      anchor: {x: 100, y: 40}, busy: false, onClose: jest.fn(), onAction: action }) };
  };
  test.each([[7, false, true, false], [9, true, false, true], [12, true, false, false]] as const)(
    'actions respect owner and assignment for user %s', async (userId, canManage, close, edit) => {
      const { action, element } = menu(userId, canManage);
      await act(async () => { view = TestRenderer.create(element); });
      const items = (label:string) => view.root.findAll(n => n.props.label === label && typeof n.props.onPress === 'function');
      expect(items('Описание обращения').length).toBeGreaterThan(0);
      expect(Boolean(items('Закрыть обращение').length)).toBe(close);
      expect(Boolean(items('Изменить статус').length)).toBe(edit);
      if (close) {
        await act(async () => items('Закрыть обращение')[0].props.onPress());
        expect(action).toHaveBeenCalledWith('status', 'CLOSED');
      }
      if (edit) {
        await act(async () => items('Изменить статус')[0].props.onPress());
        await act(async () => items('Нужно уточнение')[0].props.onPress());
        expect(action).toHaveBeenCalledWith('status', 'NEEDS_INFO');
      }
    });
});

test('holding a feedback row opens its actions without entering the chat', async () => {
  jest.mocked(feedbackRequest).mockResolvedValueOnce(page);
  await act(async () => { view = TestRenderer.create(screen()); });
  expect(view.root.findAllByProps({testID:'feedback-actions-42'})).toHaveLength(0);
  await act(async () => row().props.onLongPress({nativeEvent:{pageX:100, pageY:180}}));
  expect(view.root.findAllByProps({testID:'feedback-ticket-menu'}).length).toBeGreaterThan(0);
  expect(view.root.findAllByType('ChatEntry' as React.ElementType)).toHaveLength(0);
});

test('a closed row shows its avatar badge without a lock or closing event preview', async () => {
  const closed = {...ticket, status:'CLOSED', lastMessage:{...detail.messages[0], authorRole:'SYSTEM', text:'Статус: Закрыто'}};
  jest.mocked(feedbackRequest).mockResolvedValueOnce({...page, tickets:[closed]});
  await act(async () => { view = TestRenderer.create(screen()); });
  expect(row().findAllByProps({name:'lock-closed-outline'})).toHaveLength(0);
  const labels = row().findAllByType(Text).map(node => node.props.children);
  expect(labels).toContain('Закрыто');
  expect(labels).not.toContain('Статус: Закрыто');
});


test('opening from Kanban reads the original feedback chat and returns to the board', async () => {
  mockRoute.params = { feedbackId: '42', from: 'kanban' };
  jest.mocked(feedbackRequest).mockResolvedValue(detail);
  await act(async () => { view = TestRenderer.create(screen()); });
  expect(view!.root.findAllByType('ListHeader' as any)).toHaveLength(0);
  expect(host('ChatEntry').props.ready).toBe(true);
  expect(host('Timeline').props.entrySettled).toBe(false);
  await act(async () => host('ChatEntry').props.onEntered());
  expect(host('Timeline').props.entrySettled).toBe(true);
  expect(feedbackRequest).toHaveBeenCalledWith(7, '/tickets/42');
  expect(host('ChatHeader').props.number).toBe(42);
  await act(async () => host('ChatHeader').props.onBack());
  expect(mockRoute.dismissTo).toHaveBeenCalledTimes(1);
  expect(mockRoute.dismissTo).toHaveBeenCalledWith('/services/kanban');
  expect(mockRoute.back).not.toHaveBeenCalled();
});

test.each(['42', 'new'])('Android hardware back from Kanban chat %s restores the board when there is no history', async feedbackId => {
  mockRoute.params = { feedbackId, from: 'kanban' };
  mockRoute.canGoBack.mockReturnValue(false);
  jest.mocked(feedbackRequest).mockResolvedValue(detail);
  let handleBack: (() => boolean | null | undefined) | undefined;
  const listener = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, handler) => {
    handleBack = handler;
    return { remove: jest.fn() };
  });
  try {
    await act(async () => { view = TestRenderer.create(screen()); });
    await act(async () => { expect(handleBack?.()).toBe(true); });
    expect(mockRoute.dismissTo).toHaveBeenCalledWith('/services/kanban');
  } finally {
    listener.mockRestore();
  }
});

test('confirmed Kanban deletion removes an already open chat and rejects stale cached details', async () => {
  mockRoute.params = { feedbackId: '42', from: 'kanban' };
  jest.mocked(feedbackRequest).mockResolvedValue(detail);
  await act(async () => { view = TestRenderer.create(screen()); });
  expect(host('Timeline').props.messages).toHaveLength(1);
  await act(async () => purgeDeletedFeedback(7, 42));
  expect(host('Timeline').props.messages).toHaveLength(0);
  await act(async () => { view.unmount(); view = TestRenderer.create(screen()); });
  expect(host('Timeline').props.messages).toHaveLength(0);
});

test('a new Kanban chat saves an isolated suggestion, retries the same submission and continues the created conversation', async () => {
  mockRoute.params = { feedbackId: 'new', from: 'kanban' };
  jest.mocked(helpClientId).mockReturnValueOnce('ticket-id').mockReturnValueOnce('message-id');
  const suggestion: Detail = {
    ...detail,
    messages: detail.messages.map(message => ({ ...message, ticketId: 43 })),
    ticket: { ...ticket, id: 43, subject: 'Улучшение', category: 'SUGGESTION' },
  };
  const create = deferred<Detail>();
  jest.mocked(feedbackRequest).mockImplementation(async (_user, path, method) => {
    if (path === '/tickets' && method === 'POST') {
      if (jest.mocked(feedbackRequest).mock.calls.length === 1) throw new Error('Соединение потеряно');
      return create.promise;
    }
    return suggestion as never;
  });
  const image = { uri: 'file://image.png', name: 'image.png', mimeType: 'image/png' };
  const voice = { uri: 'file://voice.m4a', name: 'voice.m4a', mimeType: 'audio/mp4' };
  jest.mocked(uploadHelpFiles).mockResolvedValue([{ id: 11 }, { id: 12 }] as never);
  await act(async () => { view = TestRenderer.create(screen()); });
  expect(feedbackRequest).not.toHaveBeenCalled();
  expect(readDraft).toHaveBeenLastCalledWith(7, 'kanban-new');
  expect(view.root.findAllByType('ListHeader' as React.ElementType)).toHaveLength(0);
  expect(host('Composer').props.voiceDraftKey).toBe('feedback:7:kanban-new');
  expect(host('Composer').props.disableVoice).toBe(false);
  await act(async () => host('ChatEntry').props.onEntered());
  await act(async () => host('Composer').props.onChange('Улучшение\nПодробности'));
  const composer = host('Composer').props;
  await act(async () => {
    void composer.onSend(voice, [image]);
    expect(await composer.onSend(voice, [image])).toBe(false);
    composer.onChange('Следующее сообщение');
  });
  expect(uploadHelpFiles).toHaveBeenCalledTimes(1);
  expect(feedbackRequest).toHaveBeenCalledTimes(1);
  const payload = {
    clientTicketId: 'ticket-id', clientMessageId: 'message-id', category: 'SUGGESTION',
    subject: 'Улучшение', text: 'Улучшение\nПодробности', attachmentIds: [11, 12],
  };
  expect(feedbackRequest).toHaveBeenLastCalledWith(7, '/tickets', 'POST', expect.objectContaining(payload));
  const retry = view.root.findAllByProps({ label: 'Повторить отправку' })
    .find(node => typeof node.props.onPress === 'function');
  expect(retry).toBeDefined();
  await act(async () => retry?.props.onPress());
  expect(feedbackRequest).toHaveBeenLastCalledWith(7, '/tickets', 'POST', expect.objectContaining(payload));
  expect(uploadHelpFiles).toHaveBeenCalledTimes(1);
  await act(async () => create.resolve(suggestion));

  expect(mockRoute.setParams).toHaveBeenCalledWith({ feedbackId: '43' });
  mockRoute.params = { feedbackId: '43', from: 'kanban' };
  await act(async () => view.update(screen()));
  expect(host('ChatHeader').props.number).toBe(43);
  expect(host('Timeline').props.entrySettled).toBe(true);
  expect(host('Composer').props.value).toBe('');
  await act(async () => host('Composer').props.onChange('Следующее сообщение'));
  await act(async () => host('Composer').props.onSend());
  expect(feedbackRequest).toHaveBeenCalledWith(7, '/tickets/43/messages', 'POST',
    expect.objectContaining({ text: 'Следующее сообщение' }));
  await act(async () => host('ChatHeader').props.onBack());
  expect(mockRoute.dismissTo).toHaveBeenCalledWith('/services/kanban');
});
