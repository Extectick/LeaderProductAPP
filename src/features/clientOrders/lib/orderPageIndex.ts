import type { ClientOrder } from '@/utils/clientOrdersService';

type OrderIdentity = Pick<ClientOrder, 'guid' | 'appGuid' | 'documentGuid' | 'clientOrderId'>;

export function orderIdentityKeys(order: OrderIdentity) {
  const keys = [order.guid, order.appGuid, order.documentGuid]
    .filter((value): value is string => !!value?.trim())
    .map(value => `guid:${value.trim().toLowerCase()}`);
  if (order.clientOrderId?.trim()) keys.push(`client:${order.clientOrderId.trim().toLowerCase()}`);
  return keys;
}

/**
 * Owns an immutable sequence of list snapshots. Positions are relative to its
 * initial head so a prepend can move the offset without renumbering aliases.
 */
export class OrderPageIndex<T extends OrderIdentity> {
  private readonly positions = new Map<string, number | Set<number>>();
  private start = 0;

  constructor(private orders: T[]) {
    orders.forEach((order, position) => this.add(order, position));
  }

  get rows() {
    return this.orders;
  }

  /** A refresh resolves the first matching alias against the last old row with that alias. */
  findLast(order: OrderIdentity): T | undefined {
    for (const key of orderIdentityKeys(order)) {
      const positions = this.positions.get(key);
      if (typeof positions === 'number') return this.orders[positions - this.start];
      if (!positions) continue;
      let last = -Infinity;
      for (const position of positions) last = Math.max(last, position);
      return this.orders[last - this.start];
    }
  }

  /** Update a saved order without re-sorting other rows or losing a newly linked 1C alias. */
  replaceMatching(order: T, include: boolean, compare: (a: T, b: T) => number) {
    const matches = new Set<number>();
    for (const key of orderIdentityKeys(order)) {
      const positions = this.positions.get(key);
      if (typeof positions === 'number') matches.add(positions - this.start);
      else if (positions) for (const pos of positions) matches.add(pos - this.start);
    }
    if (!include && !matches.size) return this.orders;
    if (include && matches.size === 1) {
      const index = matches.values().next().value!;
      const previous = this.orders[index];
      if (previous === order) return this.orders;
      if (compare(previous, order) === 0) {
        this.remove(previous, this.start + index);
        this.add(order, this.start + index);
        this.orders = this.orders.slice();
        this.orders[index] = order;
        return this.orders;
      }
    }
    const next = this.orders.filter((_, index) => !matches.has(index));
    if (include) {
      const index = next.findIndex(current => compare(order, current) <= 0);
      next.splice(index < 0 ? next.length : index, 0, order);
    }
    this.positions.clear();
    this.start = 0;
    next.forEach((row, index) => this.add(row, index));
    this.orders = next;
    return next;
  }

  appendHeadPage(rows: readonly T[]) {
    return this.merge(rows, false);
  }

  mergeShipmentPage(rows: readonly T[], newer: boolean, reconcile: (current: T, incoming: T) => T) {
    return this.merge(rows, newer, reconcile);
  }

  /** Keep alias positions for a contiguous retained window after an edge eviction. */
  retainRange(rows: T[], trimmedHead: boolean) {
    const count = this.orders.length - rows.length;
    const offset = trimmedHead ? count : 0;
    if (count < 0 || !rows.every((order, index) => this.orders[index + offset] === order)) return false;
    const from = trimmedHead ? 0 : rows.length;
    for (let index = from; index < from + count; index++) this.remove(this.orders[index], this.start + index);
    this.start += offset;
    this.orders = rows;
    return true;
  }

  private add(order: T, position: number) {
    for (const key of orderIdentityKeys(order)) {
      const known = this.positions.get(key);
      if (known === undefined) this.positions.set(key, position);
      else if (typeof known === 'number') {
        if (known !== position) this.positions.set(key, new Set([known, position]));
      } else {
        known.add(position);
      }
    }
  }

  private remove(order: T, position: number) {
    for (const key of orderIdentityKeys(order)) {
      const known = this.positions.get(key);
      if (known === position) this.positions.delete(key);
      else if (known instanceof Set && known.delete(position) && known.size === 1) {
        this.positions.set(key, known.values().next().value!);
      }
    }
  }

  private merge(incoming: readonly T[], newer: boolean, reconcile?: (current: T, incoming: T) => T) {
    if (!incoming.length) return this.orders;
    const received = new Map<string, T>();
    const affected = new Set<number>();
    const seenInPage = new Set<string>();
    const additions: T[] = [];
    for (const order of incoming) {
      let seen = false;
      const keys = orderIdentityKeys(order);
      for (const key of keys) {
        const positions = this.positions.get(key);
        if (typeof positions === 'number') affected.add(positions);
        else if (positions) for (const position of positions) affected.add(position);
        received.set(key, order);
        seen ||= positions !== undefined || seenInPage.has(key);
      }
      if (!seen) additions.push(order);
      // The historical lanes deduplicate aliases within the page. The
      // regular head append preserves the rows supplied by that endpoint.
      if (reconcile) for (const key of keys) seenInPage.add(key);
    }

    const replacements = new Map<number, T>();
    for (const position of affected) {
      const current = this.orders[position - this.start];
      for (const key of orderIdentityKeys(current)) {
        const incomingOrder = received.get(key);
        if (!incomingOrder) continue;
        const next = reconcile ? reconcile(current, incomingOrder) : incomingOrder;
        if (next !== current) replacements.set(position, next);
        break;
      }
    }
    if (additions.length === 0 && replacements.size === 0) return this.orders;

    const start = this.start - (newer ? additions.length : 0);
    if (newer) additions.reverse();
    const result = newer ? additions.concat(this.orders) : this.orders.concat(additions);
    for (const [position, order] of replacements) {
      this.remove(this.orders[position - this.start], position);
      this.add(order, position);
      result[position - start] = order;
    }
    const additionsStart = newer ? start : this.start + this.orders.length;
    additions.forEach((order, index) => this.add(order, additionsStart + index));
    this.start = start;
    this.orders = result;
    return result;
  }
}
