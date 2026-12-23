import React from 'react';
import {Modal,Pressable,StyleSheet,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {appWebControlProps,appWebControlContentProps} from './appWebInteraction';

export type AppActionMenuProps={
  children:React.ReactNode;
  colors:{elevated:string;line:string};
  reducedMotion?:boolean;
  onClose:()=>void;
  label:string;
  testID:string;
  top:number;
  left?:number;
  right?:number;
  width:number;
};

export function AppActionMenu({children,colors:c,reducedMotion=false,onClose,label,testID,top,left,right,width}:AppActionMenuProps){
  return <Modal transparent visible animationType={reducedMotion?'none':'fade'} onRequestClose={onClose} statusBarTranslucent>
    <View testID={`${testID}-overlay`} style={{flex:1}}>
      <Pressable testID={`${testID}-dismiss`} accessibilityRole="button" accessibilityLabel={label} onPress={onClose} style={StyleSheet.absoluteFill}/>
      <View testID={testID} accessibilityViewIsModal style={{position:'absolute',top,left,right,width,maxWidth:'94%',padding:4,backgroundColor:c.elevated,borderRadius:14,borderWidth:1,borderColor:c.line,elevation:8,shadowColor:'#000',shadowOpacity:.16,shadowRadius:12,shadowOffset:{width:0,height:4}}}>{children}</View>
    </View>
  </Modal>;
}

export type AppActionMenuItemProps={
  colors:{text:string;soft:string;muted?:string;danger?:string};
  label:string;
  accessibilityLabel?:string;
  icon:keyof typeof Ionicons.glyphMap;
  trailing?:keyof typeof Ionicons.glyphMap;
  destructive?:boolean;
  onPress:()=>void;
  disabled?:boolean;
  testID?:string;
};

export function AppActionMenuItem({
  colors:c,label,accessibilityLabel=label,icon,trailing,destructive=false,onPress,disabled=false,testID,
}:AppActionMenuItemProps){
  const foreground=destructive ? c.danger??c.text : c.text;
  return <Pressable {...appWebControlProps('row')} testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={({pressed})=>({minHeight:48,paddingHorizontal:12,borderRadius:10,flexDirection:'row',alignItems:'center',gap:12,opacity:disabled ? .38 : 1,backgroundColor:pressed?c.soft:'transparent'})}>
    <Ionicons {...appWebControlContentProps()} name={icon} size={22} color={foreground}/>
    <Text {...appWebControlContentProps()} style={{flexShrink:1,flexGrow:trailing?1:0,color:foreground,fontSize:16,lineHeight:22}}>{label}</Text>
    {trailing ? <Ionicons {...appWebControlContentProps()} name={trailing} size={14} color={c.muted??c.text} accessible={false}/> : null}
  </Pressable>;
}
