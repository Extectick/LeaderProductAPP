import type { ClientOrder } from '@/utils/clientOrdersService';
import { toUserErrorMessage } from '@/src/shared/errors/userErrorMessage';
import { formatMoney, getClientOrderDisplayNumber } from './clientOrdersShared';
import { formatDateOnly } from './clientOrdersUi';

export const withColorOpacity = (color: string, opacity: number) => {
  if (!color.startsWith('#')) return color;
  const hex = color.replace('#', '');
  const normalized =
    hex.length === 3
      ? hex
          .split('')
          .map((part) => part + part)
          .join('')
      : hex;
  const int = Number.parseInt(normalized, 16);
  const r = (int >> 16) & 255;
  const g = (int >> 8) & 255;
  const b = int & 255;
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
};

export function orderTitle(order: ClientOrder) {
  if (order.number1c) {
    const date = formatDateOnly(order.date1c);
    return date === '—' ? order.number1c : `${order.number1c} от ${date}`;
  }
  const date = formatDateOnly(order.updatedAt || order.createdAt || order.deliveryDate);
  const shortGuid = getClientOrderDisplayNumber(order);
  return date === '—' ? shortGuid : `${shortGuid} от ${date}`;
}

export function normalizeClientOrderUserErrorMessage(value: unknown, fallback = 'Документ требует проверки') {
  const safeMessage = toUserErrorMessage(value, fallback);
  if (safeMessage !== String(value || '').trim()) return safeMessage;
  const message = String(value || '').trim();
  if (!message) return fallback;
  const lower = message.toLocaleLowerCase('ru');
  if (lower.includes('недостаточно доступного остатка') || lower.includes('не хватает остатка')) {
    return 'Недостаточно остатка по одной или нескольким позициям';
  }
  if (
    lower.includes('errorid=')
    || lower.includes('непредвиденная ошибка')
    || lower.includes('internal_error')
    || lower.includes('http 500')
    || lower.includes('поле объекта не обнаружено')
    || lower.includes('метод объекта не обнаружен')
    || lower.includes('zod')
    || lower.includes('stack')
    || lower.includes('{')
  ) {
    return fallback;
  }
  if (lower.includes('1с') && (lower.includes('недоступ') || lower.includes('timeout') || lower.includes('network'))) {
    return '1С временно недоступна';
  }
  return message;
}

export function formatMarkupPercent(value: number) {
  if (!Number.isFinite(value)) return '';
  return `${value.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

export function formatOrderProfitFigure(profit: number, currency?: string | null, markup?: number | null) {
  if (!Number.isFinite(profit)) return null;
  const amount = Math.abs(profit) < 0.005 ? 0 : profit;
  const sign = amount > 0 ? '+ ' : amount < 0 ? '− ' : '';
  const tone = amount > 0 ? 'success' : amount < 0 ? 'danger' : 'neutral';
  return {
    amountText: `${sign}${formatMoney(Math.abs(amount), currency)}`,
    markupText: markup == null ? null : formatMarkupPercent(markup) || null,
    tone,
  } as const;
}

export function orderStatusTone(status: string) {
  if (status === 'DEBT') return 'danger';
  if (status === 'CANCELLED' || status === 'REJECTED') return 'danger';
  if (status === 'SENT' || status === 'SENT_TO_1C' || status === 'POSTED' || status === 'COMPLETED' || status === 'CLOSED' || status === 'CONFIRMED') return 'success';
  if (
    status === 'QUEUED' ||
    status === 'AWAITING_APPROVAL' ||
    status === 'AWAITING_ADVANCE_BEFORE_SUPPLY' ||
    status === 'READY_FOR_SUPPLY' ||
    status === 'AWAITING_PREPAYMENT_BEFORE_SHIPMENT' ||
    status === 'AWAITING_SUPPLY' ||
    status === 'READY_FOR_SHIPMENT' ||
    status === 'SHIPPING_IN_PROGRESS' ||
    status === 'AWAITING_PAYMENT_AFTER_SHIPMENT' ||
    status === 'READY_TO_CLOSE' ||
    status === 'TO_SUPPLY' ||
    status === 'TO_SHIP' ||
    status === 'IN_RESERVE' ||
    status === 'TO_FULFILLMENT'
  ) return 'info';
  return 'neutral';
}

export function orderStatusIcon(status: string) {
  if (status === 'DEBT') return { name: 'cash-remove', color: '#B91C1C' };
  if (status === 'CANCELLED') return { name: 'close-circle', color: '#B91C1C' };
  if (status === 'REJECTED') return { name: 'alert-circle-outline', color: '#B91C1C' };
  if (status === 'QUEUED') return { name: 'clock-outline', color: '#1D4ED8' };
  if (status === 'AWAITING_APPROVAL') return { name: 'file-clock-outline', color: '#1D4ED8' };
  if (status === 'AWAITING_ADVANCE_BEFORE_SUPPLY') return { name: 'cash-clock', color: '#1D4ED8' };
  if (status === 'READY_FOR_SUPPLY') return { name: 'package-variant-closed-check', color: '#1D4ED8' };
  if (status === 'AWAITING_PREPAYMENT_BEFORE_SHIPMENT') return { name: 'cash-clock', color: '#1D4ED8' };
  if (status === 'AWAITING_SUPPLY') return { name: 'package-variant', color: '#1D4ED8' };
  if (status === 'READY_FOR_SHIPMENT') return { name: 'truck-check-outline', color: '#1D4ED8' };
  if (status === 'SHIPPING_IN_PROGRESS') return { name: 'truck-fast-outline', color: '#1D4ED8' };
  if (status === 'AWAITING_PAYMENT_AFTER_SHIPMENT') return { name: 'cash-clock', color: '#1D4ED8' };
  if (status === 'READY_TO_CLOSE') return { name: 'check-decagram-outline', color: '#1D4ED8' };
  if (status === 'TO_SUPPLY') return { name: 'package-variant-closed', color: '#1D4ED8' };
  if (status === 'TO_SHIP') return { name: 'truck-outline', color: '#1D4ED8' };
  if (status === 'IN_RESERVE') return { name: 'lock-outline', color: '#1D4ED8' };
  if (status === 'TO_FULFILLMENT') return { name: 'clipboard-check-outline', color: '#1D4ED8' };
  if (status === 'NOT_CONFIRMED') return { name: 'file-alert-outline', color: '#334155' };
  if (status === 'CLOSED') return { name: 'lock-check-outline', color: '#166534' };
  if (status === 'SENT' || status === 'SENT_TO_1C') return { name: 'cloud-upload-outline', color: '#166534' };
  if (status === 'POSTED' || status === 'COMPLETED' || status === 'CONFIRMED') return { name: 'check-circle', color: '#166534' };
  return { name: 'file-document-edit-outline', color: '#334155' };
}

function orderHasVisibleProblem(order: ClientOrder) {
  return Boolean(
    (order.shipmentProhibited && !order.isPostedIn1c) ||
      order.lastExportError ||
      order.last1cError ||
      order.syncState === 'ERROR' ||
      order.syncState === 'CONFLICT' ||
      order.status === 'REJECTED'
  );
}

export function getOrderListProblem(order: ClientOrder) {
  if (order.shipmentProhibited && !order.isPostedIn1c) {
    return order.debtReason || 'Контрагент имеет просроченную задолженность';
  }
  const offlineStatus = (order as ClientOrder & { offlineDraftStatus?: string }).offlineDraftStatus;
  const reviewMessage = order.draftReview?.message;
  if (!orderHasVisibleProblem(order)
    && !(order.origin === 'device' && (offlineStatus === 'SEND_ERROR' || offlineStatus === 'NEEDS_EDIT'
      || (offlineStatus === 'PRICE_REVIEW' && reviewMessage)))) return null;
  const fallback = order.syncState === 'CONFLICT' ? 'Сверьте изменения с версией в 1С'
    : offlineStatus === 'NEEDS_EDIT' ? 'Проверьте данные черновика'
      : 'Документ требует проверки';
  return normalizeClientOrderUserErrorMessage(order.lastExportError || order.last1cError || reviewMessage, fallback);
}
