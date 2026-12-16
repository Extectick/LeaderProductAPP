import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import TestRenderer, { act } from 'react-test-renderer';
import { CounterpartyPicker } from '../src/features/clientOrders/screen/mobile/CounterpartyPicker';
import { SearchPickerScreen } from '../src/features/clientOrders/screen/mobile/OrderDirectoryPickerScreen';

jest.mock('../src/features/clientOrders/screen/mobile/OrderDirectoryPickerScreen', () => ({
  SearchPickerScreen: jest.fn(() => null),
}));
jest.mock('../src/features/clientOrders/components/OrderDocumentSegmentedTrack', () => ({
  OrderDocumentSegmentedTrack: 'Track',
}));
jest.mock('../components/ui/AppPickerListRow', () => ({ AppPickerListRow: 'Row' }));
jest.mock('../components/ui/appSurfaceTokens', () => ({ useAppSurfaceTheme: () => ({}) }));
const customer = { guid: 'a', name: 'Колмогоров Андрей Викторович ИП' };
const one = { ...customer, deliveryAddress: { guid: 'place', fullAddress: 'Мира, 19' } };
const two = { ...customer, deliveryAddress: { guid: 'place2', fullAddress: 'Ленина, 8' } };
const shared = { ...one, guid: 'b', name: 'Другой клиент' };
const select = jest.fn();
let userId = 120;
const screen = () => jest.mocked(SearchPickerScreen).mock.calls.at(-1)![0] as any;
const show = async (search: any) => {
  let view!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    view = TestRenderer.create(
      React.createElement(CounterpartyPicker, {
        topInset: 0,
        bottomInset: 0,
        userId,
        managerOnly: true,
        search,
        toggleManagerOnly: jest.fn(),
        onSelect: select,
        onClose: jest.fn(),
      }),
    );
  });
  return view;
};
const tab = (i: number) => screen().headerAccessory.props.children.props.children[i].props.onPress();
const row = (i: number) => screen().renderItem({ item: screen().data[i] }).props;

beforeEach(async () => {
  userId += 1;
  await AsyncStorage.clear();
  jest.clearAllMocks();
});
test('name mode only sets the customer, address mode selects an unambiguous customer/address pair across pages', async () => {
  const search = jest.fn(async ({ searchMode, offset }) =>
    searchMode === 'counterparties'
      ? { items: [one], meta: { total: 1 } }
      : offset
        ? { items: [one, two, shared], meta: { hasMore: false } }
        : { items: [one], meta: { hasMore: true } },
  );
  const view = await show(search);
  await act(async () => screen().onSearchChange('Мира'));
  expect(row(0).detail).toContain('Мира, 19');
  row(0).onPress();
  expect(select).toHaveBeenCalledWith(customer, undefined);
  await act(async () => tab(1));
  expect(search).toHaveBeenLastCalledWith(
    expect.objectContaining({ search: 'Мира', searchMode: 'addresses', managerOnly: true }),
    expect.objectContaining({ expectedUserId: userId }),
  );
  await act(async () => screen().onEndReached());
  expect(screen().data).toHaveLength(3);
  expect(row(2).title).toBe('Мира, 19');
  expect(row(2).detail).toBe('Другой клиент');
  row(2).onPress();
  expect(select).toHaveBeenLastCalledWith({ guid: 'b', name: 'Другой клиент' }, one.deliveryAddress);
  await act(async () => view.unmount());
});

test('opens a stored address tab with no request for the counterparty tab', async () => {
  const key = `clientOrders.counterpartyPicker.mode:${userId}`;
  await AsyncStorage.setItem(key, 'addresses');
  const search = jest.fn(async () => ({ items: [], meta: { hasMore: false } }));
  const view = await show(search);
  expect(search).toHaveBeenCalledTimes(1);
  expect(search).toHaveBeenCalledWith(
    expect.objectContaining({ searchMode: 'addresses' }),
    expect.objectContaining({ expectedUserId: userId }),
  );
  await act(async () => view.unmount());
  search.mockClear();
  jest.mocked(AsyncStorage.getItem).mockClear();
  const reopened = await show(search);
  expect(AsyncStorage.getItem).not.toHaveBeenCalled();
  expect(search).toHaveBeenCalledTimes(1);
  expect(search).toHaveBeenCalledWith(expect.objectContaining({ searchMode: 'addresses' }), expect.anything());
  await act(async () => reopened.unmount());
});
test('changing tabs aborts stale results, rejects unrelated owners and shows distance', async () => {
  let finish!: (value: any) => void;
  const search = jest
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    )
    .mockResolvedValue({
      items: [
        { ...one, distanceMeters: 92 },
        { ...two, deliveryAddress: { ...two.deliveryAddress, counterpartyGuid: 'b' } },
      ],
      meta: {},
    });
  const view = await show(search);
  await act(async () => tab(1));
  expect(search.mock.calls[0][1].signal.aborted).toBe(true);
  await act(async () => finish({ items: [customer], meta: {} }));
  expect(screen().data).toHaveLength(1);
  expect(row(0).detail).toContain('92 м');
  await act(async () => view.unmount());
});

test('selecting a customer or address in a side pane keeps the list and updates its checkmark', async () => {
  const search = jest.fn(async () => ({ items: [one, two, shared], meta: { hasMore: false } }));
  const update = (selectedGuid?: string, addressGuid?: string) => React.createElement(CounterpartyPicker, {
    topInset: 0,
    bottomInset: 0,
    sidePane: true,
    selectedGuid,
    addressGuid,
    managerOnly: true,
    search,
    toggleManagerOnly: jest.fn(),
    onSelect: select,
    onClose: jest.fn(),
  });
  let view!: TestRenderer.ReactTestRenderer;
  await act(async () => { view = TestRenderer.create(update()); });
  expect(screen().sidePane).toBe(true);
  const customerList = screen().data;
  const customerKey = screen().windowedList.key;
  await act(async () => view.update(update('b')));
  expect(screen().data).toBe(customerList);
  expect(screen().windowedList.key).toBe(customerKey);
  expect(row(0).selected).toBe(false);
  expect(row(1).selected).toBe(true);

  await act(async () => tab(1));
  const addressList = screen().data;
  const addressKey = screen().windowedList.key;
  await act(async () => view.update(update('a', 'place2')));
  expect(screen().data).toBe(addressList);
  expect(screen().windowedList.key).toBe(addressKey);
  expect([row(0).selected, row(1).selected, row(2).selected]).toEqual([false, true, false]);
  expect(search).toHaveBeenCalledTimes(2);
  await act(async () => view.unmount());
});
test('empty cached result is populated by the background refresh', async () => {
  const search = jest.fn(async (_params, _options) => ({ items: [], meta: { hasMore: false } }));
  const view = await show(search);
  await act(async () => search.mock.calls[0][1].onRefresh({ items: [one], meta: { hasMore: false } }));
  expect(row(0).title).toBe(customer.name);
  await act(async () => view.unmount());
});

const pageSearch = () =>
  jest.fn(async ({ offset, limit, searchMode }) => ({
    items: Array.from({ length: Math.min(limit, 11036 - offset) }, (_, i) => ({
      guid: String(i + offset),
      name: 'Client ' + (i + offset),
      deliveryAddress:
        searchMode === 'addresses'
          ? { guid: 'd' + (i + offset), fullAddress: 'ул. Мира, ' + (i + offset) }
          : undefined,
    })),
    meta: { total: 11036 },
  }));
test('bounds the list, restores evicted pages in both directions and keeps row identities', async () => {
  const search = pageSearch();
  const view = await show(search);
  const first = screen().data[1];
  await act(async () => screen().onEndReached());
  expect(screen().data[1]).toBe(first);
  for (let i = 0; i < 6; i++) await act(async () => screen().onEndReached());
  expect(screen().data).toHaveLength(100);
  expect(screen().data[0].guid).toBe('300');
  const anchor = screen().data[4];
  await act(async () => screen().windowedList.onStartReached());
  expect(screen().data[54]).toBe(anchor);
  expect(screen().data.at(-1).guid).toBe('399');
  const bottom=screen().data[104];
  await act(async () => screen().onEndReached());
  expect(screen().data[4]).toBe(bottom);
  await act(async () => view.unmount());
});
test('restores scroll anchor per tab, reuses pages and invalidates both on search', async () => {
  const search = pageSearch();
  const view = await show(search);
  screen().listRef.current = {
    getFirstVisibleIndex: () => 17,
    getLayout: () => ({ y: 900 }),
    getFirstItemOffset: () => 120,
    getAbsoluteLastScrollOffset: () => 1030,
  };
  await act(async () => tab(1));
  await act(async () => tab(0));
  expect(screen().windowedList.position).toEqual({ index: 17, delta: 10 });
  expect(search).toHaveBeenCalledTimes(2);
  await act(async () => screen().onSearchChange('Мира'));
  expect(screen().windowedList.position).toBeUndefined();
  await act(async () => tab(1));
  expect(search).toHaveBeenCalledTimes(4);
  await act(async () => view.unmount());
});
test('an authorization failure clears both tabs', async () => {
  const search = pageSearch();
  const view = await show(search);
  search.mockRejectedValue({ status: 403 });
  await act(async () => tab(1));
  await act(async () => tab(0));
  expect(screen().data).toEqual([]);
  expect(search).toHaveBeenCalledTimes(3);
  await act(async () => view.unmount());
});
test('faster scrolling preloads further from the bottom and coalesces repeated events', async () => {
  const search = pageSearch();
  const view = await show(search);
  const time = jest.spyOn(Date, 'now').mockReturnValue(1000);
  const scroll = (y: number) =>
    screen().onScroll({
      nativeEvent: { contentOffset: { y }, layoutMeasurement: { height: 600 }, contentSize: { height: 4000 } },
    });
  try {
    scroll(1700);
    expect(search).toHaveBeenCalledTimes(1);
    time.mockReturnValue(1020);
    await act(async () => {
      scroll(1800);
      scroll(1810);
    });
    expect(search).toHaveBeenCalledTimes(2);
  } finally {
    time.mockRestore();
    await act(async () => view.unmount());
  }
});
