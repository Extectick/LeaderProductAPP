// FlashList emits membership changes while recycling cells. A request can
// finish for overlapping rows; cancel it when the entire batch has left.
export function viewportLane<T extends {guid:string}>(delay: number, ttl: number,
  load: (guids: string[], signal: AbortSignal) => Promise<T[]>,
  publish: (rows:T[]) => void, invalidate: () => void, pending?: (row:T) => boolean,
  exhausted?: (ids:string[]) => void) {
  let visible = new Set<string>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let active: { controller:AbortController; ids:string[]; expire: ReturnType<typeof setTimeout> } | undefined;
  const checked = new Map<string, number>();
  const attempts = new Map<string, number>();
  const backoff = [500, 1200, 2000];
  const deadlines = new Map<string, number>();
  function schedule() {
    if (timer || active || !visible.size) return;
    const now = Date.now();
    let wait = Infinity;
    for (const id of visible) {
      if (attempts.has(id)) wait = Math.min(wait, Math.max(0, (checked.get(id) ?? 0) - now));
      else if ((checked.get(id) ?? 0) <= now) wait = Math.min(wait, delay);
    }
    if (Number.isFinite(wait)) timer = setTimeout(run, wait);
  }
  async function run() {
    timer = undefined;
    const ids = [...visible].filter(id => (checked.get(id) ?? 0) <= Date.now());
    if (!ids.length) return schedule();
    const controller = new AbortController();
    // Include queueing and retries in the budget. Cancelling this reader
    // leaves other consumers of the same transport untouched.
    const now = Date.now();
    for (const id of ids) if (!deadlines.has(id)) deadlines.set(id, now + 10000);
    const remaining = Math.min(...ids.map(id => deadlines.get(id)! - now));
    let expired = false;
    const expire = setTimeout(() => {
      expired = true;
      controller.abort();
    }, Math.max(0, remaining));
    active = { controller, ids, expire };
    let result: T[] = [];
    let retry = true;
    let failed = false;
    try {
      result = await load(ids, controller.signal);
    } catch (error) {
      if (active?.controller !== controller) return;
      failed = true;
      const status = Number((error as {status?:number})?.status);
      if (status === 401 || status === 403) { active = undefined; invalidate(); return; }
      retry = !status || status >= 500 || status === 408 || status === 429;
    } finally {
      clearTimeout(expire);
    }
    if (active?.controller !== controller) return;
    if (expired) { failed = true; result = []; retry = true; }
    const byId = new Map(result.map(row => [row.guid, row]));
    if (pending && !failed && ids.some(id => visible.has(id) && !byId.has(id))) {
      active = undefined;
      invalidate();
      return;
    }
    const accepted: T[] = [];
    const paused: string[] = [];
    for (const id of ids) {
      if (!visible.has(id)) continue;
      const row = byId.get(id);
      const attempt = attempts.get(id) ?? 0;
      const unresolved = pending && (!row || pending(row));
      const again = retry && unresolved && attempt < (failed && !expired ? 1 : backoff.length)
        && Date.now() + backoff[attempt] < (deadlines.get(id) ?? 0);
      if (again) attempts.set(id, attempt + 1);
      else { attempts.delete(id); deadlines.delete(id); }
      checked.delete(id);
      checked.set(id, Date.now() + (again ? backoff[attempt] : ttl));
      if (row) accepted.push(row);
      if (unresolved && !again) paused.push(id);
    }
    while (checked.size > 300) checked.delete(checked.keys().next().value!);
    active = undefined;
    if (accepted.length) publish(accepted);
    if (paused.length) exhausted?.(paused);
    schedule();
  }
  return (ids:string[]) => {
    if (ids.length && visible.size === ids.length && ids.every(id => visible.has(id))) return;
    visible = new Set(ids);
    for (const id of deadlines.keys()) if (!visible.has(id)) {
      deadlines.delete(id);
      attempts.delete(id);
      checked.delete(id);
    }
    if (active && !active.ids.some(id => visible.has(id))) {
      clearTimeout(active.expire);
      active.controller.abort();
      active = undefined;
    }
    if (timer) clearTimeout(timer);
    timer = undefined;
    schedule();
  };
}
