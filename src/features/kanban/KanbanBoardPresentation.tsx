import { Pressable, StyleSheet, Text, View } from 'react-native';
import { UserAvatar } from '@/components/Profile/UserAvatar';
import { Colors, type ThemeKey } from '@/constants/Colors';

import { categoryLabels, type Ticket } from './board';

type Palette = (typeof Colors)[ThemeKey];
export const columnColors = [
  { ribbon: '#38a6e3', accent: '#238ac2' },
  { ribbon: '#73a8f5', accent: '#527bc8' },
  { ribbon: '#f3bc70', accent: '#b37328' },
  { ribbon: '#be9bed', accent: '#8658bd' },
  { ribbon: '#76c9a2', accent: '#40876a' },
];

export function ColumnRibbon({ title, count, color, overview }: {
  title: string; count: number; color: string; overview: boolean;
}) {
  const halfHeight = overview ? 20 : 17;
  return (
    <View style={[styles.ribbon, { marginHorizontal: overview ? 2 : 8 }]}>
      <View style={[styles.ribbonBody, { backgroundColor: color, height: halfHeight * 2 }, overview && styles.ribbonCompact]}>
        <Text accessibilityRole="header" accessibilityLabel={title}
          style={[styles.ribbonTitle, overview && styles.ribbonTitleCompact]}>
          {overview && title === 'Запланировано' ? 'В планах' : title}
        </Text>
        <Text style={[styles.ribbonCount, overview && styles.ribbonTitleCompact]}>{count}</Text>
      </View>
      <View style={{ borderTopWidth: halfHeight, borderBottomWidth: halfHeight, borderLeftWidth: overview ? 4 : 9,
        borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: color }} />
    </View>
  );
}

function CardPerson({ id, name, avatar, label, colors, overview }: {
  id: number; name: string | null; avatar?: string | null; label: string; colors: Palette; overview: boolean;
}) {
  const initials = name?.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() || '—';
  return (
    <View style={[styles.person, overview && styles.personCompact]}>
      <UserAvatar identityKey={id} uri={avatar} initials={initials} size={overview ? 14 : 20}
        accessibilityLabel={label} color={colors.tint} backgroundColor={colors.background} />
      {!overview ? <Text numberOfLines={1} style={[styles.personName, { color: colors.secondaryText }]}>{label}</Text> : null}
    </View>
  );
}

export function KanbanCard({ ticket, colors, accent, overview, menuEnabled, onOpen }: {
  ticket: Ticket; colors: Palette; accent: string; overview: boolean; menuEnabled: boolean; onOpen: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityHint={menuEnabled ? 'Долгое нажатие открывает действия' : undefined}
      onPress={onOpen} style={({ pressed }) => [styles.card, {
        borderColor: colors.inputBorder, borderLeftColor: accent, backgroundColor: colors.cardBackground, opacity: pressed ? 0.75 : 1,
      }, overview && styles.cardCompact]}>
      <Text style={{ color: colors.secondaryText, fontSize: overview ? 9 : 12 }}>
        {overview ? `#${ticket.id}` : `#${ticket.id} · ${categoryLabels[ticket.category]}`}
      </Text>
      <Text numberOfLines={overview ? 3 : undefined} style={[styles.subject, { color: colors.text }, overview && styles.subjectCompact]}>{ticket.subject}</Text>
      <View style={overview ? styles.peopleCompact : styles.people}>
        <CardPerson id={ticket.ownerId} name={ticket.ownerName} avatar={ticket.ownerAvatarUrl}
          label={`Автор: ${ticket.ownerName || '—'}`} colors={colors} overview={overview} />
        {ticket.assigneeId != null ? <CardPerson id={ticket.assigneeId} name={ticket.assigneeName} avatar={ticket.assigneeAvatarUrl}
          label={`Исполнитель: ${ticket.assigneeName || '—'}`} colors={colors} overview={overview} /> :
          !overview ? <Text style={[styles.personName, { color: colors.secondaryText }]}>Без исполнителя</Text> : null}
      </View>
      {ticket.canEditComment && ticket.adminComment ? (
        <Text numberOfLines={overview ? 2 : undefined} style={{ color: colors.secondaryText, fontSize: overview ? 9 : 12 }}>{ticket.adminComment}</Text>
      ) : null}
      {ticket.unreadCount > 0 ? <Text accessibilityLabel={`Непрочитано: ${ticket.unreadCount}`}
        style={{ color: colors.tint, fontSize: overview ? 9 : 12 }}>{overview ? ticket.unreadCount : `Непрочитано: ${ticket.unreadCount}`}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ribbon: { flexDirection: 'row', marginTop: 4, marginBottom: 8 },
  ribbonBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 9, borderTopLeftRadius: 6, borderBottomLeftRadius: 6 },
  ribbonCompact: { flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-start', gap: 1, paddingHorizontal: 2 },
  ribbonTitle: { color: '#122032', flexShrink: 1, fontWeight: '700', fontSize: 13 },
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
  personName: { flexShrink: 1, fontSize: 12 },
});
