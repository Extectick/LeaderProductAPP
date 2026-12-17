import React,{useCallback,useContext} from 'react';
import {ActivityIndicator,View,Text} from 'react-native';
import {Redirect,useRouter} from 'expo-router';
import {useIsAdmin} from '@/hooks/useIsAdmin';
import {AuthContext} from '@/context/AuthContext';
import {useHelpTheme} from '../../help/helpTheme';
import {LiveAdminProvider} from '../redesign/LiveAdminProvider';
import {useAdminData} from '../redesign/AdminDataContext';
import AdminDirectory from '../redesign/AdminDirectory';
import {useAdminAlertAccess} from '../useAdminAlertAccess';
import {DesignButton} from '../redesign/AdminDesignPrimitives';
import {useOptionalLastServiceRoute} from '@/src/features/navigation/LastServiceRouteContext';

export default function AdminScreen(){
  const {isAdmin,isCheckingAdmin}=useIsAdmin(),t=useHelpTheme(),auth=useContext(AuthContext);
  const access=useAdminAlertAccess(auth?.profile);
  if(isCheckingAdmin||(!isAdmin&&access.state==='loading'))return <View style={{flex:1,justifyContent:'center',backgroundColor:t.background}}><ActivityIndicator color={t.accent}/></View>;
  if(!isAdmin&&access.state==='allowed')return <Redirect href="/admin/alerts"/>;
  if(!isAdmin&&access.state==='error')return <View style={{flex:1,justifyContent:'center',gap:12,padding:24,backgroundColor:t.background}}><Text style={{color:t.text}}>Не удалось проверить доступ</Text><DesignButton label="Повторить" onPress={access.reload}/></View>;
  if(!isAdmin)return <Redirect href={{pathname:'/access-denied',params:{reason:'no_permission'}}}/>;
  return <LiveAdminProvider key={auth?.profile?.id}><AdminContent alertsAllowed={access.state==='allowed'}/></LiveAdminProvider>;
}
function AdminContent({alertsAllowed}:{alertsAllowed:boolean}){
  const model=useAdminData(),t=useHelpTheme(),router=useRouter(),auth=useContext(AuthContext);
  const lastService=useOptionalLastServiceRoute();
  const exit=useCallback(()=>{lastService?.clearLastServiceRoute();router.replace('/services');},[lastService,router]);
  if(model.loading||model.error)return <View style={{flex:1,justifyContent:'center',padding:24,gap:16,backgroundColor:t.background}}>{model.error?<><Text style={{color:t.danger}}>{model.error}</Text><DesignButton label="Повторить загрузку" onPress={()=>void model.reload()}/><DesignButton label="Вернуться к сервисам" secondary onPress={exit}/></>:<ActivityIndicator color={t.accent}/>}</View>;
  return <AdminDirectory onExit={exit} onOpenAlerts={alertsAllowed?()=>router.push('/admin/alerts'):undefined} onOpenOrderExchange={()=>router.push('/admin/order-exchange')} onProfile={()=>router.push('/profile')} administratorName={[auth?.profile?.firstName,auth?.profile?.lastName].filter(Boolean).join(' ')||'Администратор'}/>;
}
