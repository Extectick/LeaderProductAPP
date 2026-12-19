import { useEffect, useRef, type ReactNode } from 'react';
import { useThemeColor } from '@/hooks/useThemeColor';

import type { DragProps } from './KanbanDrag';

const dragType = 'application/x-lp-kanban-task';

export function Draggable({ id, children, enabled, onDragChange, onMenu }: DragProps) {
  return (
    <div draggable={enabled}
      onContextMenu={(event) => {
        event.preventDefault();
        onMenu({ x: event.clientX, y: event.clientY });
      }}
      onKeyDown={(event) => {
        if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
        event.preventDefault();
        const rect = event.currentTarget.getBoundingClientRect();
        onMenu({ x: rect.left + 12, y: rect.top + 12 });
      }}
      onDragStart={(event) => {
        if (!enabled) {
          event.preventDefault();
          return;
        }
        const { dataTransfer, currentTarget } = event;
        dataTransfer.setData(dragType, String(id));
        dataTransfer.effectAllowed = 'move';
        const rect = currentTarget.getBoundingClientRect();
        const preview = currentTarget.cloneNode(true) as HTMLDivElement;
        preview.setAttribute('aria-hidden', 'true');
        Object.assign(preview.style, {
          position: 'fixed', top: '0', left: '-10000px', width: `${rect.width}px`,
          borderRadius: '10px', boxShadow: '0 10px 28px rgba(15,23,42,.28)', pointerEvents: 'none',
        });
        document.body.append(preview);
        dataTransfer.setDragImage(preview, event.clientX - rect.left, event.clientY - rect.top);
        requestAnimationFrame(() => preview.remove());
        onDragChange(id);
      }}
      onDragEnd={() => onDragChange(null)}>
      {children}
    </div>
  );
}

export function DropColumn({ children, onDropTask, bare }: { bare?: boolean; onDropTask: (id: number) => void; children: ReactNode }) {
  const column = useRef<HTMLDivElement>(null);
  const depth = useRef(0);
  const tint = useThemeColor({}, 'tint');
  useEffect(() => {
    function reset() {
      depth.current = 0;
      if (column.current) { column.current.style.boxShadow = ''; column.current.style.filter = ''; }
    }
    document.addEventListener('dragend', reset);
    document.addEventListener('drop', reset);
    return () => {
      document.removeEventListener('dragend', reset);
      document.removeEventListener('drop', reset);
    };
  }, []);

  return (
    <div
      ref={column}
      style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}
      onDragEnter={(event) => {
        if (!event.dataTransfer.types.includes(dragType)) return;
        event.preventDefault();
        if (depth.current++ === 0) {
          if (bare) event.currentTarget.style.filter = 'drop-shadow(0 2px 6px currentColor)';
          else event.currentTarget.style.boxShadow = `inset 0 0 0 2px ${tint}`;
        }
      }}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes(dragType)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
      }}
      onDragLeave={() => {
        if (depth.current > 0 && --depth.current === 0 && column.current) {
          column.current.style.boxShadow = '';
          column.current.style.filter = '';
        }
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.types.includes(dragType)) return;
        event.preventDefault();
        const id = Number(event.dataTransfer.getData(dragType));
        if (Number.isSafeInteger(id) && id > 0) onDropTask(id);
      }}
    >
      {children}
    </div>
  );
}
