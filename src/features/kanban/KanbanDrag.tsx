import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { View, type GestureResponderEvent, ScrollView, type ScrollViewProps } from 'react-native';
import { GestureDetector, usePinchGesture, type SingleGestureTouchEvent } from 'react-native-gesture-handler';
import { resizeBoard, startBoardPinch, type BoardPinchOptions } from './boardPinch';
import { Portal } from 'react-native-paper';

import { useThemeColor } from '@/hooks/useThemeColor';

export type MenuAnchor = { x: number; y: number };
export type DragProps = {
  id: number;
  children: ReactNode;
  enabled: boolean;
  menuEnabled?: boolean;
  onDragChange: (id: number | null) => void;
  onMenu: (anchor: MenuAnchor) => void;
  onOpen: () => void;
};
export type DropProps = {
  bare?: boolean;
  enabled?: boolean;
  onDropTask: (id: number, beforeId: number | null) => void;
  onDropHover?: (hovered: boolean) => void;
  children: ReactNode;
};

type Bounds = MenuAnchor & { width: number; height: number };
type Measure = (callback: (bounds: Bounds) => void) => void;
type Placement = { height: number; beforeId: number | null };
type Target = {
  measure: Measure;
  cards: Map<number, Measure>;
  gap?: Measure;
  drop: DropProps['onDropTask'];
  setHover: (hovered: boolean) => void;
  bare: boolean;
  setPlaceholder: (placement: Placement | null) => void;
  scrollAt?: (point: MenuAnchor) => void;
};
const Placeholder = createContext<Placement | null>(null);
const CurrentColumn = createContext<Target | null>(null);

function measureView(view: View | null, callback: (bounds: Bounds) => void) {
  view?.measure((_x, _y, width, height, x, y) => callback({ x, y, width, height }));
}

function InsertionGap({ beforeId }: { beforeId: number | null }) {
  const target = useContext(CurrentColumn);
  const placement = useContext(Placeholder);
  const gap = useRef<View>(null);
  const dropColor = useThemeColor({}, 'info');
  const height = placement?.beforeId === beforeId ? placement.height : 0;
  useEffect(() => {
    if (!target || !height) return;
    const measure: Measure = callback => measureView(gap.current, callback);
    target.gap = measure;
    return () => { if (target.gap === measure) delete target.gap; };
  }, [target, height]);
  return height > 0 ? <View ref={gap} collapsable={false} pointerEvents="none"
    style={{ height, borderColor: dropColor, borderWidth: 2, borderStyle: 'dashed', borderRadius: 10 }} /> : null;
}

export function DropPlaceholder() {
  return <InsertionGap beforeId={null} />;
}

function measureBounds(measure: Measure) {
  return new Promise<Bounds | null>(resolve => {
    const deadline = setTimeout(() => resolve(null), 100);
    measure(bounds => {
      clearTimeout(deadline);
      resolve(bounds);
    });
  });
}

type Insertion = { beforeId: number | null; isOriginalSlot: boolean };

async function insertionAt(target: Target, point: MenuAnchor, sourceId: number, previous?: Insertion): Promise<Insertion> {
  if (target.bare) return { beforeId: null, isOriginalSlot: false };
  if (previous && !previous.isOriginalSlot && target.gap) {
    const gap = await measureBounds(target.gap);
    if (gap && point.y >= gap.y && point.y <= gap.y + gap.height) return previous;
  }
  const positions = await Promise.all([...target.cards]
    .map(async ([id, measure]) => ({ id, bounds: await measureBounds(measure) })));
  const source = positions.find(({ id }) => id === sourceId)?.bounds;
  const sourceCenter = source ? source.y + source.height / 2 : Infinity;
  let beforeId: number | null = null;
  let closest = Infinity;
  let originalBeforeId: number | null = null;
  let closestAfterSource = Infinity;
  for (const { id, bounds } of positions) {
    if (!bounds || id === sourceId) continue;
    const center = bounds.y + bounds.height / 2;
    if (center > point.y && center < closest) {
      beforeId = id;
      closest = center;
    }
    if (center > sourceCenter && center < closestAfterSource) {
      originalBeforeId = id;
      closestAfterSource = center;
    }
  }
  return { beforeId, isOriginalSlot: Boolean(source) && beforeId === originalBeforeId };
}

const targets = new Set<Target>();
let board: {
  scroll: (x: number) => void;
  measure: (callback: (bounds: Bounds) => void) => void;
  setScrollEnabled: (enabled: boolean) => void;
  offset: number;
  beginPinch: (focalX: number) => void;
  pinch: (scale: number, focalX: number) => void;
  setPinching: (active: boolean) => void;
  endPinch: () => void;
} | undefined;
const boardContact: { cancelCard?: () => void; multiTouch: boolean } = { multiTouch: false };

export function BoardPinch({ children }: { children: ReactNode }) {
  const [pinching, setPinching] = useState(false);
  const distance = useRef<number | null>(null);
  const config = useMemo(() => {
    function release() {
      distance.current = null;
      boardContact.multiTouch = false;
      setPinching(false);
      board?.setPinching(false);
      board?.endPinch();
    }

    function pinchPoints(event: SingleGestureTouchEvent) {
      const [first, second] = event.allTouches;
      if (!first || !second || event.numberOfTouches !== 2) return null;
      return {
        distance: Math.hypot(first.x - second.x, first.y - second.y),
        focalX: (first.x + second.x) / 2,
      };
    }

    return {
      runOnJS: true,
      onTouchesDown(event: SingleGestureTouchEvent) {
        const points = pinchPoints(event);
        if (!points) return;
        boardContact.multiTouch = true;
        boardContact.cancelCard?.();
        setPinching(true);
        board?.setPinching(true);
        distance.current = Math.max(1, points.distance);
        board?.beginPinch(points.focalX);
      },
      onTouchesMove(event: SingleGestureTouchEvent) {
        // Keep the original span through the native pinch activation threshold.
        const points = pinchPoints(event);
        if (points && distance.current !== null) board?.pinch(points.distance / distance.current, points.focalX);
      },
      onTouchesUp(event: SingleGestureTouchEvent) {
        if (event.numberOfTouches === 0) release();
      },
      onTouchesCancel: release,
      onFinalize: release,
    };
  }, []);
  const gesture = usePinchGesture(config);
  useEffect(() => () => { boardContact.multiTouch = false; }, []);
  return (
    <BoardPinching.Provider value={pinching}>
      <GestureDetector gesture={gesture}>
        <View collapsable={false} style={{ flex: 1 }}
          onStartShouldSetResponderCapture={event => event.nativeEvent.touches.length > 1}>
          {children}
        </View>
      </GestureDetector>
    </BoardPinching.Provider>
  );
}
const BoardPinching = createContext(false);
const VerticalScroll = createContext<((enabled: boolean) => void) | null>(null);

export function ColumnScroll({ children, scrollEnabled = true, onScroll, ...props }: ScrollViewProps) {
  const column = useContext(CurrentColumn);
  const scroll = useRef<ScrollView>(null);
  const offset = useRef(0);
  useEffect(() => {
    if (!column) return;
    column.scrollAt = point => scroll.current?.getNativeScrollRef()?.measure((_x, _y, _width, height, _pageX, y) => {
      const distance = point.y - y;
      const step = distance >= 0 && distance < 32 ? -12 : distance > height - 32 && distance <= height ? 12 : 0;
      if (step) scroll.current?.scrollTo({ y: Math.max(0, offset.current + step), animated: false });
    });
    return () => {
      delete column.scrollAt;
    };
  }, [column]);
  const [available, setAvailable] = useState(true);
  const pinching = useContext(BoardPinching);
  return (
    <ScrollView
      {...props}
      ref={scroll}
      scrollEnabled={scrollEnabled && available && !pinching}
      scrollEventThrottle={16}
      onScroll={event => {
        offset.current = event.nativeEvent.contentOffset.y;
        onScroll?.(event);
      }}
    >
      <VerticalScroll.Provider value={setAvailable}>{children}</VerticalScroll.Provider>
    </ScrollView>
  );
}

export function useBoardDragScroll(options: BoardPinchOptions) {
  const latest = useRef(options);
  useLayoutEffect(() => { latest.current = options; }, [options]);
  const start = useRef<ReturnType<typeof startBoardPinch> | null>(null);
  const pending = useRef<number | null>(null);
  const [pinching, setPinching] = useState(false);
  const scroll = useRef<ScrollView>(null);
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const controller = useRef({
    offset: 0,
    setScrollEnabled,
    setPinching,
    beginPinch: (focalX: number) => {
      start.current = startBoardPinch(latest.current.columnWidth, controller.current.offset, focalX);
    },
    pinch: (scale: number, focalX: number) => {
      const options = latest.current;
      start.current ??= startBoardPinch(options.columnWidth, controller.current.offset, focalX);
      const { width, offset } = resizeBoard(start.current, scale, focalX, options);
      pending.current = offset;
      if (width === options.columnWidth) controller.current.scroll(offset);
      else options.onColumnWidthChange(width);
    },
    endPinch: () => { start.current = null; },
    scroll: (x: number) => scroll.current?.scrollTo({ x, animated: false }),
    measure: (callback: (bounds: Bounds) => void) => scroll.current?.getNativeScrollRef()?.measure((_x, _y, width, height, x, y) => callback({ x, y, width, height })),
  });
  useEffect(() => {
    const current = controller.current;
    board = current;
    return () => { if (board === current) board = undefined; };
  }, []);
  return {
    ref: scroll,
    scrollEnabled: scrollEnabled && !pinching,
    onContentSizeChange: () => {
      if (pending.current === null) return;
      controller.current.scroll(pending.current);
      pending.current = null;
    },
    scrollEventThrottle: 16,
    onScroll: (event: { nativeEvent: { contentOffset: { x: number } } }) => {
      controller.current.offset = event.nativeEvent.contentOffset.x;
    },
  };
}

type Contact = {
  start: MenuAnchor;
  point: MenuAnchor;
  timer: ReturnType<typeof setTimeout>;
  unlock?: () => void;
  scroll?: ReturnType<typeof setInterval>;
  phase: 'tap' | 'swipe' | 'menu' | 'drag';
  cancel: () => void;
  bounds?: Bounds;
  hovered?: Target;
  insertion?: Insertion;
  measuring?: boolean;
};

function pointOf(event: GestureResponderEvent): MenuAnchor {
  return { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
}

function targetAt(point: MenuAnchor) {
  const candidates = Array.from(targets);
  return Promise.all(candidates.map(target => new Promise<Target | null>(resolve => {
    const deadline = setTimeout(() => resolve(null), 100);
    target.measure(({ x, y, width, height }) => {
      clearTimeout(deadline);
      resolve(point.x >= x && point.x <= x + width && point.y >= y && point.y <= y + height ? target : null);
    });
  }))).then(matches => {
    return matches.find(match => match?.bare) ?? matches.find((match): match is Target => Boolean(match));
  });
}

export function Draggable({ id, children, enabled, menuEnabled = enabled, onDragChange, onMenu, onOpen }: DragProps) {
  const card = useRef<View>(null);
  const sourceColumn = useContext(CurrentColumn);
  const contact = useRef<Contact | null>(null);
  const setVerticalScrollEnabled = useContext(VerticalScroll);
  const [preview, setPreview] = useState<Bounds | null>(null);
  const [isOriginalSlot, setIsOriginalSlot] = useState(false);
  const [overBareTarget, setOverBareTarget] = useState(false);
  const sourceColor = useThemeColor({}, 'placeholder');
  const dropColor = useThemeColor({}, 'info');

  useEffect(() => {
    if (!sourceColumn) return;
    sourceColumn.cards.set(id, callback => measureView(card.current, callback));
    return () => { sourceColumn.cards.delete(id); };
  }, [id, sourceColumn]);

  useEffect(() => () => {
    if (contact.current) {
      if (boardContact.cancelCard === contact.current.cancel) boardContact.cancelCard = undefined;
      clearTimeout(contact.current.timer);
      contact.current.hovered?.setPlaceholder(null);
      contact.current.hovered?.setHover(false);
      contact.current.unlock?.();
      clearInterval(contact.current.scroll);
      contact.current = null;
    }
  }, []);

  function updatePreview(gesture: Contact) {
    const bounds = gesture.bounds;
    if (!bounds || contact.current !== gesture) return;
    setPreview({ ...bounds, x: bounds.x + gesture.point.x - gesture.start.x, y: bounds.y + gesture.point.y - gesture.start.y });
  }

  function cancel() {
    finish();
  }

  function finish(point?: MenuAnchor) {
    const gesture = contact.current;
    if (!gesture) return;
    contact.current = null;
    if (boardContact.cancelCard === gesture.cancel) boardContact.cancelCard = undefined;
    clearTimeout(gesture.timer);
    gesture.unlock?.();
    clearInterval(gesture.scroll);
    if (gesture.phase === 'tap' && point) onOpen();
    if (gesture.phase !== 'drag') return;
    gesture.hovered?.setHover(false);
    setOverBareTarget(false);
    async function drop(gesture: Contact) {
      const target = point ? await targetAt(point) : undefined;
      const insertion = target && point
        ? await insertionAt(target, point, id, target === gesture.hovered ? gesture.insertion : undefined)
        : null;
      gesture.hovered?.setPlaceholder(null);
      setPreview(null);
      setIsOriginalSlot(false);
      if (target && insertion && !insertion.isOriginalSlot && targets.has(target)) target.drop(id, insertion.beforeId);
      onDragChange(null);
    }
    void drop(gesture);
  }

  return (
    <View>
      <InsertionGap beforeId={id} />
      <View ref={card} collapsable={false}
        onStartShouldSetResponderCapture={event => !boardContact.multiTouch && event.nativeEvent.touches.length === 1 && (enabled || menuEnabled)}
        onResponderGrant={event => {
          if (boardContact.multiTouch || event.nativeEvent.touches.length > 1) return;
          const start = pointOf(event);
          const gesture: Contact = {
            start, point: start, phase: 'tap', cancel,
            timer: setTimeout(() => {
              if (!menuEnabled || boardContact.multiTouch) return;
              gesture.phase = 'menu';
              gesture.unlock?.();
              gesture.unlock = undefined;
              onMenu(start);
            }, 550),
          };
          contact.current = gesture;
          boardContact.cancelCard = cancel;
          if (enabled) {
            const horizontal = board;
            horizontal?.setScrollEnabled(false);
            setVerticalScrollEnabled?.(false);
            gesture.unlock = () => {
              horizontal?.setScrollEnabled(true);
              setVerticalScrollEnabled?.(true);
            };
          }
          card.current?.measure((_x, _y, width, height, x, y) => {
            gesture.bounds = { x, y, width, height };
            if (gesture.phase === 'drag') updatePreview(gesture);
          });
        }}
        onResponderStart={event => {
          if (event.nativeEvent.touches.length > 1) cancel();
        }}
        onResponderMove={event => {
          const gesture = contact.current;
          if (!gesture) return;
          if (boardContact.multiTouch || event.nativeEvent.touches.length > 1) { cancel(); return; }
          gesture.point = pointOf(event);
          if (gesture.phase === 'tap' && Math.hypot(gesture.point.x - gesture.start.x, gesture.point.y - gesture.start.y) >= 8) {
            clearTimeout(gesture.timer);
            if (!enabled) {
              gesture.phase = 'swipe';
              return;
            }
            gesture.phase = 'drag';
            onDragChange(id);
            gesture.scroll = setInterval(() => {
              if (!gesture.measuring && gesture.bounds) {
                gesture.measuring = true;
                const point = gesture.point;
                void targetAt(point).then(async target => {
                  const insertion = target
                    ? await insertionAt(target, point, id, target === gesture.hovered ? gesture.insertion : undefined)
                    : undefined;
                  gesture.measuring = false;
                  if (contact.current !== gesture) return;
                  if (target && !targets.has(target)) return;
                  target?.scrollAt?.(point);
                  if (target === gesture.hovered && insertion?.beforeId === gesture.insertion?.beforeId &&
                      insertion?.isOriginalSlot === gesture.insertion?.isOriginalSlot) return;
                  if (target !== gesture.hovered) {
                    gesture.hovered?.setPlaceholder(null);
                    gesture.hovered?.setHover(false);
                    target?.setHover(true);
                    setOverBareTarget(target?.bare ?? false);
                  }
                  gesture.hovered = target ?? undefined;
                  gesture.insertion = insertion;
                  setIsOriginalSlot(insertion?.isOriginalSlot ?? false);
                  if (target && insertion && !target.bare) {
                    target.setPlaceholder(insertion.isOriginalSlot ? null : {
                      beforeId: insertion.beforeId,
                      height: gesture.bounds?.height ?? 0,
                    });
                  }
                });
              }
              board?.measure(({ x, width }) => {
                if (!board || contact.current !== gesture) return;
                const edge = Math.min(48, width / 5);
                const distance = gesture.point.x - x;
                const step = distance < edge ? -14 : distance > width - edge ? 14 : 0;
                if (step) board.scroll(Math.max(0, board.offset + step));
              });
            }, 32);
          }
          if (gesture.phase === 'drag') updatePreview(gesture);
        }}
        onResponderTerminationRequest={() => contact.current?.phase !== 'drag' && !(enabled && contact.current?.phase === 'tap')}
        onResponderTerminate={() => finish()}
        onResponderRelease={event => finish(boardContact.multiTouch ? undefined : pointOf(event))}
      >
        <View style={preview ? { opacity: 0 } : undefined}>{children}</View>
        {preview ? <View pointerEvents="none" style={{
          position: 'absolute', top: 0, bottom: 0, left: 0, right: 0,
          borderColor: isOriginalSlot ? dropColor : sourceColor, borderWidth: 2, borderStyle: 'dashed', borderRadius: 10,
        }} /> : null}
        {preview ? <Portal>
          <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
            style={{ position: 'absolute', left: preview.x, top: preview.y, width: preview.width, elevation: 8, borderRadius: 10, opacity: overBareTarget ? 0.45 : 1 }}>
            {children}
          </View>
        </Portal> : null}
      </View>
    </View>
  );
}

export function DropColumn({ children, onDropTask, onDropHover, bare = false, enabled = true }: DropProps) {
  const column = useRef<View>(null);
  const callback = useRef(onDropTask);
  callback.current = onDropTask;
  const hoverCallback = useRef(onDropHover);
  hoverCallback.current = onDropHover;
  const [placement, setPlaceholder] = useState<Placement | null>(null);
  const target = useRef<Target>({
    bare,
    setPlaceholder,
    setHover: hovered => hoverCallback.current?.(hovered),
    cards: new Map(),
    drop: (id, beforeId) => callback.current(id, beforeId),
    measure: listener => column.current?.measure((_x, _y, width, height, x, y) => listener({ x, y, width, height })),
  }).current;
  target.bare = bare;
  useEffect(() => {
    if (!enabled) return;
    targets.add(target);
    return () => { targets.delete(target); target.setHover(false); };
  }, [target, enabled]);
  return (
    <View ref={column} collapsable={false} style={{ flex: 1, minHeight: 0 }}>
      <CurrentColumn.Provider value={target}>
        <Placeholder.Provider value={placement}>{children}</Placeholder.Provider>
      </CurrentColumn.Provider>
    </View>
  );
}
