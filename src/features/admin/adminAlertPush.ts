import type { Profile } from '@/types/userTypes';

export function alertEmployeeId(profile?: Profile | null) {
  if (profile?.profileStatus !== 'ACTIVE' || profile.employeeProfile?.status !== 'ACTIVE') return null;
  if (profile.currentProfileType && profile.currentProfileType !== 'EMPLOYEE') return null;
  return profile.id;
}

type AdminAlertPush = { recipientUserId: number };

export function parseAdminAlertPush(raw: unknown): AdminAlertPush | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  if (data.type !== 'ADMIN_ALERT') return null;
  if (typeof data.recipientUserId !== 'number' && typeof data.recipientUserId !== 'string') return null;
  const recipientUserId = Number(data.recipientUserId);
  if (!Number.isSafeInteger(recipientUserId) || recipientUserId <= 0) return null;
  return { recipientUserId };
}

export function adminAlertPushMatches(recipientUserId: number, userId: number | null) {
  return recipientUserId === userId;
}
