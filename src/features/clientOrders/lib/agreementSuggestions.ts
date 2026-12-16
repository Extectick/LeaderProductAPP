import type {ClientOrderAgreementOption} from '@/utils/clientOrdersService';
import type {DraftOrder} from '../clientOrdersShared';

type ChildReference = {guid?: string | null; name?: string | null; isActive?: boolean; isSelectable?: boolean};
const available = (item: ChildReference | null | undefined) => Boolean(item?.guid && item.name?.trim()
  && item.isActive !== false && item.isSelectable !== false);

/** A GUID-only relation is not evidence that its child is currently available. */
export function sanitizeAgreementSuggestions<T extends {warehouse?: any; priceType?: any}>(agreement: T): T {
  return {...agreement,
    ...(agreement.warehouse === undefined ? {} : {warehouse: available(agreement.warehouse) ? agreement.warehouse : null}),
    ...(agreement.priceType === undefined ? {} : {priceType: available(agreement.priceType) ? agreement.priceType : null})};
}

/** Offline choices must resolve through the employee's downloaded active catalogs. */
export function hydrateOfflineAgreementSuggestions<T extends {warehouse?: any; priceType?: any; warehouseGuid?: string | null; priceTypeGuid?: string | null}>(
  agreement: T, warehouses: ChildReference[], priceTypes: ChildReference[],
) {
  const warehouse = warehouses.find(item => item.guid === (agreement.warehouse?.guid ?? agreement.warehouseGuid) && available(item)) ?? null;
  const priceType = priceTypes.find(item => item.guid === (agreement.priceType?.guid ?? agreement.priceTypeGuid) && available(item)) ?? null;
  return {...agreement, warehouse, priceType, warehouseGuid: warehouse?.guid ?? null, priceTypeGuid: priceType?.guid ?? null};
}

export function applyAgreementSuggestions(draft: DraftOrder, agreement: ClientOrderAgreementOption | null): DraftOrder {
  const selected = agreement ? sanitizeAgreementSuggestions(agreement) : null;
  return {...draft, agreementGuid: selected?.guid || '',
    // Contract is independent. Missing/unavailable child hints do not erase a manual choice.
    contractGuid: draft.contractGuid || selected?.contract?.guid || '',
    warehouseGuid: selected?.warehouse?.guid || draft.warehouseGuid,
    priceTypeGuid: selected?.priceType?.guid || draft.priceTypeGuid || null,
    priceTypeName: selected?.priceType?.name || draft.priceTypeName || null,
    items: draft.items.map(item => ({...item,
      priceTypeGuid: selected?.priceType?.guid || item.priceTypeGuid || null,
      priceTypeName: selected?.priceType?.name || item.priceTypeName || null,
    })),
  };
}
