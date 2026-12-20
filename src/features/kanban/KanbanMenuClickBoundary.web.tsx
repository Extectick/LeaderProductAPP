import { useRef, type ReactNode } from 'react';

function pressTarget(target: EventTarget) {
  return target instanceof Element ? target.closest('button, [role="button"]') ?? target : target;
}

export function KanbanMenuClickBoundary({ children }: { children: ReactNode }) {
  const pointerTarget = useRef<EventTarget | null>(null);
  return (
    <div style={{ display: 'flex', flex: 1, flexDirection: 'column', minHeight: 0 }}
      onPointerDownCapture={event => { pointerTarget.current = pressTarget(event.target); }}
      onPointerCancelCapture={() => { pointerTarget.current = null; }}
      onClickCapture={event => {
        const startedOnTarget = pointerTarget.current === pressTarget(event.target);
        pointerTarget.current = null;
        // The browser can retarget the click from a completed long press to the new menu.
        const pointerType = (event.nativeEvent as PointerEvent).pointerType;
        if (startedOnTarget || (event.detail === 0 && !pointerType)) return;
        event.preventDefault();
        event.stopPropagation();
      }}>
      {children}
    </div>
  );
}
