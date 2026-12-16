import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {Image} from 'expo-image';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {AuthContext} from '@/context/AuthContext';
import {hasCachedProductThumbnail, useProductThumbnail} from '../src/features/clientOrders/lib/useProductThumbnail';
import {productWithCachedPhoto} from '../src/features/clientOrders/lib/productImageCache';

let mockReachable = false;
jest.mock('@/src/shared/network/useServerStatus', () => ({ useServerStatus: () => ({isReachable: mockReachable}) }));
jest.mock('@/context/AuthContext', () => ({AuthContext: jest.requireActual('react').createContext(null)}));
jest.mock('expo-image', () => ({Image: {getCachePathAsync: jest.fn()}}));
jest.mock('@react-native-async-storage/async-storage', () => ({multiGet: jest.fn(async () => []), multiSet: jest.fn(async () => {})}));

let view!: TestRenderer.ReactTestRenderer;
let output!: ReturnType<typeof useProductThumbnail>;
function Probe({item}: {item: any}) {
  const current = useProductThumbnail(item);
  React.useLayoutEffect(() => { output = current; }, [current]);
  return null;
}
async function render(item: any, user = 7) {
  const tree = React.createElement(AuthContext.Provider, {value: {profile: {id: user}} as any}, React.createElement(Probe, {item}));
  await act(async () => { if (view) view.update(tree); else view = TestRenderer.create(tree); });
}
beforeEach(() => { mockReachable = false; jest.clearAllMocks(); });
afterEach(() => { act(() => view.unmount()); view = undefined as any; });

test('opens a downloaded hash-only catalog image offline and only passes the local copy to gallery', async () => {
  const item = {guid: 'a', imageHash: 'h', images: [{thumbUrl: 'https://remote'}]};
  jest.mocked(Image.getCachePathAsync).mockResolvedValue('/cache/photo');
  await render({guid:'a', imageHash:'h'});
  expect(Image.getCachePathAsync).toHaveBeenCalledWith('a:thumb:h');
  expect(output.imageUri).toBe('file:///cache/photo');
  expect(productWithCachedPhoto(item, output.cachedUri)).toMatchObject({images: [], imageThumbUrl: output.imageUri, imagePreviewUrl: output.imageUri});
  expect(item.images).toHaveLength(1);
});

test('remembers successful downloads by account, never stores signed URLs, and retries online', async () => {
  const item = {productGuid: 'b', imageHash: 'q', imageThumbUrl: 'https://expired'};
  mockReachable = true;
  await render(item);
  expect(output.imageUri).toBe(item.imageThumbUrl);
  expect(Image.getCachePathAsync).not.toHaveBeenCalled();
  jest.useFakeTimers();
  try {
    output.remember();
    output.remember();
    jest.advanceTimersByTime(40);
    expect(AsyncStorage.multiSet).toHaveBeenCalledWith([['order-photo:v1:7:b', 'q']]);
  } finally { jest.useRealTimers(); }
  mockReachable = false;
  jest.mocked(Image.getCachePathAsync).mockResolvedValue('/cached');
  await render({guid: 'b'});
  expect(output.imageUri).toBe('file:///cached');
  expect(hasCachedProductThumbnail(8, item)).toBe(false);
  output.forgetPath(); // Native cache eviction.
  await render({guid: 'b'}, 8);
  expect(output.imageUri).toBeFalsy();
  expect(Image.getCachePathAsync).toHaveBeenCalledTimes(1);
  jest.mocked(Image.getCachePathAsync).mockResolvedValue(null);
  await render(item);
  expect(output.imageUri).toBeFalsy();
  mockReachable = true;
  await render(item);
  expect(output.imageUri).toBe(item.imageThumbUrl);
});

test('discard late native lookups after recycling a row', async () => {
  let finish!: (path: string) => void;
  jest.mocked(Image.getCachePathAsync).mockReturnValueOnce(new Promise(resolve => {finish = resolve;})).mockResolvedValue('/new');
  await render({guid:'old', imageHash:'a'});
  await render({guid:'new', imageHash:'b'});
  await act(async () => finish('/old'));
  expect(output.imageUri).toBe('file:///new');
});

test('coalesces active native reads and avoids new requests on a quick return to a cached row', async () => {
  let finish!: (path: string) => void;
  jest.mocked(Image.getCachePathAsync).mockReturnValueOnce(new Promise(resolve => {finish = resolve;}));
  const item = {guid: 'coalesced', imageHash: '1'};
  const tree = React.createElement(AuthContext.Provider, {value: {profile: {id: 7}} as any},
    React.createElement(Probe, {item}), React.createElement(Probe, {item}));
  await act(async () => {view = TestRenderer.create(tree);});
  expect(Image.getCachePathAsync).toHaveBeenCalledTimes(1);
  expect(hasCachedProductThumbnail(7, item)).toBe(false);
  await act(async () => finish('/storage/photo'));
  expect(hasCachedProductThumbnail(7, item)).toBe(true);
  expect(hasCachedProductThumbnail(7, {...item, imageHash: '2'})).toBe(false);
  await render({guid: 'unknown'});
  await render(item);
  expect(Image.getCachePathAsync).toHaveBeenCalledTimes(1);
  expect(output.cachedUri).toBe('file:///storage/photo');
  output.forgetPath();
  expect(hasCachedProductThumbnail(7, item)).toBe(false);
});

test('restores a remembered version only for its own account, expires the path hint and retries after a miss', async () => {
  jest.useFakeTimers();
  try {
    const item = {guid: 'from-storage'};
    jest.mocked(AsyncStorage.multiGet).mockResolvedValueOnce([['order-photo:v1:7:from-storage', 'v2']]);
    jest.mocked(Image.getCachePathAsync).mockResolvedValueOnce('/disk').mockResolvedValueOnce(null).mockResolvedValueOnce('/disk2');
    await render(item);
    expect(output.cachedUri).toBe('file:///disk');
    expect(hasCachedProductThumbnail(7, item)).toBe(true);
    expect(hasCachedProductThumbnail(8, item)).toBe(false);
    jest.advanceTimersByTime(30_001);
    expect(hasCachedProductThumbnail(7, item)).toBe(false);
    await render(item, 8);
    await render(item);
    expect(output.imageUri).toBeFalsy();
    await render(item, 8);
    await render(item);
    expect(output.cachedUri).toBe('file:///disk2');
    expect(Image.getCachePathAsync).toHaveBeenCalledTimes(3);
  } finally { jest.useRealTimers(); }
});

test('caps native disk reads and drops queued probes when a fast fling recycles the cells', async () => {
  const finish: ((path: string | null) => void)[] = [];
  const probe = jest.mocked(Image.getCachePathAsync);
  probe.mockImplementation(() => new Promise(resolve => finish.push(resolve)));
  const tree = (ids: number[]) => React.createElement(AuthContext.Provider, {value: {profile: {id: 7}} as any},
    ids.map(key => React.createElement(Probe, {key, item: {guid: 'jump-' + key, imageHash: 'q'}})));
  await act(async () => { view = TestRenderer.create(tree(Array.from({length: 48}, (_, i) => i))); });
  expect(probe).toHaveBeenCalledTimes(4);
  await act(async () => view.update(tree([47])));
  await act(async () => finish.splice(0).forEach(resolve => resolve(null)));
  expect(probe).toHaveBeenCalledTimes(5);
  expect(probe).toHaveBeenLastCalledWith('jump-47:thumb:q');
  await act(async () => finish.splice(0).forEach(resolve => resolve('/last')));
  expect(output.imageUri).toBe('file:///last');
});

test('shares a pending hash read only within the same account and skips disk after disposal', async () => {
  let complete!: (result: readonly [string, string | null][]) => void;
  jest.mocked(AsyncStorage.multiGet).mockImplementationOnce(() => new Promise(resolve => { complete = resolve; }))
    .mockResolvedValueOnce([]);
  const item = {guid: 'account-bound'};
  const tree = React.createElement(AuthContext.Provider, {value: {profile: {id: 7}} as any},
    React.createElement(Probe, {item}), React.createElement(Probe, {item}));
  await act(async () => { view = TestRenderer.create(tree); });
  expect(AsyncStorage.multiGet).toHaveBeenCalledTimes(1);
  await render(item, 8);
  expect(AsyncStorage.multiGet).toHaveBeenCalledTimes(2);
  await act(async () => complete([['order-photo:v1:7:account-bound', 'stale']]));
  expect(Image.getCachePathAsync).not.toHaveBeenCalled();
  expect(output.imageUri).toBeFalsy();
});

test('releases a native probe slot on failure and allows a subsequent offline retry', async () => {
  const item = {guid: 'recover', imageHash:'rev'};
  const probe = jest.mocked(Image.getCachePathAsync);
  probe.mockRejectedValueOnce(new Error('cache unavailable')).mockResolvedValueOnce('/success');
  await render(item);
  expect(output.imageUri).toBeFalsy();
  await render({});
  await render(item);
  expect(probe).toHaveBeenCalledTimes(2);
  expect(output.imageUri).toBe('file:///success');
});
