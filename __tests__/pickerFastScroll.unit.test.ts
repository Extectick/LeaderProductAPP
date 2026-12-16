import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {ProductPickerFullscreenPanel} from '../src/features/clientOrders/screen/mobile/ProductPickerFullscreenPanel';
import {SearchPickerScreen} from '../src/features/clientOrders/screen/mobile/SearchPickerScreen';
import {usePickerViewport} from '../src/features/clientOrders/hooks/usePickerViewport';

jest.mock('../src/features/clientOrders/screen/mobile/SearchPickerScreen', () => ({SearchPickerScreen:jest.fn(()=>null)}));
jest.mock('../src/features/clientOrders/screen/mobile/ProductThumb',()=>({PickerPhotoPause:jest.requireActual('react').createContext(false)}));
jest.mock('../src/features/clientOrders/screen/mobile/ProductPickerRow',()=>({}));
jest.mock('../src/features/clientOrders/screen/mobile/ClientOrdersMobileUi',()=>({}));
jest.mock('../src/features/clientOrders/hooks/usePickerViewport',()=>({usePickerViewport:jest.fn()}));
jest.mock('@/components/ui/AppListPanel',()=>({AppListPanelActionButton:()=>null}));
jest.mock('react-native-paper',()=>({Button:()=>null, Text:()=>null, ActivityIndicator:()=>null}));
jest.mock('@expo/vector-icons',()=>({MaterialCommunityIcons:()=>null}));

test('a fling does not rebuild the search bar or list with a nonempty selection',()=>{
  jest.useFakeTimers();
  let root!: TestRenderer.ReactTestRenderer;
  try {
    const input = {styles:{}, visible:true, search:'', items:[], orderItems:[], selectedCount:2,
      onScroll:()=>3, onMomentumScrollEnd:jest.fn()} as unknown as React.ComponentProps<typeof ProductPickerFullscreenPanel>;
    act(()=>{root=TestRenderer.create(React.createElement(ProductPickerFullscreenPanel,input));});
    const view = jest.mocked(SearchPickerScreen);
    const count = view.mock.calls.length;
    const props = view.mock.calls[0][0];
    act(()=>{for(let i=0;i<60;i++)props.onScroll!({} as never);});
    expect(jest.mocked(usePickerViewport).mock.calls.at(-1)?.at(-1)).toBe(true);
    act(()=>{jest.advanceTimersByTime(151);});
    expect(jest.mocked(usePickerViewport).mock.calls.at(-1)?.at(-1)).toBe(false);
    expect(view).toHaveBeenCalledTimes(count);
  }finally{
    act(()=>root?.unmount());
    jest.useRealTimers();
  }
});
