import {sanitizeAgreementSuggestions,hydrateOfflineAgreementSuggestions,applyAgreementSuggestions} from '../src/features/clientOrders/lib/agreementSuggestions';
import {emptyDraft} from '../src/features/clientOrders/clientOrdersShared';
const warehouse={guid:'w',name:'Warehouse',isActive:true},priceType={guid:'p',name:'Price',isActive:true};
const agreement={guid:'a',name:'Core',contract:{guid:'c',number:'1'},warehouse,priceType};
it('removes inactive/unselectable online nested hints while keeping the core agreement',()=>{
 expect(sanitizeAgreementSuggestions({...agreement,warehouse:{...warehouse,isActive:false},priceType:{...priceType,isSelectable:false}}))
  .toMatchObject({guid:'a',name:'Core',contract:{guid:'c'},warehouse:null,priceType:null});
});
it('does not treat GUID-only or nameless children as a selectable hint',()=>{
 expect(sanitizeAgreementSuggestions({...agreement,warehouse:{guid:'w'},priceType:{guid:'p',name:' '}})).toMatchObject({warehouse:null,priceType:null});
});
it('hydrates offline GUID relations only from current available catalogs',()=>{
 const raw={guid:'a',warehouse:{guid:'w'},priceType:{guid:'p'}};
 expect(hydrateOfflineAgreementSuggestions(raw,[warehouse],[priceType])).toMatchObject({guid:'a',warehouse,priceType,warehouseGuid:'w',priceTypeGuid:'p'});
 expect(hydrateOfflineAgreementSuggestions(raw,[{...warehouse,isSelectable:false}],[{...priceType,isActive:false}]))
  .toMatchObject({guid:'a',warehouse:null,priceType:null,warehouseGuid:null,priceTypeGuid:null});
 expect(hydrateOfflineAgreementSuggestions(raw,[{...warehouse,guid:'other'}],[])).toMatchObject({warehouse:null,priceType:null});
});
it('missing/unavailable children cannot autofill an empty draft or its items',()=>{
 const draft={...emptyDraft(),items:[{key:'line',priceTypeGuid:null,priceTypeName:null} as any]};
 const result=applyAgreementSuggestions(draft,{...agreement,warehouse:{...warehouse,isActive:false},priceType:{guid:'p'} as any});
 expect(result).toMatchObject({agreementGuid:'a',contractGuid:'c',warehouseGuid:'',priceTypeGuid:null,items:[{priceTypeGuid:null}]});
});
it('preserves existing manual dimensions when unavailable hints arrive',()=>{
 const draft={...emptyDraft(),contractGuid:'manual-c',warehouseGuid:'manual-w',priceTypeGuid:'manual-p',priceTypeName:'Manual',items:[{key:'line',priceTypeGuid:'line-p',priceTypeName:'Line'} as any]};
 expect(applyAgreementSuggestions(draft,{...agreement,warehouse:{...warehouse,isActive:false},priceType:{...priceType,isActive:false}}))
  .toMatchObject({agreementGuid:'a',contractGuid:'manual-c',warehouseGuid:'manual-w',priceTypeGuid:'manual-p',items:[{priceTypeGuid:'line-p'}]});
});
it('valid available children still apply and independent existing contract survives',()=>{
 const draft={...emptyDraft(),contractGuid:'manual-c',items:[{key:'line'} as any]};
 expect(applyAgreementSuggestions(draft,agreement)).toMatchObject({agreementGuid:'a',contractGuid:'manual-c',warehouseGuid:'w',priceTypeGuid:'p',items:[{priceTypeGuid:'p'}]});
});
