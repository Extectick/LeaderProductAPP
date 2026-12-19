import type { ReactNode } from 'react';

export type MenuAnchor = { x: number; y: number };
export type DragProps = {
  id: number;
  children: ReactNode;
  enabled: boolean;
  onDragChange: (id: number | null) => void;
  onMenu: (anchor: MenuAnchor) => void;
};

export function Draggable({ children }: DragProps) {
  return <>{children}</>;
}

export function DropColumn({ children }: { bare?: boolean; onDropTask: (id: number) => void; children: ReactNode }) {
  return <>{children}</>;
}
