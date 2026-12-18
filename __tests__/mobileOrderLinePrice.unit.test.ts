jest.mock('../components/AppHeader', () => ({ AppHeader: 'AppHeader' }));
jest.mock('moti/skeleton', () => ({Skeleton: 'Skeleton'}));
jest.mock('@shopify/flash-list', () => ({ FlashList: 'FlashList' }));
import React from 'react';
import TestRenderer,{act} from 'react-test-renderer';

jest.mock('../hooks/useThemeColor',()=>({useThemeColor:(_props:any,key:string)=>require('../constants/Colors').Colors.light[key]}));
jest.mock('../src/features/clientOrders/hooks/useClientOrdersWorkspace',()=>({useClientOrdersWorkspace:()=>{throw new Error('Read-only cards must not mount the mutable workspace');}}));
jest.mock('../src/features/clientOrders/hooks/useCustomerPurchaseHistory',()=>({}));
jest.mock('../src/features/clientOrders/hooks/useOrderShareActions',()=>({}));
jest.mock('../src/features/clientOrders/hooks/useOrderAction',()=>({}));
jest.mock('../utils/clientOrdersService',()=>({}));
jest.mock('../src/features/productCatalog',()=>({}));
jest.mock('../src/features/clientOrders/ClientOrdersPager',()=>({__esModule:true,default:'Pager'}));
jest.mock('../src/features/clientOrders/screen/mobile/SearchPickerScreen',()=>({SearchPickerScreen:'SearchPickerScreen'}));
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
import {ItemsSection} from '../src/features/clientOrders/ClientOrdersMobileScreen';

test('a missing 1C price opens the editor and a manual price updates the same visible row', async () => {
  const item = {
    key: 'line', productName: 'Товар', quantity: '3', basePrice: null,
    manualPrice: '', discountPercent: '', packages: [],
  };
  const onEditItem = jest.fn();
  const List = ({data, renderItem}: any) => renderItem({item: data[0], index: 0});
  const props = {
    listRef: React.createRef(), ListComponent: List, contentContainerStyle: {},
    generalDiscountPercent: '', currency: 'RUB', readOnly: false, mutationLocked: false,
    itemMessages: {}, onEditItem, onRemoveItem: jest.fn(), onOpenImages: jest.fn(),
  };
  const render = (line: typeof item) => React.createElement(ItemsSection, {...props, filteredItems: [line]});
  let view!: TestRenderer.ReactTestRenderer;
  await act(async () => { view = TestRenderer.create(render(item)); });
  try {
    const row = view.root.findAllByProps({accessibilityHint: 'Указать цену'}).find(node => typeof node.props.onPress === 'function');
    expect(row).toBeDefined();
    act(() => row!.props.onPress());
    expect(onEditItem).toHaveBeenCalledWith('line');

    item.manualPrice = '750';
    await act(async () => { view.update(render(item)); });
    expect(JSON.stringify(view.toJSON())).toContain('750 ₽');
    expect(JSON.stringify(view.toJSON())).not.toContain('Указать цену');
    expect(view.root.findAllByProps({testID: 'order-item-total'})[0].props.children).toMatch(/2\s*250/);
  } finally {
    await act(async () => view.unmount());
  }
});
