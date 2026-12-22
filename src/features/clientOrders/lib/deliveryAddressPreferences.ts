import type { ClientOrderDeliveryAddressOption as Address, ClientOrderCounterpartyOption as Customer, PagedResult } from '@/utils/clientOrdersService';

export const safeFlags = {
  allowAddressCreate:false, allowAddressEdit:false, allowAddressDelete:false, allowAddressHide:true, allowAddressComment:true,
};
export type AddressFlags = typeof safeFlags;
export type HiddenAddress = { counterpartyGuid:string; addressId:string };
export type VisibilityChange = HiddenAddress & {hidden:boolean};
export type Preferences = {capabilities:AddressFlags; hidden:HiddenAddress[]; pending:VisibilityChange[]};
export type ServerPreferences = Omit<Preferences,'pending'>;
export const initialPreferences: Preferences = {capabilities:safeFlags,hidden:[],pending:[]};
export function visibilityKey(row:HiddenAddress) {
  return JSON.stringify([row.counterpartyGuid.toLowerCase(),row.addressId]);
}
export function addressKey(customer:string, item:Address) {
  return visibilityKey({counterpartyGuid:customer,addressId:item.addressId || item.guid || ''});
}
export function validPreferences(value: ServerPreferences | undefined | null): value is ServerPreferences {
  return !!value && Object.keys(safeFlags).every(k=>typeof value.capabilities?.[k as keyof AddressFlags]==='boolean')
    && Array.isArray(value.hidden) && value.hidden.every(i=>typeof i?.counterpartyGuid==='string' && typeof i.addressId==='string');
}
// A queued restore is a tombstone: the next server snapshot must not re-hide it.
export function mergeVisibility(remote:ServerPreferences,pending:VisibilityChange[]): Preferences {
  const hidden = new Map(remote.hidden.map(item=>[visibilityKey(item),item]));
  const queue = new Map(pending.map(item=>[visibilityKey(item),item]));
  for (const [k,item] of queue) {
    if (item.hidden) hidden.set(k,{counterpartyGuid:item.counterpartyGuid,addressId:item.addressId});
    else hidden.delete(k);
  }
  return {capabilities:remote.capabilities,hidden:[...hidden.values()],pending:[...queue.values()]};
}
export function visibleCustomers(page:PagedResult<Customer>, hidden:(customer:string,address:Address)=>boolean, start=0, limit=25) {
  const items = page.items.filter(row=>!row.deliveryAddress || !hidden(row.guid,row.deliveryAddress));
  if(items.length===page.items.length)return page;
  const offset = page.meta.offset ?? start;
  const nextOffset = page.meta.nextOffset ?? offset+page.items.length;
  return {...page,items,meta:{...page.meta,nextOffset,count:items.length,hasMore:page.meta.hasMore ??
    (page.meta.total!=null ? nextOffset<page.meta.total : page.items.length===(page.meta.limit ?? limit))}};
}
