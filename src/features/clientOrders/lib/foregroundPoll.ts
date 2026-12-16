import { AppState } from 'react-native';

type Settings = {
  interval: number;
  initialDelay?: number;
  poll: (signal: AbortSignal, resumed: boolean) => Promise<number | void>;
  wake?: (request: () => void) => () => void;
};

// One outstanding read and at most one future tick. Backgrounding drops the
// timer. Returning to the foreground reconciles once, even during a slow read.
export function startForegroundPoll({ interval, initialDelay = 0, poll, wake }: Settings) {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let dueAt = Infinity;
  let running = false;
  let resumed = false;
  let active = !AppState.currentState || AppState.currentState === 'active';
  const clear = () => {
    clearTimeout(timer);
    timer = undefined;
    dueAt = Infinity;
  };
  function schedule(delay: number) {
    if (!active || controller.signal.aborted) return;
    const deadline = Date.now() + delay;
    if (deadline >= dueAt) return;
    clear();
    dueAt = deadline;
    if (!running) timer = setTimeout(run, delay);
  }
  async function run() {
    clear();
    if (!active || controller.signal.aborted || (AppState.currentState && AppState.currentState !== 'active')) return;
    running = true;
    const afterResume = resumed;
    resumed = false;
    let delay = interval;
    try {
      const next = await poll(controller.signal, afterResume);
      if (typeof next === 'number') delay = next;
    } finally {
      running = false;
      const wakeIn = dueAt - Date.now();
      dueAt = Infinity;
      schedule(Math.max(0, Math.min(delay, wakeIn)));
    }
  }
  const subscription = AppState.addEventListener?.('change', state => {
    const nextActive = state === 'active';
    if (active === nextActive) return;
    active = nextActive;
    resumed = active;
    if (active) schedule(0);
    else clear();
  });
  const unsubscribe = wake?.(() => schedule(interval));
  if (initialDelay) schedule(initialDelay);
  else void run();
  return () => {
    clear();
    controller.abort();
    subscription?.remove();
    unsubscribe?.();
  };
}
