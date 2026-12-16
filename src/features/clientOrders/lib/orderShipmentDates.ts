const dayPattern = /^(\d{4}-\d{2}-\d{2})(?:$|[T ])/;

/** Shipment dates represent calendar days in 1C, including when serialized with a time. */
export function getShipmentDay(value: string | null | undefined): string | null {
  const input = value?.trim() ?? '';
  const dotted = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(input);
  const day = dotted ? `${dotted[3]}-${dotted[2]}-${dotted[1]}` : dayPattern.exec(input)?.[1];
  if (!day || day < '0002-01-01') return null;
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(day) ? day : null;
}

export function shiftShipmentDay(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function formatShipmentDay(day: string): string {
  return `${day.slice(8, 10)}.${day.slice(5, 7)}.${day.slice(0, 4)}`;
}

export function getShipmentDayLabel(day: string, today: string): string {
  if (day === today) return 'Сегодня';
  if (day === shiftShipmentDay(today, -1)) return 'Вчера';
  if (day === shiftShipmentDay(today, 1)) return 'Завтра';
  return formatShipmentDay(day).slice(0, 5);
}

type ShipmentDateOrder = { deliveryDate?: string | null };
type ShipmentListRow<T extends ShipmentDateOrder> = { order: T; day: string | null; heading: string | null };
type ShipmentRowCache = {
  date: ShipmentDateOrder['deliveryDate'];
  day: string | null;
  row?: ShipmentListRow<ShipmentDateOrder>;
  firstRow?: ShipmentListRow<ShipmentDateOrder>;
};

// Paginating keeps the same order objects for rows whose content did not change.
const shipmentRows = new WeakMap<ShipmentDateOrder, ShipmentRowCache>();

function shipmentRowCache(order: ShipmentDateOrder): ShipmentRowCache {
  const date = order.deliveryDate;
  const cached = shipmentRows.get(order);
  if (cached && cached.date === date) return cached;
  const entry = { date, day: getShipmentDay(date) };
  shipmentRows.set(order, entry);
  return entry;
}

export function getOrderShipmentDay(order: ShipmentDateOrder) {
  return shipmentRowCache(order).day;
}

export function groupOrdersByShipmentDay<T extends ShipmentDateOrder>(orders: readonly T[]): ShipmentListRow<T>[] {
  // Most server pages are already in shipment order. Keep the original order
  // within each day and only sort if local drafts or edits interrupt the sequence.
  let previous: string | undefined;
  let ordered = true;
  const entries = orders.map(order => {
    const entry = shipmentRowCache(order);
    const day = entry.day ?? '';
    if (previous !== undefined && day > previous) ordered = false;
    previous = day;
    entry.row ??= { order, day: entry.day, heading: null };
    return entry;
  });
  if (!ordered) entries.sort((a, b) => {
    const left = a.day ?? '';
    const right = b.day ?? '';
    return left === right ? 0 : left > right ? -1 : 1;
  });
  return entries.map((entry, index) => {
    const row = entry.row!;
    if (index && entries[index - 1].day === entry.day) return row;
    return entry.firstRow ??= { ...row, heading: row.day ? formatShipmentDay(row.day) : 'Без даты отгрузки' };
  }) as ShipmentListRow<T>[];
}

export function findVisibleShipmentDay(
  rows: readonly { day: string | null }[],
  first: number,
  last: number,
  contentTop: number,
  rowEnd: (index: number) => number | undefined,
) {
  for (let index = Math.max(0, first); index <= Math.min(rows.length - 1, last); index++) {
    const end = rowEnd(index);
    if (end !== undefined && end > contentTop) return rows[index].day;
  }
}
