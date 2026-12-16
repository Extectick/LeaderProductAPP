import { formatOrdersOfflineDataStamp } from '../src/features/clientOrders/lib/ordersOfflineDataStamp';

const now = new Date(2026, 11, 12, 23, 50);

test('shows the time for a snapshot loaded on the current local date', () => {
  const loadedAt = new Date(2026, 11, 12, 23, 4).toISOString();
  expect(formatOrdersOfflineDataStamp(loadedAt, now)).toBe('23:04');
});

test('shows the date for older snapshots and includes the year across New Year', () => {
  expect(formatOrdersOfflineDataStamp(new Date(2026, 11, 11, 23, 4).toISOString(), now)).toBe('11.12');
  expect(formatOrdersOfflineDataStamp(now.toISOString(), new Date(2027, 0, 1))).toBe('12.12.2026');
});

test('does not invent a timestamp for a missing or invalid snapshot', () => {
  expect(formatOrdersOfflineDataStamp(null, now)).toBeNull();
  expect(formatOrdersOfflineDataStamp('unavailable', now)).toBeNull();
});
