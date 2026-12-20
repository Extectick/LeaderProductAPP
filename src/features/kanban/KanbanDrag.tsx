import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { View, type GestureResponderEvent, ScrollView, type ScrollViewProps } from 'react-native';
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
  onDropTask: (id: number) => void;
  children: ReactNode;
};

type Bounds = MenuAnchor & { width: number; height: number };
type Target = { measure: (callback: (bounds: Bounds) => void) => void; drop: (id: number) => void; bare: boolean; setPlaceholder: (height: number) => void; scrollAt?: (point: MenuAnchor) => void; scrollToTop?: () => void };
const PlaceholderHeight = createContext(0);
const CurrentColumn = createContext<Target | null>(null);

export function DropPlaceholder() {
  const height = useContext(PlaceholderHeight);
  const tint = useThemeColor({}, 'tint');
  return height > 0 ? <View pointerEvents="none" style={{ height, borderColor: tint, borderWidth: 2, borderStyle: 'dashed', borderRadius: 10 }} /> : null;
}

const targets = new Set<Target>();
let board: {
  scroll: (x: number) => void;
  measure: (callback: (bounds: Bounds) => void) => void;
  setScrollEnabled: (enabled: boolean) => void;
  offset: number;
} | undefined;
const VerticalScroll = createContext<((enabled: boolean) => void) | null>(null);

export function ColumnScroll({ children, scrollEnabled = true, onScroll, ...props }: ScrollViewProps) {
  const column = useContext(CurrentColumn);
  const scroll = useRef<ScrollView>(null);
  const offset = useRef(0);
  useEffect(() => {
    if (!column) return;
    column.scrollToTop = () => scroll.current?.scrollTo({ y: 0, animated: false });
    column.scrollAt = point => scroll.current?.getNativeScrollRef()?.measure((_x, _y, _width, height, _pageX, y) => {
      const distance = point.y - y;
      const step = distance >= 0 && distance < 32 ? -12 : distance > height - 32 && distance <= height ? 12 : 0;
      if (step) scroll.current?.scrollTo({ y: Math.max(0, offset.current + step), animated: false });
    });
    return () => {
      delete column.scrollAt;
      delete column.scrollToTop;
    };
  }, [column]);
  const [available, setAvailable] = useState(true);
  return (
    <ScrollView
      {...props}
      ref={scroll}
      scrollEnabled={scrollEnabled && available}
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

export function useBoardDragScroll() {
  const scroll = useRef<ScrollView>(null);
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const controller = useRef({
    offset: 0,
    setScrollEnabled,
    scroll: (x: number) => scroll.current?.scrollTo({ x, animated: false }),
    measure: (callback: (bounds: Bounds) => void) => scroll.current?.getNativeScrollRef()?.measure((_x, _y, width, height, x, y) => callback({ x, y, width, height })),
  });
  useEffect(() => {
    board = controller.current;
    return () => { if (board === controller.current) board = undefined; };
  }, []);
  return {
    ref: scroll,
    scrollEnabled,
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
  bounds?: Bounds;
  hovered?: Target;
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
    return matches.find(match => match?.bare) ?? matches.find(Boolean);
  });
}

export function Draggable({ id, children, enabled, menuEnabled = enabled, onDragChange, onMenu, onOpen }: DragProps) {
  const card = useRef<View>(null);
  const sourceColumn = useContext(CurrentColumn);
  const contact = useRef<Contact | null>(null);
  const setVerticalScrollEnabled = useContext(VerticalScroll);
  const [preview, setPreview] = useState<Bounds | null>(null);
  const tint = useThemeColor({}, 'tint');

  useEffect(() => () => {
    if (contact.current) {
      clearTimeout(contact.current.timer);
      contact.current.hovered?.setPlaceholder(0);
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

  function finish(point?: MenuAnchor) {
    const gesture = contact.current;
    if (!gesture) return;
    contact.current = null;
    clearTimeout(gesture.timer);
    gesture.hovered?.setPlaceholder(0);
    gesture.unlock?.();
    clearInterval(gesture.scroll);
    if (gesture.phase === 'tap' && point) onOpen();
    if (gesture.phase !== 'drag') return;
    if (!point) {
      setPreview(null);
      onDragChange(null);
      return;
    }
    void targetAt(point).then(target => {
      if (target && targets.has(target)) {
        if (target !== sourceColumn) target.scrollToTop?.();
        target.drop(id);
      }
      setPreview(null);
      onDragChange(null);
    });
  }

  return (
    <View ref={card} collapsable={false}
      onStartShouldSetResponderCapture={() => enabled || menuEnabled}
      onResponderGrant={event => {
        const start = pointOf(event);
        const gesture: Contact = {
          start, point: start, phase: 'tap',
          timer: setTimeout(() => {
            if (!menuEnabled) return;
            gesture.phase = 'menu';
            gesture.unlock?.();
            gesture.unlock = undefined;
            onMenu(start);
          }, 550),
        };
        contact.current = gesture;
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
      onResponderMove={event => {
        const gesture = contact.current;
        if (!gesture) return;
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
              void targetAt(gesture.point).then(target => {
                gesture.measuring = false;
                if (contact.current !== gesture) return;
                const hovered = target && target !== sourceColumn ? target : undefined;
                if (hovered === gesture.hovered) {
                  target?.scrollAt?.(gesture.point);
                  return;
                }
                gesture.hovered?.setPlaceholder(0);
                gesture.hovered = hovered;
                hovered?.setPlaceholder(gesture.bounds?.height ?? 0);
                hovered?.scrollToTop?.();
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
      onResponderRelease={event => finish(pointOf(event))}
    >
      <View style={preview ? { opacity: 0 } : undefined}>{children}</View>
      {preview ? <View pointerEvents="none" style={{
        position: 'absolute', top: 0, bottom: 0, left: 0, right: 0,
        borderColor: tint, borderWidth: 2, borderStyle: 'dashed', borderRadius: 10,
      }} /> : null}
      {preview ? <Portal>
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
          style={{ position: 'absolute', left: preview.x, top: preview.y, width: preview.width, elevation: 8, borderRadius: 10 }}>
          {children}
        </View>
      </Portal> : null}
    </View>
  );
}

export function DropColumn({ children, onDropTask, bare = false, enabled = true }: DropProps) {
  const column = useRef<View>(null);
  const callback = useRef(onDropTask);
  callback.current = onDropTask;
  const [height, setPlaceholder] = useState(0);
  const target = useRef<Target>({
    bare,
    setPlaceholder,
    drop: id => callback.current(id),
    measure: listener => column.current?.measure((_x, _y, width, height, x, y) => listener({ x, y, width, height })),
  }).current;
  target.bare = bare;
  useEffect(() => {
    if (!enabled) return;
    targets.add(target);
    return () => { targets.delete(target); };
  }, [target, enabled]);
  return (
    <View ref={column} collapsable={false} style={{ flex: 1, minHeight: 0 }}>
      <CurrentColumn.Provider value={target}>
        <PlaceholderHeight.Provider value={height}>{children}</PlaceholderHeight.Provider>
      </CurrentColumn.Provider>
    </View>
  );
}
