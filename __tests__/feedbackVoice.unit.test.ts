import { asHelpMessage, feedbackApi } from '../src/features/feedback/feedbackApi';
import { feedbackRequest, loadHelpMedia, uploadHelpFiles } from '../src/features/help/helpApi';

jest.mock('../src/features/help/helpApi', () => ({
  feedbackRequest: jest.fn(),
  loadHelpMedia: jest.fn(),
  uploadHelpFiles: jest.fn(),
}));

const voice = {
  id: 'recording', kind: 'AUDIO' as const, mimeType: 'audio/webm', size: 1024,
  url: '/feedback/attachments/recording',
};

test('feedback voice keeps its audio kind while older screenshots stay displayable', () => {
  const message = asHelpMessage({
    id: 1, ticketId: 2, authorId: 3, authorName: 'Автор',
    authorRole: 'OWNER', text: '', createdAt: '2026-12-17T00:00:00Z',
    attachments: [voice, { id: 'photo', mimeType: 'image/png', size: 256, url: '/feedback/attachments/photo' }],
  });
  expect(message.attachments).toEqual([
    { ...voice, name: 'Голосовое сообщение' },
    { id: 'photo', kind: 'IMAGE', mimeType: 'image/png', size: 256, url: '/feedback/attachments/photo', name: 'Скриншот' },
  ]);
});

test('feedback voice uses feedback endpoints with the account and playback cancellation', () => {
  const api = feedbackApi(3);
  const file = { uri: 'file:///recording.m4a', name: 'recording.m4a', mimeType: 'audio/mp4' };
  const attachment = { ...voice, name: 'Голосовое сообщение' };
  const options = { signal: new AbortController().signal, onProgress: jest.fn() };
  const submission = { clientMessageId: 'stable-id', text: '', attachmentIds: [voice.id] };

  api.upload([file]);
  api.send(2, submission);
  api.resolve(attachment, options);

  expect(uploadHelpFiles).toHaveBeenCalledWith([file], 3, undefined, 'feedback');
  expect(feedbackRequest).toHaveBeenCalledWith(3, '/tickets/2/messages', 'POST', submission);
  expect(loadHelpMedia).toHaveBeenCalledWith(attachment, 3, options, 'feedback');
});

test.each([
  ['Статус: Закрыто', 'закрыл обращение'],
  ['Обращение открыто повторно', 'снова открыл обращение'],
  ['Специалист взял обращение в работу', 'взял обращение в работу'],
  ['Статус: Запланировано', 'изменил статус на «Запланировано»'],
])('attributes the feedback event %s to its actual author', (text, action) => {
  const message = {id:1, ticketId:2, authorId:3, authorName:'Иван Петров', text, createdAt:'', attachments:[]};
  expect(asHelpMessage({...message, authorRole:'SYSTEM'}).text).toBe(`Пользователь Иван Петров ${action}`);
  expect(asHelpMessage({...message, authorRole:'OWNER'}).text).toBe(text);
});
