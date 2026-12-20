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
  prepareOrderForSharing: jest.fn(async (guid?: string) => ({ guid: guid ?? 'api-draft', revision: 3 })),
  saveDraft: jest.fn(), ...overrides,
}) as any;

beforeEach(() => {
  jest.clearAllMocks();
  (apiClient as jest.Mock).mockResolvedValue({ ok: true, data: link });
});

describe('customer order link publication', () => {
  it('prepares the current document before publishing the acknowledged identity', async () => {
    const ws = workspace(); ws.prepareOrderForSharing.mockResolvedValue({ guid: 'confirmed', origin: 'local' });
    expect(await publishClientOrderShare(ws)).toEqual({ guid: 'confirmed', link });
    expect(ws.prepareOrderForSharing).toHaveBeenCalledWith(undefined);
    expect(apiClient).toHaveBeenCalledWith('/api/order-sharing/confirmed/share', { method: 'POST', body: { rotate: false } });
    expect(ws.prepareOrderForSharing.mock.invocationCallOrder[0]).toBeLessThan((apiClient as jest.Mock).mock.invocationCallOrder[0]);
  });
  it('prepares a locally saved draft even when dirty=false and GUID is already a server GUID', async () => {
    const ws = workspace({ selectedOrder: { guid: 'api-draft', origin: 'device' }, dirty: false });
    await publishClientOrderShare(ws); expect(ws.prepareOrderForSharing).toHaveBeenCalledTimes(1);
  });
  it.each([null, { guid: 'device-123' }, { guid: 'old-server-guid', origin: 'device' }, { origin: 'local' }])(
    'never publishes an unconfirmed local fallback %j', async result => {
      const ws = workspace(); ws.prepareOrderForSharing.mockResolvedValue(result);
      await expect(publishClientOrderShare(ws)).rejects.toThrow('Черновик остаётся на устройстве');
      expect(apiClient).not.toHaveBeenCalled();
    });
  it('does not publish when preparation fails or a newer edit invalidates it', async () => {
    const ws = workspace(); ws.prepareOrderForSharing.mockRejectedValue(new Error('Документ изменился'));
    await expect(publishClientOrderShare(ws)).rejects.toThrow('Документ изменился');
    expect(apiClient).not.toHaveBeenCalled();
  });
  it('blocks publication during another mutation', async () => {
    const ws = workspace({ mutationLocked: true });
    await expect(publishClientOrderShare(ws)).rejects.toThrow('Дождитесь');
    expect(ws.prepareOrderForSharing).not.toHaveBeenCalled(); expect(apiClient).not.toHaveBeenCalled();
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
    expect(ws.prepareOrderForSharing).toHaveBeenCalledWith('second-order');
    expect(apiClient).toHaveBeenCalledWith('/api/order-sharing/second-order/share', expect.anything());
    expect(ws.selectOrder).not.toHaveBeenCalled();
    expect(ws.saveDraft).not.toHaveBeenCalled();
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(link.url);
    expect(actions.dialogOpen).toBe(false);
    act(() => actions.open());
    expect(actions.dialogOpen).toBe(true);
    expect(actions.feedback).toBe('');
  });

  it('serializes multiple actions and reports a clipboard rejection', async () => {
    jest.mocked(Clipboard.setStringAsync).mockResolvedValueOnce(false);
    await mount(workspace());
    await act(async () => { actions.open(); });
    await act(async () => { await Promise.all([actions.run('link'), actions.run('link')]); });
    expect(apiClient).toHaveBeenCalledTimes(1);
    expect(actions.feedback).toContain('Не удалось скопировать');
    expect(actions.dialogOpen).toBe(true);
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
    expect(ws.prepareOrderForSharing).not.toHaveBeenCalled();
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

  it('does not export an unconfirmed local revision with a server GUID', async () => {
    const ws = workspace();
    ws.prepareOrderForSharing.mockResolvedValue({ guid: 'api-draft', origin: 'device', revision: 3 });
    await mount(ws);
    await act(async () => { actions.open(); });
    await act(async () => { await actions.run('xlsx'); });
    expect(apiClient).not.toHaveBeenCalled();
    expect(deliverOrderOffer).not.toHaveBeenCalled();
    expect(actions.feedback).toContain('Черновик остаётся на устройстве');
  });

  it('keeps the production verification check before creating a document', async () => {
    const ws = workspace({ pendingDetail: true });
    await mount(ws);
    await act(async () => { actions.open(); });
    await act(async () => { await actions.run('docx'); });
    expect(ws.prepareOrderForSharing).not.toHaveBeenCalled();
    expect(apiClient).not.toHaveBeenCalled();
    expect(actions.feedback).toContain('актуальное состояние заказа в 1С');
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
