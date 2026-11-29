import { useMemo } from 'react';

type ImageSource = {
  guid?: string | null;
  productGuid?: string | null;
  imageThumbUrl?: string | null;
  imagePreviewUrl?: string | null;
  thumbnailUrl?: string | null;
  imageUrl?: string | null;
  pictureUrl?: string | null;
  photoUrl?: string | null;
  images?: readonly ({ thumbUrl?: string | null; previewUrl?: string | null } | null)[] | null;
};

// A single usable thumbnail or preview is enough; ordering and deduplication
// of the gallery are only needed when actually presenting its images.
export function hasProductImage(item?: ImageSource | null) {
  if (!item) return false;
  return !!(item.imageThumbUrl || item.imagePreviewUrl || item.thumbnailUrl || item.imageUrl || item.pictureUrl || item.photoUrl
    || (Array.isArray(item.images) && item.images.some(image => image?.thumbUrl || image?.previewUrl)));
}

const LIMIT = 18;
function addMissingImages(ids: Set<string>, rows: readonly ImageSource[], preferProductGuid: boolean) {
  for (const item of rows) {
    if (ids.size === LIMIT) break;
    const guid = preferProductGuid ? item.productGuid || item.guid : item.guid || item.productGuid;
    if (guid && !ids.has(guid) && !hasProductImage(item)) ids.add(guid);
  }
}

/** Catalog pages are unchanged by quantity edits; only reconsider edited lines. */
export function useProductImageRefreshCandidates(
  picker: readonly ImageSource[] | null, search: readonly ImageSource[],
  pending: ImageSource | null, lines: readonly ImageSource[],
) {
  const catalogIds = useMemo(() => {
    const ids = new Set<string>();
    if (picker) addMissingImages(ids, picker, false);
    addMissingImages(ids, search, false);
    return [...ids];
  }, [picker, search]);
  return useMemo(() => {
    if (catalogIds.length === LIMIT) return catalogIds;
    const ids = new Set(catalogIds);
    if (pending) addMissingImages(ids, [pending], true);
    addMissingImages(ids, lines, true);
    return [...ids];
  }, [catalogIds, pending, lines]);
}
