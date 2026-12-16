import type { FlashListRef } from '@shopify/flash-list';
import { createCounterpartyWindow } from '../../lib/counterpartyWindow';
import { APP_TOOLBAR_LAYOUT as toolbar } from '@/components/ui/appToolbarLayout';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppPickerListRow } from '@/components/ui/AppPickerListRow';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import type {
  ClientOrderCounterpartyOption as Customer,
  ClientOrderDeliveryAddressOption as Address,
  searchClientOrderCounterparties,
} from '@/utils/clientOrdersService';
import { OrderDocumentSegmentedTrack } from '../../components/OrderDocumentSegmentedTrack';
import { useCounterpartyPickerMode, type CounterpartyPickerMode as Mode } from '../../hooks/useCounterpartyPickerMode';
import { getPickerItemMeta } from '../../lib/clientOrdersUi';
import { SearchPickerScreen } from './OrderDirectoryPickerScreen';

type Props = {
  topInset: number;
  bottomInset: number;
  sidePane?: boolean;
  selectedGuid?: string | null;
  addressGuid?: string | null;
  search: typeof searchClientOrderCounterparties;
  userId?: number;
  active?: boolean;
  online?: boolean;
  organizationGuid?: string;
  managerOnly: boolean;
  toggleManagerOnly: () => void;
  onClose: () => void;
  onSelect: (customer: Customer, address?: Address) => void;
  searchInputRef?: React.Ref<any>;
  footer?: React.ReactNode;
};
const tabs = ['Контрагенты', 'Адреса'];

const addressText = (a?: Address) => a?.fullAddress || a?.address || a?.name || '';
function distance(m?: number) {
  if (m == null || !Number.isFinite(m)) return '';
  return m < 1000 ? Math.round(m) + ' м' : (m / 1000).toFixed(1).replace('.', ',') + ' км';
}

export function CounterpartyPicker({
  topInset,
  bottomInset,
  sidePane = false,
  selectedGuid,
  addressGuid,
  search,
  userId,
  active = true,
  online,
  organizationGuid,
  managerOnly,
  toggleManagerOnly,
  onClose,
  onSelect,
  searchInputRef,
  footer,
}: Props) {
  const colors = useAppSurfaceTheme();
  const [preferredMode, setMode] = useCounterpartyPickerMode(userId);
  const mode = preferredMode ?? 'counterparties';
  const [query, setQuery] = React.useState('');
  const addresses = mode === 'addresses';
  const list = React.useRef<FlashListRef<Customer>>(null);
  const pinnedCustomer = sidePane ? undefined : selectedGuid;
  const pinnedAddress = sidePane ? undefined : addressGuid;

  const windows = React.useMemo(() => {
    const params = { search: query.trim(), organizationGuid, managerOnly, userId, online };
    const invalidate = () => {
      windows.addresses.clear();
      windows.counterparties.clear();
    };
    const windows = {
      scope: JSON.stringify([query, organizationGuid, managerOnly, userId, online, pinnedCustomer, pinnedAddress]),
      counterparties: createCounterpartyWindow(
        'counterparties',
        search,
        params,
        pinnedCustomer ?? undefined,
        invalidate,
      ),
      addresses: createCounterpartyWindow(
        'addresses',
        search,
        params,
        pinnedCustomer && pinnedAddress ? pinnedCustomer + '|' + pinnedAddress : undefined,
        invalidate,
      ),
    };
    return windows;
  }, [query, organizationGuid, managerOnly, userId, pinnedCustomer, pinnedAddress, search, online]);
  const directory = windows[mode];
  const { data, loading, error, position } = React.useSyncExternalStore(directory.subscribe, directory.read);
  React.useLayoutEffect(
    () => (active && preferredMode ? directory.activate() : undefined),
    [active, directory, preferredMode],
  );
  const switchTab = (target: Mode) => {
    if (target === mode) return;
    const ref = list.current;
    if (ref && data.length) {
      const index = ref.getFirstVisibleIndex();
      const layout = index>=0 && index<data.length ? ref.getLayout(index) : undefined;
      const offset = ref.getAbsoluteLastScrollOffset();
      if (layout) directory.remember(offset > 0 ? index : -1, offset - ref.getFirstItemOffset() - layout.y);
    }
    setMode(target);
  };
  const onScroll = React.useCallback(
    ({
      nativeEvent: e,
    }: import('react-native').NativeSyntheticEvent<import('react-native').NativeScrollEvent>) => {
      directory.scroll(e.contentOffset.y, e.layoutMeasurement.height, e.contentSize.height, Date.now());
    },
    [directory],
  );
  const renderItem = React.useCallback(
    ({ item }: { item: Customer }) => {
      const { deliveryAddress, distanceMeters, ...customer } = item;
      const address = addressText(deliveryAddress);
      const subtitle = addresses ? item.name : address || getPickerItemMeta('counterparty', item);
      return (
        <AppPickerListRow
          title={addresses ? address : item.name}
          detail={[subtitle, distance(distanceMeters)].filter(Boolean).join(' · ')}
          selected={item.guid === selectedGuid && (!addresses || deliveryAddress?.guid === addressGuid)}
          warning={item.shipmentProhibited ? 'Долг' : undefined}
          onPress={() => onSelect(customer, addresses ? deliveryAddress : undefined)}
        />
      );
    },
    [addresses, selectedGuid, addressGuid, onSelect],
  );
  const filters = React.useMemo(
    () => [
      {
        key: 'my-clients',
        label: 'Мои клиенты',
        selected: managerOnly,
        onPress: toggleManagerOnly,
        accessibilityLabel: 'Показывать только моих клиентов',
      },
    ],
    [managerOnly, toggleManagerOnly],
  );
  return (
    <SearchPickerScreen<Customer>
      visible
      pickerKey="counterparty"
      title="Контрагент"
      titleIcon="account-outline"
      topInset={topInset}
      bottomInset={bottomInset}
      onClose={onClose}
      search={query}
      onSearchChange={setQuery}
      searchInputRef={searchInputRef}
      sidePane={sidePane}
      autoFocus
      searchPlaceholder="Имя, ИНН или адрес"
      searchAccessibilityLabel="Поиск по имени, ИНН, адресу или координатам"
      debounceMs={240}
      filters={filters}
      searchLoading={!preferredMode || loading}
      headerAccessory={
        <View style={styles.tabs}>
          {preferredMode ? <OrderDocumentSegmentedTrack accessibilityRole="tablist" count={2} selectedIndex={addresses ? 1 : 0}>
            {tabs.map((label, i) => {
              const selected = addresses === (i === 1);
              return (
                <Pressable
                  key={label}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  style={styles.tab}
                  onPress={() => switchTab(i === 1 ? 'addresses' : 'counterparties')}
                >
                  <Text
                    numberOfLines={1}
                    style={[styles.label, { color: selected ? colors.accentText : colors.muted }]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </OrderDocumentSegmentedTrack> : null}
        </View>
      }
      data={data}
      listRef={list}
      keyExtractor={directory.key}
      renderItem={renderItem}
      onScroll={onScroll}
      windowedList={{ key: windows.scope + mode, position, onStartReached: directory.backward }}
      onEndReached={directory.forward}
      onEndReachedThreshold={1.5}
      ListEmptyComponent={
        preferredMode && !loading && !error ? (
          <Text style={[styles.empty, { color: colors.muted }]}>
            {addresses ? 'Адреса не найдены' : 'Контрагенты не найдены'}
          </Text>
        ) : null
      }
      ListFooterComponent={
        error ? (
          <Pressable accessibilityRole="button" onPress={() => void directory.retry()}>
            <Text style={[styles.empty, { color: colors.accentText }]}>Не удалось загрузить. Повторить</Text>
          </Pressable>
        ) : null
      }
      footer={footer}
    />
  );
}

const styles = StyleSheet.create({
  tabs: { marginTop: 6, marginHorizontal: toolbar.inset, minHeight: 32 },
  tab: { flex: 1, minHeight: 32, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 13, fontWeight: '600' },
  empty: { textAlign: 'center', padding: 18, fontSize: 14 },
});
