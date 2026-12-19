import { useEffect, useRef, type ReactNode } from 'react';
import { useThemeColor } from '@/hooks/useThemeColor';

import type { DragProps } from './KanbanDrag';

const dragType = 'application/x-lp-kanban-task';

export function Draggable({ id, children, enabled, onDragChange, onMenu }: DragProps) {
  const tint = useThemeColor({}, 'tint');
  const cleanup = useRef<(() => void) | null>(null);
  useEffect(() => () => cleanup.current?.(), []);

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
        preview.inert = true;
        const offsetX = event.clientX - rect.left;
        const offsetY = event.clientY - rect.top;
        Object.assign(preview.style, {
          position: 'fixed', top: '0', left: '0', width: `${rect.width}px`, zIndex: '2147483647',
          borderRadius: '10px', boxShadow: '0 10px 28px rgba(15,23,42,.28)', pointerEvents: 'none',
        });
        const movePreview = (position: DragEvent) => {
          preview.style.transform = `translate3d(${position.clientX - offsetX}px, ${position.clientY - offsetY}px, 0)`;
        };
        movePreview(event.nativeEvent);
        document.body.append(preview);

        // Render a live preview in the page instead of the browser's translucent drag image.
        const blank = document.createElement('canvas');
        blank.width = blank.height = 1;
        blank.setAttribute('aria-hidden', 'true');
        Object.assign(blank.style, { position: 'fixed', top: '0', left: '-10000px' });
        document.body.append(blank);
        dataTransfer.setDragImage(blank, 0, 0);

        const contents = currentTarget.firstElementChild as HTMLElement;
        currentTarget.style.setProperty('outline', `2px dashed ${tint}`, 'important');
        currentTarget.style.outlineOffset = '-2px';
        currentTarget.style.borderRadius = '10px';
        contents.style.visibility = 'hidden';

        function finish() {
          clear();
          onDragChange(null);
        }
        function clear() {
          preview.remove();
          blank.remove();
          currentTarget.style.removeProperty('outline');
          currentTarget.style.outlineOffset = '';
          currentTarget.style.borderRadius = '';
          contents.style.visibility = '';
          document.removeEventListener('dragover', movePreview, true);
          document.removeEventListener('drop', finish);
          document.removeEventListener('dragend', finish, true);
          window.removeEventListener('blur', finish);
          cleanup.current = null;
        }
        cleanup.current = clear;
        document.addEventListener('dragover', movePreview, true);
        document.addEventListener('drop', finish);
        document.addEventListener('dragend', finish, true);
        window.addEventListener('blur', finish);
        onDragChange(id);
      }}>
      <div>{children}</div>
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
