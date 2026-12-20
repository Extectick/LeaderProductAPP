import { resizeBoard, startBoardPinch } from '../src/features/kanban/boardPinch';

const board = {
  viewportWidth: 390,
  columnWidth: 345,
  minColumnWidth: 78,
  maxColumnWidth: 345,
  onColumnWidthChange: jest.fn(),
};

test('keeps the touched column position under the moving pinch midpoint', () => {
  const start = startBoardPinch(345, 520, 170);
  const { width, offset } = resizeBoard(start, 0.7, 200, board);

  expect(width).toBeCloseTo(241.5);
  expect((offset + 200) / width).toBeCloseTo((520 + 170) / 345);
});

test('shows all five columns at minimum width even when the gesture starts on the last column', () => {
  const start = startBoardPinch(345, 1335, 300);

  expect(resizeBoard(start, 0.1, 200, board)).toEqual({ width: 78, offset: 0 });
});

test('limits enlargement and keeps the last column reachable', () => {
  const start = startBoardPinch(78, 0, 389);

  expect(resizeBoard(start, 6, 100, board)).toEqual({ width: 345, offset: 1335 });
});
