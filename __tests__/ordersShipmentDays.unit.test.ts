import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { getClientOrderShipmentDays } from '../utils/clientOrdersService';
import type { ClientOrdersFilters } from '../src/features/clientOrders/clientOrdersShared';
import { useOrdersShipmentDays } from '../src/features/clientOrders/screen/mobile/useOrdersShipmentDays';

jest.mock('../utils/clientOrdersService', () => ({ getClientOrderShipmentDays: jest.fn() }));

const useDates = useOrdersShipmentDays;
const ordersDateRequest = jest.mocked(getClientOrderShipmentDays);

it('shows the shipment index without loaded documents and ignores a superseded filter request', async () => {
  let resolveFirst!: (index: Awaited<ReturnType<typeof getClientOrderShipmentDays>>) => void;
  ordersDateRequest.mockReset()
    .mockImplementationOnce(() => new Promise(resolve => { resolveFirst = resolve; }))
    .mockResolvedValueOnce({ days: ['2026-09-11', '2026-09-13', 'invalid', '2026-09-11'], candidatesOnly: true });

  let value!: ReturnType<typeof useDates>;
  function Harness({ search, enabled, loadedDays, managerScope }: { search: string; enabled: boolean; loadedDays: string[]; managerScope: string }) {
    value = useDates({ filters: { search, statuses: [] } as unknown as ClientOrdersFilters, userId: '7', managerScope, enabled, loadedDays });
    return null;
  }
  const result = (search: string, enabled = true, loadedDays: string[] = [], managerScope = 'manager-1') =>
    React.createElement(Harness, { search, enabled, loadedDays, managerScope });
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(result('old')); });
  try {
    expect(value.loading).toBe(true);
    const firstSignal = ordersDateRequest.mock.calls[0][1]?.signal;
    await act(async () => { tree.update(result('new')); });
    expect(firstSignal?.aborted).toBe(true);
    expect(ordersDateRequest).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'new', workingPeriod: false }), expect.objectContaining({ expectedUserId: 7 }));
    expect(value).toMatchObject({ days: ['2026-09-13', '2026-09-11'], loading: false });
    await act(async () => { resolveFirst({ days: ['2026-09-14'], candidatesOnly: false }); });
    expect(value.days).toEqual(['2026-09-13', '2026-09-11']);
    await act(async () => { value.excludeCandidate('2026-09-13'); });
    expect(value.days).toEqual(['2026-09-11']);

    let resolveOtherManager!: (index: Awaited<ReturnType<typeof getClientOrderShipmentDays>>) => void;
    ordersDateRequest.mockImplementationOnce(() => new Promise(resolve => { resolveOtherManager = resolve; }));
    await act(async () => { tree.update(result('new', true, [], 'manager-2')); });
    expect(value).toMatchObject({ days: [], loading: true });
    await act(async () => { resolveOtherManager({ days: ['2026-09-10'], candidatesOnly: false }); });
    expect(value.days).toEqual(['2026-09-10']);
    await act(async () => { value.excludeCandidate('2026-09-10'); });
    expect(value.days).toEqual(['2026-09-10']);

    await act(async () => { tree.update(result('new', false, ['2026-09-09'])); });
    expect(value).toMatchObject({ days: ['2026-09-09'], loading: false });
    ordersDateRequest.mockResolvedValueOnce({ days: ['2026-09-08'], candidatesOnly: false });
    await act(async () => { tree.update(result(' ноут-123456 ')); });
    expect(ordersDateRequest).toHaveBeenLastCalledWith(expect.objectContaining({
      search: 'НОУТ-123456', searchMode: 'number', workingPeriod: false,
    }), expect.any(Object));
    expect(value.days).toEqual(['2026-09-08']);
  } finally {
    await act(async () => tree.unmount());
  }
});

it('reuses fresh dates after closing an order and refreshes an expired index', async () => {
  jest.useFakeTimers();
  ordersDateRequest.mockReset().mockResolvedValue({ days: ['2026-09-13'], candidatesOnly: false });
  const filters = { search: '', statuses: [] } as unknown as ClientOrdersFilters;
  let value!: ReturnType<typeof useDates>;
  function Harness({ enabled }: { enabled: boolean }) {
    value = useDates({ filters, userId: '7', enabled, loadedDays: [] });
    return null;
  }
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(React.createElement(Harness, { enabled: true })); });
  try {
    await act(async () => { tree.update(React.createElement(Harness, { enabled: false })); });
    await act(async () => { tree.update(React.createElement(Harness, { enabled: true })); });
    expect(ordersDateRequest).toHaveBeenCalledTimes(1);
    expect(value).toMatchObject({ days: ['2026-09-13'], loading: false });

    await act(async () => { tree.update(React.createElement(Harness, { enabled: false })); });
    await act(async () => { await jest.advanceTimersByTimeAsync(31_000); });
    ordersDateRequest.mockResolvedValueOnce({ days: ['2026-09-14'], candidatesOnly: false });
    await act(async () => { tree.update(React.createElement(Harness, { enabled: true })); });
    expect(ordersDateRequest).toHaveBeenCalledTimes(2);
    expect(value).toMatchObject({ days: ['2026-09-14'], loading: false });
  } finally {
    await act(async () => tree.unmount());
    jest.useRealTimers();
  }
});

it('pauses hidden reads without replacing the rail until offline or a scope change', async () => {
  const filters = { search: '', statuses: [] } as unknown as ClientOrdersFilters;
  const loadedDays = ['2026-09-08'];
  const offlineDays = ['2026-09-07'];
  ordersDateRequest.mockReset().mockResolvedValue({ days: ['2026-09-08', '2026-09-10'], candidatesOnly: false });
  let value!: ReturnType<typeof useDates>;
  function Harness({ active, online, managerScope }: { active: boolean; online: boolean; managerScope: string }) {
    value = useDates({ filters, userId: '7', active, enabled: online, managerScope, loadedDays,
      offlineDays: online ? undefined : offlineDays });
    return null;
  }
  const view = (active: boolean, online = true, managerScope = '1') => React.createElement(Harness, { active, online, managerScope });
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(view(true)); });
  try {
    const onlineRail = value.days;
    expect(onlineRail).toEqual(['2026-09-10', '2026-09-08']);
    await act(async () => { tree.update(view(false)); });
    expect(value.days).toBe(onlineRail);
    await act(async () => { tree.update(view(false, false)); });
    expect(value.days).toEqual(['2026-09-08', '2026-09-07']);
    await act(async () => { tree.update(view(false, true, '2')); });
    expect(value.days).toEqual(loadedDays);
    expect(ordersDateRequest).toHaveBeenCalledTimes(1);
    await act(async () => { tree.update(view(true, true, '2')); });
    expect(ordersDateRequest).toHaveBeenCalledTimes(2);
  } finally { await act(async () => tree.unmount()); }
});
