import { devOrientation } from '@/src/features/navigation/devOrientation';
import { Stack } from "expo-router";

export default function QrCodesLayout() {
  return (
    <Stack screenOptions={{ ...devOrientation, headerShown: false }} />
  );
}
