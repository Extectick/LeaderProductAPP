import React from 'react';
import { getClientOrderShipmentDays } from '@/utils/clientOrdersService';
import type { ClientOrdersFilters } from '../../clientOrdersShared';
import { clientOrdersShipmentQuery } from '../../lib/clientOrdersListQuery';
import { getShipmentDay } from '../../lib/orderShipmentDates';

const SHIPMENT_DAYS_FRESH_MS = 30_000;

/** The rail gets its own scoped read and remains independent of order windows. */
export function useOrdersShipmentDays({ filters, userId, managerScope = '', workingPeriodDay = null, enabled, active = true, loadedDays, offlineDays }: {
  filters: ClientOrdersFilters; userId: string; managerScope?: string; workingPeriodDay?: string | null;
  enabled: boolean; active?: boolean; loadedDays: readonly string[]; offlineDays?: readonly string[];
}) {
  const queryKey = React.useMemo(() => JSON.stringify(clientOrdersShipmentQuery(filters)), [filters]);
  const scope = React.useMemo(() => JSON.stringify([userId, managerScope, workingPeriodDay, queryKey]),
    [userId, managerScope, workingPeriodDay, queryKey]);
  const [index, setIndex] = React.useState<{ scope: string; days: string[]; known: Set<string>; candidatesOnly: boolean } | null>(null);
  const [loadingScope, setLoadingScope] = React.useState<string | null>(null);
  const lastRead = React.useRef<{ scope: string; completedAt: number } | null>(null);

  React.useEffect(() => {
    const expectedUserId = Number(userId);
    if (!active || !enabled || !Number.isSafeInteger(expectedUserId) || expectedUserId <= 0) return;
    // An editor round-trip should reuse the recently verified dates for this account and filter.
    if (lastRead.current?.scope === scope && Date.now() - lastRead.current.completedAt < SHIPMENT_DAYS_FRESH_MS) {
      setLoadingScope(null);
      return;
    }
    lastRead.current = null;
    const controller = new AbortController();
    setLoadingScope(scope);
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    const read = () => getClientOrderShipmentDays(JSON.parse(queryKey), { expectedUserId, signal: controller.signal });
    void read()
      .catch(async (error: unknown) => {
        const status = Number((error as { status?: number } | null)?.status);
        if (controller.signal.aborted || ![429, 502, 503, 504].includes(status)) throw error;
        await new Promise<void>(resolve => {
          retryTimer = setTimeout(resolve, 500);
          controller.signal.addEventListener('abort', () => resolve(), { once: true });
        });
        if (controller.signal.aborted) throw error;
        return read();
      })
      .then(result => {
        if (controller.signal.aborted) return;
        const known = new Set(result.days.flatMap(value => {
          const day = typeof value === 'string' ? getShipmentDay(value) : null;
          return day ? [day] : [];
        }));
        lastRead.current = { scope, completedAt: Date.now() };
        setIndex({ scope, known, days: [...known].sort().reverse(), candidatesOnly: result.candidatesOnly });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const status = (error as { status?: number } | null)?.status;
        if (status === 401 || status === 403) setIndex(current => current?.scope === scope ? null : current);
      })
      .finally(() => { if (!controller.signal.aborted) setLoadingScope(null); });
    return () => { clearTimeout(retryTimer); controller.abort(); };
  }, [active, enabled, queryKey, scope, userId]);

  const days = React.useMemo(() => {
    if (!enabled || index?.scope !== scope) {
      return offlineDays?.length ? [...new Set([...loadedDays, ...offlineDays])].sort().reverse() : loadedDays;
    }
    const localDays = loadedDays.filter(day => !index.known.has(day));
    return localDays.length ? [...index.days, ...localDays].sort().reverse() : index.days;
  }, [enabled, index, loadedDays, offlineDays, scope]);

  const excludeCandidate = React.useCallback((day: string) => {
    setIndex(current => {
      if (current?.scope !== scope || !current.candidatesOnly || !current.known.has(day)) return current;
      const known = new Set(current.known);
      known.delete(day);
      return { ...current, known, days: current.days.filter(value => value !== day) };
    });
  }, [scope]);
  return { days, loading: active && enabled && loadingScope === scope, excludeCandidate };
}
