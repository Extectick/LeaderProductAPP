type ServerStatusSnapshot = {
  isReachable: boolean;
  lastChangedAt: number;
  lastReason: string | null;
  lastReachableAt: number | null;
  lastUnavailableAt: number | null;
};

type Listener = (snapshot: ServerStatusSnapshot) => void;

const listeners = new Set<Listener>();

let state: ServerStatusSnapshot = Object.freeze({
  isReachable: true,
  lastChangedAt: Date.now(),
  lastReason: null,
  lastReachableAt: Date.now(),
  lastUnavailableAt: null,
});

function emit() {
  const snapshot = getServerStatus();
  listeners.forEach((listener) => {
    try {
      listener(snapshot);
    } catch {
      // noop
    }
  });
}

export function getServerStatus(): ServerStatusSnapshot {
  return state;
}

export function setServerReachable() {
  if (state.isReachable) return;
  const now = Date.now();
  state = Object.freeze({...state, isReachable: true, lastChangedAt: now, lastReason: null, lastReachableAt: now});
  emit();
}

export function setServerUnavailable(reason?: string) {
  const nextReason = (reason || '').trim() || null;
  if (!state.isReachable && state.lastReason === nextReason) return;
  const now = Date.now();
  state = Object.freeze({...state, isReachable: false, lastChangedAt: now, lastReason: nextReason, lastUnavailableAt: now});
  emit();
}

export function subscribeServerStatus(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
