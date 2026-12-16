import { getClientOrders, type ClientOrder, type ClientOrdersListParams } from '@/utils/clientOrdersService';
import type { ClientOrdersFilters } from '../clientOrdersShared';
import { getOrderShipmentDay, shiftShipmentDay } from './orderShipmentDates';
import { clientOrdersShipmentQuery } from './clientOrdersListQuery';
import { OrderPageIndex } from './orderPageIndex';
import { legacyDraftSource, type ShipmentCursor, type ShipmentLane } from './shipmentPageWindow';

export const SHIPMENT_HISTORY_PAGE_SIZE = 32;
export const SHIPMENT_PAGES_PER_SWIPE = 4;
const SHIPMENT_READ_RETRY_DELAYS = [350, 900];
export const SHIPMENT_READ_BUDGET_MS = 7_000;

type OrderListResponse = Awaited<ReturnType<typeof getClientOrders>>;
export type ShipmentSlice = { rows: ClientOrder[]; cursor: ShipmentLane; meta?: OrderListResponse['meta']; passedDay: boolean };

// Keep cursor and legacy offset handling together. The workspace owns only
// the active window, account lifetime and application of verified results.
export function createShipmentReader(
  orderMatchesFilters: (order: ClientOrder, filters: ClientOrdersFilters) => boolean,
  reconcileOrderListSummary: (current: ClientOrder, incoming: ClientOrder) => ClientOrder,
  isNetworkUnavailableError: (cause: unknown) => boolean,
) {
  function shipmentPaginationQuery(cursor: Pick<ShipmentCursor, 'offset' | 'token'>): ClientOrdersListParams {
    if (cursor.token) return { pageMode: 'cursor', cursor: cursor.token };
    // A dev backend from before cursor support ignores the opt-in parameter and
    // supplies nextOffset. Once the backend issues a token, never switch modes.
    return cursor.offset > 0 ? { offset: cursor.offset } : { pageMode: 'cursor' };
  }

  function shipmentWindowQuery(filters: ClientOrdersFilters, day: string, cursor: ShipmentCursor, side: 'older' | 'newer',
    strict = false): ClientOrdersListParams {
    const query = clientOrdersShipmentQuery(filters);
    return {
      ...query,
      ...shipmentPaginationQuery(cursor),
      limit: SHIPMENT_HISTORY_PAGE_SIZE,
      sortBy: side === 'newer' ? 'shipmentDateAsc' : 'shipmentDate',
      waitForVerified: true,
      ...(strict ? { fresh: true } : {}),
      deliveryDateFrom: side === 'newer' ? shiftShipmentDay(day, 1) : query.deliveryDateFrom,
      deliveryDateTo: side === 'older' ? day : query.deliveryDateTo,
    };
  }

  function pendingShipmentPage(response: OrderListResponse) {
    const state = response.meta.readState;
    if (response.meta.incomplete || response.meta.verificationIncomplete) return true;
    return state ? state.source !== 'verified-snapshot' || state.stale || state.verificationRequired
      : Boolean(response.meta.liveSource?.status && response.meta.liveSource.status !== 'ok');
  }

  function verifiedAgeIsCurrent(meta: OrderListResponse['meta'] | undefined) {
    if (!meta) return false;
    if (!meta.readState) return meta.liveSource?.status === 'ok';
    const checkedAt = Date.parse(meta.readState.checkedAt || '');
    return meta.readState.source === 'verified-snapshot' && !meta.readState.stale
      && checkedAt <= Date.now() && Date.now() - checkedAt < 30_000;
  }

  async function readShipmentPage(query: ClientOrdersListParams, signal: AbortSignal, expectedUserId?: number,
    deadline = Date.now() + SHIPMENT_READ_BUDGET_MS) {
    let legacyFresh = false;
    for (let attempt = 0; ; attempt += 1) {
      if (signal.aborted) throw new Error('Order list request aborted');
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new Error('Не удалось вовремя подтвердить заказы в 1С.');
      let retryAfter = 0;
      try {
        const response = await getClientOrders(legacyFresh ? { ...query, fresh: true } : query,
          { signal, expectedUserId, timeoutMs: remaining, networkRetryCount: 0 });
        if (!pendingShipmentPage(response)) return response;
        if (response.meta.liveSource?.status === 'not_configured') throw new Error('Проверьте настройки подключения к 1С.');
        // Older backends ignore waitForVerified and return provisional rows.
        legacyFresh = !query.cursor && response.meta.paginationMode !== 'cursor';
      } catch (cause) {
        const failure = cause as { status?: number; retryAfterMs?: number };
        const status = Number(failure?.status);
        retryAfter = failure?.retryAfterMs ?? 0;
        if (signal.aborted || attempt >= SHIPMENT_READ_RETRY_DELAYS.length || Date.now() >= deadline
          || (status >= 400 && status < 500 && status !== 429)
          || !([429, 502, 503, 504].includes(status) || isNetworkUnavailableError(cause))) throw cause;
      }
      const delay = Math.max(SHIPMENT_READ_RETRY_DELAYS[attempt] ?? 0, retryAfter);
      if (attempt >= SHIPMENT_READ_RETRY_DELAYS.length || Date.now() + delay >= deadline) {
        throw new Error('Не удалось подтвердить страницу заказов в 1С.');
      }
      if (signal.aborted) throw new Error('Order list request aborted');
      await new Promise<void>(resolve => {
        const finish = () => {
          clearTimeout(timer);
          signal.removeEventListener('abort', finish);
          resolve();
        };
        const timer = setTimeout(finish, delay);
        signal.addEventListener('abort', finish, { once: true });
      });
    }
  }

  function shipmentCursor(response: OrderListResponse, previous: Pick<ShipmentCursor, 'offset' | 'token'>): ShipmentCursor {
    const token = typeof response.meta.nextCursor === 'string' && response.meta.nextCursor ? response.meta.nextCursor : undefined;
    const offset = previous.offset;
    const next = response.meta.nextOffset;
    const nextOffset = Number.isFinite(next) && Number(next) >= offset ? Number(next) : offset + response.items.length;
    const hasMore = response.meta.hasMore ?? nextOffset < Number(response.meta.total || 0);
    if (hasMore && (previous.token || token || response.meta.paginationMode === 'cursor'
      ? !token || token === previous.token : nextOffset <= offset)) {
      throw new Error('Не удалось загрузить следующую страницу заказов.');
    }
    return { offset: nextOffset, hasMore, token };
  }

  function shipmentWindowBounds(orders: ClientOrder[], anchor: string) {
    let first = anchor || '9999-12-31';
    let last = anchor;
    for (const order of orders) {
      const day = getOrderShipmentDay(order);
      if (!day) continue;
      first = day < first ? day : first;
      last = day > last ? day : last;
    }
    return last ? { first, last } : { first: anchor, last: anchor };
  }

  async function readShipmentWindowSlice(filters: ClientOrdersFilters, day: string, initial: ShipmentLane,
    side: 'older' | 'newer', signal: AbortSignal, expectedUserId: number | undefined,
    options: { deadline?: number; seekAnchor?: boolean; strict?: boolean; progress?: (slice: ShipmentSlice) => void } = {}): Promise<ShipmentSlice> {
    let cursor = initial;
    const rows: ClientOrder[] = [];
    let meta: OrderListResponse['meta'] | undefined;
    let passedDay = false;
    const deadline = options.deadline ?? Date.now() + SHIPMENT_READ_BUDGET_MS;
    const maxPages = options.seekAnchor ? SHIPMENT_PAGES_PER_SWIPE * 2 : SHIPMENT_PAGES_PER_SWIPE;
    for (let index = 0; index < maxPages && cursor.hasMore; index += 1) {
      if (index && Date.now() >= deadline) break;
      const response = await readShipmentPage(shipmentWindowQuery(filters, day, cursor, side, options.strict), signal, expectedUserId, deadline);
      meta = response.meta;
      const nextCursor = shipmentCursor(response, cursor);
      const canonical = meta.paginationMode === 'cursor' || !!cursor.token || !!nextCursor.token;
      let frontier = cursor.frontier;
      const candidates: ClientOrder[] = [];
      for (const order of response.items) {
        const date = getOrderShipmentDay(order);
        if (!date || (side === 'newer' ? date <= day : date > day)) continue;
        if (canonical || order.origin === 'onec' || order.origin === 'merged') {
          if (side === 'newer' ? date > frontier : date < frontier) frontier = date;
          if (side === 'older' && date < day) passedDay = true;
        }
        if (orderMatchesFilters(order, filters)) candidates.push(order);
      }
      const buffered: ClientOrder[] = [];
      // Older offset responses emit pinned drafts before the 1C segment. The
      // cursor response already merges both sources in chronological order.
      for (const order of mergeShipmentWindowPage(cursor.buffered, candidates, false)) {
        const date = getOrderShipmentDay(order);
        if (!date) continue;
        if (canonical || !nextCursor.hasMore || (side === 'newer' ? date <= frontier : date >= frontier)) rows.push(order);
        else {
          if (!legacyDraftSource.has(order)) legacyDraftSource.set(order, cursor.offset);
          buffered.push(order);
        }
      }
      cursor = { ...nextCursor, frontier, buffered };
      options.progress?.({ rows, cursor, meta, passedDay });
      if (options.seekAnchor
        ? passedDay || rows.some(order => getOrderShipmentDay(order) === day)
        : rows.length > 0) break;
    }
    return { rows, cursor, meta, passedDay };
  }

  function waitForShipmentSide<T>(read: Promise<PromiseSettledResult<T>>, deadline: number, signal: AbortSignal) {
    return new Promise<PromiseSettledResult<T> | null>(resolve => {
      if (signal.aborted || deadline <= Date.now()) { resolve(null); return; }
      const finish = (result: PromiseSettledResult<T> | null) => {
        clearTimeout(timer);
        signal.removeEventListener('abort', stop);
        resolve(result);
      };
      const stop = () => finish(null);
      const timer = setTimeout(stop, deadline - Date.now());
      signal.addEventListener('abort', stop, { once: true });
      void read.then(finish);
    });
  }

  function settleShipmentSide<T>(read: Promise<T>): Promise<PromiseSettledResult<T>> {
    return read.then(value => ({ status: 'fulfilled', value }), reason => ({ status: 'rejected', reason }));
  }

  function mergeShipmentWindowPage(current: ClientOrder[], rows: ClientOrder[], newer: boolean) {
    if (!rows.length) return current;
    return new OrderPageIndex(current).mergeShipmentPage(rows, newer, reconcileOrderListSummary);
  }

  return {
    shipmentPaginationQuery, shipmentWindowQuery, pendingShipmentPage, verifiedAgeIsCurrent, readShipmentPage, shipmentCursor,
    shipmentWindowBounds, readShipmentWindowSlice, waitForShipmentSide, settleShipmentSide,
    mergeShipmentWindowPage,
  };
}
