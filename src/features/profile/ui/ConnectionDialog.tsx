import React,{useContext,useRef,useState} from 'react';
import {KeyboardAvoidingView,Modal,Platform,Pressable,ScrollView,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Ionicons} from '@expo/vector-icons';
import {AppDesktopDialog} from '@/components/ui/AppDesktopDialog';
import {useAppSurfaceTheme} from '@/components/ui/appSurfaceTokens';
import {appWebControlProps} from '@/components/ui/appWebInteraction';
import {APP_LAYOUT} from '@/src/shared/layout/appLayout';
import {useHelpKeyboardInset} from '@/src/features/help/useHelpKeyboardInset';
import {ConnectionSectionVisibilityContext} from './ConnectionSectionContext';

type ConnectionDialogProps=React.PropsWithChildren<{
 visible:boolean;title:string;onClose:()=>void;busy?:boolean;
}>;

/** Shared connection editor; callers own drafts, authorization and dismissal. */
export function ConnectionDialog({visible,title,onClose,busy=false,children}:ConnectionDialogProps){
 const viewport=useWindowDimensions();
 const sectionVisible=useContext(ConnectionSectionVisibilityContext);
 const close=()=>{if(!busy)onClose();};
 if(!visible||!sectionVisible)return null;
 const touchWeb=Platform.OS==='web'&&typeof window!=='undefined'&&window.matchMedia?.('(any-pointer: coarse)')?.matches;
 if(Platform.OS==='web'&&viewport.width>APP_LAYOUT.compactMax&&!touchWeb)return <AppDesktopDialog title={title} onClose={close} dismissDisabled={busy} maxWidth={480} contentStyle={{gap:16}} testID="profile-connection-dialog">{children}</AppDesktopDialog>;
 return <Modal visible transparent animationType="fade" onRequestClose={close}>
  <ConnectionDialogBody title={title} busy={busy} onClose={close}>{children}</ConnectionDialogBody>
 </Modal>;
}

function ConnectionDialogBody({title,busy,onClose,children}:Omit<ConnectionDialogProps,'visible'>){
 const t=useAppSurfaceTheme(),insets=useSafeAreaInsets();
 const bounds=useRef<View>(null);
 const [keyboardInset,setKeyboardInset]=useState(0);
 const measureKeyboard=useHelpKeyboardInset(bounds,true,setKeyboardInset);
 return <View ref={bounds} collapsable={false} onLayout={measureKeyboard} style={{flex:1,backgroundColor:t.dark?'#00000085':'#17203352'}}>
  <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1,marginBottom:keyboardInset}}>
   <View style={{flex:1,justifyContent:'center',paddingHorizontal:16,paddingTop:insets.top+16,paddingBottom:(keyboardInset>0?0:insets.bottom)+16}}>
    <Pressable accessible={false} disabled={busy} onPress={onClose} style={StyleSheet.absoluteFill}/>
    <View testID="profile-connection-dialog" accessibilityViewIsModal style={{width:'100%',maxWidth:480,alignSelf:'center',minHeight:0,flexShrink:1,borderRadius:20,overflow:'hidden',backgroundColor:t.panel}}>
     <View style={{flexDirection:'row',alignItems:'center',gap:12,padding:16}}>
      <Text accessibilityRole="header" style={{flex:1,color:t.text,fontSize:20,lineHeight:27,fontWeight:'600'}}>{title}</Text>
      <Pressable {...appWebControlProps()} accessibilityRole="button" accessibilityLabel="Закрыть диалог" disabled={busy} onPress={onClose} style={({pressed})=>({width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center',backgroundColor:pressed?t.soft:'transparent',opacity:busy?.4:1})}><Ionicons name="close-outline" size={23} color={t.muted}/></Pressable>
     </View>
     <ScrollView keyboardShouldPersistTaps="handled" style={{minHeight:0,flexGrow:0,flexShrink:1,flexBasis:'auto'}} contentContainerStyle={{padding:20,paddingTop:0,gap:16}}>{children}</ScrollView>
    </View>
   </View>
  </KeyboardAvoidingView>
 </View>;
}
