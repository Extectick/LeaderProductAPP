import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiClient } from '@/utils/apiClient';
import { API_ENDPOINTS } from '@/utils/apiEndpoints';
import type { ClientOrderDeliveryAddressOption } from '@/utils/clientOrdersService';

export type DeliveryAddressPoint = { latitude: number; longitude: number };
export type DeliveryAddressSuggestion = DeliveryAddressPoint & { id: string; fullAddress: string };
export type DeliveryAddressEdit = {
  fullAddress: string;
  comment: string;
  latitude?: number;
  longitude?: number;
  suggestionId?: string;
};
export type DeliveryAddressFormDraft = { query: string; address: DeliveryAddressEdit; baseVersion?: number };
export type DeliveryAddressCommand = {
  operationId: string;
  counterpartyGuid: string;
  action: 'create' | 'update' | 'delete';
  addressId?: string;
  expectedVersion?: number;
  address?: DeliveryAddressEdit;
};
export type DeliveryAddressReceipt = {
  operationId: string;
  counterpartyGuid: string;
  state: 'pending' | 'applied' | 'failed';
  address?: ClientOrderDeliveryAddressOption;
  removedAddressId?: string;
  locationChanged?: boolean;
  message?: string;
  code?: string;
};

const endpoint = API_ENDPOINTS.CLIENT_ORDERS.DELIVERY_ADDRESSES;

export function addressPoint(address?: { latitude?: number | null; longitude?: number | null } | null): DeliveryAddressPoint | null {
  const { latitude, longitude } = address ?? {};
  if (typeof latitude !== 'number' || typeof longitude !== 'number' || !Number.isFinite(latitude) || !Number.isFinite(longitude)
    || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  return { latitude, longitude };
}

export function deliveryAddressLabel(address?: ClientOrderDeliveryAddressOption | null) {
  return (address?.fullAddress || address?.address || address?.name || '').trim();
}

export function deliveryAddressIdentity(address?: ClientOrderDeliveryAddressOption | null) {
  return address?.addressId || address?.guid || null;
}

export function sameDeliveryAddress(
  previous: ClientOrderDeliveryAddressOption | null | undefined,
  address: ClientOrderDeliveryAddressOption | null | undefined,
) {
  const previousId = deliveryAddressIdentity(previous);
  const addressId = deliveryAddressIdentity(address);
  return (!!previousId && previousId === addressId) || (!!previous?.guid && previous.guid === address?.guid);
}

export function deliveryLocationChanged(before: ClientOrderDeliveryAddressOption, after: ClientOrderDeliveryAddressOption) {
  if (before.locationVersion != null && after.locationVersion != null && before.locationVersion !== after.locationVersion) return true;
  const normalize = (address: ClientOrderDeliveryAddressOption) => deliveryAddressLabel(address).toLocaleLowerCase('ru').replace(/\s+/g, ' ');
  if (normalize(before) !== normalize(after)) return true;
  const a = addressPoint(before);
  const b = addressPoint(after);
  return !!a && !!b && (Math.abs(a.latitude - b.latitude) > 0.000001 || Math.abs(a.longitude - b.longitude) > 0.000001);
}

export function initialDeliveryAddressForm(address?: ClientOrderDeliveryAddressOption | null): DeliveryAddressFormDraft {
  const fullAddress = deliveryAddressLabel(address);
  return {
    query: fullAddress,
    address: { fullAddress, comment: address?.deliveryComment ?? address?.comment ?? '', ...addressPoint(address) },
    baseVersion: address?.version ?? undefined,
  };
}

const scope = (userId: string, counterpartyGuid: string) =>
  `lp:delivery-address:v1:${encodeURIComponent(userId)}:${encodeURIComponent(counterpartyGuid)}`;
const formKey = (user: string, customer: string, addressId?: string | null) =>
  `${scope(user, customer)}:form:${encodeURIComponent(addressId ?? 'new')}`;
const pendingKey = (user: string, customer: string) => `${scope(user, customer)}:operation`;

export async function readDeliveryAddressForm(user: string, customer: string, id?: string | null): Promise<DeliveryAddressFormDraft | null> {
  const raw = await AsyncStorage.getItem(formKey(user, customer, id));
  if (!raw) return null;
  const stored: Partial<DeliveryAddressFormDraft> = JSON.parse(raw);
  if (typeof stored.query !== 'string' || typeof stored.address?.fullAddress !== 'string' || typeof stored.address.comment !== 'string') return null;
  return { query: stored.query, address: stored.address, baseVersion: stored.baseVersion };
}

export function saveDeliveryAddressForm(user: string, customer: string, id: string | null, form: DeliveryAddressFormDraft) {
  return AsyncStorage.setItem(formKey(user, customer, id), JSON.stringify(form));
}

export function clearDeliveryAddressForm(user: string, customer: string, id?: string | null) {
  return AsyncStorage.removeItem(formKey(user, customer, id));
}

export async function readPendingDeliveryAddress(user: string, customer: string): Promise<DeliveryAddressCommand | null> {
  const raw = await AsyncStorage.getItem(pendingKey(user, customer));
  if (!raw) return null;
  const stored: Partial<DeliveryAddressCommand> = JSON.parse(raw);
  if (stored.counterpartyGuid !== customer || typeof stored.operationId !== 'string'
    || !['create', 'update', 'delete'].includes(String(stored.action))) return null;
  return stored as DeliveryAddressCommand;
}

export function savePendingDeliveryAddress(user: string, command: DeliveryAddressCommand) {
  return AsyncStorage.setItem(pendingKey(user, command.counterpartyGuid), JSON.stringify(command));
}

export function clearPendingDeliveryAddress(user: string, customer: string) {
  return AsyncStorage.removeItem(pendingKey(user, customer));
}

export async function searchDeliveryAddressSuggestions(customer: string, query: string, userId: string, signal: AbortSignal) {
  const params = new URLSearchParams({ counterpartyGuid: customer, query });
  const result = await apiClient<void, { suggestions: DeliveryAddressSuggestion[] }>(`${endpoint}/suggestions?${params}`, {
    expectedUserId: Number(userId), signal, timeoutMs: 12_000, networkRetryCount: 0,
  });
  if (!result.ok || !result.data || !Array.isArray(result.data.suggestions)) {
    throw new Error(result.message || 'Не удалось найти адрес');
  }
  return result.data.suggestions.filter(item =>
    typeof item?.id === 'string' && typeof item.fullAddress === 'string' && item.fullAddress.trim() && addressPoint(item));
}

type ReceiptQuery =
  | { state: 'not-found' }
  | { state: 'rejected'; message: string; code?: string }
  | { state: 'received'; receipt: DeliveryAddressReceipt };

export async function requestDeliveryAddressReceipt(
  command: DeliveryAddressCommand,
  userId: string,
  method: 'GET' | 'POST',
  signal?: AbortSignal,
): Promise<ReceiptQuery> {
  const params = new URLSearchParams({ counterpartyGuid: command.counterpartyGuid, operationId: command.operationId });
  const path = method === 'POST' ? `${endpoint}/mutate` : `${endpoint}/operation?${params}`;
  const result = await apiClient<DeliveryAddressCommand, DeliveryAddressReceipt>(path, {
    method, expectedUserId: Number(userId), signal, timeoutMs: 15_000, networkRetryCount: 0,
    ...(method === 'POST' ? { body: command } : {}),
  });
  if (!result.ok || !result.data) {
    if (method === 'GET' && result.status === 404) return { state: 'not-found' };
    const code = result.backendErrorCode ?? result.errorCode;
    if (method === 'POST' && (
      [400, 401, 403, 404, 422].includes(result.status ?? 0)
      || (result.status === 409 && code === 'ADDRESS_VERSION_CONFLICT')
    )) {
      return {
        state: 'rejected',
        message: result.message || 'Не удалось сохранить адрес',
        code,
      };
    }
    throw new Error(result.message || 'Не удалось проверить сохранение адреса');
  }
  const receipt = result.data;
  if (receipt.operationId !== command.operationId || receipt.counterpartyGuid !== command.counterpartyGuid
    || !['pending', 'applied', 'failed'].includes(receipt.state)) {
    throw new Error('1С вернула ответ по другой операции');
  }
  if (receipt.state === 'applied' && command.action !== 'delete' && !receipt.address?.guid) {
    throw new Error('1С пока не подтвердила сохранённый адрес');
  }
  return { state: 'received', receipt };
}
