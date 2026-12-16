type Task = {
  controller: AbortController;
  background: boolean;
  start: () => void;
};

/** Share the transport, never its cancellation. Reserve one slot for explicit actions. */
export function createProductBatchQueue<T>({ allowHandoff = false } = {}) {
  const queue: Task[] = [];
  const shared = new Map<string, Task & { result: Promise<T>; readers: number }>();
  let running = 0;
  function pump() {
    while (running < 3 && queue.length) {
      const next = queue.findIndex(task => !task.background);
      if (next < 0 && running >= 2) break;
      const [task] = queue.splice(Math.max(next, 0), 1);
      running++;
      task.start();
    }
  }
  return async function read(key: string | null, load: (signal: AbortSignal) => Promise<T>,
    signal?: AbortSignal, background = false): Promise<T> {
    if (signal?.aborted) throw cancelled();
    let task = key ? shared.get(key) : undefined;
    if (!task) {
      const controller = new AbortController();
      let start!: () => void;
      const result = new Promise<T>((resolve, reject) => {
        start = async () => {
          try {
            resolve(await load(controller.signal));
          } catch (error) {
            reject(error);
          } finally {
            running--;
            if (key && shared.get(key)?.controller === controller) shared.delete(key);
            pump();
          }
        };
      });
      task = { controller, start, result, readers: 0, background };
      if (key) shared.set(key, task);
      queue.push(task);
    }
    if (!background) task.background = false;
    task.readers++;
    const current = task;
    return new Promise<T>((resolve, reject) => {
      function detach() {
        signal?.removeEventListener('abort', abort);
        current.readers--;
      }
      function stopUnused() {
        if (current.readers) return;
        const index = queue.indexOf(current);
        if (index >= 0) queue.splice(index, 1);
        if (key && shared.get(key) === current) shared.delete(key);
        current.controller.abort();
      }
      function abort() {
        detach();
        // The order editor cancels its enum subscription just before taking
        // ownership of the same defaults request. Only a running transport
        // may survive this synchronous handoff, never an unsubscribed reader.
        if (!current.readers && allowHandoff && key && !queue.includes(current)) {
          void Promise.resolve().then(stopUnused);
        } else stopUnused();
        reject(cancelled());
      }
      signal?.addEventListener('abort', abort, { once: true });
      current.result.then(resolve, reject).finally(() => { if (!signal?.aborted) detach(); });
      pump();
    });
  };
}

function cancelled() {
  return Object.assign(new Error('Запрос отменён.'), { name: 'AbortError', status: 499 });
}
