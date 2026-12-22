import { getCatalogDatabase } from '@/src/features/productCatalog/data/catalogDatabase';
import React from 'react';
import { Alert, AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiClient } from '@/utils/apiClient';
import { API_BASE_URL } from '@/utils/config';
import type { ClientOrderDeliveryAddressOption as Address } from '@/utils/clientOrdersService';
import { withSQLiteWriteTransaction } from '@/src/shared/storage/sqliteWriteQueue';
import { addressKey, initialPreferences, mergeVisibility, safeFlags, validPreferences, visibilityKey,
  type Preferences, type ServerPreferences, type VisibilityChange } from '../lib/deliveryAddressPreferences';

const endpoint='/api/client-orders/delivery-address-preferences';
const init='CREATE TABLE IF NOT EXISTS order_address_preferences (scope TEXT PRIMARY KEY, payload TEXT NOT NULL)';
const initialized = new WeakSet<object>();
async function read(scope:string) {
  let payload:string|null|undefined;
  if(Platform.OS==='web') payload=await AsyncStorage.getItem(scope);
  else {
    const db=await getCatalogDatabase();
    if(!db)throw Error('SQLite unavailable');
    if(!initialized.has(db)){
      await withSQLiteWriteTransaction(db,tx=>tx.execAsync(init));
      initialized.add(db);
    }
    payload=(await db.getFirstAsync<{payload:string}>('SELECT payload FROM order_address_preferences WHERE scope=?',scope))?.payload;
  }
  if(!payload)return initialPreferences;
  const state:Preferences=JSON.parse(payload);
  if(!validPreferences(state)||!Array.isArray(state.pending))throw Error('Invalid preferences');
  return state;
}
async function write(scope:string,state:Preferences) {
  const payload=JSON.stringify(state);
  if(Platform.OS==='web')return AsyncStorage.setItem(scope,payload);
  const db=await getCatalogDatabase();
  if(!db)throw Error('SQLite unavailable');
  await withSQLiteWriteTransaction(db,async tx=>{
    await tx.runAsync('INSERT OR REPLACE INTO order_address_preferences(scope,payload) VALUES (?,?)',scope,payload);
  });
}

// Keep local mutations serialized, but never hold a SQLite transaction during network I/O.
let tail=Promise.resolve();
function serialize<T>(task:()=>Promise<T>) {
  const result=tail.then(task);
  tail=result.then(()=>{},()=>{});
  return result;
}
const listeners=new Set<(scope:string,state:Preferences)=>void>();
async function persist(scope:string,state:Preferences) {
  await write(scope,state);
  listeners.forEach(fn=>fn(scope,state));
}
export function useDeliveryAddressPreferences(userId:string,online:boolean) {
  const scope='lp:delivery-visibility:v1:'+JSON.stringify([API_BASE_URL,userId]);
  const [snapshot,setSnapshot]=React.useState<{scope:string;state:Preferences}>();
  const current=snapshot?.scope===scope?snapshot.state:undefined;
  const [revision,retry]=React.useReducer(n=>n+1,0);
  React.useEffect(()=>{
    if(!Number.isSafeInteger(Number(userId))||Number(userId)<=0)return;
    const update=(key:string,state:Preferences)=>{if(key===scope)setSnapshot({scope,state});};
    listeners.add(update);
    void serialize(()=>read(scope)).then(state=>{if(listeners.has(update))update(scope,state);}).catch(()=>{});
    return ()=>{listeners.delete(update);};
  },[scope,userId]);
  const loaded=!!current;
  React.useEffect(()=>{
    if(!online||!loaded)return;
    const controller=new AbortController();
    const options={expectedUserId:Number(userId),signal:controller.signal,timeoutMs:12000,networkRetryCount:0};
    let timer:ReturnType<typeof setTimeout>;
    const resume=AppState.addEventListener('change',value=>{if(value==='active')retry();});
    async function sync() {
      const result=await apiClient<undefined,ServerPreferences>(endpoint,options);
      const data=result.data;
      if(!result.ok||!validPreferences(data))throw Error('Preferences unavailable');
      const queue=await serialize(async()=>{
        const local=await read(scope);
        if(controller.signal.aborted)return [];
        const state=mergeVisibility(data,local.pending);
        if(JSON.stringify(local)!==JSON.stringify(state))await persist(scope,state);
        return data.capabilities.allowAddressHide?state.pending:[];
      });
      let rejected=false;
      for(const change of queue) {
        if(controller.signal.aborted)return;
        const response=await apiClient<VisibilityChange,VisibilityChange>(endpoint,{...options,method:'POST',body:change});
        // An address can be removed or reassigned in 1C while the device is offline.
        // Revert just this intent to the fetched snapshot without blocking later rows.
        const denied=!response.ok && [400,403,404,422].includes(response.status);
        if(!denied && (!response.ok||!response.data||response.data.hidden!==change.hidden||visibilityKey(response.data)!==visibilityKey(change)))
          throw Error('Visibility not confirmed');
        await serialize(async()=>{
          const local=await read(scope);
          if(controller.signal.aborted)return;
          const pending=local.pending.filter(row=>visibilityKey(row)!==visibilityKey(change)||row.hidden!==change.hidden);
          if(pending.length===local.pending.length)return;
          if(denied) {
            const key=visibilityKey(change);
            const hidden=local.hidden.filter(row=>visibilityKey(row)!==key);
            const original=data.hidden.find(row=>visibilityKey(row)===key);
            if(original)hidden.push(original);
            await persist(scope,{...local,hidden,pending});
            rejected=true;
          } else await persist(scope,{...local,pending});
        });
      }
      if(rejected&&!controller.signal.aborted)Alert.alert('Не удалось изменить видимость некоторых адресов', 'Проверьте доступ к адресам и повторите выбор.');
    }
    void sync().catch(()=>{if(!controller.signal.aborted)timer=setTimeout(retry,60000);});
    return ()=>{controller.abort();resume.remove();clearTimeout(timer);};
  },[scope,loaded,online,userId,revision]);
  const hidden=React.useMemo(()=>new Set(current?.capabilities.allowAddressHide ? current.hidden.map(visibilityKey) : []),[current]);
  const isHidden=React.useCallback((customer:string,address:Address)=>!!customer&&!!address&&hidden.has(addressKey(customer,address)),[hidden]);
  const setHidden=React.useCallback(async(counterpartyGuid:string,address:Address,shouldHide:boolean)=>{
    const addressId=address.addressId||address.guid;
    if(!counterpartyGuid||!addressId||!loaded)throw Error('Адрес недоступен');
    await serialize(async()=>{
      const state=await read(scope);
      if(!state.capabilities.allowAddressHide)throw Error('Скрытие адресов отключено');
      await persist(scope,mergeVisibility(state,[...state.pending,{counterpartyGuid,addressId,hidden:shouldHide}]));
    });
    retry();
  },[loaded,scope]);
  const flags=React.useMemo(()=>({
    ...(current?.capabilities||safeFlags),
    ...(!online||!current?{allowAddressCreate:false,allowAddressEdit:false,allowAddressDelete:false}:{}),
    ...(!current?{allowAddressHide:false,allowAddressComment:false}:{}),
  }),[current,online]);
  return React.useMemo(()=>({flags,loaded,isHidden,setHidden}),[flags,loaded,isHidden,setHidden]);
}
