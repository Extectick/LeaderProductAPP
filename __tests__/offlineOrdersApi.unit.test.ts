import {apiClient} from '../utils/apiClient';
import {fetchOfflineManifest,fetchOfflineSnapshot,fetchOfflineChanges} from '../src/features/clientOrders/offline/offlineOrdersApi';
jest.mock('../utils/apiClient',()=>({apiClient:jest.fn()}));
test('pins every snapshot/delta HTTP page to the requesting account without putting identity in query',async()=>{
 jest.mocked(apiClient).mockResolvedValue({ok:true,data:{}} as any);
 await fetchOfflineManifest(121);
 await fetchOfflineSnapshot('agreements',{limit:1000},121);
 await fetchOfflineChanges('contracts',{afterRevision:'4',untilRevision:'6',epoch:'scope',limit:1000},121);
 expect(apiClient).toHaveBeenCalledTimes(3);
 for(const [url,options] of jest.mocked(apiClient).mock.calls){
  expect(options).toMatchObject({expectedUserId:121});expect(url).not.toContain('expectedUserId');
 }
});
