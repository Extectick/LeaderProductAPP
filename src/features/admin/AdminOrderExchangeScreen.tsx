import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AuthContext } from '@/context/AuthContext';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { ScreenBlurProvider, ScreenBlurTarget } from '@/components/ui/AppScreenBlur';
import { useHelpTheme } from '../help/helpTheme';
import { AdminSceneHeader, ADMIN_HEADER_HEIGHT } from './redesign/AdminSceneHeader';
import { DesignButton, DesignField, DesignGroup, DesignHint, DesignRow } from './redesign/AdminDesignPrimitives';
import { requestOrderExchange, type OrderExchangeFilters, type OrderExchangeItem, type OrderExchangePage } from './orderExchangeApi';

export default function AdminOrderExchangeScreen() {
  const auth = useContext(AuthContext);
  const { isAdmin, isCheckingAdmin } = useIsAdmin();
  const theme = useHelpTheme();
  const userId = auth?.profile?.id;

  if (isCheckingAdmin) return <ActivityIndicator color={theme.accent}/>;
  if (!isAdmin || !userId) return <Redirect href={{ pathname: '/access-denied', params: { reason: 'no_permission' } }}/>;
  return <OrderExchangeContent key={userId} userId={userId}/>;
}

const emptyFilters = { user: '', document: '' };

function OrderExchangeContent({ userId }: { userId: number }) {
  const theme = useHelpTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<OrderExchangeFilters>(emptyFilters);
  const [filters, setFilters] = useState<OrderExchangeFilters>(emptyFilters);
  const [page, setPage] = useState<OrderExchangePage | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [denied, setDenied] = useState(false);
  const current = useRef<AbortController | null>(null);

  const load = useCallback(async (search: OrderExchangeFilters, before: string | null) => {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    setBusy(true);
    setError('');
    if (!before) {
      setFilters(search);
      setPage(null);
      setExpanded(null);
    }
    try {
      const result = await requestOrderExchange(userId, search, before, controller.signal);
      if (controller.signal.aborted) return;
      if (result.status === 401 || result.status === 403) {
        setDenied(true);
        return;
      }
      if (!result.ok || !Array.isArray(result.data?.items)) {
        setError('Не удалось загрузить журнал обмена');
        return;
      }
      const nextPage = result.data;
      setPage(previous => {
        if (!before || !previous) return nextPage;
        const seen = new Set(previous.items.map(item => item.id));
        return { ...nextPage, items: [...previous.items, ...nextPage.items.filter(item => !seen.has(item.id))] };
      });
    } catch {
      if (!controller.signal.aborted) setError('Не удалось загрузить журнал обмена');
    } finally {
      if (current.current === controller && !controller.signal.aborted) {
        current.current = null;
        setBusy(false);
      }
    }
  }, [userId]);

  useEffect(() => {
    void load(emptyFilters, null);
    return () => current.current?.abort();
  }, [load]);

  function applyFilters(search: OrderExchangeFilters) {
    Keyboard.dismiss();
    void load(search, null);
  }

  if (denied) return <Redirect href={{ pathname: '/access-denied', params: { reason: 'no_permission' } }}/>;

  return <ScreenBlurProvider>
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <ScreenBlurTarget style={{ flex: 1 }}>
        <FlatList
          contentContainerStyle={{ paddingTop: insets.top + ADMIN_HEADER_HEIGHT, paddingBottom: insets.bottom + 24 }}
          keyboardShouldPersistTaps="handled"
          data={page?.items ?? []}
          keyExtractor={item => item.id}
          ListHeaderComponent={<>
            <DesignGroup>
              <DesignField label="Сотрудник — имя или ID" value={draft.user} onChangeText={user => setDraft(previous => ({ ...previous, user }))}/>
              <DesignField label="Документ — номер или ID" value={draft.document} onChangeText={document => setDraft(previous => ({ ...previous, document }))}/>
            </DesignGroup>
            <View style={styles.buttons}>
              <DesignButton label="Применить фильтры" onPress={() => applyFilters(draft)}/>
              <DesignButton label="Сбросить" secondary onPress={() => {
                setDraft(emptyFilters);
                applyFilters(emptyFilters);
              }}/>
            </View>
          </>}
          renderItem={({ item }) => <OrderExchangeRow item={item} open={expanded === item.id}
            onPress={() => setExpanded(previous => previous === item.id ? null : item.id)}/>}
          ListEmptyComponent={page && !busy ? <DesignHint>Записей не найдено</DesignHint> : null}
          ListFooterComponent={<>
            {busy && <ActivityIndicator style={styles.buttons} color={theme.accent}/>}
            {!!error && <DesignHint error>{error}</DesignHint>}
            {!busy && (page?.nextCursor || error) ? <View style={styles.buttons}>
              <DesignButton label={error ? 'Повторить загрузку' : 'Загрузить ещё'} secondary
                onPress={() => void load(filters, page?.nextCursor ?? null)}/>
            </View> : null}
          </>}
        />
      </ScreenBlurTarget>
      <AdminSceneHeader caption="Администрирование">
        <Pressable accessibilityRole="button" accessibilityLabel="Назад" onPress={() => router.dismissTo('/admin')}
          style={[styles.circle, { backgroundColor: theme.panel }]}>
          <Ionicons name="chevron-back" size={24} color={theme.text}/>
        </Pressable>
        <Text accessibilityRole="header" style={[styles.heading, { color: theme.text }]}>Журнал обмена заказов</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Обновить журнал" disabled={busy}
          onPress={() => applyFilters(filters)} style={[styles.circle, { backgroundColor: theme.panel }]}>
          <Ionicons name="refresh" size={22} color={theme.text}/>
        </Pressable>
      </AdminSceneHeader>
    </View>
  </ScreenBlurProvider>;
}

function OrderExchangeRow({ item, open, onPress }: { item: OrderExchangeItem; open: boolean; onPress: () => void }) {
  const theme = useHelpTheme();
  const employee = [item.userName, item.userId == null ? null : `ID ${item.userId}`].filter(Boolean).join(' · ');
  const date = new Date(item.at).toLocaleString('ru-RU');
  const version = [item.appVersion && `Приложение ${item.appVersion}`, item.otaVersion && `OTA ${item.otaVersion}`]
    .filter(Boolean).join(' · ');

  return <DesignGroup>
    <DesignRow title={`${item.method} ${item.path}`} subtitle={[`${item.status} · ${item.durationMs} мс`, employee].filter(Boolean).join(' · ')}
      meta={date} icon={item.status >= 400 ? 'alert-circle-outline' : 'swap-horizontal-outline'} onPress={onPress}
      expanded={open} trailing={<Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={theme.muted}/>}/>
    {open && <View style={styles.details}>
      {!!version && <Text selectable style={{ color: theme.muted }}>{version}</Text>}
      <Text style={{ color: theme.muted }}>Чувствительные данные скрыты. Тела могут быть сокращены.</Text>
      <RequestDetails request={item.request} response={item.response}/>
      {item.onec.map((entry, index) => <View key={index} style={styles.exchange}>
        <Text selectable style={{ color: theme.text, fontWeight: '600' }}>1С · {entry.path} · {entry.status} · {entry.durationMs} мс</Text>
        <RequestDetails request={entry.request} response={entry.response}/>
      </View>)}
    </View>}
  </DesignGroup>;
}

function RequestDetails({ request, response }: { request: unknown; response: unknown }) {
  const theme = useHelpTheme();
  return <View style={styles.exchange}>
    {([['Запрос', request], ['Ответ', response]] as const).map(([label, value]) => <View key={label} style={styles.payload}>
      <Text style={{ color: theme.text, fontWeight: '600' }}>{label}</Text>
      <Text selectable style={{ color: theme.text, backgroundColor: theme.panel, padding: 10, borderRadius: 8 }}>
        {value == null ? '—' : typeof value === 'string' ? value : JSON.stringify(value, null, 2)}
      </Text>
    </View>)}
  </View>;
}

const styles = StyleSheet.create({
  circle: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24 },
  heading: { flex: 1, fontWeight: '600', fontSize: 18 },
  buttons: { marginHorizontal: 16, marginTop: 12, gap: 8 },
  details: { padding: 16, gap: 12 },
  exchange: { gap: 8 },
  payload: { gap: 4 },
});
