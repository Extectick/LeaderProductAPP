import { jwtDecode } from 'jwt-decode';
import { createManagedSocketConnection } from '@/src/shared/socket/managedSocket';
import { API_BASE_URL } from '@/utils/config';
import { getAccessTokenForRequest, refreshToken } from '@/utils/tokenService';

function belongsTo(token: string | null, userId: number): token is string {
  try {
    return !!token && jwtDecode<{ userId: number }>(token).userId === userId;
  } catch {
    return false;
  }
}

export function connectKanban(userId: number, reload: () => void, deny: () => void) {
  const tokenForAccount = async (signal?: AbortSignal, refresh = false) => {
    let token = await getAccessTokenForRequest();
    if (signal?.aborted || !belongsTo(token, userId)) return null;
    if (refresh) token = await refreshToken();
    return !signal?.aborted && belongsTo(token, userId) ? token : null;
  };
  return createManagedSocketConnection({
    url: API_BASE_URL + '/kanban',
    loggerPrefix: '[kanban]',
    getAccessToken: tokenForAccount,
    refreshAccessToken: (signal) => tokenForAccount(signal, true),
    onSocketReady(socket) {
      socket.on('connect', reload);
      socket.on('kanban:changed', reload);
      socket.on('kanban:denied', deny);
      socket.on('connect_error', (error) => {
        if (error.message === 'Kanban access denied') deny();
      });
    },
  });
}
