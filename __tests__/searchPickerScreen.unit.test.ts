import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';

import { APP_TOOLBAR_LAYOUT as toolbar } from '../components/ui/appToolbarLayout';
import { SearchPickerScreen } from '../src/features/clientOrders/screen/mobile/SearchPickerScreen';

jest.mock('react-native', () => {
  const React = require('react');
  const host = (name: string) => ({ children, ...props }: any) => React.createElement(
    name,
    props,
    typeof children === 'function' ? children({ pressed: false }) : children
  );
  return {
    FlatList: host('FlatList'),
    ActivityIndicator: host('ActivityIndicator'),
    Keyboard: { dismiss: jest.fn(), addListener: () => ({ remove: jest.fn() }) },
    Platform: { OS: 'android' },
    Pressable: host('Pressable'),
    StyleSheet: {
      absoluteFill: {},
      hairlineWidth: 1,
      create: (styles: any) => styles,
      flatten: (style: any) => Array.isArray(style) ? Object.assign({}, ...style.filter(Boolean)) : style,
    },
    Text: host('Text'),
    TextInput: host('TextInput'),
    View: host('View'),
  };
});

jest.mock('../context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('../components/ui/AppSearchGlyph', () => ({ AppSearchGlyph: 'AppSearchGlyph' }));
jest.mock('../components/ui/AppScreenBlur', () => ({ AppBlurActivityContext: require('react').createContext(true), AppEdgeBlur: 'AppEdgeBlur' }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'LinearGradient' }));
jest.mock('../components/ui/AppWebScrollbar', () => ({ AppWebScrollbar: 'AppWebScrollbar' }));
jest.mock('expo-blur', () => ({ BlurTargetView: 'BlurTargetView' }));

jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  return {
    MaterialCommunityIcons: (props: any) => React.createElement('MaterialCommunityIcons', props),
    Ionicons: 'Ionicons',
  };
});

jest.mock('@shopify/flash-list', () => {
  const React = require('react');
  const FlashList = ({ children, ...props }: any) => React.createElement('FlashList', props, children);
  return { FlashList };
});

describe('SearchPickerScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    require('react-native').Platform.OS = 'android';
    jest.useRealTimers();
  });

  function renderSearch(search: string, pickerKey = 'product', searchInputProps = {}, sidePane = false) {
    const onSearchChange = jest.fn();
    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(React.createElement(SearchPickerScreen, {
        visible: true, pickerKey, topInset: 0, title: 'Подбор товаров', titleIcon: 'cube-outline',
        onClose: jest.fn(), search, onSearchChange, searchInputProps, sidePane, autoFocus: true,
        data: [], renderItem: () => null, keyExtractor: () => '',
      }));
    });
    return { renderer, onSearchChange, input: () => renderer.root.findByType('TextInput' as any) };
  }

  it.each([false, true])('places the close button and sets autofocus for sidePane=%s', (sidePane) => {
    const {renderer, input} = renderSearch('', 'counterparty', {}, sidePane);
    const header = renderer.root.findByProps({ testID: 'app-list-panel-header' });
    const nodes = header.findAll(() => true);
    const close = header.findAllByType('Pressable' as any)
      .find(node => node.props.accessibilityLabel === 'Закрыть подбор товаров')!;
    expect(nodes.indexOf(close) > nodes.indexOf(input())).toBe(sidePane);
    expect(input().props.autoFocus).toBe(!sidePane);
    act(() => renderer.unmount());
  });

  it('shares one Android product list blur target between both edges', () => {
    const {renderer} = renderSearch('');
    expect(renderer.root.findAllByType('BlurTargetView' as any)).toHaveLength(1);
    const edges = renderer.root.findAllByType('AppEdgeBlur' as any);
    expect(edges).toHaveLength(2);
    expect(edges[0].props.target).toBe(edges[1].props.target);
    act(() => renderer.unmount());
  });

  it('places the compact title before the search controls within the original toolbar height', () => {
    const { renderer, input } = renderSearch('', 'organization');
    const views = renderer.root.findAllByType('View' as any);
    const header = views.find(node => node.props.style?.paddingHorizontal === toolbar.inset
      && node.props.style?.paddingTop === toolbar.top)!;
    const [caption, controls] = header.children as TestRenderer.ReactTestInstance[];

    expect(caption.findByType('Text' as any).props).toMatchObject({
      accessibilityRole: 'header', children: 'Подбор товаров',
    });
    expect(controls.findByType('TextInput' as any)).toBe(input());
    expect(caption.props.style.height).toBe(toolbar.bottom);
    expect(controls.findAllByType('View' as any).some(node => node.props.style?.height === toolbar.actionSize)).toBe(true);
    expect(header.props.style.paddingBottom).toBe(0);
    act(() => renderer.unmount());
  });

  it('selects the entire current product query on focus and repeated taps without searching', () => {
    const onFocus = jest.fn();
    const onPressOut = jest.fn();
    const { renderer, input, onSearchChange } = renderSearch('угорь', 'product', { onFocus, onPressOut });
    expect(input().props.selectTextOnFocus).toBe(true);
    const event = { nativeEvent: {} };
    act(() => input().props.onFocus(event));
    expect(input().props.selection).toEqual({ start: 0, end: 5 });
    expect(onFocus).toHaveBeenCalledWith(event);
    const previousSelection = input().props.selection;
    act(() => input().props.onPressOut(event));
    expect(input().props.selection).toEqual({ start: 0, end: 5 });
    expect(input().props.selection).not.toBe(previousSelection);
    expect(onPressOut).toHaveBeenCalledWith(event);
    expect(onSearchChange).not.toHaveBeenCalled();

    act(() => input().props.onChangeText('сыр'));
    expect(input().props.selection).toBeUndefined();
    expect(input().props.value).toBe('сыр');
    act(() => input().props.onPressOut(event));
    expect(input().props.selection).toEqual({ start: 0, end: 3 });
    expect(onSearchChange).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(280));
    expect(onSearchChange).toHaveBeenCalledTimes(1);
    expect(onSearchChange).toHaveBeenCalledWith('сыр');
    act(() => renderer.unmount());
  });

  it('releases selection on blur and clear, and leaves empty searches alone', () => {
    const onBlur = jest.fn();
    const { renderer, input, onSearchChange } = renderSearch('угорь', 'product', { onBlur });
    act(() => input().props.onFocus({}));
    act(() => input().props.onBlur({}));
    expect(input().props.selection).toBeUndefined();
    expect(onBlur).toHaveBeenCalledTimes(1);
    act(() => input().props.onPressOut({}));
    const clearControl = renderer.root.findAllByType('Pressable' as any)
      .find(node => node.props.accessibilityLabel === 'Очистить поиск')!;
    act(() => clearControl.props.onPress());
    expect(input().props.selection).toBeUndefined();
    expect(input().props.value).toBe('');
    expect(onSearchChange).toHaveBeenCalledWith('');
    act(() => input().props.onPressOut({}));
    expect(input().props.selection).toBeUndefined();
    act(() => renderer.unmount());
  });

  it('supports clicking an already-focused product search on web', () => {
    require('react-native').Platform.OS = 'web';
    const { renderer, input } = renderSearch('угорь');
    act(() => input().props.onClick());
    expect(input().props.selection).toEqual({ start: 0, end: 5 });
    act(() => input().props.onChangeText('лосось'));
    expect(input().props.selection).toBeUndefined();
    act(() => input().props.onClick());
    expect(input().props.selection).toEqual({ start: 0, end: 6 });
    act(() => renderer.unmount());
  });

  it('preserves the existing selection behavior in other reference pickers', () => {
    const onFocus = jest.fn();
    const { renderer, input } = renderSearch('Клиент', 'counterparty', { onFocus });
    expect(input().props.selectTextOnFocus).toBeUndefined();
    expect(input().props.onPressOut).toBeUndefined();
    expect(input().props.onFocus).toBe(onFocus);
    act(() => renderer.unmount());
  });

  it('updates the native field immediately and debounces only the search request', () => {
    const onSearchChange = jest.fn();
    let renderer: TestRenderer.ReactTestRenderer;

    act(() => {
      renderer = TestRenderer.create(React.createElement(SearchPickerScreen<{ guid: string }>, {
        visible: true,
        pickerKey: 'product',
        topInset: 0,
        title: 'Подбор товаров',
        titleIcon: 'cube-outline',
        onClose: jest.fn(),
        search: '',
        onSearchChange,
        data: [],
        renderItem: () => null,
        keyExtractor: (item) => item.guid,
      }));
    });

    const searchbar = renderer!.root.findByType('TextInput' as any);
    expect(searchbar.props.style).toMatchObject({ height: 44, minWidth: 0, padding: 0, fontSize: 16, includeFontPadding: false });
    act(() => searchbar.props.onChangeText('сыр'));

    expect(renderer!.root.findByType('TextInput' as any).props.value).toBe('сыр');
    expect(onSearchChange).not.toHaveBeenCalled();

    act(() => jest.advanceTimersByTime(279));
    expect(onSearchChange).not.toHaveBeenCalled();

    act(() => jest.advanceTimersByTime(1));
    expect(onSearchChange).toHaveBeenCalledTimes(1);
    expect(onSearchChange).toHaveBeenCalledWith('сыр');

    act(() => renderer!.unmount());
  });

  it('places the client filter beside the title above the search without adding a row', () => {
    let renderer: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(React.createElement(SearchPickerScreen<{ guid: string }>, {
        visible: true,
        pickerKey: 'counterparty',
        topInset: 0,
        title: 'Контрагент',
        titleIcon: 'account-outline',
        onClose: jest.fn(),
        search: '',
        onSearchChange: jest.fn(),
        filters: [{
          key: 'my-clients',
          label: 'Мои клиенты',
          selected: true,
          onPress: jest.fn(),
        }],
        data: [],
        renderItem: () => null,
        keyExtractor: (item) => item.guid,
      }));
    });

    const header = renderer!.root.findByProps({ testID: 'app-list-panel-header' });
    const input = header.findByType('TextInput' as any);
    const filterRow = header.findByProps({ testID: 'search-picker-filters' });
    const headerNodes = header.findAll(() => true);
    expect(headerNodes.indexOf(filterRow)).toBeLessThan(headerNodes.indexOf(input));
    expect(filterRow.props.style).toMatchObject({ justifyContent: 'flex-end', marginLeft: 'auto' });
    expect(filterRow.findByType('Text' as any).props.children).toBe('Мои клиенты');
    expect(filterRow.findByType('MaterialCommunityIcons' as any).props.name).toBe('account-star');
    expect(renderer!.root.findByType('FlashList' as any).props).toMatchObject({
      contentContainerStyle: {paddingTop: 78},
      removeClippedSubviews: false,
      maintainVisibleContentPosition: {disabled: true},
    });
    const backdrop = header.findByProps({ testID: 'app-list-panel-header-backdrop' });
    expect(require('react-native').StyleSheet.flatten(backdrop.props.style).bottom).toBe(-18);
    expect(backdrop.findByType('AppEdgeBlur' as any).props).toMatchObject({ edge: 'bottom', featherSize: 24, surfaceOpacity: 0.84 });

    act(() => renderer!.unmount());
  });

  it('uses the shared blur and list insets while forwarding paging and scroll events', () => {
    const onEndReached = jest.fn(), onScroll = jest.fn();
    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(React.createElement(SearchPickerScreen, {
        visible: true, pickerKey: 'agreement', topInset: 24, bottomInset: 12,
        title: 'Соглашение', titleIcon: 'file-document-outline', onClose: jest.fn(), search: '', onSearchChange: jest.fn(),
        data: [], renderItem: () => null, keyExtractor: () => '', onEndReached, onScroll,
        footer: React.createElement('TestFooter'),
      }));
    });
    const list = () => renderer.root.findByType('FlashList' as any);
    expect(renderer.root.findAllByType('AppEdgeBlur' as any).map(node => node.props.edge)).toEqual(['bottom', 'top']);
    expect(list().props.contentContainerStyle).toMatchObject({ paddingTop: 102, paddingBottom: 84 });
    const backdrop = renderer.root.findByProps({ testID: 'app-list-panel-header-backdrop' });
    expect(backdrop.findByType('AppEdgeBlur' as any).props).toMatchObject({ edge: 'bottom', featherSize: 24 });
    act(() => renderer.root.findByProps({ testID: 'app-list-panel-header' }).props.onLayout({ nativeEvent: { layout: { height: 104 } } }));
    expect(list().props.contentContainerStyle.paddingTop).toBe(114);
    act(() => renderer.root.findByProps({ testID: 'app-list-panel-footer' }).props.onLayout({ nativeEvent: { layout: { height: 96 } } }));
    expect(list().props.contentContainerStyle.paddingBottom).toBe(104);
    act(() => list().props.onEndReached());
    act(() => list().props.onScroll({ nativeEvent: {} }));
    expect(onEndReached).toHaveBeenCalledTimes(1);
    expect(onScroll).toHaveBeenCalledTimes(1);
    act(() => renderer.unmount());
  });

  it('dismisses the keyboard when the picker closes', () => {
    const onClose = jest.fn();
    const keyboard = require('react-native').Keyboard;
    let renderer: TestRenderer.ReactTestRenderer;

    act(() => {
      renderer = TestRenderer.create(React.createElement(SearchPickerScreen<{ guid: string }>, {
        visible: true,
        pickerKey: 'counterparty',
        topInset: 0,
        title: 'Контрагент',
        titleIcon: 'account-outline',
        onClose,
        search: '',
        onSearchChange: jest.fn(),
        data: [],
        renderItem: () => null,
        keyExtractor: (item) => item.guid,
      }));
    });

    const closeButton = renderer!.root
      .findAllByType('Pressable' as any)
      .find((node) => node.props.accessibilityRole === 'button');
    act(() => closeButton!.props.onPress());

    expect(keyboard.dismiss).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);

    act(() => renderer!.unmount());
  });

  it('renders both product filters with a compact icon and label without losing selection or disabled states', () => {
    let renderer: TestRenderer.ReactTestRenderer;
    const toggle = jest.fn();
    act(() => {
      renderer = TestRenderer.create(React.createElement(SearchPickerScreen, {
        visible: true, pickerKey: 'product', topInset: 0, title: 'Подбор товаров', titleIcon: 'cube-outline',
        onClose: jest.fn(), search: '', onSearchChange: jest.fn(), data: [], renderItem: () => null,
        keyExtractor: () => '', filters: [
          { key: 'stock', label: 'С остатками', selected: true, selectedIcon: 'warehouse', tone: 'success', onPress: toggle },
          { key: 'history', label: 'Клиент уже брал', selected: false, disabled: true, onPress: toggle, icon: 'history' },
        ],
      }));
    });
    const filterRow = renderer!.root.findByProps({ testID: 'search-picker-filters' });
    const filters = filterRow.findAllByType('Pressable' as any);
    expect(filters).toHaveLength(2);
    const flatten = (style: any[]) => Object.assign({}, ...style.filter(Boolean));
    for (const filter of filters) {
      const buttonStyle = flatten(filter.props.style({ pressed: false }));
      expect(buttonStyle.borderWidth).toBeUndefined();
      expect(buttonStyle.borderBottomWidth).toBe(1);
      expect(buttonStyle.backgroundColor).toBeUndefined();
      expect(filter.findByType('MaterialCommunityIcons' as any).props.size).toBe(12);
    }
    expect(filters.map(filter => filter.findByType('Text' as any).props.children)).toEqual(['С остатками', 'Клиент уже брал']);
    expect(filters[0].props.accessibilityState).toEqual({ checked: true, disabled: false });
    expect(filters[1].props.accessibilityState).toEqual({ checked: false, disabled: true });
    expect(flatten(filters[0].props.style({ pressed: false })).borderBottomColor).toBe('#21864E');
    expect(flatten(filters[1].props.style({ pressed: false })).borderBottomColor).toBe('#DCE3EC');
    expect(flatten(filters[0].findByType('Text' as any).props.style)).toMatchObject({ color: '#21864E', fontSize: 10, fontWeight: '700' });
    act(() => filters[0].props.onPress());
    expect(toggle).toHaveBeenCalledTimes(1);
    act(() => renderer!.unmount());
  });
});
