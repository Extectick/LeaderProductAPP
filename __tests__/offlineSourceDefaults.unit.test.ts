import {offlineSourceDefaultsPayload,selectOfflineSourceDefaults} from '../src/features/clientOrders/offline/offlineSourceDefaults';
const now=Date.parse('2026-11-20T10:00:00Z');
const source=()=>({guid:'c',sourceDefaults:{coverage:{complete:true,fullGeneration:'g',revision:'1'},items:[{referenceGeneration:'g',payload:{organizationGuid:'o',counterpartyGuid:'c',sourceBusinessDay:'2026-11-20',sourceCheckedAt:'2026-11-20T09:00:00Z',rulesVersion:'wms15-reference-defaults-v1',selectionComplete:true,agreementGuid:'a',contractGuid:'contract',warehouseGuid:'w',priceTypeGuid:'p',deliveryAddressGuid:null,deliveryMethod:'Самовывоз',currency:'RUB',paymentForm:null}}]}});
const lists={agreements:[{guid:'a',counterpartyGuid:null,organizationGuid:'o',status:'Действует',validTo:'2000-01-01'}],contracts:[{guid:'contract',counterpartyGuid:'c',organizationGuid:'o',status:'Действует',purpose:'Реализация'}],warehouses:[{guid:'w'}],priceTypes:[{guid:'p'}],addresses:[]};
it('uses source-selected generic and independent contract without guessing delivery',()=>{
 expect(selectOfflineSourceDefaults(source(),'o',lists,now)).toMatchObject({agreement:{guid:'a'},contract:{guid:'contract'},deliveryMethod:'Самовывоз',readState:{defaultsComplete:true,deliveryKnown:true}});
});
it('does not expose the same generic to another customer or organization',()=>{
 expect(offlineSourceDefaultsPayload({...source(),guid:'foreign'},'o',now)).toBeNull();
 expect(offlineSourceDefaultsPayload(source(),'foreign',now)).toBeNull();
});
it('rejects old-day and old-generation mappings',()=>{
 const c=source();c.sourceDefaults.items[0].referenceGeneration='old';expect(offlineSourceDefaultsPayload(c,'o',now)).toBeNull();
 const d=source();d.sourceDefaults.items[0].payload.sourceBusinessDay='2026-11-19';expect(offlineSourceDefaultsPayload(d,'o',now)).toBeNull();
});
it('missing mapping returns unknown fields rather than first available references',()=>{
 expect(selectOfflineSourceDefaults({guid:'c'},'o',lists,now)).toMatchObject({agreement:null,contract:null,deliveryMethod:null,currency:null,readState:{defaultsComplete:false}});
});
it('revoked dependencies cannot be revived by mapping',()=>{
 expect(selectOfflineSourceDefaults(source(),'o',{...lists,contracts:[{...lists.contracts[0],isActive:false}]},now)).toMatchObject({contract:null,readState:{defaultsComplete:false}});
});
it('checked-null selection remains complete and empty',()=>{
 const c:any=source();Object.assign(c.sourceDefaults.items[0].payload,{agreementGuid:null,contractGuid:null,warehouseGuid:null,priceTypeGuid:null});
 expect(selectOfflineSourceDefaults(c,'o',lists,now)).toMatchObject({agreement:null,contract:null,warehouse:null,priceType:null,readState:{defaultsComplete:true}});
});
it('known inactive warehouse and price stay unavailable with ready coverage and exact core selection',()=>{
 const result=selectOfflineSourceDefaults(source(),'o',{...lists,warehouses:[{guid:'w',isActive:false}],priceTypes:[{guid:'p',isActive:false}]},now);
 expect(result).toMatchObject({agreement:{guid:'a',warehouse:null,priceType:null},warehouse:null,priceType:null,
  readState:{referencesComplete:true,refreshPending:false,defaultsComplete:false,defaultsReason:'source-defaults-reference-unavailable'}});
});
