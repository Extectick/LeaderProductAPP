import { getClientOrderDefaults } from '../utils/clientOrdersService';
import { apiClient } from '../utils/apiClient';
import { setServerReachable, setServerUnavailable } from '../src/shared/network/serverStatus';
import { readActiveOfflineEntityItems } from '../src/features/clientOrders/offline/offlineOrdersDatabase';

jest.mock('../utils/apiClient', () => ({ apiClient: jest.fn() }));
jest.mock('@/src/features/productCatalog', () => ({}));
jest.mock('@/src/features/clientOrders/offline/offlineOrdersDatabase', () => ({
  readActiveOfflineEntityItems: jest.fn(async () => []),
}));

const api = jest.mocked(apiClient);
const params = { organizationGuid: 'org', counterpartyGuid: 'client' };
const options = { expectedUserId: 121 };
const reply = (currency = 'RUB') => ({ ok: true, status: 200, data: { currency } });
const deferred = () => Promise.withResolvers<ReturnType<typeof reply>>();
beforeEach(() => {
  jest.clearAllMocks();
  setServerReachable();
});
afterEach(() => setServerReachable());

test('an enum read can transfer to defaults on the same turn without a second HTTP request', async () => {
  const pending = deferred();
  api.mockReturnValueOnce(pending.promise);
  const enums = new AbortController();
  const first = getClientOrderDefaults(params, {...options, signal: enums.signal});
  enums.abort();
  const next = getClientOrderDefaults({counterpartyGuid: 'client', organizationGuid: 'org'}, options);
  await expect(first).rejects.toMatchObject({status: 499});
  expect(api).toHaveBeenCalledTimes(1);
  expect(api.mock.calls[0][1]?.signal?.aborted).toBe(false);
  pending.resolve(reply());
  await expect(next).resolves.toEqual({currency: 'RUB'});
  api.mockResolvedValueOnce(reply('USD'));
  await expect(getClientOrderDefaults(params, options)).resolves.toEqual({currency: 'USD'});
  expect(api).toHaveBeenCalledTimes(2);
});

test('abort only after all observers leave, and a late completion cannot evict a new request', async () => {
  const old = deferred(), next = deferred();
  api.mockReturnValueOnce(old.promise).mockReturnValueOnce(next.promise);
  const first = new AbortController(), second = new AbortController();
  const a = getClientOrderDefaults(params, {...options, signal: first.signal});
  const b = getClientOrderDefaults(params, {...options, signal: second.signal});
  first.abort();
  await expect(a).rejects.toMatchObject({status: 499});
  expect(api.mock.calls[0][1]?.signal?.aborted).toBe(false);
  second.abort();
  await expect(b).rejects.toMatchObject({status: 499});
  expect(api.mock.calls[0][1]?.signal?.aborted).toBe(true);
  const c = getClientOrderDefaults(params, options);
  old.resolve(reply('USD'));
  await new Promise(resolve => setTimeout(resolve, 0));
  const d = getClientOrderDefaults(params, options);
  next.resolve(reply());
  await expect(Promise.all([c, d])).resolves.toEqual([{currency: 'RUB'}, {currency: 'RUB'}]);
  expect(api).toHaveBeenCalledTimes(2);
});

test('different clients, organizations and account identities cannot share a response', async () => {
  api.mockImplementation(async () => reply());
  await Promise.all([
    getClientOrderDefaults(params, options),
    getClientOrderDefaults(params, {expectedUserId: 122}),
    getClientOrderDefaults({...params, counterpartyGuid: 'other'}, options),
    getClientOrderDefaults({...params, organizationGuid: 'other'}, options),
    getClientOrderDefaults(params),
    getClientOrderDefaults(params),
  ]);
  expect(api).toHaveBeenCalledTimes(6);
});

test('local observers share a single offline lookup and cannot consume the online response', async () => {
  const online = deferred();
  api.mockImplementation(() => online.promise);
  const first = getClientOrderDefaults(params, options);
  const inFlight = ['a', 'b'].map(counterpartyGuid => getClientOrderDefaults({...params, counterpartyGuid}, options));
  setServerUnavailable('offline');
  const read = jest.mocked(readActiveOfflineEntityItems);
  read.mockImplementation(async kind => kind === 'counterparties' ? [{guid: 'client'}] : kind === 'organizations' ? [{guid: 'org'}] : []);
  const local = await Promise.all(Array.from({length: 10}, () => getClientOrderDefaults(params, options)));
  expect(local.every(value => value.readState?.source === 'local')).toBe(true);
  expect(read.mock.calls.filter(([kind]) => kind === 'counterparties')).toHaveLength(1);
  expect(api).toHaveBeenCalledTimes(3);
  online.resolve(reply());
  await Promise.all(inFlight);
  await expect(first).resolves.toEqual({currency: 'RUB'});
});

test('shared access denial never falls back to SQLite or suppresses a new read', async () => {
  api.mockResolvedValueOnce({ok: false, status: 403}).mockResolvedValueOnce(reply());
  const results = await Promise.allSettled(Array.from({length: 10}, () => getClientOrderDefaults(params, options)));
  expect(results.every(entry => entry.status === 'rejected' && entry.reason.status === 403)).toBe(true);
  expect(readActiveOfflineEntityItems).not.toHaveBeenCalled();
  await expect(getClientOrderDefaults(params, options)).resolves.toEqual({currency: 'RUB'});
  expect(api).toHaveBeenCalledTimes(2);
});

test('reconnection isolates a fresh request from a pre-outage transport', async () => {
  const old = deferred();
  const now = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 1000);
  try {
    api.mockReturnValueOnce(old.promise).mockResolvedValueOnce(reply('USD'));
    const before = getClientOrderDefaults(params, options);
    setServerUnavailable('offline');
    setServerReachable();
    const after = getClientOrderDefaults(params, options);
    old.resolve(reply());
    await expect(before).resolves.toEqual({currency: 'RUB'});
    await expect(after).resolves.toEqual({currency: 'USD'});
    expect(api).toHaveBeenCalledTimes(2);
  } finally { now.mockRestore(); }
});
