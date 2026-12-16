// Entries stay in write order. Sweep only the expired prefix with one timer
// for the entire cache, including when the user has already closed the picker.
export function createProductValueCache<T>(capacity: number, ttlMs: number) {
  const entries = new Map<string, {item:T; cachedAt:number}>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  function trim(now: number) {
    for (const [key, entry] of entries) {
      const remaining = entry.cachedAt + ttlMs - now;
      if (entries.size <= capacity && remaining > 0) {
        if (timer === undefined) {
          timer = setTimeout(() => {
            timer = undefined;
            trim(Date.now());
          }, Math.min(ttlMs, remaining));
          // Node tests should not stay open for the lifetime of an app cache.
          (timer as unknown as {unref?:()=>void}).unref?.();
        }
        return;
      }
      entries.delete(key);
    }
  }
  return {
    get size() { return entries.size; },
    get(key: string, now: number) {
      const entry = entries.get(key);
      if (!entry) return undefined;
      // Android may suspend timers in background.
      if (now < entry.cachedAt || now - entry.cachedAt >= ttlMs) {
        entries.delete(key);
        return undefined;
      }
      return entry.item;
    },
    set(key: string, item: T, now: number) {
      entries.delete(key);
      entries.set(key, {item, cachedAt:now});
      if (entries.size > capacity || timer === undefined) trim(now);
    },
  };
}
