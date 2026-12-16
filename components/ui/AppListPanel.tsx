import React,{forwardRef,useRef,useState,useEffect} from 'react';
import {Keyboard,Platform,Pressable,StyleSheet,Text,View,type LayoutChangeEvent} from 'react-native';
import {BlurTargetView} from 'expo-blur';
import {LinearGradient} from 'expo-linear-gradient';
import {Ionicons} from '@expo/vector-icons';
import {AppBlurActivityContext,AppEdgeBlur} from './AppScreenBlur';
import {AppHeaderOverlay} from './AppHeaderOverlay';
import {AppWorkspaceHeader} from './AppWorkspaceHeader';
import {APP_TOOLBAR_LAYOUT} from './appToolbarLayout';
import {PANEL_BLUR, PANEL_BLUR_EXTENSION, type AppEdgeBlurMaterial} from './appBlurTokens';
import {AppSearchField} from './AppSearchField';
import {AppWebScrollbar,type AppWebScrollbarProps} from './AppWebScrollbar';
import {useAppSurfaceTheme} from './appSurfaceTokens';
import {useAppListPanelState,type AppListLoadState,type AppListBindings} from './AppListPanelState';
import {appWebControlProps,appWebControlContentProps} from './appWebInteraction';

export type AppListPanelInsets={paddingTop:number;paddingBottom:number};
export type AppListPanelListProps=AppListPanelInsets&AppListBindings;
type ListBackdropMode='blur'|'gradient';
export type AppListPanelProps={
  header:React.ReactNode;belowHeader?:React.ReactNode;footer?:React.ReactNode;
  lightweightHeader?:boolean;backdropMode?:ListBackdropMode;footerBackdropMode?:ListBackdropMode;
  headerBackdropExtension?:number;headerEdgeMaterial?:Partial<AppEdgeBlurMaterial>;
  renderList:(insets:AppListPanelListProps)=>React.ReactNode;
  loadState?:AppListLoadState;
  scrollRef:AppWebScrollbarProps['scrollRef'];scrollId:string;active:boolean;
  topInset?:number;bottomInset?:number;headerKey?:string;initialHeaderHeight?:number;initialFooterHeight?:number;
  footerContentHeight?:number;footerHorizontalInset?:number;footerBackdropHeight?:number;footerEdgeMaterial?:Partial<AppEdgeBlurMaterial>;
  onHeaderHeight?:(height:number)=>void;onFooterHeight?:(height:number)=>void;
  scrollbarLabel?:string;
  ids?:{root?:string;viewport?:string;header?:string;backdrop?:string;footer?:string;scrollbar?:string;thumb?:string};
};



function ListEdgeGradient({edge, color, height, feather}: {
  edge:'top'|'bottom'; color:string; height:number; feather:number;
}) {
  const fadeStart = height > 0 ? Math.max(0, 1 - feather / height) : 0;
  const transparent = `${color}00`;
  return <LinearGradient
    testID={`app-list-edge-gradient-${edge}`}
    pointerEvents="none"
    colors={fadeStart > 0 ? [color, color, transparent] : [color, transparent]}
    locations={fadeStart > 0 ? [0, fadeStart, 1] : [0, 1]}
    start={{x:0.5,y:edge==='top'?1:0}}
    end={{x:0.5,y:edge==='top'?0:1}}
    style={StyleSheet.absoluteFill}
  />;
}

/** Shared list chrome. Each screen retains its own list, data and scroll owner. */
export function AppListPanel({header,belowHeader,footer,lightweightHeader=false,backdropMode='blur',renderList,scrollRef,scrollId,active,topInset=0,bottomInset=0,headerKey='default',
  initialHeaderHeight=120+topInset,initialFooterHeight=64+bottomInset,headerBackdropExtension=PANEL_BLUR_EXTENSION,headerEdgeMaterial,
  footerContentHeight,footerHorizontalInset=APP_TOOLBAR_LAYOUT.inset,footerBackdropHeight,footerEdgeMaterial,footerBackdropMode=lightweightHeader?'gradient':backdropMode,
  onHeaderHeight,onFooterHeight,scrollbarLabel,loadState,ids={}}:AppListPanelProps){
  const colors=useAppSurfaceTheme(),target=useRef<View|null>(null);
  const [headerMeasurement,setHeaderMeasurement]=useState({topInset,key:headerKey,height:initialHeaderHeight});
  const [measuredFooterHeight,setMeasuredFooterHeight]=useState<number>();
  const [keyboardVisible,setKeyboardVisible]=useState(()=>Boolean(Keyboard.isVisible?.())&&(Keyboard.metrics?.()?.height??0)>0);
  useEffect(()=>{
    if(!active||!bottomInset)return;
    setKeyboardVisible(Boolean(Keyboard.isVisible?.())&&(Keyboard.metrics?.()?.height??0)>0);
    const show=Keyboard.addListener(Platform.OS==='ios'?'keyboardWillShow':'keyboardDidShow',event=>setKeyboardVisible(event.endCoordinates.height>0));
    const hide=Keyboard.addListener(Platform.OS==='ios'?'keyboardWillHide':'keyboardDidHide',()=>setKeyboardVisible(false));
    return()=>{show.remove();hide.remove();};
  },[active,bottomInset]);
  const hasFooter=footer!==undefined&&footer!==null&&footer!==false;
  const headerHeight=headerMeasurement.topInset===topInset&&headerMeasurement.key===headerKey?headerMeasurement.height:initialHeaderHeight;
  const safeBottom=active&&keyboardVisible?0:bottomInset;
  const footerPaddingBottom=8+safeBottom;
  const footerHeight=footerContentHeight===undefined
    ?measuredFooterHeight??initialFooterHeight:footerContentHeight+8+footerPaddingBottom;
  const listInsets={paddingTop:headerHeight,paddingBottom:hasFooter?footerHeight+8:16+safeBottom};
  const listState=useAppListPanelState(loadState,active,listInsets);
  const measureHeader=(event:LayoutChangeEvent)=>{
    const height=event.nativeEvent.layout.height;if(height<=0)return;
    setHeaderMeasurement(previous=>previous.topInset===topInset&&previous.key===headerKey&&Math.abs(previous.height-height)<.5?previous:{topInset,key:headerKey,height});
    onHeaderHeight?.(height);
  };
  const measureFooter=(event:LayoutChangeEvent)=>{
    const height=event.nativeEvent.layout.height;if(height<=0)return;
    if(footerContentHeight===undefined)setMeasuredFooterHeight(previous=>previous!==undefined&&Math.abs(previous-height)<.5?previous:height);
    onFooterHeight?.(height);
  };
  const usesBlur=backdropMode==='blur'||footerBackdropMode==='blur';
  const viewportProps={
    testID:ids.viewport??'app-list-panel-viewport',
    style:{flex:1,minHeight:0},
    children:renderList({...listInsets,...listState}),
  };
  const backdrop=(mode:ListBackdropMode, edge:'top'|'bottom', material:AppEdgeBlurMaterial, height:number)=>active
    ? mode==='gradient'
      ? <ListEdgeGradient edge={edge} color={colors.background} height={height} feather={material.featherSize}/>
      : <AppEdgeBlur target={target} edge={edge} dark={colors.dark} backgroundColor={colors.background} {...material}/>
    : null;
  return <AppBlurActivityContext.Provider value={active}>
    <View testID={ids.root??'app-list-panel'} style={{flex:1,minHeight:0,minWidth:0,overflow:'hidden',backgroundColor:colors.background}}>
      {usesBlur ? <BlurTargetView ref={target} {...viewportProps}/> : <View {...viewportProps}/>}
      <AppHeaderOverlay id={ids.header??'app-list-panel-header'} backdropId={ids.backdrop??'app-list-panel-header-backdrop'}
        topInset={topInset} onLayout={measureHeader} belowHeader={belowHeader} backdropExtension={headerBackdropExtension}
        backdrop={backdrop(lightweightHeader?'gradient':backdropMode,'bottom',{...PANEL_BLUR,...headerEdgeMaterial},headerHeight+headerBackdropExtension)}>
        {header}
      </AppHeaderOverlay>
      {hasFooter?<View testID={ids.footer??'app-list-panel-footer'}
        onLayout={footerContentHeight===undefined||onFooterHeight?measureFooter:undefined} pointerEvents="box-none"
        style={{position:'absolute',bottom:0,left:0,right:0,paddingHorizontal:footerHorizontalInset,paddingTop:8,paddingBottom:footerPaddingBottom}}>
        <View testID="app-list-panel-footer-backdrop" pointerEvents="none" style={footerBackdropHeight===undefined
          ?[StyleSheet.absoluteFill,{top:8-PANEL_BLUR_EXTENSION}]
          :{position:'absolute',left:0,right:0,bottom:0,height:footerBackdropHeight+footerPaddingBottom}}>
          {backdrop(footerBackdropMode,'top',{...PANEL_BLUR,...footerEdgeMaterial},
            footerBackdropHeight===undefined ? Math.max(0,footerHeight-8+PANEL_BLUR_EXTENSION) : footerBackdropHeight+footerPaddingBottom)}
        </View>
        {footer}
      </View>:<View testID="app-list-panel-bottom-fade" pointerEvents="none" style={{position:'absolute',bottom:0,left:0,right:0,height:32+safeBottom}}>
        {backdrop(footerBackdropMode,'top',{...PANEL_BLUR},32+safeBottom)}
      </View>}
      <AppWebScrollbar scrollRef={scrollRef} scrollId={scrollId} top={headerHeight} bottom={hasFooter?footerHeight:0} active={active}
        colors={colors} label={scrollbarLabel} testID={ids.scrollbar} thumbTestID={ids.thumb}/>
    </View>
  </AppBlurActivityContext.Provider>;
}

export function AppListPanelHeader({title,caption,captionIcon,captionTrailing,value,onChangeText,searchLabel,disabled=false,autoFocus=false,leading,trailing,renderToolbar,searchProps}: {
  title?:string;value:string;onChangeText:(value:string)=>void;searchLabel:string;disabled?:boolean;autoFocus?:boolean;
  caption?:string;captionIcon?:React.ReactNode;captionTrailing?:React.ReactNode;
  leading?:React.ReactNode;trailing?:React.ReactNode;renderToolbar?:(children:React.ReactNode)=>React.ReactNode;
  searchProps?:Pick<React.ComponentProps<typeof AppSearchField>,'placeholder'|'loading'|'onClear'|'inputProps'|'inputRef'>;
}){
  const colors=useAppSurfaceTheme();
  const search=<AppSearchField value={value} onChangeText={onChangeText} label={searchLabel} colors={colors} disabled={disabled} autoFocus={autoFocus} {...searchProps}/>;
  // Use the toolbar's bottom spacing for the compact title row above the search.
  const topRow=caption?<View style={listHeaderStyles.caption}>
    {captionIcon}
    <Text accessibilityRole="header" numberOfLines={1} maxFontSizeMultiplier={1.15}
      style={[listHeaderStyles.captionText,{color:colors.text}]}>{caption}</Text>
    {captionTrailing}
  </View>:undefined;
  return <>
    {title?<View style={{paddingHorizontal:APP_TOOLBAR_LAYOUT.inset,paddingTop:18,paddingBottom:8}}>
      <Text accessibilityRole="header" style={{color:colors.text,fontSize:22,lineHeight:26,fontWeight:'600',includeFontPadding:false}}>{title}</Text>
    </View>:null}
    {renderToolbar?renderToolbar(search):<AppWorkspaceHeader colors={colors} leading={leading} trailing={trailing} topRow={topRow}>{search}</AppWorkspaceHeader>}
  </>;
}

const listHeaderStyles=StyleSheet.create({
  caption:{height:APP_TOOLBAR_LAYOUT.bottom,paddingBottom:2,flexDirection:'row',alignItems:'center',gap:5},
  captionText:{fontSize:10,lineHeight:12,fontWeight:'600',flexShrink:1,includeFontPadding:false},
});

export const AppListPanelMenuButton=forwardRef<View,{onPress:()=>void;label:string;expanded?:boolean;disabled?:boolean;color?:string}>(
  function AppListPanelMenuButton({onPress,label,expanded=false,disabled=false,color},ref){
    const colors=useAppSurfaceTheme();
    return <Pressable {...appWebControlProps()} ref={ref} accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{expanded,disabled}} disabled={disabled} onPress={onPress}
      style={({pressed})=>({width:APP_TOOLBAR_LAYOUT.actionSize,height:APP_TOOLBAR_LAYOUT.actionSize,borderRadius:APP_TOOLBAR_LAYOUT.actionSize/2,backgroundColor:colors.panel,alignItems:'center',justifyContent:'center',opacity:disabled ? .38 : pressed ? .65 : 1})}>
      <Ionicons {...appWebControlContentProps()} name="ellipsis-horizontal" size={24} color={color??colors.text}/>
    </Pressable>;
  });

export function AppListPanelActionButton({text,icon='add-outline',onPress,disabled=false}: {
  text:string;icon?:React.ComponentProps<typeof Ionicons>['name'];onPress:()=>void;disabled?:boolean;
}){
  const colors=useAppSurfaceTheme();
  return <Pressable {...appWebControlProps('filled')} accessibilityRole="button" accessibilityLabel={text} accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
    style={({pressed})=>({height:48,borderRadius:24,backgroundColor:disabled?colors.elevated:colors.accent,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,opacity:pressed&&!disabled ? .8 : 1})}>
    <Ionicons {...appWebControlContentProps()} name={icon} size={22} color={disabled?colors.muted:'#FFF'}/>
    <Text {...appWebControlContentProps()} style={{color:disabled?colors.muted:'#FFF',fontSize:14}}>{text}</Text>
  </Pressable>;
}
