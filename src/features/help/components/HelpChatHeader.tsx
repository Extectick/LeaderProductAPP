import React from 'react';
import {TextInput,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {HelpHeaderFrame} from './HelpHeaderFrame';
import type {HelpConnectionPhase} from '../helpConnectionState';
import {useHelpTheme} from '../helpTheme';
import {HelpMoreCloseButton} from './HelpMoreCloseButton';
import {HelpTicketHeading} from './HelpTicketHeading';

export {HelpMoreCloseButton} from './HelpMoreCloseButton';

export type HelpChatSearchFieldProps = {
  query:string;onQueryChange:(query:string)=>void;onClose:()=>void;onSubmit?:()=>void;autoFocus?:boolean;
};

export function HelpChatHeader({title,meta,number,numberDetail,status,onBack,onMenu,menuAnchorRef,onSearch,search,menuActive=false,connecting=false,connectionPhase,onReconnect,backLabel,backIcon}:{title:string;meta:string;number?:number;numberDetail?:string;status?:'OPEN'|'CLOSED';onBack?:()=>void;backLabel?:string;backIcon?:React.ComponentProps<typeof Ionicons>['name'];onMenu?:()=>void;menuAnchorRef?:React.RefObject<View|null>;onSearch?:()=>void;search?:HelpChatSearchFieldProps;menuActive?:boolean;connecting?:boolean;connectionPhase?:HelpConnectionPhase;onReconnect?:()=>void}) {
  const c=useHelpTheme();
  return <HelpHeaderFrame reserveEyebrow eyebrow={number===undefined?undefined:[`#${number}`,numberDetail].filter(Boolean).join(' · ')} connecting={connecting} connectionPhase={connectionPhase} onReconnect={onReconnect} onBack={search?.onClose??onBack} backLabel={search?undefined:backLabel} backIcon={search?undefined:backIcon} trailing={search||onMenu ? <HelpMoreCloseButton key="menu" anchorRef={menuAnchorRef} active={Boolean(search)||menuActive} activeLabel={search ? 'Закрыть поиск' : 'Закрыть меню обращения'} onPress={search?.onClose??onMenu!}/> : undefined}>
    {!search&&status?<View testID="help-header-status" accessible accessibilityRole="image" accessibilityLabel={status==='CLOSED'?'Обращение закрыто':'Обращение открыто'} style={{marginRight:9}}><Ionicons name={status==='CLOSED'?'checkmark-circle-outline':'chatbubble-ellipses-outline'} size={21} color={c.muted}/></View>:null}
    <View key="content" style={{flex:1,minWidth:0,justifyContent:'center',gap:1}}>
      {search ? <View style={{height:48,flexDirection:'row',alignItems:'center'}}><Ionicons name="search-outline" size={20} color={c.muted} accessible={false}/><TextInput testID="help-chat-search-input" accessibilityLabel="Поиск в переписке" value={search.query} onChangeText={search.onQueryChange} onSubmitEditing={search.onSubmit} autoFocus={search.autoFocus??false} placeholder="Поиск в переписке" placeholderTextColor={c.muted} autoCapitalize="none" autoCorrect={false} returnKeyType="search" clearButtonMode="never" maxLength={100} style={{flex:1,minWidth:0,height:48,paddingHorizontal:8,paddingVertical:0,color:c.text,fontSize:16,includeFontPadding:false}}/></View> : <HelpTicketHeading title={title} meta={meta}/>}
    </View>
  </HelpHeaderFrame>;
}
