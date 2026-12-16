import type { ClientOrder } from '@/utils/clientOrdersService';
import { orderIdentityKeys } from './orderPageIndex';

export const SHIPMENT_WINDOW_LIMIT = 256;
export type ShipmentSide = 'older' | 'newer';
export type ShipmentCursor = { offset: number; hasMore: boolean; token?: string };
export type ShipmentLane = ShipmentCursor & { frontier: string; buffered: ClientOrder[] };
export type ShipmentPageRequest = {
  side: ShipmentSide;
  start: ShipmentLane;
  limit: number;
  seekAnchor?: boolean;
  legacyDrafts?: Map<number, Set<string>>;
};
type Edge = ShipmentLane & { replay?: { request: ShipmentPageRequest; resume: Edge } };
type Page = { request: ShipmentPageRequest; keys: Set<string>; ids: string[] };
export type ShipmentWindow = {
  scope: string;
  /** Empty for the unanchored list. Its cursor is not interchangeable with a dated query. */
  day: string;
  viewportRevision?: number;
  older: Edge;
  newer: Edge;
  pages?: Page[];
  stale?: boolean;
};

// The legacy offset endpoint pins some drafts far ahead of their day.
// Store only their source offset and identity on the replay stack, never
// a previous lane's entire buffer (which can span hundreds of pages).
export const legacyDraftSource = new WeakMap<ClientOrder, number>();

export function shipmentPage(request: ShipmentPageRequest, additions: ClientOrder[]): Page {
  const keys = new Set(additions.flatMap(orderIdentityKeys));
  const ids = additions.map(order => order.guid);
  if (request.start.buffered.length) {
    const legacyDrafts = new Map<number, Set<string>>();
    for (const draft of request.start.buffered) {
      const offset = legacyDraftSource.get(draft);
      if (offset === undefined || !ids.includes(draft.guid)) continue;
      const source = legacyDrafts.get(offset) ?? new Set<string>();
      source.add(draft.guid);
      legacyDrafts.set(offset, source);
    }
    request = { ...request, start: { ...request.start, buffered: [] }, legacyDrafts };
  }
  return { request, keys, ids };
}

/**
 * Evict complete pages opposite the read, preserving only the requests needed
 * to retrace the same server order (including ties within a shipment day).
 * Saved requests contain no row references.
 */
export function rollShipmentWindow(window: ShipmentWindow, rows: ClientOrder[],
  direction: ShipmentSide, request: ShipmentPageRequest, added: number) {
  if (!added) return { window, rows };
  const prepend = direction === 'newer';
  const opposite = prepend ? 'older' : 'newer';
  const page = shipmentPage(request, prepend ? rows.slice(0, added) : rows.slice(-added));
  const pages = [...(window.pages ?? [])];
  if (prepend) pages.unshift(page);
  else pages.push(page);
  let edge = window[opposite];
  const previousSize = rows.length - added;
  // FlashList only searches outside the rendered viewport for its previous
  // anchor if data length changed. Evict another page on exact-size swaps.
  while ((rows.length > SHIPMENT_WINDOW_LIMIT || rows.length === previousSize) && pages.length > 1) {
    const evicted = (prepend ? pages.pop() : pages.shift())!;
    // A saved order can have moved since this page arrived. Only evict
    // identities actually inserted by this page, never a fixed slice.
    const count = evicted.ids.length;
    const offset = prepend ? rows.length - count : 0;
    if (evicted.ids.every((guid, index) => rows[offset + index]?.guid === guid)) {
      rows = prepend ? rows.slice(0, offset) : rows.slice(count);
    } else {
      rows = rows.filter(order => !orderIdentityKeys(order).some(key => evicted.keys.has(key)));
    }
    edge = { ...evicted.request.start, hasMore: true, replay: { request: evicted.request, resume: edge } };
  }
  return { window: { ...window, pages, [opposite]: edge }, rows };
}
