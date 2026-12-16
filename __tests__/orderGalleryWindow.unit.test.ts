import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { FlatList } from 'react-native';
import { ProductImageGalleryModal } from '../src/features/clientOrders/screen/mobile/ProductImageGalleryModal';

jest.mock('react-native-paper', () => ({ Portal: 'Portal', Text: 'Text', Surface: 'Surface', ActivityIndicator: 'Spinner' }));
jest.mock('expo-image', () => ({ Image: 'GalleryImage' }));
jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: 'Icon' }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({top: 0, bottom: 0}) }));

test('large gallery opens at the selected image without mounting all previews', () => {
  const images = Array.from({length: 200}, (_, i) => ({ key: String(i), previewUrl: 'preview-' + i, thumbUrl: 'thumb-' + i }));
  let view!: TestRenderer.ReactTestRenderer;
  act(() => {
    view = TestRenderer.create(React.createElement(ProductImageGalleryModal, {
      gallery: {title: 'Product', images, index: 85}, onClose: jest.fn(),
    }));
  });
  try {
    const [pages, thumbs] = view.root.findAllByType(FlatList);
    expect(pages.props).toMatchObject({windowSize: 3, initialScrollIndex: 85, initialNumToRender: 1});
    expect(thumbs.props.extraData).toBe(85);
    const loaded = view.root.findAllByType('GalleryImage' as any);
    expect(loaded.length).toBeLessThan(20);
    expect(loaded.some(image => image.props.source.uri === 'preview-85' && image.props.cachePolicy === 'disk')).toBe(true);
    const width = pages.props.getItemLayout(null, 1).length;
    act(() => pages.props.onMomentumScrollEnd({nativeEvent: {contentOffset: {x: width * 86}}}));
    expect(thumbs.props.extraData).toBe(86);
  } finally { act(() => view.unmount()); }
});
