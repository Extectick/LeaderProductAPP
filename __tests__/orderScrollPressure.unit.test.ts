import { createScrollPressureProbe } from '../src/features/clientOrders/hooks/useOrderListBackdrop';

test('only sustained delayed movement enables a lighter header', () => {
  const check = createScrollPressureProbe();
  let time = 5000;
  for (let i = 0; i < 100; i++) expect(check(time += 32, 40)).toBe(false);
  for (let i = 0; i < 16; i++) expect(check(time += 100, 2)).toBe(false);
  for (let i = 0; i < 7; i++) expect(check(time += 100, -48)).toBe(false);
  expect(check(time += 900, -48)).toBe(false);
  for (let i = 0; i < 7; i++) expect(check(time += 100, 48)).toBe(false);
  expect(check(time + 120, 48)).toBe(true);
});

test('coalesced fling events count across short pauses but not across idle sessions', () => {
  const check = createScrollPressureProbe();
  expect(check(5000, 100)).toBe(false);
  expect(check(5500, 100)).toBe(false);
  expect(check(6300, 100)).toBe(false);
  expect(check(20000, 100)).toBe(false);
  expect(check(20700, 100)).toBe(false);
  expect(check(21400, 100)).toBe(false);
  expect(check(22100, 100)).toBe(true);
});
