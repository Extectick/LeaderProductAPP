import type {
  ClientOrderCounterpartyOption as Customer,
  searchClientOrderCounterparties,
} from '@/utils/clientOrdersService';

type Search = typeof searchClientOrderCounterparties;
type Result = Awaited<ReturnType<Search>>;
type Mode = 'counterparties' | 'addresses';
type Page = { offset: number; next: number | null; rows: Customer[]; ids: string[]; at: number; pending: boolean };
type Position = { index: number; delta: number };
type Snapshot = { data: Customer[]; loading: boolean; error: boolean; position?: Position };
const limit = 50;
const pageCount = 3;

// Bound the warm start to the lifetime of the workspace search callback.
type FirstPage = { result: Result; at: number; checked: boolean };
const firstPages = new WeakMap<Search, Map<string, FirstPage>>();
const warmMs = 30_000;

export function createCounterpartyWindow(
  mode: Mode,
  search: Search,
  params: {
    search: string;
    organizationGuid?: string;
    managerOnly: boolean;
    userId?: number;
    online?: boolean;
  },
  selected?: string,
  invalidate?: () => void,
) {
  const { userId, online, ...filters } = params;
  const cacheKey = JSON.stringify([userId, filters.organizationGuid, filters.managerOnly, mode, online]);
  const cacheable = !!userId && !params.search;
  const addresses = mode === 'addresses';
  const key = (row: Customer) => (addresses ? row.guid + '|' + row.deliveryAddress?.guid : row.guid);
  const pages: Page[] = [];
  const keys = new Set<string>();
  const controllers = new Map<number, AbortController>();
  const listeners = new Set<() => void>();
  let snapshot: Snapshot = { data: [], loading: true, error: false };
  let interruptedFirst: Result | undefined;
  let active = false;
  let generation = 0;
  let busy = false;
  let failed: number | null = null;
  let position: Position | undefined;
  let lastY = 0,
    lastTime = 0;
  function update(patch: Partial<Snapshot>) {
    snapshot = { ...snapshot, ...patch };
    listeners.forEach((notify) => notify());
  }
  function drop(index: number) {
    const [page] = pages.splice(index, 1);
    for (const id of page.ids) keys.delete(id);
    controllers.get(page.offset)?.abort();
    controllers.delete(page.offset);
  }
  function clear() {
    interruptedFirst = undefined;
    firstPages.delete(search);
    for (const controller of controllers.values()) controller.abort();
    controllers.clear();
    while (pages.length) drop(0);
    busy = false;
    failed = 0;
    position = undefined;
    update({ data: [], position, loading: false, error: true });
  }
  function deny() {
    if (invalidate) invalidate();
    else clear();
  }
  function accept(offset: number, result: Result) {
    if (result.meta.accessDenied) {
      deny();
      return;
    }
    const existing = pages.findIndex((p) => p.offset === offset);
    const previous = pages[existing];
    if (previous) for (const id of previous.ids) keys.delete(id);
    const prepend = pages.length > 0 && offset < pages[0].offset;
    if (!previous && pages.length === pageCount) {
      // FlashList checks length changes before looking outside the rendered cells for its anchor.
      // Keep the edge page and alternate between two and three pages.
      while (pages.length > 1) drop(prepend ? pages.length - 1 : 0);
    }
    const rows: Customer[] = [],
      ids: string[] = [];
    for (const item of result.items) {
      const a = item.deliveryAddress;
      if (
        addresses &&
        (!a?.guid ||
          !(a.fullAddress || a.address || a.name) ||
          (a.counterpartyGuid && a.counterpartyGuid !== item.guid))
      )
        continue;
      const id = key(item);
      if (keys.has(id)) continue;
      keys.add(id);
      if (offset === 0 && !params.search && selected === id) {
        rows.unshift(item);
        ids.unshift(id);
      } else {
        rows.push(item);
        ids.push(id);
      }
    }
    const end = Math.max(offset + result.items.length, result.meta.nextOffset ?? 0);
    const more =
      result.meta.hasMore ?? (result.meta.total != null ? end < result.meta.total : result.items.length === limit);
    const next = more && end > offset ? Math.max(end, result.meta.nextOffset ?? end) : null;
    const page = { rows, ids, offset, next, at: Date.now(), pending: !!result.meta.readState?.refreshPending };
    if (previous) pages[existing] = page;
    else if (prepend) pages.unshift(page);
    else pages.push(page);
    if (next === null) while (pages.at(-1)!.offset > offset) drop(pages.length - 1);
    // Only flatten the small page array. Unchanged pages keep their item references.
    update({ data: pages.flatMap((p) => p.rows), loading: false });
  }
  function rememberFirst(result: Result, checked: boolean) {
    if (!cacheable || !result.items.length || result.meta.accessDenied || result.meta.readState?.refreshPending) return;
    const cache = firstPages.get(search) ?? new Map<string, FirstPage>();
    cache.delete(cacheKey);
    if (cache.size >= 8) cache.delete(cache.keys().next().value!);
    cache.set(cacheKey, { result, at: Date.now(), checked });
    firstPages.set(search, cache);
  }

  // Local order and pagination can differ from the API. Match only by customer ID.
  async function refreshRestrictions(offset: number, local: Result, controller: AbortController) {
    const signal = controller.signal;
    if (!offset) interruptedFirst = local;
    const apply = (fresh: Result) => {
      if (signal.aborted || fresh.localOffline) return;
      if (fresh.meta.accessDenied) return deny();
      const page = pages.find(p => p.offset === offset);
      if (!page) return;
      const byId = new Map(fresh.items.map(row => [row.guid, row]));
      let changed = false;
      page.rows = page.rows.map(row => {
        const item = byId.get(row.guid);
        if (!item || item.restrictionsKnown !== true || typeof item.hasDebt !== 'boolean'
          || typeof item.shipmentProhibited !== 'boolean') return row;
        if (row.restrictionsKnown && row.hasDebt === item.hasDebt && row.shipmentProhibited === item.shipmentProhibited
          && row.debtReason === item.debtReason) return row;
        changed = true;
        return { ...row, hasDebt: item.hasDebt, shipmentProhibited: item.shipmentProhibited,
          debtReason: item.debtReason, restrictionsKnown: true };
      });
      page.pending = !!fresh.meta.readState?.refreshPending;
      if (!offset && !page.pending) {
        interruptedFirst = undefined;
        // Cache the original order, without the current picker’s pinned selection.
        const updated = new Map(page.rows.map(row => [key(row), row]));
        rememberFirst({ ...local, items: local.items.map(row => updated.get(key(row)) ?? row) }, true);
      }
      if (changed) update({ data: pages.flatMap(p => p.rows) });
    };
    try {
      const result = await search({ ...filters, searchMode: mode, offset, limit },
        { signal, expectedUserId: userId, onRefresh: apply });
      apply(result);
    } catch (error) {
      if (!signal.aborted && [401, 403].includes(Number((error as { status?: number })?.status))) deny();
    }
  }

  async function load(offset: number | null) {
    if (!active || busy || offset === null) return;
    busy = true;
    failed = null;
    controllers.get(offset)?.abort();
    const controller = new AbortController();
    controllers.set(offset, controller);
    if (snapshot.error || !snapshot.data.length) update({ loading: !snapshot.data.length, error: false });

    try {
      const result = await search(
        { ...filters, searchMode: mode, offset, limit, preferLocal: true },
        {
          signal: controller.signal,
          expectedUserId: userId,
          onRefresh: (fresh) => {
            if (controller.signal.aborted) return;
            accept(offset, fresh);
            if (!offset) rememberFirst(fresh, true);
            controllers.delete(offset);
          },
        },
      );
      if (controller.signal.aborted) return;
      accept(offset, result);
      if (controller.signal.aborted) return;
      const refresh = result.localOffline && online !== false && params.managerOnly && result.items.length > 0;
      if (!offset) rememberFirst(result, !refresh);
      if (refresh) void refreshRestrictions(offset, result, controller);
      // A filtered server page may contain only hidden addresses. FlashList
      // won't emit another edge event until the number of visible rows changes.
      const next = pages.at(-1)?.next;
      if (!result.items.length && next != null && next > offset && pages.at(-1)?.offset === offset) {
        busy = false;
        return load(next);
      }
    } catch (e) {
      if (controller.signal.aborted) return;
      if ([401, 403].includes(Number((e as { status?: number })?.status))) deny();
      else {
        failed = offset;
        update({ loading: false, error: true });
      }
    } finally {
      if (!controller.signal.aborted) busy = false;
    }
  }
  const warm = cacheable ? firstPages.get(search)?.get(cacheKey) : undefined;
  if (warm && Date.now() - warm.at < warmMs) {
    accept(0, warm.result);
    pages[0].at = warm.at;
    if (!warm.checked) interruptedFirst = warm.result;
  }
  const forward = () => {
    if (failed === null) return load(pages.at(-1)?.next ?? null);
  };
  const backward = () => {
    if (failed === null && pages[0]?.offset > 0) return load(Math.max(0, pages[0].offset - limit));
  };
  return {
    key,
    forward,
    backward,
    clear,
    retry: () => load(failed),
    subscribe: (notify: () => void) => {
      listeners.add(notify);
      return () => {
        listeners.delete(notify);
      };
    },
    read: () => snapshot,
    remember(index: number, delta: number) {
      position = index >= 0 && index < snapshot.data.length ? { index, delta } : undefined;
      snapshot = { ...snapshot, position };
    },
    scroll(y: number, height: number, total: number, time: number) {
      const elapsed = time - lastTime,
        dy = y - lastY;
      lastY = y;
      lastTime = time;
      if (!dy || !height || busy || !active) return;
      const speed = elapsed > 0 && elapsed < 180 ? Math.abs(dy) / elapsed : 0;
      const ahead = Math.min(4 * height, 1.5 * height + speed * 420);
      if (dy > 0 && total - y - height < ahead) void forward();
      if (dy < 0 && y < ahead) void backward();
    },
    activate() {
      active = true;
      const current = ++generation;
      lastTime = 0;
      lastY = 0;
      const stale = pages.filter((p) => p.pending || Date.now() - p.at >= warmMs);
      if (!pages.length) void load(0);
      else if (interruptedFirst && pages[0]?.offset === 0 && !stale.length) {
        const controller = new AbortController();
        controllers.set(0, controller);
        void refreshRestrictions(0, interruptedFirst, controller);
      } else if (stale.length) {
        const refresh = async () => {
          for (const p of stale) {
            if (current !== generation || !active || failed !== null || !pages.includes(p)) break;
            await load(p.offset);
          }
        };
        void refresh();
      }
      return () => {
        active = false;
        busy = false;
        controllers.forEach((controller) => controller.abort());
        controllers.clear();
      };
    },
  };
}
