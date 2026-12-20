import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HelpHeaderFrame } from '../help/components/HelpHeaderFrame';

export function KanbanHeader({ onBack, trailing, title = 'Канбан' }: { onBack: () => void; trailing: ReactNode; title?: string }) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: top }}>
      <HelpHeaderFrame onBack={onBack} reserveEyebrow eyebrow="Пожелания и ошибки" title={title} trailing={trailing} />
    </View>
  );
}
