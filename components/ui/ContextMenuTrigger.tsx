import React from 'react';
import { Platform, StyleProp, ViewStyle } from 'react-native';
import ContextMenu, { type ContextMenuItem } from './ContextMenu';

type TriggerRenderProps = {
  onContextMenu?: (event: any) => void;
  onLongPress?: (event: any) => void;
  delayLongPress?: number;
};

type Props<TAction = string> = {
  items: ContextMenuItem<TAction>[] | (() => ContextMenuItem<TAction>[]);
  /** Recycler identity. Reusing a mounted row must close the previous target's menu. */
  itemKey?: string;
  children: (props: TriggerRenderProps) => React.ReactNode;
  disabled?: boolean;
  menuStyle?: StyleProp<ViewStyle>;
  menuMaxHeight?: number;
  emptyText?: string;
};

export default function ContextMenuTrigger<TAction = string>({
  items,
  itemKey,
  children,
  disabled = false,
  menuStyle,
  menuMaxHeight,
  emptyText,
}: Props<TAction>) {
  const [position, setPosition] = React.useState<{ x: number; y: number; itemKey?: string } | null>(null);
  if (position && (position.itemKey !== itemKey || disabled)) setPosition(null);

  const handleClose = React.useCallback(() => {
    setPosition(null);
  }, []);

  const handleContextMenu = React.useCallback(
    (event: any) => {
      if (Platform.OS !== 'web' || disabled) return;
      event.preventDefault?.();
      event.stopPropagation?.();
      const nativeEvent = event?.nativeEvent ?? event;
      const x =
        typeof nativeEvent?.clientX === 'number'
          ? nativeEvent.clientX
          : typeof nativeEvent?.pageX === 'number'
            ? nativeEvent.pageX
            : 0;
      const y =
        typeof nativeEvent?.clientY === 'number'
          ? nativeEvent.clientY
          : typeof nativeEvent?.pageY === 'number'
            ? nativeEvent.pageY
            : 0;

      setPosition({ x, y, itemKey });
    },
    [disabled, itemKey]
  );

  const handleLongPress = React.useCallback(
    (event: any) => {
      if (Platform.OS === 'web' || disabled) return;
      const nativeEvent = event?.nativeEvent ?? event;
      const x = typeof nativeEvent?.pageX === 'number' ? nativeEvent.pageX : 0;
      const y = typeof nativeEvent?.pageY === 'number' ? nativeEvent.pageY : 0;
      setPosition({ x, y, itemKey });
    },
    [disabled, itemKey]
  );

  const triggerProps = React.useMemo<TriggerRenderProps>(() => {
    if (disabled) return {};
    if (Platform.OS === 'web') return { onContextMenu: handleContextMenu };
    return { onLongPress: handleLongPress, delayLongPress: 420 };
  }, [disabled, handleContextMenu, handleLongPress]);

  return (
    <>
      {children(triggerProps)}
      {position && position.itemKey === itemKey && !disabled ? (
        <ContextMenu
          visible
          position={position}
          items={typeof items === 'function' ? items() : items}
          onClose={handleClose}
          style={menuStyle}
          maxHeight={menuMaxHeight}
          emptyText={emptyText}
        />
      ) : null}
    </>
  );
}
