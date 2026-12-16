import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { APP_TOOLBAR_LAYOUT } from '@/components/ui/appToolbarLayout';
import { AppPickerListRow } from '@/components/ui/AppPickerListRow';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import { getPickerItemMeta } from '../../lib/clientOrdersUi';
import { OrderFilterScene } from './OrderFilterScene';

export function FilterLookupPickerPanel<T extends { guid: string; name: string }>({
  flat = false,
  groups,
  onSelectGroup,
  topInset,
  bottomInset,
  title,
  icon,
  selectedGuid,
  selectedGuids,
  localItems,
  renderLayout,
  renderItem,
  status,
  placeholder,
  search,
  onSelect,
  onApply,
  onReset,
  onClose,
}: {
  flat?: boolean;
  groups?: Array<{ key: string; name: string; items: T[] }>;
  onSelectGroup?: (items: T[]) => void;
  topInset: number;
  bottomInset: number;
  title: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  selectedGuid?: string | null;
  selectedGuids?: string[];
  localItems?: T[];
  renderLayout?: (parts: { value: string; onChangeText: (value: string) => void; children: React.ReactNode }) => React.ReactNode;
  renderItem?: (item: T, selected: boolean, onPress: () => void) => React.ReactNode;
  status?: React.ReactNode;
  placeholder: string;
  search?: (args: { search: string; limit: number; offset: number }, options?: {signal?: AbortSignal}) => Promise<{ items: T[] }>;
  onSelect: (item: T) => void;
  onApply: () => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const colors = useAppSurfaceTheme();
  const [query, setQuery] = React.useState('');
  const [items, setItems] = React.useState<T[]>([]);
  const [loading, setLoading] = React.useState(false);
  const requestRef = React.useRef(0);
  const groupNames = React.useMemo(() => new Map(groups?.flatMap(group => group.items.map(item => [item.guid, group.name.toLocaleLowerCase('ru')] as const))), [groups]);

  React.useEffect(() => {
    const requestId = ++requestRef.current;
    if (localItems) {
      const term = query.trim().toLocaleLowerCase('ru');
      setItems(localItems.filter(item => item.name.toLocaleLowerCase('ru').includes(term) || groupNames.get(item.guid)?.includes(term)));
      setLoading(false); return;
    }
    if (!search) return;
    const controller = new AbortController();
    const loadingTimer = setTimeout(() => {
      if (requestRef.current === requestId) setLoading(true);
    }, query.trim() ? 260 : 0);
    const requestTimer = setTimeout(() => {
      void search({ search: query.trim(), limit: 40, offset: 0 }, {signal: controller.signal})
        .then((result) => {
          if (requestRef.current !== requestId) return;
          setItems(Array.isArray(result.items) ? result.items : []);
        })
        .catch(() => {
          if (requestRef.current !== requestId) return;
          setItems([]);
        })
        .finally(() => {
          if (requestRef.current === requestId) setLoading(false);
        });
    }, query.trim() ? 520 : 0);
    return () => {
      requestRef.current++;
      controller.abort();
      clearTimeout(loadingTimer);
      clearTimeout(requestTimer);
    };
  }, [query, search, localItems, groupNames]);

  const renderRow = (item: T, indented = false) => {
    const selected = selectedGuids ? (item.guid === '' ? !selectedGuids.length : selectedGuids.includes(item.guid)) : item.guid === selectedGuid;
    if (renderItem) return <React.Fragment key={item.guid}>{renderItem(item, selected, () => onSelect(item))}</React.Fragment>;
    return <AppPickerListRow key={item.guid} accessibilityRole={selectedGuids ? 'checkbox' : 'button'}
      accessibilityState={{ checked: selectedGuids ? selected : undefined }} aria-checked={selectedGuids ? selected : undefined}
      title={item.name} detail={getPickerItemMeta(title === 'Контрагент' ? 'filterCounterparty' : 'organization', item)}
      selected={selected} onPress={() => onSelect(item)} inset={indented ? 24 : undefined}
      trailingIcon={selectedGuids ? (selected ? 'checkbox-marked' : 'checkbox-blank-outline') : undefined} />;
  };
  const visibleIds = new Set(items.map(item => item.guid));
  const results = (
    <>
      {status}
      {loading ? (
        <View style={styles.state}>
          <ActivityIndicator size="small" color={colors.accentText} />
        </View>
      ) : null}
      {!loading && !status && !items.length ? (
        <Text style={[styles.empty, { color: colors.muted }]}>Ничего не найдено.</Text>
      ) : null}
      {items.filter(item => !groupNames.has(item.guid)).map(item => renderRow(item))}
      {groups?.map(group => {
        const visible = group.items.filter(member => visibleIds.has(member.guid));
        if (!visible.length) return null;
        const count = group.items.filter(item => selectedGuids?.includes(item.guid)).length;
        const checked = count === group.items.length ? true : count > 0 ? 'mixed' : false;
        return <View key={group.key}>
          <AppPickerListRow title={group.name} detail={`${count} из ${group.items.length}`}
            accessibilityRole="checkbox" accessibilityLabel={`Группа ${group.name}`} accessibilityState={{ checked }} aria-checked={checked}
            selected={checked === true} onPress={() => onSelectGroup?.(group.items)}
            trailingIcon={checked === 'mixed' ? 'minus-box' : checked ? 'checkbox-marked' : 'checkbox-blank-outline'} />
          {visible.map(item => renderRow(item, true))}
        </View>;
      })}
    </>
  );

  if (renderLayout) return renderLayout({ value: query, onChangeText: setQuery, children: results });

  return (
    <OrderFilterScene title={title} titleIcon={icon} topInset={topInset} bottomInset={bottomInset}
      search={{ value: query, onChangeText: setQuery, placeholder }} resetDisabled={selectedGuids ? !selectedGuids.length : !selectedGuid}
      applyLabel={flat && selectedGuids?.length ? `Готово (${selectedGuids.length})` : 'Готово'}
      onClose={onClose} onApply={onApply} onReset={onReset}>
      <View style={styles.rows}>{results}</View>
    </OrderFilterScene>
  );
}


const styles = StyleSheet.create({
  rows: { marginHorizontal: -APP_TOOLBAR_LAYOUT.inset },
  state: { minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  empty: { paddingVertical: 22, fontSize: 13, lineHeight: 17, textAlign: 'center' },
});
