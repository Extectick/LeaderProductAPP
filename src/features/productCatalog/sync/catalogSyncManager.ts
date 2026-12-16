import { Platform } from 'react-native';
import { fetchCatalogChangesPage, fetchCatalogManifest, fetchCatalogSnapshotPage } from '../api/catalogApi';
import { applyCatalogChanges, readCatalogMeta, replaceCatalog } from '../data/catalogDatabase';
import type { CatalogManifest } from '../model/catalog.types';
import { offlineSyncStage, reportOfflineSyncFailure } from '@/src/shared/storage/offlineSyncDiagnostics';
import { ownProfileFence, ownProfileSessionMatches } from '@/src/features/profile/model/ownProfileCache';
import { registerAppReloadBlocker } from '@/src/shared/ota/appReloadLifecycle';

const PAGE_SIZE = 1000;
const MANIFEST_THROTTLE_MS = 2 * 60_000;

let pendingSync: Promise<boolean> | null = null;
registerAppReloadBlocker(() => pendingSync ? 'Дождитесь завершения загрузки данных' : null);
let lastManifestCheckAt = 0;
let syncSession = -1;
type ItemProgress = { itemsLoaded: number; itemsTotal: number | null };
type CatalogSyncProgress = ItemProgress & { progress: number; updating: boolean };
type ProgressListener = (status: CatalogSyncProgress) => void;
const progressListeners = new Set<ProgressListener>();
let lastProgress: CatalogSyncProgress | null = null;
function reportProgress(progress: number, updating = lastProgress?.updating ?? false, items?: ItemProgress) {
  lastProgress = { progress: Math.max(lastProgress?.progress ?? 0, progress), updating,
    itemsLoaded: items?.itemsLoaded ?? lastProgress?.itemsLoaded ?? 0,
    itemsTotal: items ? items.itemsTotal : lastProgress?.itemsTotal ?? null };
  progressListeners.forEach((listener) => {
    try { listener(lastProgress!); } catch { /* UI observers must not interrupt synchronization. */ }
  });
}

async function downloadFullCatalog(manifest: CatalogManifest, previous: Awaited<ReturnType<typeof readCatalogMeta>>, assertSession: () => void) {
  const { epoch, schemaVersion, revision, productCount } = manifest;
  reportProgress(0, undefined, { itemsLoaded: 0, itemsTotal: productCount });
  async function* pages() {
    let cursor: string | null = null;
    let count = 0;
    const visitedCursors = new Set<string>();
    do {
      assertSession();
      const page = await offlineSyncStage({ stage: 'catalog.snapshot' }, () => fetchCatalogSnapshotPage({
        cursor, limit: PAGE_SIZE, snapshotRevision: revision, epoch,
      }));
      assertSession();
      if (page.epoch !== epoch || page.schemaVersion !== schemaVersion || page.snapshotRevision !== revision) {
        throw new Error('Каталог изменился во время полной синхронизации');
      }
      yield page.items;
      count += page.items.length;
      reportProgress(productCount > 0 ? Math.min(0.95, count / productCount) : 0.95,
        undefined, { itemsLoaded: count, itemsTotal: productCount });
      cursor = page.hasMore ? page.nextCursor : null;
      if (page.hasMore && !cursor) throw new Error('Сервер не вернул курсор каталога');
      if (cursor && visitedCursors.has(cursor)) throw new Error('Сервер повторил курсор каталога');
      if (cursor) visitedCursors.add(cursor);
    } while (cursor);
  }
  return offlineSyncStage({ stage: 'catalog.replace' }, () => replaceCatalog({
    epoch, schemaVersion, revision, products: pages(), expectedCount: productCount, previous, assertSession,
  }));
}
async function downloadChanges(epoch: string, schemaVersion: number, fromRevision: string, targetRevision: string, assertSession: () => void) {
  let revision = fromRevision;
  let hasMore = true;
  let itemsLoaded = 0;
  reportProgress(0, undefined, { itemsLoaded, itemsTotal: null });
  while (hasMore) {
    assertSession();
    const page = await offlineSyncStage({ stage: 'catalog.changes' }, () => fetchCatalogChangesPage({ afterRevision: revision, limit: 100, epoch }));
    assertSession();
    if (page.epoch !== epoch || page.schemaVersion !== schemaVersion) {
      throw Object.assign(new Error('Версия каталога изменилась'), { status: 409 });
    }
    if (BigInt(page.nextRevision) < BigInt(revision) || (page.hasMore && page.nextRevision === revision)) {
      throw new Error('Сервер не продвинул ревизию каталога');
    }
    const applied = await offlineSyncStage({ stage: 'catalog.apply' }, () => applyCatalogChanges({
      epoch,
      schemaVersion,
      revision: page.nextRevision,
      changes: page.changes,
      fromRevision: revision, assertSession,
    }));
    if (!applied) throw new Error('Не удалось сохранить изменения каталога');
    revision = page.nextRevision;
    itemsLoaded += page.changes.length;
    const total = BigInt(targetRevision) - BigInt(fromRevision);
    reportProgress(total > 0n ? Math.min(0.95, Number((BigInt(revision) - BigInt(fromRevision)) * 1000n / total) / 1000) : 0.95,
      undefined, { itemsLoaded, itemsTotal: page.hasMore ? null : itemsLoaded });
    hasMore = page.hasMore;
  }
  return true;
}

async function performSync(assertSession: () => void) {
  if (Platform.OS === 'web') return false;
  const local = await offlineSyncStage({ stage: 'catalog.read-meta' }, () => readCatalogMeta());
  assertSession();
  const manifest = await offlineSyncStage({ stage: 'catalog.manifest' }, () => fetchCatalogManifest());
  assertSession();
  const requiresSnapshot = !local.epoch
    || local.epoch !== manifest.epoch
    || local.schemaVersion !== manifest.schemaVersion
    || BigInt(local.revision || '0') < BigInt(manifest.minAvailableRevision || '0')
    || BigInt(local.revision || '0') > BigInt(manifest.revision || '0')
    || (BigInt(local.revision || '0') === BigInt(manifest.revision || '0') && local.productCount !== manifest.productCount);
  if (requiresSnapshot) {
    reportProgress(0, !!local.epoch);
    return downloadFullCatalog(manifest, local, assertSession);
  }
  if (BigInt(local.revision || '0') < BigInt(manifest.revision || '0')) {
    reportProgress(0, true);
    try {
      return await downloadChanges(manifest.epoch, manifest.schemaVersion, local.revision || '0', manifest.revision, assertSession);
    } catch (error) {
      if ((error as { status?: number })?.status === 409) {
        return downloadFullCatalog(manifest, await readCatalogMeta(), assertSession);
      }
      throw error;
    }
  }
  return local.productCount > 0;
}

export function syncProductCatalog(options: { force?: boolean; silent?: boolean; throwOnError?: boolean; onProgress?: ProgressListener } = {}): Promise<boolean> {
  const fence = ownProfileFence();
  if (pendingSync && syncSession !== fence.session) {
    // Drain the previous writer before reading the catalog for this login.
    return pendingSync.catch(() => {}).then((): Promise<boolean> | boolean =>
      ownProfileSessionMatches(fence) ? syncProductCatalog(options) : false);
  }
  if (!pendingSync && !options.force && syncSession === fence.session && lastManifestCheckAt && Date.now() - lastManifestCheckAt < MANIFEST_THROTTLE_MS) {
    return Promise.resolve(true);
  }
  if (options.onProgress) {
    progressListeners.add(options.onProgress);
    if (lastProgress) {
      try { options.onProgress(lastProgress); } catch { /* Observer only. */ }
    }
  }
  if (!pendingSync) {
    syncSession = fence.session;
    const assertSession = () => {
      if (!ownProfileSessionMatches(fence)) throw new Error('Сессия загрузки каталога завершена');
    };
    pendingSync = performSync(assertSession)
      .then((result) => {
        lastManifestCheckAt = result ? Date.now() : 0;
        assertSession();
        if (result && lastProgress) reportProgress(1);
        return result;
      })
      .catch((error) => {
        lastManifestCheckAt = 0;
        if (ownProfileSessionMatches(fence)) reportOfflineSyncFailure(error, { stage: 'catalog.sync' });
        throw error;
      })
      .finally(() => {
        pendingSync = null;
        progressListeners.clear();
        lastProgress = null;
      });
  }
  // Each observer chooses its error policy, including callers joining a silent
  // background job. Manual offline preparation must retain the native cause.
  return pendingSync.catch((error) => {
    if (options.throwOnError) throw error;
    if (!options.silent) console.warn('[catalog] synchronization failed', error);
    return false;
  });
}

let nextBackgroundCheck = 0;
export function scheduleProductCatalogSync() {
  const now = Date.now();
  if (pendingSync || now < nextBackgroundCheck) return;
  // Typing and paging must not re-open SQLite or probe a failing manifest on every key.
  nextBackgroundCheck = now + 15_000;
  void syncProductCatalog({ silent: true }).then(ready => {
    if (ready) nextBackgroundCheck = lastManifestCheckAt + MANIFEST_THROTTLE_MS;
  });
}
