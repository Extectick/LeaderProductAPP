import equal from 'fast-deep-equal';
import { productThumbnailUri } from './productImageCache';
import { stockAvailableValue } from './clientOrdersUi';
import type { ClientOrderProduct } from '@/utils/clientOrdersService';

// A catalog batch normally has one timestamp for dozens of rows.
const checkedTimes = new Map<string, string>();
function checkedTime(value?: string | null) {
  if (!value) return null;
  const cached = checkedTimes.get(value);
  if (cached) return cached;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const label = date.toLocaleString('ru-RU');
  if (checkedTimes.size >= 64) checkedTimes.delete(checkedTimes.keys().next().value!);
  checkedTimes.set(value, label);
  return label;
}

/** Search snapshots describe availability; they do not reserve stock or confirm a sale price. */
export function productFreshnessLabel(product: ClientOrderProduct) {
  const freshness = product.freshness;
  if (!freshness) return null;
  if (freshness.refreshPaused) return 'Цены ещё не уточнены. Повторите поиск или обновление.';
  if (freshness.commercialPending || freshness.stale) return 'Цена и остаток требуют уточнения';
  const at = checkedTime(freshness.commercialCheckedAt);
  return at ? `Данные на ${at}` : 'Цена и остаток по последним данным';
}

export function productMetricFreshness(product: ClientOrderProduct, kind: 'price' | 'stock' | 'cost', title: string, value: string) {
  const freshness = product.freshness;
  if (!freshness) return { title, value };
  const status = kind === 'stock' ? freshness.stockStatus : kind === 'price' ? freshness.priceStatus : freshness.receiptPriceStatus;
  if (freshness.refreshPaused && (status === 'unknown' || value === '—')) return {title: `${title}: обновление не завершено, повторите поиск`, value: '—'};
  if (status === 'unknown' || value === '—') return { title: `${title}: данных нет, требуется уточнение`, value: '—' };
  const at = checkedTime(kind === 'price' ? freshness.commercialCheckedAt
    : kind === 'stock' ? freshness.stockCheckedAt : freshness.receiptPriceCheckedAt);
  return {
    title: `${title}: последние известные данные${at ? ` на ${at}` : ''}${freshness.stale || status === 'stale' ? ', требуется обновление' : ''}`,
    value: `≈ ${value}`,
  };
}

/** Selection membership and known commercial values survive a later search snapshot. */
export function fillUnknownSelectedProduct(selected: ClientOrderProduct, fresh: ClientOrderProduct): ClientOrderProduct {
  if (selected.guid !== fresh.guid) return selected;
  const next = { ...selected,
    basePrice: selected.basePrice ?? fresh.basePrice ?? null,
    priceType: selected.priceType ?? fresh.priceType,
    stock: selected.stock ?? fresh.stock ?? null,
    receiptPrice: selected.receiptPrice ?? fresh.receiptPrice ?? null,
    weight: selected.weight ?? fresh.weight ?? null,
    weightUnit: selected.weightUnit ?? fresh.weightUnit ?? null,
  };
  return next.basePrice === selected.basePrice && next.priceType === selected.priceType
    && next.stock === selected.stock && next.receiptPrice === selected.receiptPrice
    && next.weight === selected.weight && next.weightUnit === selected.weightUnit ? selected : next;
}

export function refreshProductSelection(selected: Map<string, ClientOrderProduct>, fresh: ClientOrderProduct[]) {
  if (!selected.size) return selected;
  let next = selected;
  for (const product of fresh) {
    const previous = selected.get(product.guid);
    if (!previous) continue;
    const updated = fillUnknownSelectedProduct(previous, product);
    if (updated === previous) continue;
    if (next === selected) next = new Map(selected);
    next.set(product.guid, updated);
  }
  return next;
}

/** Replace only the queried page. Missing IDs were suppressed by the server; do not retain them. */
export function mergeRefreshedProductPage<T extends {guid: string}>(current: T[], previousPage: Set<string>, fresh: T[]): T[] {
  const byGuid = new Map(fresh.map(item => [item.guid, item]));
  const merged: T[] = [];
  for (const item of current) {
    const updated = byGuid.get(item.guid);
    if (updated) {
      merged.push(updated);
      byGuid.delete(item.guid);
    } else if (!previousPage.has(item.guid)) merged.push(item);
  }
  for (const item of byGuid.values()) merged.push(item);
  return merged.length === current.length && merged.every((item, i) => item === current[i]) ? current : merged;
}

export function productMetricPending(product: ClientOrderProduct, kind: 'price' | 'stock' | 'cost') {
  const pending = kind === 'cost' ? product.freshness?.receiptPricePending : product.freshness?.commercialPending;
  const value = kind === 'price' ? product.basePrice : kind === 'cost' ? product.receiptPrice : stockAvailableValue(product.stock);
  // Zero is a known value; a background refresh must never hide an existing snapshot.
  return pending === true && !product.freshness?.refreshPaused && value == null;
}

// Pagination cancels the previous search. Only unresolved rows lose their active refresh.
export function pausePendingProducts<T extends Pick<ClientOrderProduct, 'freshness'>>(rows: T[]): T[] {
  let next = rows;
  for (let i = 0; i < rows.length; i++) {
    const freshness = rows[i].freshness;
    if (!freshness || freshness.refreshPaused || !(freshness.commercialPending || freshness.receiptPricePending)) continue;
    if (next === rows) next = rows.slice();
    next[i] = { ...rows[i], freshness: { ...freshness, refreshPaused: true } };
  }
  return next;
}

export function patchPickerProducts(rows: ClientOrderProduct[], updates: ClientOrderProduct[]) {
  if (!updates.length) return rows;
  const byGuid = new Map(updates.map(item => [item.guid, item]));
  let next = rows;
  for (let i = 0; i < rows.length; i++) {
    const update = byGuid.get(rows[i].guid);
    if (!update || update === rows[i]) continue;
    const old = rows[i];
    const flags = update.freshness;
    const merged = { ...old, ...update, freshness: flags && {...flags} };
    // Only preserve a snapshot while the corresponding calculation is in flight.
    // Explicit zeroes and confirmed removals must replace the old data.
    if (flags && merged.freshness) {
      const f = merged.freshness;
      if (flags.commercialPending && update.basePrice == null && old.basePrice != null) {
        merged.basePrice = old.basePrice;
        merged.priceType = old.priceType;
        merged.currency = old.currency;
        f.priceStatus = 'stale';
        f.commercialCheckedAt = old.freshness?.commercialCheckedAt ?? null;
        f.stale = true;
      }
      if (flags.commercialPending && update.stock == null && old.stock) {
        merged.stock = old.stock;
        f.stockStatus = 'stale';
        f.stockCheckedAt = old.freshness?.stockCheckedAt;
        f.stale = true;
      }
      if (flags.receiptPricePending && update.receiptPrice == null && old.receiptPrice != null) {
        merged.receiptPrice = old.receiptPrice;
        f.receiptPriceStatus = 'stale';
        f.receiptPriceCheckedAt = old.freshness?.receiptPriceCheckedAt;
        f.stale = true;
      }
    }
    if (!productThumbnailUri(merged) && productThumbnailUri(old) && (!update.imageHash || update.imageHash === old.imageHash)) {
      merged.images = old.images;
      merged.imageThumbUrl = old.imageThumbUrl;
      merged.imagePreviewUrl = old.imagePreviewUrl;
      merged.imageHash = old.imageHash;
    }
    if (equal(old, merged)) continue;
    if (next === rows) next = rows.slice();
    next[i] = merged;
  }
  return next;
}

export const pausePendingPickerProducts = pausePendingProducts;

export function mergeHydratedPickerProducts(products: ClientOrderProduct[], fresh: ClientOrderProduct[]) {
  if (!fresh.length) return products;
  const byGuid = new Map(fresh.map(product => [product.guid, product]));
  let updated = products;
  products.forEach((product, index) => {
    const hydration = byGuid.get(product.guid);
    if (!hydration) return;
    if (updated === products) updated = [...products];
    updated[index] = {...product, ...hydration};
  });
  return updated;
}
