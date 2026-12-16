import { useSyncExternalStore } from 'react';
import { getServerStatus, subscribeServerStatus } from '@/src/shared/network/serverStatus';

export function useServerStatus() {
  return useSyncExternalStore(subscribeServerStatus, getServerStatus, getServerStatus);
}
