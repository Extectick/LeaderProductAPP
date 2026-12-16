import { useOrderListBackdrop } from '../../hooks/useOrderListBackdrop';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import React from 'react';
import {
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type FlatListProps,
  type LayoutChangeEvent,
  type ListRenderItem,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type TextInput,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { AppListPanel, AppListPanelHeader } from '@/components/ui/AppListPanel';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import { APP_TOOLBAR_LAYOUT as toolbar } from '@/components/ui/appToolbarLayout';

import { getClientOrdersSearchTextInputProps } from '../../lib/clientOrdersSearchInput';

export type SearchPickerFilter = {
  key: string;
  label: string;
  selected: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
  icon?: string;
  selectedIcon?: string;
  disabled?: boolean;
  tone?: 'primary' | 'success';
};

export type SearchPickerScreenProps<T> = {
  visible: boolean;
  pickerKey: string;
  topInset: number;
  bottomInset?: number;
  title: string;
  titleIcon: string;
  titleAccessory?: React.ReactNode;
  headerAccessory?: React.ReactNode;
  onClose: () => void | false;
  closeIcon?: string;
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  searchAccessibilityLabel?: string;
  searchInputRef?: React.Ref<any>;
  searchInputProps?: TextInputProps;
  autoFocus?: boolean;
  sidePane?: boolean;
  searchLoading?: boolean;
  debounceMs?: number;
  filters?: SearchPickerFilter[];
  data: readonly T[];
  renderItem: ListRenderItem<T>;
  keyExtractor: (item: T, index: number) => string;
  listRef?: React.Ref<any>;
  listStyle?: StyleProp<ViewStyle>;
  listProps?: Omit<FlatListProps<T>, 'data' | 'renderItem' | 'keyExtractor'>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  extraData?: FlatListProps<T>['extraData'];
  ListHeaderComponent?: FlatListProps<T>['ListHeaderComponent'];
  ListEmptyComponent?: FlatListProps<T>['ListEmptyComponent'];
  ListFooterComponent?: FlatListProps<T>['ListFooterComponent'];
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onMomentumScrollEnd?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onLayout?: (event: LayoutChangeEvent) => void;
  onContentSizeChange?: (width: number, height: number) => void;
  windowedList?: { key: string; position?: { index: number; delta: number }; onStartReached: () => void };
  onEndReached?: () => void;
  onScrollBeginDrag?: () => void;
  onEndReachedThreshold?: number;
  footer?: React.ReactNode;
};

const DEFAULT_SEARCH_INPUT_PROPS = getClientOrdersSearchTextInputProps(Platform.OS);

const PICKER_LIST_TOP_GAP = 10;

export function SearchPickerScreen<T>({
  visible,
  pickerKey,
  topInset,
  bottomInset = 0,
  title,
  titleIcon,
  titleAccessory,
  headerAccessory,
  onClose,
  closeIcon = 'close',
  search,
  onSearchChange,
  searchPlaceholder = 'Поиск',
  searchAccessibilityLabel,
  searchInputRef,
  searchInputProps,
  autoFocus,
  sidePane = false,
  searchLoading = false,
  debounceMs = 280,
  filters = [],
  data,
  renderItem,
  keyExtractor,
  listRef,
  listStyle,
  listProps,
  contentContainerStyle,
  extraData,
  ListHeaderComponent,
  ListEmptyComponent,
  ListFooterComponent,
  onScroll,
  onMomentumScrollEnd,
  onLayout,
  onContentSizeChange,
  windowedList,
  onEndReached,
  onScrollBeginDrag,
  onEndReachedThreshold = 0.8,
  footer,
}: SearchPickerScreenProps<T>) {
  const colors = useAppSurfaceTheme();
  const [inputValue, setInputValue] = React.useState(search);
  const [inputSelection, setInputSelection] = React.useState<TextInputProps['selection']>();
  const searchbarRef = React.useRef<TextInput>(null);
  const scrollRef = React.useRef<FlashListRef<T>>(null);
  const scrollId = React.useId();
  const { lightweight, observe } = useOrderListBackdrop(false);
  const previousY = React.useRef(0);
  const handleScroll = React.useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = event.nativeEvent.contentOffset.y;
    observe?.(y - previousY.current);
    previousY.current = y;
    onScroll?.(event);
  }, [observe, onScroll]);
  const wasVisibleRef = React.useRef(false);
  const lastPickerKeyRef = React.useRef(pickerKey);
  const skipNextDebounceRef = React.useRef(false);

  React.useEffect(() => {
    const opened = visible && !wasVisibleRef.current;
    const pickerChanged = pickerKey !== lastPickerKeyRef.current;
    if (visible && (opened || pickerChanged)) {
      previousY.current = 0;
      skipNextDebounceRef.current = true;
      setInputValue(search);
      setInputSelection(undefined);
    }
    wasVisibleRef.current = visible;
    lastPickerKeyRef.current = pickerKey;
  }, [pickerKey, search, visible]);

  const dismissSearchKeyboard = React.useCallback(() => {
    searchbarRef.current?.blur?.();
    Keyboard.dismiss();
  }, []);

  const assignSearchInputRef = React.useCallback((value: TextInput | null) => {
    searchbarRef.current = value;
    if (!searchInputRef) return;
    if (typeof searchInputRef === 'function') {
      searchInputRef(value);
      return;
    }
    try {
      (searchInputRef as React.MutableRefObject<any>).current = value;
    } catch {
      // Keep the picker usable when a consumer passes a read-only ref wrapper.
    }
  }, [searchInputRef]);

  const assignListRef = React.useCallback((value: FlashListRef<T> | null) => {
    scrollRef.current = value;
    if (typeof listRef === 'function') listRef(value);
    else if (listRef) listRef.current = value;
  }, [listRef]);

  const handleClose = React.useCallback(() => {
    dismissSearchKeyboard();
    return onClose();
  }, [dismissSearchKeyboard, onClose]);

  React.useEffect(() => {
    if (visible) return undefined;
    dismissSearchKeyboard();
    return undefined;
  }, [dismissSearchKeyboard, visible]);

  React.useEffect(() => () => {
    searchbarRef.current?.blur?.();
    Keyboard.dismiss();
  }, []);

  React.useEffect(() => {
    if (!visible) return undefined;
    if (skipNextDebounceRef.current) {
      skipNextDebounceRef.current = false;
      return undefined;
    }
    if (inputValue === search) return undefined;
    const timeout = setTimeout(() => onSearchChange(inputValue), Math.max(0, debounceMs));
    return () => clearTimeout(timeout);
  }, [debounceMs, inputValue, onSearchChange, search, visible]);

  const commitSearchImmediately = React.useCallback((value: string) => {
    skipNextDebounceRef.current = true;
    setInputSelection(undefined);
    setInputValue(value);
    onSearchChange(value);
  }, [onSearchChange]);

  const changeSearchText = React.useCallback((value: string) => {
    // Release the selection as soon as typing starts; do not reselect each new letter.
    setInputSelection(undefined);
    setInputValue(value);
  }, []);

  const selectSearchText = () => {
    if (inputValue.length) setInputSelection({ start: 0, end: inputValue.length });
  };

  const resolvedInputProps = {
    ...DEFAULT_SEARCH_INPUT_PROPS,
    ...searchInputProps,
    ...(pickerKey === 'product' ? {
      selectTextOnFocus: true,
      selection: inputSelection,
      onFocus: (event: Parameters<NonNullable<TextInputProps['onFocus']>>[0]) => {
        selectSearchText();
        searchInputProps?.onFocus?.(event);
      },
      onBlur: (event: Parameters<NonNullable<TextInputProps['onBlur']>>[0]) => {
        setInputSelection(undefined);
        searchInputProps?.onBlur?.(event);
      },
      // Focus alone does not fire when the user taps the already-focused field.
      ...(Platform.OS === 'web' ? { onClick: selectSearchText } : {
        onPressOut: (event: Parameters<NonNullable<TextInputProps['onPressOut']>>[0]) => {
          selectSearchText();
          searchInputProps?.onPressOut?.(event);
        },
      }),
    } : {}),
  };
  const hasFilters = filters.length > 0;
  const initialToolbarHeight = toolbar.top + toolbar.actionSize + toolbar.bottom;
  const contentStyle = StyleSheet.flatten(contentContainerStyle);
  const callerVerticalPadding = contentStyle?.paddingVertical ?? contentStyle?.padding;
  const callerPaddingTop = contentStyle?.paddingTop ?? callerVerticalPadding;
  const callerPaddingBottom = contentStyle?.paddingBottom ?? callerVerticalPadding;

  if (!visible) return null;

  const close = (
    <Pressable accessibilityRole="button" accessibilityLabel={closeIcon === 'arrow-left' ? 'Назад' : `Закрыть ${title.toLocaleLowerCase('ru')}`}
      onPress={handleClose} style={({ pressed }) => [styles.closeButton, { backgroundColor: colors.panel }, pressed && styles.pressed]}>
      <MaterialCommunityIcons name={(closeIcon === 'arrow-left' ? 'chevron-left' : closeIcon) as any} size={24} color={colors.text} />
    </Pressable>
  );
  const captionIcon = titleIcon ? <MaterialCommunityIcons name={titleIcon as any} size={13} color={colors.muted} /> : null;
  const filterActions = hasFilters ? (
    <View testID="search-picker-filters" style={styles.filterRow}>
      {filters.map(filter => {
        const success = filter.tone === 'success';
        const color = filter.selected ? (success ? colors.green : colors.accentText) : colors.muted;
        const icon = filter.selected
          ? (filter.selectedIcon || (success ? 'package-variant-closed-check' : 'account-star'))
          : (filter.icon || (success ? 'package-variant-closed' : 'account-star-outline'));
        return (
          <Pressable key={filter.key} accessibilityRole="checkbox"
            accessibilityState={{ checked: filter.selected, disabled: !!filter.disabled }}
            accessibilityLabel={filter.accessibilityLabel || filter.label}
            disabled={filter.disabled} onPress={filter.onPress} hitSlop={{ top: 4, left: 3, right: 3, bottom: 0 }}
            style={({ pressed }) => [styles.filterButton, { borderBottomColor: filter.selected ? color : colors.line },
              filter.disabled && styles.disabled, pressed && !filter.disabled && styles.pressed]}>
            <MaterialCommunityIcons name={icon as any} size={12} color={color} />
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.9} maxFontSizeMultiplier={1.15}
              style={[styles.filterLabel, { color }, filter.selected && styles.selectedFilterLabel]}>{filter.label}</Text>
          </Pressable>
        );
      })}
    </View>
  ) : null;
  const accessoryCaption = titleAccessory ? (
    <View style={styles.accessoryRow}>
      {captionIcon}
      <Text accessibilityRole="header" numberOfLines={1} style={[styles.title, { color: colors.text }]}>{title}</Text>
      {titleAccessory}
      {filterActions}
    </View>
  ) : null;

  return (
    <View style={styles.root}>
      <AppListPanel lightweightHeader={lightweight} active={visible} topInset={topInset} bottomInset={bottomInset} scrollRef={scrollRef} scrollId={scrollId}
        headerKey={pickerKey} initialHeaderHeight={topInset + initialToolbarHeight + (titleAccessory ? 40 : 0)}
        initialFooterHeight={64 + bottomInset}
        footer={footer}
        header={(
          <>
            {accessoryCaption}
            <AppListPanelHeader value={inputValue} onChangeText={changeSearchText}
              caption={titleAccessory ? undefined : title} captionIcon={captionIcon}
              captionTrailing={titleAccessory ? undefined : filterActions}
              leading={sidePane ? undefined : close}
              trailing={sidePane ? close : undefined}
              searchLabel={searchAccessibilityLabel || searchPlaceholder} autoFocus={!sidePane && autoFocus}
              searchProps={{
                placeholder: searchPlaceholder,
                loading: searchLoading,
                onClear: () => commitSearchImmediately(''),
                inputRef: assignSearchInputRef,
                inputProps: {
                  ...resolvedInputProps,
                  testID: `search-picker-${pickerKey}-input`,
                  onSubmitEditing: searchInputProps?.onSubmitEditing ?? (() => commitSearchImmediately(inputValue)),
                },
              }}
            />
            {headerAccessory}
          </>
        )}
        renderList={({ paddingTop, paddingBottom }) => (
          <FlashList
            key={windowedList?.key}
            ref={assignListRef}
            {...(listProps as any)}
            // FlashList recycles native cells. Android clipping can detach a moved row.
            removeClippedSubviews={false}
            maintainVisibleContentPosition={pickerKey === 'product' || windowedList ? undefined : { disabled: true }}
            {...(windowedList && {
              initialScrollIndex: windowedList.position?.index,
              initialScrollIndexParams: { viewOffset: windowedList.position?.delta },
              onStartReached: windowedList.onStartReached,
              onStartReachedThreshold: 1.5,
            })}
            nativeID={scrollId}
            style={[styles.list, listStyle]}
            contentContainerStyle={{
              ...contentStyle,
              paddingTop: paddingTop + PICKER_LIST_TOP_GAP + (typeof callerPaddingTop === 'number' ? callerPaddingTop : 0),
              paddingBottom: paddingBottom + (typeof callerPaddingBottom === 'number' ? callerPaddingBottom : 0),
            }}
            data={data as T[]}
            renderItem={renderItem as any}
            keyExtractor={keyExtractor}
            extraData={extraData}
            ListHeaderComponent={ListHeaderComponent}
            ListEmptyComponent={ListEmptyComponent}
            ListFooterComponent={ListFooterComponent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            scrollEventThrottle={16}
            onScroll={observe && pickerKey === 'product' ? handleScroll : onScroll}
            onMomentumScrollEnd={onMomentumScrollEnd}
            onLayout={onLayout}
            onContentSizeChange={onContentSizeChange}
            onEndReached={onEndReached}
            onScrollBeginDrag={onScrollBeginDrag}
            onEndReachedThreshold={onEndReachedThreshold}
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, zIndex: 380, elevation: 380 },
  accessoryRow: {
    minHeight: 40, paddingHorizontal: toolbar.inset, flexDirection: 'row', alignItems: 'center', gap: 8,
  },
  title: { fontSize: 11, lineHeight: 14, fontWeight: '600', flexShrink: 1, includeFontPadding: false },
  closeButton: {
    width: toolbar.actionSize, height: toolbar.actionSize, borderRadius: toolbar.actionSize / 2,
    alignItems: 'center', justifyContent: 'center',
  },
  filterRow: {
    marginLeft: 'auto', flexShrink: 1, maxWidth: '72%', flexDirection: 'row',
    alignItems: 'center', justifyContent: 'flex-end', gap: toolbar.gap,
  },
  filterButton: {
    minWidth: 0, flexShrink: 1, borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row', alignItems: 'center', gap: 3,
  },
  filterLabel: { flexShrink: 1, fontSize: 10, lineHeight: 12, fontWeight: '500', includeFontPadding: false },
  selectedFilterLabel: { fontWeight: '700' },
  list: { flex: 1, minHeight: 0 },
  pressed: { opacity: 0.76 },
  disabled: { opacity: 0.62 },
});
