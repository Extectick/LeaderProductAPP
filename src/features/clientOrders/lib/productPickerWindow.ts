import equal from 'fast-deep-equal';

export const PRODUCT_PICKER_PAGE_SIZE = 50;
export const PRODUCT_PICKER_WINDOW_LIMIT = 6 * PRODUCT_PICKER_PAGE_SIZE;

type Page = { offset: number; ids: string[] };
type Product = { guid: string };
type Direction = 'next' | 'previous';

function spliceRows<T>(index: number, count: number, additions: T[]) {
  // Safe to replay as a React state updater. Retain metadata patches and
  // photo updates on all rows outside the changed page.
  return (rows: T[]) => {
    if (!count && !additions.length) return rows;
    const next = rows.slice();
    next.splice(index, count, ...additions);
    return next;
  };
}

/** Only the rendered array owns product objects. Keep offsets (not product
 * payloads) for backwards reads because the server may skip filtered rows. */
export class ProductPickerWindow<T extends Product> {
  private readonly pages: Page[] = [];
  private readonly history: number[] = [];
  private readonly ids = new Set<string>();
  private pending?: Page;
  private tail: number | null = null;
  private latencyMs = 0;
  private readonly failures = new Map<Direction, number>();

  fail(prepend: boolean, offset: number) {
    this.failures.set(prepend ? 'previous' : 'next', offset);
  }

  failed(prepend: boolean) {
    const offset = prepend ? this.previous : this.next;
    return offset != null && this.failures.get(prepend ? 'previous' : 'next') === offset;
  }

  resetFailures() { this.failures.clear(); }

  get prefetchMs() { return Math.max(500, this.latencyMs + 120); }

  // React quickly to slower pages but let a single network stall decay.
  // Never let an offline timeout trigger an unbounded lookahead.
  observePageLatency(elapsed: number) {
    if (Number.isFinite(elapsed) && elapsed > 0) {
      this.latencyMs = Math.max(Math.min(1000, elapsed), this.latencyMs * 0.75);
    }
  }

  get previous() { return this.history.at(-1); }
  get next() { return this.tail; }
  get size() { return this.ids.size; }
  snapshotIds() { return new Set(this.ids); }

  clear() {
    this.pages.length = this.history.length = 0;
    this.resetFailures();
    this.ids.clear();
    this.pending = undefined;
    this.tail = null;
    this.latencyMs = 0;
  }

  pausePending(pause: (page: T[]) => T[]) {
    const pending = this.pending;
    this.pending = undefined;
    if (!pending) return (rows: T[]) => rows;
    const count = pending.ids.length;
    const start = pending === this.pages[0] ? 0 : this.size - count;
    return (rows: T[]) => {
      const page = rows.slice(start, start + count);
      const paused = pause(page);
      return paused === page ? rows : spliceRows(start, count, paused)(rows);
    };
  }

  // A refresh belongs to the most recent edge request, even if that
  // request initially returned an empty, unverified page.
  receive(direction: Direction, offset: number, items: T[], next: number | null, refresh = false) {
    this.failures.delete(direction);
    const prepend = direction === 'previous';
    const previousSize = this.size;
    const edge = prepend ? this.pages[0] : this.pages.at(-1);
    const replace = refresh && edge?.offset === offset ? edge : undefined;
    if (replace) {
      for (const id of replace.ids) this.ids.delete(id);
      if (prepend) this.pages.shift();
      else this.pages.pop();
    }
    if (prepend) {
      if (!refresh) this.history.pop();
    } else this.tail = next !== null && Number.isFinite(next) && next > offset ? next : null;

    const page: Page = { offset, ids: [] };
    const additions: T[] = [];
    for (const item of items) {
      const id = item.guid;
      if (!id || this.ids.has(id)) continue;
      this.ids.add(id);
      page.ids.push(id);
      additions.push(item);
    }
    if (additions.length) {
      if (prepend) this.pages.unshift(page);
      else this.pages.push(page);
    }
    this.pending = additions.length ? page : undefined;

    let trimmed = 0;
    // FlashList looks for an off-screen anchor on data-length changes.
    // Avoid an equal-size swap that can skip the item the user is reading.
    while (this.pages.length > 1 && (this.size > PRODUCT_PICKER_WINDOW_LIMIT
      || (trimmed > 0 && this.size === previousSize))) {
      const removed = (prepend ? this.pages.pop() : this.pages.shift())!;
      for (const id of removed.ids) this.ids.delete(id);
      if (prepend) this.tail = removed.offset;
      else this.history.push(removed.offset);
      trimmed += removed.ids.length;
    }
    // Eviction can move the opposite cursor. Never retry an obsolete offset.
    if (!this.failed(true)) this.failures.delete('previous');
    if (!this.failed(false)) this.failures.delete('next');
    const remove = replace?.ids.length ?? 0;
    return (rows: T[]) => {
      const retained = trimmed ? (prepend ? rows.slice(0, -trimmed) : rows.slice(trimmed)) : rows;
      const start = prepend ? 0 : retained.length - remove;
      if (replace) {
        // Commercial filtering may reorder or remove products. Only build
        // an identity index when the refreshed page actually shifts.
        let previous: Map<string, T> | undefined;
        let patch: T[] | undefined;
        for (let i = 0; i < additions.length; i++) {
          const fresh = additions[i];
          const old = i < remove ? retained[start + i] : undefined;
          let candidate = old;
          if (old?.guid !== fresh.guid) {
            previous ??= new Map(retained.slice(start, start + remove).map(row => [row.guid, row]));
            candidate = previous.get(fresh.guid);
          }
          const row = candidate && equal(candidate, fresh) ? candidate : fresh;
          if (row === old) continue;
          patch ??= retained.slice(start, start + Math.min(remove, additions.length));
          patch[i] = row;
        }
        if (patch) return spliceRows(start, remove, patch)(retained);
        return spliceRows<T>(start + additions.length, remove - additions.length, [])(retained);
      }
      return spliceRows(start, remove, additions)(retained);
    };
  }
}

export function productPageNearEdge(
  window: Pick<ProductPickerWindow<Product>, 'previous' | 'next'> & { prefetchMs?: number },
  y: number, height: number, viewport: number, scrollingUp: boolean, speed = 0,
) {
  // Keep the normal threshold for a warm catalog. Allow one extra
  // viewport on slower connections, still bounded by the visible-index guard.
  const lead = window.prefetchMs ?? 500;
  const distance = Math.max(1100, viewport * 1.5, Math.min(viewport * (lead > 500 ? 4 : 3), speed * lead));
  const remaining = height - y - viewport;
  if (scrollingUp && y < distance && window.previous !== undefined) {
    return { offset: window.previous, prepend: true };
  }
  if (!scrollingUp && remaining < distance && window.next !== null) {
    return { offset: window.next, prepend: false };
  }
}

type ProductViewport = {
  props: { data?: readonly Product[] | null };
  getFirstVisibleIndex(): number;
  getLayout(index: number): { y: number } | undefined;
  getAbsoluteLastScrollOffset(): number;
  getFirstItemOffset(): number;
};

// FlashList restores from the first visible row on mount. Retain only its
// identity and intra-row displacement, never a timer targeting a shared ref.
export function productPickerAnchor(list: ProductViewport | null) {
  if (!list?.props?.data?.length || !list.getLayout(0)) return;
  const offset = list.getAbsoluteLastScrollOffset();
  if (!(offset > 1)) return;
  const index = list.getFirstVisibleIndex();
  const guid = list.props.data[index]?.guid;
  if (!guid) return;
  const layout = list.getLayout(index);
  if (!layout) return;
  const viewOffset = offset - list.getFirstItemOffset() - layout.y;
  if (Number.isFinite(viewOffset)) return { guid, viewOffset };
}

export function productPickerInitialPosition(anchor: ReturnType<typeof productPickerAnchor>, rows: readonly Product[]) {
  if (!anchor) return;
  const index = rows.findIndex(item => item.guid === anchor.guid);
  if (index >= 0) return { initialScrollIndex: index, initialScrollIndexParams: { viewOffset: anchor.viewOffset } };
}

// A prepend changes content height and offset together. A long fling can
// also skip a screen between JS events, but it should still trigger prefetch.
export function samplePickerScroll(sample: {at:number; speed:number}, now:number, distance:number,
  viewport:number, resized:boolean) {
  const elapsed = now - sample.at;
  sample.speed = sample.at > 0 && elapsed > 0 && elapsed < 200 && !(resized && distance >= viewport)
    ? distance / elapsed : 0;
  sample.at = now;
  return sample.speed;
}
