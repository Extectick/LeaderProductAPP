import {isOfflineReferenceSelectable} from '../src/features/clientOrders/offline/offlineReferenceSelection';
const now=Date.parse('2026-11-20T19:00:00Z'); // 21 Nov in Omsk, still20Nov UTC.
const agreement={guid:'a',status:'Действует',isActive:true};
const contract={...agreement,purpose:'Реализация'};

test('downloaded contract expires by the business day even without another sync',()=>{
 expect(isOfflineReferenceSelectable('contracts',{...contract,validTo:'2026-11-20T00:00:00Z'},now)).toBe(false);
 expect(isOfflineReferenceSelectable('contracts',{...contract,validFrom:'2026-11-21T00:00:00+06:00',validTo:'2026-11-21T00:00:00+06:00'},now)).toBe(true);
 expect(isOfflineReferenceSelectable('contracts',{...contract,validFrom:'2026-11-22T00:00:00Z'},now)).toBe(false);
});
test.each([{isActive:false},{isSelectable:false},{status:'Закрыто'},{status:null}])('rejects revoked or unusable agreement %j',patch=>{
 expect(isOfflineReferenceSelectable('agreements',{...agreement,...patch},now)).toBe(false);
});
test('contracts require a current sales purpose and preserve supported source alias',()=>{
 expect(isOfflineReferenceSelectable('contracts',contract,now)).toBe(true);
 expect(isOfflineReferenceSelectable('contracts',{...contract,purpose:'С покупателем'},now)).toBe(true);
 expect(isOfflineReferenceSelectable('contracts',{...contract,purpose:'С поставщиком'},now)).toBe(false);
});

test('agreement validity dates do not change WMS status eligibility',()=>{expect(isOfflineReferenceSelectable('agreements',{...agreement,validTo:'2000-01-01',validFrom:'2099-01-01'},now)).toBe(true);});

test('contract start later in the same source business day is not yet eligible',()=>{expect(isOfflineReferenceSelectable('contracts',{...contract,validFrom:'2026-11-21T12:00:00+06:00'},now)).toBe(false);});
