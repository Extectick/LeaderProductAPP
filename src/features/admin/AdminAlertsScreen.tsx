import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useIsFocused } from 'expo-router/react-navigation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AuthContext } from '@/context/AuthContext';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { alertEmployeeId } from './adminAlertPush';
import { ScreenBlurProvider, ScreenBlurTarget } from '@/components/ui/AppScreenBlur';
import { useHelpTheme } from '../help/helpTheme';
import { AdminSceneHeader, ADMIN_HEADER_HEIGHT } from './redesign/AdminSceneHeader';
import { DesignButton, DesignGroup, DesignHint, DesignList, DesignOption, DesignRow, DesignSheet } from './redesign/AdminDesignPrimitives';
import { alertSettingLabel, alertTime, isAlertMuted, requestAdminAlerts, type AdminAlerts, type AdminIncident, type AlertChange, type AlertScope } from './alertsApi';

export default function AdminAlertsScreen() {
  const auth = useContext(AuthContext);
  const { isAdmin } = useIsAdmin();
  const theme = useHelpTheme();
  if (auth?.isLoading) return <ActivityIndicator color={theme.accent}/>;
  const userId = alertEmployeeId(auth?.profile);
  if (!userId) {
    return <Redirect href={{pathname: '/access-denied', params: {reason: 'no_permission'}}}/>;
  }
  return <AlertsContent key={JSON.stringify([userId, auth?.profile?.role?.id])} userId={userId} directoryAllowed={isAdmin}/>;
}

function AlertsContent({ userId, directoryAllowed }: { userId: number; directoryAllowed: boolean }) {
  const t = useHelpTheme(), router = useRouter(), insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const [data, setData] = useState<AdminAlerts | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);
  const [scope, setScope] = useState<AlertScope | null>(null);
  const current = useRef<AbortController | null>(null);
  const saving = useRef(false);

  const load = useCallback(async (change?: AlertChange) => {
    if (current.current) {
      if (!change || saving.current) return;
      current.current.abort();
    }
    saving.current = Boolean(change);
    const controller = new AbortController();
    current.current = controller;
    setBusy(true);
    if (change) setScope(null);
    try {
      const result = await requestAdminAlerts(userId, controller.signal, change);
      if (controller.signal.aborted) return;
      if (!result.ok || !result.data) {
        if (result.status === 401 || result.status === 403) {
          setData(null);
          setDenied(true);
          return;
        }
        throw new Error(result.message || 'Не удалось связаться с сервером');
      }
      setData(result.data);
      setError('');
    } catch (e) {
      if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Не удалось получить ответ сервера');
    } finally {
      if (current.current === controller) {
        current.current = null;
        saving.current = false;
        setBusy(false);
      }
    }
  }, [userId]);

  useEffect(() => {
    if (!focused) return;
    const refresh = () => { if (AppState.currentState !== 'background' && AppState.currentState !== 'inactive') void load(); };
    refresh();
    const timer = setInterval(refresh, 60_000);
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') void load(); });
    return () => {
      clearInterval(timer);
      subscription.remove();
      current.current?.abort();
      current.current = null;
    };
  }, [focused, load]);

  if (denied) return <Redirect href={{pathname: '/access-denied', params: {reason: 'no_permission'}}}/>;
  const rules = data?.rules ?? [];
  const ruleName = (trigger: string) => rules.find(rule => rule.trigger === trigger)?.title ?? trigger;
  const stale = !data?.checkedAt || Date.now() - Date.parse(data.checkedAt) > 5 * 60_000;
  const setting = (key: AlertScope) => data?.preferences.find(p => p.scope === key);
  const open = data?.incidents.filter(item => item.status === 'open') ?? [];
  const history = data?.incidents.filter(item => item.status === 'resolved') ?? [];
  const hasRootCause = open.some(item => item.trigger === 'onec_unavailable');
  const unconfirmed = rules.filter(rule => data?.signalStatus?.[rule.trigger] !== 'ok'
    && !open.some(item => item.trigger === rule.trigger)
    && !(hasRootCause && rule.trigger === 'order_export_stalled'));
  const prefRow = (key: AlertScope, title: string, description?: string) =>
    <DesignRow key={key} title={title} subtitle={description} meta={alertSettingLabel(setting(key))}
      icon={key === 'all' ? 'notifications-outline' : 'options-outline'}
      onPress={() => { if (!saving.current) setScope(key); }}/>;
  const select = (mode: AlertChange['mode'], minutes?: number) => {
    if (scope) void load({scope, mode, ...(minutes ? {minutes} : {})});
  };
  const renderIncident = (item: AdminIncident) => <View key={item.id} style={styles.item}>
    <Text style={[styles.title, {color: t.text}]}>{ruleName(item.trigger)}</Text>
    <Text style={{color: t.text}}>{item.detail}</Text>
    <Text style={{color: t.muted}}>{alertTime(item.openedAt)}{item.resolvedAt ? ' — ' + alertTime(item.resolvedAt) : ''}</Text>
    {!!item.suppressedBy && <Text style={{color: t.muted}}>Уведомление объединено с «{ruleName(item.suppressedBy)}»</Text>}
  </View>;
  return <ScreenBlurProvider><View style={{flex: 1, backgroundColor: t.background}}>
    <ScreenBlurTarget style={{flex: 1}}><DesignList top={insets.top + ADMIN_HEADER_HEIGHT}>
      {!!error && <DesignHint error>{error}</DesignHint>}
      {busy && !data && <ActivityIndicator color={t.accent}/>}
      {data && <>
        <DesignHint>{data.checkedAt ? 'Последняя проверка ' + alertTime(data.checkedAt) : 'Ожидается первая проверка'}</DesignHint>
        {!!data.checkedAt && stale && <DesignHint>Данные устарели. Текущее состояние сервисов неизвестно.</DesignHint>}
        {!stale && unconfirmed.map(rule => <DesignHint key={rule.trigger}>{rule.title} — {data.signalStatus?.[rule.trigger] === 'problem' ? 'сбой ожидает подтверждения' : 'недостаточно данных для проверки'}.</DesignHint>)}
        <DesignGroup title="Активные сбои">
          {open.filter(item => !item.suppressedBy || !hasRootCause).map(renderIncident)}
          {hasRootCause && open.some(item => item.suppressedBy) && <Text style={[styles.item, {color: t.muted}]}>Задержка отправки заказов учтена в сбое связи с 1С.</Text>}
          {!open.length && <Text style={[styles.item, {color: t.text}]}>{stale || unconfirmed.length ? 'Нет подтверждённых активных сбоев' : 'Активных сбоев нет'}</Text>}
        </DesignGroup>
        <DesignGroup title="Мои уведомления">
          {prefRow('all', 'Все уведомления о сбоях')}
          {isAlertMuted(setting('all')) && <DesignHint>Общая настройка действует для всех триггеров.</DesignHint>}
          {rules.map(rule => prefRow(rule.trigger, rule.title, rule.description))}
        </DesignGroup>
        <DesignGroup title="История сбоев">{history.length ? history.map(renderIncident) :
          <Text style={[styles.item, {color: t.muted}]}>Завершённых сбоев пока нет</Text>}</DesignGroup>
      </>}
      {!busy && !data && <DesignButton label="Повторить загрузку" onPress={() => void load()}/>}
    </DesignList></ScreenBlurTarget>
    <AdminSceneHeader caption="Администрирование">
      <Pressable accessibilityRole="button" accessibilityLabel="Назад" onPress={() => router.dismissTo(directoryAllowed ? '/admin' : '/services')} style={[styles.circle, {backgroundColor: t.panel}]}><Ionicons name="chevron-back" size={24} color={t.text}/></Pressable>
      <Text accessibilityRole="header" style={[styles.heading, {color: t.text}]}>Алерты и триггеры</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Обновить алерты" disabled={busy} onPress={() => void load()} style={[styles.circle, {backgroundColor: t.panel}]}>
        {busy ? <ActivityIndicator color={t.accent}/> : <Ionicons name="refresh" size={22} color={t.text}/>}
      </Pressable>
    </AdminSceneHeader>
    {!!scope && <DesignSheet title={scope === 'all' ? 'Все уведомления о сбоях' : ruleName(scope)} onClose={() => setScope(null)}>
      <DesignOption title="Включить уведомления" onPress={() => select('enabled')}/>
      <DesignOption title="Пауза на 1 час" onPress={() => select('snoozed', 60)}/>
      <DesignOption title="Пауза на 8 часов" onPress={() => select('snoozed', 480)}/>
      <DesignOption title="Пауза на сутки" onPress={() => select('snoozed', 1440)}/>
      <DesignOption title="Отключить до ручного включения" onPress={() => select('disabled')}/>
    </DesignSheet>}
  </View></ScreenBlurProvider>;
}

const styles = StyleSheet.create({
  circle: {width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24},
  heading: {flex: 1, fontWeight: '600', fontSize: 18}, item: {padding: 16, gap: 6},
  title: {fontWeight: '600', fontSize: 16},
});
