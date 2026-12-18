import { createEditorProbe } from '../src/features/clientOrders/lib/editorPerformance';
import { apiClient } from '../utils/apiClient';
jest.mock('../utils/apiClient', () => ({ apiClient: jest.fn(async () => ({ ok: true })) }));
test('header measurements are bounded, passive, account-specific and contain no field values', () => {
  jest.useFakeTimers();
  const raf = global.requestAnimationFrame;
  try {
    global.requestAnimationFrame = fn => { fn(0); return 1; };
    const probe = createEditorProbe('17');
    probe.configure({syncing:false, loading:true});
    probe.start();
    probe.press('delivery');
    jest.advanceTimersByTime(41);
    probe.committed('delivery');
    probe.stop();
    expect(apiClient).toHaveBeenCalledWith('/api/client-orders/editor-performance', expect.objectContaining({
      expectedUserId:'17', passive:true, body:{events:[{kind:'delivery',ms:41,syncing:false,loading:true,ageMs:0}]},
    }));
    probe.start();
    for(let i=0;i<30;i++) probe.record('js_stall',1000);
    jest.advanceTimersByTime(3500);
    expect((jest.mocked(apiClient).mock.calls[1][1]?.body as any).events).toHaveLength(12);
    probe.stop();
    const anon = createEditorProbe('anonymous');
    anon.start(); anon.record('save', 4000); anon.stop();
    expect(apiClient).toHaveBeenCalledTimes(2);
  } finally { global.requestAnimationFrame = raf; jest.useRealTimers(); }
});
