import { Ionicons } from '@expo/vector-icons';
import { FlatList } from 'react-native';

import { FeedbackListRow } from '../feedback/FeedbackListRow';
import { HelpEmptyConversation } from '../help/components/HelpEmptyConversation';
import type { MenuAnchor } from './KanbanDrag';
import type { Ticket } from './board';
import { kanbanStatusIcons } from './kanbanStatusIcons';

type Props = {
  tickets: Ticket[];
  onOpen: (ticket: Ticket) => void;
  onMenu: (ticket: Ticket, anchor: MenuAnchor) => void;
  canOpenMenu: (ticket: Ticket) => boolean;
};

export function KanbanChatList({ tickets, onOpen, onMenu, canOpenMenu }: Props) {
  const dateNow = Date.now();
  const sorted = [...tickets].sort((a, b) =>
    (b.chatUpdatedAt ?? b.updatedAt).localeCompare(a.chatUpdatedAt ?? a.updatedAt) || b.id - a.id);
  return (
    <FlatList
      style={{ flex: 1 }}
      data={sorted}
      keyExtractor={ticket => String(ticket.id)}
      contentContainerStyle={!sorted.length ? { flexGrow: 1, justifyContent: 'center' } : undefined}
      ListEmptyComponent={<HelpEmptyConversation content={{
        icon: <Ionicons name="chatbubbles-outline" size={36} color="#fff" />,
        title: 'Пока нет чатов',
        subtitle: 'Создайте задачу, чтобы начать переписку.'
      }} />}
      renderItem={({ item }) => (
        <FeedbackListRow
          ticket={{ ...item, createdAt: item.createdAt ?? item.updatedAt }}
          badgeIcon={kanbanStatusIcons[item.status]}
          dateNow={dateNow}
          onOpen={() => onOpen(item)}
          onMenu={canOpenMenu(item) ? (_id, anchor) => onMenu(item, anchor) : undefined}
        />
      )}
    />
  );
}
