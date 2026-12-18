import { useState, type ReactNode } from 'react';
import { useThemeColor } from '@/hooks/useThemeColor';

const dragType = 'application/x-lp-kanban-task';

export function Draggable({ id, children }: { id: number; children: ReactNode }) {
  return (
    <div draggable onDragStart={({ dataTransfer }) => {
      dataTransfer.setData(dragType, String(id));
      dataTransfer.effectAllowed = 'move';
    }}>
      {children}
    </div>
  );
}

export function DropColumn({ children, onDropTask }: { onDropTask: (id: number) => void; children: ReactNode }) {
  const [over, setOver] = useState(false);
  const tint = useThemeColor({}, 'tint');
  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, outline: over ? `2px solid ${tint}` : undefined, borderRadius: 14 }}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes(dragType)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        setOver(true);
      }}
      onDragLeave={(event) => {
        if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setOver(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        const id = Number(event.dataTransfer.getData(dragType));
        if (Number.isSafeInteger(id) && id > 0) onDropTask(id);
      }}
    >
      {children}
    </div>
  );
}
