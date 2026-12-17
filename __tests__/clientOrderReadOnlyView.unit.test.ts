import { MISSING_SELLING_PRICE_MESSAGE } from '../src/features/clientOrders/clientOrdersShared';
jest.mock('../components/AppHeader', () => ({ AppHeader: 'AppHeader' }));
jest.mock('moti/skeleton', () => ({Skeleton: 'Skeleton'}));
jest.mock('@shopify/flash-list', () => ({ FlashList: 'FlashList' }));
import React from 'react';
import TestRenderer,{act} from 'react-test-renderer';
import {FlatList,Keyboard,Platform,ScrollView,StyleSheet} from 'react-native';
jest.mock('../hooks/useThemeColor',()=>({useThemeColor:(_props:any,key:string)=>require('../constants/Colors').Colors.light[key]}));
jest.mock('../src/features/clientOrders/hooks/useClientOrdersWorkspace',()=>({useClientOrdersWorkspace:()=>{throw new Error('Read-only cards must not mount the mutable workspace');}}));
jest.mock('../src/features/clientOrders/hooks/useCustomerPurchaseHistory',()=>({}));
jest.mock('../src/features/clientOrders/hooks/useOrderShareActions',()=>({}));
jest.mock('../src/features/clientOrders/hooks/useOrderAction',()=>({}));
jest.mock('../utils/clientOrdersService',()=>({}));
jest.mock('../src/features/productCatalog',()=>({}));
jest.mock('../src/features/clientOrders/ClientOrdersPager',()=>({__esModule:true,default:'Pager'}));
jest.mock('../src/features/clientOrders/screen/mobile/SearchPickerScreen',()=>({SearchPickerScreen: 'SearchPickerScreen'}));
jest.mock('../src/features/clientOrders/screen/mobile/FilterLookupPickerPanel',()=>({}));
jest.mock('../src/features/clientOrders/screen/mobile/ProductImageGalleryModal',()=>({getProductGalleryImages:()=>[]}));
jest.mock('../src/features/clientOrders/screen/mobile/ClientOrdersMobileUi',()=>({
  PickerBottomSheet: 'Sheet', PickerBottomSheetTextInput: 'SheetInput', PickerBottomSheetScrollView: 'SheetScroll',
}));
jest.mock('../src/features/clientOrders/screen/mobile/OfflineDataBanner',()=>({}));
jest.mock('../src/features/clientOrders/screen/mobile/OrdersListHeader',()=>({}));
jest.mock('../src/features/clientOrders/screen/mobile/OrdersListDock',()=>({}));
jest.mock('../src/features/help/components/HelpPrimitives',()=>({}));
jest.mock('../src/features/clientOrders/screen/SendDeviceOrdersButton',()=>({}));
jest.mock('../src/features/clientOrders/assets/onec-company-logo.svg',()=> 'Logo');
jest.mock('../src/features/clientOrders/lib/clientOrderInvoices',()=>({}));
jest.mock('../src/shared/appUpdate/automaticUpdateChecks',()=>({}));
jest.mock('../components/ui/ContextMenuTrigger',()=>({__esModule:true,default:({children}:any)=>children}));
jest.mock('../components/ui/LiquidGlassSurface',()=>({LiquidGlassSurface:({children}:any)=>children}));
jest.mock('../components/ui/DateTimeInput',()=>({__esModule:true,default:'DateTimeInput'}));
jest.mock('@expo/vector-icons',()=>({MaterialCommunityIcons:'Icon'}));
jest.mock('react-native-paper',()=>({Text:'Text',TextInput:'TextInput',ActivityIndicator:'ActivityIndicator'}));
import {ClientOrderReadOnlyView, ProductLineEditorSheet} from '../src/features/clientOrders/ClientOrdersMobileScreen';
import {OrderProfitBadge} from '../src/features/clientOrders/components/OrderProfitBadge';
import type {ClientOrder} from '../utils/clientOrdersService';
const order={guid:'b8b8cb5c-d9b9-11f1-9d3e-f6ac37589664',source:'ONEC',sourceBaseKey:'torg2026',readOnly:true,currency:'EUR',
 totalAmount:95,items:[{product:{guid:'11111111-1111-4111-8111-111111111111',name:'Товар'},quantity:2,price:50,lineAmount:95}],events:[]} as ClientOrder;
let view:TestRenderer.ReactTestRenderer;
afterEach(async()=>{if(view)await act(async()=>view.unmount());});

test('viewer uses supplied native scroll owners, reserves its header and reports live offsets for close gestures',async()=>{
 const onScrollOffsetChange=jest.fn();
 const ViewerList=React.forwardRef<any,any>((props,ref)=>React.createElement('ViewerList',{...props,ref}));
 const ViewerScroll=({children,...props}:any)=>React.createElement('ViewerScroll',props,children);
 await act(async()=>{view=TestRenderer.create(React.createElement(ClientOrderReadOnlyView,{order,ListComponent:ViewerList,ScrollComponent:ViewerScroll,contentTopInset:92,scrollOffset:140,onScrollOffsetChange}));});
 expect(StyleSheet.flatten(view.root.findByProps({testID:'client-order-readonly-view'}).props.style).marginTop).toBe(92);
 const list=view.root.findByType('ViewerList' as any);expect(list.props.contentOffset).toEqual({x:0,y:140});expect(list.props.data[0]).toMatchObject({productName:'Товар',readOnlyLineAmount:95});
 expect(StyleSheet.flatten(list.props.contentContainerStyle).paddingHorizontal).toBeUndefined();
 expect(list.props.renderItem({item:list.props.data[0],index:0}).props.frameStyle).toMatchObject({width:'100%',paddingHorizontal:16});
 act(()=>list.props.onScroll({nativeEvent:{contentOffset:{y:250}}}));expect(onScrollOffsetChange).toHaveBeenLastCalledWith(250);
 await act(async()=>view.root.findAll(node=>node.props.accessibilityRole==='tab'&&typeof node.props.onPress==='function')[0].props.onPress());
 expect(onScrollOffsetChange).toHaveBeenLastCalledWith(0);expect(view.root.findAllByType('ViewerList' as any)).toHaveLength(0);
 const header=view.root.findByType('ViewerScroll' as any);act(()=>header.props.onScroll({nativeEvent:{contentOffset:{y:-10}}}));expect(onScrollOffsetChange).toHaveBeenLastCalledWith(0);
 expect(header.props.children.props.readOnlyPresentation).toBe(true);
});

test('ordinary linked service keeps its native defaults and unmodified header spacing',async()=>{
 await act(async()=>{view=TestRenderer.create(React.createElement(ClientOrderReadOnlyView,{order}));});
 expect(StyleSheet.flatten(view.root.findByProps({testID:'client-order-readonly-view'}).props.style).marginTop).toBe(0);
 expect(view.root.findAllByType(FlatList)).toHaveLength(1);
 await act(async()=>view.root.findAll(node=>node.props.accessibilityRole==='tab'&&typeof node.props.onPress==='function')[0].props.onPress());
 expect(view.root.findAllByType(ScrollView)).toHaveLength(1);
});

test('the counterparty field fills the scroll gutter while keeping its content aligned', async () => {
  const ViewerScroll = ({ children, ...props }: any) => React.createElement('ViewerScroll', props, children);
  await act(async () => {
    view = TestRenderer.create(React.createElement(ClientOrderReadOnlyView, { order, ScrollComponent: ViewerScroll }));
  });
  await act(async () => view.root.findAll(node => node.props.accessibilityRole === 'tab' && typeof node.props.onPress === 'function')[0].props.onPress());
  const section = view.root.findByType('ViewerScroll' as any).props.children;
  const openPicker = jest.fn(), patchDraft = jest.fn();
  const readOnlyComment = view.root.findAllByProps({ testID: 'client-order-comment-field' })[0];
  expect(readOnlyComment.findAllByProps({ accessibilityLabel: 'Комментарий' })).toHaveLength(0);
  await act(async () => view.update(React.cloneElement(section, {
    horizontalInset: 8, openPicker,
    workspace: { ...section.props.workspace, readOnly: false, mutationLocked: false, patchDraft },
  })));

  const field = view.root.findByProps({ label: 'Контрагент' })
    .find(node => node.props.accessibilityRole === 'button' && typeof node.props.style === 'function');
  expect(view.root.findAll(node => StyleSheet.flatten(node.props.style)?.marginHorizontal === -8).length).toBeGreaterThan(0);
  expect(StyleSheet.flatten(field.props.style({ pressed: true }))).toMatchObject({
    paddingHorizontal: 8, backgroundColor: '#EAF2FF', borderBottomColor: '#BD3636',
  });
  expect(StyleSheet.flatten(field.props.style({ pressed: false })).backgroundColor).toBe('transparent');
  act(() => field.props.onPress());
  expect(openPicker).toHaveBeenCalledWith('counterparty');

  const commentField = view.root.findAllByProps({ testID: 'client-order-comment-field' })[0];
  const input = commentField.findAllByProps({ accessibilityLabel: 'Комментарий' })[0];
  expect(input.props).toMatchObject({ multiline: true, value: '', editable: true });
  expect(input.props.onContentSizeChange).toBeUndefined();
  expect(StyleSheet.flatten(input.props.style).backgroundColor).toBe('transparent');
  act(() => input.props.onChangeText('Позвонить перед доставкой'));
  expect(patchDraft).toHaveBeenCalledWith({ comment: 'Позвонить перед доставкой' });
});

test('order row displays a pending or missing selling price until the quoted price arrives', async () => {
  const Rows = React.forwardRef<any, any>((props, ref) => React.createElement('Rows', { ...props, ref }));
  await act(async () => {
    view = TestRenderer.create(React.createElement(ClientOrderReadOnlyView, { order, ListComponent: Rows }));
  });
  const list = view.root.findByType('Rows' as any);
  const card = list.props.renderItem({ item: list.props.data[0], index: 0 });
  const missing = MISSING_SELLING_PRICE_MESSAGE;
  const normalizedMissing = missing.replace(/\s/g, '');
  const line = { ...card.props.item, quantity: '1', basePrice: null, manualPrice: '', receiptPrice: 1422.2 };
  const renderRow = async (pricePending: boolean, basePrice: number | null) => {
    await act(async () => view.update(React.cloneElement(card, {
      item: { ...line, basePrice }, currency: 'RUB', readOnly: false, mutationLocked: false,
      pricePending, lineMessages: basePrice == null ? [missing] : [],
    })));
    return JSON.stringify(view.toJSON()).replace(/[\s\u00a0\u202f]/g, '');
  };
  const pending = await renderRow(true, null);
  expect(pending).toContain('order-item-total-skeleton');
  expect(pending).toContain('order-item-profit-skeleton');
  expect(pending).toContain('selling-price-skeleton');
  expect(pending).toContain('Загрузкацены');
  expect(pending).not.toContain(normalizedMissing);
  expect(pending).not.toContain('Прибыль');
  const absent = await renderRow(false, null);
  expect(absent).not.toContain('selling-price-skeleton');
  expect(absent).toContain(normalizedMissing);
  expect(absent).not.toContain('Прибыль');
  const priced = await renderRow(false, 1660);
  expect(priced).not.toContain('selling-price-skeleton');
  expect(priced).toContain('1660₽');
  expect(priced).toContain('Прибыль237,8');
  expect(priced).toContain('+237,8₽');
  expect(priced).toContain('16,7%');
  expect(priced).toMatch(/order-item-total.*order-item-profit/);
  expect(view.root.findByType(OrderProfitBadge).props.edgeExtension).toBe(16);
  const loadingLine = { ...line, basePrice: 1660, stock: null, receiptPrice: null };
  const totalsStyle = () => StyleSheet.flatten(view.root.findAllByProps({testID: 'order-item-total'})[0].parent!.props.style);
  expect(totalsStyle()).toMatchObject({alignSelf: 'flex-start', minHeight: 33});
  await act(async () => view.update(React.cloneElement(card, {item: loadingLine, metadataPending: true})));
  const waiting = JSON.stringify(view.toJSON());
  expect(waiting).toContain('order-item-receipt-skeleton');
  expect(waiting).toContain('order-item-stock-skeleton');
  expect(waiting).toContain('order-item-profit-skeleton');
  expect(waiting).not.toContain('order-item-total-skeleton');
  expect(totalsStyle()).toMatchObject({alignSelf: 'flex-start', minHeight: 33});
  await act(async () => view.update(React.cloneElement(card, {item: loadingLine, metadataPending: false})));
  expect(JSON.stringify(view.toJSON())).not.toContain('-skeleton');
  await act(async () => view.update(React.cloneElement(card, {item: {...loadingLine, receiptPrice: 1422.2}, metadataPending: true})));
  expect(JSON.stringify(view.toJSON())).not.toContain('order-item-profit-skeleton');
  expect(view.root.findByType(OrderProfitBadge)).toBeTruthy();
});

test.each([
  ['android', 0, 64],
  ['android', 34, 50],
  ['ios', 0, 24],
] as const)('quantity footer clears system navigation on %s with inset %s', async (os, bottomInset, expectedPadding) => {
  const originalPlatform = Platform.OS;
  const listeners = new Map<string, () => void>();
  const keyboard = jest.spyOn(Keyboard, 'addListener').mockImplementation((event, listener) => {
    listeners.set(event, () => listener({} as never));
    return {remove: () => listeners.delete(event)};
  });
  let sheet: TestRenderer.ReactTestRenderer | undefined;
  try {
    Platform.OS = os;
    await act(async () => {
      sheet = TestRenderer.create(React.createElement(ProductLineEditorSheet, {
        styles: {}, visible: true, topOffset: 0, bottomInset,
        item: {key: 'line', productName: 'Test', quantity: '2', basePrice: 10, discountPercent: '', packages: []},
        rowNumber: 1, workspace: {draft: {}, setItemPatch: jest.fn()},
        pendingLineInput: {current: null}, onClose: jest.fn(), onOpenImages: jest.fn(),
      }));
    });
    const padding = () => StyleSheet.flatten(sheet!.root.findByProps({testID: 'product-line-footer'}).props.style).paddingBottom;
    expect(padding()).toBe(expectedPadding);
    await act(async () => { listeners.get('keyboardDidShow')!(); });
    expect(padding()).toBe(12);
    await act(async () => { listeners.get('keyboardDidHide')!(); });
    expect(padding()).toBe(expectedPadding);
  } finally {
    if (sheet) await act(async () => sheet!.unmount());
    keyboard.mockRestore();
    Platform.OS = originalPlatform;
  }
});

test.each([[false, false], [true, false], [true, true]])('quantity and price survive a fault inside the debounce, newly picked=%s, quantity first=%s', async (newlyPicked, quantityFirst) => {
  jest.useFakeTimers();
  const {emptyDraft} = require('../src/features/clientOrders/clientOrdersShared');
  const line = {key:'key',lineGuid:'line',productGuid:'product',productName:'Test',quantity:newlyPicked?'0':'2',
    manualPrice:'',comment:'',discountPercent:'',basePrice:10,packages:[]};
  const draft = {...emptyDraft(),guid:'doc',clientOrderId:'local-doc',items:newlyPicked?[]:[line]};
  const setItemPatch = jest.fn();
  const pending = {current: null as null | ((value: typeof draft) => typeof draft)};
  let sheet!: TestRenderer.ReactTestRenderer;
  try {
    await act(async () => {sheet = TestRenderer.create(React.createElement(ProductLineEditorSheet,{
      styles:{},visible:true,topOffset:0,item:line,rowNumber:1,workspace:{draft,setItemPatch},
      allowZeroQuantity:newlyPicked,pendingLineInput:pending,onClose:jest.fn(),onOpenImages:jest.fn(),
    }));});
    const inputs=sheet.root.findAll(node => (node.type as unknown) === 'SheetInput');
    const price=inputs.find(node => typeof node.props.onFocus === 'function');
    const quantity=inputs.find(node => node !== price);
    expect(quantity).toBeDefined();
    await act(async () => {price!.props.onFocus();});
    await act(async () => {
      if (quantityFirst) quantity!.props.onChangeText('5');
      price!.props.onChangeText('17');
      if (!quantityFirst) quantity!.props.onChangeText('5');
    });
    expect(setItemPatch).not.toHaveBeenCalled();
    expect(pending.current!(draft).items).toMatchObject([{key:'key',quantity:'5',manualPrice:'17'}]);
    const other={...draft,guid:'other-order'};
    expect(pending.current!(other)).toBe(other);
    expect(draft.items.length).toBe(newlyPicked?0:1);
    await act(async () => {jest.advanceTimersByTime(180);});
    if (quantityFirst) expect(setItemPatch).toHaveBeenCalledTimes(1);
    const combined = Object.assign({}, ...setItemPatch.mock.calls.map(([key, patch]) => {
      expect(key).toBe('key');
      return patch;
    }));
    expect(combined).toMatchObject({quantity:'5',manualPrice:'17'});
  } finally {
    if(sheet) await act(async () => sheet.unmount());
    jest.useRealTimers();
  }
});

test.each([false, true])('typing a comment preserves the seven reference fields and handlers (wide=%s)', async wide => {
  const Scroll = ({children}: React.PropsWithChildren) => React.createElement('ViewerScroll', {}, children);
  await act(async () => {
    view = TestRenderer.create(React.createElement(ClientOrderReadOnlyView, {order, ScrollComponent: Scroll}));
  });
  await act(async () => view.root.findAll(node => node.props.accessibilityRole === 'tab' && typeof node.props.onPress === 'function')[0].props.onPress());
  const section = view.root.findByType('ViewerScroll' as any).props.children;
  const workspace = {...section.props.workspace, readOnly: false, mutationLocked: false, patchDraft: jest.fn()};
  const renderHeader = async (comment: string, data = workspace) => {
    await act(async () => view.update(React.cloneElement(section, {workspace: data, comment, wide})));
    return view.root.findAll(node => typeof node.props.onDetails === 'function' && !!node.props.label)
      .map(node => node.props.onPress);
  };
  const before = await renderHeader('');
  expect(before).toHaveLength(7);
  for (const comment of ['Д', 'До', 'Дом']) {
    const after = await renderHeader(comment);
    expect(after.filter((action, i) => action !== before[i])).toHaveLength(0);
    expect(view.root.findAllByProps({ accessibilityLabel: 'Комментарий' })[0].props.value).toBe(comment);
  }
  await renderHeader('Дом', {...workspace, documentHeaderLoadingState: {agreement: true, warehouse: true}});
  expect(view.root.findAllByType('ActivityIndicator' as any)).toHaveLength(0);
  expect(view.root.findAllByProps({accessibilityRole: 'progressbar'}).filter(node => typeof node.type === 'string').map(node => node.props.accessibilityLabel))
    .toEqual(['Загрузка: Соглашение', 'Загрузка: Склад']);
  await renderHeader('Дом', {...workspace, selections: {...workspace.selections, agreement: {name: 'Оптовое'}}, documentHeaderLoadingState: {agreement:true, paymentForm:true, deliveryMethod:true}});
  expect(view.root.findAllByProps({children: 'Оптовое'}).length).toBeGreaterThan(0);
  expect(view.root.findAllByType('ActivityIndicator' as any)).toHaveLength(0);
  await renderHeader('Дом', {...workspace, selections: {...workspace.selections, organization: {name: 'Новая'}}});
  expect(view.root.findByProps({label: 'Организация'}).props.value).toBe('Новая');
  expect(view.root.findAllByProps({accessibilityRole: 'progressbar'})).toHaveLength(0);
  expect(view.root.findAllByType('ActivityIndicator' as any)).toHaveLength(0);
});

test('editing one product and resizing the top inset only re-renders the changed row', async () => {
  const Rows = React.forwardRef<any, any>(({data, renderItem}, ref) =>
    React.createElement('Rows', {ref}, data.map((item: any, index: number) =>
      React.cloneElement(renderItem({item, index}), {key: item.key}))));
  Rows.displayName = 'Rows';
  await act(async () => {
    view = TestRenderer.create(React.createElement(ClientOrderReadOnlyView, {order, ListComponent: Rows}));
  });
  const list = view.root.find(node => !!node.props.filteredItems && !!node.props.onEditItem);
  const props = list.props;
  const rows = Array.from({length: 32}, (_, i) => ({...props.filteredItems[0], key: String(i), quantity: '1'}));
  const renderList = async (items: typeof rows, top: number, inset: number) => {
    await act(async () => view.update(React.createElement(list.type, {
      ...props, readOnly: false, mutationLocked: false, filteredItems: items,
      contentContainerStyle: {paddingHorizontal: inset, paddingTop: top},
    })));
    return view.root.findAllByProps({testID: 'order-item-total'}).map(node => node.props);
  };
  const before = await renderList(rows, 80, 16);
  expect(before).toHaveLength(32);
  const updated = rows.map((item, i) => i === 7 ? {...item, quantity: '2'} : item);
  const changed = await renderList(updated, 120, 16);
  expect(changed.flatMap((props, i) => props !== before[i] ? [i] : [])).toEqual([7]);
  expect(changed[7].children).not.toBe(before[7].children);
  const resized = await renderList(updated, 120, 24);
  expect(resized.every((props, i) => props !== changed[i])).toBe(true);
});
