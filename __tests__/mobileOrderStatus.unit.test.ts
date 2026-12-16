import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import type { ClientOrder } from '../utils/clientOrdersService';
import { MobileOrderStatus } from '../src/features/clientOrders/components/MobileOrderStatus';
import { reviewFromError } from '../src/features/clientOrders/lib/draftReview';

jest.mock('react-native', () => {
  const React = require('react');
  const host = (name: string) => ({ children, ...props }: any) => React.createElement(name, props, children);
  return { Pressable: host('Pressable'), Text: host('Text'), View: host('View'), StyleSheet: { create: (styles: any) => styles, hairlineWidth: 1 } };
});
jest.mock('react-native-paper', () => ({
  Menu: ({ anchor, children, ...props }: any) => require('react').createElement('Menu', props, anchor, props.visible ? children : null),
}));
jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: 'Icon' }));
jest.mock('../context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));

const callbacks = { onOpen: jest.fn(), onClose: jest.fn() };
let tree: TestRenderer.ReactTestRenderer;

const serverOrder = (patch: Partial<ClientOrder> = {}) => ({
  guid: 'order', revision: 1, status: 'QUEUED', syncState: 'QUEUED', ...patch,
} as ClientOrder);
const render = (order: ClientOrder | null, visible = true, online = true) => React.createElement(MobileOrderStatus, {
  order, visible, online, ...callbacks,
});
const button = () => tree.root.findAllByType('Pressable' as any)[0];
const popup = () => tree.root.findAllByType('Pressable' as any)[1];
const popupLabels = () => popup().findAllByType('Text' as any).map(node => node.props.children);
const anchorIcon = () => button().findByType('Icon' as any).props.name;

afterEach(() => { act(() => tree?.unmount()); jest.clearAllMocks(); });

test('shows only the queue status and known position, and updates the open popup after posting', () => {
  act(() => { tree = TestRenderer.create(render(serverOrder({
    queuePosition: 3, queuedAt: '2026-12-13T16:16:00Z', exportAttempts: 2, lastExportError: 'HTTP 500 internal_error', shipmentProhibited: true,
  }))); });
  expect(anchorIcon()).toBe('clock-outline');
  expect(button().props.accessibilityLabel).toBe('Статус документа: В очереди на отправку в 1С. Позиция 3');
  expect(popupLabels()).toEqual(['В очереди на отправку в 1С', 'Позиция 3']);
  act(() => popup().props.onPress());
  expect(callbacks.onClose).toHaveBeenCalledTimes(1);

  act(() => tree.update(render(serverOrder({
    number1c: 'ЛП-10', status: 'SENT_TO_1C', syncState: 'SYNCED', isPostedIn1c: true, queuePosition: 3,
    readState: { source: 'local', checkedAt: null, stale: true, refreshPending: true, verificationRequired: true },
  }))));
  expect(anchorIcon()).toBe('check-circle');
  expect(button().findAllByType('Text' as any)).toHaveLength(0);
  expect(popupLabels()).toEqual(['Проведён в 1С']);
});

test('distinguishes an offline queue, an uncertain handoff, and an accepted receipt', () => {
  const local = { ...serverOrder(), origin: 'device' as const, offlineDraftStatus: 'READY_TO_SEND' };
  act(() => { tree = TestRenderer.create(render(local, true, false)); });
  expect(popupLabels()).toEqual(['В очереди на устройстве', 'Отправится, когда появится связь']);

  const sending = { ...local, offlineDraftStatus: 'SENDING' };
  act(() => tree.update(render(sending)));
  expect(popupLabels()).toEqual(['Проверяется приём заказа']);
  const accepted = { ...sending, inboxReceipt: { accepted: true } };
  act(() => tree.update(render(accepted)));
  expect(popupLabels()).toEqual(['Заказ принят сервером']);
});

test('shows pending amendments and does not infer posting without explicit confirmation', () => {
  act(() => { tree = TestRenderer.create(render(serverOrder({ number1c: 'ЛП-10', isPostedIn1c: true }))); });
  expect(popupLabels()).toEqual(['Изменения в очереди']);
  act(() => tree.update(render(serverOrder({
    number1c: 'ЛП-10', status: 'SENT_TO_1C', syncState: 'SYNCED', isPostedIn1c: false,
  }))));
  expect(popupLabels()).toEqual(['Создан в 1С']);
  act(() => tree.update(render(serverOrder({
    number1c: 'ЛП-10', status: 'SENT_TO_1C', syncState: 'SYNCED', isPostedIn1c: false, last1cError: 'Ошибка проведения 1С',
  }))));
  expect(popupLabels()).toEqual(['Ошибка проведения']);
});

test('distinguishes a rejected local amendment from a failed posting, including existing drafts', () => {
  const review = reviewFromError({
    backendErrorCode: 'ORDER_CONTENT_CONFLICT',
    errorDetails: { kind: 'ORDER_CONTENT_CONFLICT', internal: 'technical data' },
  });
  expect(review).toMatchObject({ code: 'ORDER_CONTENT_CONFLICT' });
  expect(review?.details).toBeUndefined();
  const local = { ...serverOrder(), origin: 'device', offlineDraftStatus: 'NEEDS_EDIT' };
  act(() => { tree = TestRenderer.create(render({ ...local, draftReview: review })); });
  expect(popupLabels()).toEqual(['Изменения не отправлены', 'Версия заказа изменилась']);

  act(() => tree.update(render({
    ...local, lastExportError: 'Заказ уже изменился. Откройте актуальную версию и согласуйте изменения; ваши правки не отправлены.',
  })));
  expect(popupLabels()).toEqual(['Изменения не отправлены', 'Версия заказа изменилась']);

  act(() => tree.update(render({ ...local, lastExportError: 'Укажите адрес доставки' })));
  expect(popupLabels()).toEqual(['Требует исправления']);
});
