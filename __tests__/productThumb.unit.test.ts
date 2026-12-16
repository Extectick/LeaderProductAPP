import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {ProductThumb, PickerPhotoPause} from '../src/features/clientOrders/screen/mobile/ProductThumb';
import {loadedProductImageUris, failedProductImageUris} from '../src/features/clientOrders/lib/productImageCache';

const mockRemember = jest.fn();
const mockForget = jest.fn();
jest.mock('../src/features/clientOrders/lib/useProductThumbnail', () => ({
  useProductThumbnail: (item: any) => ({imageUri: item.imageThumbUrl ?? item.imagePreviewUrl,
    imageCacheKey: item.imageHash, cachedUri: item.cachedUri, remember: mockRemember, forgetPath: mockForget}),
}));
jest.mock('expo-image', () => ({Image: 'Image'}));
jest.mock('react-native', () => ({Pressable: 'Pressable', View: 'View', StyleSheet: {create: (v: unknown) => v}}));
jest.mock('react-native-paper', () => ({ ActivityIndicator: 'Spinner' }));
jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: 'Icon' }));
jest.mock('../context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));

let view: TestRenderer.ReactTestRenderer | undefined;
function render(item: object) {
  const element = React.createElement(ProductThumb, {item, style: {}, iconSize: 24, onPress: jest.fn()});
  act(() => { if (view) view.update(element); else view = TestRenderer.create(element); });
}
const find = (name: string) => view!.root.findAllByType(name as any);
beforeEach(() => {jest.useFakeTimers(); jest.clearAllMocks();});
afterEach(() => {act(() => view?.unmount()); view = undefined; jest.useRealTimers();});

it('creates no work for empty cells and retains the same image through a commercial refresh', () => {
  render({guid: 'a'});
  expect(jest.getTimerCount()).toBe(0);
  const item = {guid: 'a', imageThumbUrl: 'https://new', imageHash: 'photo1'};
  render(item);
  const props = find('Image')[0].props;
  render({...item, basePrice: 300});
  expect(find('Image')[0].props).toBe(props);
  act(() => props.onLoad());
  expect(mockRemember).toHaveBeenCalledTimes(1);
  expect(jest.getTimerCount()).toBe(0);
});

it('discards stale callbacks after recycling and cancels the spinner and watchdog on unmount', () => {
  render({imageThumbUrl: 'https://old', imageHash: 'old'});
  const old = find('Image')[0].props;
  render({imagePreviewUrl: 'https://preview', imageHash: 'current'});
  act(() => { old.onError(); old.onLoad(); jest.advanceTimersByTime(185); });
  expect(mockRemember).not.toHaveBeenCalled();
  expect(mockForget).not.toHaveBeenCalled();
  expect(find('Spinner')).toHaveLength(1);
  expect(find('Image')[0].props.cachePolicy).toBe('disk');
  render({});
  expect(jest.getTimerCount()).toBe(0);
});

it('allows an immediate retry after URL renewal while keeping the same native cache key', () => {
  render({imageThumbUrl: 'https://expired', imageHash: 'same'});
  act(() => find('Image')[0].props.onError());
  expect(find('Image')).toHaveLength(0);
  render({imageThumbUrl: 'https://renewed', imageHash: 'same'});
  expect(find('Image')[0].props.source).toMatchObject({uri:'https://renewed', cacheKey:'same'});
});

it('does not pin inline image data in process-wide load or failure hints', () => {
  const imageThumbUrl = 'data:image/png;base64,example';
  render({imageThumbUrl});
  act(() => find('Image')[0].props.onLoad());
  expect(loadedProductImageUris.has(imageThumbUrl)).toBe(false);
  act(() => find('Image')[0].props.onError());
  expect(failedProductImageUris.has(imageThumbUrl)).toBe(false);
});

it('holds mounted thumbnails, skips the entire photo pipeline for recycled cells and resumes only the last one', () => {
  const style = {};
  const draw = (guid: string, paused: boolean, open = jest.fn()) => {
    const tree = React.createElement(PickerPhotoPause.Provider, {value:paused}, React.createElement(ProductThumb, {
      item:{guid,imageHash:'fling-'+guid,imageThumbUrl:'https://fling/'+guid}, style, iconSize:24, onPress:open,
    }));
    act(() => { if (view) view.update(tree); else view = TestRenderer.create(tree); });
  };
  draw('a', false);
  const image = find('Image')[0];
  act(() => image.props.onLoad());
  const open = jest.fn();
  draw('a', true, open);
  expect(find('Image')[0]).toBe(image);
  act(() => find('Pressable')[0].props.onPress({}));
  expect(open).toHaveBeenCalledTimes(1);
  for (let i=0; i<60; i++) {
    draw(String(i), true);
    expect(find('Image')).toHaveLength(0);
  }
  expect(jest.getTimerCount()).toBe(0);
  draw('59', false);
  expect(find('Image')[0].props.source.uri).toBe('https://fling/59');
  expect(jest.getTimerCount()).toBe(1);
  act(() => find('Image')[0].props.onLoad());
  expect(jest.getTimerCount()).toBe(0);
});
