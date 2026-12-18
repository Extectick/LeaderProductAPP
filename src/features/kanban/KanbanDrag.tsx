import type { ReactNode } from 'react';

export function Draggable({ children }: { id: number; children: ReactNode }) {
  return <>{children}</>;
}

export function DropColumn({ children }: { onDropTask: (id: number) => void; children: ReactNode }) {
  return <>{children}</>;
}
