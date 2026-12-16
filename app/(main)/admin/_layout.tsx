import { devOrientation } from '@/src/features/navigation/devOrientation';
import React from 'react';
import { Stack } from 'expo-router';

export default function AdminLayout() {
  return (
    <Stack
      screenOptions={{
        ...devOrientation,
        headerShown: false,
        headerTransparent: true,
        headerShadowVisible: false,
        headerStyle: { backgroundColor: 'transparent' },
        animation: 'ios_from_left',
      }}
    />
  );
}
