// Only UI hints. Expo Image owns the actual memory and disk caches.
class ImageHints {
  private readonly entries = new Map<string, number>();
  constructor(private readonly capacity: number, private readonly ttl = Infinity) {}
  add(key: string) {
    this.entries.delete(key);
    this.entries.set(key, Date.now() + this.ttl);
    if (this.entries.size > this.capacity) this.entries.delete(this.entries.keys().next().value!);
  }
  has(key: string) {
    const until = this.entries.get(key);
    if (until === undefined) return false;
    if (until > Date.now()) return true;
    this.entries.delete(key);
    return false;
  }
  delete(key: string) { return this.entries.delete(key); }
}

export const loadedProductImageUris = new ImageHints(512);
export const failedProductImageUris = new ImageHints(128, 30_000);

// Same first usable main image as the gallery, without sorting and building
// the entire gallery for every row on every quantity/price change.
export function productThumbnailUri(item: any): string | null {
  let first: string | null = null;
  if (Array.isArray(item?.images)) {
    for (const image of item.images) {
      const url = image?.thumbUrl || image?.previewUrl;
      if (!url) continue;
      if (image.isMain) return url;
      first ??= url;
    }
  }
  return first || item?.imageThumbUrl || item?.thumbnailUrl || item?.imageUrl
    || item?.pictureUrl || item?.photoUrl || item?.imagePreviewUrl || null;
}

// Feed the gallery a local-only copy. Never persist a cache file in the order.
export function productWithCachedPhoto<T>(item: T, uri?: string): T {
  return uri ? {...item, images: [], imageThumbUrl: uri, imagePreviewUrl: uri} : item;
}
