import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { UserAvatar } from '@/components/Profile/UserAvatar';
import { Colors, type ThemeKey } from '@/constants/Colors';

import { categoryLabels, type Status, type Ticket } from './board';
import { kanbanStatusIcons } from './kanbanStatusIcons';

type Palette = (typeof Colors)[ThemeKey];
export const columnColors = [
  '#C8EAF1',
  '#D2DFFF',
  '#F8E1BE',
  '#EAD8F7',
];

export function KanbanCompleteIcon({ color, hovered, disabled }: {
  color: string; hovered: boolean; disabled: boolean;
}) {
  return (
    <View pointerEvents="none" style={{ opacity: disabled ? 0.35 : 1 }}>
      <Ionicons name={hovered && !disabled ? 'checkmark-circle' : 'checkmark-circle-outline'}
        size={50} color={color} accessible={false} />
    </View>
  );
}

export function ColumnRibbon({ status, title, count, color, compact }: {
  status: Status; title: string; count: number; color: string; compact: boolean;
}) {
  const halfHeight = compact ? 20 : 17;
  return (
    <View style={[styles.ribbon, { marginHorizontal: compact ? 2 : 8 }]}>
      <View style={[styles.ribbonBody, { backgroundColor: color, height: halfHeight * 2 }, compact && styles.ribbonCompact]}>
        {!compact && <Ionicons name={kanbanStatusIcons[status]} size={15} color="#122032" accessible={false} />}
        <Text accessibilityRole="header" accessibilityLabel={title}
          style={[styles.ribbonTitle, compact && styles.ribbonTitleCompact]}>
          {compact && title === 'Запланировано' ? 'В планах' : title}
        </Text>
        <View style={styles.ribbonMeta}>
          {compact && <Ionicons name={kanbanStatusIcons[status]} size={11} color="#122032" accessible={false} />}
          <Text style={[styles.ribbonCount, compact && styles.ribbonTitleCompact]}>{count}</Text>
        </View>
      </View>
      <View style={{ borderTopWidth: halfHeight, borderBottomWidth: halfHeight, borderLeftWidth: compact ? 4 : 9,
        borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: color }} />
    </View>
  );
}

function CardPerson({ id, name, avatar, role, colors, compact }: {
  id: number; name: string | null; avatar?: string | null; role: string; colors: Palette; compact: boolean;
}) {
  const initials = name?.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() || '—';
  return (
    <View style={[styles.person, compact && styles.personCompact]}>
      {!compact ? <Text style={[styles.personRole, { color: colors.secondaryText }]}>{role}:</Text> : null}
      <UserAvatar identityKey={id} uri={avatar} initials={initials} size={compact ? 14 : 20}
        accessibilityLabel={compact ? `${role}: ${name || '—'}` : undefined} color={colors.tint} backgroundColor={colors.background} />
      {!compact ? <Text numberOfLines={1} style={[styles.personName, { color: colors.secondaryText }]}>{name || '—'}</Text> : null}
    </View>
  );
}

export function KanbanCard({ ticket, colors, compact, menuEnabled, onOpen }: {
  ticket: Ticket; colors: Palette; compact: boolean; menuEnabled: boolean; onOpen: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityHint={menuEnabled ? 'Долгое нажатие открывает действия' : undefined}
      onPress={onOpen} style={({ pressed }) => [styles.card, {
        borderColor: colors.inputBorder, borderLeftColor: assigneeStripe(ticket.assigneeId), backgroundColor: colors.cardBackground, opacity: pressed ? 0.75 : 1,
      }, compact && styles.cardCompact]}>
      <Text style={{ color: colors.secondaryText, fontSize: compact ? 9 : 12 }}>
        {compact ? `#${ticket.id}` : `#${ticket.id} · ${categoryLabels[ticket.category]}`}
      </Text>
      <Text numberOfLines={compact ? 3 : undefined} style={[styles.subject, { color: colors.text }, compact && styles.subjectCompact]}>{ticket.subject}</Text>
      <View style={compact ? styles.peopleCompact : styles.people}>
        <CardPerson id={ticket.ownerId} name={ticket.ownerName} avatar={ticket.ownerAvatarUrl}
          role="Автор" colors={colors} compact={compact} />
        {ticket.assigneeId != null ? <CardPerson id={ticket.assigneeId} name={ticket.assigneeName} avatar={ticket.assigneeAvatarUrl}
          role="Исполнитель" colors={colors} compact={compact} /> :
          !compact ? <Text style={[styles.personName, { color: colors.secondaryText }]}>Без исполнителя</Text> : null}
      </View>
      {ticket.canEditComment && ticket.adminComment ? (
        <Text numberOfLines={compact ? 2 : undefined} style={{ color: colors.secondaryText, fontSize: compact ? 9 : 12 }}>{ticket.adminComment}</Text>
      ) : null}
      {ticket.unreadCount > 0 ? <Text accessibilityLabel={`Непрочитано: ${ticket.unreadCount}`}
        style={{ color: colors.tint, fontSize: compact ? 9 : 12 }}>{compact ? ticket.unreadCount : `Непрочитано: ${ticket.unreadCount}`}</Text> : null}
    </Pressable>
  );
}

function assigneeStripe(id: number | null) {
  if (id == null) return '#8b929b';
  const hash = Math.imul(id, 0x9e3779b1);
  const hue = (hash >>> 0) % 360;
  return `hsl(${hue}, 63%, 48%)`;
}

const styles = StyleSheet.create({
  ribbon: { flexDirection: 'row', marginTop: 4, marginBottom: 8 },
  ribbonBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 9, borderTopLeftRadius: 6, borderBottomLeftRadius: 6 },
  ribbonCompact: { flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-start', gap: 1, paddingHorizontal: 2 },
  ribbonTitle: { color: '#122032', flexShrink: 1, fontWeight: '700', fontSize: 13 },
  ribbonMeta: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  ribbonCount: { color: '#122032', fontSize: 12, fontVariant: ['tabular-nums'] },
  ribbonTitleCompact: { fontSize: 8, lineHeight: 9 },
  card: { minWidth: 0, width: '100%', overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderLeftWidth: 2, borderRadius: 7, padding: 9, gap: 5 },
  cardCompact: { padding: 3, gap: 3, borderRadius: 4 },
  subject: { fontSize: 14, fontWeight: '700' },
  subjectCompact: { fontSize: 9, lineHeight: 12 },
  people: { gap: 4 },
  peopleCompact: { flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 5, minWidth: 0 },
  personCompact: { gap: 0 },
  personRole: { fontSize: 12 },
  personName: { flexShrink: 1, fontSize: 12 },
});
