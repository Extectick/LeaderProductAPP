import React from 'react';
import TestRenderer,{act} from 'react-test-renderer';
import {usePickerViewport} from '../src/features/clientOrders/hooks/usePickerViewport';
import {getPickerImages,getClientOrderProductsBatch} from '../utils/clientOrdersService';

jest.mock('../utils/clientOrdersService',()=>({getPickerImages:jest.fn(async()=>[]),getClientOrderProductsBatch:jest.fn(async()=>[{guid:'p'}])}));
jest.mock('../src/features/clientOrders/lib/useProductThumbnail',()=>({hasCachedProductThumbnail:()=>false}));
test('viewability does not render the picker and photo-only items cannot enter commercial batches',async()=>{
  jest.useFakeTimers();
  const context={userId:121};
  const noop=jest.fn();
  const items=[{guid:'p',name:'Price',packages:[],imageThumbUrl:'ok'}, {guid:'i',name:'Image',packages:[]}];
  let renders=0, onVisible!:ReturnType<typeof usePickerViewport>;
  const refresh=new Set(['p']);
  function Probe(){
    renders++;
    onVisible=usePickerViewport(items,'',context,refresh,noop,noop,noop,noop);
    return null;
  }
  let root!:TestRenderer.ReactTestRenderer;
  try{
    await act(async()=>{root=TestRenderer.create(React.createElement(Probe));});
    const initial=renders;
    await act(async()=>{
      for(let i=0;i<100;i++)onVisible({viewableItems:items.map((item,index)=>({item,index}))});
      await jest.advanceTimersByTimeAsync(900);
    });
    expect(renders).toBe(initial);
    expect(getClientOrderProductsBatch).toHaveBeenCalledTimes(1);
    expect(getClientOrderProductsBatch).toHaveBeenCalledWith({productGuids:['p'],pickerVisible:true},expect.objectContaining({priority:'visible'}));
    expect(getPickerImages).toHaveBeenCalledWith({productGuids:['i']},121,expect.anything());
  } finally {act(()=>root.unmount());jest.useRealTimers();}
});

test('fling pauses photos and a slow commercial batch supplies its own thumbnail',async()=>{
  jest.useFakeTimers();
  jest.clearAllMocks();
  const ctx={userId:121};
  const noop=jest.fn();
  const items=[{guid:'mixed',name:'Mixed',packages:[]},{guid:'image',name:'Photo',packages:[]}];
  const refresh=new Set(['mixed']);
  let visible!:ReturnType<typeof usePickerViewport>;
  jest.mocked(getClientOrderProductsBatch).mockImplementationOnce(async()=>{
    await new Promise(resolve=>setTimeout(resolve,1200));
    return [{...items[0],imageThumbUrl:'photo'}];
  });
  function Probe({paused}:{paused:boolean}){
    visible=usePickerViewport(items,'',ctx,refresh,noop,noop,noop,noop,paused);
    return null;
  }
  let root!:TestRenderer.ReactTestRenderer;
  try{
    await act(async()=>{root=TestRenderer.create(React.createElement(Probe,{paused:true}));});
    await act(async()=>{
      visible({viewableItems:items.map((item,index)=>({item,index}))});
      await jest.advanceTimersByTimeAsync(900);
    });
    expect(getPickerImages).not.toHaveBeenCalled();
    await act(async()=>{root.update(React.createElement(Probe,{paused:false}));});
    await act(async()=>{await jest.advanceTimersByTimeAsync(2000);});
    expect(getClientOrderProductsBatch).toHaveBeenCalledTimes(1);
    expect(getPickerImages).toHaveBeenCalledTimes(1);
    expect(getPickerImages).toHaveBeenCalledWith({productGuids:['image']},121,expect.anything());
  }finally{act(()=>root.unmount());jest.useRealTimers();}
});
