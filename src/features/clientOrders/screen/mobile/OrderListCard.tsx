import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { AppConversationListRow } from '@/components/ui/AppConversationListRow';
import ContextMenuTrigger from '@/components/ui/ContextMenuTrigger';
import type { ContextMenuItem } from '@/components/ui/ContextMenu';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import { APP_TOOLBAR_LAYOUT } from '@/components/ui/appToolbarLayout';
import { useHelpReducedMotion } from '@/src/features/help/helpTheme';
import type { ClientOrder } from '@/utils/clientOrdersService';
import { getClientOrderInvoiceState, getDownloadableClientOrderInvoices, hasClientOrderInvoiceDocument } from '../../lib/clientOrderInvoices';
import { formatMoney, getClientOrderDisplayNumber, getClientOrderItemsCount } from '../../lib/clientOrdersShared';
import { formatDateOnly } from '../../lib/clientOrdersUi';
import { OrderProfitBadge } from '../../components/OrderProfitBadge';
import { amendmentStatusLabel, submittedVersionOf } from '../../lib/orderSubmissionPresentation';
import { hasPriceReview } from '../../lib/priceReview';
import { orderTitle } from '../../lib/orderPresentation';
import { getOrderListDelivery, getOrderListPresentation, getOrderListProfit } from '../../lib/orderListPresentation';

export type OrderListContextAction = 'submit' | 'unqueue' | 'copy' | 'order-share' | 'invoice-request' | 'invoice-download' | 'invoice-share';

type Props = {
  order: ClientOrder;
  onPressOrder?: (order: ClientOrder) => void;
  onContextAction?: (order: ClientOrder, action: OrderListContextAction) => void;
  loading?: boolean;
  disabled?: boolean;
  savedSnapshot?: boolean;
  wide?: boolean;
};

const figuresEdgeInset = 8;
export const ORDERS_LIST_CARD_MIN_HEIGHT = 52;

export function OrderListSeparator() {
  const { line } = useAppSurfaceTheme();
  return <View pointerEvents="none" style={[styles.separator, { backgroundColor: line }]} />;
}

export const OrderListCard = React.memo(function OrderListCard({
  order, onPressOrder, onContextAction, loading = false, disabled = false, savedSnapshot = false, wide = false,
}: Props) {
  const colors = useAppSurfaceTheme();
  const reducedMotion = useHelpReducedMotion();
  const counterparty = order.counterparty?.name || 'Контрагент не выбран';
  const customerLabel = counterparty.replace(/[ \t]+(ИП)$/u, '\u00a0$1');
  const queuedForSending = order.syncState === 'QUEUED';
  const invoiceState = getClientOrderInvoiceState(order);
  const { stage, note, deviceStatus, edgeTone } = getOrderListPresentation(order, invoiceState);
  const toneColor = { danger: colors.danger, info: colors.accentText, success: colors.green, neutral: colors.muted,
    waiting: colors.dark ? '#FBBF24' : '#B45309' };
  const submitted = order.origin === 'device' ? submittedVersionOf(order) : null;
  const stageLabel = order.shipmentProhibited ? stage.text
    : amendmentStatusLabel(order) || (deviceStatus === 'API_ACCEPTED' ? 'Принят сервером, обрабатывается' : stage.text);
  const submittedDetails = submitted
    ? `${submitted.number1c ? 'В 1С' : 'В API'}: ${submitted.itemsCount} поз. · ${formatMoney(submitted.totalAmount || 0, order.currency)}`
    : null;
  const number = submitted?.number1c || getClientOrderDisplayNumber(order);
  const amount = formatMoney(order.totalAmount, order.currency);
  const profit = getOrderListProfit(order, savedSnapshot);
  const deliveryDate = formatDateOnly(order.deliveryDate);
  const delivery = getOrderListDelivery(order);
  const itemsCount = getClientOrderItemsCount(order);
  const interactionDisabled = disabled || loading;
  const contextItems = (): ContextMenuItem<OrderListContextAction>[] => {
    const sendFailed = !!((order.last1cError || order.lastExportError)
      && (order.number1c || order.sentTo1cAt || Number(order.exportAttempts || 0) > 0));
    const isDraft = order.status === 'DRAFT' || (!order.number1c && (order.origin === 'device' || order.origin === 'local'));
    const canSend = !queuedForSending && deviceStatus !== 'SENDING' && deviceStatus !== 'API_ACCEPTED' && !order.hasRealization && order.status !== 'CANCELLED'
      && ((isDraft && !order.readOnly) || sendFailed || (!order.readOnly && hasPriceReview(order)));
    const invoiceAvailable = !!order.invoiceDownloadAvailable
      || getDownloadableClientOrderInvoices(order).length > 0;
    const canRequestInvoice = hasClientOrderInvoiceDocument(order) && order.status !== 'CANCELLED' && !queuedForSending && !invoiceAvailable;
    return [
      {
        key: 'order-share',
        label: 'Поделиться с клиентом',
        action: 'order-share',
        icon: 'link-outline',
        onSelect: () => onContextAction?.(order, 'order-share'),
      },
      {
        key: 'submit',
        label: submitted ? 'Проверить и отправить изменения' : sendFailed ? 'Проверить и отправить' : 'Отправить в 1С',
        action: 'submit',
        icon: sendFailed ? 'refresh-outline' : 'cloud-upload-outline',
        visible: canSend,
        onSelect: () => onContextAction?.(order, 'submit'),
      },
      {
        key: 'unqueue',
        label: 'Отменить отправку',
        action: 'unqueue',
        icon: 'close-circle-outline',
        visible: queuedForSending,
        destructive: true,
        onSelect: () => onContextAction?.(order, 'unqueue'),
      },
      {
        key: 'copy',
        label: 'Копировать',
        action: 'copy',
        icon: 'copy-outline',
        onSelect: () => onContextAction?.(order, 'copy'),
      },
      {
        key: 'invoice-download',
        label: 'Скачать счёт',
        action: 'invoice-download',
        icon: 'download-outline',
        visible: invoiceAvailable,
        onSelect: () => onContextAction?.(order, 'invoice-download'),
      },
      {
        key: 'invoice-share',
        label: 'Отправить счёт',
        action: 'invoice-share',
        icon: 'share-social-outline',
        visible: invoiceAvailable,
        onSelect: () => onContextAction?.(order, 'invoice-share'),
      },
      {
        key: 'invoice-request',
        label: 'Запросить счёт',
        action: 'invoice-request',
        icon: 'document-text-outline',
        visible: canRequestInvoice,
        disabled: ['WAITING', 'QUEUED', 'SENDING'].includes(invoiceState) || !!order.invoiceRequestPending,
        onSelect: () => onContextAction?.(order, 'invoice-request'),
      },
    ];
  };

  const identity = (
    <View style={[styles.identity, wide && styles.wideIdentity]}>
      <Text style={[styles.customer, wide && styles.widePrimary, { color: colors.text }]}
        numberOfLines={2} textBreakStrategy="balanced">{customerLabel}</Text>
      <Text style={[styles.documentNumber, wide && styles.wideSecondary, { color: colors.muted }]}
        numberOfLines={1} ellipsizeMode="middle">{number}</Text>
    </View>
  );
  const destination = delivery ? (
    <Text style={[styles.destination, wide && styles.wideDestination, { color: colors.muted }]}>{delivery.text}</Text>
  ) : null;
  const status = (
    <View style={wide ? styles.wideStatus : styles.metaRow}>
      <Text style={[styles.stage, wide && styles.widePrimary, { color: toneColor[stage.tone] }]}
        numberOfLines={wide ? undefined : 1}>{stageLabel}</Text>
      {deliveryDate !== '—' ? (
        <View style={styles.delivery}>
          <MaterialCommunityIcons name="calendar-outline" size={wide ? 14 : 12} color={colors.muted} />
          <Text numberOfLines={1} style={[styles.metaText, wide && styles.wideSecondary, { color: colors.muted }]}>{deliveryDate}</Text>
        </View>
      ) : null}
    </View>
  );
  const money = (
    <View style={[styles.money, wide && styles.wideMoney]}>
      <View style={styles.amountRow}>
        {loading ? <ActivityIndicator size={13} color={colors.accentText} /> : null}
        <Text style={[styles.amount, wide && styles.widePrimary, { color: colors.text }]}
          numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{amount}</Text>
      </View>
      {profit ? <OrderProfitBadge figure={profit} testID="orders-row-profit" edgeExtension={figuresEdgeInset} /> : null}
    </View>
  );
  const renderRow = (triggerProps?: Parameters<React.ComponentProps<typeof ContextMenuTrigger>['children']>[0]) => (
    <AppConversationListRow
      {...triggerProps}
      ids={{ root: `orders-list-row-${order.guid}` }}
      edgeColor={toneColor[edgeTone]}
      accessibilityRole={onPressOrder || onContextAction ? 'button' : 'summary'}
      accessibilityLabel={[counterparty, orderTitle(order), amount, profit?.accessibilityLabel, stageLabel, `${itemsCount} поз.`, submittedDetails,
        delivery?.text, deliveryDate !== '—' && `${delivery?.pickup ? 'Дата самовывоза' : 'Плановая отгрузка'} ${deliveryDate}`,
        note?.text].filter(Boolean).join('. ')}
      accessibilityHint={onContextAction ? 'Удерживайте для действий с заказом' : undefined}
      accessibilityState={{ busy: loading }}
      disabled={interactionDisabled}
      reducedMotion={reducedMotion}
      onPress={onPressOrder ? () => onPressOrder(order) : undefined}
      style={[styles.card, wide && styles.wideCard, { opacity: disabled ? 0.5 : 1 }]}
    >
      {wide ? (
        <View style={styles.wideRow}>
          {identity}
          <View style={styles.wideDelivery}>{destination}</View>
          {status}
          {money}
        </View>
      ) : (
        <>
          <View style={styles.cardHeader}>
            {identity}
            {money}
          </View>
          {destination}
          {status}
        </>
      )}
      {submittedDetails ? <Text style={[styles.destination, { color: colors.muted }]}>{submittedDetails}</Text> : null}
      {note ? (
        <View style={styles.note}>
          {note.tone === 'danger' ? <MaterialCommunityIcons name="alert-circle-outline" size={14} color={colors.danger} /> : null}
          <Text style={[styles.noteText, { color: toneColor[note.tone] }]} numberOfLines={1}>{note.text}</Text>
        </View>
      ) : null}
    </AppConversationListRow>
  );
  return onContextAction ? (
    <ContextMenuTrigger itemKey={order.guid} items={contextItems} disabled={interactionDisabled}>{renderRow}</ContextMenuTrigger>
  ) : renderRow();
});

const styles = StyleSheet.create({
  card: { minHeight: ORDERS_LIST_CARD_MIN_HEIGHT, paddingVertical: 6 },
  wideCard: { paddingVertical: 10 },
  wideRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 18, marginRight: figuresEdgeInset - APP_TOOLBAR_LAYOUT.inset },
  wideIdentity: { flex: 2, gap: 3 },
  wideDelivery: { flex: 2, minWidth: 0 },
  wideDestination: { marginTop: 0, fontSize: 15, lineHeight: 20 },
  wideStatus: { flex: 1.5, minWidth: 0, gap: 3 },
  wideMoney: { flex: 1.5, maxWidth: '100%', gap: 3 },
  widePrimary: { fontSize: 16, lineHeight: 20 },
  wideSecondary: { fontSize: 12, lineHeight: 16 },
  separator: { height: StyleSheet.hairlineWidth, marginHorizontal: APP_TOOLBAR_LAYOUT.inset },
  cardHeader: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginRight: figuresEdgeInset - APP_TOOLBAR_LAYOUT.inset,
  },
  identity: { flex: 1, minWidth: 0, gap: 1 },
  customer: { fontSize: 14, lineHeight: 18, fontWeight: '600', includeFontPadding: false },
  documentNumber: { fontSize: 10, lineHeight: 12, fontVariant: ['tabular-nums'], includeFontPadding: false },
  money: { maxWidth: '52%', minWidth: 0, alignItems: 'flex-end', gap: 1 },
  amountRow: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 4 },
  amount: { flexShrink: 1, fontSize: 15, lineHeight: 18, fontWeight: '700', fontVariant: ['tabular-nums'], includeFontPadding: false },
  metaRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 2,
    marginRight: figuresEdgeInset - APP_TOOLBAR_LAYOUT.inset,
  },
  stage: { flexShrink: 1, minWidth: 0, fontSize: 11, lineHeight: 14, fontWeight: '600', includeFontPadding: false },
  delivery: { flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 0 },
  metaText: { fontSize: 10, lineHeight: 14, includeFontPadding: false, fontVariant: ['tabular-nums'] },
  destination: { marginTop: 3, fontSize: 11, lineHeight: 14, includeFontPadding: false },
  note: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  noteText: { flexShrink: 1, minWidth: 0, fontSize: 12, lineHeight: 17 },
});
