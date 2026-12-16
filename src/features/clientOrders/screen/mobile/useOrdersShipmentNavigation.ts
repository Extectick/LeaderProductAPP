import React from 'react';
import type { FlashListRef } from '@shopify/flash-list';
import { findVisibleShipmentDay } from '../../lib/orderShipmentDates';

type ShipmentRow = { day: string | null; heading: string | null };
const DATE_HANDOFF_MARGIN = 10;

export function useOrdersShipmentNavigation<Row extends ShipmentRow>(
  rows: readonly Row[],
  list: React.RefObject<FlashListRef<Row> | null>,
  initialHeaderHeight: number,
  enabled: boolean,
  animate: boolean,
) {
  const dayIndexes = React.useMemo(() => {
    const indexes = new Map<string | null, number>();
    rows.forEach(({ day, heading }, index) => {
      if (heading) indexes.set(day, index);
    });
    return indexes;
  }, [rows]);
  const dayIndexesRef = React.useRef(dayIndexes);
  React.useLayoutEffect(() => { dayIndexesRef.current = dayIndexes; }, [dayIndexes]);
  const days = React.useMemo(() => [...dayIndexes.keys()].filter(day => day !== null), [dayIndexes]);
  // A scroll changes only the selected tab. The workspace and its list do not
  // subscribe, so crossing a date boundary never re-renders the whole editor.
  const visibleDayRef = React.useRef<string | null | undefined>(undefined);
  const listeners = React.useRef(new Set<() => void>());
  const activeDay = React.useMemo(() => ({
    subscribe(listener: () => void) {
      listeners.current.add(listener);
      return () => { listeners.current.delete(listener); };
    },
    getSnapshot() {
      const day = visibleDayRef.current;
      return day !== undefined && dayIndexes.has(day) ? day : rows[0]?.day ?? null;
    },
  }), [dayIndexes, rows]);
  const headerHeight = React.useRef(initialHeaderHeight);
  const jump = React.useRef<{ day: string } | null>(null);
  const requestedDay = React.useRef<string | null>(null);
  const selectedAnchor = React.useRef<string | null>(null);

  const showDay = React.useCallback((day: string | null | undefined) => {
    if (visibleDayRef.current === day) return;
    visibleDayRef.current = day;
    listeners.current.forEach(notify => notify());
  }, []);

  const updateVisibleDay = React.useCallback((offset?: number) => {
    const view = list.current;
    if (!enabled || !view || !rows.length || jump.current || selectedAnchor.current || !view.getLayout(0)) return;
    const previousDay = visibleDayRef.current;
    const previousIndex = previousDay === undefined ? undefined : dayIndexes.get(previousDay);
    // Layout updates can precede FlashList's correction after prepend.
    // An existing selection follows actual scrolling instead.
    if (offset === undefined && previousIndex !== undefined) return;
    const { startIndex, endIndex } = view.computeVisibleIndices();
    // The list extends underneath the header. Ignore rows completely covered by it.
    const contentTop = (offset ?? view.getAbsoluteLastScrollOffset()) + headerHeight.current - view.getFirstItemOffset();
    const day = findVisibleShipmentDay(rows, startIndex, endIndex, contentTop, index => {
      const layout = view.getLayout(index);
      return layout && layout.y + layout.height;
    });
    if (day === undefined || day === previousDay) return;
    const nextIndex = dayIndexes.get(day);
    if (previousIndex !== undefined && nextIndex !== undefined) {
      const heading = view.getLayout(Math.max(previousIndex, nextIndex));
      if (!heading) return;
      const distance = (contentTop - heading.y) * (nextIndex > previousIndex ? 1 : -1);
      if (distance < DATE_HANDOFF_MARGIN) return;
    }
    showDay(day);
  }, [dayIndexes, enabled, list, rows, showDay]);

  const measureHeader = React.useCallback((height: number) => {
    if (headerHeight.current === height) return;
    headerHeight.current = height;
    updateVisibleDay();
  }, [updateVisibleDay]);

  const cancelJump = React.useCallback(() => {
    jump.current = null;
    requestedDay.current = null;
    selectedAnchor.current = null;
  }, []);

  const resetWindow = React.useCallback((day: string | null) => {
    jump.current = null;
    requestedDay.current = null;
    selectedAnchor.current = day;
    showDay(day ?? undefined);
  }, [showDay]);
  const jumpToDay = React.useCallback((day: string) => {
    if (!enabled || !dayIndexes.has(day)) return;
    requestedDay.current = day;
    const perform = () => {
      const next = requestedDay.current;
      const index = next ? dayIndexesRef.current.get(next) : undefined;
      const view = list.current;
      if (!next || index === undefined || !view || jump.current) return;
      requestedDay.current = null;
      const request = { day: next };
      jump.current = request;
      selectedAnchor.current = next;
      showDay(next);
      void view.scrollToIndex({ index, animated: animate, viewOffset: -headerHeight.current })
        .catch(() => {
          if (jump.current !== request || requestedDay.current) return;
          cancelJump();
          showDay(undefined);
          updateVisibleDay();
        })
        .finally(() => {
          if (jump.current !== request) return;
          jump.current = null;
          perform();
        });
    };
    perform();
  }, [animate, cancelJump, dayIndexes, enabled, list, showDay, updateVisibleDay]);

  React.useEffect(() => {
    if (selectedAnchor.current && !dayIndexes.has(selectedAnchor.current)) cancelJump();
    else if (!enabled) cancelJump();
    const frame = requestAnimationFrame(() => updateVisibleDay());
    return () => cancelAnimationFrame(frame);
  }, [cancelJump, dayIndexes, enabled, updateVisibleDay]);

  return {
    days,
    activeDay,
    measureHeader,
    updateVisibleDay,
    jumpToDay,
    cancelJump,
    resetWindow,
  };
}
