import type { Ionicons } from '@expo/vector-icons';

import type { Status } from './board';

export const kanbanStatusIcons = {
  OPEN: 'sparkles-outline',
  IN_PROGRESS: 'construct-outline',
  NEEDS_INFO: 'help-circle-outline',
  PLANNED: 'calendar-outline',
  CLOSED: 'checkmark-circle-outline',
} as const satisfies Record<Status, keyof typeof Ionicons.glyphMap>;
