import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiClient } from '@/utils/apiClient';
import { API_ENDPOINTS } from '@/utils/apiEndpoints';
import type { ClientOrderDeliveryAddressOption } from '@/utils/clientOrdersService';

export type DeliveryAddressPoint = { latitude: number; longitude: number };
export type DeliveryAddressSuggestion = DeliveryAddressPoint & { id: string; fullAddress: string; postalCode?: string };
export type DeliveryAddressEdit = {
  fullAddress: string;
  comment: string;
  latitude?: number;
  longitude?: number;
  suggestionId?: string;
};
export type DeliveryAddressWorkingHours = { from: string; to: string };
export type DeliveryAddressFormDraft = {
  query: string;
  address: DeliveryAddressEdit;
  workingHours: DeliveryAddressWorkingHours;
  baseVersion?: number;
};
export type DeliveryAddressCommand = {
  operationId: string;
  counterpartyGuid: string;
  action: 'create' | 'update' | 'delete';
  commentOnly?: boolean; // Local draft namespace only, never sent to 1C.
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
    || latitude === 0 || longitude === 0 || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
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
  const { comment, workingHours } = splitDeliveryAddressComment(address?.deliveryComment ?? address?.comment ?? '');
  return {
    query: fullAddress,
    address: { fullAddress, comment, ...addressPoint(address) },
    workingHours,
    baseVersion: address?.version ?? undefined,
  };
}

export function deliveryAddressFormPoint(address: DeliveryAddressEdit, existing?: ClientOrderDeliveryAddressOption | null) {
  if (!address.suggestionId && existing && address.fullAddress === deliveryAddressLabel(existing)
    && (existing.latitude !== undefined || existing.longitude !== undefined)) {
    return addressPoint(existing);
  }
  return addressPoint(address);
}

const initialHoursPattern = /^\s*(?:с[ \t]*)?(\d{1,2}:\d{2})[ \t]*(?:[-–—]|до)[ \t]*(\d{1,2}:\d{2})(?=$|\s)/i;
const clockTimePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function formatDeliveryAddressTimeInput(value: string, previousValue: string, allowEndOfDay = false) {
  const input = value.trim();
  if (!input) return '';
  if (!/^\d+:?\d*$/.test(input)) return previousValue;

  if (/^\d{2}:$/.test(previousValue) && input === previousValue.slice(0, -1)) {
    return input.slice(0, -1);
  }

  const normalized = /^\d:\d{2}$/.test(input) ? `0${input}` : input;
  const digits = normalized.replace(':', '');
  const partialTimePattern = /^(?:[012]|(?:[01]\d|2[0-3])(?:[0-5]\d?)?)$/;
  const endOfDayPattern = /^24(?:0{0,2})$/;
  if (!(partialTimePattern.test(digits) || (allowEndOfDay && endOfDayPattern.test(digits)))) {
    return previousValue;
  }

  return digits.length < 2 ? digits : `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

export function validDeliveryAddressWorkingHours({ from, to }: DeliveryAddressWorkingHours) {
  return (!from && !to) || (clockTimePattern.test(from) && (clockTimePattern.test(to) || to === '24:00'));
}

function splitDeliveryAddressComment(value: string) {
  const match = initialHoursPattern.exec(value);
  if (match) {
    const workingHours = { from: match[1].padStart(5, '0'), to: match[2].padStart(5, '0') };
    if (validDeliveryAddressWorkingHours(workingHours)) {
      return { workingHours, comment: value.slice(match[0].length).trimStart() };
    }
  }
  return { workingHours: { from: '', to: '' }, comment: value };
}

export function formatDeliveryAddressComment({ address, workingHours }: DeliveryAddressFormDraft) {
  const comment = address.comment.trim();
  const { from, to } = workingHours;
  return from && to ? [`с ${from}-${to}`, comment].filter(Boolean).join('\n') : comment;
}

export function commentChange(address: ClientOrderDeliveryAddressOption, value: string) {
  const fullAddress = deliveryAddressLabel(address);
  const addressId = deliveryAddressIdentity(address);
  if (!addressId || !fullAddress || address.version == null || !address.canManage) return null;
  const stored = address.deliveryComment ?? address.comment ?? '';
  const current = splitDeliveryAddressComment(stored);
  // Preserve the exact hours prefix, including its original punctuation.
  const prefix = current.workingHours.from ? stored.slice(0, stored.length - current.comment.length) : '';
  const comment = value.trim() ? prefix + (prefix && !/\s$/.test(prefix) ? '\n' : '') + value.trim() : prefix.trimEnd();
  return { action: 'update' as const, addressId, expectedVersion: address.version, commentOnly: true, address: { fullAddress, comment } };
}

export const commentDraftId = (id: string) => 'comment:' + id;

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
  const { comment, workingHours } = typeof stored.workingHours?.from === 'string' && typeof stored.workingHours.to === 'string'
    ? { comment: stored.address.comment, workingHours: stored.workingHours }
    : splitDeliveryAddressComment(stored.address.comment);
  return { query: stored.query, address: { ...stored.address, comment }, workingHours, baseVersion: stored.baseVersion };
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

export async function saveDeliveryAddressCoordinates(
  body: DeliveryAddressPoint & { counterpartyGuid: string; addressGuid: string; fullAddress: string },
  userId: string,
  signal: AbortSignal,
) {
  const result = await apiClient<typeof body, DeliveryAddressPoint>(`${endpoint}/coordinates`, {
    method: 'POST', body, expectedUserId: Number(userId), signal, timeoutMs: 15_000, networkRetryCount: 0,
  });
  const point = result.ok && addressPoint(result.data);
  if (!point) throw new Error(result.message || 'Не удалось сохранить точку доставки');
  return point;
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
  const body = { ...command };
  delete body.commentOnly;
  const result = await apiClient<DeliveryAddressCommand, DeliveryAddressReceipt>(path, {
    method, expectedUserId: Number(userId), signal, timeoutMs: 15_000, networkRetryCount: 0,
    ...(method === 'POST' ? { body } : {}),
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
