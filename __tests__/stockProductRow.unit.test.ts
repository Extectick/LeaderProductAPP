jest.mock('moti/skeleton', () => ({Skeleton: 'Skeleton'}));
jest.mock('../context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {StockProductRow} from '../src/features/stockBalances/StockProductRow';
jest.mock('react-native',()=>{
  const React=require('react');
  const host=(name:string)=>({children,...props}:any)=>React.createElement(name,props,children);
  return{View:host('View'),Pressable:host('Pressable'),StyleSheet:{create:(s:any)=>s}};
});
jest.mock('react-native-paper',()=>({Text:'Text'}));
jest.mock('expo-image',()=>({Image:'Image'}));
jest.mock('@expo/vector-icons',()=>({MaterialCommunityIcons:'Icon'}));
it('opens the card from the row and all content, but only the image from the photo',()=>{
  const item={guid:'p',name:'Товар',imageThumbUrl:'https://example.invalid/photo.jpg',inStock:5,reserved:1,available:4} as any;
  const onOpen=jest.fn(),onOpenImages=jest.fn(),stopPropagation=jest.fn();
  let view!:TestRenderer.ReactTestRenderer;
  act(()=>{view=TestRenderer.create(React.createElement(StockProductRow,{item,onOpen,onOpenImages}));});
  const buttons=view.root.findAllByType('Pressable' as any);
  const row=buttons.find(n=>!n.props.accessibilityRole)!;
  act(()=>row.props.onPress());
  expect(onOpen).toHaveBeenCalledTimes(1);
  onOpen.mockClear();
  const content=buttons.find(n=>n.props.accessibilityLabel==='Остатки Товар')!;
  expect(content.findByProps({pointerEvents:'none'})).toBeTruthy();
  act(()=>content.props.onPress({stopPropagation}));
  expect(onOpen).toHaveBeenCalledTimes(1);expect(stopPropagation).toHaveBeenCalledTimes(1);
  onOpen.mockClear();stopPropagation.mockClear();
  act(()=>buttons.find(n=>n.props.accessibilityLabel==='Изображение Товар')!.props.onPress({stopPropagation}));
  expect(onOpenImages).toHaveBeenCalledWith(item);expect(onOpen).not.toHaveBeenCalled();expect(stopPropagation).toHaveBeenCalledTimes(1);
  act(()=>view.unmount());
});


it('incoming cost shows skeleton only for pending unknown cost, then value or dash', () => {
  const item = {guid: 'p', name: 'Товар', inStock: 5, reserved: 1, available: 4, incomingCost: null, incomingCostPending: true} as any;
  let view!: TestRenderer.ReactTestRenderer;
  const render = (value: any) => React.createElement(StockProductRow, {item: value, onOpen: jest.fn(), onOpenImages: jest.fn()});
  act(() => {view = TestRenderer.create(render(item));});
  expect(view.root.findAllByType('Skeleton' as any)).toHaveLength(1);
  expect(view.root.findAllByType('View' as any).some(node => node.props.accessibilityLabel === 'Входящая цена: загружается')).toBe(true);
  act(() => view.update(render({...item, incomingCost: {price: 100, currency: 'RUB', source: 'RECEIPT_PRICE'}})));
  expect(view.root.findAllByType('Skeleton' as any)).toHaveLength(0);
  act(() => view.update(render({...item, incomingCostPending: false})));
  expect(view.root.findAllByType('Skeleton' as any)).toHaveLength(0);
  expect(view.root.findAllByType('Text' as any).some(node => node.props.children === '—')).toBe(true);
  act(() => view.unmount());
});
