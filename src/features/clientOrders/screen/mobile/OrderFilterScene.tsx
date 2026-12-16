import React from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { AppPickerListRow } from '@/components/ui/AppPickerListRow';
import { AppListPanel, AppListPanelActionButton, AppListPanelHeader } from '@/components/ui/AppListPanel';
import { AppWorkspaceHeader } from '@/components/ui/AppWorkspaceHeader';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import { APP_TOOLBAR_LAYOUT as toolbar } from '@/components/ui/appToolbarLayout';
import { HelpIcon } from '@/src/features/help/components/HelpPrimitives';

const toolbarHeight = toolbar.top + toolbar.actionSize + toolbar.bottom;
const side = { width: toolbar.actionSize, height: toolbar.actionSize, borderRadius: toolbar.actionSize / 2 };

type Search = { value: string; onChangeText: (value: string) => void; placeholder: string };

export function OrderFilterActions({resetDisabled, onReset, onApply, applyLabel='Готово'}: {
  resetDisabled?:boolean; onReset:()=>void; onApply:()=>void; applyLabel?:string;
}) {
  const colors = useAppSurfaceTheme();
  return (
    <View style={styles.actions}>
      <View style={styles.action}>
        <Pressable accessibilityRole="button" disabled={resetDisabled} onPress={onReset} style={({ pressed }) => [styles.reset,
          { backgroundColor: colors.panel, opacity: resetDisabled ? 0.4 : pressed ? 0.7 : 1 }]}>
          <Text style={[styles.resetText, { color: colors.accentText }]}>Сбросить</Text>
        </Pressable>
      </View>
      <View style={styles.action}><AppListPanelActionButton text={applyLabel} icon="checkmark" onPress={onApply} /></View>
    </View>
  );
}

export function OrderFilterScene({ title, titleIcon, topInset, bottomInset, nested = false, active = true, search, resetDisabled, applyLabel = 'Готово', onClose, onApply, onReset, children }: {
  title: string; topInset: number; bottomInset: number; nested?: boolean; active?: boolean; search?: Search; resetDisabled?: boolean;
  titleIcon?: React.ComponentProps<typeof MaterialCommunityIcons>['name']; applyLabel?: string;
  onClose: () => void; onApply: () => void; onReset: () => void; children: React.ReactNode;
}) {
  const colors = useAppSurfaceTheme();
  const scrollRef = React.useRef<ScrollView>(null);
  const scrollId = React.useId();
  const close = <HelpIcon name={nested ? 'chevron-back' : 'close'} label={nested ? 'Назад к фильтрам' : 'Закрыть фильтры'}
    style={{ ...side, backgroundColor: colors.panel }} size={24} onPress={onClose} />;
  const header = (
    <View style={styles.header}>
      {search ? (
        <AppListPanelHeader value={search.value} onChangeText={search.onChangeText} caption={title} leading={close}
          captionIcon={titleIcon ? <MaterialCommunityIcons name={titleIcon} size={13} color={colors.muted} /> : undefined}
          searchLabel={search.placeholder} searchProps={{ placeholder: search.placeholder }} />
      ) : (
        <AppWorkspaceHeader colors={colors} contentSurface="plain" leading={nested ? close : undefined} trailing={!nested ? close : undefined}>
          <Text accessibilityRole="header" numberOfLines={1} style={[styles.heading, { color: colors.text }]}>{title}</Text>
        </AppWorkspaceHeader>
      )}
    </View>
  );

  return (
    <KeyboardAvoidingView style={styles.scene} behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      pointerEvents={active ? 'auto' : 'none'} accessibilityViewIsModal={active} accessibilityElementsHidden={!active}
      importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}>
      <AppListPanel active={active} header={header} topInset={topInset} bottomInset={bottomInset} scrollRef={scrollRef} scrollId={scrollId}
        initialHeaderHeight={topInset + toolbarHeight} initialFooterHeight={64 + bottomInset}
        ids={{ root: 'orders-filter-scene', header: 'orders-filter-header', footer: 'orders-filter-actions' }}
        footer={<OrderFilterActions resetDisabled={resetDisabled} onReset={onReset} onApply={onApply} applyLabel={applyLabel} />}
        renderList={({ paddingTop, paddingBottom, onScroll }) => (
          <ScrollView ref={scrollRef} nativeID={scrollId} style={styles.scene} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
            onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={{ paddingTop, paddingBottom }}>
            <View style={styles.content}>{children}</View>
          </ScrollView>
        )} />
    </KeyboardAvoidingView>
  );
}

export function OrderFilterChoice({ label, value, detail, icon, onPress, onReset, checked, selected, expanded }: {
  label: string; value?: string; detail?: string | null; icon?: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  onPress: () => void; onReset?: () => void; checked?: boolean; selected?: boolean; expanded?: boolean;
}) {
  const colors = useAppSurfaceTheme();
  const trailing = checked === undefined
    ? expanded === undefined ? undefined : expanded ? 'chevron-up' : 'chevron-down'
    : checked ? 'check-circle' : 'checkbox-blank-circle-outline';
  const accessibilityLabel = value ? `${label}: ${value}` : label;
  return (
    <View style={styles.choice}>
      <AppPickerListRow
        title={value ?? label} caption={value ? label : undefined} detail={detail} icon={icon}
        selected={checked ?? selected} trailingIcon={onReset ? null : trailing}
        accessibilityRole={checked === undefined ? 'button' : 'checkbox'} accessibilityState={{ checked, expanded }}
        accessibilityLabel={detail ? `${accessibilityLabel}. ${detail}` : accessibilityLabel} onPress={onPress}
        style={onReset ? styles.choiceWithReset : undefined} />
      {onReset ? (
        <View pointerEvents="box-none" style={styles.choiceReset}>
          <HelpIcon name="close" label={`Сбросить: ${label}`} size={18} color={colors.muted} onPress={onReset} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { flex: 1, minHeight: 0 },
  header: { width: '100%', maxWidth: 680, alignSelf: 'center' },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: '600', flexShrink: 1 },
  content: { width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: toolbar.inset },
  actions: { width: '100%', maxWidth: 648, alignSelf: 'center', flexDirection: 'row', gap: toolbar.gap },
  action: { flex: 1, minWidth: 0 },
  reset: { height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  resetText: { fontSize: 14, fontWeight: '600' },
  choice: { marginHorizontal: -toolbar.inset },
  choiceWithReset: { paddingRight: toolbar.inset + 40 },
  choiceReset: { position: 'absolute', top: 0, bottom: StyleSheet.hairlineWidth, right: toolbar.inset, justifyContent: 'center' },
});
