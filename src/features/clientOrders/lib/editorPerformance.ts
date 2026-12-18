import { useEffect, useLayoutEffect, useMemo } from 'react';
import { AppState } from 'react-native';
import { apiClient } from '@/utils/apiClient';

type Choice = 'payment' | 'delivery';
type Kind = Choice | 'js_stall' | 'defaults' | 'save' | 'read_only' | 'mutation' | 'sync';
type Flags = { syncing: boolean; loading: boolean };
type Sample = Flags & { kind: Kind; ms: number; at: number };
const clamp = (ms: number) => Math.max(0, Math.min(600000, Math.round(ms)));

export function createEditorProbe(user: string) {
  const queue: Sample[] = [];
  let flags: Flags = { syncing: false, loading: false };
  let active = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let generation = 0;
  const presses = new Map<Choice, number>();
  function flush() {
    clearTimeout(timer);
    timer = undefined;
    if (!queue.length) return;
    const events = queue.splice(0).map(({at, ...event}) => ({...event, ageMs: clamp(Date.now() - at)}));
    void apiClient('/api/client-orders/editor-performance', {
      method: 'POST', passive: true, networkRetryCount: 0, timeoutMs: 5000,
      expectedUserId: user, body: { events },
    }).catch(() => undefined);
  }
  function record(kind: Kind, ms: number) {
    if (!active || !Number.isFinite(ms)) return;
    if (queue.length === 12) queue.shift();
    queue.push({kind, ms: clamp(ms), at: Date.now(), ...flags});
    if (!timer) timer = setTimeout(flush, 3500);
  }
  return {
    configure(next: Flags) { flags = next; },
    start() { active = /^[1-9]\d*$/.test(user); },
    stop() { generation++; active = false; presses.clear(); flush(); },
    record,
    press(kind: Choice) { if (active) presses.set(kind, Date.now()); },
    committed(kind: Choice) {
      const start = presses.get(kind);
      if (start === undefined) return;
      presses.delete(kind);
      const id = generation;
      requestAnimationFrame(() => {
        if (id === generation) record(kind, Date.now() - start);
      });
    },
  };
}

export function useEditorPerformance(user: string, enabled: boolean, syncing: boolean, loading: boolean,
  saving: boolean, locked: boolean, readOnly: boolean, delivery?: string | null, payment?: string | null) {
  const probe = useMemo(() => createEditorProbe(user), [user]);
  useLayoutEffect(() => { probe.configure({syncing, loading}); }, [probe, syncing, loading]);
  useLayoutEffect(() => { probe.committed('delivery'); }, [probe, delivery]);
  useLayoutEffect(() => { probe.committed('payment'); }, [probe, payment]);
  useEffect(() => {
    if (!enabled) return;
    let last = Date.now();
    let foreground = AppState.currentState === 'active';
    if (foreground) probe.start();
    const subscription = AppState.addEventListener('change', state => {
      last = Date.now();
      foreground = state === 'active';
      if (foreground) probe.start(); else probe.stop();
    });
    const tick = setInterval(() => {
      const now = Date.now();
      const delay = now - last - 500;
      last = now;
      if (foreground && delay >= 500) probe.record('js_stall', delay);
    }, 500);
    return () => { clearInterval(tick); subscription.remove(); probe.stop(); };
  }, [probe, enabled]);
  useEffect(() => {
    if (!enabled || !(loading || saving || locked || readOnly || syncing)) return;
    const start = Date.now();
    const timer = setTimeout(() => {
      const ms = Date.now() - start;
      if (loading) probe.record('defaults', ms);
      if (saving) probe.record('save', ms);
      else if (locked) probe.record('mutation', ms);
      if (readOnly) probe.record('read_only', ms);
      if (syncing) probe.record('sync', ms);
    }, 2500);
    return () => clearTimeout(timer);
  }, [probe, enabled, loading, saving, locked, readOnly, syncing]);
  return probe.press;
}
