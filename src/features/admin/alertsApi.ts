import { apiClient } from '@/utils/apiClient';

export type AlertTrigger = 'onec_unavailable' | 'order_export_stalled';
export type AlertScope = 'all' | AlertTrigger;
export type AlertMode = 'enabled' | 'disabled' | 'snoozed';
export type AlertSetting = { scope: AlertScope; mode: AlertMode; mutedUntil: string | null };
export type AlertChange = { scope: AlertScope; mode: AlertMode; minutes?: number };
export type AdminIncident = {
  id: number; trigger: AlertTrigger; status: 'open' | 'resolved'; openedAt: string;
  resolvedAt: string | null; detail: string; suppressedBy: AlertTrigger | null;
};
export type AdminAlerts = {
  checkedAt: string | null;
  signalStatus: Record<AlertTrigger, 'unknown' | 'ok' | 'problem'>;
  incidents: AdminIncident[];
  rules: { trigger: AlertTrigger; title: string; description: string }[];
  preferences: AlertSetting[];
};

export function requestAdminAlerts(userId: number, signal: AbortSignal, change?: AlertChange) {
  const path = '/api/admin/alerts';
  return apiClient<AlertChange, AdminAlerts>(change ? path + '/preferences' : path, {
    method: change ? 'PATCH' : 'GET', body: change, expectedUserId: userId, signal,
  });
}

export function isAlertMuted(setting?: AlertSetting, now = Date.now()) {
  return setting?.mode === 'disabled' || (setting?.mode === 'snoozed' && Date.parse(setting.mutedUntil ?? '') > now);
}

export function alertSettingLabel(setting?: AlertSetting, now = Date.now()) {
  if (setting?.mode === 'disabled') return 'Выключены';
  if (setting?.mutedUntil && isAlertMuted(setting, now)) {
    return 'Пауза до ' + alertTime(setting.mutedUntil);
  }
  return 'Включены';
}

export function alertTime(value: string) {
  return new Date(value).toLocaleString('ru-RU', {
    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
  });
}
