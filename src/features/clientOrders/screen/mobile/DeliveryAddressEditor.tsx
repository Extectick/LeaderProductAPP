import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import type { ClientOrderDeliveryAddressOption } from '@/utils/clientOrdersService';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Searchbar, Surface, Text, TextInput } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  addressPoint,
  deliveryAddressIdentity,
  deliveryAddressLabel,
  initialDeliveryAddressForm,
  readDeliveryAddressForm,
  saveDeliveryAddressForm,
  searchDeliveryAddressSuggestions,
  type DeliveryAddressCommand,
  type DeliveryAddressSuggestion,
} from '../../lib/deliveryAddressEditor';
import type { useDeliveryAddressOperation } from '../../hooks/useDeliveryAddressOperation';

const TransportRouteMap = React.lazy(() => import('@/src/features/transportTasks/TransportRouteMap'));

type Props = {
  userId: string;
  counterpartyGuid: string;
  existing: ClientOrderDeliveryAddressOption | null;
  online: boolean;
  operation: ReturnType<typeof useDeliveryAddressOperation>;
  onClose: () => void;
};

export function DeliveryAddressEditor({ userId, counterpartyGuid, existing, online, operation, onClose }: Props) {
  const theme = useAppSurfaceTheme();
  const insets = useSafeAreaInsets();
  const addressId = deliveryAddressIdentity(existing);
  const [form, setForm] = React.useState(() => initialDeliveryAddressForm(existing));
  const [ready, setReady] = React.useState(false);
  const [dirty, setDirty] = React.useState(false);
  const [savingLocal, setSavingLocal] = React.useState(false);
  const [message, setMessage] = React.useState('');
  const [searchResult, setSearchResult] = React.useState<{
    query: string;
    items: DeliveryAddressSuggestion[];
    message?: string;
  } | null>(null);
  const restoring = React.useRef(true);
  React.useEffect(() => {
    let active = true;
    void readDeliveryAddressForm(userId, counterpartyGuid, addressId).then(saved => {
      if (active && saved) {
        setForm(saved);
        setDirty(true);
      }
    }).catch(() => {
      if (active) setMessage('Не удалось прочитать черновик адреса');
    }).finally(() => {
      if (active) {
        restoring.current = false;
        setReady(true);
      }
    });
    return () => { active = false; };
  }, [addressId, counterpartyGuid, userId]);

  const query = form.query.trim();
  const selectedAddressMatches = !!query && query === form.address.fullAddress;
  const maySearch = ready && online && query.length >= 3 && !selectedAddressMatches;
  const currentResult = maySearch && searchResult?.query === query ? searchResult : null;
  const suggestions = currentResult?.items ?? [];
  const searching = maySearch && !currentResult;
  React.useEffect(() => {
    if (!maySearch) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void searchDeliveryAddressSuggestions(counterpartyGuid, query, userId, controller.signal).then(items => {
        if (controller.signal.aborted) return;
        setSearchResult({ query, items, message: items.length ? '' : 'Адрес не найден. Уточните город, улицу и номер дома.' });
      }).catch(() => {
        if (!controller.signal.aborted) setSearchResult({
          query, items: [], message: 'Не удалось найти адрес. Проверьте подключение и попробуйте ещё раз.',
        });
      });
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [counterpartyGuid, maySearch, query, userId]);

  const { latitude, longitude } = form.address;
  const point = React.useMemo(() => addressPoint({ latitude, longitude }), [latitude, longitude]);
  const route = React.useMemo(() => selectedAddressMatches && point ? [{
    linkKey: `${point.latitude}:${point.longitude}`,
    address: form.address.fullAddress,
    ...point,
  }] : [], [form.address.fullAddress, point, selectedAddressMatches]);
  const blocked = !ready || savingLocal || operation.working || !!operation.pending;
  const isStoredLocation = !!existing && !form.address.suggestionId && form.address.fullAddress === deliveryAddressLabel(existing);
  const changedSinceDraft = !!existing && form.baseVersion !== undefined && existing.version !== form.baseVersion;
  const expired = operation.code === 'INVALID_ADDRESS_SUGGESTION';
  const versionConflict = operation.code === 'ADDRESS_VERSION_CONFLICT';
  const canSubmit = !changedSinceDraft && !expired && !versionConflict && selectedAddressMatches
    && (isStoredLocation || (!!form.address.suggestionId && !!point));

  const saveForm = async (close: boolean) => {
    if (restoring.current || savingLocal || operation.working) return;
    if (!dirty || operation.pending) {
      if (close) onClose();
      return;
    }
    setSavingLocal(true);
    try {
      await saveDeliveryAddressForm(userId, counterpartyGuid, addressId, form);
      if (close) onClose();
    } catch {
      setMessage('Не удалось сохранить черновик адреса на телефоне');
    } finally {
      setSavingLocal(false);
    }
  };

  const submit = async () => {
    if (blocked || !dirty) return;
    if (!online) {
      await saveForm(true);
      return;
    }
    if (!canSubmit) return;
    setSavingLocal(true);
    try {
      await saveDeliveryAddressForm(userId, counterpartyGuid, addressId, form);
      const change: Omit<DeliveryAddressCommand, 'counterpartyGuid' | 'operationId'> = {
        action: existing ? 'update' : 'create',
        ...(addressId ? { addressId, expectedVersion: form.baseVersion ?? existing?.version ?? undefined } : {}),
        address: {
          fullAddress: form.address.fullAddress,
          comment: form.address.comment.trim(),
          ...(!isStoredLocation && point ? { ...point, suggestionId: form.address.suggestionId } : {}),
        },
      };
      Keyboard.dismiss();
      await operation.submit(change);
    } catch {
      setMessage('Не удалось сохранить черновик адреса на телефоне');
    } finally {
      setSavingLocal(false);
    }
  };

  const pending = !!operation.pending;
  return (
    <Modal animationType="slide" onRequestClose={() => void saveForm(true)} testID="delivery-address-editor">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.root, { backgroundColor: theme.background, paddingTop: insets.top }]}
      >
        <Surface elevation={1} style={[styles.header, { backgroundColor: theme.headerSurface, borderColor: theme.line }]}>
          <View style={styles.titleRow}>
            <Pressable
              accessibilityLabel="Назад к адресам"
              accessibilityRole="button"
              disabled={operation.working || savingLocal}
              onPress={() => void saveForm(true)}
              style={[styles.back, { backgroundColor: theme.panel }]}
            >
              <MaterialCommunityIcons name="arrow-left" size={22} color={theme.text} />
            </Pressable>
            <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>
              {existing ? 'Редактировать адрес' : 'Добавить адрес'}
            </Text>
          </View>
          <Searchbar
            accessibilityLabel="Поиск адреса"
            clearAccessibilityLabel="Очистить поиск адреса"
            placeholder="Город, улица, дом"
            maxLength={150}
            value={form.query}
            editable={!blocked}
            loading={searching}
            onChangeText={value => {
              setForm(previous => ({ ...previous, query: value }));
              setDirty(true);
              setSearchResult(previous => previous?.query === value.trim() ? previous : null);
              setMessage('');
              operation.clearMessage();
            }}
            inputStyle={[styles.searchInput, { color: theme.text }]}
            placeholderTextColor={theme.muted}
            iconColor={theme.muted}
            style={[styles.search, { backgroundColor: theme.panel }]}
          />
        </Surface>

        <View style={styles.map}>
          <React.Suspense fallback={<ActivityIndicator style={styles.mapLoading} color={theme.accentText} />}>
            <TransportRouteMap route={route} selectedIndex={route.length ? 0 : null} showEmptyMap showHeader={false} framed={false} height="100%" />
          </React.Suspense>
          {suggestions.length > 0 && !blocked ? (
            <Surface elevation={2} style={[styles.suggestions, { backgroundColor: theme.surface, borderColor: theme.line }]}>
              <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="none" nestedScrollEnabled>
                {suggestions.map(item => (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    style={[styles.suggestion, { borderBottomColor: theme.line }]}
                    onPress={() => {
                      Keyboard.dismiss();
                      setForm(previous => ({
                        ...previous,
                        query: item.fullAddress,
                        address: {
                          fullAddress: item.fullAddress,
                          comment: previous.address.comment,
                          latitude: item.latitude,
                          longitude: item.longitude,
                          suggestionId: item.id,
                        },
                      }));
                      setDirty(true);
                      setSearchResult(null);
                      setMessage('');
                      operation.clearMessage();
                    }}
                  >
                    <MaterialCommunityIcons name="map-marker-outline" size={19} color={theme.accentText} />
                    <Text style={{ flex: 1, color: theme.text }}>{item.fullAddress}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </Surface>
          ) : null}
        </View>

        <Surface elevation={1} style={[styles.footer, {
          backgroundColor: theme.surface, borderColor: theme.line, paddingBottom: Math.max(12, insets.bottom),
        }]}>
          {selectedAddressMatches ? (
            <Text style={[styles.selection, { color: theme.text }]}>{form.address.fullAddress}</Text>
          ) : null}
          {selectedAddressMatches && !point ? (
            <Text style={{ color: theme.muted }}>Координаты не указаны. Адрес можно найти через поиск.</Text>
          ) : null}
          {existing && selectedAddressMatches && !isStoredLocation ? (
            <Text style={{ color: theme.muted }}>Проверьте новое место доставки на карте.</Text>
          ) : null}
          {changedSinceDraft ? (
            <View style={styles.versionNotice}>
              <Text style={{ color: theme.muted }}>
                Адрес изменился в 1С.
                {' '}Сейчас указан {deliveryAddressLabel(existing)}.
                {existing?.deliveryComment || existing?.comment ? ` Комментарий: ${existing.deliveryComment || existing.comment}` : ''}
              </Text>
              <Button disabled={blocked} onPress={() => {
                operation.clearMessage();
                setForm(previous => {
                  const latest = initialDeliveryAddressForm(existing);
                  return previous.address.suggestionId
                    ? { ...previous, baseVersion: latest.baseVersion }
                    : { ...latest, address: { ...latest.address, comment: previous.address.comment } };
                });
              }}>
                Продолжить с моими правками
              </Button>
            </View>
          ) : null}
          <TextInput
            label="Комментарий к доставке"
            accessibilityLabel="Комментарий к доставке"
            mode="outlined"
            value={form.address.comment}
            editable={!blocked}
            multiline
            maxLength={1600}
            onChangeText={comment => {
              setDirty(true);
              setForm(previous => ({ ...previous, address: { ...previous.address, comment } }));
            }}
            style={styles.comment}
          />
          {!online ? <Text style={{ color: theme.muted }}>Без сети можно сохранить черновик адреса на телефоне.</Text> : null}
          {message || currentResult?.message || operation.message ? (
            <Text accessibilityLiveRegion="polite" style={{ color: theme.muted }}>{message || currentResult?.message || operation.message}</Text>
          ) : null}
          {versionConflict && !changedSinceDraft ? (
            <Text style={{ color: theme.muted }}>Откройте адрес заново, чтобы сверить свою правку с 1С.</Text>
          ) : null}
          {expired ? (
            <Button mode="outlined" onPress={() => {
              operation.clearMessage();
              setMessage('');
              setForm(previous => ({ ...previous, address: { fullAddress: '', comment: previous.address.comment } }));
            }}>
              Найти адрес заново
            </Button>
          ) : null}
          {!ready ? <ActivityIndicator color={theme.accentText} /> : null}
          {pending ? (
            <Button
              mode="outlined"
              disabled={!online || operation.working}
              onPress={operation.canRetry ? operation.retry : operation.check}
            >
              {operation.canRetry ? 'Повторить отправку' : 'Проверить подтверждение 1С'}
            </Button>
          ) : (
            <Button
              mode="contained"
              buttonColor={theme.accentText}
              textColor="#FFFFFF"
              disabled={blocked || !dirty || (online && !canSubmit)}
              loading={savingLocal || operation.working}
              onPress={() => void submit()}
            >
              {online ? existing && !isStoredLocation ? 'Подтвердить новый адрес' : 'Сохранить в 1С' : 'Сохранить на телефоне'}
            </Button>
          )}
        </Surface>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingHorizontal: 14, paddingBottom: 10, gap: 8, borderBottomWidth: StyleSheet.hairlineWidth, zIndex: 1 },
  titleRow: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1, fontSize: 18, fontWeight: '800' },
  back: { height: 44, width: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  search: { borderRadius: 10, height: 44, alignItems: 'center' },
  searchInput: { minHeight: 0, fontSize: 16 },
  map: { flex: 1, minHeight: 72, overflow: 'hidden' },
  mapLoading: { flex: 1, alignSelf: 'center' },
  suggestions: {
    position: 'absolute', top: 4, left: 14, right: 14, maxHeight: '95%',
    borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden', zIndex: 2,
  },
  suggestion: {
    minHeight: 48, padding: 10, alignItems: 'center', flexDirection: 'row', gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  footer: { paddingHorizontal: 14, paddingTop: 10, gap: 8, borderTopWidth: StyleSheet.hairlineWidth },
  selection: { fontSize: 15, fontWeight: '700' },
  versionNotice: { gap: 4 },
  comment: { maxHeight: 90 },
});
