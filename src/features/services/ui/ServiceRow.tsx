import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import {appWebControlProps,appWebControlContentProps} from '@/components/ui/appWebInteraction';
import {serviceAccent} from '../lib/serviceAccent';
import { servicesTokens, withOpacity } from '@/src/features/services/ui/servicesTokens';
import type { ServiceKind } from '@/utils/servicesService';
import { Ionicons } from '@expo/vector-icons';
import { HelpAiIcon } from '@/src/features/help/components/HelpAiIcon';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, type TextStyle, View, type ViewStyle } from 'react-native';

interface Props {
  icon: string;
  name: string;
  size: number;
  onPress: () => void;
  description?: string;
  gradient?: [string, string];
  backgroundColor?: string;
  textColor?: string;
  iconSize?: number;
  disableShadow?: boolean;
  disableScaleOnPress?: boolean;
  containerStyle?: ViewStyle;
  textStyle?: TextStyle;
  disabled?: boolean;
  kind?: ServiceKind;
  enterIndex?: number;
  tabletCard?: boolean;
}

export default function ServiceRow({ icon, name, size, onPress, description, gradient, backgroundColor, textColor, iconSize = 36, containerStyle, textStyle, disabled = false, tabletCard = false }: Props) {
  const [hovered, setHovered] = useState(false);
  const { text: themeText, muted: secondary, dark } = useAppSurfaceTheme();
  const accent=useMemo(()=>serviceAccent(gradient,dark),[gradient,dark]);
  const numberOfLines = tabletCard ? 3 : 2;
  return <Pressable
    {...appWebControlProps('row')}
    accessibilityRole="button"
    accessibilityLabel={name}
    accessibilityHint={description}
    accessibilityState={{ disabled }}
    disabled={disabled}
    onPress={onPress}
    onHoverIn={() => setHovered(true)}
    onHoverOut={() => setHovered(false)}
    style={({ pressed }) => [
      styles.row,
      { opacity: disabled ? 0.55 : 1 },
      tabletCard
        ? [styles.tabletCard, { backgroundColor: pressed || hovered ? withOpacity(accent, 0.07) : 'transparent' }]
        : {
          paddingHorizontal: servicesTokens.row.paddingHorizontal + Math.max(0, (size - servicesTokens.row.maxContentWidth) / 2),
          backgroundColor: pressed || hovered ? withOpacity(accent, 0.07) : backgroundColor ?? 'transparent',
        },
      containerStyle,
    ]}
  >
    <View style={[styles.icon, { width: iconSize, minHeight: iconSize }]}>
      {icon === 'help-ai' ? <HelpAiIcon size={iconSize} color={disabled ? secondary : accent}/> : <Ionicons name={icon as any} size={iconSize} color={disabled ? secondary : accent}/>}
    </View>
    <View style={tabletCard ? styles.tabletCopy : styles.copy}>
      <Text {...appWebControlContentProps()} numberOfLines={numberOfLines} style={[styles.title, tabletCard && styles.centered, { color: textColor ?? themeText }, textStyle]}>{name}</Text>
      {description && (!tabletCard || disabled) ? <Text numberOfLines={numberOfLines} style={[styles.description, tabletCard && styles.centered, { color: secondary }]}>{description}</Text> : null}
    </View>
    {(!tabletCard || disabled) && <View pointerEvents="none" style={[styles.trailing, tabletCard && styles.tabletLock]}>
      <Ionicons {...appWebControlContentProps()} name={disabled ? 'lock-closed-outline' : 'chevron-forward'} size={tabletCard ? 16 : disabled ? 17 : 20} color={secondary}/>
    </View>}
  </Pressable>;
}

const styles = StyleSheet.create({
  row: { width: '100%', minHeight: servicesTokens.row.minHeight, flexDirection: 'row', alignItems: 'center', gap: servicesTokens.row.gap, paddingVertical: servicesTokens.row.paddingVertical, borderRadius: 0 },
  tabletCard: { flexDirection: 'column', justifyContent: 'center', flexGrow: 1, gap: 14, padding: 16, borderRadius: 16 },
  icon: { flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  trailing: {width: servicesTokens.row.iconContainerSize, height: servicesTokens.row.iconContainerSize, alignItems: 'center', justifyContent: 'center'},
  tabletLock: { position: 'absolute', top: 12, right: 12, width: 18, height: 18 },
  tabletCopy: { alignSelf: 'stretch', gap: 4 },
  centered: { textAlign: 'center' },
  copy: { flex: 1, minWidth: 0, gap: 4 },
  title: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  description: { fontSize: 13, lineHeight: 19, fontWeight: '400' },
});
