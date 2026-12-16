import React from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { OrderDocumentSegmentedTrack } from '../src/features/clientOrders/components/OrderDocumentSegmentedTrack';

let mockReduceMotion = false;
jest.mock('../context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('../src/features/help/helpTheme', () => ({ useHelpReducedMotion: () => mockReduceMotion }));

const renderTrack = (selectedIndex: number, pagerProgress?: Animated.AnimatedAddition<number>) => React.createElement(
  OrderDocumentSegmentedTrack,
  { count: 2, selectedIndex, pagerProgress, children: React.createElement(View) },
);

describe('order segmented controls', () => {
  afterEach(() => {
    mockReduceMotion = false;
    jest.restoreAllMocks();
  });

  it('renders the initial choice before layout and slides as a single thumb after a choice changes', () => {
    const start = jest.fn();
    const stop = jest.fn();
    const timing = jest.spyOn(Animated, 'timing').mockReturnValue({ start, stop, reset: jest.fn() });
    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => { renderer = TestRenderer.create(renderTrack(1)); });
    try {
      const rail = () => renderer.root.findByProps({ testID: 'order-segment-rail' });
      const thumb = () => rail().findAllByProps({ testID: 'order-segment-thumb' }).at(-1);
      expect(StyleSheet.flatten(thumb()?.props.style)).toMatchObject({ width: '50%', left: '50%' });
      act(() => rail().props.onLayout({ nativeEvent: { layout: { width: 216 } } }));
      act(() => renderer.update(renderTrack(0)));
      expect(timing).toHaveBeenCalledWith(expect.any(Animated.Value), expect.objectContaining({
        toValue: 0, duration: 170, isInteraction: false,
      }));
      expect(start).toHaveBeenCalledTimes(1);
      expect(StyleSheet.flatten(thumb()?.props.style)).toMatchObject({ width: 108 });
      act(() => renderer.update(renderTrack(-1)));
      expect(stop).toHaveBeenCalledTimes(1);
      expect(thumb()).toBeUndefined();
    } finally {
      act(() => renderer.unmount());
    }
  });

  it('uses pager progress directly and switches to a stationary thumb for reduced motion', () => {
    const timing = jest.spyOn(Animated, 'timing');
    const progress = Animated.add(new Animated.Value(0), new Animated.Value(0));
    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => { renderer = TestRenderer.create(renderTrack(0, progress)); });
    try {
      act(() => renderer.root.findByProps({ testID: 'order-segment-rail' }).props.onLayout({
        nativeEvent: { layout: { width: 216 } },
      }));
      act(() => renderer.update(renderTrack(1, progress)));
      expect(timing).not.toHaveBeenCalled();
      mockReduceMotion = true;
      act(() => renderer.update(renderTrack(1, progress)));
      expect(StyleSheet.flatten(renderer.root.findByProps({ testID: 'order-segment-thumb' }).props.style)).toMatchObject({
        left: '50%', width: '50%',
      });
    } finally {
      act(() => renderer.unmount());
    }
  });
});
