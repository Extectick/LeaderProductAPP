import React from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { AppListPanelHeader } from '@/components/ui/AppListPanel';
import { AppWorkspaceHeader } from '@/components/ui/AppWorkspaceHeader';
import { APP_TOOLBAR_LAYOUT } from '@/components/ui/appToolbarLayout';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import { HelpDropdown, HelpDropdownAction } from '@/src/features/help/components/HelpDropdown';
import { HelpMoreCloseButton } from '@/src/features/help/components/HelpMoreCloseButton';
import { HelpIcon } from '@/src/features/help/components/HelpPrimitives';
import { getClientOrdersDiagnostic } from '@/utils/clientOrdersService';
import { getClientOrdersSearchTextInputProps } from '../../lib/clientOrdersSearchInput';
import { formatOrdersOfflineDataStamp } from '../../lib/ordersOfflineDataStamp';
import { describeOrderListFailure, formatOrderListDiagnostic, type OrderListDiagnostic } from '../../lib/orderListDiagnostics';
import { normalizeClientOrderUserErrorMessage, withColorOpacity } from '../../lib/orderPresentation';
import { OFFLINE_SYNC_RETRY_MESSAGE } from '../../offline/offlineSyncError';
import { CLIENT_ORDERS_SEARCH_SETTLE_MS } from '../../lib/clientOrdersListQuery';
import type { OfflineSyncTransfer } from '../../offline/offlineOrdersSync';
import type { useClientOrdersWorkspace } from '../../hooks/useClientOrdersWorkspace';

type Workspace = ReturnType<typeof useClientOrdersWorkspace>;
type Props = {
  workspace: Workspace;
  activeFilters: number;
  disabled?: boolean;
  refreshing?: boolean;
  onBack: () => void;
  onOpenFilters: () => void;
  onOpenCatalog?: () => void;
};

const searchInputProps = getClientOrdersSearchTextInputProps(Platform.OS);
export const ORDERS_LIST_ERROR_MIN_HEIGHT = 40;
const transferNames: Record<NonNullable<OfflineSyncTransfer['entity']>, string> = {
  catalog: 'Товары',
  organizations: 'Организации',
  warehouses: 'Склады',
  counterparties: 'Контрагенты',
  agreements: 'Соглашения',
  contracts: 'Договоры',
  'delivery-addresses': 'Адреса',
  'price-types': 'Виды цен',
  'order-options': 'Условия',
  'selling-prices': 'Цены',
  stock: 'Остатки',
  'manager-stock': 'Остатки менеджеров',
};

export function OrdersListHeader({
  workspace,
  activeFilters,
  disabled = false,
  refreshing = false,
  onBack,
  onOpenFilters,
  onOpenCatalog,
}: Props) {
  const colors = useAppSurfaceTheme();
  const window = useWindowDimensions();
  const menuButton = React.useRef<View>(null);
  const [menuVisible, setMenuVisible] = React.useState(false);
  const [menuAnchor, setMenuAnchor] = React.useState<{ right: number; bottom: number } | null>(null);
  const filters = workspace.filters;
  const setFilters = workspace.setFilters;
  const [searchDraft, setSearchDraft] = React.useState(filters.search);

  React.useEffect(() => { setSearchDraft(filters.search); }, [filters.search]);

  const commitSearch = React.useCallback((value: string) => {
    setFilters(previous => previous.search === value ? previous : { ...previous, search: value });
  }, [setFilters]);

  React.useEffect(() => {
    if (searchDraft === filters.search) return;
    const timer = setTimeout(() => commitSearch(searchDraft), CLIENT_ORDERS_SEARCH_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [commitSearch, filters.search, searchDraft]);

  const canDownload = Platform.OS !== 'web';
  const loading = canDownload && workspace.online && workspace.syncingOfflineData;
  const failed = canDownload && workspace.online && Boolean(workspace.offlineDataError) && !loading;
  const centerOnline = workspace.online && !loading && !failed;
  const unavailable = disabled || !canDownload || loading || !workspace.online;
  const progress = workspace.offlineDataProgress;
  const percent = typeof progress === 'number' && Number.isFinite(progress)
    ? Math.round(Math.max(0, Math.min(1, progress)) * 100)
    : undefined;
  const transfer = loading ? workspace.offlineDataTransfer : null;
  const date = !workspace.online && workspace.offlineDataReady ? formatOrdersOfflineDataStamp(workspace.offlineDataLoadedAt) : null;
  const connectionLabel = workspace.online ? 'Онлайн' : date ? `оффлайн ${date}` : 'оффлайн';
  const transferLabel = transfer?.entity ? transferNames[transfer.entity]
    : transfer && transfer.completed === transfer.total ? 'Сохранение' : 'Проверка данных';
  const label = loading ? transferLabel : connectionLabel;
  const hasItemCount = transfer?.itemsLoaded != null && transfer.itemsTotal != null;
  const counted = hasItemCount ? transfer.itemsLoaded : transfer?.completed;
  const total = hasItemCount ? transfer.itemsTotal : transfer?.total;
  const count = transfer ? `${counted}/${total}${hasItemCount ? '' : ' этапов'}` : null;
  const countDescription = transfer ? `${counted} из ${total} ${hasItemCount ? 'записей' : 'этапов'}` : null;
  const hint = !canDownload || loading ? undefined : !workspace.online ? 'Подключитесь к интернету для обновления'
    : failed ? 'Нажмите, чтобы повторить загрузку' : 'Нажмите, чтобы обновить офлайн-данные';
  const status = loading ? ['Загрузка офлайн-данных', label, countDescription].filter(Boolean).join('. ')
    : failed ? `${label}. ${OFFLINE_SYNC_RETRY_MESSAGE}` : label;
  const toolbarAction = { width: APP_TOOLBAR_LAYOUT.actionSize, height: APP_TOOLBAR_LAYOUT.actionSize,
    borderRadius: APP_TOOLBAR_LAYOUT.actionSize / 2, backgroundColor: colors.panel };
  const queued = workspace.queuedDeviceDraftsCount;
  const sending = workspace.syncingDeviceDrafts;
  const menuCount = queued || activeFilters;
  const menuWidth = Math.min(248, Math.max(0, window.width - 24));
  const menuHeight = 10 + 48 * (1 + Number(canDownload) + Number(queued > 0) + Number(Boolean(onOpenCatalog)));
  const menuLeft = Math.max(12, Math.min(window.width - menuWidth - 12,
    (menuAnchor?.right ?? window.width - APP_TOOLBAR_LAYOUT.inset) - menuWidth));
  const menuTop = Math.max(12, Math.min(window.height - menuHeight - 12, (menuAnchor?.bottom ?? 96) - 4));
  const closeMenu = () => setMenuVisible(false);
  const runMenuAction = (action: () => void) => {
    closeMenu();
    action();
  };
  const openMenu = () => {
    Keyboard.dismiss();
    menuButton.current?.measureInWindow((x, y, width, height) => {
      if (width > 0 && height > 0) setMenuAnchor({ right: x + width, bottom: y + height });
    });
    setMenuVisible(true);
  };

  return (
    <>
      <AppListPanelHeader
        value={searchDraft}
        onChangeText={setSearchDraft}
        searchLabel="Поиск по номеру или клиенту"
        disabled={disabled}
        searchProps={{
          loading: !disabled && !refreshing && workspace.loadingOrders && workspace.ordersInitialLoadDone,
          onClear: () => { setSearchDraft(''); commitSearch(''); },
          inputProps: { ...searchInputProps, onSubmitEditing: () => commitSearch(searchDraft) },
        }}
        renderToolbar={search => (
          <AppWorkspaceHeader
            colors={colors}
            ids={{ root: 'orders-list-toolbar', content: 'orders-list-search-surface' }}
            leading={<HelpIcon name="chevron-back" label="Назад к сервисам" style={toolbarAction} size={24}
              color={colors.text} disabled={disabled} onPress={onBack}/>}
            trailing={(
              <View>
                <HelpMoreCloseButton anchorRef={menuButton} testID="orders-menu-button" activeLabel="Закрыть меню заказов"
                  label={['Меню заказов', activeFilters > 0 && `Фильтров: ${activeFilters}`,
                    queued > 0 && `В очереди: ${queued}`].filter(Boolean).join('. ')} active={menuVisible}
                  color={menuCount ? colors.accentText : colors.text} disabled={disabled} onPress={menuVisible ? closeMenu : openMenu} />
                {menuCount > 0 ? (
                  <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
                    style={[styles.menuBadge, { backgroundColor: colors.accentText, borderColor: colors.panel }]}>
                    <Text style={styles.menuBadgeText}>{menuCount > 99 ? '99+' : menuCount}</Text>
                  </View>
                ) : null}
              </View>
            )}
            topRow={(
              <View testID="orders-list-toolbar-meta" style={styles.metadata}>
                {loading ? (
                  <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
                    testID="orders-offline-progress" style={[styles.progressTrack, { backgroundColor: colors.line }]}>
                    {percent !== undefined ? (
                      <View testID="orders-offline-progress-fill" style={[styles.progressFill, { width: `${percent}%`, backgroundColor: colors.accent }]} />
                    ) : null}
                  </View>
                ) : null}
                <Text accessibilityRole="header" numberOfLines={1} maxFontSizeMultiplier={1.15}
                  style={[styles.metaLabel, styles.title, { color: colors.text }]}>Заказы клиентов</Text>
                <Pressable
                  testID="orders-offline-data-stamp"
                  accessibilityRole={canDownload ? 'button' : 'text'}
                  accessibilityLabel={status}
                  accessibilityHint={hint}
                  accessibilityState={{ disabled: unavailable, busy: !!loading }}
                  accessibilityLiveRegion="polite"
                  accessibilityValue={loading && percent !== undefined ? { min: 0, max: 100, now: percent } : undefined}
                  disabled={unavailable}
                  onPress={() => void workspace.refreshOfflineData(true)}
                  hitSlop={{ bottom: 2, left: 8, right: 4 }}
                  style={({ pressed }) => [styles.stamp, centerOnline && styles.onlineStamp,
                    !loading && !centerOnline && [styles.connectionStamp, { borderBottomColor: workspace.online ? colors.green : colors.danger }],
                    pressed && styles.pressed]}
                >
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} maxFontSizeMultiplier={1.15}
                    style={[styles.metaLabel, styles.stampName, { color: loading ? colors.text : colors.muted },
                      centerOnline && [styles.connectionStamp, { borderBottomColor: colors.green }]]}>{label}</Text>
                  {count ? <Text numberOfLines={1} maxFontSizeMultiplier={1.15} style={[styles.metaLabel, styles.stampCount, { color: colors.accentText }]}>{count}</Text> : null}
                  {failed ? <Ionicons name="alert-circle-outline" size={10} color={colors.danger} /> : null}
                </Pressable>
              </View>
            )}
          >
            {search}
          </AppWorkspaceHeader>
        )}
      />
      {menuVisible ? (
        <HelpDropdown testID="orders-list-menu" label="Закрыть меню заказов" onClose={closeMenu} top={menuTop} left={menuLeft} width={menuWidth}>
          <HelpDropdownAction label={activeFilters ? `Фильтры (${activeFilters})` : 'Фильтры'} icon="options-outline"
            onPress={() => runMenuAction(onOpenFilters)} />
          {canDownload ? <HelpDropdownAction label={loading ? 'Данные загружаются…' : 'Загрузить оффлайн'} icon="download-outline"
            disabled={unavailable} onPress={() => runMenuAction(() => void workspace.refreshOfflineData(true))} /> : null}
          {queued > 0 ? <HelpDropdownAction label={sending ? 'Отправка заказов…' : `Отправить заказы (${queued})`} icon="cloud-upload-outline"
            disabled={disabled || !workspace.online || sending || workspace.submitting}
            onPress={() => runMenuAction(() => void workspace.syncDeviceDrafts({ force: true }))} /> : null}
          {onOpenCatalog ? <HelpDropdownAction label="Тест дизайна" icon="eye-outline"
            onPress={() => runMenuAction(onOpenCatalog)} /> : null}
        </HelpDropdown>
      ) : null}
    </>
  );
}

export function OrdersListError({ error, diagnostic, userId, onClose }: {
  error: string;
  diagnostic?: OrderListDiagnostic;
  userId?: number;
  onClose: () => void;
}) {
  const colors = useAppSurfaceTheme();
  const summary = normalizeClientOrderUserErrorMessage(error, 'Не удалось загрузить заказы клиентов.');
  const event = React.useMemo(() => diagnostic ?? describeOrderListFailure(null, 'action'), [diagnostic, error]);
  const [copyState, setCopyState] = React.useState<'idle' | 'copying' | 'copied' | 'failed'>('idle');
  const copyRequest = React.useRef<AbortController | null>(null);

  React.useEffect(() => () => copyRequest.current?.abort(), []);
  React.useEffect(() => {
    if (copyState !== 'copied' && copyState !== 'failed') return;
    const reset = setTimeout(() => setCopyState('idle'), 1800);
    return () => clearTimeout(reset);
  }, [copyState]);

  const copyReport = async () => {
    if (copyRequest.current) return;
    const controller = new AbortController();
    copyRequest.current = controller;
    setCopyState('copying');
    try {
      const report = event.diagnosticId && userId
        ? await getClientOrdersDiagnostic(event.diagnosticId, userId, controller.signal).catch(() => null)
        : null;
      if (controller.signal.aborted) return;
      const copied = await Clipboard.setStringAsync(formatOrderListDiagnostic(event, summary, userId, report));
      if (!controller.signal.aborted) setCopyState(copied === false ? 'failed' : 'copied');
    } catch {
      if (!controller.signal.aborted) setCopyState('failed');
    } finally {
      if (copyRequest.current === controller) copyRequest.current = null;
    }
  };

  const copyLabel = copyState === 'copying' ? 'Готовим диагностику…' : copyState === 'copied'
    ? 'Диагностика скопирована' : copyState === 'failed' ? 'Не удалось скопировать' : summary;
  const copied = copyState === 'copied';
  const indicatorColor = copied ? colors.green : colors.danger;
  return (
    <View testID="orders-list-error" style={[styles.error, { backgroundColor: colors.background, borderBottomColor: colors.line }]}>
      <Pressable testID="orders-list-error-copy" accessibilityRole="button" accessibilityLabel={copyLabel}
        accessibilityHint="Копирует диагностику для IT" accessibilityState={{ busy: copyState === 'copying' }}
        onPress={() => void copyReport()} style={({ pressed }) => [styles.errorCopy, pressed && styles.pressed]}>
        <View style={[styles.errorBadge, { backgroundColor: withColorOpacity(indicatorColor, 0.12) }]}>
          <Ionicons name={copied ? 'checkmark-outline' : 'alert-circle-outline'} size={15} color={indicatorColor} />
        </View>
        <Text accessibilityLiveRegion="polite" numberOfLines={2} style={[styles.errorText, { color: colors.text }]}>{copyLabel}</Text>
        <View style={[styles.errorAction, { backgroundColor: colors.panel }]}>
          <Ionicons name="copy-outline" size={14} color={colors.muted} />
        </View>
      </Pressable>
      <HelpIcon name="close" label="Закрыть сообщение об ошибке" color={colors.muted} size={16}
        style={{ ...styles.errorAction, backgroundColor: colors.panel }}
        onPress={() => { copyRequest.current?.abort(); onClose(); }} />
    </View>
  );
}

const styles = StyleSheet.create({
  metadata: {
    height: APP_TOOLBAR_LAYOUT.bottom, paddingBottom: 2,
    flexDirection: 'row', alignItems: 'center', gap: APP_TOOLBAR_LAYOUT.gap,
  },
  metaLabel: { fontSize: 10, lineHeight: 12, includeFontPadding: false },
  title: { flex: 1, minWidth: 0, fontWeight: '600' },
  stamp: { flexDirection: 'row', alignItems: 'center', gap: 3, maxWidth: '60%' },
  onlineStamp: { width: APP_TOOLBAR_LAYOUT.actionSize, justifyContent: 'center' },
  connectionStamp: { borderBottomWidth: 1 },
  stampName: { flexShrink: 1, minWidth: 0, textAlign: 'right', fontVariant: ['tabular-nums'] },
  stampCount: { flexShrink: 0, fontWeight: '600', fontVariant: ['tabular-nums'] },
  progressTrack: {
    position: 'absolute', right: 0, bottom: 0, left: 0,
    height: 2, borderRadius: 1, overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 1 },
  pressed: { opacity: 0.65 },
  menuBadge: {
    position: 'absolute', top: 1, right: 1, minWidth: 18, height: 18, paddingHorizontal: 3,
    borderWidth: 1, borderRadius: 9, alignItems: 'center', justifyContent: 'center',
  },
  menuBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '600', includeFontPadding: false },
  error: {
    minHeight: ORDERS_LIST_ERROR_MIN_HEIGHT, paddingHorizontal: APP_TOOLBAR_LAYOUT.inset,
    borderBottomWidth: StyleSheet.hairlineWidth, gap: 5, flexDirection: 'row', alignItems: 'center',
  },
  errorCopy: {
    flex: 1, minWidth: 0, minHeight: ORDERS_LIST_ERROR_MIN_HEIGHT - 1,
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4,
  },
  errorBadge: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  errorAction: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  errorText: { flex: 1, minWidth: 0, fontSize: 12, lineHeight: 16, fontWeight: '500', includeFontPadding: false },
});
