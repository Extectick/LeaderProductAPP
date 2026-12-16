import React from 'react';
import { Animated, StyleSheet } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { APP_TOOLBAR_LAYOUT } from '../components/ui/appToolbarLayout';
import { OfflineProductDataNote } from '../src/features/clientOrders/screen/mobile/OfflineDataBanner';
import { OrdersListError, OrdersListHeader } from '../src/features/clientOrders/screen/mobile/OrdersListHeader';
import { describeOrderListFailure } from '../src/features/clientOrders/lib/orderListDiagnostics';
import { getClientOrdersDiagnostic } from '../utils/clientOrdersService';
import type { OfflineSyncTransfer } from '../src/features/clientOrders/offline/offlineOrdersSync';

jest.mock('react-native-paper', () => {
  const React = require('react');
  return { Text: (props: any) => React.createElement('PaperText', props, props.children) };
});
jest.mock('../src/features/help/components/HelpPrimitives', () => ({ HelpIcon: 'HelpIcon' }));
jest.mock('../utils/clientOrdersService', () => ({ getClientOrdersDiagnostic: jest.fn() }));
jest.mock('../utils/appVersion', () => ({ getAppVersionInfo: () => ({ fullVersionLabel: '0.1.49.9', nativeBuild: '48' }) }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }));

let screen: ReactTestRenderer | undefined;
const render = async (component: React.ReactElement) => {
  await act(async () => {
    if (screen) screen.update(component);
    else screen = create(component);
  });
  return screen!;
};
afterEach(async () => {
  await act(async () => { screen?.unmount(); });
  screen = undefined;
});

const mockWorkspace = () => ({
  filters: { search: '' },
  setFilters: jest.fn(),
  online: true,
  offlineDataReady: false,
  offlineDataLoadedAt: null as string | null,
  syncingOfflineData: false,
  offlineDataProgress: null as number | null,
  offlineDataTransfer: null as OfflineSyncTransfer | null,
  offlineDataError: null as string | null,
  refreshOfflineData: jest.fn(),
  queuedDeviceDraftsCount: 0,
  syncingDeviceDrafts: false,
  syncDeviceDrafts: jest.fn(),
});
const header = (workspace: ReturnType<typeof mockWorkspace>, overrides?: Partial<React.ComponentProps<typeof OrdersListHeader>>) => React.createElement(OrdersListHeader, {
  workspace: workspace as unknown as React.ComponentProps<typeof OrdersListHeader>['workspace'],
  activeFilters: 0, onBack: jest.fn(), onOpenFilters: jest.fn(), ...overrides,
});
const stamp = (result: ReactTestRenderer) => result.root.findAllByProps({ testID: 'orders-offline-data-stamp' })
  .find(node => typeof node.props.onPress === 'function')!;

it('shows a short notification, fetches authorized diagnostics only on tap, and keeps dismissal separate', async () => {
  const diagnosticId = 'b94562e1-647f-44db-9690-48dd4e94d731';
  const error = '<html><title>502 Bad Gateway</title><body>nginx/1.30.6</body></html>';
  const diagnostic = describeOrderListFailure({ status: 502, diagnosticId, requestId: 'edge-abc123' }, 'list');
  const onClose = jest.fn();
  jest.mocked(getClientOrdersDiagnostic).mockClear().mockResolvedValue('Сбой чтения 1С. Кадр orders:168.');
  jest.mocked(Clipboard.setStringAsync).mockClear();
  const result = await render(React.createElement(OrdersListError, { error, diagnostic, userId: 121, onClose }));
  const copy = () => result.root.findAllByProps({ testID: 'orders-list-error-copy' })
    .find(node => typeof node.props.onPress === 'function')!;
  expect(copy().props.accessibilityLabel).toBe('Не удалось загрузить заказы клиентов.');
  expect(JSON.stringify(result.toJSON())).not.toContain('nginx');
  expect(getClientOrdersDiagnostic).not.toHaveBeenCalled();
  await act(async () => copy().props.onPress());
  expect(getClientOrdersDiagnostic).toHaveBeenCalledWith(diagnosticId, 121, expect.any(AbortSignal));
  const report = jest.mocked(Clipboard.setStringAsync).mock.calls[0][0];
  expect(report).toContain('Пользователь: ID 121');
  expect(report).toContain('HTTP: 502');
  expect(report).toContain('ID запроса: edge-abc123');
  expect(report).toContain('0.1.49.9');
  expect(report).toContain('Сбой чтения 1С. Кадр orders:168.');
  expect(report).not.toContain('nginx');
  await act(async () => result.root.findByProps({ label: 'Закрыть сообщение об ошибке' }).props.onPress());
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(getClientOrdersDiagnostic).toHaveBeenCalledTimes(1);
});

it('copies HTTP diagnostics locally when a gateway error has no server report', async () => {
  jest.mocked(getClientOrdersDiagnostic).mockClear();
  jest.mocked(Clipboard.setStringAsync).mockClear();
  const diagnostic = describeOrderListFailure({ status: 502, gatewayResponse: true }, 'list');
  const result = await render(React.createElement(OrdersListError, {
    error: 'Сервер временно недоступен.', diagnostic, userId: 121, onClose: jest.fn(),
  }));
  const copy = result.root.findAllByProps({ testID: 'orders-list-error-copy' })
    .find(node => typeof node.props.onPress === 'function')!;
  await act(async () => copy.props.onPress());
  expect(getClientOrdersDiagnostic).not.toHaveBeenCalled();
  const report = jest.mocked(Clipboard.setStringAsync).mock.calls[0][0];
  expect(report).toContain('HTTP: 502');
  expect(report).toContain('Получена страница ошибки шлюза.');
});

it('puts the title and status above search within the existing toolbar height', async () => {
  const workspace = mockWorkspace();
  const result = await render(header(workspace));
  const toolbar = result.root.findByProps({ testID: 'orders-list-toolbar' });
  const metadata = toolbar.findByProps({ testID: 'orders-list-toolbar-meta' });
  const search = toolbar.findByProps({ testID: 'orders-list-search-surface' });
  expect(StyleSheet.flatten(toolbar.props.style)).toMatchObject({
    paddingTop: APP_TOOLBAR_LAYOUT.top, paddingBottom: 0,
  });
  expect(toolbar.findAll(node => node === metadata || node === search)).toEqual([metadata, search]);
  expect(StyleSheet.flatten(search.props.style).height).toBe(APP_TOOLBAR_LAYOUT.actionSize);
  const metadataStyle = StyleSheet.flatten(metadata.props.style);
  expect(metadataStyle).toMatchObject({
    height: APP_TOOLBAR_LAYOUT.bottom,
  });
  expect(metadataStyle.position).toBeUndefined();
  expect(metadataStyle.backgroundColor).toBeUndefined();
  expect(metadata.findAllByProps({ accessibilityRole: 'header' }).some(node => node.props.children === 'Заказы клиентов')).toBe(true);
  expect(stamp(result).props.accessibilityLabel).toBe('Онлайн');
  expect(StyleSheet.flatten(stamp(result).props.style({ pressed: false }))).toMatchObject({
    width: APP_TOOLBAR_LAYOUT.actionSize, justifyContent: 'center',
  });
  expect(StyleSheet.flatten(stamp(result).findAllByProps({ children: 'Онлайн' })[0].props.style)).toMatchObject({ borderBottomWidth: 1 });
  stamp(result).props.onPress();
  expect(workspace.refreshOfflineData).toHaveBeenCalledWith(true);
});

it('shows record counts above a thin progress line and offers retry after a failure', async () => {
  const workspace = {
    ...mockWorkspace(),
    offlineDataReady: true,
    offlineDataLoadedAt: new Date(2020, 11, 11, 23, 4).toISOString(),
    syncingOfflineData: true,
    offlineDataProgress: 0.45,
    offlineDataTransfer: { entity: 'catalog', updating: false, completed: 1, total: 12, itemsLoaded: 1200, itemsTotal: 3000 } as const,
  };
  const result = await render(header(workspace));
  expect(stamp(result).props.accessibilityLabel).toContain('Товары. 1200 из 3000 записей');
  expect(stamp(result).props.accessibilityState).toEqual({ disabled: true, busy: true });
  expect(stamp(result).props.accessibilityValue).toEqual({ min: 0, max: 100, now: 45 });
  expect(StyleSheet.flatten(result.root.findByProps({ testID: 'orders-offline-progress' }).props.style)).toMatchObject({
    position: 'absolute', left: 0, right: 0, bottom: 0, height: 2,
  });
  expect(StyleSheet.flatten(result.root.findByProps({ testID: 'orders-offline-progress-fill' }).props.style).width).toBe('45%');
  await render(header({ ...workspace, offlineDataTransfer: { entity: 'contracts', updating: true, completed: 3, total: 12, itemsLoaded: 1200, itemsTotal: null } }));
  expect(stamp(result).props.accessibilityLabel).toContain('Договоры. 3 из 12 этапов');
  await render(header({ ...workspace, syncingOfflineData: false, offlineDataError: 'Ошибка загрузки' }));
  expect(stamp(result).props.accessibilityLabel).toBe('Онлайн. Не удалось загрузить данные');
  expect(stamp(result).props.accessibilityHint).toContain('повторить');
  expect(stamp(result).props.disabled).toBe(false);
  expect(result.root.findAllByProps({ testID: 'orders-offline-progress' })).toHaveLength(0);
});

it('keeps the last date offline and re-enables refresh on reconnection', async () => {
  const workspace = {
    ...mockWorkspace(),
    offlineDataReady: true,
    offlineDataLoadedAt: new Date(2020, 11, 11, 23, 4).toISOString(),
    online: false,
    syncingOfflineData: true,
    offlineDataError: 'Нет связи с сервером',
  };
  const result = await render(header(workspace));
  expect(stamp(result).props.accessibilityLabel).toBe('оффлайн 11.12.2020');
  expect(stamp(result).props.accessibilityState).toEqual({ disabled: true, busy: false });
  expect(result.root.findAllByProps({ testID: 'orders-offline-progress' })).toHaveLength(0);
  await render(header({ ...workspace, online: true, syncingOfflineData: false }));
  expect(stamp(result).props.disabled).toBe(false);
});

it('uses the assistant menu for filters, offline download, the design test and queued orders', async () => {
  const workspace = { ...mockWorkspace(), queuedDeviceDraftsCount: 2 };
  const onOpenFilters = jest.fn();
  const onOpenCatalog = jest.fn();
  const result = await render(header(workspace, { activeFilters: 1, onOpenFilters, onOpenCatalog }));
  const menuButton = () => result.root.findAllByProps({ testID: 'orders-menu-button' }).find(node => node.props.accessibilityRole === 'button')!;
  const invoke = async (label: string) => {
    await act(async () => menuButton().props.onPress());
    expect(menuButton().props.accessibilityState.expanded).toBe(true);
    const action = result.root.findAllByProps({ accessibilityLabel: label }).find(node => typeof node.props.onPress === 'function');
    expect(action).toBeDefined();
    await act(async () => action!.props.onPress());
    expect(menuButton().props.accessibilityState.expanded).toBe(false);
  };
  await invoke('Фильтры (1)');
  expect(onOpenFilters).toHaveBeenCalledTimes(1);
  await invoke('Загрузить оффлайн');
  expect(workspace.refreshOfflineData).toHaveBeenCalledWith(true);
  await invoke('Отправить заказы (2)');
  expect(workspace.syncDeviceDrafts).toHaveBeenCalledWith({ force: true });
  await invoke('Тест дизайна');
  expect(onOpenCatalog).toHaveBeenCalledTimes(1);

  await render(header(workspace));
  await act(async () => menuButton().props.onPress());
  expect(result.root.findAllByProps({ accessibilityLabel: 'Тест дизайна' })).toHaveLength(0);
  expect(result.root.findAllByProps({ accessibilityLabel: 'Обновить список' })).toHaveLength(0);
});

it('animates the same orders menu button in both directions on opening and dismissing', async () => {
  const timing = jest.spyOn(Animated, 'timing').mockReturnValue({ start: jest.fn(), stop: jest.fn(), reset: jest.fn() });
  try {
    const result = await render(header(mockWorkspace()));
    const button = () => result.root.findAllByProps({ testID: 'orders-menu-button' }).find(node => node.props.accessibilityRole === 'button')!;
    const mounted = button();
    await act(async () => mounted.props.onPress());
    expect(button()).toBe(mounted);
    expect(button().props.accessibilityLabel).toBe('Закрыть меню заказов');
    expect(timing).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ toValue: 1, duration: 180, useNativeDriver: true }));

    const dismiss = result.root.findAllByProps({ testID: 'orders-list-menu-dismiss' }).find(node => typeof node.props.onPress === 'function')!;
    await act(async () => dismiss.props.onPress());
    expect(button()).toBe(mounted);
    expect(button().props.accessibilityLabel).toBe('Меню заказов');
    expect(timing).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ toValue: 0, duration: 180, useNativeDriver: true }));
  } finally {
    timing.mockRestore();
  }
});

it('shows product freshness in the picker only offline', async () => {
  const props = { syncedAt: '2026-09-10T10:00:00Z' };
  const result = await render(React.createElement(OfflineProductDataNote, { ...props, online: true }));
  expect(result.toJSON()).toBeNull();
  await render(React.createElement(OfflineProductDataNote, { ...props, online: false }));
  expect(result.root.findByType('PaperText' as any).props.children).toContain('Цены и остатки обновлены');
});

it('does not show a product freshness date before the first sync', async () => {
  const result = await render(React.createElement(OfflineProductDataNote, { online: false, syncedAt: null }));
  expect(result.root.findByType('PaperText' as any).props.children).toContain('ещё не загружены');
});
