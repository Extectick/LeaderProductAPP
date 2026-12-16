import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ClientOrderOrganization, ClientOrderSettings } from '@/utils/clientOrdersService';

const key = (userId: string, kind: string) => `client_orders_${kind}_v1:${userId}`;

type OrderOrganizationPreference = { organization: ClientOrderOrganization | null };
type LocalOrderSettingsSnapshot = { settings: ClientOrderSettings | null; preference: OrderOrganizationPreference | null };
type LocalOrderSettingsCache = LocalOrderSettingsSnapshot & {
  settingsVersion: number;
  pendingSettings: number;
  preferenceVersion: number;
  storedPreferenceVersion: number;
  pendingPreference?: OrderOrganizationPreference;
  hydration?: Promise<LocalOrderSettingsSnapshot>;
};

const settingsCache = new Map<string, LocalOrderSettingsCache>();
const emptySnapshot: LocalOrderSettingsSnapshot = { settings: null, preference: null };

function getCache(userId: string) {
  const cached = settingsCache.get(userId);
  if (cached) return cached;
  const next: LocalOrderSettingsCache = {
    ...emptySnapshot, settingsVersion: 0, pendingSettings: 0, preferenceVersion: 0, storedPreferenceVersion: 0,
  };
  settingsCache.set(userId, next);
  if (settingsCache.size > 6) {
    for (const [id, entry] of settingsCache) {
      if (id === userId || entry.hydration || entry.pendingPreference || entry.pendingSettings) continue;
      settingsCache.delete(id);
      break;
    }
  }
  return next;
}

function snapshot(cache: LocalOrderSettingsCache): LocalOrderSettingsSnapshot {
  return { settings: cache.settings, preference: cache.pendingPreference ?? cache.preference };
}

export function getLocalOrderSettingsSnapshot(userId: string) {
  const cache = settingsCache.get(userId);
  return cache ? snapshot(cache) : emptySnapshot;
}

function parse(value: string | null) {
  try { return value ? JSON.parse(value) : null; } catch { return null; }
}

export function readLocalOrderSettings(userId: string) {
  const cache = getCache(userId);
  if (cache.hydration) return cache.hydration;
  const settingsVersion = cache.settingsVersion;
  const preferenceVersion = cache.preferenceVersion;
  const settingsWriteInFlight = cache.pendingSettings > 0;
  const preferenceWriteInFlight = !!cache.pendingPreference;
  cache.hydration = Promise.all([
    AsyncStorage.getItem(key(userId, 'settings')),
    AsyncStorage.getItem(key(userId, 'organization')),
  ]).then(([settingsJson, preferenceJson]) => {
    if (!settingsWriteInFlight && cache.settingsVersion === settingsVersion) {
      const settings = parse(settingsJson) as ClientOrderSettings | null;
      cache.settings = Array.isArray(settings?.organizations) ? settings : null;
    }
    if (!preferenceWriteInFlight && cache.preferenceVersion === preferenceVersion) {
      const preference = parse(preferenceJson) as OrderOrganizationPreference | null;
      cache.preference = preference && (preference.organization === null || (typeof preference.organization?.guid === 'string'
        && typeof preference.organization?.name === 'string')) ? preference : null;
    }
    return snapshot(cache);
  }).finally(() => { cache.hydration = undefined; });
  return cache.hydration;
}

export async function writeLocalOrderSettings(userId: string, settings: ClientOrderSettings) {
  const cache = getCache(userId);
  const version = ++cache.settingsVersion;
  cache.pendingSettings += 1;
  try {
    await AsyncStorage.setItem(key(userId, 'settings'), JSON.stringify(settings));
    if (cache.settingsVersion === version) cache.settings = settings;
  } finally {
    cache.pendingSettings -= 1;
  }
}

export async function writeLocalOrderOrganization(userId: string, organization: ClientOrderOrganization | null) {
  const cache = getCache(userId);
  const version = ++cache.preferenceVersion;
  const preference = { organization };
  cache.pendingPreference = preference;
  try {
    await AsyncStorage.setItem(key(userId, 'organization'), JSON.stringify(preference));
    if (version > cache.storedPreferenceVersion) {
      cache.storedPreferenceVersion = version;
      cache.preference = preference;
    }
  } finally {
    if (cache.pendingPreference === preference) cache.pendingPreference = undefined;
  }
}

export function applyLocalOrderOrganization(settings: ClientOrderSettings, preference: { organization: ClientOrderOrganization | null } | null) {
  if (!preference) return settings;
  const organization = settings.organizations.find(item => item.guid === preference.organization?.guid
    && item.isActive !== false && item.isSelectable !== false) ?? null;
  return { ...settings, preferredOrganization: organization };
}
