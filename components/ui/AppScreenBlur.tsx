import React, { createContext, forwardRef, useCallback, useContext, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View, type ViewProps } from 'react-native';
import { BlurTargetView, BlurView } from 'expo-blur';
import MaskedView from '@react-native-masked-view/masked-view';
import { LinearGradient } from 'expo-linear-gradient';
import { useIsFocused } from 'expo-router/react-navigation';
import { useTheme } from '@/context/ThemeContext';
import { useThemeColor } from '@/hooks/useThemeColor';

/** One set of edge/material settings for app headers, chat headers and docks. */
import { APP_EDGE_BLUR, PANEL_BLUR } from './appBlurTokens';
export { APP_EDGE_BLUR } from './appBlurTokens';
type Target = React.RefObject<View | null>;
const BlurContext = createContext<{ target?: Target; bind: (node: View | null) => void; release: (node: View | null) => void }>({ bind: () => {}, release: () => {} });
export function ScreenBlurProvider({ children }: { children: React.ReactNode }) {
  const [target, setTarget] = useState<Target>();
  const bind = useCallback((node: View | null) => setTarget(previous => previous?.current === node ? previous : node ? { current: node } : undefined), []);
  const release = useCallback((node: View | null) => setTarget(previous => previous?.current === node ? undefined : previous), []);
  return <BlurContext.Provider value={{ target, bind, release }}>{children}</BlurContext.Provider>;
}
export const useScreenBlurTarget = () => useContext(BlurContext).target;

/** Register only the focused scene; retained stack screens cannot steal its blur. */
export const ScreenBlurTarget = forwardRef<View, ViewProps>(function ScreenBlurTarget({ children, onLayout, ...props }, ref) {
  const own = useRef<View | null>(null), focused = useIsFocused();
  const { bind, release } = useContext(BlurContext);
  useImperativeHandle(ref, () => own.current as View);
  useLayoutEffect(() => {
    if (!focused) return;
    const node = own.current;
    bind(node);
    return () => release(node);
  }, [focused, bind, release]);
  return <BlurTargetView {...props} ref={own} onLayout={event => { if (focused) bind(own.current); onLayout?.(event); }}>{children}</BlurTargetView>;
});

/** Portals own their visible lifetime independently from the retained route below. */
export const AppBlurActivityContext = createContext<boolean | undefined>(undefined);
type AppEdgeBlurProps = {
  target?: Target; edge?: 'top' | 'bottom'; backgroundColor?: string; dark?: boolean; testID?: string; intensity?: number; featherSize?: number;
  surfaceOpacity?: number;
};

/** Keep navigation hooks outside the portal-owned rendering path. */
export function AppEdgeBlur(props: AppEdgeBlurProps) {
  const active = useContext(AppBlurActivityContext);
  return active === undefined ? <RouteFocusedEdgeBlur {...props}/> : <EdgeBlurSurface {...props} active={active}/>;
}
function RouteFocusedEdgeBlur(props: AppEdgeBlurProps) {
  const focused = useIsFocused();
  return <EdgeBlurSurface {...props} active={focused}/>;
}

/** A transparent fade at the content edge; never paint an opaque loading plate. */
function EdgeBlurSurface({ target, edge = 'top', backgroundColor, dark, testID = 'app-edge-blur', intensity = PANEL_BLUR.intensity, featherSize = PANEL_BLUR.featherSize, surfaceOpacity = PANEL_BLUR.surfaceOpacity, active: focused }: AppEdgeBlurProps & {active: boolean}) {
  const { theme } = useTheme();
  const appBackground = useThemeColor({}, 'background');
  const [surfaceHeight, setSurfaceHeight] = useState(0);
  const [boundTarget, setBoundTarget] = useState<Target>();
  useLayoutEffect(() => {
    if (Platform.OS !== 'android') return;
    let alive = true, frame: number | undefined, attempts = 0;
    const bind = () => {
      if (!alive) return;
      const node = focused ? target?.current ?? null : null;
      if ((boundTarget?.current ?? null) !== node) setBoundTarget(node ? { current: node } : undefined);
      // A retained/portal target may never attach. Allow the initial native
      // commit to finish, then wait for another render instead of polling forever.
      if (focused && target && !node && ++attempts < 8) frame = requestAnimationFrame(bind);
    };
    bind();
    return () => { alive = false; if (frame !== undefined) cancelAnimationFrame(frame); };
  });
  // Native-stack retains the outgoing scene during its transition. Its live
  // blur must not keep sampling the incoming page (or its own faded chrome).
  // Also never draw one commit with a previously bound Android capture target.
  const ready = Platform.OS !== 'android' || surfaceHeight > 0 && Boolean(target?.current) && boundTarget?.current === target?.current;

  // Short docks still reach full blur at the screen edge. A fixed 104dp
  // gradient must not extend past a 60dp surface and get clipped halfway.
  const feather = Math.min(featherSize, surfaceHeight || featherSize);
  const measureSurface = useCallback((event: {nativeEvent: {layout: {width:number;height:number}}}) => {
    const {width,height}=event.nativeEvent.layout;
    setSurfaceHeight(previous=>width>0&&height>0?Math.abs(previous-height)>.5?height:previous:0);
  }, []);
  const mask = `linear-gradient(${edge === 'top' ? 'to bottom' : 'to top'}, transparent 0, #00000018 ${feather * .25}px, #00000080 ${feather * .6}px, #000 ${feather}px)`;
  if (!focused) return null;
  const surfaceColor = backgroundColor ?? appBackground;
  // Keep the chrome readable even before Android binds the capture target.
  // This tint shares the blur mask so both fade at the same edge.
  if (Platform.OS === 'web') {
    const surfaceTint = surfaceOpacity === undefined ? null : (
      <View testID="app-blur-surface-tint" pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: surfaceColor, opacity: surfaceOpacity }]} />
    );
    const filter = `blur(${APP_EDGE_BLUR.webRadius * intensity / APP_EDGE_BLUR.intensity}px)`;
    return <View testID={testID} pointerEvents="none" onLayout={measureSurface} style={[StyleSheet.absoluteFill, {
      backdropFilter: filter, WebkitBackdropFilter: filter, maskImage: mask, WebkitMaskImage: mask,
    } as any]}>{surfaceTint}</View>;
  }
  return <NativeBlurLayer edge={edge} testID={testID} feather={feather} measureSurface={measureSurface}
    surfaceColor={surfaceColor} surfaceOpacity={surfaceOpacity} intensity={intensity}
    dark={dark ?? theme === 'dark'} ready={ready} target={Platform.OS === 'android' ? boundTarget : target} />;
}

// The outer component still checks the mutable Android target on every commit.
// Row changes and loading indicators need not rebuild the native mask.
const NativeBlurLayer = React.memo(function NativeBlurLayer({
  edge, testID, feather, measureSurface, surfaceColor, surfaceOpacity, ready, target, intensity, dark,
}: {
  edge: 'top' | 'bottom'; testID: string; feather: number; measureSurface: ViewProps['onLayout'];
  surfaceColor: string; surfaceOpacity?: number; ready: boolean; target?: Target; intensity: number; dark: boolean;
}) {
  const surfaceTint = surfaceOpacity === undefined ? null : (
    <View testID="app-blur-surface-tint" pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: surfaceColor, opacity: surfaceOpacity }]} />
  );
  // One masked blur per edge. Stacking blurred/tinted surfaces compounds the
  // material opacity and adds offscreen render passes on every moving frame.
  return <MaskedView testID={testID} pointerEvents="none" onLayout={measureSurface} style={StyleSheet.absoluteFill}
    maskElement={<View style={{ flex: 1, flexDirection: edge === 'top' ? 'column' : 'column-reverse' }}>
      <LinearGradient colors={edge === 'top' ? ['#00000000', '#00000018', '#00000080', '#000000'] : ['#000000', '#00000080', '#00000018', '#00000000']}
        locations={edge === 'top' ? [0, .25, .6, 1] : [0, .4, .75, 1]} style={{ height: feather }}/><View style={{ flex: 1, backgroundColor: '#000' }}/>
    </View>}>
    {ready ? <BlurView blurTarget={target} blurMethod="dimezisBlurViewSdk31Plus" noiseEnabled={false}
      frameClearColor={surfaceColor} intensity={intensity} tint={dark ? 'dark' : 'light'} style={StyleSheet.absoluteFill}/>
      : <View testID="app-blur-preparing" style={StyleSheet.absoluteFill}/>}
    {surfaceTint}
  </MaskedView>;
});
