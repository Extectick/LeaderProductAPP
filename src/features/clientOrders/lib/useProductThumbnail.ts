import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { AuthContext } from '@/context/AuthContext';
import { useServerStatus } from '@/src/shared/network/useServerStatus';
import { productThumbnailUri } from './productImageCache';

// Expo owns the files. Only reuse recent successful lookups, never cache a miss:
// a concurrent download can make the same hash available immediately.
const paths = new Map<string, {path: string; expires: number}>();
type PathListener = (path: string) => void;
type Probe = { key: string; listeners: Set<PathListener> };
const queued = new Map<string, Probe>();
const running = new Map<string, Probe>();
const MAX_DISK_READS = 4;
const remembered = new Map<string, string>();
const versions = new Map<string, Promise<string | null>>();
const writes = new Map<string, string>();
let flushTimer: ReturnType<typeof setTimeout> | undefined;

function retain<T>(cache: Map<string, T>, key: string, value: T) {
  cache.delete(key);
  cache.set(key, value);
  if (cache.size > 512) cache.delete(cache.keys().next().value!);
}

function rememberHash(owner: string, hash: string) {
  if (remembered.get(owner) === hash) return;
  retain(remembered, owner, hash);
  writes.set(owner, hash);
  if (flushTimer !== undefined) return;
  flushTimer = setTimeout(() => {
    flushTimer = undefined;
    const batch = [...writes];
    writes.clear();
    void AsyncStorage.multiSet(batch).catch(() => {
      for (const [key, version] of batch) {
        if (remembered.get(key) === version) remembered.delete(key);
      }
    });
  }, 40);
}

// The same product can be present in a picker and in the order underneath.
// Coalesce reads across those views without retaining misses or old accounts.
function readVersion(owner: string) {
  const pending = versions.get(owner);
  if (pending) return pending;
  const request = AsyncStorage.multiGet([owner])
    .then(stored => remembered.get(owner) || stored[0]?.[1] || null)
    .finally(() => versions.delete(owner));
  versions.set(owner, request);
  return request;
}

function recentPath(key: string) {
  const entry = paths.get(key);
  return entry && entry.expires > Date.now() ? entry.path : undefined;
}

// Limit bridge traffic on fast flings. Remove recycled cells from the queue
// immediately. Native probes already running still warm the small path cache.
function pumpReads() {
  while (running.size < MAX_DISK_READS && queued.size) {
    const [id, probe] = queued.entries().next().value!;
    queued.delete(id);
    running.set(id, probe);
    void probeDisk(id, probe);
  }
}

async function probeDisk(id: string, probe: Probe) {
  try {
    const path = await Image.getCachePathAsync(probe.key);
    if (!path) return;
    const uri = path.startsWith('/') ? 'file://' + path : path;
    retain(paths, id, {path: uri, expires: Date.now() + 30_000});
    for (const listener of probe.listeners) listener(uri);
  } catch {
    // A native cache miss or a failed read never blocks the next item.
  } finally {
    running.delete(id);
    pumpReads();
  }
}

function readPath(id: string, key: string, listener: PathListener) {
  const probe = running.get(id) ?? queued.get(id) ?? {key, listeners: new Set<PathListener>()};
  probe.listeners.add(listener);
  if (!running.has(id)) {
    queued.set(id, probe);
    pumpReads();
  }
  return () => {
    probe.listeners.delete(listener);
    if (!probe.listeners.size && queued.get(id) === probe) queued.delete(id);
  };
}

const photoOwner = (user: number | string, guid: string) => `order-photo:v1:${user}:${guid}`;
const pathId = (owner: string, key: string) => `${owner}|${key}`;
const thumbKey = (guid: string, hash: string) => `${guid}:thumb:${hash}`;

// Called by the delayed visible-row photo request after native probes have settled.
export function hasCachedProductThumbnail(userId: number, item: {guid: string; imageHash?: string | null}) {
  const owner = photoOwner(userId, item.guid);
  const hash = item.imageHash || remembered.get(owner);
  return !!hash && !!recentPath(pathId(owner, thumbKey(item.guid, hash)));
}

export function useProductThumbnail(item: any) {
  const user = React.useContext(AuthContext)?.profile?.id;
  const { isReachable } = useServerStatus();
  const guid = item?.productGuid || item?.guid;
  const hash: string | undefined = item?.imageHash || undefined;
  const owner = user && guid ? photoOwner(user, guid) : null;
  const uri = productThumbnailUri(item);
  const local = !!uri && /^(file|content|data):/i.test(uri);
  const networkKey = guid && hash ? thumbKey(guid, hash) : uri;
  const diskOnly = !local && (!isReachable || !uri);
  const lookup = React.useMemo(() => {
    if (!diskOnly || !owner) return null;
    const version = !networkKey && remembered.get(owner);
    const key = version ? thumbKey(guid, version) : networkKey;
    return {owner, guid, key, cached: key ? recentPath(pathId(owner, key)) : undefined};
  }, [diskOnly, owner, guid, networkKey]);
  const [resolved, setResolved] = React.useState<{lookup: typeof lookup; key: string; path: string} | null>(null);

  React.useEffect(() => {
    if (!lookup || lookup.cached) return;
    let disposed = false;
    let release: (() => void) | undefined;
    async function read(entry: NonNullable<typeof lookup>) {
      let key = entry.key;
      if (!key) {
        // Native multiGet coalesces simultaneous rows into one bridge round-trip.
        const version = await readVersion(entry.owner);
        if (!version || disposed) return;
        retain(remembered, entry.owner, version);
        key = thumbKey(entry.guid, version);
      }
      const id = pathId(entry.owner, key);
      const cached = recentPath(id);
      const publish = (path: string) => setResolved({lookup: entry, key: id, path});
      if (cached) publish(cached);
      else release = readPath(id, key, publish);
    }
    void read(lookup).catch(() => { /* An unavailable disk cache leaves the placeholder. */ });
    return () => { disposed = true; release?.(); };
  }, [lookup]);

  const remember = React.useCallback(() => {
    if (!diskOnly && !local && owner && hash) rememberHash(owner, hash);
  }, [diskOnly, local, owner, hash]);

  const current = lookup && resolved?.lookup === lookup ? resolved : undefined;
  const cachedUri = lookup?.cached || current?.path;
  const diskKey = current?.key || (lookup?.key ? pathId(lookup.owner, lookup.key) : null);
  const forgetPath = React.useCallback(() => {
    if (diskKey && paths.get(diskKey)?.path === cachedUri) paths.delete(diskKey);
  }, [diskKey, cachedUri]);
  return {
    imageUri: diskOnly ? cachedUri : uri,
    imageCacheKey: diskOnly ? cachedUri : networkKey,
    cachedUri, remember, forgetPath,
  };
}
