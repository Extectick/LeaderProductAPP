import type { ClientOrderProduct, PagedResult } from './clientOrdersService';

type Page = PagedResult<ClientOrderProduct> & { localCatalog?: true };

// Never expose a previous selling price as a verified offer while online.
function previewRow({ guid, name, code, article, sku, baseUnit, isWeight, imageHash }: ClientOrderProduct): ClientOrderProduct {
  return { guid, name, code, article, sku, baseUnit, isWeight, imageHash, packages: [],
    freshness: { source: 'local-read-model', catalogCheckedAt: null, commercialCheckedAt: null,
      stale: true, commercialPending: true, receiptPricePending: true,
      stockStatus: 'unknown', priceStatus: 'unknown', receiptPriceStatus: 'unknown' } };
}

/** Keep quick API hits free of SQLite work. A slow first page gets a non-interactive
 * preview. Only a usable, scoped local result can shorten the network deadline. */
export async function loadWithProductPreview(
  signal: AbortSignal,
  online: (child: AbortSignal) => Promise<Page>,
  local: () => Promise<Page | null>,
  preview: (items: ClientOrderProduct[]) => void,
): Promise<Page> {
  const request = new AbortController();
  let done = false;
  let deadline: ReturnType<typeof setTimeout> | undefined;
  let release!: (page: Page) => void;
  let cancel!: () => void;
  const fallback = new Promise<Page>((resolve, reject) => {
    release = resolve;
    cancel = () => {
      reject(Object.assign(new Error('Search cancelled'), { name: 'AbortError' }));
      request.abort();
    };
  });
  if (signal.aborted) { cancel(); return fallback; }
  signal.addEventListener('abort', cancel, {once: true});
  let available: Page | null = null;
  let expired = false;
  deadline = setTimeout(() => {
    expired = true;
    if (available) release(available);
  }, 8000);
  const timer = setTimeout(async () => {
    if (done || signal.aborted) return;
    const page = await local().catch(() => null);
    if (done || signal.aborted || !page?.items.length) return;
    if (expired) return release(page);
    available = page;
    preview(page.items.map(previewRow));
  }, 160);
  try {
    return await Promise.race([online(request.signal), fallback]);
  } finally {
    done = true;
    clearTimeout(timer);
    clearTimeout(deadline);
    signal.removeEventListener('abort', cancel);
    request.abort();
  }
}
