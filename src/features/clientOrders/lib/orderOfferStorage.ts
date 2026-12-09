import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { API_BASE_URL } from '@/utils/config';

export type OfferFormat = 'xlsx' | 'docx';
export type OfferFile = {
  fileName: string;
  mimeType: string;
  base64: string;
  orderGuid: string;
  revision: number | null;
  generatedAt: string;
};

const formats = {
  xlsx: {
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    uti: 'org.openxmlformats.spreadsheetml.sheet',
  },
  docx: {
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    uti: 'org.openxmlformats.wordprocessingml.document',
  },
};
const namespace = 'client-order-offers-v1';
const maxFileSize = 8 * 1024 * 1024;
const maxEncodedSize = 4 * Math.ceil(maxFileSize / 3);
const maxCacheSize = 32 * 1024 * 1024;
const maxCacheFiles = 32;
const orderIdPattern = /^[A-Za-z0-9_-]{1,100}$/;
const safeNamePattern = /^[\p{L}\p{N} ()_.-]+$/u;
const nativeFilePattern = /^[a-z0-9]+-(\d{16}-[a-z0-9-]+)\.json$/;
const scratchEntryPattern = /^(\d{16})-[a-z0-9-]+$/;
const offerStore = 'offers';
let writeQueue: Promise<void> = Promise.resolve();
let sequence = 0;

type CacheEntry = { key: string; file: OfferFile; savedAt: number; size: number };

export function validateOrderOfferFile(value: unknown, guid: string, format: OfferFormat): value is OfferFile {
  if (!value || typeof value !== 'object' || typeof guid !== 'string' || !orderIdPattern.test(guid)) return false;
  const expectedMimeType = formats[format]?.mimeType;
  if (!expectedMimeType) return false;
  const file = value as Partial<OfferFile>;
  const base64 = file.base64;
  if (typeof base64 !== 'string' || base64.length > maxEncodedSize || base64.length % 4 !== 0 || !base64.startsWith('UEsDB')) return false;
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return file.orderGuid === guid && file.mimeType === expectedMimeType
    && typeof file.fileName === 'string' && file.fileName.length <= 120
    && !file.fileName.startsWith('.') && safeNamePattern.test(file.fileName)
    && file.fileName.toLowerCase().endsWith(`.${format}`)
    && (file.revision === null || (typeof file.revision === 'number' && Number.isSafeInteger(file.revision) && file.revision >= 0))
    && typeof file.generatedAt === 'string' && file.generatedAt.length <= 40 && Number.isFinite(Date.parse(file.generatedAt))
    && base64.length * 3 / 4 - padding <= maxFileSize && /^[A-Za-z0-9+/]+={0,2}$/.test(base64);
}

function cacheKey(userId: string, guid: string, format: OfferFormat) {
  if (!/^[1-9]\d{0,14}$/.test(userId) || !orderIdPattern.test(guid)) {
    throw new Error('Не удалось определить учётную запись или заказ.');
  }
  return JSON.stringify([API_BASE_URL, userId, guid, format]);
}

function uniqueName() {
  return `${String(Date.now()).padStart(16, '0')}-${String(++sequence).padStart(8, '0')}-${Math.random().toString(36).slice(2, 10)}`;
}

function wasGeneratedLater(previous: OfferFile, incoming: OfferFile) {
  if (previous.revision != null && incoming.revision != null && previous.revision !== incoming.revision) {
    return previous.revision > incoming.revision;
  }
  return Date.parse(previous.generatedAt) > Date.parse(incoming.generatedAt);
}

// The prefix only locates candidate files. The full account/API/order key in each
// record must match before any saved bytes can leave the cache.
function lookupPrefix(key: string) {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i), 16777619);
  return `${(hash >>> 0).toString(36)}-`;
}

function cacheDirectory() {
  if (!FileSystem.documentDirectory) throw new Error('Хранилище предложений недоступно.');
  return `${FileSystem.documentDirectory}${namespace}/`;
}

async function pruneNativeCache(directory: string, current: string) {
  const names = await FileSystem.readDirectoryAsync(directory);
  const files = names.flatMap(name => {
    const stamp = nativeFilePattern.exec(name)?.[1];
    return stamp && name !== current ? [{ name, stamp }] : [];
  }).sort((a, b) => b.stamp.localeCompare(a.stamp));
  const currentInfo = await FileSystem.getInfoAsync(directory + current);
  let remaining = maxCacheSize - (currentInfo.exists && !currentInfo.isDirectory ? currentInfo.size : 0);
  let kept = 1;
  for (const { name } of files) {
    const uri = directory + name;
    const info = await FileSystem.getInfoAsync(uri);
    if (!info.exists || info.isDirectory) continue;
    if (kept >= maxCacheFiles || info.size > remaining) {
      await FileSystem.deleteAsync(uri, { idempotent: true });
    } else {
      kept++;
      remaining -= info.size;
    }
  }
  // A process killed during a write may leave a temporary file. Only discard
  // files old enough to be incapable of belonging to a live write.
  for (const name of names) {
    if (!name.endsWith('.pending')) continue;
    const stamp = nativeFilePattern.exec(name.slice(0, -'.pending'.length))?.[1];
    if (stamp && Date.now() - Number(stamp.slice(0, 16)) > 60 * 60 * 1000) {
      await FileSystem.deleteAsync(directory + name, { idempotent: true });
    }
  }
}

async function writeNativeEntry(entry: CacheEntry, guid: string, format: OfferFormat) {
  const directory = cacheDirectory();
  await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
  const previous = await readNativeEntry(entry.key, guid, format);
  if (previous && wasGeneratedLater(previous, entry.file)) return;
  const name = `${lookupPrefix(entry.key)}${uniqueName()}.json`;
  const temp = `${directory}${name}.pending`;
  try {
    await FileSystem.writeAsStringAsync(temp, JSON.stringify(entry), { encoding: FileSystem.EncodingType.UTF8 });
    // Every successful version gets a new file. A failed write never replaces
    // the last version that can already be offered offline.
    await FileSystem.moveAsync({ from: temp, to: directory + name });
  } finally {
    await FileSystem.deleteAsync(temp, { idempotent: true }).catch(() => {});
  }
  await pruneNativeCache(directory, name).catch(() => {});
}

async function readNativeEntry(key: string, guid: string, format: OfferFormat) {
  const directory = cacheDirectory();
  const prefix = lookupPrefix(key);
  const files = (await FileSystem.readDirectoryAsync(directory))
    .filter(name => name.startsWith(prefix) && nativeFilePattern.test(name))
    .sort((a, b) => b.localeCompare(a));
  for (const file of files) {
    try {
      const uri = directory + file;
      const info = await FileSystem.getInfoAsync(uri);
      if (!info.exists || info.isDirectory || info.size > maxEncodedSize + 4096) continue;
      const record = JSON.parse(await FileSystem.readAsStringAsync(uri)) as CacheEntry;
      if (record.key === key && validateOrderOfferFile(record.file, guid, format)) return record.file;
    } catch { /* A damaged entry does not prevent reading a previous copy. */ }
  }
  return null;
}

function webDatabase() {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('Хранилище браузера недоступно.'));
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(namespace, 1);
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; reject(new Error('Хранилище браузера не отвечает.')); }, 4000);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(offerStore, { keyPath: 'key' }).createIndex('savedAt', 'savedAt');
    };
    request.onsuccess = () => {
      clearTimeout(timer);
      if (timedOut) request.result.close();
      else resolve(request.result);
    };
    request.onerror = () => {
      clearTimeout(timer);
      reject(new Error('Хранилище браузера недоступно.'));
    };
  });
}

async function withWebOfferStore<T>(
  mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await webDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = database.transaction(offerStore, mode);
      const request = operation(tx.objectStore(offerStore));
      const timer = setTimeout(() => {
        try { tx.abort(); } catch { /* The transaction may have just finished. */ }
        reject(new Error('Хранилище браузера не отвечает.'));
      }, 4000);
      tx.oncomplete = () => { clearTimeout(timer); resolve(request.result); };
      tx.onabort = tx.onerror = () => {
        clearTimeout(timer);
        reject(new Error('Не удалось сохранить или прочитать файл в браузере.'));
      };
    });
  } finally {
    database.close();
  }
}

async function writeWebEntry(entry: CacheEntry, guid: string, format: OfferFormat) {
  await withWebOfferStore('readwrite', store => {
    const request = store.get(entry.key);
    request.onsuccess = () => {
      const previous = (request.result as CacheEntry | undefined)?.file;
      if (validateOrderOfferFile(previous, guid, format) && wasGeneratedLater(previous, entry.file)) return;
      store.put(entry);
      const scan = store.index('savedAt').openCursor(null, 'prev');
      let kept = 1;
      let remaining = maxCacheSize - entry.size;
      scan.onsuccess = () => {
        const cursor = scan.result;
        if (!cursor) return;
        if (cursor.primaryKey !== entry.key) {
          const size = (cursor.value as CacheEntry).size;
          if (kept >= maxCacheFiles || !Number.isSafeInteger(size) || size <= 0 || size > remaining) {
            cursor.delete();
          } else {
            kept++;
            remaining -= size;
          }
        }
        cursor.continue();
      };
    };
    return request;
  });
}

export async function readCachedOrderOffer(userId: string, guid: string, format: OfferFormat): Promise<OfferFile | null> {
  try {
    const key = cacheKey(userId, guid, format);
    if (Platform.OS === 'web') {
      const entry = await withWebOfferStore<CacheEntry | undefined>('readonly', store => store.get(key));
      return entry?.key === key && validateOrderOfferFile(entry.file, guid, format) ? entry.file : null;
    }
    return await readNativeEntry(key, guid, format);
  } catch {
    return null;
  }
}

export async function cacheOrderOffer(userId: string, guid: string, format: OfferFormat, file: OfferFile): Promise<void> {
  const key = cacheKey(userId, guid, format);
  if (!validateOrderOfferFile(file, guid, format)) throw new Error('Получен некорректный файл предложения.');
  const { fileName, mimeType, base64, orderGuid, revision, generatedAt } = file;
  const entry: CacheEntry = {
    key,
    file: { fileName, mimeType, base64, orderGuid, revision, generatedAt },
    savedAt: Date.now(),
    size: base64.length,
  };
  if (Platform.OS === 'web') {
    await writeWebEntry(entry, guid, format);
    return;
  }
  const next = writeQueue.catch(() => {}).then(() => writeNativeEntry(entry, guid, format));
  writeQueue = next;
  await next;
}

async function pruneShareFiles(directory: string) {
  const entries = (await FileSystem.readDirectoryAsync(directory))
    .map(name => ({ name, time: Number(scratchEntryPattern.exec(name)?.[1]) }))
    .filter(({ time }) => Number.isFinite(time))
    .sort((a, b) => b.time - a.time);
  for (const [index, { name, time }] of entries.entries()) {
    const age = Date.now() - time;
    if (age > 24 * 60 * 60 * 1000 || (index >= 16 && age > 5 * 60 * 1000)) {
      await FileSystem.deleteAsync(directory + name, { idempotent: true });
    }
  }
}

export async function deliverOrderOffer(file: OfferFile, isCurrent?: () => boolean): Promise<void> {
  const isExcel = typeof file?.fileName === 'string' && file.fileName.toLowerCase().endsWith('.xlsx');
  const format: OfferFormat = isExcel ? 'xlsx' : 'docx';
  if (!validateOrderOfferFile(file, file?.orderGuid, format)) throw new Error('Получен некорректный файл предложения.');
  const assertCurrent = () => {
    if (isCurrent?.() === false) throw new Error('Отправка предложения отменена.');
  };
  assertCurrent();
  if (Platform.OS === 'web') {
    const bytes = Uint8Array.from(atob(file.base64), char => char.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: file.mimeType }));
    try {
      const link = document.createElement('a');
      link.href = url;
      link.download = file.fileName;
      link.rel = 'noopener';
      assertCurrent();
      document.body.appendChild(link);
      try { link.click(); } finally { link.remove(); }
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    return;
  }
  if (!await Sharing.isAvailableAsync() || !FileSystem.cacheDirectory) {
    throw new Error('На этом устройстве не удалось открыть меню отправки файлов.');
  }
  assertCurrent();
  const directory = `${FileSystem.cacheDirectory}${namespace}-share/`;
  const temporary = `${directory}${uniqueName()}/`;
  const uri = temporary + encodeURIComponent(file.fileName);
  let offered = false;
  try {
    await FileSystem.makeDirectoryAsync(temporary, { intermediates: true });
    assertCurrent();
    await FileSystem.writeAsStringAsync(uri, file.base64, { encoding: FileSystem.EncodingType.Base64 });
    assertCurrent();
    offered = true;
    await Sharing.shareAsync(uri, { mimeType: file.mimeType, UTI: formats[format].uti, dialogTitle: file.fileName });
  } finally {
    // A receiving app can still be reading the file after the sheet returns.
    if (!offered) await FileSystem.deleteAsync(temporary, { idempotent: true }).catch(() => {});
    void pruneShareFiles(directory).catch(() => {});
  }
}
