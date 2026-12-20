export type BoardPinchOptions = {
  viewportWidth: number;
  columnWidth: number;
  minColumnWidth: number;
  maxColumnWidth: number;
  onColumnWidthChange: (width: number) => void;
};

export function startBoardPinch(columnWidth: number, offset: number, focalX: number) {
  return { columnWidth, anchor: (offset + focalX) / columnWidth };
}

export function resizeBoard(
  start: ReturnType<typeof startBoardPinch>,
  scale: number,
  focalX: number,
  { minColumnWidth, maxColumnWidth, viewportWidth }: BoardPinchOptions,
) {
  const width = Math.max(minColumnWidth, Math.min(maxColumnWidth, start.columnWidth * scale));
  const contentWidth = width * viewportWidth / minColumnWidth;
  const offset = Math.min(Math.max(0, contentWidth - viewportWidth), Math.max(0, start.anchor * width - focalX));
  return { width, offset };
}
