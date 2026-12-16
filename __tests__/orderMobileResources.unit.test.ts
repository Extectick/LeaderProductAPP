import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useOrderPickerPreference } from '../src/features/clientOrders/hooks/useOrderPickerPreference';
import { productThumbnailUri, failedProductImageUris, loadedProductImageUris } from '../src/features/clientOrders/lib/productImageCache';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(), setItem: jest.fn(async () => undefined),
}));

test('loading picker preferences never writes them back, a late read cannot replace an early tap', async () => {
  let resolve!: (value: string) => void;
  (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce('0')
    .mockReturnValueOnce(new Promise<string>(done => {resolve = done;}));
  let stock!: ReturnType<typeof useOrderPickerPreference>;
  let mine!: ReturnType<typeof useOrderPickerPreference>;
  function Probe() {
    stock = useOrderPickerPreference('stock');
    mine = useOrderPickerPreference('mine');
    return null;
  }
  let tree!: ReactTestRenderer;
  await act(async () => {tree = create(React.createElement(Probe));});
  try {
    expect(stock[0]).toBe(false);
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
    act(() => mine[1]());
    await act(async () => {resolve('1');});
    expect(mine[0]).toBe(false);
    expect(AsyncStorage.setItem).toHaveBeenCalledTimes(1);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('mine','0');
  } finally { act(() => tree.unmount()); }
});

test('thumbnail selection prioritizes valid main photos without sorting or mutating the gallery', () => {
  const images = Object.freeze([{thumbUrl:'a'}, {isMain:true}, {isMain:true,previewUrl:'b'}, {isMain:true,thumbUrl:'c'}]);
  expect(productThumbnailUri({images, imageThumbUrl:'fallback'})).toBe('b');
  expect(productThumbnailUri({images: [null,{previewUrl:'preview'}]})).toBe('preview');
  expect(productThumbnailUri({images: [], imagePreviewUrl:'fallback'})).toBe('fallback');
  expect(productThumbnailUri({})).toBeNull();
});

test('image hints are bounded and a transient failure can be retried after reconnect', () => {
  jest.useFakeTimers();
  try {
    for (let n = 0; n <= 512; n++) loadedProductImageUris.add(String(n));
    expect(loadedProductImageUris.has('0')).toBe(false);
    expect(loadedProductImageUris.has('512')).toBe(true);
    failedProductImageUris.add('transient');
    expect(failedProductImageUris.has('transient')).toBe(true);
    jest.advanceTimersByTime(30000);
    expect(failedProductImageUris.has('transient')).toBe(false);
  } finally { jest.useRealTimers(); }
});
