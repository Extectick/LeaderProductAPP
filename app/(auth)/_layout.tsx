import { devOrientation } from '@/src/features/navigation/devOrientation';
// app/(auth)/_layout.tsx
import { Slot, Stack } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';

export default function AuthLayout() {
  return (
    <View style={styles.container}>
      {devOrientation.orientation ? (
        <Stack screenOptions={{ ...devOrientation, headerShown: false, animation: 'none' }} />
      ) : <Slot />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
});
