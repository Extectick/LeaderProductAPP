import type { ClientOrder } from '@/utils/clientOrdersService';
import { orderBusinessInputHash } from './orderSubmissionPresentation';
import { orderCalendarDate } from './orderStateReconciliation';
import { canonicalSubmissionJson } from '../offline/orderSubmissionProtocol';
import { buildCopyPayload, orderToDraft } from '../clientOrdersShared';

type Payload = ReturnType<typeof buildCopyPayload> & {
  offlineReview?: { pricePolicy?: 'ASK' | 'USE_CURRENT' | 'KEEP_DRAFT' };
};
export type RecoverableDeviceDraft = {
  clientOrderId: string;
  clientRevision: number;
  intent: 'SAVE' | 'SUBMIT';
  payload: Payload;
};

const text = (value: unknown) => String(value ?? '').trim();
const guid = (value: unknown) => text(value).toLowerCase();
const number = (value: unknown) => value == null || value === '' ? null : Number(value);

// Compare user input, not calculated totals, timestamps, tokens or server defaults.
// A matching client id alone is NOT permission to discard a local edit.
export function sameDeviceDraftContent(left: Payload, right: Payload) {
  const refs = ['organizationGuid', 'counterpartyGuid', 'agreementGuid', 'contractGuid',
    'warehouseGuid', 'deliveryAddressGuid', 'priceTypeGuid'] as const;
  if (refs.some(key => guid(left[key]) !== guid(right[key]))) return false;
  const strings = ['paymentForm', 'deliveryMethod', 'comment', 'currency'] as const;
  if (strings.some(key => text(left[key]) !== text(right[key]))) return false;
  const date = (value: unknown) => {
    const parsed = Date.parse(text(value));
    return Number.isFinite(parsed) ? new Date(parsed).toISOString() : text(value);
  };
  if (date(left.deliveryDate) !== date(right.deliveryDate)
    || Boolean(left.invoiceRequested) !== Boolean(right.invoiceRequested)
    || (number(left.generalDiscountPercent) ?? 0) !== (number(right.generalDiscountPercent) ?? 0)) return false;
  if (!left.items.length || left.items.length !== right.items.length) return false;
  const sorted = (items: Payload['items']) => [...items].sort((a, b) => guid(a.lineGuid).localeCompare(guid(b.lineGuid)));
  const otherItems = sorted(right.items);
  return sorted(left.items).every((item, index) => {
    const other = otherItems[index];
    return Boolean(item.lineGuid) && guid(item.lineGuid) === guid(other.lineGuid)
      && guid(item.productGuid) === guid(other.productGuid)
      && guid(item.packageGuid) === guid(other.packageGuid)
      && number(item.quantity) === number(other.quantity)
      && number(item.manualPrice) === number(other.manualPrice)
      && (!item.priceTypeGuid || guid(item.priceTypeGuid) === guid(other.priceTypeGuid))
      && (number(item.discountPercent) ?? 0) === (number(other.discountPercent) ?? 0)
      && text(item.comment) === text(other.comment)
      && Boolean(item.isCancelled) === Boolean(other.isCancelled)
      && guid(item.cancelReasonGuid) === guid(other.cancelReasonGuid)
      && text(item.cancelReason) === text(other.cancelReason)
      && text(item.cancelReasonName) === text(other.cancelReasonName)
      && number(item.cancelledAmount) === number(other.cancelledAmount);
  });
}

export function savedOrderConfirmsDeviceDraft(entry: RecoverableDeviceDraft, order: ClientOrder, userId: number) {
  if (acceptedSubmissionConfirmsDeviceDraft(entry, order, userId)) return true;
  if (!entry.clientOrderId || entry.clientOrderId.startsWith('legacy:') || entry.clientOrderId.startsWith('legacy-server:')
    || order.origin === 'device' || !order.guid || order.clientOrderId !== entry.clientOrderId
    || order.createdByUser?.id !== userId || !Number.isInteger(order.clientRevision)
    || Number(order.clientRevision) < entry.clientRevision) return false;
  if (entry.intent === 'SUBMIT' && !['QUEUED', 'SENT_TO_1C', 'CONFIRMED'].includes(order.status)) return false;
  try {
    return sameDeviceDraftContent(entry.payload, buildCopyPayload(orderToDraft(order)));
  } catch {
    return false;
  }
}

/** Counters can differ after a failed autosave or an authorized server recovery.
 * Retire only identical hash-verified accepted input, never normalized 1C fields. */
export function acceptedSubmissionConfirmsDeviceDraft(entry: RecoverableDeviceDraft, order: ClientOrder, userId: number) {
  return entry.intent === 'SUBMIT' && acceptedInputMatchesDeviceDraft(entry, order, userId);
}

/** Also allows a redundant SAVE copy, but only with the exact accepted input.
 * A server number, matching total or newer revision alone is never sufficient. */
export function acceptedInputMatchesDeviceDraft(entry: RecoverableDeviceDraft, order: ClientOrder, userId: number) {
  const proof = order.acceptedClientOperation;
  if (!proof || proof.intent !== 'SUBMIT'
    || entry.clientOrderId.startsWith('legacy') || order.clientOrderId !== entry.clientOrderId
    || order.origin === 'device' || !order.guid || order.createdByUser?.id !== userId
    || order.syncState !== 'SYNCED' || order.status !== 'CONFIRMED' || !order.isPostedIn1c || !order.number1c
    || order.lastExportError || order.last1cError
    || !Number.isInteger(proof.clientRevision) || proof.clientRevision !== order.clientRevision
    || !Number.isInteger(entry.clientRevision) || entry.clientRevision < 1 || proof.clientRevision < 1) return false;
  try {
    const accepted = proof.payload as Payload;
    if (entry.intent === 'SAVE') {
      // Dropping a newer local edit requires the same exact commercial input as the badge.
      const localHash = orderBusinessInputHash(entry.payload);
      return !!localHash && localHash === orderBusinessInputHash(accepted);
    }
    const policy = entry.payload.offlineReview?.pricePolicy;
    // ASK can be resolved by a later explicit choice. A new explicit choice is
    // not redundant unless that same choice was accepted too.
    if (policy && policy !== 'ASK' && policy !== accepted.offlineReview?.pricePolicy) return false;
    if (!sameDeviceDraftContent(entry.payload, accepted)) return false;
    const acceptedItems = new Map(accepted.items.map(item => [guid(item.lineGuid), item]));
    // Here both sides are original packets, not normalized 1C lines. Preserve
    // a changed quoted price even when no manual price was entered.
    return entry.payload.items.every(item => number(item.manualPrice) !== null
      || number(item.basePrice) === number(acceptedItems.get(guid(item.lineGuid))?.basePrice));
  } catch { return false; }
}

export function sameDeviceDraftInput(left: Payload, right: Payload) {
  if (!sameDeviceDraftContent(left, right)) return false;
  if ((left.offlineReview?.pricePolicy || 'ASK') !== (right.offlineReview?.pricePolicy || 'ASK')) return false;
  return left.items.every((item, index) => {
    const other = right.items[index];
    return guid(item.lineGuid) === guid(other.lineGuid)
      && guid(item.priceTypeGuid) === guid(other.priceTypeGuid)
      && (number(item.manualPrice) !== null || number(item.basePrice) === number(other.basePrice));
  });
}

const emptyGuid = '00000000-0000-0000-0000-000000000000';
function ref(value: unknown) {
  const result = guid(value);
  return result === emptyGuid ? '' : result;
}

type CommercialFields = Record<string, unknown>;

function commercialDate(value: unknown) {
  return orderCalendarDate(text(value)) ?? text(value);
}

const ignoredPacketFields = new Set(['items', 'clientRevision', 'intent', 'integrity',
  'geoEvents', 'saveReason', 'legacyServerGuid', 'legacyServerRevision']);
const headerFields = new Set(['organizationGuid', 'counterpartyGuid', 'agreementGuid', 'contractGuid',
  'warehouseGuid', 'deliveryAddressGuid', 'priceTypeGuid', 'deliveryDate', 'paymentForm',
  'deliveryMethod', 'comment', 'currency', 'generalDiscountPercent', 'invoiceRequested', 'offlineReview']);
const lineFields = new Set(['lineGuid', 'productGuid', 'packageGuid', 'quantity', 'priceTypeGuid',
  'basePrice', 'manualPrice', 'price', 'discountPercent', 'comment', 'isCancelled', 'cancelReasonGuid',
  'cancelReasonName', 'cancelReason', 'cancelledAmount', 'unitGuid', 'characteristicGuid']);

function currentHeaderMatches(local: CommercialFields, current: CommercialFields) {
  // Preserve a locally supplied field if the server comparison contract does not cover it.
  if (Object.keys(local).some(key => !ignoredPacketFields.has(key) && !headerFields.has(key))) return false;
  const {
    organizationGuid, counterpartyGuid, agreementGuid, contractGuid, warehouseGuid, deliveryAddressGuid,
    priceTypeGuid, deliveryDate, paymentForm, deliveryMethod, comment, currency, generalDiscountPercent, invoiceRequested,
  } = local;
  return !!ref(organizationGuid) && !!ref(counterpartyGuid)
    && ref(organizationGuid) === ref(current.organizationGuid)
    && ref(counterpartyGuid) === ref(current.counterpartyGuid)
    && ref(agreementGuid) === ref(current.agreementGuid)
    && ref(contractGuid) === ref(current.contractGuid)
    && ref(warehouseGuid) === ref(current.warehouseGuid)
    && ref(deliveryAddressGuid) === ref(current.deliveryAddressGuid)
    && ref(priceTypeGuid) === ref(current.priceTypeGuid)
    && commercialDate(deliveryDate) === commercialDate(current.deliveryDate)
    && text(paymentForm) === text(current.paymentForm)
    && text(deliveryMethod) === text(current.deliveryMethod)
    && text(comment) === text(current.comment)
    && (text(currency) || 'RUB') === (text(current.currency) || 'RUB')
    && (number(generalDiscountPercent) ?? 0) === (number(current.generalDiscountPercent) ?? 0)
    && Boolean(invoiceRequested) === Boolean(current.invoiceRequested);
}

function currentLineMatches(local: CommercialFields, current: CommercialFields) {
  if (Object.keys(local).some(key => !lineFields.has(key))) return false;
  const manual = number(local.manualPrice);
  const price = manual ?? number(local.basePrice);
  const discount = number(local.discountPercent) ?? 0;
  const currentBase = number(current.basePrice);
  const currentUnit = ref(current.unitGuid);
  const localUnit = ref(local.unitGuid);
  return !!ref(local.productGuid) && ref(local.productGuid) === ref(current.productGuid)
    && ref(local.packageGuid) === ref(current.packageGuid)
    && (!localUnit || localUnit === currentUnit)
    && ref(local.characteristicGuid) === ref(current.characteristicGuid)
    && number(local.quantity) !== null && number(local.quantity) === number(current.quantity)
    && manual === number(current.manualPrice)
    && price !== null && price === number(current.price)
    && (manual !== null || currentBase === null || price === currentBase)
    && (!ref(local.priceTypeGuid) || ref(local.priceTypeGuid) === ref(current.priceTypeGuid))
    && discount === (number(current.discountPercent) ?? 0)
    && discount === (number(current.appliedDiscountPercent) ?? discount)
    && text(local.comment) === text(current.comment)
    && Boolean(local.isCancelled) === Boolean(current.isCancelled)
    && ref(local.cancelReasonGuid) === ref(current.cancelReasonGuid)
    && text(local.cancelReasonName) === text(current.cancelReasonName)
    && text(local.cancelReason) === text(current.cancelReason)
    && (number(local.cancelledAmount) ?? 0) === (number(current.cancelledAmount) ?? 0);
}

/** Match stable IDs first. A regenerated ID is safe only for one unique line on each side. */
function matchingCommercialLines(left: unknown, right: unknown,
  compare: (a: CommercialFields, b: CommercialFields) => boolean) {
  if (!Array.isArray(left) || !Array.isArray(right) || !left.length || left.length !== right.length) return false;
  const key = (item: CommercialFields) => JSON.stringify([ref(item.productGuid), ref(item.packageGuid),
    ref(item.unitGuid), ref(item.characteristicGuid)]);
  const indexes = (items: CommercialFields[]) => {
    const ids = new Map<string, CommercialFields>();
    const products = new Map<string, CommercialFields[]>();
    for (const item of items) {
      if (!item || !ref(item.productGuid)) return null;
      const id = ref(item.lineGuid);
      if (id && ids.has(id)) return null;
      if (id) ids.set(id, item);
      const itemKey = key(item);
      const group = products.get(itemKey) ?? [];
      group.push(item);
      products.set(itemKey, group);
    }
    return { ids, products };
  };
  const first = indexes(left);
  const second = indexes(right);
  if (!first || !second) return false;
  const matched = new Set<CommercialFields>();
  return left.every(item => {
    let other = second.ids.get(ref(item.lineGuid));
    if (!other) {
      const itemKey = key(item);
      const candidates = second.products.get(itemKey);
      if (first.products.get(itemKey)?.length !== 1 || candidates?.length !== 1) return false;
      other = candidates[0];
    }
    if (matched.has(other)) return false;
    matched.add(other);
    return compare(item, other);
  });
}

export type OrderReconciliationInput = { version: 1; revision: number; payload: CommercialFields };

export function finalizedOrderMatchesDeviceDraft(entry: RecoverableDeviceDraft,
  order: ClientOrder & { reconciliationInput?: OrderReconciliationInput | null }) {
  const local = entry.payload as CommercialFields;
  if (!local || !Array.isArray(local.items) || !local.items.length) return false;
  const policy = entry.payload.offlineReview?.pricePolicy ?? 'ASK';
  if (Object.keys(entry.payload.offlineReview ?? {}).some(key => key !== 'pricePolicy')) return false;
  const receipt = order.acceptedClientOperation;
  if (receipt?.intent === 'SUBMIT' && Number.isSafeInteger(receipt.clientRevision) && receipt.clientRevision > 0
    && receipt.clientRevision === order.clientRevision && receipt.payload) {
    const accepted = receipt.payload;
    const header = (payload: CommercialFields) => ({ ...Object.fromEntries(Object.entries(payload)
      .filter(([key]) => !ignoredPacketFields.has(key) && key !== 'offlineReview')), deliveryDate: commercialDate(payload.deliveryDate) });
    if (policy === ((accepted.offlineReview as Payload['offlineReview'])?.pricePolicy ?? 'ASK')
      && !Object.keys(accepted.offlineReview ?? {}).some(key => key !== 'pricePolicy')
      && canonicalSubmissionJson(header(local)) === canonicalSubmissionJson(header(accepted))
      && matchingCommercialLines(local.items, accepted.items, (a, b) => {
        const { lineGuid: _a, ...first } = a;
        const { lineGuid: _b, ...second } = b;
        return canonicalSubmissionJson(first) === canonicalSubmissionJson(second);
      })) return true;
  }
  const current = order.reconciliationInput;
  return policy === 'ASK' && current?.version === 1 && current.revision === order.revision && !!current.payload
    && currentHeaderMatches(local, current.payload)
    && matchingCommercialLines(local.items, current.payload.items, currentLineMatches);
}

export function postedOrderConfirmsDuplicateSubmission(entry: RecoverableDeviceDraft, order: ClientOrder, userId: number) {
  const accepted = order.acceptedClientOperation;
  if (entry.intent !== 'SUBMIT' || order.origin === 'device' || !order.guid || !order.number1c
    || order.clientOrderId !== entry.clientOrderId || order.createdByUser?.id !== userId
    || order.syncState !== 'SYNCED' || order.isPostedIn1c !== true
    || order.lastExportError || order.last1cError || order.cancelRequestedAt
    || accepted?.intent !== 'SUBMIT' || !Number.isInteger(accepted.clientRevision)
    || accepted.clientRevision <= 0 || accepted.clientRevision !== order.clientRevision
    || accepted.clientRevision >= entry.clientRevision || !entry.payload.items.length) return false;

  // Compare the input acknowledged by the API, since 1C can normalize
  // the saved document. Exclude transport metadata, but compare all order fields.
  const { integrity: _integrity, geoEvents: _geo, saveReason: _reason, ...savedInput } = entry.payload;
  const date = Date.parse(savedInput.deliveryDate ?? '');
  const draftInput = Number.isFinite(date) ? { ...savedInput, deliveryDate: new Date(date).toISOString() } : savedInput;
  return canonicalSubmissionJson(draftInput) === canonicalSubmissionJson(accepted.payload);
}
