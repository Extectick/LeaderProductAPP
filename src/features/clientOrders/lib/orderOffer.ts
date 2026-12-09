import { apiClient } from '@/utils/apiClient';
import { validateOrderOfferFile, type OfferFile, type OfferFormat } from './orderOfferStorage';

export async function fetchOrderOffer(orderGuid: string, revision: number, format: OfferFormat, userId: string) {
  const result = await apiClient<{ format: OfferFormat; revision?: number }, OfferFile>(
    `/api/order-sharing/${encodeURIComponent(orderGuid)}/export`, {
      method: 'POST',
      body: { format, ...(Number.isSafeInteger(revision) && revision > 0 ? { revision } : {}) },
      expectedUserId: Number(userId), timeoutMs: 30_000, networkRetryCount: 0,
    });
  if (!result.ok || !result.data) {
    throw new Error(result.message || 'Не удалось подготовить предложение. Проверьте подключение и повторите.');
  }
  if (!validateOrderOfferFile(result.data, orderGuid, format)
    || (result.data.revision !== null && result.data.revision !== revision)) {
    throw new Error('Сервер вернул предложение для другой версии заказа. Обновите заказ и повторите.');
  }
  return result.data;
}

export function orderOfferCacheLabel(file: OfferFile, revision?: number, edited = false) {
  const date = new Date(file.generatedAt);
  const dateLabel = Number.isFinite(date.getTime()) ? date.toLocaleString('ru-RU', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }) : '';
  const previous = edited || (file.revision !== null && file.revision !== revision);
  return `${previous ? 'Предыдущая версия' : 'Готовый файл'}${dateLabel ? `, ${dateLabel}` : ''}`;
}
