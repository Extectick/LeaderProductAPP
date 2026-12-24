import { formatMoney, getPackageMultiplier, hasManualPrice, normalizeQuantityForPayload, type DraftOrder } from '../clientOrdersShared';
import type { ClientOrder } from '@/utils/clientOrdersService';

export function isOrderVersionConflict(code: unknown): code is 'ORDER_CONTENT_CONFLICT' | 'LEGACY_DRAFT_CONFLICT' {
  return code === 'ORDER_CONTENT_CONFLICT' || code === 'LEGACY_DRAFT_CONFLICT';
}

export function isDeviceDraftVersionConflict(order: Pick<ClientOrder, 'draftReview' | 'lastExportError'>) {
  return isOrderVersionConflict(order.draftReview?.code)
    // Older device drafts only persisted the server message.
    || !!order.lastExportError?.startsWith('Заказ уже изменился. Откройте актуальную версию');
}

export function reviewFromError(error: unknown, warehouseGuid?: string | null): ClientOrder['draftReview'] {
  const value = error as { backendErrorCode?: string; message?: string; errorDetails?: any };
  const kind: unknown = value?.errorDetails?.kind;
  const code = isOrderVersionConflict(kind) ? kind : value?.backendErrorCode;
  if (isOrderVersionConflict(code)) {
    return { code, message: 'Версия заказа изменилась', warehouseGuid, checkedAt: new Date().toISOString() };
  }
  if (!code || !['STOCK_SHORTAGE', 'REFERENCE_STALE', 'PRICE_REVIEW_REQUIRED', 'ORDER_CHANGE_REVIEW_REQUIRED', 'ORDER_CONTENT_CONFLICT', 'LEGACY_DRAFT_CONFLICT'].includes(code)) return null;
  return { code, message: value.message || 'Заказ требует проверки',
    warehouseGuid, checkedAt: new Date().toISOString(), details: value.errorDetails };
}

export function draftReviewItemMessages(draft: DraftOrder, review: ClientOrder['draftReview']) {
  const messages: Record<string, string[]> = {};
  if (review?.code === 'REFERENCE_STALE' && review.details?.kind === 'Товар') {
    const guid = review.details.guid;
    if (typeof guid !== 'string' || !guid) return messages;
    for (const line of draft.items) {
      if (!line.isCancelled && line.productGuid?.toLowerCase() === guid.toLowerCase()) {
        messages[line.key] = ['Товар недоступен в каталоге 1С. Выберите другой товар или удалите строку.'];
      }
    }
    return messages;
  }
  if (review?.code === 'PRICE_REVIEW_REQUIRED') {
    if (review.warehouseGuid && review.warehouseGuid !== draft.warehouseGuid) return messages;
    for (const change of Array.isArray(review.details?.items) ? review.details.items : []) {
      if (!change || typeof change.productGuid !== 'string' || change.oldPrice == null) continue;
      const before = Number(change.oldPrice), after = Number(change.currentPrice);
      const missing = change.priceAvailable === false || change.currentPrice == null || !Number.isFinite(after) || after <= 0;
      if (!Number.isFinite(before) || (!missing && Math.abs(before - after) < 0.0001)) continue;
      for (const line of draft.items) {
        if (line.isCancelled || hasManualPrice(line) || line.basePrice == null || !Number.isFinite(Number(line.basePrice))
          || line.productGuid?.toLowerCase() !== change.productGuid.toLowerCase()
          || (change.lineGuid && line.lineGuid?.toLowerCase() !== String(change.lineGuid).toLowerCase())
          || Math.abs(Number(line.basePrice) - before) > 0.0001) continue;
        const multiplier = getPackageMultiplier(line);
        messages[line.key] = [missing ? `Актуальная цена не получена. Цена заказа: ${formatMoney(before * multiplier, draft.currency)}.`
          : `Цена изменилась: ${formatMoney(before * multiplier, draft.currency)} → ${formatMoney(after * multiplier, draft.currency)}`];
      }
    }
    return messages;
  }
  if (review?.code === 'ORDER_CHANGE_REVIEW_REQUIRED') {
    for (const change of Array.isArray(review.details?.changes) ? review.details.changes : []) {
      const line = draft.items.find(item => item.lineGuid === change.lineGuid);
      if (line) messages[line.key] = [`Подтвердите изменение: ${change.before} → ${change.after ?? 'удалено'}.`];
    }
    return messages;
  }
  if (review?.code !== 'STOCK_SHORTAGE' || review.warehouseGuid !== draft.warehouseGuid) return messages;
  for (const shortage of Array.isArray(review.details?.items) ? review.details.items : []) {
    if (!shortage || typeof shortage.productGuid !== 'string' || shortage.available == null) continue;
    const lines = draft.items.filter(item => !item.isCancelled && item.productGuid?.toLowerCase() === shortage.productGuid.toLowerCase());
    const total = lines.reduce((sum, item) => sum + normalizeQuantityForPayload(item) * getPackageMultiplier(item), 0);
    const accepted = typeof shortage.acceptedInOrder === 'number' && Number.isFinite(shortage.acceptedInOrder)
      && Number.isFinite(shortage.requiredExtra) ? Math.max(0, shortage.acceptedInOrder) : null;
    const required = accepted === null ? total : Math.max(0, total - accepted);
    const available = Number(shortage.available);
    if (!Number.isFinite(available) || !Number.isFinite(required) || required <= available + 0.0001) continue;
    const format = (n: number) => n.toLocaleString('ru-RU', { maximumFractionDigits: 3 });
    const demand = accepted === null ? `Заказано ${format(required)}` : `Нужно добавить ${format(required)}`;
    const message = `${demand}, доступно ${format(available)}, не хватает ${format(required - available)} (в базовых единицах).`;
    for (const item of lines) messages[item.key] = [message];
  }
  return messages;
}
