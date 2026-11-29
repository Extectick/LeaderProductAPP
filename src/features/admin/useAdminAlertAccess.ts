import { useCallback, useEffect, useState } from 'react';
import { useIsFocused } from 'expo-router/react-navigation';
import { AppState } from 'react-native';
import { apiClient } from '@/utils/apiClient';
import type { Profile } from '@/types/userTypes';

import { alertEmployeeId } from './adminAlertPush';

export function useAdminAlertAccess(profile?: Profile | null) {
  const userId = alertEmployeeId(profile);
  const key = userId && JSON.stringify([userId, profile?.role?.id, profile?.currentProfileType]);
  const focused = useIsFocused();
  const [result, setResult] = useState<{key: string; state: 'allowed' | 'denied' | 'error'} | null>(null);
  const [retry, setRetry] = useState(0);
  const reload = useCallback(() => setRetry(n => n + 1), []);
  useEffect(() => {
    if (!key || !userId || !focused) return;
    const controller = new AbortController();
    const check = async () => {
      try {
        const r = await apiClient<void, {allowed: boolean}>('/api/admin/alerts/access', {expectedUserId: userId, signal: controller.signal});
        if (!controller.signal.aborted) setResult({key, state: r.ok ? (r.data?.allowed === true ? 'allowed' : 'denied') : 'error'});
      } catch {
        if (!controller.signal.aborted) setResult({key, state: 'error'});
      }
    };
    void check();
    const sub = AppState.addEventListener('change', state => { if (state === 'active') reload(); });
    return () => { controller.abort(); sub.remove(); };
  }, [key, userId, focused, retry, reload]);
  return {state: !key ? 'denied' : result?.key === key ? result.state : 'loading', reload};
}
