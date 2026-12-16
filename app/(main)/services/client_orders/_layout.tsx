import { devOrientation } from '@/src/features/navigation/devOrientation';
import { Stack } from 'expo-router';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';

export default function ClientOrdersLayout() {
  const { background } = useAppSurfaceTheme();
  return (
    <Stack screenOptions={{ ...devOrientation, headerShown: false }}>
      <Stack.Screen name="index" options={{ contentStyle: { backgroundColor: background } }} />
      <Stack.Screen name="counterparty" options={{ animation: 'none', gestureEnabled: true }} />
    </Stack>
  );
}
