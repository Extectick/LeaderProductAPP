import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { Stack } from 'expo-router';
import { Platform } from 'react-native';
import ServicesLayout from '../app/(main)/services/_layout';
import { ServicesHeaderSlotProvider } from '../src/features/services/headerSlotContext';

let mockPath = '/services';
let mockReducedMotion = false;

jest.mock('expo-router', () => ({
  Stack: Object.assign(() => null, { Screen: () => null }),
  useRouter: () => ({ replace: jest.fn() }),
  useGlobalSearchParams: () => ({}),
  usePathname: () => mockPath,
}));
jest.mock('../components/AppHeader', () => ({ AppHeader: 'AppHeader' }));
jest.mock('../components/NotificationHost', () => ({ useNotify: () => jest.fn() }));
jest.mock('../components/Profile/UserAvatar', () => ({ UserAvatar: 'UserAvatar', resolveProfileAvatar: () => null }));
jest.mock('../components/ui/AppScreenBlur', () => ({ ScreenBlurProvider: ({ children }: any) => children }));
jest.mock('../context/AuthContext', () => ({ AuthContext: require('react').createContext(null) }));
jest.mock('../context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('../hooks/useThemeColor', () => ({ useThemeColor: () => '#fff' }));
jest.mock('../src/features/help/helpTheme', () => ({ useHelpReducedMotion: () => mockReducedMotion }));
jest.mock('../src/features/navigation/LastServiceRouteContext', () => ({ useOptionalLastServiceRoute: () => null }));
jest.mock('../src/features/navigation/UnsavedChangesContext', () => ({ useOptionalUnsavedChanges: () => null }));
jest.mock('../src/features/services/hooks/useServicesData', () => ({ useServicesData: () => ({ services: [], loading: true }) }));
jest.mock('../src/features/services/ui/ServicesHomeHeader', () => ({ ServicesHomeHeader: 'ServicesHomeHeader' }));
jest.mock('../src/shared/network/useServerStatus', () => ({ useServerStatus: () => ({ isReachable: true }) }));

test.each([false, true])('orders and Help share the native route transition with reduced motion %s', async reduced => {
  mockReducedMotion = reduced;
  mockPath = '/services';
  const element = React.createElement(ServicesLayout);
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => { tree = Renderer.create(element); });
  try {
    const animation = (name: string) => tree.root.findByType(Stack).props.screenOptions({ route: { name }, navigation: {} }).animation;
    const expected = reduced ? 'none' : 'slide_from_right';
    for (const path of ['/services', '/services/client_orders', '/services/help']) {
      mockPath = path;
      await act(async () => { tree.update(React.createElement(ServicesLayout)); });
      expect(animation('help/index')).toBe(expected);
      expect(animation('client_orders')).toBe(expected);
      expect(animation('client_orders/index')).toBe(expected);
      expect(animation('tracking/index')).toBe('ios_from_left');
      expect(animation('index')).toBe('ios_from_left');
    }
  } finally {
    await act(async () => { tree.unmount(); });
  }
});

test('catalog and orders keep their own headers while the active pathname changes', async () => {
  const os = jest.replaceProperty(Platform, 'OS', 'android');
  mockPath = '/services';
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => { tree = Renderer.create(React.createElement(ServicesLayout)); });
  try {
    const options = (name: string) => tree.root.findByType(Stack).props.screenOptions({ route: { name }, navigation: {} });
    for (const path of ['/services', '/services/client_orders', '/services']) {
      mockPath = path;
      await act(async () => { tree.update(React.createElement(ServicesLayout)); });
      expect(options('index').headerShown).toBe(true);
      expect(options('index').header().type).toBe('ServicesHomeHeader');
      expect(options('client_orders').headerShown).toBe(false);
      expect(options('client_orders/index').headerShown).toBe(false);
      expect(options('index').contentStyle).toEqual(options('client_orders').contentStyle);
      expect(options('client_orders').contentStyle).toEqual(options('help/index').contentStyle);
    }

    // Read-only linked and 1C access screens can still ask for an orders header.
    await act(async () => tree.root.findByType(ServicesHeaderSlotProvider).props.value.setHeaderOverride({ hidden: false, title: 'Заказ клиента' }));
    expect(options('client_orders').headerShown).toBe(true);
    expect(options('client_orders').header().props.title).toBe('Заказ клиента');
    expect(options('index').header().type).toBe('ServicesHomeHeader');
  } finally {
    await act(async () => { tree.unmount(); });
    os.restore();
  }
});
