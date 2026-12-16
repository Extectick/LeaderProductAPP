import React from 'react';
import { Animated, View } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import type { FlashListProps } from '@shopify/flash-list';
import { OrdersShipmentViewport } from '../src/features/clientOrders/screen/mobile/OrdersShipmentViewport';

const mounted = jest.fn();
const unmounted = jest.fn();
const loaded = jest.fn();
const scrolled = jest.fn();

function Recycler({ data }: FlashListProps<string>) {
  const date = data?.[0];
  React.useEffect(() => {
    mounted(date);
    return () => { unmounted(date); };
  }, [date]);
  return null;
}

function viewport(date: string, reducedMotion = false) {
  return React.createElement(OrdersShipmentViewport<string>, {
    windowKey: date, direction: 1, enabled: true, reducedMotion,
    list: React.createElement(Recycler, {
      data: [date], nativeID: 'shipment-list', renderItem: () => null, onLoad: loaded, onScroll: scrolled,
    }),
  });
}

let tree: ReactTestRenderer;
beforeEach(() => { jest.useFakeTimers(); jest.clearAllMocks(); });
afterEach(async () => {
  await act(async () => tree?.unmount());
  jest.restoreAllMocks();
  jest.useRealTimers();
});

async function openFirstDate() {
  await act(async () => { tree = create(viewport('14.09')); });
  const root = tree.root.findAllByType(View).find(node => typeof node.props.onLayout === 'function')!;
  act(() => root.props.onLayout({ nativeEvent: { layout: { height: 660 } } }));
}

const lists = () => tree.root.findAllByType(Recycler);
const firstFrame = async () => {
  act(() => lists().at(-1)?.props.onLoad({ elapsedTimeInMs: 18 }));
  await act(async () => jest.advanceTimersByTime(20));
};

test('keeps the same outgoing recycler at its scroll position until the new one is laid out and finishes sliding', async () => {
  let finish!: Animated.EndCallback;
  const timing = jest.spyOn(Animated, 'timing').mockImplementation(() => ({
    start: callback => { if (callback) finish = callback; }, stop: jest.fn(), reset: jest.fn(),
  }));
  await openFirstDate();
  await act(async () => tree.update(viewport('09.09')));

  expect(lists().map(node => node.props.data[0])).toEqual(['14.09', '09.09']);
  expect(lists()[0].props).toMatchObject({ scrollEnabled: false, nativeID: undefined, onScroll: undefined });
  expect(lists()[1].props.onScroll).toBe(scrolled);
  expect(mounted.mock.calls).toEqual([['14.09'], ['09.09']]);
  expect(unmounted).not.toHaveBeenCalled();
  expect(timing).not.toHaveBeenCalled();

  await firstFrame();
  expect(loaded).toHaveBeenCalledWith({ elapsedTimeInMs: 18 });
  expect(timing).toHaveBeenCalledWith(expect.any(Animated.Value), expect.objectContaining({ toValue: 1, duration: 320 }));
  expect(lists()).toHaveLength(2);
  await act(async () => finish({ finished: true }));
  expect(lists().map(node => node.props.data[0])).toEqual(['09.09']);
  expect(unmounted.mock.calls).toEqual([['14.09']]);
});

test('reuses the outgoing viewport and lays out a fresh recycler when the user jumps back before the first slide begins', async () => {
  const timing = jest.spyOn(Animated, 'timing');
  await openFirstDate();
  await act(async () => tree.update(viewport('09.09')));
  act(() => lists()[1].props.onLoad({ elapsedTimeInMs: 20 }));
  await act(async () => tree.update(viewport('14.09', true)));
  expect(lists().map(node => node.props.data[0])).toEqual(['14.09', '14.09']);
  expect(mounted.mock.calls).toEqual([['14.09'], ['09.09'], ['14.09']]);
  expect(unmounted.mock.calls).toEqual([['09.09']]);

  await firstFrame();
  expect(lists().map(node => node.props.data[0])).toEqual(['14.09']);
  expect(timing).not.toHaveBeenCalled();
});

test('releases the incoming window if native layout does not report completion', async () => {
  await openFirstDate();
  await act(async () => tree.update(viewport('09.09')));
  expect(lists()).toHaveLength(2);
  await act(async () => { await jest.advanceTimersByTimeAsync(1_000); });
  expect(lists()).toHaveLength(2);
  await act(async () => { await jest.advanceTimersByTimeAsync(2_500); });
  expect(lists().map(node => node.props.data[0])).toEqual(['09.09']);
});
