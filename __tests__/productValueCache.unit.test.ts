import {createProductValueCache} from '../utils/productValueCache';

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

test('one timer releases idle products and keeps a newer quote for the same product', () => {
  const cache = createProductValueCache<number>(1500, 15000);
  for (let i=0; i<1500; i++) cache.set(String(i), i, Date.now());
  jest.advanceTimersByTime(9000);
  cache.set('0', 42, Date.now());
  cache.set('1500', 1, Date.now());
  expect(cache.size).toBe(1500);
  expect(cache.get('1', Date.now())).toBeUndefined();
  expect(jest.getTimerCount()).toBe(1);
  jest.advanceTimersByTime(6000);
  expect(cache.size).toBe(2);
  expect(cache.get('0', Date.now())).toBe(42);
  jest.advanceTimersByTime(9000);
  expect(cache.size).toBe(0);
  expect(jest.getTimerCount()).toBe(0);
});

test('suspended timers and a backwards clock cannot return an expired quote', () => {
  const cache = createProductValueCache<number>(2, 15000);
  const now = Date.now();
  cache.set('p', 15, now);
  cache.set('q', 19, now);
  expect(cache.get('p', now + 15000)).toBeUndefined();
  expect(cache.get('q', now - 1)).toBeUndefined();
});
