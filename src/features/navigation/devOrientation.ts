import { Platform } from 'react-native';

export const devOrientation = Platform.OS === 'android'
  ? { orientation: 'default' as const }
  : {};
