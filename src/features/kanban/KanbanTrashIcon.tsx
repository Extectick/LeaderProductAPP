import { useEffect, useRef } from 'react';
import { Animated, Platform, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

export function KanbanTrashIcon({ color, disabled, open }: {
  color: string;
  disabled: boolean;
  open: boolean;
}) {
  const animation = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const motion = Animated.timing(animation, {
      toValue: open && !disabled ? 1 : 0,
      duration: 150,
      useNativeDriver: Platform.OS !== 'web',
    });
    motion.start();
    return () => motion.stop();
  }, [animation, disabled, open]);

  return (
    <View pointerEvents="none" style={{ width: 50, height: 50, opacity: disabled ? 0.35 : 1 }}>
      <Svg width={50} height={50} viewBox="0 0 50 50">
        <Path d="M12 18 L14 42 Q14.3 45 17.5 45 H32.5 Q35.7 45 36 42 L38 18 M21 23 V38 M29 23 V38"
          fill="none" stroke={color} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
      <Animated.View testID="kanban-trash-lid" style={{
        position: 'absolute',
        top: 0,
        left: 0,
        transformOrigin: '9px 15px',
        transform: [{ rotate: animation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-22deg'] }) }],
      }}>
        <Svg width={50} height={50} viewBox="0 0 50 50">
          <Path d="M9 15 H41 M20 15 V12 Q20 10 22 10 H28 Q30 10 30 12 V15"
            fill="none" stroke={color} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </Animated.View>
    </View>
  );
}
