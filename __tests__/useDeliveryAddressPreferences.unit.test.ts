import {Alert} from "react-native";
import React from 'react';
import {act,create, type ReactTestRenderer} from 'react-test-renderer';
import {useDeliveryAddressPreferences} from '../src/features/clientOrders/hooks/useDeliveryAddressPreferences';
import {safeFlags} from '../src/features/clientOrders/lib/deliveryAddressPreferences';

const mockRequest=jest.fn();
const mockRows=new Map<string,string>();
const mockDb={
  execAsync:jest.fn(),
  getFirstAsync:async (_sql:string,key:string)=>({payload:mockRows.get(key)}),
  runAsync:async (_sql:string,key:string,payload:string)=>{mockRows.set(key,payload);},
};
jest.mock('@/utils/apiClient',()=>({apiClient:(...args:any[])=>mockRequest(...args)}));
jest.mock('@/utils/config',()=>({API_BASE_URL:'https://test.invalid'}));
jest.mock('@/src/features/productCatalog/data/catalogDatabase',()=>({getCatalogDatabase:async()=>mockDb}));
jest.mock('@/src/shared/storage/sqliteWriteQueue',()=>({withSQLiteWriteTransaction:async(db:any,task:any)=>task(db)}));
jest.mock('@react-native-async-storage/async-storage',()=>({}));
let prefs:ReturnType<typeof useDeliveryAddressPreferences>;
function Probe({userId,online}:{userId:string;online:boolean}) {
  prefs=useDeliveryAddressPreferences(userId,online);
  return null;
}
const probe=(userId:string,online:boolean)=>React.createElement(Probe,{userId,online});
const flush=()=>act(async()=>{await new Promise<void>(resolve=>setImmediate(resolve));});
test('isolated offline visibility survives account changes and replays after reconnect',async()=>{
  mockRequest.mockImplementation(async (_path,opts)=>({ok:true,data:opts.body||{capabilities:safeFlags,hidden:[]}}));
  const address={addressId:'7',guid:'abc'};
  let view!:ReactTestRenderer;
  await act(async()=>{view=create(probe('7',false));});
  await flush();
  try{
    await act(async()=>prefs.setHidden('customer',address,true));
    expect(prefs.isHidden('customer',address)).toBe(true);
    expect(mockRequest).not.toHaveBeenCalled();
    await act(async()=>view.update(probe('8',false)));
    expect(prefs.isHidden('customer',address)).toBe(false);
    await act(async()=>view.update(probe('7',true)));
    await flush();
    expect(prefs.isHidden('customer',address)).toBe(true);
    expect(mockRequest).toHaveBeenLastCalledWith('/api/client-orders/delivery-address-preferences',
      expect.objectContaining({expectedUserId:7,method:'POST',body:{counterpartyGuid:'customer',addressId:'7',hidden:true}}));
    expect(JSON.parse([...mockRows.values()][0]).pending).toEqual([]);
  }finally{await act(async()=>view.unmount());}
});

test('a denied address rolls back without blocking subsequent changes',async()=>{
  const alert=jest.spyOn(Alert,'alert').mockImplementation(()=>{});
  mockRows.clear();
  mockRequest.mockImplementation(async (_path,opts)=>opts.body?.addressId==='removed'
    ?{ok:false,status:403}:{ok:true,data:opts.body||{capabilities:safeFlags,hidden:[]}});
  let view!:ReactTestRenderer;
  await act(async()=>{view=create(probe('7',false));});
  await flush();
  try{
    await act(async()=>{
      await prefs.setHidden('customer',{addressId:'removed'},true);
      await prefs.setHidden('customer',{addressId:'active'},true);
    });
    await act(async()=>view.update(probe('7',true)));
    await flush();
    expect(prefs.isHidden('customer',{addressId:'removed'})).toBe(false);
    expect(prefs.isHidden('customer',{addressId:'active'})).toBe(true);
    expect(JSON.parse([...mockRows.values()][0]).pending).toEqual([]);
    expect(alert).toHaveBeenCalledTimes(1);
  }finally{await act(async()=>view.unmount());alert.mockRestore();}
});
