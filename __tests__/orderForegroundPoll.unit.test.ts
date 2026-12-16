import { AppState } from 'react-native';
import { startForegroundPoll } from '@/src/features/clientOrders/lib/foregroundPoll';
import { startOrderSummaryPolling } from '@/src/features/clientOrders/lib/orderSummaryPolling';
import type { ClientOrdersTodaySummary } from '@/utils/clientOrdersService';

jest.mock('react-native', () => ({AppState: { currentState: 'active', addEventListener: jest.fn() }}));

beforeEach(() => {
  jest.useFakeTimers();
  jest.resetAllMocks();
});

afterEach(() => jest.useRealTimers());

it('stops scheduling while hidden, coalesces resume during a slow read and cancels on exit', async () => {
  const remove = jest.fn();
  jest.mocked(AppState.addEventListener).mockReturnValue({remove});
  const slow = Promise.withResolvers<void>();
  const poll = jest.fn(async (_signal: AbortSignal) => {}).mockReturnValueOnce(slow.promise);
  const stop = startForegroundPoll({ interval: 5000, poll });
  const change = jest.mocked(AppState.addEventListener).mock.calls[0][1] as (state: string) => void;
  await jest.advanceTimersByTimeAsync(30_000);
  expect(poll).toHaveBeenCalledTimes(1);
  change('background');
  change('active');
  change('active');
  slow.resolve();
  await jest.advanceTimersByTimeAsync(1);
  expect(poll).toHaveBeenCalledTimes(2);
  change('background');
  await jest.advanceTimersByTimeAsync(60_000);
  expect(poll).toHaveBeenCalledTimes(2);
  change('active');
  await jest.advanceTimersByTimeAsync(1);
  expect(poll).toHaveBeenCalledTimes(3);
  change('active');
  await jest.advanceTimersByTimeAsync(1);
  expect(poll).toHaveBeenCalledTimes(3);
  stop();
  expect(poll.mock.calls[2][0].aborted).toBe(true);
  expect(remove).toHaveBeenCalledTimes(1);
  expect(jest.getTimerCount()).toBe(0);
});

it('limits unchanged summary requests, but still checks mutations and midnight every minute', async () => {
  let changed = false;
  let date = '2026-12-14';
  const onDayChange = jest.fn();
  const refresh = jest.fn(async () => ({date, ordersCount: 8, calculatedAt: new Date().toISOString()}) as ClientOrdersTodaySummary);
  const stop = startOrderSummaryPolling({currentDate: date, readDate: () => date, onDayChange,
    canReuse: () => false, hasNewOrders: () => changed, refresh});
  try {
    await jest.advanceTimersByTimeAsync(600_000);
    expect(refresh).toHaveBeenCalledTimes(5);
    const change = jest.mocked(AppState.addEventListener).mock.calls[0][1] as (state: string) => void;
    change('background');
    await jest.advanceTimersByTimeAsync(180_000);
    expect(refresh).toHaveBeenCalledTimes(5);
    change('active');
    await jest.advanceTimersByTimeAsync(0);
    expect(refresh).toHaveBeenCalledTimes(6);
    changed = true;
    await jest.advanceTimersByTimeAsync(60_000);
    expect(refresh).toHaveBeenCalledTimes(7);
    changed = false;
    date = '2026-12-15';
    await jest.advanceTimersByTimeAsync(60_000);
    expect(onDayChange).toHaveBeenCalledWith(date);
  } finally { stop(); }
});
