import { findVisibleShipmentDay, getShipmentDay, getShipmentDayLabel, groupOrdersByShipmentDay, shiftShipmentDay } from '../src/features/clientOrders/lib/orderShipmentDates';

test('calendar-day comparisons preserve the date transmitted for a shipment', () => {
  expect(getShipmentDay('2026-12-14T00:00:00+06:00')).toBe('2026-12-14');
  expect(getShipmentDay('14.12.2026')).toBe('2026-12-14');
  expect(getShipmentDay('2026-02-30')).toBeNull();
  expect(getShipmentDay('0001-01-01T00:00:00')).toBeNull();
});

test('labels yesterday, today and tomorrow across a year boundary', () => {
  const today = '2026-12-31';
  expect(shiftShipmentDay(today, 1)).toBe('2027-01-01');
  expect(getShipmentDayLabel('2026-12-30', today)).toBe('Вчера');
  expect(getShipmentDayLabel(today, today)).toBe('Сегодня');
  expect(getShipmentDayLabel('2027-01-01', today)).toBe('Завтра');
  expect(getShipmentDayLabel('2026-11-11', today)).toBe('11.11');
});

test('groups nonadjacent orders by shipment day and keeps undated orders visible', () => {
  const items = [
    { guid: 'draft-14', deliveryDate: '2026-12-14' },
    { guid: 'order-15', deliveryDate: '2026-12-15T18:00:00' },
    { guid: 'draft-undated', deliveryDate: null },
    { guid: 'order-14', deliveryDate: '2026-12-14T19:00:00Z' },
  ];
  expect(groupOrdersByShipmentDay(items).map(({ heading, order }) => [heading, order.guid])).toEqual([
    ['15.12.2026', 'order-15'],
    ['14.12.2026', 'draft-14'],
    [null, 'order-14'],
    ['Без даты отгрузки', 'draft-undated'],
  ]);
});

test('tracks the first order below the floating header as scrolling crosses a date boundary', () => {
  const rows = [{ day: '2026-12-15' }, { day: '2026-12-15' }, { day: '2026-12-14' }, { day: null }];
  const rowEnd = (index: number) => [50, 110, 175, 240][index];
  expect(findVisibleShipmentDay(rows, 0, 3, 55, rowEnd)).toBe('2026-12-15');
  expect(findVisibleShipmentDay(rows, 0, 3, 110, rowEnd)).toBe('2026-12-14');
  expect(findVisibleShipmentDay(rows, 1, 3, 175, rowEnd)).toBeNull();
  expect(findVisibleShipmentDay(rows, 2, 3, 110, () => undefined)).toBeUndefined();
});

test('keeps existing row objects across appends and updates the old heading after a same-day prepend', () => {
  const first = { deliveryDate: '2026-12-15' };
  const second = { deliveryDate: '2026-12-15' };
  const older = { deliveryDate: '2026-12-14' };
  const newer = { deliveryDate: '2026-12-15' };
  const initial = groupOrdersByShipmentDay([first, second]);
  const appended = groupOrdersByShipmentDay([first, second, older]);
  expect(appended[0]).toBe(initial[0]);
  expect(appended[1]).toBe(initial[1]);
  const prepended = groupOrdersByShipmentDay([newer, first, second, older]);
  expect(prepended[0].heading).toBe('15.12.2026');
  expect(prepended[1].heading).toBeNull();
  expect(prepended[2]).toBe(initial[1]);
  first.deliveryDate = '2026-12-16';
  expect(groupOrdersByShipmentDay([first, second])[0]).toMatchObject({ order: first, day: '2026-12-16', heading: '16.12.2026' });
});
