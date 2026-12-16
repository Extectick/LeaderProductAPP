import {createCounterpartyWindow} from '../src/features/clientOrders/lib/counterpartyWindow';

const params = {search:'', userId: 12, managerOnly:true, organizationGuid:'org', online:true};
const local = {localOffline:true, items:[{guid:'a',name:'Alpha'}, {guid:'b',name:'Beta'}],meta:{total:2}};
const fresh = {items:[{guid:'b',name:'Server name',restrictionsKnown:true,hasDebt:true,shipmentProhibited:true},
  {guid:'c',name:'Other'}],meta:{}};
const settle = () => new Promise<void>(resolve => setImmediate(resolve));

test('offline fallback opens before restrictions and only matching debt fields change', async () => {
  let finish!: (page: typeof fresh) => void;
  const search = jest.fn().mockResolvedValueOnce(local).mockImplementationOnce(() => new Promise(resolve => {finish=resolve;}));
  const dir = createCounterpartyWindow('counterparties',search,params);
  const stop=dir.activate();
  await settle();
  expect(search.mock.calls[0][0].searchMode).toBe('counterparties');
  expect(dir.read().loading).toBe(false);
  expect(dir.read().data).toEqual(local.items);
  finish(fresh);
  await settle();
  expect(dir.read().data[0]).toBe(local.items[0]);
  expect(dir.read().data[1]).toMatchObject({name:'Beta',shipmentProhibited:true});
  stop();
  const again=createCounterpartyWindow('counterparties',search,params);
  const end=again.activate();
  expect(again.read().data).toEqual(dir.read().data);
  expect(search).toHaveBeenCalledTimes(2);
  for (const diff of [{userId:17},{organizationGuid:'two'},{managerOnly:false},{search:'text'}]) {
    expect(createCounterpartyWindow('counterparties',search,{...params,...diff}).read().data).toEqual([]);
  }
  end();
});

test('background access denial evicts cached rows', async () => {
  const search = jest.fn().mockResolvedValueOnce(local).mockRejectedValueOnce({status:403});
  const dir=createCounterpartyWindow('counterparties',search,params);
  const stop=dir.activate();
  await settle();
  expect(dir.read().error).toBe(true);
  expect(createCounterpartyWindow('counterparties',search,params).read().data).toEqual([]);
  stop();
});

test('offline opens without an extra debt request', async () => {
  const search = jest.fn().mockResolvedValue(local);
  const dir=createCounterpartyWindow('counterparties',search,{...params,online:false});
  const stop=dir.activate();
  await settle();
  expect(search).toHaveBeenCalledTimes(1);
  expect(dir.read().data).toEqual(local.items);
  stop();
});
