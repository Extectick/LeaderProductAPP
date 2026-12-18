import { useEffect, useRef, type ReactNode } from 'react';
import { useThemeColor } from '@/hooks/useThemeColor';

const dragType = 'application/x-lp-kanban-task';

export function Draggable({ id, children, onDragChange }: { id: number; children: ReactNode; onDragChange: (dragging: boolean) => void }) {
  return (
    <div draggable onDragStart={({ dataTransfer }) => {
      dataTransfer.setData(dragType, String(id));
      dataTransfer.effectAllowed = 'move';
      onDragChange(true);
    }} onDragEnd={() => onDragChange(false)}>
      {children}
    </div>
  );
}

export function DropColumn({ children, onDropTask }: { onDropTask: (id: number) => void; children: ReactNode }) {
  const column = useRef<HTMLDivElement>(null);
  const depth = useRef(0);
  const tint = useThemeColor({}, 'tint');
  useEffect(() => {
    function reset() {
      depth.current = 0;
      if (column.current) column.current.style.boxShadow = '';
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
      style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, borderRadius: 14 }}
      onDragEnter={(event) => {
        if (!event.dataTransfer.types.includes(dragType)) return;
        event.preventDefault();
        if (depth.current++ === 0) event.currentTarget.style.boxShadow = `inset 0 0 0 2px ${tint}`;
      }}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes(dragType)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
      }}
      onDragLeave={() => {
        if (depth.current > 0 && --depth.current === 0 && column.current) column.current.style.boxShadow = '';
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
