import { requestOrderExchange } from '@/src/features/admin/orderExchangeApi';
import { apiClient } from '@/utils/apiClient';

jest.mock('@/utils/apiClient', () => ({ apiClient: jest.fn() }));

describe('requestOrderExchange', () => {
  it('encodes both filters and forwards an opaque pagination cursor while pinning the account', () => {
    const signal = new AbortController().signal;
    requestOrderExchange(121, { user: ' Анна Иванова ', document: ' 1/007+# ' }, 'a&b==', signal);
    const [path, options] = jest.mocked(apiClient).mock.calls[0];
    const url = new URL(path, 'https://api.test');
    expect(url.pathname).toBe('/api/admin/order-exchange');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      user: 'Анна Иванова', document: '1/007+#', before: 'a&b==',
    });
    expect(options).toEqual({ expectedUserId: 121, signal });
  });

  it('omits blank filters when fetching the first page', () => {
    requestOrderExchange(121, { user: '', document: '  ' }, null, new AbortController().signal);
    expect(apiClient).toHaveBeenLastCalledWith('/api/admin/order-exchange', expect.anything());
  });
});
