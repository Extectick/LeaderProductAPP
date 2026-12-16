import { apiClient } from '@/utils/apiClient';
import { API_ENDPOINTS } from '@/utils/apiEndpoints';
import type { OfflineEntity } from './offlineOrdersDatabase';

const OFFLINE_SYNC_TIMEOUT_MS = 45_000;

export type OfflineManifestEntry = {
  entity: OfflineEntity;
  epoch: string;
  schemaVersion: number;
  revision: string;
  minAvailableRevision: string;
  itemCount: number;
  lastSourceUpdateAt: string | null;
  lastFullReconcileAt: string | null;
  lastVerifiedAt?: string | null;
  referenceCoverage?: {complete: boolean; revision: string; checkedAt: string | null; fullGeneration: string | null};
};

export type OfflineManifest = {
  enabled: boolean;
  schemaVersion: number;
  managerScope: 'authenticated-user';
  generatedAt: string;
  entities: OfflineManifestEntry[];
};

function queryString(params: Record<string, string | number | null | undefined>) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== null && value !== undefined && value !== '') query.set(key, String(value));
  });
  const result = query.toString();
  return result ? `?${result}` : '';
}

async function requiredResponse<T>(path: string, expectedUserId?: number) {
  const response = await apiClient<void, T>(path, { timeoutMs: OFFLINE_SYNC_TIMEOUT_MS, ...(expectedUserId === undefined ? {} : {expectedUserId}) });
  if (!response.ok || !response.data) {
    const error = new Error(response.message || 'Не удалось обновить офлайн-данные') as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
  return response.data;
}

export function fetchOfflineManifest(expectedUserId?: number) {
  return requiredResponse<OfflineManifest>(API_ENDPOINTS.CLIENT_ORDERS.OFFLINE_MANIFEST, expectedUserId);
}

export function fetchOfflineSnapshot(entity: OfflineEntity, params: { cursor?: string | null; limit: number }, expectedUserId?: number) {
  return requiredResponse<{
    entity: OfflineEntity;
    epoch: string;
    schemaVersion: number;
    snapshotRevision: string;
    items: any[];
    nextCursor: string | null;
    hasMore: boolean;
    lastSourceUpdateAt: string | null;
  }>(`${API_ENDPOINTS.CLIENT_ORDERS.OFFLINE_SNAPSHOT(entity)}${queryString(params)}`, expectedUserId);
}

export function fetchOfflineChanges(entity: OfflineEntity, params: { afterRevision: string; untilRevision?: string; epoch: string; limit: number }, expectedUserId?: number) {
  return requiredResponse<{
    entity: OfflineEntity;
    epoch: string;
    schemaVersion: number;
    fromRevision: string;
    nextRevision: string;
    currentRevision: string;
    changes: Array<{ revision: string; itemKey: string; operation: 'UPSERT' | 'DELETE'; item: any | null }>;
    hasMore: boolean;
  }>(`${API_ENDPOINTS.CLIENT_ORDERS.OFFLINE_CHANGES(entity)}${queryString(params)}`, expectedUserId);
}
