import React from 'react';
import {StyleSheet,View,type LayoutChangeEvent} from 'react-native';

export type AppHeaderOverlayProps={
  children:React.ReactNode;
  backdrop:React.ReactNode;
  belowHeader?:React.ReactNode;
  topInset?:number;
  id?:string;
  backdropId?:string;
  backdropExtension?:number;
  onLayout?:(event:LayoutChangeEvent)=>void;
};

/** The same floating header and blur extent for service pages and viewers. */
export function AppHeaderOverlay({children,backdrop,belowHeader,topInset=0,id,backdropId,backdropExtension=36,onLayout}:AppHeaderOverlayProps){
  const separateBelowHeader = belowHeader !== undefined;
  const header = <>
    <View testID={backdropId} pointerEvents="none" style={[StyleSheet.absoluteFill,{bottom: 0 - backdropExtension}]}>{backdrop}</View>
    {children}
  </>;
  return <View testID={id} onLayout={onLayout} style={{position:'absolute',top:0,left:0,right:0,zIndex:2,paddingTop:separateBelowHeader ? 0 : topInset}}>
    {separateBelowHeader ? <View style={{paddingTop:topInset}}>{header}</View> : header}
    {belowHeader}
  </View>;
}
