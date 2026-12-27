import { Ionicons } from '@expo/vector-icons';
import { useMemo, useRef } from 'react';
import { FlatList, Platform, Text, View } from 'react-native';

import { APP_LAYOUT } from '@/src/shared/layout/appLayout';
import { APP_CONVERSATION_ROW_MIN_HEIGHT } from '@/components/ui/AppConversationListRow';
import { AppListPanel } from '@/components/ui/AppListPanel';
import { FeedbackChat } from '../feedback/FeedbackScreen';
import { asHelpTicket, statusLabels } from '../feedback/feedbackApi';
import { HelpEmptyConversation } from '../help/components/HelpEmptyConversation';
import { HelpKeyboardFrame } from '../help/components/HelpKeyboardFrame';
import { HelpPhotoPortalProvider } from '../help/components/HelpPhotoPortal';
import { HelpPrimaryButton } from '../help/components/HelpPrimitives';
import { HelpTicketRow } from '../help/components/HelpTicketRow';
import { useHelpTheme } from '../help/helpTheme';
import type { MenuAnchor } from './KanbanDrag';
import type { Ticket } from './board';
import { kanbanStatusIcons } from './kanbanStatusIcons';

const scrollId = 'kanban-chat-scroll';
const ignoreRead = () => {};

type Props = {
  tickets: Ticket[];
  focused: boolean;
  userId: number | null | undefined;
  canManage?: boolean;
  splitView: boolean;
  active: number | 'new' | null;
  onNew: () => void;
  onCreated: (id: number) => void;
  onRead?: (id: number) => void;
  onOpen: (ticket: Ticket) => void;
  onMenu: (ticket: Ticket, anchor: MenuAnchor) => void;
  canOpenMenu: (ticket: Ticket) => boolean;
};

export function KanbanChatList({
  tickets, focused, userId, canManage = false, splitView, active,
  onNew, onCreated, onRead = ignoreRead, onOpen, onMenu, canOpenMenu,
}: Props) {
  const colors = useHelpTheme();
  const scrollRef = useRef<FlatList<Ticket>>(null);
  const dateNow = Date.now();
  const selected = splitView ? active : null;
  const summary = useMemo(() => {
    const ticket = tickets.find(item => item.id === selected);
    return ticket ? { ...ticket, createdAt: ticket.createdAt ?? ticket.updatedAt } : undefined;
  }, [selected, tickets]);
  const sorted = useMemo(() => [...tickets].sort((a, b) =>
    (b.chatUpdatedAt ?? b.updatedAt).localeCompare(a.chatUpdatedAt ?? a.updatedAt) || b.id - a.id), [tickets]);
  const initialScrollIndex = useRef(sorted.findIndex(ticket => ticket.id === selected));
  const renderList = ({ paddingTop, paddingBottom }: { paddingTop: number; paddingBottom: number }) => (
    <FlatList
      ref={scrollRef}
      nativeID={scrollId}
      testID="kanban-chat-list"
      style={{ flex: 1, backgroundColor: colors.background }}
      data={sorted}
      extraData={selected}
      initialScrollIndex={splitView && initialScrollIndex.current > 0 ? initialScrollIndex.current : undefined}
      getItemLayout={splitView ? (_, index) => ({
        index,
        length: APP_CONVERSATION_ROW_MIN_HEIGHT,
        offset: paddingTop + index * APP_CONVERSATION_ROW_MIN_HEIGHT,
      }) : undefined}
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
          hoverBackgroundColor={colors.dark ? '#398DFF0D' : '#3289FF06'}
          selected={selected === item.id}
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
  const list = Platform.OS === 'web'
    ? <AppListPanel header={null} active={focused} scrollRef={scrollRef} scrollId={scrollId}
        scrollbarLabel="Прокрутка списка обращений" renderList={renderList} ids={{ root: 'kanban-chat-panel' }} />
    : renderList({ paddingTop: 0, paddingBottom: 0 });

  return (
    <View style={{ flex: 1, flexDirection: 'row', minHeight: 0, backgroundColor: colors.background }}>
      <View style={splitView
        ? { width: APP_LAYOUT.helpListWidth, flexShrink: 0, borderRightWidth: 1, borderRightColor: colors.line }
        : { flex: 1, minWidth: 0 }}>
        {list}
      </View>
      {splitView && (
        <View testID="kanban-conversation-pane" style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
          {selected !== null && userId ? (
            <HelpPhotoPortalProvider>
              <HelpKeyboardFrame enabled={focused} style={{
                flex: 1, width: '100%', maxWidth: APP_LAYOUT.chatMaxWidth, alignSelf: 'center',
              }}>
                <FeedbackChat key={`${userId}:${selected}`} id={selected} userId={userId} summary={summary}
                  kanbanSuggestion={selected === 'new'} visible={focused} entrySettled canManage={canManage} dockComposer
                  onCreated={onCreated} onRead={onRead} />
              </HelpKeyboardFrame>
            </HelpPhotoPortalProvider>
          ) : (
            <View testID="kanban-select-conversation" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 14 }}>
              <Ionicons name="chatbubbles-outline" size={44} color={colors.accentText} />
              <Text style={{ color: colors.text, fontSize: 24, fontWeight: '600', textAlign: 'center' }}>Чаты задач</Text>
              <Text style={{ color: colors.muted, fontSize: 15, lineHeight: 22, textAlign: 'center' }}>
                Выберите задачу слева или создайте новую
              </Text>
              <View style={{ marginTop: 12, minWidth: 220 }}>
                <HelpPrimaryButton text="Новая задача" onPress={onNew} />
              </View>
            </View>
          )}
        </View>
      )}
    </View>
  );
}
