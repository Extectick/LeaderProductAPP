import type {ClientOrderDefaults, ClientOrderOrganization, ClientOrderCounterpartyOption,
  ClientOrderAgreementOption, ClientOrderContractOption, ClientOrderWarehouseOption,
  ClientOrderDeliveryAddressOption} from '@/utils/clientOrdersService';
import {getClientOrderDeliveryType, hasManualPrice, normalizeClientOrderDeliveryMethod, type DraftOrder} from '../clientOrdersShared';

export type DefaultSelections = {organization: ClientOrderOrganization | null; counterparty: ClientOrderCounterpartyOption | null;
  agreement: ClientOrderAgreementOption | null; contract: ClientOrderContractOption | null;
  warehouse: ClientOrderWarehouseOption | null; deliveryAddress: ClientOrderDeliveryAddressOption | null};
export const DEFAULT_SUGGESTION_FIELDS = ['agreementGuid', 'contractGuid', 'warehouseGuid', 'deliveryAddressGuid',
  'priceTypeGuid', 'priceTypeName', 'deliveryDate', 'paymentForm', 'deliveryMethod', 'invoiceRequested', 'currency'] as const;
export const defaultsNeedRefresh = (value: ClientOrderDefaults) => value.readState?.referencesComplete === true
  ? Boolean(value.pending || value.readState?.refreshPending)
  : Boolean(value.pending || value.incomplete || value.readState?.refreshPending || value.readState?.stale);

/** Reference freshness and dynamic credit/shipment checks have separate authority. */
export function mergeDefaultCounterparty(current: ClientOrderCounterpartyOption | null,
  defaults: ClientOrderDefaults, counterpartyGuid: string): ClientOrderCounterpartyOption | null {
  if (defaults.counterparty?.guid !== counterpartyGuid) return current;
  const restrictionsKnown = defaults.restrictionsKnown === true || (defaults.restrictionsKnown == null
    && !defaultsNeedRefresh(defaults) && defaults.readState?.verificationRequired !== true);
  return {...current, ...defaults.counterparty, restrictionsKnown,
    hasDebt: restrictionsKnown ? defaults.counterparty.hasDebt ?? defaults.hasDebt ?? null : current?.hasDebt ?? null,
    shipmentProhibited: restrictionsKnown ? defaults.counterparty.shipmentProhibited ?? defaults.shipmentProhibited ?? null : current?.shipmentProhibited ?? null,
    debtReason: restrictionsKnown ? defaults.counterparty.debtReason ?? defaults.debtReason ?? null : current?.debtReason ?? null,
  };
}

/** Reference suggestions never authorize a write. A manually touched field, including an
 * explicit clear or same-value choice, is fenced until the customer/org context changes. */
export function mergeDefaultSuggestions(draft: DraftOrder, selections: DefaultSelections, defaults: ClientOrderDefaults,
  touched: ReadonlySet<string>, context: {organizationGuid: string; counterpartyGuid: string}) {
  if (draft.organizationGuid !== context.organizationGuid || draft.counterpartyGuid !== context.counterpartyGuid)
    return {draft, selections};
  const next = {...draft};
  const refs = {...selections};
  const agreement = defaults.agreement;
  const related = !draft.agreementGuid || draft.agreementGuid === agreement?.guid;
  const address = defaults.deliveryAddress;
  const suggestedAddress = address?.guid && address.isActive !== false
    && (!address.counterpartyGuid || address.counterpartyGuid === context.counterpartyGuid) ? address : null;
  if (!draft.deliveryMethod && !touched.has('deliveryMethod')) {
    next.deliveryMethod = draft.deliveryAddressGuid ? 'ДоКлиента'
      : normalizeClientOrderDeliveryMethod(defaults.deliveryMethod) ?? (suggestedAddress ? 'ДоКлиента' : null);
  }
  const candidates = {agreement, contract: defaults.contract ?? (related ? agreement?.contract : null),
    warehouse: related ? agreement?.warehouse ?? defaults.warehouse : null,
    deliveryAddress: getClientOrderDeliveryType(next.deliveryMethod) === 'delivery' ? suggestedAddress : null};
  for (const key of ['agreement', 'contract', 'warehouse', 'deliveryAddress'] as const) {
    const field = `${key}Guid` as 'agreementGuid' | 'contractGuid' | 'warehouseGuid' | 'deliveryAddressGuid';
    const value = candidates[key];
    if (!touched.has(field) && !draft[field] && value?.guid) {
      next[field] = value.guid;
      // This mapping is explicit to retain the concrete selection types.
      Object.assign(refs, {[key]: value});
    }
  }
  const priceType = related ? agreement?.priceType ?? defaults.priceType : null;
  if (!touched.has('priceTypeGuid') && !touched.has('priceTypeName') && !draft.priceTypeGuid && priceType?.guid) {
    next.priceTypeGuid = priceType.guid; next.priceTypeName = priceType.name;
  }
  for (const field of ['deliveryDate', 'paymentForm'] as const) {
    if (!touched.has(field) && !draft[field] && defaults[field] != null) next[field] = defaults[field];
  }
  // Neither a false/empty fallback nor a pending response may revoke a prior choice.
  if (!touched.has('invoiceRequested') && defaults.invoiceRequested === true) next.invoiceRequested = true;
  if (!touched.has('currency') && !draft.currency && defaults.currency) next.currency = defaults.currency;
  if (next.priceTypeGuid !== draft.priceTypeGuid) {
    next.items = draft.items.map(item => hasManualPrice(item) || item.priceTypeGuid
      ? item
      : {...item, priceTypeGuid: next.priceTypeGuid, priceTypeName: next.priceTypeName});
  }
  refs.counterparty = mergeDefaultCounterparty(selections.counterparty, defaults, context.counterpartyGuid);
  const changed = Object.keys(next).some(key => next[key as keyof DraftOrder] !== draft[key as keyof DraftOrder]);
  return {draft: changed ? next : draft, selections: refs};
}

/** Coverage readiness is separate from whether the exact 1C choices are usable. */
export function defaultsUnavailableMessage(state?: ClientOrderDefaults['readState'] | null) {
  return state?.defaultsReason === 'source-defaults-reference-unavailable'
    ? 'Некоторые настройки клиента из 1С недоступны для выбора. Проверьте соглашение, договор, склад и вид цены; выберите доступные значения. Уже выбранные значения сохранены.'
    : null;
}
