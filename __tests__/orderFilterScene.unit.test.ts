import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { StyleSheet } from 'react-native';
import { AppConversationListRow } from '../components/ui/AppConversationListRow';
import { APP_TOOLBAR_LAYOUT } from '../components/ui/appToolbarLayout';
import { appSurfaceTokens } from '../components/ui/appSurfaceTokens';
import { OrderFilterChoice } from '../src/features/clientOrders/screen/mobile/OrderFilterScene';

jest.mock('../context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('../components/ui/AppListPanel', () => ({ AppListPanel: 'AppListPanel', AppListPanelHeader: 'AppListPanelHeader' }));
jest.mock('../src/features/help/components/HelpPrimitives', () => ({ HelpIcon: 'HelpIcon' }));
jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: 'MaterialCommunityIcons' }));

test('filter choice fills the panel on press without shrinking and keeps reset independent', async () => {
  const onPress = jest.fn();
  const onReset = jest.fn();
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(React.createElement(OrderFilterChoice, {
      label: 'Контрагент', value: 'Все контрагенты', icon: 'account-outline', onPress, onReset,
    }));
  });
  try {
    const row = tree.root.findByType(AppConversationListRow).findAll(node =>
      node.props.accessibilityLabel === 'Контрагент: Все контрагенты' && typeof node.props.style === 'function',
    )[0];
    const wrapper = tree.root.findAll(node => StyleSheet.flatten(node.props.style)?.marginHorizontal === -APP_TOOLBAR_LAYOUT.inset)[0];
    expect(wrapper).toBeDefined();
    expect(row.props.style({ pressed: true })).toMatchObject({
      transform: [{ scaleY: 1 }],
      paddingHorizontal: APP_TOOLBAR_LAYOUT.inset,
      paddingRight: APP_TOOLBAR_LAYOUT.inset + 40,
      backgroundColor: appSurfaceTokens(false).soft,
    });
    act(() => tree.root.findByType('HelpIcon' as any).props.onPress());
    expect(onReset).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
    act(() => row.props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
  } finally {
    await act(async () => tree.unmount());
  }
});
