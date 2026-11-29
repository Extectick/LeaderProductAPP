import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { AuthContext } from '../context/AuthContext';
import { apiClient } from '../utils/apiClient';
import AdminAlertsScreen from '../src/features/admin/AdminAlertsScreen';
import { alertSettingLabel } from '../src/features/admin/alertsApi';
import { useAdminAlertAccess } from '../src/features/admin/useAdminAlertAccess';
import { parseAdminAlertPush, adminAlertPushMatches } from '../src/features/admin/adminAlertPush';

jest.mock('../context/AuthContext', () => ({AuthContext: require('react').createContext(null)}));
jest.mock('../utils/apiClient', () => ({apiClient: jest.fn()}));
jest.mock('../hooks/useIsAdmin', () => ({useIsAdmin: () => ({isAdmin: true})}));
jest.mock('expo-router', () => ({useRouter: () => ({dismissTo: jest.fn()}), Redirect: 'Redirect'}));
jest.mock('expo-router/react-navigation', () => ({useIsFocused: () => true}));
jest.mock('react-native-safe-area-context', () => ({useSafeAreaInsets: () => ({top: 0, bottom: 0})}));
jest.mock('../src/features/help/helpTheme', () => ({useHelpTheme: () => ({})}));
jest.mock('../components/ui/AppScreenBlur', () => ({ScreenBlurProvider: 'ScreenBlurProvider', ScreenBlurTarget: 'ScreenBlurTarget'}));
jest.mock('../src/features/admin/redesign/AdminSceneHeader', () => ({AdminSceneHeader: 'AdminSceneHeader', ADMIN_HEADER_HEIGHT: 110}));
jest.mock('../src/features/admin/redesign/AdminDesignPrimitives', () => Object.fromEntries(
  ['DesignButton','DesignGroup','DesignHint','DesignList','DesignOption','DesignRow','DesignSheet'].map(name => [name,name])
));
jest.mock('@expo/vector-icons', () => ({Ionicons: 'Ionicons'}));

const profile = {id: 12, role: {id: 4}, currentProfileType: 'EMPLOYEE', profileStatus: 'ACTIVE', employeeProfile: {status: 'ACTIVE'}};
const rootRule = { trigger: 'onec_unavailable', title: '1С недоступна', description: 'Нет связи с 1С' };
const queueRule = {trigger: 'order_export_stalled', title: 'Остановилась отправка', description: 'Очередь заказов'};
const initial = {
  checkedAt: '2026-11-29T12:00:00Z',
  signalStatus: {onec_unavailable:'problem',order_export_stalled:'problem'},
  incidents: [
    {id: 1, trigger: rootRule.trigger, status: 'open', openedAt: '2026-11-29T11:25:00Z', detail: 'Нет ответа'},
    {id: 2, trigger: queueRule.trigger, status: 'open', openedAt: '2026-11-29T11:20:00Z', suppressedBy: rootRule.trigger, detail: 'Ждут 6 заказов'},
    {id: 3, trigger: queueRule.trigger, status: 'resolved', openedAt: '2026-11-28T10:00:00Z', resolvedAt:'2026-11-28T11:00:00Z', detail:'Задержка устранена'},
  ],
  rules:[rootRule, queueRule], preferences: [],
};
let tree: Renderer.ReactTestRenderer;
const api = apiClient as jest.Mock;
const render = (p = profile) => React.createElement(AuthContext.Provider, {value: {profile: p} as any}, React.createElement(AdminAlertsScreen));
async function mount(p = profile) { await act(async () => {tree = Renderer.create(render(p));}); }
const by = (prop: string, value: string) => tree.root.findByProps({[prop]: value});
const contains = (text: string) => JSON.stringify(tree.toJSON()).includes(text);
afterEach(async () => { if (tree) await act(async () => tree.unmount()); api.mockReset(); });

test('shows the root incident and history while suppressed child has no independent row', async () => {
  api.mockResolvedValue({ok: true, data: initial});
  await mount();
  expect(contains('Нет ответа')).toBe(true);
  expect(contains('Ждут 6 заказов')).toBe(false);
  expect(contains('Задержка устранена')).toBe(true);
  expect(api).toHaveBeenCalledWith('/api/admin/alerts', expect.objectContaining({expectedUserId: 12}));
});

test('snoozes one trigger and resumes all alerts through account-bound preferences API', async () => {
  api.mockResolvedValue({ok: true, data: initial}); await mount();
  for (const [row, choice, change] of [
    [rootRule.title,'Пауза на 1 час',{scope:rootRule.trigger,mode:'snoozed',minutes:60}],
    ['Все уведомления о сбоях','Отключить до ручного включения',{scope:'all',mode:'disabled'}],
    ['Все уведомления о сбоях','Включить уведомления',{scope:'all',mode:'enabled'}],
  ] as const) {
    await act(async () => by('title',row).props.onPress());
    await act(async () => by('title',choice).props.onPress());
    expect(api).toHaveBeenLastCalledWith('/api/admin/alerts/preferences',expect.objectContaining({method:'PATCH',expectedUserId:12,body:change}));
  }
});

test('denied direct route never shows incident detail, old account response cannot populate new session', async () => {
  let finish!: (value: unknown) => void;
  api.mockImplementationOnce(() => new Promise(resolve => {finish = resolve;})).mockResolvedValueOnce({ok:false,status:403});
  await mount();
  const signal = api.mock.calls[0][1].signal;
  await act(async () => tree.update(render({...profile,id:19})));
  expect(signal.aborted).toBe(true);
  await act(async () => finish({ok:true,data:initial}));
  expect(contains('Нет ответа')).toBe(false);
  expect(tree.root.findByType('Redirect' as any).props.href.pathname).toBe('/access-denied');
});

test('inactive employees do not request alerts even via direct URL', async () => {
  await mount({...profile,employeeProfile:{status:'BLOCKED'}});
  expect(api).not.toHaveBeenCalled();
  expect(tree.root.findByType('Redirect' as any).props.href.pathname).toBe('/access-denied');
});
test('alert push only opens for its active recipient and malformed recipients fail closed', () => {
  const push = parseAdminAlertPush({type:'ADMIN_ALERT',recipientUserId:'12'});
  expect(adminAlertPushMatches(push!.recipientUserId,12)).toBe(true);
  expect(adminAlertPushMatches(push!.recipientUserId,13)).toBe(false);
  expect(adminAlertPushMatches(push!.recipientUserId,null)).toBe(false);
  for (const raw of [{type:'ADMIN_ALERT'}, {type:'HELP_MESSAGE',recipientUserId:12}, {type:'ADMIN_ALERT',recipientUserId:true}]) expect(parseAdminAlertPush(raw)).toBeNull();
});
test('expired personal pause is displayed as enabled', () => {
  const setting = {scope:'all',mode:'snoozed',mutedUntil:'2026-12-01T10:00:00Z'} as const;
  expect(alertSettingLabel(setting,Date.parse('2026-12-01T09:00:00Z'))).toContain('Пауза до');
  expect(alertSettingLabel(setting,Date.parse('2026-12-01T10:00:00Z'))).toBe('Включены');
});

test('unknown and stale measurements are never shown as a healthy exchange', async () => {
  const data = {...initial, incidents: [], checkedAt: new Date().toISOString(),
    signalStatus: {onec_unavailable: 'unknown', order_export_stalled: 'unknown'}};
  api.mockResolvedValueOnce({ok:true,data}).mockResolvedValueOnce({ok:true,data:{...data, checkedAt:'2024-01-01T00:00:00Z'}});
  await mount(); expect(contains('недостаточно данных для проверки')).toBe(true);
  expect(contains('Активных сбоев нет')).toBe(false);
  await act(async () => by('accessibilityLabel','Обновить алерты').props.onPress());
  expect(contains('Данные устарели')).toBe(true);
});

test('inherited admin access uses server capability and loses it immediately on account change', async () => {
  let capability = '';
  function Probe({user}: {user: typeof profile}) {
    capability = useAdminAlertAccess(user as any).state;
    return null;
  }
  api.mockResolvedValueOnce({ok:true,data:{allowed:true}});
  await act(async () => { tree = Renderer.create(React.createElement(Probe,{user:profile})); });
  expect(capability).toBe('allowed');
  expect(api).toHaveBeenCalledWith('/api/admin/alerts/access',expect.objectContaining({expectedUserId:12}));
  let resolve!: (r: unknown) => void;
  api.mockImplementationOnce(() => new Promise(done => {resolve=done;}));
  await act(async () => tree.update(React.createElement(Probe,{user:{...profile,id:11}})));
  expect(capability).toBe('loading');
  await act(async () => resolve({ok:true,data:{allowed:false}}));
  expect(capability).toBe('denied');
});
