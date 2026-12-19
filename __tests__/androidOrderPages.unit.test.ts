import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {Platform, StyleSheet, View} from 'react-native';
import {AndroidOrderPages} from '../src/features/clientOrders/screen/mobile/AndroidOrderPages';
import DateTimeInput from '../components/ui/DateTimeInput';

const mockOpen = jest.fn();
jest.mock('@react-native-community/datetimepicker', () => ({
  DateTimePickerAndroid: {open: (options: unknown) => mockOpen(options)},
}));
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('@react-native-picker/picker',()=>({Picker:()=>null}));
jest.mock('react-native-mask-input',()=>()=>null);

test('the selected order page is immediately visible and interactive after a rapid return',()=>{
  const render = (section:'header'|'items') => React.createElement(AndroidOrderPages,{
    section, header:React.createElement(View,{testID:'header'}), items:React.createElement(View,{testID:'items'}),
  });
  let view!:TestRenderer.ReactTestRenderer;
  act(()=>{view=TestRenderer.create(render('items'));});
  const header=view.root.findByProps({testID:'header'});
  for (const page of ['header','items','header'] as const) {
    act(()=>view.update(render(page)));
    expect(view.root.findByProps({testID:'header'})).toBe(header);
    const panes=view.root.findAllByType(View).filter(v=>v.props.collapsable===false);
    expect(panes).toHaveLength(2);
    panes.forEach((v,i)=>{
      const active=page===(i?'items':'header');
      expect(v.props.pointerEvents).toBe(active?'auto':'none');
      expect(StyleSheet.flatten(v.props.style).opacity??1).toBe(active?1:0);
    });
  }
  act(()=>view.unmount());
});

test('Android calendar errors provide a fallback and do not lock the next open',async()=>{
  const old=Platform.OS;
  Platform.OS='android';
  let open!:()=>void;
  let view!:TestRenderer.ReactTestRenderer;
  try {
    act(()=>{view=TestRenderer.create(React.createElement(DateTimeInput,{
      includeTime:false, onChange:jest.fn(),renderTrigger:args=>{open=args.open;return null;},
    }));});
    await act(async()=>{await open();});
    act(()=>mockOpen.mock.calls[0][0].onError(new Error('picker failed')));
    expect(view.root.findByProps({visible:true}).props.visible).toBe(true);
    act(()=>view.root.findByProps({visible:true}).props.onRequestClose());
    await act(async()=>{await open();});
    expect(mockOpen).toHaveBeenCalledTimes(2);
  } finally {act(()=>view?.unmount());Platform.OS=old;}
});
