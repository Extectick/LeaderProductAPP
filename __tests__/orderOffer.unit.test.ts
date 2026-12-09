import { apiClient } from '@/utils/apiClient';
import { fetchOrderOffer, orderOfferCacheLabel } from '../src/features/clientOrders/lib/orderOffer';

jest.mock('@/utils/apiClient', () => ({ apiClient: jest.fn() }));

const file = {
  orderGuid: 'test-order', revision: 3, generatedAt: '2026-12-09T10:00:00Z',
  fileName: 'Предложение-test.xlsx', base64: 'UEsDBAAAAAAA',
  mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};
const send = jest.mocked(apiClient);
beforeEach(() => {
  send.mockReset().mockResolvedValue({ ok: true, data: file } as any);
});

it('requests the selected order, account and revision without publishing a link', async () => {
  expect(await fetchOrderOffer('test-order', 3, 'xlsx', '123')).toBe(file);
  expect(send).toHaveBeenCalledWith('/api/order-sharing/test-order/export', expect.objectContaining({
    method: 'POST', body: { format: 'xlsx', revision: 3 }, expectedUserId: 123,
  }));
});

it.each([{ revision: 4 }, { orderGuid: 'other-order' }, { fileName: '../private.xlsx' }])
('rejects the wrong document or an unsafe response (%j)', async fields => {
  send.mockResolvedValue({ ok: true, data: { ...file, ...fields } } as any);
  await expect(fetchOrderOffer('test-order', 3, 'xlsx', '123')).rejects.toThrow('повторите');
});

it('marks a cached file as previous if the order has new edits or a different revision', () => {
  expect(orderOfferCacheLabel(file, 3)).toContain('Готовый файл');
  expect(orderOfferCacheLabel(file, 4)).toContain('Предыдущая версия');
  expect(orderOfferCacheLabel(file, 3, true)).toContain('Предыдущая версия');
});
