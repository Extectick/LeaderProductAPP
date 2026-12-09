import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { apiClient } from '@/utils/apiClient';
import * as Clipboard from 'expo-clipboard';
import { publishClientOrderShare } from '../src/features/clientOrders/lib/orderSharing';
import { useOrderShareActions } from '../src/features/clientOrders/hooks/useOrderShareActions';
import { deliverOrderOffer, readCachedOrderOffer } from '../src/features/clientOrders/lib/orderOfferStorage';

jest.mock('../src/features/clientOrders/lib/orderOfferStorage', () => ({
  cacheOrderOffer: jest.fn(async () => {}),
  deliverOrderOffer: jest.fn(async () => {}),
  readCachedOrderOffer: jest.fn(async () => null),
  validateOrderOfferFile: jest.fn(() => true),
}));

jest.mock('@/utils/apiClient', () => ({ apiClient: jest.fn() }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));
const link = { url: 'https://dev.leader-product.ru/order/#test', active: true, expiresAt: '2026-11-10' };
const workspace = (overrides = {}) => ({
  selectedOrder: { guid: 'api-draft', status: 'DRAFT' },
  readOnly: false, dirty: false, mutationLocked: false, loadingDetail: false,
  offlineUserId: '121', online: true, orders: [],
  prepareOrderForOffer: jest.fn(async (guid?: string) => ({ guid: guid ?? 'api-draft', revision: 3 })),
  saveDraft: jest.fn(), ...overrides,
}) as any;

beforeEach(() => {
  jest.clearAllMocks();
  (apiClient as jest.Mock).mockResolvedValue({ ok: true, data: link });
});

describe('customer order link publication', () => {
  it('publishes an API draft without saving again or sending it to 1C', async () => {
    const ws = workspace();
    expect(await publishClientOrderShare(ws)).toEqual({ guid: 'api-draft', link });
    expect(ws.saveDraft).not.toHaveBeenCalled();
    expect(apiClient).toHaveBeenCalledTimes(1);
    expect(apiClient).toHaveBeenCalledWith('/api/order-sharing/api-draft/share', { method: 'POST', body: { rotate: false } });
  });
  it.each(['device-123', null])('saves an unsaved/local order %s only to API', async guid => {
    const ws = workspace({ selectedOrder: guid ? { guid } : null });
    ws.saveDraft.mockResolvedValue({ guid: 'saved-api' });
    expect((await publishClientOrderShare(ws)).guid).toBe('saved-api');
    expect(ws.saveDraft).toHaveBeenCalledWith({ reason: 'manual', intent: 'SAVE', serverOnly: true });
    expect(apiClient).toHaveBeenCalledWith('/api/order-sharing/saved-api/share', expect.anything());
  });
  it('saves dirty editor changes before creating the link', async () => {
    const ws = workspace({ dirty: true }); ws.saveDraft.mockResolvedValue(ws.selectedOrder);
    await publishClientOrderShare(ws);
    expect(ws.saveDraft).toHaveBeenCalledTimes(1);
  });
  it('never publishes a device fallback or failed save', async () => {
    for (const result of [null, { guid: 'device-123' }]) {
      const ws = workspace({ dirty: true }); ws.saveDraft.mockResolvedValue(result);
      await expect(publishClientOrderShare(ws)).rejects.toThrow('Черновик остаётся на устройстве');
    }
    expect(apiClient).not.toHaveBeenCalled();
  });
  it('does not save a read-only 1C document', async () => {
    const ws = workspace({ readOnly: true, dirty: true });
    await publishClientOrderShare(ws);
    expect(ws.saveDraft).not.toHaveBeenCalled();
  });
  it('blocks publication during another mutation', async () => {
    await expect(publishClientOrderShare(workspace({ mutationLocked: true }))).rejects.toThrow('Дождитесь');
    expect(apiClient).not.toHaveBeenCalled();
  });
  it('reports server errors instead of copying a missing link', async () => {
    (apiClient as jest.Mock).mockResolvedValue({ ok: false, message: 'Нет доступа' });
    await expect(publishClientOrderShare(workspace())).rejects.toThrow('Нет доступа');
  });
});

describe('sharing entry points', () => {
  let renderer: TestRenderer.ReactTestRenderer;
  let actions: ReturnType<typeof useOrderShareActions>;
  function Harness({ ws }: { ws: any }) { actions = useOrderShareActions(ws); return null; }
  const mount = async (ws: any) => { await act(async () => { renderer = TestRenderer.create(React.createElement(Harness, { ws })); }); };
  afterEach(() => { if (renderer) act(() => renderer.unmount()); });

  it('opens the menu without writing and copies only the chosen order link', async () => {
    const ws = workspace({ dirty: true, selectOrder: jest.fn() });
    await mount(ws);
    await act(async () => { actions.open('second-order'); });
    expect(actions.dialogOpen).toBe(true);
    expect(apiClient).not.toHaveBeenCalled();
    await act(async () => { await actions.run('link'); });
    expect(ws.prepareOrderForOffer).toHaveBeenCalledWith('second-order');
    expect(apiClient).toHaveBeenCalledWith('/api/order-sharing/second-order/share', expect.anything());
    expect(ws.selectOrder).not.toHaveBeenCalled();
    expect(ws.saveDraft).not.toHaveBeenCalled();
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(link.url);
  });

  it('serializes multiple actions and reports a clipboard rejection', async () => {
    jest.mocked(Clipboard.setStringAsync).mockResolvedValueOnce(false);
    await mount(workspace());
    await act(async () => { actions.open(); });
    await act(async () => { await Promise.all([actions.run('link'), actions.run('link')]); });
    expect(apiClient).toHaveBeenCalledTimes(1);
    expect(actions.feedback).toContain('Не удалось скопировать');
  });

  it('shares an existing file offline without contacting the server', async () => {
    const file = { orderGuid: 'api-draft', fileName: 'Предложение.xlsx', revision: 2,
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', base64: 'UEsDBAAAAAAA',
      generatedAt: '2026-12-09T10:00:00Z' };
    jest.mocked(readCachedOrderOffer).mockImplementation(async (_user, _guid, format) => format === 'xlsx' ? file : null);
    const ws = workspace({ dirty: true, online: false });
    await mount(ws);
    await act(async () => { actions.open(); });
    const cached = actions.options.find(option => option.format === 'xlsx');
    expect(cached?.cachedLabel).toContain('Предыдущая версия');
    await act(async () => { await actions.run('xlsx', cached?.file); });
    expect(deliverOrderOffer).toHaveBeenCalledWith(file, expect.any(Function));
    expect(ws.prepareOrderForOffer).not.toHaveBeenCalled();
    expect(apiClient).not.toHaveBeenCalled();
  });

  it('leaves Excel available when creating a link fails', async () => {
    const file = { orderGuid: 'api-draft', fileName: 'Предложение.xlsx', revision: 3 };
    jest.mocked(apiClient).mockResolvedValueOnce({ ok: false, message: 'Ссылка недоступна' } as any)
      .mockResolvedValueOnce({ ok: true, data: file } as any);
    await mount(workspace());
    await act(async () => { actions.open(); });
    await act(async () => { await actions.run('link'); });
    expect(actions.feedback).toBe('Ссылка недоступна');
    await act(async () => { await actions.run('xlsx'); });
    expect(deliverOrderOffer).toHaveBeenCalledWith(file, expect.any(Function));
  });

  it('blocks both menu entry points during another mutation', async () => {
    await mount(workspace({ mutationLocked: true }));
    await act(async () => { actions.open(); actions.open('list-order'); await actions.run('link'); });
    expect(actions.dialogOpen).toBe(false);
    expect(apiClient).not.toHaveBeenCalled();
  });

  it('does not copy into the clipboard after an account switch', async () => {
    let finish!: (value: any) => void;
    jest.mocked(apiClient).mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    await mount(workspace());
    await act(async () => { actions.open('list-order'); });
    let task!: Promise<void>;
    await act(async () => { task = actions.run('link'); });
    await act(async () => { renderer.update(React.createElement(Harness, { ws: workspace({ offlineUserId: '122' }) })); });
    await act(async () => { finish({ ok: true, data: link }); await task; });
    expect(actions.dialogOpen).toBe(false);
    expect(Clipboard.setStringAsync).not.toHaveBeenCalled();
  });
});
