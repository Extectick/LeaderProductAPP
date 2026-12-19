import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, View, type ViewProps } from 'react-native';
import { useHelpKeyboardInset } from '../useHelpKeyboardInset';

type Props = ViewProps & { enabled?: boolean; bottomInset?: number };

/** Measure the outer viewport. Moving its contents must not change the measured overlap. */
export function HelpKeyboardFrame({ enabled = true, bottomInset = 0, style, children, onLayout, ...props }: Props) {
  const bounds = useRef<View>(null);
  const [overlap, setOverlap] = useState(0);
  const measure = useHelpKeyboardInset(bounds, enabled, setOverlap);
  return <View {...props} ref={bounds} collapsable={false} style={style}
    onLayout={event => { measure(); onLayout?.(event); }}>
    {Platform.OS === 'ios'
      ? <KeyboardAvoidingView pointerEvents={props.pointerEvents} enabled={enabled} behavior="padding" style={{ flex: 1 }}>
          <View pointerEvents={props.pointerEvents} style={{ flex: 1, paddingBottom: bottomInset }}>{children}</View>
        </KeyboardAvoidingView>
      : <View pointerEvents={props.pointerEvents} style={{ flex: 1, marginBottom: Math.max(bottomInset, enabled ? overlap : 0) }}>
          {children}
        </View>}
  </View>;
}
