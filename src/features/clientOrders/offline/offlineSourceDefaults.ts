import { isOfflineReferenceSelectable } from './offlineReferenceSelection';

/** A downloaded template is applicable only through the exact source-produced
 * customer/organization mapping, never because it has no customer of its own. */
export function offlineSourceDefaultsPayload(customer: any, organizationGuid: string, now = Date.now()) {
  const source = customer?.sourceDefaults;
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Omsk', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now));
  if (!source?.coverage?.complete || !source.coverage.fullGeneration || !Array.isArray(source.items)) return null;
  const item = source.items.find((row: any) => row.referenceGeneration === source.coverage.fullGeneration
    && row.payload?.organizationGuid === organizationGuid && row.payload.counterpartyGuid === customer.guid
    && row.payload.sourceBusinessDay === day && row.payload.rulesVersion === 'wms15-reference-defaults-v1'
    && row.payload.selectionComplete === true && Number.isFinite(Date.parse(row.payload.sourceCheckedAt))
    && Date.parse(row.payload.sourceCheckedAt) <= now);
  return item?.payload ?? null;
}

export function selectOfflineSourceDefaults(customer: any, organizationGuid: string, lists: {
  agreements: any[]; contracts: any[]; warehouses: any[]; priceTypes: any[]; addresses: any[];
}, now = Date.now()) {
  const source = offlineSourceDefaultsPayload(customer, organizationGuid, now);
  const sameCustomer = (item: any) => (item.counterparty?.guid ?? item.counterpartyGuid) === customer.guid;
  const sameOrg = (item: any) => (item.organization?.guid ?? item.organizationGuid) === organizationGuid;
  const agreement = source?.agreementGuid ? lists.agreements.find(item => item.guid === source.agreementGuid
    && isOfflineReferenceSelectable('agreements', item, now) && sameOrg(item)
    && (sameCustomer(item) || !(item.counterparty?.guid ?? item.counterpartyGuid))) ?? null : null;
  const contract = source?.contractGuid ? lists.contracts.find(item => item.guid === source.contractGuid
    && isOfflineReferenceSelectable('contracts', item, now) && sameOrg(item) && sameCustomer(item)) ?? null : null;
  const warehouse = source?.warehouseGuid ? lists.warehouses.find(item => item.guid === source.warehouseGuid
    && isOfflineReferenceSelectable('warehouses', item, now)) ?? null : null;
  const priceType = source?.priceTypeGuid ? lists.priceTypes.find(item => item.guid === source.priceTypeGuid
    && isOfflineReferenceSelectable('price-types', item, now)) ?? null : null;
  const deliveryAddress = source?.deliveryAddressGuid ? lists.addresses.find(item => item.guid === source.deliveryAddressGuid
    && isOfflineReferenceSelectable('delivery-addresses', item, now) && sameCustomer(item)) ?? null : null;
  const complete = Boolean(source && [[source.agreementGuid, agreement], [source.contractGuid, contract],
    [source.warehouseGuid, warehouse], [source.priceTypeGuid, priceType], [source.deliveryAddressGuid, deliveryAddress]]
    .every(([guid, item]) => !guid || item));
  return { agreement: agreement ? { ...agreement, contract, warehouse, priceType } : null, contract, warehouse, priceType, deliveryAddress,
    currency: source?.currency ?? null, paymentForm: source?.paymentForm ?? null,
    deliveryMethod: source?.deliveryMethod ?? null,
    readState: { source: 'local' as const, checkedAt: source?.sourceCheckedAt ?? null, stale: true,
      refreshPending: false, verificationRequired: true, referencesComplete: Boolean(customer?.sourceDefaults?.coverage?.complete),
      referenceRevision: customer?.sourceDefaults?.coverage?.revision ?? null, defaultsComplete: complete,
      deliveryKnown: Boolean(source?.deliveryMethod), defaultsReason: complete ? null : source ? 'source-defaults-reference-unavailable' : 'source-defaults-unavailable' } };
}
