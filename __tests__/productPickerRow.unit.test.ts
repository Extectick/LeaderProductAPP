import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { ProductPickerRow } from '../src/features/clientOrders/screen/mobile/ProductPickerRow';
import { ProductPickerQuantityControl } from '../src/features/clientOrders/screen/mobile/ProductPickerQuantityControl';
import { applyProductPickerQuantity, productPickerQuantity, type ProductQuantityChange } from '../src/features/clientOrders/lib/productPickerQuantity';
import { buildNewItem } from '../src/features/clientOrders/lib/clientOrdersShared';

jest.mock('../context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('react-native', () => {
  const React = jest.requireActual('react');
  const host = (name: string) => function MockHost({ children, ...props }: any) { return React.createElement(name, props, children); };
  const TextInput = React.forwardRef(function MockTextInput(props: any, ref: any) {
    React.useImperativeHandle(ref, () => ({ blur: () => props.onBlur?.() }));
    return React.createElement('TextInput', props);
  });
  return { Platform: { OS: 'ios' }, Pressable: host('Pressable'), View: host('View'), TextInput, StyleSheet: { create: (s: any) => s } };
});
jest.mock('react-native-paper', () => {
  const React = jest.requireActual('react');
  const host = (name: string) => function MockHost({ children, ...props }: any) { return React.createElement(name, props, children); };
  return { Text: host('Text'), Tooltip: host('Tooltip'), Portal: host('Portal'), IconButton: host('IconButton') };
});
jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: (props: any) => jest.requireActual('react').createElement('Icon', props) }));

const item = { guid: 'p', name: 'Угорь', code: 'УТ-123', packages: [], isWeight: true,
  baseUnit: { guid: 'kg', name: 'Килограмм', symbol: 'кг' }, receiptPrice: 1290, basePrice: 1650 };
const renderThumbnail = jest.fn(() => React.createElement('Thumbnail' as any));
const noOp = () => {};
const rowProps = { item, quantity: 0, unit: 'кг', fractional: true, renderThumbnail,
  hasPriceType: true, hasWarehouse: true, onChangeQuantity: noOp, onOpen: noOp, onLongPress: noOp };
const button = (view: TestRenderer.ReactTestRenderer, icon: string) => view.root.findAllByType('IconButton' as any).find(node => node.props.icon === icon)!;
const input = (view: TestRenderer.ReactTestRenderer) => view.root.findByType('TextInput' as any);

describe('compact product picker controls', () => {
  it('keeps the photo left, tightens spacing and reuses the thumbnail during quantity updates', () => {
    renderThumbnail.mockClear();
    let view!: TestRenderer.ReactTestRenderer;
    act(() => { view = TestRenderer.create(React.createElement(ProductPickerRow, rowProps)); });
    const row = view.toJSON() as TestRenderer.ReactTestRendererJSON;
    const [thumbnail, content] = row.children as TestRenderer.ReactTestRendererJSON[];
    expect(row.props.style[0]).toMatchObject({ flexDirection: 'row', alignItems: 'stretch', paddingVertical: 4 });
    expect(thumbnail.props.style).toMatchObject({ width: 80, flexShrink: 0 });
    expect(content.props.style).toMatchObject({ flex: 1, minWidth: 0 });
    const details = content.children![1] as TestRenderer.ReactTestRendererJSON;
    expect(details.props.style).toMatchObject({ alignSelf: 'stretch' });
    expect(details.children).toHaveLength(2);
    for (const line of details.children as TestRenderer.ReactTestRendererJSON[]) {
      expect(line.props.style).toMatchObject({ flexDirection: 'row', justifyContent: 'space-between' });
    }
    const text = view.root.findAllByType('Text' as any).map(node => node.props.children).join(' ');
    expect(text).not.toMatch(/Себест|УТ-123|Уже в заказе/);
    expect(text.replace(/\s/g, '')).toContain('1290₽');
    const metricProps = view.root.findAllByType('Tooltip' as any).map(node => node.props);
    expect(metricProps).toHaveLength(3);
    const plusStyle = button(view, 'plus').props.style;
    expect(button(view, 'plus').props.size).toBe(17);
    expect(view.root.findAllByType('IconButton' as any)).toHaveLength(1);
    act(() => view.update(React.createElement(ProductPickerRow, { ...rowProps, quantity: 3 })));
    expect(button(view, 'plus').props.style).toBe(plusStyle);
    expect(button(view, 'plus').props.size).toBe(17);
    expect(renderThumbnail).toHaveBeenCalledTimes(1);
    view.root.findAllByType('Tooltip' as any).forEach((node, index) => {
      expect(node.props).toBe(metricProps[index]);
    });
    expect(input(view).props.selectTextOnFocus).toBe(true);
    const counter = view.root.findAllByType('View' as any).find(node => node.props.testID === 'product-counter-p')!;
    expect(counter.props.style).toMatchObject({ flexDirection: 'row', minHeight: 36 });
    act(() => view.unmount());
  });

  it('overlays the compact purchase age on the photo, including today, and hides invalid or missing history', () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 9, 13, 12));
    let view!: TestRenderer.ReactTestRenderer;
    try {
      act(() => { view = TestRenderer.create(React.createElement(ProductPickerRow, {
        ...rowProps, item: { ...item, lastPurchasedDate: '2026-09-24' },
      })); });
      const photo = () => view.root.findAllByType('View' as any).find(node => node.props.testID === 'product-thumbnail-p')!;
      const badge = () => photo().findAllByType('View' as any).find(node => node.props.testID === 'product-history-p')!;
      expect(badge().props.style).toMatchObject({ position: 'absolute', top: 0, left: 0 });
      expect(badge().props.pointerEvents).toBe('none');
      expect(badge().props.accessibilityLabel).toBe('Брал 19 дн. назад');
      expect(badge().findByType('Text' as any).props.children.join('')).toBe('19 дн.');
      expect(view.root.findAllByType('Text' as any).map(node => node.props.children).join(' ')).not.toMatch(/Брал|назад/);
      act(() => view.update(React.createElement(ProductPickerRow, { ...rowProps, item: { ...item, lastPurchasedDate: '2026-10-13' } })));
      expect(badge().findByType('Text' as any).props.children.join('')).toBe('0 дн.');
      expect(badge().props.accessibilityLabel).toBe('Брал сегодня');
      for (const lastPurchasedDate of [undefined, '2026-10-14', '2026-02-30']) {
        act(() => view.update(React.createElement(ProductPickerRow, { ...rowProps, item: { ...item, lastPurchasedDate } })));
        expect(badge()).toBeUndefined();
      }
    } finally {
      act(() => view?.unmount());
      jest.useRealTimers();
    }
  });

  function Harness({ initial = 3, blocked = () => false, blocker, disabled = false, fractional = true }: {
    initial?: number; blocked?: () => boolean; blocker?: Promise<void>; disabled?: boolean; fractional?: boolean;
  }) {
    const [items, setItems] = React.useState(() => initial ? [buildNewItem(item, { quantity: initial })] : []);
    const quantity = productPickerQuantity(items, item).quantity;
    const onChangeQuantity = (_: any, change: ProductQuantityChange) => setItems(current => applyProductPickerQuantity(current, item, change));
    function Document() {
      if (blocked() && quantity !== initial) throw blocker;
      return React.createElement('Document' as any, { quantity });
    }
    return React.createElement(React.Fragment, null,
      React.createElement(ProductPickerQuantityControl, { item, quantity, unit: 'кг', fractional, disabled, onChangeQuantity }),
      React.createElement(React.Suspense, { fallback: null }, React.createElement(Document)));
  }

  it('changes the visible counter before the slow document commits and retains every rapid tap', async () => {
    let release!: () => void;
    const blocker = new Promise<void>(resolve => { release = resolve; });
    let block = false;
    let view!: TestRenderer.ReactTestRenderer;
    await act(async () => { view = TestRenderer.create(React.createElement(Harness, { initial: 0, blocked: () => block, blocker })); });
    block = true;
    await act(async () => { button(view, 'plus').props.onPress(); });
    expect(input(view).props.value).toBe('1');
    expect(view.root.findByType('Document' as any).props.quantity).toBe(0);
    await act(async () => { for (let i = 0; i < 5; i++) button(view, 'plus').props.onPress(); });
    expect(input(view).props.value).toBe('6');
    await act(async () => { for (let i = 0; i < 2; i++) button(view, 'minus').props.onPress(); });
    expect(input(view).props.value).toBe('4');
    block = false;
    await act(async () => { release(); await blocker; });
    expect(input(view).props.value).toBe('4');
    expect(view.root.findByType('Document' as any).props.quantity).toBe(4);
    act(() => view.unmount());
  });

  it('edits inline with a comma, rejects invalid values and removes only after clearing and blurring', async () => {
    let view!: TestRenderer.ReactTestRenderer;
    await act(async () => { view = TestRenderer.create(React.createElement(Harness)); });
    act(() => input(view).props.onFocus());
    await act(async () => input(view).props.onChangeText('2,375'));
    expect(input(view).props.value).toBe('2,375');
    expect(view.root.findByType('Document' as any).props.quantity).toBe(2.375);
    await act(async () => input(view).props.onChangeText('-10'));
    expect(view.root.findByType('Document' as any).props.quantity).toBe(2.375);
    act(() => input(view).props.onBlur());
    expect(input(view).props.value).toBe('2,375');
    act(() => input(view).props.onFocus());
    act(() => input(view).props.onChangeText(''));
    expect(view.root.findByType('Document' as any).props.quantity).toBe(2.375);
    await act(async () => input(view).props.onBlur());
    expect(view.root.findAllByType('TextInput' as any)).toHaveLength(0);
    expect(view.root.findAllByType('IconButton' as any)).toHaveLength(1);
    expect(view.root.findByType('Document' as any).props.quantity).toBe(0);
    act(() => view.unmount());
  });

  it('does not replay a cleared or stale input on native blur after a step', async () => {
    let view!: TestRenderer.ReactTestRenderer;
    await act(async () => { view = TestRenderer.create(React.createElement(Harness)); });
    act(() => input(view).props.onFocus());
    act(() => input(view).props.onChangeText(''));
    await act(async () => button(view, 'plus').props.onPress());
    expect(view.root.findByType('Document' as any).props.quantity).toBe(1);
    expect(input(view).props.value).toBe('1');
    await act(async () => button(view, 'minus').props.onPress());
    expect(view.root.findAllByType('TextInput' as any)).toHaveLength(0);
    act(() => view.unmount());
  });

  it('blocks edits when locked and rejects fractions for piece quantities', async () => {
    let view!: TestRenderer.ReactTestRenderer;
    await act(async () => { view = TestRenderer.create(React.createElement(Harness, { disabled: true })); });
    expect(input(view).props.editable).toBe(false);
    expect(button(view, 'plus').props.disabled).toBe(true);
    await act(async () => button(view, 'plus').props.onPress());
    expect(view.root.findByType('Document' as any).props.quantity).toBe(3);
    await act(async () => view.update(React.createElement(Harness, { fractional: false })));
    expect(input(view).props.keyboardType).toBe('number-pad');
    act(() => input(view).props.onFocus());
    await act(async () => input(view).props.onChangeText('1,5'));
    expect(view.root.findByType('Document' as any).props.quantity).toBe(3);
    act(() => view.unmount());
  });
});


test('each unknown metric has an accessible skeleton only while its own data is pending', () => {
  const freshness = {source: 'local-read-model' as const, catalogCheckedAt: null, commercialCheckedAt: null,
    stale: true, commercialPending: true, receiptPricePending: true, priceStatus: 'unknown' as const, stockStatus: 'unknown' as const};
  let view!: TestRenderer.ReactTestRenderer;
  act(() => {view = TestRenderer.create(React.createElement(ProductPickerRow, {...rowProps,
    item: {...item, basePrice: null, receiptPrice: null, stock: null, freshness}}));});
  const placeholders = () => view.root.findAllByType('View' as any).filter(node =>
    node.props.testID?.startsWith('product-metric-loading-'));
  expect(placeholders()).toHaveLength(3);
  expect(placeholders().map(node => node.props.style[1].height + 2 * node.props.style[1].marginVertical))
    .toEqual([24, 16, 16]);
  expect(view.root.findAllByType('View' as any).filter(node => node.props.accessibilityState?.busy)).toHaveLength(3);
  act(() => view.update(React.createElement(ProductPickerRow, {...rowProps,
    item: {...item, stock: {available: 0}, freshness}})));
  expect(placeholders()).toHaveLength(0);
  act(() => view.update(React.createElement(ProductPickerRow, {...rowProps,
    item: {...item, basePrice: null, receiptPrice: null, stock: null, freshness: {...freshness, commercialPending: false, receiptPricePending: false}}})));
  expect(placeholders()).toHaveLength(0);
  expect(view.root.findAllByType('Text' as any).filter(node => node.props.children === '—')).toHaveLength(3);
  act(() => view.unmount());
});

it('keeps unrelated metrics mounted without rendering them on photo or individual price updates', () => {
  let view!: TestRenderer.ReactTestRenderer;
  const render = (product: typeof item & {imageHash?: string}) =>
    React.createElement(ProductPickerRow, { ...rowProps, item: product });
  act(() => { view = TestRenderer.create(render(item)); });
  const tooltips = () => view.root.findAllByType('Tooltip' as any).map(node => node.props.children);
  const [sale, stock, cost] = tooltips();
  expect(sale).toBeDefined();
  act(() => view.update(render({...item, imageHash: 'image'})));
  expect(tooltips()[0]).toBe(sale);
  act(() => view.update(render({...item, basePrice: 1700})));
  expect(tooltips()[0]).not.toBe(sale);
  expect(tooltips()[1]).toBe(stock);
  expect(tooltips()[2]).toBe(cost);
  act(() => view.unmount());
});

it('reuses the counter on photo and price updates and dispatches the latest product on tap', async () => {
  const onChangeQuantity = jest.fn();
  let view!: TestRenderer.ReactTestRenderer;
  const props = { ...rowProps, onChangeQuantity };
  act(() => { view = TestRenderer.create(React.createElement(ProductPickerRow, props)); });
  const plus = button(view, 'plus').props;
  const fresh = { ...item, basePrice: 999, imageHash: 'fresh' };
  act(() => view.update(React.createElement(ProductPickerRow, { ...props, item: fresh })));
  expect(button(view, 'plus').props).toBe(plus);
  await act(async () => plus.onPress());
  expect(onChangeQuantity).toHaveBeenCalledWith(fresh, {delta: 1});
  act(() => view.unmount());
});

it('mounts Android hints only on long press and clears them when a cell is recycled', () => {
  const platform = jest.requireMock('react-native').Platform;
  platform.OS = 'android';
  jest.useFakeTimers();
  let view!: TestRenderer.ReactTestRenderer;
  try {
    act(() => { view = TestRenderer.create(React.createElement(ProductPickerRow, rowProps)); });
    const metric = () => view.root.findAllByType('Pressable' as any).find(node =>
      node.props.accessibilityLabel?.startsWith('Цена продажи'))!;
    const show = () => act(() => metric().props.onLongPress({nativeEvent: {pageY: 300}}));
    expect(view.root.findAllByType('Tooltip' as any)).toHaveLength(0);
    expect(view.root.findAllByType('Portal' as any)).toHaveLength(0);
    show();
    expect(view.root.findAllByType('Portal' as any)).toHaveLength(1);
    act(() => metric().props.onPressOut());
    act(() => jest.advanceTimersByTime(1500));
    expect(view.root.findAllByType('Portal' as any)).toHaveLength(0);
    show();
    act(() => view.update(React.createElement(ProductPickerRow, { ...rowProps, item: {...item, guid: 'b'} })));
    expect(view.root.findAllByType('Portal' as any)).toHaveLength(0);
    act(() => jest.advanceTimersByTime(6000));
    act(() => view.update(React.createElement(ProductPickerRow, rowProps)));
    expect(view.root.findAllByType('Portal' as any)).toHaveLength(0);
  } finally {
    platform.OS = 'ios';
    act(() => view?.unmount());
    jest.useRealTimers();
  }
});

it('recycles add buttons, isolates typing and ignores late native events from an earlier assignment', async () => {
  const onChangeQuantity = jest.fn();
  const props = {...rowProps, quantity: 3, onChangeQuantity};
  const next = {...item, guid: 'second', name: 'Треска'};
  let view!: TestRenderer.ReactTestRenderer;
  act(() => { view = TestRenderer.create(React.createElement(ProductPickerRow, props)); });
  const plus = button(view, 'plus');
  const oldTap = plus.props.onPress;
  const oldInput = input(view).props;
  act(() => { oldInput.onFocus(); oldInput.onChangeText(''); });
  act(() => view.update(React.createElement(ProductPickerRow, {...props, item: next, quantity: 7})));
  expect(button(view, 'plus')).toBe(plus);
  expect(input(view).props.value).toBe('7');
  act(() => { input(view).props.onFocus(); input(view).props.onChangeText('7,'); });
  onChangeQuantity.mockClear();
  await act(async () => { oldTap(); oldInput.onChangeText('3'); oldInput.onBlur(); oldInput.onSubmitEditing(); });
  expect(onChangeQuantity).not.toHaveBeenCalled();
  expect(input(view).props.value).toBe('7,');
  await act(async () => button(view, 'plus').props.onPress());
  expect(onChangeQuantity).toHaveBeenCalledWith(next, {delta: 1});
  act(() => view.unmount());
});

it('skips reformatting unchanged stock and cost from a new network snapshot', () => {
  const freshness = {stale:false, commercialPending:false, priceStatus:'snapshot', stockStatus:'snapshot'};
  const render = (price: number, reserved: number) => React.createElement(ProductPickerRow, {
    ...rowProps, item: {...item, baseUnit:{...item.baseUnit}, stock:{available:5, myReserved:reserved},
      freshness:{...freshness, commercialCheckedAt:String(price)}, basePrice:price} as any,
  });
  let view!: TestRenderer.ReactTestRenderer;
  act(() => { view = TestRenderer.create(render(20, 1)); });
  const metrics = () => view.root.findAllByType('Tooltip' as any).map(node => node.props.children);
  const [sale,stock,cost] = metrics();
  act(() => view.update(render(25, 1)));
  expect(metrics()[0]).not.toBe(sale);
  expect(metrics()[1]).toBe(stock);
  expect(metrics()[2]).toBe(cost);
  act(() => view.update(render(25, 2)));
  expect(metrics()[1]).not.toBe(stock);
  act(() => view.unmount());
});
