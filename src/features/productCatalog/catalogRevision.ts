// Change picker membership only after a committed catalog write.
let revision = 0;
const listeners = new Set<() => void>();
export const catalogRevision = () => revision;

export function subscribeCatalog(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function catalogCommitted() {
  revision++;
  for (const listener of listeners) {
    try { listener(); } catch { /* A view cannot roll back a completed sync. */ }
  }
}
