import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type CounterpartyPickerMode = 'counterparties' | 'addresses';

const defaultMode: CounterpartyPickerMode = 'counterparties';
const modes = new Map<string, CounterpartyPickerMode>();
const pendingWrites = new Map<string, Promise<void>>();

export function useCounterpartyPickerMode(userId?: number) {
  const key = userId !== undefined && Number.isSafeInteger(userId) && userId > 0
    ? `clientOrders.counterpartyPicker.mode:${userId}`
    : null;
  const [selection, setSelection] = React.useState<{ key: string | null; mode: CounterpartyPickerMode }>();
  React.useEffect(() => {
    if (!key || modes.has(key)) return;
    let active = true;
    void AsyncStorage.getItem(key)
      .then(raw => raw === 'addresses' ? raw : defaultMode)
      .catch(() => null)
      .then(raw => {
        if (!active) return;
        const mode = modes.get(key) ?? raw;
        if (mode) modes.set(key, mode);
        setSelection({ key, mode: mode ?? defaultMode });
      });
    return () => { active = false; };
  }, [key]);

  const setMode = React.useCallback((mode: CounterpartyPickerMode) => {
    setSelection({ key, mode });
    if (!key) return;

    modes.set(key, mode);
    const write = (pendingWrites.get(key) ?? Promise.resolve())
      .then(() => AsyncStorage.setItem(key, mode))
      .catch(() => undefined);
    pendingWrites.set(key, write);
    void write.then(() => {
      if (pendingWrites.get(key) === write) pendingWrites.delete(key);
    });
  }, [key]);

  const selectedMode = selection?.key === key ? selection.mode : null;
  return [key ? modes.get(key) ?? selectedMode : selectedMode ?? defaultMode, setMode] as const;
}
