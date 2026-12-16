import type { ClientOrdersListParams } from '@/utils/clientOrdersService';
import type { ClientOrdersFilters } from '../clientOrdersShared';

export function exactClientOrderNumber(value?: string | null): string | undefined {
  const number = value?.trim().toUpperCase();
  return number && /^[А-ЯЁA-Z]{2,6}-[0-9]{6}$/.test(number) ? number : undefined;
}

/** Both the date index and the order windows use the same user-selected scope. */
export function clientOrdersListQuery(filters: ClientOrdersFilters): ClientOrdersListParams {
  const exactNumber = exactClientOrderNumber(filters.search);
  return {
    search: exactNumber ?? (filters.search || undefined),
    ...(exactNumber ? { searchMode: 'number' } : {}),
    statuses: filters.statuses.length ? filters.statuses : undefined,
    syncState: filters.syncState || undefined,
    counterpartyGuid: filters.counterpartyGuid || undefined,
    organizationGuid: filters.organizationGuid || undefined,
    warehouseGuid: filters.warehouseGuid || undefined,
    priceTypeGuid: filters.priceTypeGuid || undefined,
    amountMin: filters.amountMin || undefined,
    amountMax: filters.amountMax || undefined,
    deliveryDateFrom: filters.deliveryDateFrom || undefined,
    deliveryDateTo: filters.deliveryDateTo || undefined,
    deliveryMethod: filters.deliveryMethod || undefined,
    updatedFrom: filters.updatedFrom || undefined,
    updatedTo: filters.updatedTo || undefined,
    itemsMin: filters.itemsMin || undefined,
    itemsMax: filters.itemsMax || undefined,
    hasNumber1c: filters.hasNumber1c || undefined,
    onlyProblems: filters.onlyProblems || undefined,
  };
}

export function clientOrdersShipmentQuery(filters: ClientOrdersFilters): ClientOrdersListParams {
  const query = clientOrdersListQuery(filters);
  return {
    ...query,
    search: query.search?.trim() || undefined,
    workingPeriod: !query.search?.trim() && !query.deliveryDateFrom && !query.deliveryDateTo,
  };
}

export const CLIENT_ORDERS_SEARCH_SETTLE_MS = 350;
