/** The date describes the local snapshot, not the timestamp of current prices. */
export function formatOrdersOfflineDataStamp(loadedAt: string | null, now = new Date()): string | null {
  if (!loadedAt) return null;
  const date = new Date(loadedAt);
  if (!Number.isFinite(date.getTime())) return null;

  const twoDigits = (value: number) => String(value).padStart(2, '0');
  const year = date.getFullYear();
  const sameYear = year === now.getFullYear();
  if (sameYear && date.getMonth() === now.getMonth() && date.getDate() === now.getDate()) {
    return `${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
  }
  const day = `${twoDigits(date.getDate())}.${twoDigits(date.getMonth() + 1)}`;
  return sameYear ? day : `${day}.${year}`;
}
