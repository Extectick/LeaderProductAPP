import React from 'react';
import { AppState, Platform } from 'react-native';

type Snapshot = {
  userId: string;
  orderId?: string | null;
  version: number;
  local: boolean;
  enabled: boolean;
  save: (options: { silent: true; reason: 'autosave'; localOnly?: boolean }) => Promise<unknown>;
};

// Debounce real edits only. Stock, image and other metadata reads may replace
// the draft object without changing its edit version while the timer runs.
export function useDraftAutosave(snapshot: Snapshot) {
  const latest = React.useRef<Snapshot | null>(null);
  const writing = React.useRef(false);
  const requested = React.useRef<Snapshot | null>(null);
  React.useLayoutEffect(() => {
    latest.current = snapshot;
    return () => { latest.current = null; };
  }, [snapshot]);

  const flush = React.useCallback(async () => {
    const next = latest.current;
    if (!next?.enabled) return;
    requested.current = next;
    if (writing.current) return;
    writing.current = true;
    try {
      // A second debounce may expire before SQLite finishes writing. Drain
      // just the latest due revision, never resurrect a previous document.
      while (requested.current) {
        const pending = requested.current;
        requested.current = null;
        const current = latest.current;
        if (!current?.enabled || pending.version !== current.version || pending.userId !== current.userId
          || pending.orderId !== current.orderId || pending.local !== current.local) continue;
        await current.save({ silent: true, reason: 'autosave', localOnly: current.local });
      }
    } finally {
      writing.current = false;
    }
  }, []);

  const { enabled, local, version, userId, orderId } = snapshot;
  // Cancel the old revision synchronously at commit, before its timer can
  // accidentally save a newly selected document or use a changed connection.
  React.useLayoutEffect(() => {
    if (!enabled || !local) return;
    const timer = setTimeout(() => { void flush(); }, 400);
    return () => clearTimeout(timer);
  }, [enabled, local, version, userId, orderId, flush]);

  React.useEffect(() => {
    if (Platform.OS === 'web' || typeof AppState?.addEventListener !== 'function') return;
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') void flush();
    });
    return () => subscription.remove();
  }, [flush]);
}
