import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import { APP_TOOLBAR_LAYOUT as toolbar } from '@/components/ui/appToolbarLayout';

/** Shared flat product layout: image spans the row, title and metrics occupy the remaining width. */
export function ProductListRow({ thumbnail, children, selected, testID, thumbnailTestID, onPress }: React.PropsWithChildren<{
  thumbnail: React.ReactNode; selected?: boolean; testID?: string; thumbnailTestID?: string; onPress?: () => void;
}>) {
  const colors = useAppSurfaceTheme();
  const rowProps = { testID, accessible: false, focusable: false };
  const selection = { backgroundColor: colors.soft };
  const content = <>
    <View testID={thumbnailTestID} style={styles.thumbnail}>{thumbnail}</View>
    <View style={styles.content}>{children}</View>
    <View pointerEvents="none" style={[styles.divider, { backgroundColor: colors.line }]} />
  </>;
  return onPress ? (
    <Pressable {...rowProps} onPress={onPress} style={({ pressed }) => [styles.row, (selected || pressed) && selection]}>
      {content}
    </Pressable>
  ) : (
    <View {...rowProps} style={[styles.row, selected && selection]}>{content}</View>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'stretch', gap: 8, paddingHorizontal: toolbar.inset, paddingVertical: 4 },
  divider: { position: 'absolute', bottom: 0, left: toolbar.inset, right: toolbar.inset, height: StyleSheet.hairlineWidth },
  thumbnail: { width: 80, minHeight: 80, flexShrink: 0 },
  content: { flex: 1, minWidth: 0 },
});
