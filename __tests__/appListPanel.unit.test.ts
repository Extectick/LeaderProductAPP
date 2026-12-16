import React from 'react';
import Renderer,{act} from 'react-test-renderer';
import {StyleSheet,Text,TextInput} from 'react-native';
jest.mock('../context/ThemeContext',()=>({useTheme:()=>({theme:'light'})}));
jest.mock('@expo/vector-icons',()=>({Ionicons:'Ionicons'}));
jest.mock('expo-blur',()=>({BlurTargetView:'BlurTargetView'}));
jest.mock('expo-linear-gradient',()=>({LinearGradient:'LinearGradient'}));
jest.mock('../components/ui/AppScreenBlur',()=>({AppBlurActivityContext:require('react').createContext(true),AppEdgeBlur:'EdgeBlur'}));
jest.mock('../components/ui/AppWebScrollbar',()=>({AppWebScrollbar:'Scrollbar'}));
import {AppListPanel,AppListPanelHeader,AppListPanelMenuButton,AppListPanelActionButton} from '../components/ui/AppListPanel';
import {AppConversationListRow} from '../components/ui/AppConversationListRow';

let tree:Renderer.ReactTestRenderer|undefined;
afterEach(async()=>{if(tree)await act(async()=>tree!.unmount());tree=undefined;});
const layout=(height:number)=>({nativeEvent:{layout:{height}}});

test('a colored edge overlays a list row without changing its layout or touch handling', async () => {
  const render = (edgeColor?: string) => React.createElement(AppConversationListRow, {
    edgeColor, ids: { root: 'row' }, children: React.createElement(Text, null, 'Заказ'),
  });
  await act(async () => { tree = Renderer.create(render()); });
  const row = () => tree!.root.findAllByProps({ testID: 'row' }).find(node => typeof node.props.style === 'function')!;
  const state = { pressed: false };
  const originalStyle = row().props.style(state);
  await act(async () => tree!.update(render('#BD3636')));
  const edge = tree!.root.findByProps({ testID: 'app-conversation-row-edge' });
  expect(row().props.style(state)).toEqual(originalStyle);
  expect(edge.props.pointerEvents).toBe('none');
  const edgeStyle = StyleSheet.flatten(edge.props.style);
  expect(edgeStyle).toMatchObject({
    position: 'absolute', left: 0, width: 5, opacity: 0.62,
    borderTopRightRadius: 5, borderBottomRightRadius: 5, backgroundColor: '#BD3636',
  });
  expect(edgeStyle.borderRadius).toBeUndefined();
  expect(edgeStyle.borderTopLeftRadius).toBeUndefined();
  expect(edgeStyle.borderBottomLeftRadius).toBeUndefined();
});

test('measured floating panels pad the existing list and bound its scrollbar without remounting it',async()=>{
  const onHeaderHeight=jest.fn(),onFooterHeight=jest.fn(),ref={current:null};let mounts=0;
  function List(props:any){React.useEffect(()=>{mounts++;},[]);return React.createElement('ExistingList',props);}
  await act(async()=>{tree=Renderer.create(React.createElement(AppListPanel,{header:'Header',footer:'Action',scrollId:'customers',scrollRef:ref,active:true,onHeaderHeight,onFooterHeight,
    renderList:padding=>React.createElement(List,padding)}));});
  const list=()=>tree!.root.findByType('ExistingList' as any),bar=()=>tree!.root.findByType('Scrollbar' as any);
  expect(list().props).toMatchObject({paddingTop:120,paddingBottom:72});
  expect(bar().props).toMatchObject({scrollRef:ref,scrollId:'customers',top:120,bottom:64,active:true});
  await act(async()=>{
    tree!.root.findByProps({testID:'app-list-panel-header'}).props.onLayout(layout(142));
    tree!.root.findByProps({testID:'app-list-panel-footer'}).props.onLayout(layout(80));
  });
  expect(list().props).toMatchObject({paddingTop:142,paddingBottom:88});
  expect(bar().props).toMatchObject({top:142,bottom:80});
  expect(onHeaderHeight).toHaveBeenLastCalledWith(142);expect(onFooterHeight).toHaveBeenLastCalledWith(80);
  expect(mounts).toBe(1);
  const headerBackdrop=tree!.root.findByProps({testID:'app-list-panel-header-backdrop'});
  const footerBackdrop=tree!.root.findByProps({testID:'app-list-panel-footer-backdrop'});
  expect(headerBackdrop.props.pointerEvents).toBe('none');
  expect(StyleSheet.flatten(headerBackdrop.props.style).bottom).toBe(-18);
  expect(footerBackdrop.props.pointerEvents).toBe('none');
  expect(StyleSheet.flatten(footerBackdrop.props.style).top).toBe(-10);
  expect(tree!.root.findAllByType('EdgeBlur' as any).map(node=>node.props)).toMatchObject([
    {edge:'bottom',featherSize:24,intensity:54,surfaceOpacity:0.84},
    {edge:'top',featherSize:24,intensity:54,surfaceOpacity:0.84},
  ]);
});

test('optional footer leaves a passive bottom fade; inactive retained panels disable blur and scrollbar',async()=>{
  const render=(active:boolean,footer?:React.ReactNode)=>React.createElement(AppListPanel,{header:'Header',footer,scrollId:'clients',scrollRef:{current:null},active,
    renderList:padding=>React.createElement('List',padding)});
  await act(async()=>{tree=Renderer.create(render(true));});
  expect(tree!.root.findByType('List' as any).props.paddingBottom).toBe(16);
  const fade=tree!.root.findByProps({testID:'app-list-panel-bottom-fade'});
  expect(fade.props.pointerEvents).toBe('none');expect(StyleSheet.flatten(fade.props.style).height).toBe(32);
  expect(tree!.root.findByType('Scrollbar' as any).props.bottom).toBe(0);
  await act(async()=>tree!.update(render(false,'Action')));
  expect(tree!.root.findAllByType('EdgeBlur' as any)).toHaveLength(0);
  expect(tree!.root.findByType('Scrollbar' as any).props.active).toBe(false);
  expect(tree!.root.findByType('List' as any).props.paddingBottom).toBe(72);
  await act(async()=>tree!.update(render(true)));
  expect(tree!.root.findByType('List' as any).props.paddingBottom).toBe(16);
  expect(tree!.root.findAllByType('EdgeBlur' as any)).toHaveLength(2);
});

test('gradient backdrops preserve the insets without a native blur capture target',async()=>{
  const render=(active:boolean)=>React.createElement(AppListPanel,{
    header:'Header', footer:'Action', active, backdropMode:'gradient',
    scrollId:'orders', scrollRef:{current:null}, footerBackdropHeight:48,
    renderList:padding=>React.createElement('List',padding),
  });
  await act(async()=>{tree=Renderer.create(render(true));});
  expect(tree!.root.findAllByType('BlurTargetView' as any)).toHaveLength(0);
  expect(tree!.root.findAllByType('EdgeBlur' as any)).toHaveLength(0);
  expect(tree!.root.findByType('List' as any).props).toMatchObject({paddingTop:120,paddingBottom:72});
  const gradients=()=>tree!.root.findAllByType('LinearGradient' as any).map(node=>node.props);
  expect(gradients()).toMatchObject([
    {pointerEvents:'none',start:{x:0.5,y:0},end:{x:0.5,y:1},locations:[0,1-24/138,1]},
    {pointerEvents:'none',start:{x:0.5,y:1},end:{x:0.5,y:0},colors:['#F7F9FC','#F7F9FC','#F7F9FC00']},
  ]);
  await act(async()=>tree!.update(render(false)));
  expect(gradients()).toHaveLength(0);
  expect(tree!.root.findByType('List' as any).props).toMatchObject({paddingTop:120,paddingBottom:72});
});

test('the extended header blur overlays the list without changing its insets or enabling footer blur', async () => {
  await act(async () => {
    tree = Renderer.create(React.createElement(AppListPanel, {
      header: 'Header', footer: 'Action', active: true, scrollId: 'orders', scrollRef: { current: null },
      headerBackdropExtension: 18, headerEdgeMaterial: { featherSize: 24, surfaceOpacity: 0.84 },
      footerBackdropMode: 'gradient', renderList: padding => React.createElement('List', padding),
    }));
  });
  await act(async () => {
    tree!.root.findByProps({ testID: 'app-list-panel-header' }).props.onLayout(layout(142));
  });
  const headerBackdrop = tree!.root.findByProps({ testID: 'app-list-panel-header-backdrop' });
  expect(StyleSheet.flatten(headerBackdrop.props.style).bottom).toBe(-18);
  expect(tree!.root.findByType('EdgeBlur' as any).props).toMatchObject({ edge: 'bottom', featherSize: 24, surfaceOpacity: 0.84 });
  expect(tree!.root.findByType('LinearGradient' as any).props.testID).toBe('app-list-edge-gradient-top');
  expect(tree!.root.findByType('BlurTargetView' as any).findByType('List' as any).props)
    .toMatchObject({ paddingTop: 142, paddingBottom: 72 });
});

test('shared header exposes controlled search and real context action; optional footer respects locks',async()=>{
  const query=jest.fn(),menu=jest.fn(),create=jest.fn();
  await act(async()=>{tree=Renderer.create(React.createElement(React.Fragment,null,
    React.createElement(AppListPanelHeader,{title:'Клиенты',value:'Тест',onChangeText:query,searchLabel:'Найти клиента',trailing:React.createElement(AppListPanelMenuButton,{label:'Меню клиентов',onPress:menu,expanded:true})}),
    React.createElement(AppListPanelActionButton,{text:'Новый заказ',onPress:create,disabled:true})));
  });
  await act(async()=>tree!.root.findByType(TextInput).props.onChangeText('123'));
  expect(query).toHaveBeenLastCalledWith('123');
  await act(async()=>tree!.root.findByProps({accessibilityLabel:'Очистить поиск'}).props.onPress());
  expect(query).toHaveBeenLastCalledWith('');
  const button=tree!.root.findByProps({accessibilityLabel:'Меню клиентов'});
  expect(button.props.accessibilityState.expanded).toBe(true);await act(async()=>button.props.onPress());expect(menu).toHaveBeenCalledTimes(1);
  const footer=tree!.root.findByType(AppListPanelActionButton);
  expect(footer.findAll(node=>node.props.accessibilityRole==='button').some(node=>node.props.disabled&&node.props.accessibilityState.disabled)).toBe(true);
  expect(create).not.toHaveBeenCalled();
});

test('a lightweight header releases the blur without replacing the scroll target or its list', async () => {
  const ref = {current: null};
  const render = (lightweightHeader: boolean) => React.createElement(AppListPanel, {
    active: true, scrollRef: ref, scrollId: 'orders', header: 'Header', footer: 'Action',
    lightweightHeader,
    renderList: padding => React.createElement('OrderRows', padding),
  });
  await act(async () => { tree = Renderer.create(render(false)); });
  const list = tree!.root.findByType('OrderRows' as any);
  const target = tree!.root.findByType('BlurTargetView' as any);
  await act(async () => tree!.update(render(true)));
  expect(tree!.root.findByType('OrderRows' as any)).toBe(list);
  expect(tree!.root.findByType('BlurTargetView' as any)).toBe(target);
  expect(tree!.root.findByProps({testID: 'app-list-edge-gradient-bottom'})).toBeDefined();
  expect(tree!.root.findByProps({testID: 'app-list-edge-gradient-top'})).toBeDefined();
  expect(tree!.root.findAllByType('EdgeBlur' as any)).toHaveLength(0);
});
