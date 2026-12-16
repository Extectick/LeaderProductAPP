import React from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Menu } from 'react-native-paper';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import type { ClientOrder } from '@/utils/clientOrdersService';
import { amendmentStatusLabel } from '../lib/orderSubmissionPresentation';
import { getOrderDisplayStatus, getOrderDisplayStatusLabel, getOrderDisplayStatusLabelWithQueue } from '../lib/clientOrdersShared';
import { isDeviceDraftVersionConflict } from '../lib/draftReview';
import { orderStatusIcon, orderStatusTone } from '../lib/orderPresentation';

type DeviceOrder = ClientOrder & {
  offlineDraftStatus?: string;
  inboxReceipt?: { accepted?: boolean };
};

type StatusPresentation = {
  label: string;
  code: string;
  detail?: string;
  position?: number;
};

function describeOrderStatus(order: DeviceOrder | null, online: boolean): StatusPresentation {
  const code = getOrderDisplayStatus(order);
  const label = amendmentStatusLabel(order) || getOrderDisplayStatusLabelWithQueue(order);
  if (!order) return { label, code };

  if (order.origin === 'device') {
    if (order.offlineDraftStatus === 'READY_TO_SEND') {
      return {
        label: amendmentStatusLabel(order) || 'В очереди на устройстве', code: 'QUEUED',
        detail: online ? undefined : 'Отправится, когда появится связь',
      };
    }
    if (order.offlineDraftStatus === 'API_ACCEPTED') {
      return { label: amendmentStatusLabel(order) || 'Принят сервером, обрабатывается', code: 'QUEUED' };
    }
    if (order.offlineDraftStatus === 'SENDING') {
      return { label: amendmentStatusLabel(order) || (order.inboxReceipt?.accepted ? 'Заказ принят сервером' : 'Проверяется приём заказа'), code: 'QUEUED' };
    }
    if (order.offlineDraftStatus === 'NEEDS_EDIT' && isDeviceDraftVersionConflict(order)) {
      return { label: 'Изменения не отправлены', detail: 'Версия заказа изменилась', code: 'REJECTED' };
    }
    const localLabel = amendmentStatusLabel(order) || getOrderDisplayStatusLabel(order);
    if (order.offlineDraftStatus === 'SEND_ERROR' || order.offlineDraftStatus === 'NEEDS_EDIT'
      || order.offlineDraftStatus === 'PRICE_REVIEW') return { label: localLabel, code: 'REJECTED' };
    return { label: localLabel, code };
  }

  if (order.syncState === 'ERROR') return { label: 'Ошибка отправки', code: 'REJECTED' };
  if (order.syncState === 'CONFLICT') return { label: 'Конфликт версий', code: 'REJECTED' };
  if (order.syncState === 'QUEUED' && code !== 'CANCELLED' && code !== 'REJECTED') {
    const position = Number(order.queuePosition);
    return {
      label: order.number1c || order.isPostedIn1c ? 'Изменения в очереди' : 'В очереди на отправку в 1С',
      code: 'QUEUED',
      ...(Number.isInteger(position) && position > 0 ? { position, detail: `Позиция ${position}` } : null),
    };
  }
  if (order.isPostedIn1c === true && order.syncState === 'SYNCED'
    && (code === 'DRAFT' || code === 'QUEUED' || code === 'SENT_TO_1C')) {
    return { label: 'Проведён в 1С', code: 'POSTED' };
  }
  if (order.number1c && order.syncState === 'SYNCED' && order.isPostedIn1c === false && order.last1cError) {
    return { label: 'Ошибка проведения', code: 'REJECTED' };
  }
  return { label, code };
}

export function MobileOrderStatus({ order, online, visible, onOpen, onClose }: {
  order: ClientOrder | null;
  online: boolean;
  visible: boolean;
  onOpen: () => void;
  onClose: () => void;
}) {
  const colors = useAppSurfaceTheme();
  const { label, code, detail, position } = describeOrderStatus(order, online);
  const icon = orderStatusIcon(code).name as React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  const color = {
    neutral: colors.muted,
    info: colors.accentText,
    danger: colors.danger,
    success: colors.green,
  }[orderStatusTone(code)];
  const statusLabel = detail ? `${label}. ${detail}` : label;
  return (
    <Menu
      visible={visible}
      onDismiss={onClose}
      overlayAccessibilityLabel="Закрыть статус заказа"
      contentStyle={[styles.popup, { backgroundColor: colors.elevated, borderColor: colors.line }]}
      anchor={(
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Статус документа: ${statusLabel}`}
          accessibilityState={{ expanded: visible }}
          onPress={onOpen}
          style={({ pressed }) => [styles.button, { backgroundColor: colors.panel, opacity: pressed ? 0.78 : 1 }]}
        >
          <MaterialCommunityIcons name={icon} size={19} color={color} />
          {position ? (
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
              style={[styles.badge, { backgroundColor: colors.accentText, borderColor: colors.background }]}>
              <Text style={[styles.badgeText, { color: colors.background }]}>{position > 99 ? '99+' : position}</Text>
            </View>
          ) : null}
        </Pressable>
      )}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={statusLabel}
        accessibilityHint="Закрывает статус заказа"
        accessibilityLiveRegion="polite"
        onPress={onClose}
        style={styles.status}
      >
        <MaterialCommunityIcons name={icon} size={18} color={color} />
        <View style={styles.description}>
          <Text style={[styles.label, { color }]}>{label}</Text>
          {detail ? <Text style={[styles.detail, { color: colors.muted }]}>{detail}</Text> : null}
        </View>
      </Pressable>
    </Menu>
  );
}

const styles = StyleSheet.create({
  button: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -3, right: -3, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 3, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontSize: 9, lineHeight: 11, fontWeight: '700', includeFontPadding: false },
  popup: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, paddingVertical: 0 },
  status: { maxWidth: 244, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
  description: { flexShrink: 1, minWidth: 0, gap: 2 },
  label: { fontSize: 13, lineHeight: 17, fontWeight: '600', includeFontPadding: false },
  detail: { fontSize: 12, lineHeight: 16, includeFontPadding: false },
});
