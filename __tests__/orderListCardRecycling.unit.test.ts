import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import type { ClientOrder } from '../utils/clientOrdersService';
import { OrderProfitBadge } from '../src/features/clientOrders/components/OrderProfitBadge';
import { OrderListCard } from '../src/features/clientOrders/screen/mobile/OrderListCard';
import { AppConversationListRow } from '../components/ui/AppConversationListRow';
import ContextMenu from '../components/ui/ContextMenu';

jest.mock('../utils/clientOrdersService', () => ({}));
jest.mock('../src/features/help/helpTheme', () => ({ useHelpReducedMotion: () => false }));
jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: 'Icon' }));
jest.mock('../components/ui/ContextMenu', () => ({ __esModule: true, default: jest.fn(() => null) }));

test('recycled order cells retain the row, create menus on demand and discard the previous target', async () => {
  const onContextAction = jest.fn();
  const row = (guid: string, disabled = false) => React.createElement(OrderListCard, {
    order: { guid, status: 'DRAFT', currency: 'RUB', totalAmount: 0 } as ClientOrder,
    onContextAction, disabled,
  });
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(row('order-a')); });
  const current = () => tree.root.findByType(AppConversationListRow);
  const open = () => current().props.onLongPress({ nativeEvent: { pageX: 10, pageY: 20 } });
  try {
    const initial = current();
    for (let i = 0; i < 20; i++) await act(async () => { tree.update(row(`row-${i}`)); });
    expect(ContextMenu).toHaveBeenCalledTimes(0);
    expect(current() === initial).toBe(true);
    await act(async () => open());
    expect(tree.root.findByType(ContextMenu).props.visible).toBe(true);
    await act(async () => { tree.update(row('order-b')); });
    expect(tree.root.findAllByType(ContextMenu)).toHaveLength(0);
    await act(async () => open());
    const menu = tree.root.findByType(ContextMenu);
    act(() => menu.props.items.find((item: { key: string }) => item.key === 'copy').onSelect());
    expect(onContextAction).toHaveBeenCalledWith(expect.objectContaining({ guid: 'order-b' }), 'copy');
    await act(async () => { tree.update(row('order-b', true)); });
    expect(tree.root.findAllByType(ContextMenu)).toHaveLength(0);
    expect(current().props.onLongPress).toBeUndefined();
  } finally { await act(async () => tree.unmount()); }
});

test('changing order layout preserves the document, accessible details and press target', async () => {
  const order = { guid: 'same', status: 'DRAFT', currency: 'RUB', totalAmount: 1250, profitAvailable: true, profit: 250, profitBasisAmount: 1250,
    deliveryDate: '2026-12-14', counterparty: { name: 'Клиент' } } as ClientOrder;
  const onPressOrder = jest.fn();
  const row = (wide: boolean) => React.createElement(OrderListCard, { order, wide, onPressOrder });
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(row(false)); });
  try {
    const current = () => tree.root.findByType(AppConversationListRow);
    const initial = current();
    const label = initial.props.accessibilityLabel;
    const badge = () => tree.root.findByType(OrderProfitBadge).props;
    const phoneBadge = badge();
    expect(phoneBadge.figure.markupText).toBeTruthy();
    for (const wide of [true, false]) {
      await act(async () => { tree.update(row(wide)); });
      expect(current() === initial).toBe(true);
      expect(current().props.accessibilityLabel).toBe(label);
      expect(badge()).toEqual(phoneBadge);
      await act(async () => current().props.onPress());
      expect(onPressOrder).toHaveBeenLastCalledWith(order);
    }
    expect(onPressOrder).toHaveBeenCalledTimes(2);
  } finally { await act(async () => tree.unmount()); }
});
