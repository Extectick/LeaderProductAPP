import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import type { ScrollView } from 'react-native';
import { resizeBoard, startBoardPinch, type BoardPinchOptions } from './boardPinch';
import { flushSync } from 'react-dom';
import { useThemeColor } from '@/hooks/useThemeColor';

import type { DragProps, DropProps, MenuAnchor } from './KanbanDrag';

export { ScrollView as ColumnScroll } from 'react-native';

const dragType = 'application/x-lp-kanban-task';

type DropTarget = {
  drop: DropProps['onDropTask'];
  setHover?: (hovered: boolean) => void;
  bare: boolean;
};

const touchTargets = new WeakMap<HTMLElement, DropTarget>();

function targetAt({ x, y }: MenuAnchor) {
  for (let element = document.elementFromPoint(x, y); element; element = element.parentElement) {
    if (element instanceof HTMLElement && touchTargets.has(element)) return element;
  }
  return null;
}

export function DropPlaceholder() {
  return <div data-kanban-drop-end="" aria-hidden="true" style={{ display: 'none', flexShrink: 0 }} />;
}

type PinchController = {
  update: (scale: number, focalX: number, initialFocalX: number) => void;
  finish: () => void;
};

const BoardTouch = createContext<{
  isBlocked: () => boolean;
  register: (cancel: () => void) => void;
  unregister: (cancel: () => void) => void;
} | null>(null);
let pinchController: PinchController | undefined;

export function useBoardDragScroll(options: BoardPinchOptions) {
  const ref = useRef<ScrollView>(null);
  const latest = useRef(options);
  useLayoutEffect(() => { latest.current = options; }, [options]);
  const pending = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (pending.current === null) return;
    ref.current?.scrollTo({ x: pending.current, animated: false });
    pending.current = null;
  }, [options.columnWidth]);
  useEffect(() => {
    let start: ReturnType<typeof startBoardPinch> | null = null;
    const controller = {
      update(scale: number, focalX: number, initialFocalX: number) {
        const viewport = ref.current?.getScrollableNode() as unknown as HTMLElement | null;
        if (!viewport) return;
        const options = latest.current;
        const left = viewport.getBoundingClientRect().left;
        start ??= startBoardPinch(options.columnWidth, viewport.scrollLeft, initialFocalX - left);
        const { width, offset } = resizeBoard(start, scale, focalX - left, options);
        if (width === options.columnWidth) viewport.scrollLeft = offset;
        else {
          pending.current = offset;
          options.onColumnWidthChange(width);
        }
      },
      finish() { start = null; },
    };
    pinchController = controller;
    return () => { if (pinchController === controller) pinchController = undefined; };
  }, []);
  return { ref };
}

function twoTouches(points: Map<number, MenuAnchor>) {
  const [first, second] = points.values();
  if (!first || !second) return null;
  return { distance: Math.hypot(first.x - second.x, first.y - second.y), focalX: (first.x + second.x) / 2 };
}

export function BoardPinch({ children }: { children: ReactNode }) {
  const blocked = useRef(false);
  const cancelCard = useRef<(() => void) | null>(null);
  const touch = useMemo(() => ({
    isBlocked: () => blocked.current,
    register: (cancel: () => void) => { cancelCard.current = cancel; },
    unregister: (cancel: () => void) => {
      if (cancelCard.current === cancel) cancelCard.current = null;
    },
  }), []);
  const points = useRef(new Map<number, MenuAnchor>());
  const origin = useRef<ReturnType<typeof twoTouches>>(null);
  const pan = useRef<{
    scroll: ReturnType<typeof scrollParents>;
    start: MenuAnchor;
    axis?: 'horizontal' | 'vertical';
  } | null>(null);
  const suppressClick = useRef(false);

  function finish(event: ReactPointerEvent<HTMLDivElement>) {
    if (!points.current.delete(event.pointerId)) return;
    if (points.current.size < 2) {
      origin.current = null;
      pinchController?.finish();
    }
    if (points.current.size === 0) {
      blocked.current = false;
      pan.current = null;
    }
  }

  return (
    <BoardTouch.Provider value={touch}>
      <div data-kanban-pinch="" style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, minWidth: 0, touchAction: 'none' }}
        onPointerDownCapture={event => {
          if (event.pointerType !== 'touch') { suppressClick.current = false; return; }
          const point = { x: event.clientX, y: event.clientY };
          points.current.set(event.pointerId, point);
          if (points.current.size === 1 && !blocked.current) {
            suppressClick.current = false;
            const target = event.target as Element;
            if (!target.closest('[data-kanban-touch-card]')) {
              pan.current = { scroll: scrollParents(target as HTMLElement), start: point };
            }
            return;
          }
          blocked.current = true;
          suppressClick.current = true;
          pan.current = null;
          cancelCard.current?.();
          origin.current ??= twoTouches(points.current);
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMoveCapture={event => {
          const previous = points.current.get(event.pointerId);
          if (!previous) return;
          const point = { x: event.clientX, y: event.clientY };
          points.current.set(event.pointerId, point);
          const initial = origin.current;
          const current = twoTouches(points.current);
          if (initial && current) {
            pinchController?.update(current.distance / Math.max(1, initial.distance), current.focalX, initial.focalX);
          }
          const gesture = pan.current;
          if (!gesture) return;
          const dx = point.x - gesture.start.x;
          const dy = point.y - gesture.start.y;
          if (!gesture.axis) {
            if (Math.hypot(dx, dy) < 8) return;
            gesture.axis = Math.abs(dx) > Math.abs(dy) ? 'horizontal' : 'vertical';
            event.currentTarget.setPointerCapture(event.pointerId);
            suppressClick.current = true;
          }
          const scroll = gesture.scroll[gesture.axis];
          if (!scroll) return;
          if (gesture.axis === 'horizontal') scroll.scrollLeft += previous.x - point.x;
          else scroll.scrollTop += previous.y - point.y;
        }}
        onPointerUpCapture={finish}
        onPointerCancelCapture={finish}
        onClickCapture={event => {
          if (!suppressClick.current || event.detail === 0) return;
          event.preventDefault();
          event.stopPropagation();
        }}
        onContextMenuCapture={event => {
          if (!suppressClick.current) return;
          event.preventDefault();
          event.stopPropagation();
        }}
      >
        <style>{'[data-kanban-pinch] div { touch-action: none; }'}</style>
        {children}
      </div>
    </BoardTouch.Provider>
  );
}

function scrollParents(element: HTMLElement) {
  let horizontal: HTMLElement | undefined;
  let vertical: HTMLElement | undefined;
  for (let parent: HTMLElement | null = element; parent; parent = parent.parentElement) {
    const style = getComputedStyle(parent);
    if (!horizontal && /auto|scroll/.test(style.overflowX) && parent.scrollWidth > parent.clientWidth) horizontal = parent;
    if (!vertical && /auto|scroll/.test(style.overflowY) && parent.scrollHeight > parent.clientHeight) vertical = parent;
  }
  return { horizontal, vertical };
}

let desktopDrag: { preview: ReturnType<typeof makePreview>; finish: () => void } | null = null;

function makePreview(source: HTMLDivElement, point: MenuAnchor, sourceColor: string, dropColor: string) {
  const rect = source.getBoundingClientRect();
  const preview = source.cloneNode(true) as HTMLDivElement;
  const contents = source.firstElementChild as HTMLElement;
  const placeholder = document.createElement('div');
  placeholder.dataset.kanbanDropPlaceholder = '';
  placeholder.setAttribute('aria-hidden', 'true');
  Object.assign(placeholder.style, {
    height: `${rect.height}px`, borderRadius: '10px', flexShrink: '0',
    border: `2px dashed ${dropColor}`, boxSizing: 'border-box', pointerEvents: 'none',
  });
  let placement: { target: HTMLElement; beforeId: number | null; isOriginalSlot: boolean } | null = null;
  preview.setAttribute('aria-hidden', 'true');
  preview.inert = true;
  preview.dataset.kanbanDragPreview = '';
  Object.assign(preview.style, {
    position: 'fixed', top: '0', left: '0', width: `${rect.width}px`, zIndex: '2147483647',
    borderRadius: '10px', boxShadow: '0 10px 28px rgba(15,23,42,.28)', pointerEvents: 'none',
    transition: 'opacity 120ms ease-out',
  });
  const move = ({ x, y }: MenuAnchor) => {
    preview.style.transform = `translate3d(${x - point.x + rect.left}px, ${y - point.y + rect.top}px, 0)`;
  };
  move(point);
  document.body.append(preview);
  const setSourceColor = (color: string) => source.style.setProperty('outline', `2px dashed ${color}`, 'important');
  setSourceColor(sourceColor);
  source.style.outlineOffset = '-2px';
  source.style.borderRadius = '10px';
  contents.style.visibility = 'hidden';

  let hovered: DropTarget | undefined;

  function updateHover(target?: DropTarget) {
    if (hovered === target) return;
    hovered?.setHover?.(false);
    hovered = target;
    hovered?.setHover?.(true);
    preview.style.opacity = hovered?.bare ? '0.45' : '';
  }

  function hover(point: MenuAnchor) {
    const target = targetAt(point);
    updateHover(target ? touchTargets.get(target) : undefined);
    if (target && placement?.target === target && placeholder.isConnected) {
      const gap = placeholder.getBoundingClientRect();
      if (point.y >= gap.top && point.y <= gap.bottom) return placement;
    }
    const end = target?.querySelector<HTMLElement>('[data-kanban-drop-end]');
    if (!target || !end) {
      setSourceColor(sourceColor);
      placeholder.remove();
      placement = target ? { target, beforeId: null, isOriginalSlot: false } : null;
      return placement;
    }
    const cards = Array.from(end.parentElement!.children).filter(
      (card): card is HTMLElement => card instanceof HTMLElement && card.dataset.kanbanCard != null,
    );
    const next = cards.find(card => {
      if (card === source) return false;
      const bounds = card.getBoundingClientRect();
      return point.y < bounds.top + bounds.height / 2;
    });
    const beforeId = next ? Number(next.dataset.kanbanCard) : null;
    const sourceIndex = cards.indexOf(source);
    const isOriginalSlot = sourceIndex >= 0 && next === cards[sourceIndex + 1];
    setSourceColor(isOriginalSlot ? dropColor : sourceColor);
    if (isOriginalSlot) placeholder.remove();
    else if (target !== placement?.target || beforeId !== placement.beforeId || placement.isOriginalSlot) {
      (next ?? end).before(placeholder);
    }
    placement = { target, beforeId, isOriginalSlot };
    return placement;
  }

  return {
    move,
    hover,
    clear: () => {
      updateHover();
      preview.remove();
      placeholder.remove();
      source.style.removeProperty('outline');
      source.style.outlineOffset = '';
      source.style.borderRadius = '';
      contents.style.visibility = '';
    },
  };
}

type TouchContact = {
  id: number;
  cancel: () => void;
  start: MenuAnchor;
  point: MenuAnchor;
  timer: ReturnType<typeof setTimeout>;
  autoScroll?: ReturnType<typeof setInterval>;
  phase: 'tap' | 'scrollX' | 'scrollY' | 'menu' | 'drag';
  preview?: ReturnType<typeof makePreview>;
  scroll: ReturnType<typeof scrollParents>;
};

export function Draggable({ id, children, enabled, menuEnabled = enabled, onDragChange, onMenu, onOpen }: DragProps) {
  const sourceColor = useThemeColor({}, 'placeholder');
  const dropColor = useThemeColor({}, 'info');
  const cleanup = useRef<(() => void) | null>(null);
  const contact = useRef<TouchContact | null>(null);
  const suppressClick = useRef(false);
  const boardTouch = useContext(BoardTouch);
  useEffect(() => () => {
    cleanup.current?.();
    if (contact.current) {
      boardTouch?.unregister(contact.current.cancel);
      clearTimeout(contact.current.timer);
      clearInterval(contact.current.autoScroll);
      contact.current.preview?.clear();
    }
  }, [boardTouch]);

  function cancelTouch() {
    endTouch();
  }

  function finishTouch(event: ReactPointerEvent<HTMLDivElement>, released: boolean) {
    if (contact.current?.id !== event.pointerId) return;
    endTouch(released && !boardTouch?.isBlocked() ? { x: event.clientX, y: event.clientY } : undefined);
  }

  function endTouch(point?: MenuAnchor) {
    const gesture = contact.current;
    if (!gesture) return;
    boardTouch?.unregister(gesture.cancel);
    contact.current = null;
    clearTimeout(gesture.timer);
    clearInterval(gesture.autoScroll);
    if (gesture.phase === 'tap' && point) onOpen();
    if (gesture.phase !== 'drag') return;
    const placement = point ? gesture.preview?.hover(point) : null;
    gesture.preview?.clear();
    if (!point) { onDragChange(null); return; }
    flushSync(() => {
      if (placement && !placement.isOriginalSlot) touchTargets.get(placement.target)?.drop(id, placement.beforeId);
      onDragChange(null);
    });
  }

  return (
    <div data-kanban-card={id} data-kanban-touch-card={enabled || menuEnabled ? "" : undefined} draggable={enabled} style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', touchAction: boardTouch || enabled ? 'none' : menuEnabled ? 'pan-y' : undefined }}
      onClickCapture={event => {
        if (!suppressClick.current || event.detail === 0) return;
        suppressClick.current = false;
        event.preventDefault();
        event.stopPropagation();
      }}
      onPointerDown={event => {
        if (event.pointerType === 'mouse') { suppressClick.current = false; return; }
        if ((!enabled && !menuEnabled) || boardTouch?.isBlocked() || !event.isPrimary || contact.current) return;
        const start = { x: event.clientX, y: event.clientY };
        const gesture: TouchContact = {
          id: event.pointerId, start, point: start, phase: 'tap', cancel: cancelTouch,
          scroll: scrollParents(event.currentTarget),
          timer: setTimeout(() => {
            if (!menuEnabled) return;
            gesture.phase = 'menu';
            onMenu(start);
          }, 550),
        };
        contact.current = gesture;
        boardTouch?.register(cancelTouch);
        suppressClick.current = true;
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        const gesture = contact.current;
        if (!gesture || event.pointerId !== gesture.id) return;
        let previous = gesture.point;
        gesture.point = { x: event.clientX, y: event.clientY };
        const dx = gesture.point.x - gesture.start.x;
        const dy = gesture.point.y - gesture.start.y;
        if (gesture.phase === 'tap' && Math.hypot(dx, dy) >= 8) {
          clearTimeout(gesture.timer);
          if (!enabled) {
            gesture.phase = Math.abs(dx) > Math.abs(dy) && gesture.scroll.horizontal ? 'scrollX' : 'scrollY';
            previous = gesture.start;
          } else {
            gesture.phase = 'drag';
            gesture.preview = makePreview(event.currentTarget, gesture.start, sourceColor, dropColor);
            onDragChange(id);
            const horizontal = gesture.scroll.horizontal;
            gesture.autoScroll = setInterval(() => {
              gesture.preview?.hover(gesture.point);
              if (horizontal) {
                const rect = horizontal.getBoundingClientRect();
                if (gesture.point.x < rect.left + 38) horizontal.scrollLeft -= 12;
                else if (gesture.point.x > rect.right - 38) horizontal.scrollLeft += 12;
              }
              const hovered = document.elementFromPoint(gesture.point.x, gesture.point.y);
              if (hovered instanceof HTMLElement) {
                const vertical = scrollParents(hovered).vertical;
                if (!vertical) return;
                const rect = vertical.getBoundingClientRect();
                if (gesture.point.y < rect.top + 32) vertical.scrollTop -= 12;
                else if (gesture.point.y > rect.bottom - 32) vertical.scrollTop += 12;
              }
            }, 24);
          }
        }
        if (gesture.phase === 'scrollX' && gesture.scroll.horizontal) gesture.scroll.horizontal.scrollLeft += previous.x - gesture.point.x;
        if (gesture.phase === 'scrollY' && gesture.scroll.vertical) gesture.scroll.vertical.scrollTop += previous.y - gesture.point.y;
        gesture.preview?.move(gesture.point);
        gesture.preview?.hover(gesture.point);
      }}
      onPointerUp={event => finishTouch(event, true)}
      onPointerCancel={event => finishTouch(event, false)}
      onLostPointerCapture={event => finishTouch(event, false)}
      onContextMenu={(event) => {
        event.preventDefault();
        if (menuEnabled && !contact.current && !suppressClick.current) onMenu({ x: event.clientX, y: event.clientY });
      }}
      onKeyDown={(event) => {
        if (!menuEnabled) return;
        if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
        event.preventDefault();
        const rect = event.currentTarget.getBoundingClientRect();
        onMenu({ x: rect.left + 12, y: rect.top + 12 });
      }}
      onDragStart={(event) => {
        if (!enabled || contact.current) {
          event.preventDefault();
          return;
        }
        const { dataTransfer, currentTarget } = event;
        dataTransfer.setData(dragType, String(id));
        dataTransfer.effectAllowed = 'move';
        const preview = makePreview(currentTarget, { x: event.clientX, y: event.clientY }, sourceColor, dropColor);
        const movePreview = (position: DragEvent) => {
          const point = { x: position.clientX, y: position.clientY };
          preview.move(point);
          preview.hover(point);
        };
        const leaveViewport = (position: DragEvent) => {
          if (position.relatedTarget || (position.clientX > 0 && position.clientY > 0 &&
              position.clientX < window.innerWidth && position.clientY < window.innerHeight)) return;
          preview.hover({ x: -1, y: -1 });
        };

        // Render a live preview in the page instead of the browser's translucent drag image.
        const blank = document.createElement('canvas');
        blank.width = blank.height = 1;
        blank.setAttribute('aria-hidden', 'true');
        Object.assign(blank.style, { position: 'fixed', top: '0', left: '-10000px' });
        document.body.append(blank);
        dataTransfer.setDragImage(blank, 0, 0);

        function finish() {
          clear();
          onDragChange(null);
        }
        function finishAfterDrop() {
          requestAnimationFrame(() => {
            if (cleanup.current === clear) finish();
          });
        }
        function clear() {
          preview.clear();
          blank.remove();
          document.removeEventListener('dragover', movePreview, true);
          document.removeEventListener('dragleave', leaveViewport, true);
          document.removeEventListener('drop', finishAfterDrop, true);
          document.removeEventListener('dragend', finish, true);
          window.removeEventListener('blur', finish);
          if (desktopDrag?.preview === preview) desktopDrag = null;
          cleanup.current = null;
        }
        desktopDrag = { preview, finish };
        cleanup.current = clear;
        document.addEventListener('dragover', movePreview, true);
        document.addEventListener('dragleave', leaveViewport, true);
        document.addEventListener('drop', finishAfterDrop, true);
        document.addEventListener('dragend', finish, true);
        window.addEventListener('blur', finish);
        onDragChange(id);
      }}>
      <div>{children}</div>
    </div>
  );
}

export function DropColumn({ children, onDropTask, onDropHover, bare = false, enabled = true }: DropProps) {
  const column = useRef<HTMLDivElement>(null);
  const callback = useRef(onDropTask);
  callback.current = onDropTask;
  const hoverCallback = useRef(onDropHover);
  hoverCallback.current = onDropHover;
  useEffect(() => {
    if (!enabled || !column.current) return;
    const element = column.current;
    touchTargets.set(element, {
      drop: (id, beforeId) => callback.current(id, beforeId),
      setHover: hovered => hoverCallback.current?.(hovered),
      bare,
    });
    return () => {
      touchTargets.delete(element);
      hoverCallback.current?.(false);
    };
  }, [bare, enabled]);
  return (
    <div
      ref={column}
      style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, minWidth: 0 }}
      onDragOver={(event) => {
        if (!enabled || !event.dataTransfer.types.includes(dragType)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
      }}
      onDrop={(event) => {
        if (!enabled || !event.dataTransfer.types.includes(dragType)) return;
        event.preventDefault();
        const id = Number(event.dataTransfer.getData(dragType));
        event.stopPropagation();
        const placement = desktopDrag?.preview.hover({ x: event.clientX, y: event.clientY });
        const finish = desktopDrag?.finish;
        flushSync(() => {
          if (Number.isSafeInteger(id) && id > 0 && !placement?.isOriginalSlot) onDropTask(id, placement?.beforeId ?? null);
          finish?.();
        });
      }}
    >
      {children}
    </div>
  );
}
