import { Ionicons } from '@expo/vector-icons';
import { useMemo, useRef } from 'react';
import { FlatList, Platform } from 'react-native';

import { AppListPanel } from '@/components/ui/AppListPanel';
import { asHelpTicket, statusLabels } from '../feedback/feedbackApi';
import { HelpEmptyConversation } from '../help/components/HelpEmptyConversation';
import { HelpTicketRow } from '../help/components/HelpTicketRow';
import { useHelpTheme } from '../help/helpTheme';
import type { MenuAnchor } from './KanbanDrag';
import type { Ticket } from './board';
import { kanbanStatusIcons } from './kanbanStatusIcons';

const scrollId = 'kanban-chat-scroll';

type Props = {
  tickets: Ticket[];
  focused: boolean;
  onOpen: (ticket: Ticket) => void;
  onMenu: (ticket: Ticket, anchor: MenuAnchor) => void;
  canOpenMenu: (ticket: Ticket) => boolean;
};

export function KanbanChatList({ tickets, focused, onOpen, onMenu, canOpenMenu }: Props) {
  const colors = useHelpTheme();
  const scrollRef = useRef<FlatList<Ticket>>(null);
  const dateNow = Date.now();
  const sorted = useMemo(() => [...tickets].sort((a, b) =>
    (b.chatUpdatedAt ?? b.updatedAt).localeCompare(a.chatUpdatedAt ?? a.updatedAt) || b.id - a.id), [tickets]);
  const renderList = ({ paddingTop, paddingBottom }: { paddingTop: number; paddingBottom: number }) => (
    <FlatList
      ref={scrollRef}
      nativeID={scrollId}
      testID="kanban-chat-list"
      style={{ flex: 1, backgroundColor: colors.background }}
      data={sorted}
      keyExtractor={ticket => String(ticket.id)}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={Platform.OS !== 'web'}
      contentContainerStyle={[{ paddingTop, paddingBottom }, !sorted.length && { flexGrow: 1, justifyContent: 'center' }]}
      ListEmptyComponent={<HelpEmptyConversation content={{
        icon: <Ionicons name="chatbubbles-outline" size={36} color="#fff" />,
        title: 'Пока нет чатов',
        subtitle: 'Создайте задачу, чтобы начать переписку.',
      }} />}
      renderItem={({ item }) => (
        <HelpTicketRow
          ticket={asHelpTicket({ ...item, createdAt: item.createdAt ?? item.updatedAt })}
          badge={statusLabels[item.status]}
          badgeIcon={kanbanStatusIcons[item.status]}
          hideMessagePreview={item.status === 'CLOSED' && item.lastMessage?.authorRole === 'SYSTEM' &&
            item.lastMessage.text === `Статус: ${statusLabels.CLOSED}`}
          leadingUser={item.assigneeId !== null
            ? { id: item.assigneeId, name: item.assigneeName || 'ИТ', avatarUrl: item.assigneeAvatarUrl ?? null }
            : { id: item.ownerId, name: item.ownerName || 'Автор', avatarUrl: item.ownerAvatarUrl ?? null }}
          dateNow={dateNow}
          diagnostics={false}
          anchorLongPress
          onPress={() => onOpen(item)}
          onMenu={canOpenMenu(item) ? anchor => { if (anchor) onMenu(item, anchor); } : undefined}
        />
      )}
    />
  );
  if (Platform.OS === 'web') {
    return <AppListPanel header={null} initialHeaderHeight={0} active={focused} scrollRef={scrollRef} scrollId={scrollId}
      scrollbarLabel="Прокрутка списка обращений" renderList={renderList} ids={{ root: 'kanban-chat-panel' }} />;
  }
  return renderList({ paddingTop: 0, paddingBottom: 0 });
}
