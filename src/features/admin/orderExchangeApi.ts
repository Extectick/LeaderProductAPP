import { apiClient } from '@/utils/apiClient';

export type OrderExchangeFilters = { user: string; document: string };

type OrderExchangeRequest = {
  path: string;
  request: unknown;
  response: unknown;
  status: number;
  durationMs: number;
};

export type OrderExchangeItem = OrderExchangeRequest & {
  id: string;
  at: string;
  userId: number | null;
  userName: string | null;
  method: string;
  appVersion: string | null;
  otaVersion: string | null;
  onec: OrderExchangeRequest[];
};

export type OrderExchangePage = { items: OrderExchangeItem[]; nextCursor: string | null };

export function requestOrderExchange(
  userId: number,
  filters: OrderExchangeFilters,
  before: string | null,
  signal: AbortSignal,
) {
  const params = new URLSearchParams();
  if (filters.user.trim()) params.set('user', filters.user.trim());
  if (filters.document.trim()) params.set('document', filters.document.trim());
  if (before) params.set('before', before);
  const query = params.toString();
  return apiClient<undefined, OrderExchangePage>(`/api/admin/order-exchange${query ? '?' + query : ''}`, {
    expectedUserId: userId,
    signal,
  });
}
