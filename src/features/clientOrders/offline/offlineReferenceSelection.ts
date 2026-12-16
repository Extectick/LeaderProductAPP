import type { OfflineEntity } from './offlineOrdersDatabase';

const normalize = (value: unknown) => String(value ?? '').trim().toLocaleLowerCase('ru').replace(/\s+/g, '');
const dayFormat = new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Omsk', year: 'numeric', month: '2-digit', day: '2-digit'});
function businessDay(value: string | number) {
  const time = typeof value === 'number' ? value : Date.parse(value);
  return Number.isFinite(time) ? dayFormat.format(new Date(time)) : null;
}

/** Downloaded references remain suggestions. Time passing or an inactive payload
 * must not make an expired contract or revoked reference selectable while the phone is offline. */
export function isOfflineReferenceSelectable(entity: OfflineEntity, item: any, now = Date.now()) {
  if (item?.isActive === false || item?.isSelectable === false) return false;
  if (entity !== 'agreements' && entity !== 'contracts') return true;
  if (normalize(item.status) !== 'действует') return false;
  // WMS15 agreements are eligible by status; validity dates constrain contracts only.
  if (entity === 'agreements') return true;
  if (entity === 'contracts' && !['реализация', 'спокупателем'].includes(normalize(item.purpose))) return false;
  const start = Date.parse(`${businessDay(now)!}T00:00:00+06:00`);
  const instant = (value: string) => Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00+06:00`
    : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(value) ? `${value}+06:00` : value);
  const from = item.validFrom ? instant(item.validFrom) : null;
  const to = item.validTo ? instant(item.validTo) : null;
  if ((from !== null && !Number.isFinite(from)) || (to !== null && !Number.isFinite(to))) return false;
  return (from === null || from <= start) && (to === null || to >= start);
}
