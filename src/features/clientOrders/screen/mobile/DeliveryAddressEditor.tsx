import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import { HelpIcon } from '@/src/features/help/components/HelpPrimitives';
import { useHelpKeyboardInset } from '@/src/features/help/useHelpKeyboardInset';
import type { ClientOrderDeliveryAddressOption } from '@/utils/clientOrdersService';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import React from 'react';
import { AccessibilityInfo, Dimensions, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { ActivityIndicator, Button, Searchbar, Surface, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  addressPoint,
  deliveryAddressFormPoint,
  deliveryAddressIdentity,
  deliveryAddressLabel,
  formatDeliveryAddressComment,
  formatDeliveryAddressTimeInput,
  initialDeliveryAddressForm,
  readDeliveryAddressForm,
  saveDeliveryAddressCoordinates,
  saveDeliveryAddressForm,
  searchDeliveryAddressSuggestions,
  validDeliveryAddressWorkingHours,
  type DeliveryAddressCommand,
  type DeliveryAddressPoint,
  type DeliveryAddressSuggestion,
  type DeliveryAddressWorkingHours,
} from '../../lib/deliveryAddressEditor';
import type { useDeliveryAddressOperation } from '../../hooks/useDeliveryAddressOperation';

const TransportRouteMap = React.memo(React.lazy(() => import('@/src/features/transportTasks/TransportRouteMap')));

type Props = {
  sidePanel: boolean;
  userId: string;
  counterpartyGuid: string;
  existing: ClientOrderDeliveryAddressOption | null;
  online: boolean;
  operation: ReturnType<typeof useDeliveryAddressOperation>;
  onCoordinatesSaved: (address: ClientOrderDeliveryAddressOption, point: DeliveryAddressPoint) => void;
  onClose: () => void;
};

export function DeliveryAddressEditor({
  sidePanel: wideLayout, userId, counterpartyGuid, existing, online, operation, onCoordinatesSaved, onClose,
}: Props) {
  const theme = useAppSurfaceTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // A resized Android window can become wider than tall while the keyboard is up.
  const screen = Dimensions.get('screen');
  const bottomPanel = screen.height >= screen.width;
  const sidePanel = wideLayout && !bottomPanel;
  const panel = sidePanel || bottomPanel;
  const panelWidth = Math.min(484, Math.max(352, Math.round(width * 0.4))) + insets.left;
  const endTime = React.useRef<TextInput>(null);
  const bounds = React.useRef<View>(null);
  const [keyboardInset, setKeyboardInset] = React.useState(0);
  const [headerHeight, setHeaderHeight] = React.useState(insets.top + 78);
  const measureKeyboard = useHelpKeyboardInset(bounds, true, setKeyboardInset);
  const addressId = deliveryAddressIdentity(existing);
  const [form, setForm] = React.useState(() => initialDeliveryAddressForm(existing));
  const [ready, setReady] = React.useState(false);
  const [dirty, setDirty] = React.useState(false);
  const [savingLocal, setSavingLocal] = React.useState(false);
  const [message, setMessage] = React.useState('');
  const [dismissedError, setDismissedError] = React.useState('');
  const [copiedError, setCopiedError] = React.useState('');
  const [locationSearchQuery, setLocationSearchQuery] = React.useState('');
  const [pickingPoint, setPickingPoint] = React.useState(false);
  const [pickedPoint, setPickedPoint] = React.useState<DeliveryAddressPoint | null>(null);
  const [pointError, setPointError] = React.useState('');
  const [savingPoint, setSavingPoint] = React.useState(false);
  const pointRequest = React.useRef<AbortController | null>(null);
  React.useEffect(() => () => pointRequest.current?.abort(), []);
  const pickPoint = React.useCallback((coordinate: DeliveryAddressPoint) => {
    if (pointRequest.current) return;
    setPickedPoint(addressPoint(coordinate));
    setPointError('');
  }, []);
  const [searchResult, setSearchResult] = React.useState<{
    query: string;
    items: DeliveryAddressSuggestion[];
    message?: string;
    error?: string;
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
  React.useEffect(() => {
    if (ready && !dirty && existing) setForm(initialDeliveryAddressForm(existing));
  }, [dirty, existing, ready]);

  const query = form.query.trim();
  const selectedAddressMatches = !!query && query === form.address.fullAddress;
  const point = React.useMemo(() => deliveryAddressFormPoint(form.address, existing), [existing, form.address]);
  const missingPoint = selectedAddressMatches && !point;
  const maySearch = ready && online && query.length >= 3
    && (!selectedAddressMatches || (missingPoint && locationSearchQuery === query));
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
          query, items: [], error: 'Не удалось найти адрес. Проверьте подключение и попробуйте ещё раз.',
        });
      });
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [counterpartyGuid, maySearch, query, userId]);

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
  const canPickPoint = online && !blocked && !changedSinceDraft && !versionConflict && missingPoint
    && isStoredLocation && existing?.canManage === true && !!existing.guid;

  const closePointPicker = () => {
    if (pointRequest.current) return;
    setPickingPoint(false);
    setPickedPoint(null);
    setPointError('');
  };

  const confirmPoint = async () => {
    if (!canPickPoint || !existing?.guid || !pickedPoint || pointRequest.current) return;
    const controller = new AbortController();
    pointRequest.current = controller;
    setSavingPoint(true);
    setPointError('');
    try {
      const savedPoint = await saveDeliveryAddressCoordinates({
        counterpartyGuid, addressGuid: existing.guid, fullAddress: deliveryAddressLabel(existing), ...pickedPoint,
      }, userId, controller.signal);
      if (controller.signal.aborted) return;
      onCoordinatesSaved(existing, savedPoint);
      setPickingPoint(false);
      setPickedPoint(null);
      setLocationSearchQuery('');
    } catch (error) {
      if (!controller.signal.aborted) setPointError(error instanceof Error ? error.message : 'Не удалось сохранить точку доставки');
    } finally {
      pointRequest.current = null;
      if (!controller.signal.aborted) setSavingPoint(false);
    }
  };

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
    setMessage('');
    setDismissedError('');
    setCopiedError('');
    if (!online) {
      await saveForm(true);
      return;
    }
    if (!canSubmit) return;
    if (!validDeliveryAddressWorkingHours(form.workingHours)) {
      setMessage('Укажите начало и конец рабочего времени в формате ЧЧ:ММ.');
      return;
    }
    const comment = formatDeliveryAddressComment(form);
    if (comment.length > 500) {
      setMessage('Время работы и комментарий вместе должны занимать не более 500 символов.');
      return;
    }
    setSavingLocal(true);
    try {
      await saveDeliveryAddressForm(userId, counterpartyGuid, addressId, form);
      const change: Omit<DeliveryAddressCommand, 'counterpartyGuid' | 'operationId'> = {
        action: existing ? 'update' : 'create',
        ...(addressId ? { addressId, expectedVersion: form.baseVersion ?? existing?.version ?? undefined } : {}),
        address: {
          fullAddress: form.address.fullAddress,
          comment,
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
  const waitingForConfirmation = pending && online && !operation.errorMessage;
  const saving = savingLocal || (operation.working && !operation.errorMessage) || waitingForConfirmation;
  const storedComment = existing?.deliveryComment || existing?.comment;
  const conflictMessage = changedSinceDraft
    ? `Адрес изменился в 1С. Сейчас указан ${deliveryAddressLabel(existing)}.${storedComment ? ` Комментарий: ${storedComment}` : ''}`
    : versionConflict ? 'Откройте адрес заново, чтобы сверить свою правку с 1С.' : '';
  const errorText = [message || operation.errorMessage || currentResult?.error, conflictMessage].filter(Boolean).join('\n');
  const showError = !saving && !!errorText && errorText !== dismissedError;
  const checkLabel = operation.canRetry ? 'Повторить отправку' : 'Проверить подтверждение 1С';
  const saveLabel = !online ? 'Сохранить на телефоне'
    : existing && !isStoredLocation ? 'Подтвердить новый адрес' : 'Сохранить в 1С';
  const copyError = async () => {
    try {
      if (await Clipboard.setStringAsync(errorText) === false) throw new Error();
      setCopiedError(errorText);
      AccessibilityInfo.announceForAccessibility('Ошибка скопирована');
    } catch {
      AccessibilityInfo.announceForAccessibility('Не удалось скопировать ошибку');
    }
  };
  const updateWorkingHours = (field: keyof DeliveryAddressWorkingHours, value: string) => {
    const previousTime = form.workingHours[field];
    const time = formatDeliveryAddressTimeInput(value, previousTime, field === 'to');
    if (time === previousTime) return;
    setDirty(true);
    setMessage('');
    setDismissedError('');
    setForm(previous => ({ ...previous, workingHours: { ...previous.workingHours, [field]: time } }));
    if (field === 'from' && time.length === 5 && previousTime.length < 5 && !form.workingHours.to) {
      endTime.current?.focus();
    }
  };
  const fields = (
    <View pointerEvents="box-none" style={{ paddingHorizontal: 8, paddingTop: 8, paddingBottom: (keyboardInset ? 0 : insets.bottom) + 8 }}>
      {panel && selectedAddressMatches ? (
        <View style={styles.addressSummary}>
          <MaterialCommunityIcons name="map-marker-outline" size={20} color={theme.accentText} />
          <Text selectable style={[styles.addressText, { color: theme.text }]}>{form.address.fullAddress}</Text>
        </View>
      ) : null}
      {!saving && (!online || (selectedAddressMatches && (!point || (existing && !isStoredLocation)))
        || changedSinceDraft || expired) ? (
        <View style={[styles.notice, { backgroundColor: theme.panel }]}>
          {!online ? <Text style={{ color: theme.text }}>Без сети адрес сохранится как черновик на телефоне.</Text> : null}
          {missingPoint ? (
            <>
              <Text style={{ color: theme.text }}>Координаты не указаны.</Text>
              {canPickPoint ? (
                <Button icon="map-marker-plus-outline" onPress={() => {
                  Keyboard.dismiss();
                  setPickingPoint(true);
                }}>Указать точку на карте</Button>
              ) : null}
              {online && !maySearch && query.length >= 3 ? (
                <Button disabled={blocked} onPress={() => setLocationSearchQuery(query)}>Найти по адресу</Button>
              ) : null}
            </>
          ) : null}
          {existing && selectedAddressMatches && !isStoredLocation ? (
            <Text style={{ color: theme.text }}>Проверьте новое место доставки на карте.</Text>
          ) : null}
          {changedSinceDraft ? (
            <Button disabled={blocked} onPress={() => {
              operation.clearMessage();
              setForm(previous => {
                const latest = initialDeliveryAddressForm(existing);
                return previous.address.suggestionId
                  ? { ...previous, baseVersion: latest.baseVersion }
                  : { ...latest, workingHours: previous.workingHours, address: { ...latest.address, comment: previous.address.comment } };
              });
            }}>
              Продолжить с моими правками
            </Button>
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
        </View>
      ) : null}
      <View style={[styles.hoursRow, { backgroundColor: theme.panel }]}>
        <Text style={[styles.hoursLabel, { color: theme.text }]}>Время работы</Text>
        <Text style={{ color: theme.muted }}>с</Text>
        <TextInput
          selectTextOnFocus
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => endTime.current?.focus()}
          accessibilityLabel="Начало рабочего времени"
          testID="delivery-address-work-from"
          placeholder="ЧЧ:ММ"
          placeholderTextColor={theme.muted}
          value={form.workingHours.from}
          onChangeText={value => updateWorkingHours('from', value)}
          editable={!blocked}
          keyboardType="number-pad"
          underlineColorAndroid="transparent"
          style={[styles.clock, { color: theme.text }]}
        />
        <Text style={{ color: theme.muted }}>до</Text>
        <TextInput
          selectTextOnFocus
          ref={endTime}
          accessibilityLabel="Конец рабочего времени"
          testID="delivery-address-work-to"
          placeholder="ЧЧ:ММ"
          placeholderTextColor={theme.muted}
          value={form.workingHours.to}
          onChangeText={value => updateWorkingHours('to', value)}
          editable={!blocked}
          keyboardType="number-pad"
          underlineColorAndroid="transparent"
          style={[styles.clock, { color: theme.text }]}
        />
      </View>
      {showError ? (
        <View testID="delivery-address-error" style={[styles.errorPanel, { backgroundColor: theme.panel, borderColor: theme.line }]}>
          <View style={styles.errorHeader}>
            <Text style={[styles.errorTitle, { color: theme.danger }]}>Ошибка</Text>
            <HelpIcon
              name={copiedError === errorText ? 'checkmark' : 'copy-outline'}
              label={copiedError === errorText ? 'Ошибка скопирована' : 'Скопировать ошибку'}
              color={theme.text}
              size={18}
              onPress={() => void copyError()}
            />
            <HelpIcon name="close" label="Закрыть ошибку" color={theme.text} size={20} onPress={() => setDismissedError(errorText)} />
          </View>
          <ScrollView style={styles.errorScroll} nestedScrollEnabled keyboardShouldPersistTaps="handled">
            <Text selectable accessibilityLiveRegion="polite" style={[styles.errorText, { color: theme.text }]}>
              {errorText}
            </Text>
          </ScrollView>
        </View>
      ) : null}
      <View pointerEvents="box-none" style={[styles.commentRow, panel && styles.panelCommentRow]}>
        <TextInput
          placeholder="Комментарий"
          accessibilityLabel="Комментарий"
          placeholderTextColor={theme.muted}
          underlineColorAndroid="transparent"
          value={form.address.comment}
          editable={!blocked}
          multiline
          numberOfLines={1}
          maxLength={1600}
          onChangeText={comment => {
            setDirty(true);
            setForm(previous => ({ ...previous, address: { ...previous.address, comment } }));
          }}
          style={[styles.comment, panel && styles.panelComment, { backgroundColor: theme.panel, color: theme.text }]}
        />
        {!ready || saving ? (
          <ActivityIndicator color={theme.accentText} style={[styles.action, styles.progress, { backgroundColor: theme.panel }]} />
        ) : pending ? (
          <HelpIcon
            name="refresh-outline"
            label={checkLabel}
            color={theme.accentText}
            disabled={!online || operation.working}
            onPress={() => {
              setDismissedError('');
              setCopiedError('');
              if (operation.canRetry) operation.retry();
              else operation.check();
            }}
            style={{ ...styles.action, backgroundColor: theme.panel }}
          />
        ) : panel ? (
          <Button mode="contained" icon="content-save-outline" disabled={blocked || !dirty || (online && !canSubmit)}
            contentStyle={styles.saveContent} onPress={() => void submit()}>
            {saveLabel}
          </Button>
        ) : (
          <HelpIcon
            name="save-outline"
            label={saveLabel}
            color={theme.accentText}
            disabled={blocked || !dirty || (online && !canSubmit)}
            onPress={() => void submit()}
            style={{ ...styles.action, backgroundColor: theme.panel }}
          />
        )}
      </View>
    </View>
  );
  if (pickingPoint) {
    return (
      <Modal animationType="slide" statusBarTranslucent onRequestClose={closePointPicker} testID="delivery-address-editor">
        <View style={[styles.root, { backgroundColor: theme.background, paddingTop: insets.top, paddingBottom: insets.bottom }]}>
          <View style={[styles.pointHeader, { paddingLeft: insets.left + 8, paddingRight: insets.right + 8 }]}>
            <HelpIcon name="arrow-back" label="Вернуться к адресу" color={theme.text} disabled={savingPoint} onPress={closePointPicker} />
            <View style={styles.root}>
              <Text accessibilityRole="header" style={{ color: theme.text }}>Укажите точку доставки</Text>
              <Text style={{ color: theme.muted }}>{deliveryAddressLabel(existing)}</Text>
            </View>
          </View>
          <View pointerEvents={savingPoint ? 'none' : 'auto'} style={[styles.root, styles.map]}>
            <React.Suspense fallback={<ActivityIndicator style={styles.mapLoading} color={theme.accentText} />}>
              <TransportRouteMap
                departurePickMode
                draftPointLabel="Выбранная точка доставки"
                onPickDeparturePoint={pickPoint}
                showEmptyMap
                showHeader={false}
                framed={false}
                height="100%"
              />
            </React.Suspense>
          </View>
          <View style={[styles.pointFooter, { paddingLeft: insets.left + 12, paddingRight: insets.right + 12 }]}>
            <Text accessibilityLiveRegion="polite" style={{ color: pointError ? theme.danger : theme.text }}>
              {pointError || (!online ? 'Для сохранения точки подключитесь к интернету.' : pickedPoint
                ? `${pickedPoint.latitude.toFixed(6)}, ${pickedPoint.longitude.toFixed(6)}`
                : 'Нажмите на место доставки на карте.')}
            </Text>
            <Button mode="contained" disabled={!canPickPoint || !pickedPoint || savingPoint} loading={savingPoint}
              onPress={() => void confirmPoint()}>
              Сохранить точку доставки
            </Button>
          </View>
        </View>
      </Modal>
    );
  }
  return (
    <Modal animationType="slide" statusBarTranslucent onRequestClose={() => void saveForm(true)} testID="delivery-address-editor">
      <View ref={bounds} collapsable={false} onLayout={measureKeyboard} style={[styles.root, { backgroundColor: theme.background }]}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.root, { marginBottom: keyboardInset }]}
        >
          <View style={[bottomPanel ? styles.root : StyleSheet.absoluteFill, styles.map, sidePanel && { left: panelWidth, right: insets.right }]}>
            <React.Suspense fallback={<ActivityIndicator style={styles.mapLoading} color={theme.accentText} />}>
              <TransportRouteMap
                route={route}
                selectedIndex={route.length ? 0 : null}
                controlsTopInset={panel ? insets.top + 8 : headerHeight}
                showEmptyMap
                showHeader={false}
                framed={false}
                height="100%"
              />
            </React.Suspense>
          </View>
          <View pointerEvents="box-none" style={[
            bottomPanel ? styles.bottomPanel : styles.root,
            sidePanel && {
              width: panelWidth, paddingLeft: insets.left + 8, paddingRight: 8,
              backgroundColor: theme.background, borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: theme.line,
            },
            bottomPanel && { backgroundColor: theme.background, borderTopColor: theme.line },
          ]}>
            <View
              pointerEvents="box-none"
              onLayout={event => setHeaderHeight(event.nativeEvent.layout.height)}
              style={[styles.header, { paddingTop: bottomPanel ? 6 : insets.top + 6 }]}
            >
              <Text accessibilityRole="header" style={[styles.title, panel && styles.panelTitle, { color: theme.text }]}>
                {existing ? 'Редактировать адрес' : 'Добавить адрес'}
              </Text>
              <View style={styles.searchRow}>
                <HelpIcon
                  name="arrow-back"
                  label="Назад к адресам"
                  color={theme.text}
                  disabled={operation.working || savingLocal}
                  onPress={() => void saveForm(true)}
                  style={{ ...styles.action, backgroundColor: theme.panel }}
                />
                <Searchbar
                  searchAccessibilityLabel="Поиск адреса"
                  clearAccessibilityLabel="Очистить поиск адреса"
                  placeholder="Город, улица, дом"
                  maxLength={150}
                  value={form.query}
                  editable={!blocked}
                  loading={searching}
                  onChangeText={value => {
                    setForm(previous => ({ ...previous, query: value }));
                    setLocationSearchQuery('');
                    setDirty(true);
                    setSearchResult(previous => previous?.query === value.trim() ? previous : null);
                    setMessage('');
                    setDismissedError('');
                    setCopiedError('');
                    operation.clearMessage();
                  }}
                  inputStyle={[styles.searchInput, { color: theme.text }]}
                  placeholderTextColor={theme.muted}
                  iconColor={theme.muted}
                  style={[styles.search, { backgroundColor: theme.panel }]}
                />
              </View>
            </View>

            <View pointerEvents="box-none" style={[styles.results, bottomPanel && styles.bottomResults, panel && !maySearch && styles.compactResults]}>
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
              ) : currentResult?.message ? (
                <Text accessibilityLiveRegion="polite" style={[styles.notice, { color: theme.text, backgroundColor: theme.panel }]}>
                  {currentResult.message}
                </Text>
              ) : null}
            </View>

            <View pointerEvents="box-none" style={sidePanel ? styles.root : bottomPanel ? styles.bottomFields : undefined}>
              {panel ? (
                <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                  {fields}
                </ScrollView>
              ) : fields}
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  pointHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  pointFooter: { gap: 8, paddingVertical: 8 },
  panelTitle: { fontSize: 18, lineHeight: 26, marginVertical: 6 },
  bottomPanel: { maxHeight: '86%', flexShrink: 1, paddingHorizontal: 6, borderTopWidth: StyleSheet.hairlineWidth },
  bottomResults: { flex: 0, flexShrink: 1, maxHeight: 180 },
  bottomFields: { flexShrink: 1, minHeight: 0 },
  compactResults: { flex: 0 },
  addressSummary: { flexDirection: 'row', gap: 8, marginHorizontal: 8, marginBottom: 16, marginTop: 4 },
  addressText: { flex: 1, fontSize: 15, lineHeight: 21 },
  panelCommentRow: { flexDirection: 'column', alignItems: 'stretch', gap: 14 },
  panelComment: { flex: 0, minHeight: 84, paddingVertical: 12, textAlignVertical: 'top', borderRadius: 16 },
  saveContent: { minHeight: 46 },
  header: { paddingHorizontal: 8, gap: 4, paddingBottom: 6 },
  title: { marginHorizontal: 8, fontSize: 13, lineHeight: 18, fontWeight: '700' },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  action: { height: 44, width: 44, borderRadius: 22 },
  search: { flex: 1, minWidth: 0, borderRadius: 22, height: 44, alignItems: 'center' },
  searchInput: { minHeight: 0, fontSize: 15, paddingVertical: 0, includeFontPadding: false },
  map: { justifyContent: 'center' },
  mapLoading: { alignSelf: 'center' },
  results: { flex: 1, minHeight: 0, paddingHorizontal: 8 },
  suggestions: {
    flexShrink: 1, maxHeight: '100%',
    borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden', zIndex: 2,
  },
  suggestion: {
    minHeight: 48, padding: 10, alignItems: 'center', flexDirection: 'row', gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  notice: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, gap: 4, marginBottom: 6 },
  hoursRow: {
    flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6,
    borderRadius: 22, paddingHorizontal: 14, minHeight: 44,
  },
  hoursLabel: { flex: 1, fontSize: 14, fontWeight: '600' },
  clock: { fontVariant: ['tabular-nums'], minWidth: 54, minHeight: 44, fontSize: 15, textAlign: 'center', paddingVertical: 0 },
  errorPanel: { borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, marginBottom: 6 },
  errorHeader: { flexDirection: 'row', alignItems: 'center', paddingLeft: 12, paddingRight: 2 },
  errorTitle: { flex: 1, fontSize: 13, fontWeight: '700' },
  errorScroll: { maxHeight: 68, flexGrow: 0 },
  errorText: { paddingHorizontal: 12, paddingBottom: 8, fontSize: 13, lineHeight: 18 },
  commentRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  comment: {
    flex: 1, minWidth: 0, height: 44, borderRadius: 22, paddingHorizontal: 14,
    paddingVertical: 0, fontSize: 15, includeFontPadding: false, textAlignVertical: 'center',
  },
  progress: { alignItems: 'center', justifyContent: 'center' },
});
