import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { resolveStoredBooleanDefaultTrue, serializeStoredBoolean } from '../lib/clientOrdersPrefs';

// Keys are fixed for the lifetime of the picker. Persist only explicit changes.
// An early tap must win over a late storage read.
export function useOrderPickerPreference(key: string) {
  const [value, setValue] = React.useState(true);
  const current = React.useRef<boolean | null>(null);
  React.useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(key).then(raw => {
      if (!active || current.current !== null) return;
      current.current = resolveStoredBooleanDefaultTrue(raw);
      setValue(current.current);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [key]);
  const toggle = React.useCallback(() => {
    const next = !(current.current ?? true);
    current.current = next;
    setValue(next);
    void AsyncStorage.setItem(key, serializeStoredBoolean(next)).catch(() => undefined);
  }, [key]);
  return [value, toggle] as const;
}
