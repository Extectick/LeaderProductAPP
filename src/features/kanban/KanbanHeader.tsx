import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HelpHeaderFrame } from '../help/components/HelpHeaderFrame';

export function KanbanHeader({ onBack, trailing }: { onBack: () => void; trailing: ReactNode }) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: top }}>
      <HelpHeaderFrame onBack={onBack} reserveEyebrow title="Канбан" contentSurface="plain" trailing={trailing} />
    </View>
  );
}
