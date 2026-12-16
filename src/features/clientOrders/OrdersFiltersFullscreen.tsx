import DateTimeInput from '@/components/ui/DateTimeInput';
import { AppPickerListRow } from '@/components/ui/AppPickerListRow';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import { OrderDocumentSegmentedTrack } from './components/OrderDocumentSegmentedTrack';
import { normalizeClientOrderDateOnly, type ClientOrdersFilters } from './lib/clientOrdersShared';
import { getPickerItemMeta } from './lib/clientOrdersUi';
import { getClientOrdersSearchTextInputProps } from './lib/clientOrdersSearchInput';
import type { ClientOrderCounterpartyOption, ClientOrderOrganization, ClientOrderPriceTypeOption, ClientOrderWarehouseOption } from '@/utils/clientOrdersService';
import { orderStatusIcon } from './lib/orderPresentation';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { BackHandler, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Portal, Surface, Text } from 'react-native-paper';
import { FilterLookupPickerPanel } from './screen/mobile/FilterLookupPickerPanel';
import { CounterpartyPicker } from './screen/mobile/CounterpartyPicker';
import { OrderFilterActions, OrderFilterChoice, OrderFilterScene } from './screen/mobile/OrderFilterScene';

const SEARCH_TEXT_INPUT_PROPS = getClientOrdersSearchTextInputProps(Platform.OS);

export function countActiveOrderFilters(filters: ClientOrdersFilters) {
  return [
    Array.isArray(filters.statuses) && filters.statuses.length ? 'statuses' : '',
    filters.counterpartyGuid,
    filters.amountMin,
    filters.amountMax,
    filters.deliveryDateFrom || filters.deliveryDateTo,
    filters.updatedFrom,
    filters.updatedTo,
    filters.itemsMin,
    filters.itemsMax,
    filters.organizationGuid,
    filters.warehouseGuid,
    filters.priceTypeGuid,
    filters.deliveryMethod,
  ].filter(Boolean).length;
}

function filterStatusIcon(status: string) {
  if (!status) return { name: 'filter-variant', color: '#2563EB' };
  return orderStatusIcon(status);
}

function FilterFieldFrame({
  styles,
  icon,
  children,
  right,
  onPress,
  accessibilityLabel,
}: {
  styles: ReturnType<typeof orderFilterFieldStyles>;
  icon: string;
  children: React.ReactNode;
  right?: React.ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const colors = useAppSurfaceTheme();
  const content = (
    <>
      <View style={styles.filtersFieldIconSlot}>
        <MaterialCommunityIcons name={icon as any} size={18} color={colors.muted} />
      </View>
      <View style={styles.filtersFieldContent}>{children}</View>
      {right ? <View style={styles.filtersFieldRightSlot}>{right}</View> : null}
    </>
  );
  if (onPress) {
    return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={styles.filtersUnifiedField}>{content}</Pressable>;
  }
  return <View style={styles.filtersUnifiedField}>{content}</View>;
}

function FilterLookupField<T extends { guid: string; name: string }>({
  styles,
  label,
  icon,
  selected,
  placeholder,
  search,
  onChange,
}: {
  styles: ReturnType<typeof orderFilterFieldStyles>;
  label: string;
  icon: string;
  selected: T | null;
  placeholder: string;
  search: (args: { search: string; limit: number; offset: number }, options?: {signal?: AbortSignal}) => Promise<{ items: T[] }>;
  onChange: (value: T | null) => void;
}) {
  const colors = useAppSurfaceTheme();
  const [queryText, setQueryText] = React.useState(selected?.name || '');
  const [items, setItems] = React.useState<T[]>([]);
  React.useEffect(() => {
    const normalized = queryText.trim();
    if (!normalized || normalized === selected?.name) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const result = await search({ search: normalized, limit: 8, offset: 0 }, {signal: controller.signal});
        if (!controller.signal.aborted) setItems(result.items);
      } catch {
        if (!controller.signal.aborted) setItems([]);
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [queryText, search, selected?.name]);

  return (
    <View>
      <Text style={styles.filtersFieldLabel}>{label}</Text>
      <FilterFieldFrame
        styles={styles}
        icon={icon}
        right={
          selected || queryText.trim()
            ? (
              <Pressable accessibilityRole="button" accessibilityLabel={`Сбросить: ${label}`} hitSlop={8} style={styles.filtersInlineClear} onPress={() => { setQueryText(''); setItems([]); onChange(null); }}>
                <MaterialCommunityIcons name="close" size={18} color={colors.muted} />
              </Pressable>
            )
            : undefined
        }
      >
        <TextInput
          accessibilityLabel={label}
          value={queryText}
          onChangeText={(value: string) => {
            setQueryText(value);
            setItems([]);
            if (selected && value !== selected.name) onChange(null);
          }}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          style={styles.filtersInnerTextInputContent}
          {...SEARCH_TEXT_INPUT_PROPS}
        />
      </FilterFieldFrame>
      {items.length ? (
        <Surface mode="flat" style={styles.filtersSuggestions}>
          {items.map((item) => (
            <AppPickerListRow
              key={item.guid}
              title={item.name}
              selected={item.guid === selected?.guid}
              onPress={() => {
                setQueryText(item.name);
                onChange(item);
                setItems([]);
              }}
            />
          ))}
        </Surface>
      ) : null}
    </View>
  );
}

function FilterInputField({
  styles,
  label,
  value,
  onChange,
  placeholder,
  icon,
  keyboardType,
}: {
  styles: ReturnType<typeof orderFilterFieldStyles>;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  icon: string;
  keyboardType?: 'default' | 'number-pad' | 'decimal-pad';
}) {
  const colors = useAppSurfaceTheme();
  return (
    <View style={styles.filtersInputWrap}>
      <Text style={styles.filtersFieldLabel}>{label}</Text>
      <FilterFieldFrame
        styles={styles}
        icon={icon}
        right={value ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Сбросить: ${label}`} hitSlop={8} style={styles.filtersInlineClear} onPress={() => onChange('')}>
            <MaterialCommunityIcons name="close" size={18} color={colors.muted} />
          </Pressable>
        ) : null}
      >
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          keyboardType={keyboardType}
          placeholderTextColor={colors.muted}
          style={styles.filtersInnerTextInputContent}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
        />
      </FilterFieldFrame>
    </View>
  );
}

const PRIMARY_ORDER_FILTER_STATUSES = ['DRAFT', 'QUEUED', 'TO_SHIP', 'SHIPPING_IN_PROGRESS', 'IN_RESERVE', 'CLOSED', 'CANCELLED'];
const DELIVERY_FILTER_CHOICES = [
  { value: '', label: 'Все' },
  { value: 'delivery', label: 'Доставка' },
  { value: 'pickup', label: 'Самовывоз' },
] as const;

function emptyUiOrderFilters(search = ''): ClientOrdersFilters {
  return {
    search,
    statuses: [] as string[],
    counterpartyGuid: '',
    amountMin: '',
    amountMax: '',
    deliveryDateFrom: '',
    deliveryDateTo: '',
    updatedFrom: '',
    updatedTo: '',
    itemsMin: '',
    itemsMax: '',
    syncState: '',
    organizationGuid: '',
    warehouseGuid: '',
    priceTypeGuid: '',
    hasNumber1c: '',
    onlyProblems: false,
    deliveryMethod: '',
  };
}

function FilterDateField({
  styles,
  label,
  edge,
  value,
  onChange,
}: {
  styles: ReturnType<typeof orderFilterFieldStyles>;
  label: string;
  edge: 'С' | 'По';
  value: string;
  onChange: (value: string) => void;
}) {
  const colors = useAppSurfaceTheme();
  const calendarDate = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value;
  return (
    <View style={styles.filtersInputWrap}>
      <DateTimeInput
        value={calendarDate || undefined}
        includeTime={false}
        quickActions={false}
        allowClear
        onClear={() => onChange('')}
        onChange={(_, date) => onChange(normalizeClientOrderDateOnly(date) ?? '')}
        renderTrigger={({ open, displayValue }) => (
          <FilterFieldFrame
            styles={styles}
            icon="calendar-outline"
            accessibilityLabel={`${label}: ${displayValue || 'Не выбрано'}`}
            onPress={open}
            right={value ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Сбросить: ${label}`}
                hitSlop={8}
                style={styles.filtersInlineClear}
                onPress={(event) => {
                  event.stopPropagation();
                  onChange('');
                }}
              >
                <MaterialCommunityIcons name="close" size={18} color={colors.muted} />
              </Pressable>
            ) : undefined}
          >
            <Text style={[styles.filtersSelectText, !value && { color: colors.muted }]} numberOfLines={1}>
              {value && displayValue ? `${edge} ${displayValue}` : edge}
            </Text>
          </FilterFieldFrame>
        )}
      />
    </View>
  );
}

function orderFilterFieldStyles(colors: ReturnType<typeof useAppSurfaceTheme>) {
  return StyleSheet.create({
    flatPressed: { opacity: 0.78 },
    filtersInlineClear: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
    filtersInputWrap: { flex: 1, minWidth: 0 },
    filtersFullscreenRoot: { ...StyleSheet.absoluteFill, zIndex: 360, elevation: 360, backgroundColor: colors.background },
    filtersLookupOverlay: { ...StyleSheet.absoluteFill, zIndex: 1, backgroundColor: colors.background },
    filtersRangeGroup: { paddingTop: 14, gap: 6 },
    filtersGroupTitle: { color: colors.text, fontSize: 13, lineHeight: 17, fontWeight: '600' },
    filtersAmountRow: { flexDirection: 'row', gap: 8 },
    filtersAdvancedBlock: { paddingTop: 12, gap: 12 },
    filtersDeliverySegment: { minHeight: 42 },
    filtersDeliveryOption: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', borderRadius: 18, paddingHorizontal: 4 },
    filtersDeliveryOptionText: { color: colors.muted, fontSize: 13, lineHeight: 18, fontWeight: '500' },
    filtersDeliveryOptionActiveText: { color: colors.accentText, fontWeight: '600' },
    filtersFieldLabel: { color: colors.muted, fontSize: 12, lineHeight: 16, marginBottom: 4 },
    filtersUnifiedField: { minHeight: 46, paddingHorizontal: 10, borderRadius: 16, backgroundColor: colors.panel, flexDirection: 'row', alignItems: 'center' },
    filtersFieldIconSlot: { width: 20, alignItems: 'center', marginRight: 6 },
    filtersFieldContent: { flex: 1, minWidth: 0, justifyContent: 'center' },
    filtersFieldRightSlot: { width: 22, alignItems: 'center', marginLeft: 2 },
    filtersSelectText: { color: colors.text, fontSize: 13, lineHeight: 18, fontWeight: '500' },
    filtersInnerTextInputContent: { color: colors.text, flex: 1, minHeight: 44, fontSize: 14, padding: 0, includeFontPadding: false, textAlignVertical: 'center' },
    filtersSuggestions: { marginTop: 4, borderRadius: 16, backgroundColor: colors.panel, overflow: 'hidden' },
    filtersLookupStateRow: { paddingVertical: 16, alignItems: 'center' },
    filtersLookupEmpty: { color: colors.muted, paddingVertical: 22, textAlign: 'center', fontSize: 14 },
  });
}

export function OrdersFiltersFullscreen({
  filters,
  statusLabels,
  organizations,
  filterOrganization,
  filterCounterparty,
  filterWarehouse,
  filterPriceType,
  searchCounterparties, customerUserId, customerOnline,
  searchWarehouses,
  searchPriceTypes,
  onApply,
  onReset,
  onClose,
}: {
  filters: ClientOrdersFilters;
  statusLabels: Record<string, string>;
  organizations: ClientOrderOrganization[];
  filterOrganization: ClientOrderOrganization | null;
  filterCounterparty: ClientOrderCounterpartyOption | null;
  filterWarehouse: ClientOrderWarehouseOption | null;
  filterPriceType: ClientOrderPriceTypeOption | null;
  searchCounterparties: React.ComponentProps<typeof CounterpartyPicker>['search'];
  customerUserId?: number;
  customerOnline?: boolean;

  searchWarehouses: (args: { search: string; limit: number; offset: number }, options?: {signal?: AbortSignal}) => Promise<{ items: ClientOrderWarehouseOption[] }>;
  searchPriceTypes: (args: { search: string; limit: number; offset: number }, options?: {signal?: AbortSignal}) => Promise<{ items: ClientOrderPriceTypeOption[] }>;
  onApply: (value: {
    filters: ClientOrdersFilters;
    organization: ClientOrderOrganization | null;
    counterparty: ClientOrderCounterpartyOption | null;
    warehouse: ClientOrderWarehouseOption | null;
    priceType: ClientOrderPriceTypeOption | null;
  }) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const colors = useAppSurfaceTheme();
  const styles = React.useMemo(() => orderFilterFieldStyles(colors), [colors]);
  const [draft, setDraft] = React.useState(() => ({
    ...filters,
    statuses: Array.isArray(filters.statuses) ? filters.statuses : [],
    syncState: '',
    hasNumber1c: '',
    onlyProblems: false,
  }));
  const [draftOrganization, setDraftOrganization] = React.useState(() => filterOrganization || organizations.find(item => item.guid === filters.organizationGuid) || null);
  const [draftCounterparty, setDraftCounterparty] = React.useState<ClientOrderCounterpartyOption | null>(filterCounterparty);
  const [draftWarehouse, setDraftWarehouse] = React.useState<ClientOrderWarehouseOption | null>(filterWarehouse);
  const [draftPriceType, setDraftPriceType] = React.useState<ClientOrderPriceTypeOption | null>(filterPriceType);
  const [lookupKind, setLookupKind] = React.useState<'status' | 'organization' | 'counterparty' | 'warehouse' | null>(null);

  React.useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (lookupKind) {
        setLookupKind(null);
        return true;
      }
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [lookupKind, onClose]);

  const patchDraft = React.useCallback((patch: Partial<ClientOrdersFilters>) => {
    setDraft(prev => ({ ...prev, ...patch }));
  }, []);

  const searchOrganizations = React.useCallback(async ({ search, limit, offset }: { search: string; limit: number; offset: number }) => {
    const normalized = search.trim().toLocaleLowerCase('ru');
    const source = normalized
      ? organizations.filter((item) => [item.name, item.code, item.guid].some((value) => String(value || '').toLocaleLowerCase('ru').includes(normalized)))
      : organizations;
    return { items: source.slice(offset, offset + limit) };
  }, [organizations]);

  const [lookupRevision, resetLookup] = React.useReducer((value: number) => value + 1, 0);
  const resetDraft = React.useCallback(() => {
    const next = emptyUiOrderFilters(filters.search || '');
    setDraft(next);
    setDraftOrganization(null);
    setDraftCounterparty(null);
    setDraftWarehouse(null);
    resetLookup();
    setDraftPriceType(null);
    onReset();
  }, [filters.search, onReset]);

  const applyDraft = React.useCallback(() => {
    onApply({
      filters: {
        ...draft,
        search: filters.search,
      },
      organization: draftOrganization,
      counterparty: draftCounterparty,
      warehouse: draftWarehouse,
      priceType: draftPriceType,
    });
  }, [draft, draftCounterparty, draftOrganization, draftPriceType, draftWarehouse, filters.search, onApply]);

  const draftStatuses = React.useMemo(
    () => (Array.isArray(draft.statuses) ? draft.statuses.filter(Boolean) : []),
    [draft.statuses]
  );
  const statusFieldValue = React.useMemo(() => {
    if (!draftStatuses.length) return 'Все статусы';
    if (draftStatuses.length === 1) return statusLabels[draftStatuses[0]] || draftStatuses[0];
    return `${draftStatuses.length} выбрано`;
  }, [draftStatuses, statusLabels]);

  const [onlyMine,setOnlyMine] = React.useState(false);
  const closeLookup = () => setLookupKind(null);
  const lookup = lookupKind === 'organization'
    ? { title: 'Организация', icon: 'office-building-outline' as const, selectedGuid: draft.organizationGuid, placeholder: 'Название или код', search: searchOrganizations }
    : lookupKind === 'warehouse'
      ? { title: 'Склад', icon: 'warehouse' as const, selectedGuid: draft.warehouseGuid, placeholder: 'Название склада', search: searchWarehouses }
      : null;
  const resetOrganization = () => { setDraftOrganization(null); patchDraft({ organizationGuid: '' }); };
  const resetWarehouse = () => { setDraftWarehouse(null); patchDraft({ warehouseGuid: '' }); };
  const resetCounterparty = () => { setDraftCounterparty(null); patchDraft({ counterpartyGuid: '' }); };

  return (
    <Portal>
      <View style={styles.filtersFullscreenRoot}>
        <OrderFilterScene title="Фильтры заказов" topInset={insets.top} bottomInset={insets.bottom} active={lookupKind === null}
          onClose={onClose} onApply={applyDraft} onReset={resetDraft}>
          <OrderFilterChoice label="Статус документа" value={statusFieldValue} icon="filter-variant"
            onPress={() => setLookupKind('status')} onReset={draftStatuses.length ? () => patchDraft({ statuses: [] }) : undefined} />
          <OrderFilterChoice label="Организация" value={draftOrganization?.name || (draft.organizationGuid ? 'Выбрана организация' : 'Все организации')}
            icon="office-building-outline" onPress={() => setLookupKind('organization')} onReset={draft.organizationGuid ? resetOrganization : undefined} />
          <OrderFilterChoice label="Контрагент" value={draftCounterparty?.name || (draft.counterpartyGuid ? 'Выбран контрагент' : 'Все контрагенты')}
            icon="account-outline" onPress={() => setLookupKind('counterparty')} onReset={draft.counterpartyGuid ? resetCounterparty : undefined} />
          <OrderFilterChoice label="Склад" value={draftWarehouse?.name || (draft.warehouseGuid ? 'Выбран склад' : 'Все склады')}
            icon="warehouse" onPress={() => setLookupKind('warehouse')} onReset={draft.warehouseGuid ? resetWarehouse : undefined} />

          <View style={styles.filtersRangeGroup}>
            <Text accessibilityRole="header" style={styles.filtersGroupTitle}>Способ получения</Text>
            <OrderDocumentSegmentedTrack accessibilityRole="radiogroup" accessibilityLabel="Способ получения"
              count={DELIVERY_FILTER_CHOICES.length}
              selectedIndex={DELIVERY_FILTER_CHOICES.findIndex(choice => choice.value === (draft.deliveryMethod || ''))}
              style={styles.filtersDeliverySegment}>
              {DELIVERY_FILTER_CHOICES.map(({ value, label }) => {
                const selected = (draft.deliveryMethod || '') === value;
                return (
                  <Pressable key={label} accessibilityRole="radio" accessibilityState={{ checked: selected }}
                    onPress={() => patchDraft({ deliveryMethod: value })}
                    style={({ pressed }) => [styles.filtersDeliveryOption, pressed && styles.flatPressed]}>
                    <Text style={[styles.filtersDeliveryOptionText, selected && styles.filtersDeliveryOptionActiveText]} numberOfLines={1}>{label}</Text>
                  </Pressable>
                );
              })}
            </OrderDocumentSegmentedTrack>
          </View>

          <View style={styles.filtersRangeGroup}>
            <Text accessibilityRole="header" style={styles.filtersGroupTitle}>Период отгрузки</Text>
            <View style={styles.filtersAmountRow}>
              <FilterDateField styles={styles} label="Дата отгрузки с" edge="С" value={draft.deliveryDateFrom} onChange={(deliveryDateFrom) => patchDraft({ deliveryDateFrom })} />
              <FilterDateField styles={styles} label="Дата отгрузки по" edge="По" value={draft.deliveryDateTo} onChange={(deliveryDateTo) => patchDraft({ deliveryDateTo })} />
            </View>
          </View>
          <View style={styles.filtersAdvancedBlock}>
            <View style={styles.filtersAmountRow}>
              <FilterInputField styles={styles} label="Сумма от" value={draft.amountMin} onChange={(amountMin) => patchDraft({ amountMin })} placeholder="От" icon="cash" keyboardType="decimal-pad" />
              <FilterInputField styles={styles} label="Сумма до" value={draft.amountMax} onChange={(amountMax) => patchDraft({ amountMax })} placeholder="До" icon="cash" keyboardType="decimal-pad" />
            </View>
            <FilterLookupField key={lookupRevision} styles={styles} label="Вид цены" icon="tag-outline" selected={draftPriceType}
              placeholder="Начните вводить вид цены" search={searchPriceTypes} onChange={(priceType) => {
                setDraftPriceType(priceType);
                patchDraft({ priceTypeGuid: priceType?.guid || '' });
              }} />
            <View style={styles.filtersRangeGroup}>
              <Text accessibilityRole="header" style={styles.filtersGroupTitle}>Дата изменения</Text>
              <View style={styles.filtersAmountRow}>
                <FilterDateField styles={styles} label="Дата изменения с" edge="С" value={draft.updatedFrom} onChange={(updatedFrom) => patchDraft({ updatedFrom })} />
                <FilterDateField styles={styles} label="Дата изменения по" edge="По" value={draft.updatedTo} onChange={(updatedTo) => patchDraft({ updatedTo })} />
              </View>
            </View>
            <View style={styles.filtersAmountRow}>
              <FilterInputField styles={styles} label="Позиций от" value={draft.itemsMin} onChange={(itemsMin) => patchDraft({ itemsMin })} placeholder="От" icon="format-list-numbered" keyboardType="number-pad" />
              <FilterInputField styles={styles} label="Позиций до" value={draft.itemsMax} onChange={(itemsMax) => patchDraft({ itemsMax })} placeholder="До" icon="format-list-numbered" keyboardType="number-pad" />
            </View>
          </View>
        </OrderFilterScene>
        {lookupKind === 'status' ? (
          <View style={styles.filtersLookupOverlay}>
            <FilterStatusPickerPanel topInset={insets.top} bottomInset={insets.bottom} labels={statusLabels} value={draftStatuses}
              onChange={(statuses) => patchDraft({ statuses })} onApply={applyDraft} onClose={closeLookup} />
          </View>
        ) : lookupKind === 'counterparty' ? (
          <View style={styles.filtersLookupOverlay}>
            <CounterpartyPicker topInset={insets.top} bottomInset={insets.bottom} selectedGuid={draft.counterpartyGuid}
              search={searchCounterparties} userId={customerUserId} online={customerOnline}
              organizationGuid={draft.organizationGuid || undefined} managerOnly={onlyMine}
              toggleManagerOnly={()=>setOnlyMine(current=>!current)} onClose={closeLookup}
              onSelect={item=>{setDraftCounterparty(item); patchDraft({counterpartyGuid:item.guid});}}
              footer={<OrderFilterActions resetDisabled={!draft.counterpartyGuid} onReset={resetCounterparty} onApply={applyDraft} />} />
          </View>
        ) : lookup ? (
          <View style={styles.filtersLookupOverlay}>
            <FilterLookupPickerPanel<ClientOrderOrganization | ClientOrderWarehouseOption | ClientOrderCounterpartyOption>
              key={lookupKind} topInset={insets.top} bottomInset={insets.bottom} {...lookup}
              onApply={applyDraft}
              onReset={lookupKind === 'organization' ? resetOrganization : resetWarehouse}
              onClose={closeLookup}
              onSelect={(item) => {
                if (lookupKind === 'organization') {
                  setDraftOrganization(item as ClientOrderOrganization);
                  patchDraft({ organizationGuid: item.guid });
                } else {
                  setDraftWarehouse(item as ClientOrderWarehouseOption);
                  patchDraft({ warehouseGuid: item.guid });
                }
              }}
              renderLayout={({ children, value, onChangeText }) => (
                <OrderFilterScene title={lookup.title} titleIcon={lookup.icon} nested topInset={insets.top} bottomInset={insets.bottom} resetDisabled={!lookup.selectedGuid}
                  search={{ value, onChangeText, placeholder: lookup.placeholder }} onClose={closeLookup} onApply={applyDraft}
                  onReset={lookupKind === 'organization' ? resetOrganization : resetWarehouse}>
                  {children}
                </OrderFilterScene>
              )}
              renderItem={(item, selected, onPress) => (
                <OrderFilterChoice label={item.name} detail={getPickerItemMeta('organization', item)}
                  selected={selected} onPress={onPress} />
              )}
            />
          </View>
        ) : null}
      </View>
    </Portal>
  );
}

function FilterStatusPickerPanel({
  topInset,
  bottomInset,
  labels,
  value,
  onChange,
  onApply,
  onClose,
}: {
  topInset: number;
  bottomInset: number;
  labels: Record<string, string>;
  value: string[];
  onChange: (value: string[]) => void;
  onApply: () => void;
  onClose: () => void;
}) {
  const [showAll, setShowAll] = React.useState(false);
  const selected = React.useMemo(() => new Set(value || []), [value]);
  const allOptions = React.useMemo(() => Object.entries(labels).map(([status, label]) => ({ status, label })), [labels]);
  const primary = React.useMemo(() => PRIMARY_ORDER_FILTER_STATUSES
    .filter((status) => labels[status])
    .map((status) => ({ status, label: labels[status] })), [labels]);
  const options = showAll ? allOptions : primary;
  const toggleStatus = React.useCallback((status: string) => {
    const next = new Set(selected);
    if (next.has(status)) next.delete(status);
    else next.add(status);
    onChange(Array.from(next));
  }, [onChange, selected]);

  return (
    <OrderFilterScene title="Статус документа" nested topInset={topInset} bottomInset={bottomInset}
      resetDisabled={!selected.size} onReset={() => onChange([])} onApply={onApply} onClose={onClose}>
      <OrderFilterChoice label={showAll ? 'Основные статусы' : 'Все статусы'} icon="filter-variant"
        expanded={showAll} onPress={() => setShowAll(prev => !prev)} />
      {options.map(item => (
        <OrderFilterChoice key={item.status} label={item.label} icon={filterStatusIcon(item.status).name as React.ComponentProps<typeof MaterialCommunityIcons>['name']}
          checked={selected.has(item.status)} onPress={() => toggleStatus(item.status)} />
      ))}
    </OrderFilterScene>
  );
}
