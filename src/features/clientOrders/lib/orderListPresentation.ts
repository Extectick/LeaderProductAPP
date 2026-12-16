import type { ClientOrder, ClientOrderInvoiceState } from '@/utils/clientOrdersService';
import { getOrderDisplayStatus, getOrderMarkupPercent, normalizeClientOrderDeliveryMethod } from './clientOrdersShared';
import { formatOrderProfitFigure, getOrderListProblem, normalizeClientOrderUserErrorMessage } from './orderPresentation';
import { orderProfitFreshnessHint } from './orderReadFreshness';
import { isDeviceDraftVersionConflict } from './draftReview';
import type { OfflineDraftStatus } from '../offline/offlineOrdersDatabase';

type Tone = 'neutral' | 'info' | 'success' | 'danger';
type Label = { text: string; tone: Tone };
type DeviceOrder = ClientOrder & { offlineDraftStatus?: OfflineDraftStatus };

export function getOrderListDelivery({ deliveryMethod, deliveryAddress }: Pick<ClientOrder, 'deliveryMethod' | 'deliveryAddress'>) {
  const method = normalizeClientOrderDeliveryMethod(deliveryMethod);
  if (method === 'Самовывоз') return { text: method, pickup: true };

  const address = deliveryAddress?.fullAddress?.trim() || deliveryAddress?.address?.trim() || deliveryAddress?.name?.trim();
  if (address) return { text: address, pickup: false };
  return method ? { text: 'Доставка', pickup: false } : null;
}

export function getOrderListProfit(order: ClientOrder, saved = false) {
  const { profit } = order;
  if (order.profitAvailable !== true || typeof profit !== 'number' || !Number.isFinite(profit)) return null;

  const figure = formatOrderProfitFigure(profit, order.currency, getOrderMarkupPercent(order));
  if (!figure) return null;
  const previous = orderProfitFreshnessHint(order) ?? (saved || order.readState?.stale ? 'Предыдущий расчёт прибыли' : null);
  return {
    ...figure,
    accessibilityLabel: [previous ?? (figure.tone === 'danger' ? 'Убыток по заказу' : 'Прибыль по заказу'), figure.amountText,
      figure.markupText && `Наценка ${figure.markupText}`].filter(Boolean).join('. '),
  };
}

const stages = {
  draft: { text: 'Черновик', tone: 'neutral' },
  queued: { text: 'В очереди', tone: 'info' },
  sending: { text: 'Отправка проверяется', tone: 'info' },
  working: { text: 'В работе', tone: 'info' },
  approval: { text: 'Ждёт согласования', tone: 'info' },
  prepayment: { text: 'Ждёт предоплату', tone: 'info' },
  payment: { text: 'Ждёт оплату', tone: 'info' },
  ready: { text: 'К отгрузке', tone: 'info' },
  shipping: { text: 'Отгружается', tone: 'info' },
  partial: { text: 'Частично выполнен', tone: 'info' },
  notPosted: { text: 'Не проведен', tone: 'danger' },
  complete: { text: 'Завершён', tone: 'success' },
  cancelling: { text: 'Отмена запрошена', tone: 'info' },
  cancelled: { text: 'Отменён', tone: 'neutral' },
  rejected: { text: 'Отклонён', tone: 'danger' },
  blocked: { text: 'Отгрузка запрещена', tone: 'danger' },
  verifying: { text: 'Статус уточняется', tone: 'neutral' },
  unknown: { text: 'Статус неизвестен', tone: 'neutral' },
} satisfies Record<string, Label>;

const waitingStages = new Set<Label>([
  stages.queued, stages.sending, stages.approval, stages.prepayment, stages.payment,
  stages.cancelling, stages.verifying, stages.unknown,
]);

const businessStage: Record<string, Label> = {
  DRAFT: stages.draft,
  QUEUED: stages.queued,
  SENT_TO_1C: stages.working,
  SENT: stages.working,
  POSTED: stages.working,
  CONFIRMED: stages.working,
  AWAITING_APPROVAL: stages.approval,
  NOT_CONFIRMED: stages.approval,
  AWAITING_ADVANCE_BEFORE_SUPPLY: stages.prepayment,
  AWAITING_PREPAYMENT_BEFORE_SHIPMENT: stages.prepayment,
  READY_FOR_SUPPLY: stages.working,
  AWAITING_SUPPLY: stages.working,
  TO_SUPPLY: stages.working,
  IN_RESERVE: stages.working,
  TO_FULFILLMENT: stages.working,
  READY_TO_CLOSE: stages.working,
  TO_SHIP: stages.ready,
  READY_FOR_SHIPMENT: stages.ready,
  SHIPPING_IN_PROGRESS: stages.shipping,
  AWAITING_PAYMENT_AFTER_SHIPMENT: stages.payment,
  PARTIAL: stages.partial,
  COMPLETED: stages.complete,
  CLOSED: stages.complete,
  CANCELLED: stages.cancelled,
  REJECTED: stages.rejected,
  DEBT: stages.blocked,
};

const invoiceNote: Partial<Record<ClientOrderInvoiceState, Label>> = {
  WAITING: { text: 'Счёт готовится', tone: 'neutral' },
  QUEUED: { text: 'Счёт готовится', tone: 'neutral' },
  SENDING: { text: 'Счёт готовится', tone: 'neutral' },
  AVAILABLE: { text: 'Счёт готов', tone: 'success' },
  PARTIAL: { text: 'Счёт отправлен частично', tone: 'danger' },
  ERROR: { text: 'Ошибка счёта', tone: 'danger' },
};

const postingFailurePattern = /не (?:провед[её]н|провела|(?:удалось|смогла?) (?:провести|перепровести))|ошибка (?:при )?проведени[яеи]/i;

const shortProblemLabels: ReadonlyArray<readonly [RegExp, string]> = [
  [/(?:недостаточно|не хватает) (?:доступного )?остатк/i, 'Недостаточно остатка'],
  [/состав заказа .+отличается/i, 'Состав заказа в 1С отличается'],
  [/адрес (?:доставки )?(?:больше )?недоступен|адрес доставки не найден/i, 'Адрес недоступен'],
  [/вид цены недоступен .*сотруднику|нет (?:прав на вид|доступа к виду) цены/i, 'Нет доступа к виду цены'],
  [/вид цены (?:больше )?недоступен|вид цены не найден/i, 'Вид цены недоступен'],
  [/цены (?:товаров )?изменились/i, 'Цены изменились'],
];

export function getOrderListPresentation(order: DeviceOrder, invoiceState: ClientOrderInvoiceState) {
  const status = getOrderDisplayStatus(order);
  const deviceStatus = order.origin === 'device' ? order.offlineDraftStatus : undefined;
  const queued = deviceStatus === 'READY_TO_SEND' || order.syncState === 'QUEUED';
  const hasOnecOrder = Boolean(order.number1c || order.sentTo1cAt || order.origin === 'onec' || order.origin === 'merged');
  const postingFailure = postingFailurePattern.test(order.last1cError || order.lastExportError || '');
  const notPosted = hasOnecOrder && !queued && deviceStatus !== 'SENDING' && !order.readState?.verificationRequired
    && !order.hasRealization && order.syncState !== 'CANCEL_REQUESTED'
    && !['CANCELLED', 'REJECTED', 'CLOSED', 'COMPLETED'].includes(status)
    && (order.isPostedIn1c === false || (order.isPostedIn1c !== true && postingFailure));
  const stage = getStage();
  const note = getNote();
  const edgeTone: Tone | 'waiting' = note?.tone === 'danger' || stage.tone === 'danger' ? 'danger'
    : waitingStages.has(stage) || (queued && stage !== stages.cancelled) ? 'waiting' : stage.tone;

  function getStage(): Label {
    if (status === 'DEBT') return stages.blocked;
    if (order.syncState === 'CANCEL_REQUESTED') return stages.cancelling;
    if (deviceStatus === 'SENDING') return stages.sending;
    if (queued && !hasOnecOrder) return stages.queued;
    if (deviceStatus === 'ON_DEVICE' && !hasOnecOrder) return stages.draft;
    if (order.readState?.verificationRequired) return stages.verifying;
    if (notPosted) return stages.notPosted;
    if (!hasOnecOrder && status === 'QUEUED' && (order.syncState === 'ERROR' || order.syncState === 'CONFLICT')) return stages.draft;
    if (!order.status && !order.currentState1c && !order.status1c && hasOnecOrder) return stages.unknown;
    return Object.hasOwn(businessStage, status) ? businessStage[status] : stages.unknown;
  }

  function getNote(): Label | undefined {
    if (status === 'DEBT') return { text: 'Задолженность', tone: 'danger' };
    if (deviceStatus === 'SENDING') return undefined;
    if (deviceStatus === 'PRICE_REVIEW') return { text: 'Цены изменились', tone: 'danger' };
    if (deviceStatus === 'NEEDS_EDIT' && isDeviceDraftVersionConflict(order)) return { text: 'Изменения не отправлены', tone: 'danger' };
    if (order.syncState === 'CONFLICT') return { text: 'Конфликт версий', tone: 'danger' };
    const problem = getOrderListProblem(order) ?? (order.draftReview?.message
      ? normalizeClientOrderUserErrorMessage(order.draftReview.message) : null);
    if (problem || notPosted) {
      const text = getShortProblem(problem);
      return text ? { text, tone: 'danger' } : undefined;
    }
    if (queued && hasOnecOrder) return { text: 'Изменения в очереди', tone: 'neutral' };
    if (deviceStatus === 'ON_DEVICE' && hasOnecOrder) return { text: 'Изменения на телефоне', tone: 'neutral' };
    if (status === 'AWAITING_PAYMENT_AFTER_SHIPMENT') return { text: 'Оплата после отгрузки', tone: 'neutral' };
    return invoiceNote[invoiceState];
  }

  function getShortProblem(problem: string | null) {
    if (order.syncState === 'CANCEL_REQUESTED') return 'Ошибка отмены';
    if (postingFailure && notPosted) return 'Ошибка проведения';
    if (order.exportValidation?.itemErrors?.some(item => item.code === 'INSUFFICIENT_STOCK')) return 'Недостаточно остатка';
    const matched = problem && shortProblemLabels.find(([pattern]) => pattern.test(problem));
    if (matched) return matched[1];
    if (notPosted) return 'Ошибка проведения';
    if (status === 'REJECTED' && !order.lastExportError && !order.last1cError && !order.draftReview?.message) return undefined;
    return deviceStatus === 'NEEDS_EDIT' || order.draftReview ? 'Ошибка в данных заказа' : 'Ошибка отправки';
  }

  return { stage, note, deviceStatus, edgeTone };
}
