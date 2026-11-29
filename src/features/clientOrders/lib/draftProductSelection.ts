import type { ClientOrderProduct } from '@/utils/clientOrdersService';
import { fillUnknownSelectedProduct } from './productFreshness';

type Storage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};
type Entries = ReadonlyMap<string, ClientOrderProduct | null>;

export function remainingSelection(entries: Entries, rows: ReadonlyArray<{productGuid: string}>): Entries {
  if (!entries.size) return entries;
  const included = new Set(rows.map(row => row.productGuid));
  if (![...entries.keys()].some(guid => included.has(guid))) return entries;
  return new Map([...entries].filter(([guid]) => !included.has(guid)));
}

export function draftSelectionKey(api: string, user: string, draft: {
  clientOrderId?: string | null; guid?: string | null; organizationGuid: string; counterpartyGuid: string;
}) {
  const order = draft.clientOrderId || draft.guid;
  if (!order || !user || user === 'anonymous' || !draft.organizationGuid || !draft.counterpartyGuid) return null;
  return 'orderPickerIds.v1:' + JSON.stringify([api, user, order, draft.organizationGuid, draft.counterpartyGuid]);
}

// A replacement screen can mount while the previous screen's native write is in flight.
const pending = new Map<string, Promise<void>>();
function queue(key: string, operation: () => Promise<void>, onError: () => void) {
  const work = (pending.get(key) ?? Promise.resolve()).then(operation).catch(onError);
  pending.set(key, work);
  void work.then(() => { if (pending.get(key) === work) pending.delete(key); });
  return work;
}

export class DraftProductSelection {
  private entries: Entries = new Map();
  private listeners = new Set<() => void>();
  private restorePromise?: Promise<void>;
  private beforeRestore: ((entries: Entries) => Entries)[] = [];
  private ready = false;
  private writeQueued = false;

  constructor(private key: string | null, private storage: Storage, private onStorageError: () => void) {}

  snapshot = () => this.entries;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };
  private publish(next: Entries) {
    if (next === this.entries) return;
    this.entries = next;
    this.listeners.forEach(listener => listener());
  }

  restore() {
    if (this.restorePromise) return this.restorePromise;
    const key = this.key;
    if (!key) { this.ready = true; return Promise.resolve(); }
    this.restorePromise = queue(key, async () => {
      const raw = await this.storage.getItem(key);
      const ids: unknown = raw ? JSON.parse(raw) : [];
      const restored = new Map<string, ClientOrderProduct | null>();
      if (!Array.isArray(ids) || ids.some(id => typeof id !== 'string' || !id)) throw new Error('Invalid stored picker selection');
      for (const id of ids) restored.set(id, null);
      const pending = this.beforeRestore;
      this.beforeRestore = [];
      this.ready = true;
      if (restored.size || pending.length) this.publish(pending.reduce((state, apply) => apply(state), restored as Entries));
      if (pending.length) await this.write(key, [...this.entries.keys()]);
    }, () => {
      this.restorePromise = undefined;
      this.onStorageError();
    });
    return this.restorePromise;
  }

  private write(key: string, ids: string[]) {
    // Only opaque product identifiers go to disk. Commercial snapshots stay in this session.
    return ids.length ? this.storage.setItem(key, JSON.stringify(ids)) : this.storage.removeItem(key);
  }

  owns(key: string) { return this.key === key; }

  async pendingCount(rows: ReadonlyArray<{productGuid: string}>) {
    await this.restore();
    if (!this.ready) throw new Error('Не удалось прочитать подбор на устройстве. Повторите отправку.');
    return remainingSelection(this.entries, rows).size;
  }

  async checkpoint() {
    await this.restore();
    const key = this.key;
    if (!key || !this.ready) return false;
    let saved = false;
    await queue(key, async () => {
      await this.write(key, [...this.entries.keys()]);
      saved = true;
    }, () => {});
    return saved;
  }

  private edit(apply: (current: Entries) => Entries) {
    if (!this.ready) this.beforeRestore.push(apply);
    const next = apply(this.entries);
    if (next === this.entries) return;
    this.publish(next);
    if (this.ready && this.key && !this.writeQueued) {
      const key = this.key;
      this.writeQueued = true;
      void queue(key, async () => {
        this.writeQueued = false;
        await this.write(key, [...this.entries.keys()]);
      }, this.onStorageError);
    }
  }

  toggle(product: ClientOrderProduct) {
    if (!this.key || !product.guid) return;
    this.edit(current => {
      const next = new Map(current);
      if (!next.delete(product.guid)) next.set(product.guid, product);
      return next;
    });
  }

  remove(guids: readonly string[]) {
    if (!guids.length) return;
    this.edit(current => {
      if (!guids.some(guid => current.has(guid))) return current;
      const next = new Map(current);
      for (const guid of guids) next.delete(guid);
      return next;
    });
  }

  clear() { this.edit(current => current.size ? new Map() : current); }

  hydratePage(items: readonly ClientOrderProduct[], previousPage?: ReadonlySet<string>) {
    if (!this.entries.size) return;
    let next: Map<string, ClientOrderProduct | null> | undefined;
    for (const item of items) {
      if (!this.entries.has(item.guid)) continue;
      const current = this.entries.get(item.guid);
      next ??= new Map(this.entries);
      next.set(item.guid, current ? fillUnknownSelectedProduct(current, item) : item);
    }
    if (previousPage?.size) {
      const freshIds = new Set(items.map(item => item.guid));
      for (const guid of previousPage) {
        if (freshIds.has(guid) || !this.entries.get(guid)) continue;
        next ??= new Map(this.entries);
        next.set(guid, null); // Revalidate an item suppressed by the latest page before transferring.
      }
    }
    if (next) this.publish(next);
  }
}
