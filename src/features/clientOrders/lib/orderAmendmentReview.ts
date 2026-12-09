import type { ClientOrder, ClientOrderAmendmentReview } from '@/utils/clientOrdersService';
import { legacyOrderMatches } from './legacyOrderRecovery';

export function isLegacyDraftConflict(error?: ClientOrder['submissionErrorDetails']) {
  return error?.backendErrorCode === 'LEGACY_DRAFT_CONFLICT' || error?.errorDetails?.kind === 'LEGACY_DRAFT_CONFLICT';
}

function validateReview(review: ClientOrderAmendmentReview) {
  if (!review || !/^[a-f0-9]{64}$/.test(review.baseContentToken) || !Array.isArray(review.changes)
    || !review.orderGuid || !Number.isInteger(review.serverRevision) || review.serverRevision < 1) {
    throw new Error('Не удалось проверить актуальную версию. Правки сохранены.');
  }
}

export async function prepareLegacyDraftReview<T extends Parameters<typeof legacyOrderMatches>[0]['payload']>(options: {
  clientOrderId: string; payload: T; clientRevision: number; userId: number;
  intent: 'SAVE' | 'SUBMIT'; online: boolean;
  readOrder: (guid: string) => Promise<ClientOrder>;
  read: (id: string, payload: any) => Promise<ClientOrderAmendmentReview>;
  confirm: (review: ClientOrderAmendmentReview) => Promise<boolean>;
}): Promise<{ payload: T; serverRevision: number; matchingOrder: ClientOrder | null } | null> {
  if (!options.online) throw new Error('Для сравнения версий черновика нужна связь. Правки сохранены на телефоне.');
  const guid = options.clientOrderId.slice('legacy-server:'.length);
  const order = await options.readOrder(guid);
  if (order.guid !== guid || order.createdByUser?.id !== options.userId || order.origin === 'device'
    || order.source !== 'MANAGER_APP' || order.status !== 'DRAFT' || order.syncState !== 'DRAFT' || order.readOnly
    || order.clientOrderId || order.number1c || order.queuedAt || order.sentTo1cAt || order.exportAttempts
    || order.submittedVersion || order.isPostedIn1c || order.hasRealization) {
    throw new Error('Исходный заказ больше нельзя обновить как черновик. Правки сохранены на телефоне.');
  }
  const review = await options.read(options.clientOrderId, {
    ...(options.intent === 'SUBMIT' ? { offlineReview: { pricePolicy: 'ASK' } } : {}),
    ...options.payload, clientRevision: options.clientRevision, intent: options.intent,
  });
  validateReview(review);
  if (review.orderGuid !== guid || review.serverRevision !== order.revision || review.baseContentToken !== order.contentToken) {
    throw new Error('Версия на сервере изменилась во время проверки. Повторите сравнение. Правки сохранены.');
  }
  const unchanged = legacyOrderMatches({ guid, userId: options.userId, payload: options.payload }, order);
  if ((!unchanged || review.confirmationToken) && !await options.confirm(review)) return null;
  return { serverRevision: review.serverRevision, matchingOrder: unchanged ? order : null, payload: { ...options.payload,
    integrity: { baseContentToken: review.baseContentToken,
      ...(review.confirmationToken ? { confirmationToken: review.confirmationToken } : {}) } } };
}

/** A cached confirmation expires and can target another server version. Always
 * obtain a fresh preview AFTER all geo/price/line fields of the proposal are set. */
export async function prepareOrderAmendment<T extends Record<string, any>>(options: {
  clientOrderId: string; payload: T; clientRevision: number; required: boolean; online: boolean;
  read: (id: string, payload: any) => Promise<ClientOrderAmendmentReview>;
  confirm: (review: ClientOrderAmendmentReview) => Promise<boolean>;
}): Promise<T | null> {
  if (!options.required) return options.payload;
  if (!options.online) throw new Error('Для согласования изменений уже отправленного заказа нужна связь. Все правки сохранены на телефоне.');
  const packet = { ...options.payload, clientRevision: options.clientRevision, intent: 'SUBMIT',
    offlineReview: options.payload.offlineReview ?? { pricePolicy: 'ASK' } };
  const review = await options.read(options.clientOrderId, packet);
  validateReview(review);
  if ((review.requiresConfirmation || review.confirmationToken) && !await options.confirm(review)) return null;
  return { ...options.payload, offlineReview: packet.offlineReview,
    integrity: { baseContentToken: review.baseContentToken, ...(review.confirmationToken ? { confirmationToken: review.confirmationToken } : {}) } };
}
