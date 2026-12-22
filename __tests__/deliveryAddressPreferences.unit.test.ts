import {mergeVisibility,visibleCustomers,visibilityKey,initialPreferences,validPreferences} from '../src/features/clientOrders/lib/deliveryAddressPreferences';
import {createCounterpartyWindow} from '../src/features/clientOrders/lib/counterpartyWindow';
const first={counterpartyGuid:'A',addressId:'7'};
const second={counterpartyGuid:'B',addressId:'7'};
const remote={...initialPreferences,hidden:[first]};
test('offline restore survives old server snapshots and double toggles coalesce by customer and address',()=>{
  const changes=[{...first,hidden:true},{...second,hidden:true},{...first,hidden:false}];
  const next=mergeVisibility(remote,changes);
  expect(next.hidden).toEqual([second]);
  expect(next.pending).toHaveLength(2);
  expect(mergeVisibility(remote,next.pending)).toEqual(next);
  expect(visibilityKey(first)).toBe(visibilityKey({...first,counterpartyGuid:'a'}));
  expect(visibilityKey(second)).not.toBe(visibilityKey(first));
});
test('a malformed flag cannot enable mutations',()=>{
  expect(validPreferences(remote)).toBe(true);
  expect(validPreferences({...remote,capabilities:{...remote.capabilities,allowAddressEdit:'true' as any}})).toBe(false);
  expect(initialPreferences.capabilities).toMatchObject({allowAddressCreate:false,allowAddressEdit:false,allowAddressDelete:false});
});
test('the customer directory advances past a full page of hidden addresses without changing server offsets',async()=>{
  const rows=Array.from({length:51},(_,i)=>({guid:'a',name:'A',deliveryAddress:{guid:String(i),fullAddress:'Адрес '+i}}));
  const search=jest.fn(async({offset=0,limit=50})=>visibleCustomers({items:rows.slice(offset,offset+limit),meta:{total:51,limit,offset}},(_,a)=>Number(a.guid)<50));
  const dir=createCounterpartyWindow('addresses',search,{managerOnly:true,userId:2,search:''});
  const stop=dir.activate();
  await new Promise<void>(resolve=>setImmediate(resolve));
  expect(search.mock.calls.map(([args])=>args.offset)).toEqual([0,50]);
  expect(dir.read().data).toEqual([rows[50]]);
  stop();
});
