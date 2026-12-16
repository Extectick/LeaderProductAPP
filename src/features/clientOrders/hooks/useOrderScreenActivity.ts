import React from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';

function inForeground() {
  return !AppState.currentState || AppState.currentState === 'active';
}

// A focused route can still be retained behind the lock screen.
export function useOrderScreenActivity() {
  const [active, setActive] = React.useState(inForeground);
  useFocusEffect(React.useCallback(() => {
    const subscription = AppState.addEventListener('change', state => setActive(state === 'active'));
    setActive(inForeground());
    return () => {
      subscription.remove();
      setActive(false);
    };
  }, []));
  return active;
}
