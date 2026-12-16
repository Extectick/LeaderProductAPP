import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { AppPickerListRow } from '../components/ui/AppPickerListRow';
import { FilterLookupPickerPanel } from '../src/features/clientOrders/screen/mobile/FilterLookupPickerPanel';
jest.mock('react-native', () => {
  const React = require('react');
  const host = (name: string) => ({ children, ...props }: any) => React.createElement(name, props, children);
  return {
    View: host('View'), Pressable: host('Pressable'), Text: host('Text'),
    StyleSheet: { create: (styles: any) => styles, flatten: (styles: any[]) => Object.assign({}, ...styles), hairlineWidth: 1 },
  };
});
jest.mock('../context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('../src/features/clientOrders/screen/mobile/OrderFilterScene', () => ({
  OrderFilterScene: ({ children, search, onReset, onApply, ...props }: any) => {
    const React = require('react');
    return React.createElement('FilterScene', props,
      React.createElement('Search', search),
      children,
      React.createElement('Button', { onPress: onReset }),
      React.createElement('Button', { onPress: onApply }),
    );
  },
}));
it('shows flat groups with mixed state, searches group names and selects every member even under a search', async () => {
  const members = [{ guid: 'main', name: 'Основной' }, { guid: 'processing', name: 'Переработка' }];
  const other = { guid: 'nsk', name: 'Новосибирск' };
  const onSelectGroup = jest.fn();
  let view!: TestRenderer.ReactTestRenderer;
  await act(async () => { view = TestRenderer.create(React.createElement(FilterLookupPickerPanel, {
    title: 'Склады', icon: 'warehouse', topInset: 0, bottomInset: 0, placeholder: 'Склад или группа', flat: true,
    localItems: [...members, other], groups: [{ key: 'omsk', name: 'Омск', items: members }, { key: 'nsk', name: 'Новосибирск', items: [other] }],
    selectedGuids: ['main'], onSelectGroup, onSelect: jest.fn(), onApply: jest.fn(), onReset: jest.fn(), onClose: jest.fn(),
  })); });
  const groups = () => view.root.findAllByType('Pressable' as any).filter(n => n.props.accessibilityLabel?.startsWith('Группа '));
  expect(groups()).toHaveLength(2);
  expect(groups()[0].props.accessibilityState.checked).toBe('mixed');
  expect(groups()[0].props['aria-checked']).toBe('mixed');
  expect(view.root.findByType('FilterScene' as any).props.applyLabel).toBe('Готово (1)');
  await act(async () => view.root.findByType('Search' as any).props.onChangeText('омск'));
  expect(groups()).toHaveLength(1);
  expect(view.root.findAllByType('Pressable' as any).filter(n => n.props.accessibilityRole === 'checkbox')).toHaveLength(3);
  await act(async () => view.root.findByType('Search' as any).props.onChangeText('переработка'));
  expect(groups()).toHaveLength(1);
  act(() => groups()[0].props.onPress());
  expect(onSelectGroup).toHaveBeenCalledWith(members);
  act(() => view.unmount());
});
jest.mock('react-native-paper', () => {
  const React = require('react');
  const host = (name: string) => ({ children, ...props }: any) => React.createElement(name, props, children);
  return { Surface: host('Surface'), Text: host('Text'), Button: host('Button'), Searchbar: host('Searchbar'), ActivityIndicator: host('ActivityIndicator') };
});
jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: (p: any) => require('react').createElement('Icon', p) }));
jest.mock('../src/features/clientOrders/lib/clientOrdersUi', () => ({ getPickerItemMeta: () => '' }));

it('renders plain choices, marks the selected row, and preserves the address long press without an icon', () => {
  const onLongPress = jest.fn();
  const render = (selected: boolean, trailingIcon?: null) => React.createElement(AppPickerListRow, {
    title: 'Адрес', detail: 'Вход со двора', selected, trailingIcon, selectedBackgroundColor: '#DCFCE7', onLongPress,
  });
  let view!: TestRenderer.ReactTestRenderer;
  act(() => { view = TestRenderer.create(render(false)); });
  const icons = () => view.root.findAllByType('Icon' as any).map(node => node.props.name);
  expect(icons()).toEqual([]);

  act(() => view.update(render(true)));
  expect(icons()).toEqual(['check']);
  act(() => view.update(render(true, null)));
  expect(icons()).toEqual([]);
  const row = view.root.findByType('Pressable' as any);
  expect(row.props.accessibilityState.selected).toBe(true);
  expect(row.props.accessibilityLabel).toBe('Адрес. Вход со двора');
  const selection = row.props.style({ pressed: false });
  expect(selection.backgroundColor).toBe('#DCFCE7');
  expect(selection.marginHorizontal).toBeUndefined();
  expect(selection.borderRadius).toBeUndefined();
  act(() => row.props.onLongPress());
  expect(onLongPress).toHaveBeenCalledTimes(1);
  act(() => view.unmount());
});

it('shows a debt warning next to the details as an accessible icon and label', () => {
  let view!: TestRenderer.ReactTestRenderer;
  act(() => { view = TestRenderer.create(React.createElement(AppPickerListRow, {
    title: 'Клиент', detail: 'ИНН 550000000000', warning: 'Долг',
  })); });
  expect(view.root.findByType('Pressable' as any).props.accessibilityLabel).toBe('Клиент. ИНН 550000000000. Долг');
  const detailRow = view.root.findAllByType('View' as any).find(node =>
    node.findAllByType('Text' as any).map(label => label.props.children).join('|') === 'ИНН 550000000000|Долг');
  expect(detailRow?.findAllByType('Icon' as any).map(icon => icon.props.name)).toEqual(['alert-circle-outline']);
  act(() => view.unmount());
});

it('reuses the order selector with checkboxes, search, reset and explicit apply; selecting never closes it', async () => {
  const onSelect = jest.fn(), onApply = jest.fn(), onReset = jest.fn(), onClose = jest.fn();
  let view!: TestRenderer.ReactTestRenderer;
  await act(async () => { view = TestRenderer.create(React.createElement(FilterLookupPickerPanel, {
    title: 'Склады', icon: 'warehouse', topInset: 0, bottomInset: 0, placeholder: 'Название склада',
    localItems: [{ guid: '', name: 'Все' }, { guid: 'omsk', name: 'Омск' }, { guid: 'nsk', name: 'Новосибирск' }],
    selectedGuids: ['omsk'], onSelect, onApply, onReset, onClose,
  })); });
  const rows = () => view.root.findAllByType('Pressable' as any).filter(n => n.props.accessibilityRole === 'checkbox');
  expect(rows()).toHaveLength(3);
  expect(rows()[1].props.accessibilityState.checked).toBe(true);
  act(() => rows()[2].props.onPress());
  expect(onSelect).toHaveBeenCalledWith({ guid: 'nsk', name: 'Новосибирск' }); expect(onClose).not.toHaveBeenCalled(); expect(onApply).not.toHaveBeenCalled();
  await act(async () => view.root.findByType('Search' as any).props.onChangeText('ново'));
  expect(rows()).toHaveLength(1);
  const buttons = view.root.findAllByType('Button' as any);
  act(() => buttons[0].props.onPress()); expect(onReset).toHaveBeenCalledTimes(1);
  act(() => buttons[1].props.onPress()); expect(onApply).toHaveBeenCalledTimes(1);
  act(() => view.unmount());
});

it('aborts old remote filter searches on typing and close, leaving their late results hidden', async () => {
  jest.useFakeTimers(); let view!: TestRenderer.ReactTestRenderer;
  try {
    let finish!: (result: any) => void;
    const search = jest.fn().mockReturnValueOnce(new Promise(resolve => {finish = resolve;})).mockResolvedValue({items: []});
    await act(async () => {view = TestRenderer.create(React.createElement(FilterLookupPickerPanel, {
      title: 'Клиенты', icon: 'account', topInset: 0, bottomInset: 0, placeholder: 'Клиент', search,
      onSelect: jest.fn(), onApply: jest.fn(), onReset: jest.fn(), onClose: jest.fn(),
    }));});
    await act(async () => {await jest.advanceTimersByTimeAsync(0);});
    const firstSignal = search.mock.calls[0][1].signal;
    await act(async () => view.root.findByType('Search' as any).props.onChangeText('новый'));
    expect(firstSignal.aborted).toBe(true);
    await act(async () => {finish({items: [{guid: 'old', name: 'Старый'}]}); await jest.advanceTimersByTimeAsync(520);});
    expect(view.root.findAllByType('Text' as any).some(node => node.props.children === 'Старый')).toBe(false);
    const secondSignal = search.mock.calls[1][1].signal;
    await act(async () => view.unmount()); expect(secondSignal.aborted).toBe(true);
  } finally {jest.useRealTimers();}
});

it('passes searching and current selection through the shared screen and row renderers', async () => {
  const onSelect = jest.fn();
  const onApply = jest.fn();
  const selected = { guid: 'main', name: 'Основной' };
  const other = { guid: 'other', name: 'Резервный' };
  let view!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    view = TestRenderer.create(React.createElement(FilterLookupPickerPanel, {
      title: 'Склад', icon: 'warehouse', topInset: 0, bottomInset: 0, placeholder: 'Название склада',
      localItems: [selected, other], selectedGuid: selected.guid, onSelect, onApply, onReset: jest.fn(), onClose: jest.fn(),
      renderLayout: ({ children, ...search }) => React.createElement('SharedScreen', search, children),
      renderItem: (item, active, onPress) => React.createElement('SharedRow', { item, active, onPress }),
    }));
  });
  try {
    const rows = () => view.root.findAllByType('SharedRow' as any);
    expect(rows().map(row => row.props.active)).toEqual([true, false]);
    await act(async () => view.root.findByType('SharedScreen' as any).props.onChangeText('резерв'));
    expect(rows().map(row => row.props.item)).toEqual([other]);
    await act(async () => rows()[0].props.onPress());
    expect(onSelect).toHaveBeenCalledWith(other);
    expect(onApply).not.toHaveBeenCalled();
  } finally {
    await act(async () => view.unmount());
  }
});
