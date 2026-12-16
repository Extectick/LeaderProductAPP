import React from 'react';
import { Animated, StyleSheet } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { withTiming } from 'react-native-reanimated';
import { getOrdersDockContentMinHeight, getOrdersListBackdropProps, OrdersListDock, useOrdersMetricsExpanded } from '../src/features/clientOrders/screen/mobile/OrdersListDock';

const mockSavedValues = new Map<string, string>();
let mockReducedMotion = true;
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (key: string) => mockSavedValues.get(key) ?? null),
  setItem: jest.fn(async (key: string, value: string) => { mockSavedValues.set(key, value); }),
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons', MaterialCommunityIcons: 'MaterialCommunityIcons' }));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: 'ReanimatedView' },
  cancelAnimation: jest.fn(),
  Easing: { cubic: jest.fn(), inOut: jest.fn() },
  runOnJS: (callback: Function) => callback,
  useAnimatedStyle: (style: () => unknown) => style(),
  useSharedValue: (value: number) => require('react').useRef({ value }).current,
  withTiming: jest.fn((value: number, _config: unknown, finish: (finished: boolean) => void) => {
    finish(true);
    return value;
  }),
}));
jest.mock('../src/features/help/helpTheme', () => ({ useHelpReducedMotion: () => mockReducedMotion }));
jest.mock('../src/features/help/components/HelpPrimitives', () => ({
  HelpPrimaryButton: 'HelpPrimaryButton',
}));

const onCreate = jest.fn();
const onCalculateProfit = jest.fn();
const onHeight = jest.fn();

function Screen() {
  const { expanded, toggle } = useOrdersMetricsExpanded();
  const entranceProgress = React.useRef(new Animated.Value(1)).current;
  return React.createElement(OrdersListDock, {
    entranceProgress, onHeight, summary: null, loadingMetrics: false,
    calculatingProfit: false, disabled: false, expanded, onToggle: toggle, onCalculateProfit, onCreate,
  });
}

let screen: ReactTestRenderer;
const render = async () => { await act(async () => { screen = create(React.createElement(Screen)); }); };
const toggleButton = () => screen.root.findAllByProps({ testID: 'orders-metrics-toggle' }).find(node => typeof node.props.onPress === 'function')!;
const gridVisible = () => screen.root.findAllByProps({ testID: 'orders-metrics-grid' }).some(node => node.props.pointerEvents === 'auto');
const arrow = () => toggleButton().findByType('Ionicons' as any);

beforeEach(() => { mockSavedValues.clear(); mockReducedMotion = true; jest.clearAllMocks(); });
afterEach(async () => { await act(async () => screen?.unmount()); });

test('restores both collapsed and expanded states when the orders screen is opened again', async () => {
  await render();
  expect(gridVisible()).toBe(true);
  expect(StyleSheet.flatten(toggleButton().props.style({ pressed: false }))).toMatchObject({ position: 'absolute', alignSelf: 'center' });
  expect(arrow().props.size).toBe(22);
  await act(async () => toggleButton().props.onPress());
  expect(gridVisible()).toBe(false);
  expect(arrow().props.size).toBe(22);
  expect(StyleSheet.flatten(toggleButton().props.style({ pressed: false }))).toMatchObject({ height: 26 });
  expect(toggleButton().props.accessibilityState.expanded).toBe(false);
  expect(AsyncStorage.setItem).toHaveBeenLastCalledWith('client-orders:metrics-expanded', '0');
  const createOrder = screen.root.findByType('HelpPrimaryButton' as any);
  expect(createOrder.props.disabled).toBe(false);
  await act(async () => createOrder.props.onPress());
  expect(onCreate).toHaveBeenCalledTimes(1);

  await act(async () => screen.unmount());
  await render();
  expect(gridVisible()).toBe(false);
  await act(async () => toggleButton().props.onPress());
  expect(gridVisible()).toBe(true);
  expect(AsyncStorage.setItem).toHaveBeenLastCalledWith('client-orders:metrics-expanded', '1');

  await act(async () => screen.unmount());
  await render();
  expect(gridVisible()).toBe(true);
  expect(toggleButton().props.accessibilityState.expanded).toBe(true);
  const profit = screen.root.findAllByProps({ accessibilityLabel: 'Рассчитать прибыль' }).find(node => typeof node.props.onPress === 'function')!;
  expect(profit.findAll(node => node.props.children === '0 ₽').length).toBeGreaterThan(0);
  expect(StyleSheet.flatten(profit.props.style({ pressed: false }))).toMatchObject({ flex: 1, minWidth: 0, minHeight: 38 });
  await act(async () => profit.props.onPress());
  expect(onCalculateProfit).toHaveBeenCalledTimes(1);
  expect(withTiming).not.toHaveBeenCalled();
});

test('joins expanded metrics and the collapsed toggle flush with the create button', async () => {
  expect(getOrdersDockContentMinHeight(false)).toBe(26 + 48);
  expect(getOrdersDockContentMinHeight(true)).toBe(94 + 48);

  const panel = () => screen.root.findByProps({ testID: 'orders-metrics-panel' });
  const collapsedPill = () => panel().findAllByType('ReanimatedView' as any)
    .map(node => StyleSheet.flatten(node.props.style))
    .find(style => style?.width === 56);
  const createSurface = () => StyleSheet.flatten(screen.root.findByType('HelpPrimaryButton' as any).props.surfaceStyle);
  const readSettledMotion = async () => { await act(async () => screen.update(React.createElement(Screen))); };
  await render();
  await readSettledMotion();
  expect(StyleSheet.flatten(panel().props.style).marginBottom ?? 0).toBe(0);
  expect(createSurface()).toMatchObject({ borderTopLeftRadius: 0, borderTopRightRadius: 0 });

  await act(async () => toggleButton().props.onPress());
  await readSettledMotion();
  expect(panel().props.pointerEvents).toBe('box-none');
  expect(StyleSheet.flatten(panel().props.style)).toMatchObject({ height: 26 });
  expect(StyleSheet.flatten(panel().props.style).marginBottom ?? 0).toBe(0);
  expect(collapsedPill()).toMatchObject({ borderTopLeftRadius: 13, borderTopRightRadius: 13 });
  expect(collapsedPill()).not.toHaveProperty('borderRadius');
  expect(collapsedPill()?.borderBottomLeftRadius ?? 0).toBe(0);
  expect(collapsedPill()?.borderBottomRightRadius ?? 0).toBe(0);
  expect(createSurface()).toMatchObject({ borderTopLeftRadius: 24, borderTopRightRadius: 24 });
});

test('animates both directions and reports the list inset only after resizing', async () => {
  mockReducedMotion = false;
  await render();
  expect(withTiming).not.toHaveBeenCalled();
  const layout = (height: number) => screen.root.findAllByProps({ testID: 'orders-list-dock' })
    .find(node => typeof node.props.onLayout === 'function')!.props.onLayout({ nativeEvent: { layout: { height } } });
  await act(async () => layout(142));
  expect(onHeight).toHaveBeenLastCalledWith(142);
  let finish!: () => void;
  jest.mocked(withTiming).mockImplementationOnce((value, _config, callback) => {
    finish = () => callback?.(true);
    return value;
  });
  const sameArrow = arrow();
  await act(async () => toggleButton().props.onPress());
  expect(withTiming).toHaveBeenLastCalledWith(0, expect.objectContaining({ duration: 220 }), expect.any(Function));
  expect(arrow()).toBe(sameArrow);
  await act(async () => layout(74));
  expect(onHeight).toHaveBeenCalledTimes(1);
  await act(async () => finish());
  expect(onHeight).toHaveBeenLastCalledWith(74);

  await act(async () => toggleButton().props.onPress());
  expect(withTiming).toHaveBeenLastCalledWith(1, expect.objectContaining({ duration: 220 }), expect.any(Function));
  expect(arrow()).toBe(sameArrow);
});

test.each([false, true])('orders mirror both edges without changing dock geometry (lightweight=%s)', lightweight => {
  const props = getOrdersListBackdropProps(lightweight);
  expect(props.headerEdgeMaterial).toEqual({ featherSize: 24, intensity: 54, surfaceOpacity: 0.84 });
  expect(props.footerEdgeMaterial).toEqual(props.headerEdgeMaterial);
  expect(props.footerBackdropHeight - 48).toBe(props.headerBackdropExtension);
  expect(props.lightweightHeader).toBe(lightweight);
  expect(props.footerBackdropMode).toBe(lightweight ? 'gradient' : 'blur');
});
