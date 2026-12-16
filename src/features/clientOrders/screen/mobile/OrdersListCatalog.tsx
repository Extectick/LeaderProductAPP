import React, { useMemo, useState } from 'react';
import { Keyboard, Modal, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppListPanel, AppListPanelHeader } from '@/components/ui/AppListPanel';
import { APP_TOOLBAR_LAYOUT } from '@/components/ui/appToolbarLayout';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import { HelpIcon } from '@/src/features/help/components/HelpPrimitives';
import { useHelpReducedMotion } from '@/src/features/help/helpTheme';
import { formatMoney, getClientOrderItemsCount, getOrderDisplayStatusLabelWithQueue } from '../../lib/clientOrdersShared';
import { getClientOrderInvoicePresentation } from '../../lib/clientOrderInvoices';
import { getOrderListPresentation } from '../../lib/orderListPresentation';
import { getOrderListProblem, orderTitle } from '../../lib/orderPresentation';
import { OrderListCard, OrderListSeparator } from './OrderListCard';
import { orderListExampleSections } from './orderListExamples';

type Props = { onClose: () => void };
type Example = (typeof orderListExampleSections)[number]['data'][number];

function exampleDetails({ order }: Example) {
  const invoice = getClientOrderInvoicePresentation(order);
  const { stage, note, deviceStatus } = getOrderListPresentation(order, invoice.state);
  const messages = [getOrderListProblem(order), order.lastExportError, order.last1cError, order.draftReview?.message,
    order.debtReason, order.invoiceWaitReason, order.readOnlyReason]
    .filter((message): message is string => typeof message === 'string' && message.trim().length > 0)
    .filter((message, index, all) => all.indexOf(message) === index);
  const fields = [
    `На карточке: ${stage.text}`,
    note && `Примечание: ${note.text}`,
    `Документ: ${orderTitle(order)}, ${getClientOrderItemsCount(order)} поз.`,
    order.status && `Код заказа: ${order.status}`,
    (order.currentState1c || order.status1c) && `Статус 1С: ${order.currentState1c || order.status1c}`,
    `Синхронизация: ${order.syncState}`,
    deviceStatus && `На устройстве: ${deviceStatus}`,
    order.queuePosition && `Место в очереди: ${order.queuePosition}`,
    invoice.visible && `Счёт: ${invoice.label}${invoice.version && invoice.version > 1 ? `, версия ${invoice.version}` : ''}`,
    order.profitAvailable && order.profit != null && `Прибыль: ${formatMoney(order.profit, order.currency)}${order.profitFreshness?.status === 'stale' ? ' (предыдущий расчёт)' : ''}`,
  ].filter(Boolean).join('\n');
  return [fields, ...messages].join('\n\n');
}

export function OrdersListCatalog({ onClose }: Props) {
  const colors = useAppSurfaceTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useHelpReducedMotion();
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const scrollRef = React.useRef<SectionList<Example>>(null);
  const scrollId = React.useId();
  const sections = useMemo(() => {
    const words = query.trim().toLocaleLowerCase('ru-RU').split(/\s+/u).filter(Boolean);
    if (!words.length) return orderListExampleSections;
    return orderListExampleSections.flatMap(section => {
      const data = section.data.filter(example => {
        const { order } = example;
        const text = [
          section.title, example.id, example.label, order.status, order.syncState, order.currentState1c,
          order.invoiceState, (order as { offlineDraftStatus?: string }).offlineDraftStatus, order.number1c,
          order.counterparty?.name, getOrderDisplayStatusLabelWithQueue(order), exampleDetails(example),
        ].filter(Boolean).join(' ').toLocaleLowerCase('ru-RU');
        return words.every(word => text.includes(word));
      });
      return data.length ? [{ ...section, data }] : [];
    });
  }, [query]);

  return (
    <Modal
      visible
      presentationStyle="fullScreen"
      statusBarTranslucent
      navigationBarTranslucent
      animationType={reducedMotion ? 'none' : 'slide'}
      onRequestClose={onClose}
    >
      <View
        testID="orders-list-catalog"
        style={[styles.screen, { backgroundColor: colors.background }]}
      >
        <View style={styles.content}>
          <AppListPanel active topInset={insets.top} bottomInset={insets.bottom} scrollRef={scrollRef} scrollId={scrollId}
            initialHeaderHeight={insets.top + APP_TOOLBAR_LAYOUT.top + APP_TOOLBAR_LAYOUT.actionSize + APP_TOOLBAR_LAYOUT.bottom}
            header={<AppListPanelHeader
            value={query}
            onChangeText={setQuery}
            searchLabel="Найти статус или ошибку"
            searchProps={{ placeholder: 'Статус или ошибка' }}
            caption="Тест дизайна"
            trailing={(
              <HelpIcon
                name="close"
                label="Закрыть тест дизайна"
                onPress={onClose}
                color={colors.text}
                style={{ width: APP_TOOLBAR_LAYOUT.actionSize, height: APP_TOOLBAR_LAYOUT.actionSize, backgroundColor: colors.panel, borderRadius: APP_TOOLBAR_LAYOUT.actionSize / 2 }}
              />
            )}
          />}
            renderList={({ paddingTop, paddingBottom }) => <SectionList
            ref={scrollRef}
            nativeID={scrollId}
            sections={sections}
            extraData={expandedId}
            keyExtractor={item => item.id}
            ItemSeparatorComponent={OrderListSeparator}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            stickySectionHeadersEnabled={false}
            contentContainerStyle={{ paddingTop, paddingBottom }}
            renderSectionHeader={({ section }) => (
              <Text accessibilityRole="header" style={[styles.sectionTitle, { backgroundColor: colors.background, color: colors.text, borderColor: colors.line }]}>
                {section.title}
              </Text>
            )}
            renderItem={({ item }) => {
              const details = exampleDetails(item);
              const expanded = expandedId === item.id;
              const toggleDetails = () => {
                Keyboard.dismiss();
                setExpandedId(expanded ? null : item.id);
              };
              return (
                <View style={styles.example}>
                  {item.loading ? (
                    <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={toggleDetails}>
                      <Text style={[styles.exampleLabel, { color: colors.muted }]}>{item.label}</Text>
                    </Pressable>
                  ) : <Text style={[styles.exampleLabel, { color: colors.muted }]}>{item.label}</Text>}
                  <OrderListCard
                    order={item.order}
                    loading={item.loading}
                    onPressOrder={item.loading ? undefined : toggleDetails}
                  />
                  {expanded ? (
                    <Text selectable style={[styles.details, { color: colors.text, backgroundColor: colors.panel }]}>
                      {details}
                    </Text>
                  ) : null}
                </View>
              );
            }}
            ListEmptyComponent={<Text accessibilityLiveRegion="polite" style={[styles.empty, { color: colors.muted }]}>Примеры не найдены</Text>}
          />} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flex: 1, width: '100%', maxWidth: 760, alignSelf: 'center' },
  sectionTitle: {
    paddingHorizontal: APP_TOOLBAR_LAYOUT.inset,
    paddingTop: 12,
    paddingBottom: 6,
    fontSize: 16,
    fontWeight: '600',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  example: { paddingTop: 7 },
  exampleLabel: { marginHorizontal: APP_TOOLBAR_LAYOUT.inset, fontSize: 11, lineHeight: 15 },
  details: {
    marginHorizontal: APP_TOOLBAR_LAYOUT.inset,
    marginBottom: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    fontSize: 13,
    lineHeight: 18,
  },
  empty: { textAlign: 'center', padding: 16, fontSize: 14 },
});
