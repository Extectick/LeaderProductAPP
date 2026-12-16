export type OrdersPageDirection = 'newer' | 'older';

const MIN_PREFETCH_DISTANCE = 640;
const MAX_PREFETCH_DISTANCE = 2200;
const PREFETCH_VIEWPORTS = 2.5;

export function isNearOrdersPageEdge(
  direction: OrdersPageDirection,
  offset: number,
  viewportHeight: number,
  contentHeight: number,
) {
  if (viewportHeight <= 0 || contentHeight <= 0) return false;
  const remaining = direction === 'newer' ? offset : contentHeight - viewportHeight - offset;
  const lookahead = Math.max(MIN_PREFETCH_DISTANCE, Math.min(MAX_PREFETCH_DISTANCE, viewportHeight * PREFETCH_VIEWPORTS));
  return remaining <= lookahead;
}

export function getAnchoredOrdersBottomPadding(viewport: number, header: number, bottom: number,
  trailingRows: number, minimumRowHeight: number) {
  return Math.max(bottom, viewport - header - Math.max(0, trailingRows) * minimumRowHeight);
}
