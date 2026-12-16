import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import type { FlashListRef } from '@shopify/flash-list';
import { useOrdersShipmentNavigation } from '../src/features/clientOrders/screen/mobile/useOrdersShipmentNavigation';

test('keeps the rail synced to visible rows and jumps under the measured header', async () => {
  const rows = [
    { day: '2026-12-15', heading: '15.12.2026' },
    { day: '2026-12-14', heading: '14.12.2026' },
    { day: null, heading: 'Без даты отгрузки' },
  ];
  let finishJump!: () => void;
  let nativeOffset = 0;
  const scrollToIndex = jest.fn(() => new Promise<void>(resolve => { finishJump = resolve; }));
  const list = { current: {
    computeVisibleIndices: () => ({ startIndex: 0, endIndex: 2 }),
    getAbsoluteLastScrollOffset: () => nativeOffset,
    getFirstItemOffset: () => 104,
    getLayout: (index: number) => ({ y: index * 65, height: 65 }),
    scrollToIndex,
  } as unknown as FlashListRef<(typeof rows)[number]> };
  let state!: ReturnType<typeof useOrdersShipmentNavigation>;
  function Harness() {
    state = useOrdersShipmentNavigation(rows, list, 100, true, true);
    return null;
  }
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(React.createElement(Harness)); });
  try {
    expect(state.days).toEqual(['2026-12-15', '2026-12-14']);
    expect(state.activeDay.getSnapshot()).toBe('2026-12-15');
    await act(async () => {
      state.measureHeader(104);
      nativeOffset = 76;
      state.updateVisibleDay(nativeOffset);
    });
    expect(state.activeDay.getSnapshot()).toBe('2026-12-14');
    await act(async () => {
      state.jumpToDay('2026-12-15');
      state.updateVisibleDay(130);
    });
    expect(scrollToIndex).toHaveBeenCalledWith({ index: 0, animated: true, viewOffset: -104 });
    expect(state.activeDay.getSnapshot()).toBe('2026-12-15');
    await act(async () => { finishJump(); });
    await act(async () => {
      state.cancelJump();
      nativeOffset = 141;
      state.updateVisibleDay(nativeOffset);
    });
    expect(state.activeDay.getSnapshot()).toBeNull();
  } finally {
    await act(async () => tree.unmount());
  }
});

test('does not hand off the date at a bouncing boundary or while prepending to a selected window', async () => {
  const rows = [
    { day: '2026-10-11', heading: '11.10.2026' },
    { day: '2026-09-14', heading: '14.09.2026' },
    { day: '2026-09-14', heading: null },
  ];
  let position = 0;
  const list = { current: {
    computeVisibleIndices: () => ({ startIndex: 0, endIndex: 2 }),
    getAbsoluteLastScrollOffset: () => position,
    getFirstItemOffset: () => 104,
    getLayout: (index: number) => ({ y: index * 65, height: 65 }),
  } as FlashListRef<(typeof rows)[number]> };
  let state!: ReturnType<typeof useOrdersShipmentNavigation>;
  function Harness() {
    state = useOrdersShipmentNavigation(rows, list, 104, true, true);
    return null;
  }
  const scroll = async (offset: number) => {
    position = offset;
    await act(async () => { state.updateVisibleDay(offset); });
    return state.activeDay.getSnapshot();
  };
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(React.createElement(Harness)); });
  try {
    for (const offset of [63, 68, 62, 70]) expect(await scroll(offset)).toBe('2026-10-11');
    expect(await scroll(76)).toBe('2026-09-14');
    for (const offset of [63, 68, 62, 70]) expect(await scroll(offset)).toBe('2026-09-14');
    expect(await scroll(54)).toBe('2026-10-11');

    await act(async () => { state.resetWindow('2026-09-14'); });
    expect(await scroll(0)).toBe('2026-09-14');
    await act(async () => { state.updateVisibleDay(); });
    expect(state.activeDay.getSnapshot()).toBe('2026-09-14');
    await act(async () => { state.cancelJump(); });
    expect(await scroll(0)).toBe('2026-10-11');
  } finally {
    await act(async () => tree.unmount());
  }
});

test('honors the latest loaded date tapped during a native scroll', async () => {
  const days = ['2026-12-15', '2026-12-14', '2026-12-13'];
  const rows = days.map(day => ({ day, heading: day }));
  let finish!: () => void;
  const scrollToIndex = jest.fn(() => new Promise<void>(resolve => { finish = resolve; }));
  const list = { current: {
    scrollToIndex, getLayout: () => undefined,
  } as unknown as FlashListRef<(typeof rows)[number]> };
  let state!: ReturnType<typeof useOrdersShipmentNavigation>;
  function Harness() {
    state = useOrdersShipmentNavigation(rows, list, 100, true, true);
    return null;
  }
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(React.createElement(Harness)); });
  try {
    await act(async () => {
      state.jumpToDay(days[0]);
      state.jumpToDay(days[1]);
      state.jumpToDay(days[2]);
    });
    expect(scrollToIndex).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    expect(scrollToIndex.mock.calls).toEqual([
      [{ index: 0, animated: true, viewOffset: -100 }],
      [{ index: 2, animated: true, viewOffset: -100 }],
    ]);
    expect(state.activeDay.getSnapshot()).toBe(days[2]);
    await act(async () => finish());
  } finally { await act(async () => tree.unmount()); }
});

test('moving between shipment days updates only the rail, without rendering the order workspace', async () => {
  const rows = Array.from({ length: 13 }, (_, i) => ({ day: `2026-12-${30 - i}`, heading: 'Дата' }));
  const list = { current: {
    computeVisibleIndices: () => ({ startIndex: 0, endIndex: rows.length - 1 }),
    getAbsoluteLastScrollOffset: () => 0,
    getFirstItemOffset: () => 100,
    getLayout: (index: number) => ({ y: index * 65, height: 65 }),
  } as FlashListRef<(typeof rows)[number]> };
  let state!: ReturnType<typeof useOrdersShipmentNavigation>;
  let renders = 0;
  function Rail({ selection }: { selection: typeof state.activeDay }) {
    const activeDay = React.useSyncExternalStore(selection.subscribe, selection.getSnapshot);
    return React.createElement('Rail', { activeDay });
  }
  function Harness() {
    renders++;
    state = useOrdersShipmentNavigation(rows, list, 100, true, true);
    return React.createElement(Rail, { selection: state.activeDay });
  }
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(React.createElement(Harness)); });
  try {
    const initial = renders;
    for (let i = 1; i < rows.length; i++) {
      await act(async () => { state.updateVisibleDay(i * 65 + 15); });
      expect(tree.root.findByType('Rail' as any).props.activeDay).toBe(rows[i].day);
    }
    expect(renders - initial).toBe(0);
  } finally { await act(async () => tree.unmount()); }
});
