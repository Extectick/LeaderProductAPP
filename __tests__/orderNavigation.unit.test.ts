import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { useOrderDocumentNavigation } from '../src/features/clientOrders/hooks/useOrderDocumentNavigation';
import { useOrderReads } from '../src/features/clientOrders/hooks/useOrderReads';
import { useOrderScreenActivity } from '../src/features/clientOrders/hooks/useOrderScreenActivity';
import { AppState } from 'react-native';

jest.mock('expo-router', () => ({ useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]) }));

function mount(startOrderGuid = '', user = '1') {
  const workspace = {
    offlineUserId: user, mutationLocked: false, createDocument: jest.fn(), selectOrder: jest.fn(),
    cancelDetailLoading: jest.fn(), copyOrderFromList: jest.fn(), copyOrder: jest.fn(),
  };
  const showEditor = jest.fn(), finish = jest.fn();
  let nav!: ReturnType<typeof useOrderDocumentNavigation>;
  let reads!: ReturnType<typeof useOrderReads>;
  function Screen() {
    reads = useOrderReads(workspace.offlineUserId);
    nav = useOrderDocumentNavigation({ workspace, mode: 'orders', section: 'header', startOrderGuid, showEditor, finish });
    return null;
  }
  let view!: TestRenderer.ReactTestRenderer;
  act(() => { view = TestRenderer.create(React.createElement(Screen)); });
  return { get nav() { return nav; }, get reads() { return reads; }, workspace, showEditor, finish,
    switchUser(id: string) {
      workspace.offlineUserId = id;
      act(() => view.update(React.createElement(Screen)));
    },
    close() { act(() => view.unmount()); },
  };
}

test('a late response cannot close the next document or clear its loader', async () => {
  const screen = mount();
  const first = Promise.withResolvers<boolean>(), second = Promise.withResolvers<boolean>();
  screen.workspace.selectOrder.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
  try {
    act(() => { void screen.nav.selectOrderByGuid('a'); void screen.nav.selectOrderByGuid('b'); });
    expect(screen.workspace.selectOrder).toHaveBeenCalledTimes(1);
    act(() => { screen.nav.cancelOpeningOrder(); void screen.nav.selectOrderByGuid('b'); });
    expect(screen.workspace.cancelDetailLoading).toHaveBeenCalledTimes(1);
    await act(async () => first.resolve(false));
    expect(screen.nav.openingOrderGuid).toBe('b');
    expect(screen.nav.busy()).toBe(true);
    await act(async () => second.resolve(true));
    expect(screen.finish.mock.calls).toEqual([['orders', 'header'], ['editor', undefined]]);
    expect(screen.nav.openingOrderGuid).toBeNull();
  } finally { screen.close(); }
});

test('read cancellation is scoped to lane and account, deep links wait for a user', async () => {
  const screen = mount('abc', 'anonymous');
  expect(screen.workspace.selectOrder).not.toHaveBeenCalled();
  const first = screen.reads.beginRead('detail');
  const other = screen.reads.beginRead('orders');
  const next = screen.reads.beginRead('detail');
  expect(first.signal.aborted).toBe(true);
  expect(other.signal.aborted).toBe(false);
  screen.workspace.selectOrder.mockResolvedValue(true);
  await act(async () => screen.switchUser('1'));
  expect(screen.workspace.selectOrder).toHaveBeenCalledWith('abc');
  expect(other.signal.aborted && next.signal.aborted).toBe(true);
  const last = screen.reads.beginRead('defaults');
  screen.close();
  expect(last.signal.aborted).toBe(true);
});

test('cancel before the next frame does not copy a large draft', async () => {
  jest.useFakeTimers();
  const screen = mount();
  try {
    act(() => { void screen.nav.openDocumentCopy(); });
    expect(screen.showEditor).toHaveBeenCalledWith('header', 'copy');
    act(() => { screen.nav.cancelOpeningOrder(); });
    await act(async () => { await jest.advanceTimersByTimeAsync(100); });
    expect(screen.workspace.copyOrder).not.toHaveBeenCalled();
  } finally { screen.close(); jest.useRealTimers(); }
});

test('suspend a focused scene in background and remove the listener on exit', () => {
  const remove = jest.fn();
  const listen = jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove });
  let active = false;
  function Screen() { active = useOrderScreenActivity(); return null; }
  let view!: TestRenderer.ReactTestRenderer;
  try {
    act(() => { view = TestRenderer.create(React.createElement(Screen)); });
    const change = listen.mock.calls[0][1] as (state: string) => void;
    act(() => change('background'));
    expect(active).toBe(false);
    act(() => change('active'));
    expect(active).toBe(true);
    act(() => view.unmount());
    expect(remove).toHaveBeenCalled();
  } finally { listen.mockRestore(); }
});
