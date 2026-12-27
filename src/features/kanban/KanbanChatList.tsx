import { Ionicons } from '@expo/vector-icons';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Text, View } from 'react-native';

import { Colors } from '@/constants/Colors';
import { APP_LAYOUT } from '@/src/shared/layout/appLayout';
import { AppListPanel } from '@/components/ui/AppListPanel';
import { FeedbackChat } from '../feedback/FeedbackScreen';
import { asHelpTicket, statusLabels } from '../feedback/feedbackApi';
import { HelpEmptyConversation } from '../help/components/HelpEmptyConversation';
import { HelpKeyboardFrame } from '../help/components/HelpKeyboardFrame';
import { HelpPhotoPortalProvider } from '../help/components/HelpPhotoPortal';
import { HelpTicketRow } from '../help/components/HelpTicketRow';
import { useHelpTheme } from '../help/helpTheme';
import type { MenuAnchor } from './KanbanDrag';
import { KanbanHeaderAction } from './KanbanHeader';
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
  header?: ReactNode;
  archived?: boolean;
  loading?: boolean;
  onBack?: () => void;
  onRestore?: (ticket: Ticket) => void;
  canRestore?: (ticket: Ticket) => boolean;
  onCreated: (id: number) => void;
  onRead?: (id: number) => void;
  onOpen: (ticket: Ticket) => void;
  onMenu: (ticket: Ticket, anchor: MenuAnchor) => void;
  canOpenMenu: (ticket: Ticket) => boolean;
};

export function KanbanChatList({
  tickets, focused, userId, canManage = false, splitView, active, header,
  archived = false, loading = false, onBack, onRestore, canRestore,
  onCreated, onRead = ignoreRead, onOpen, onMenu, canOpenMenu,
}: Props) {
  const colors = useHelpTheme();
  const summary = useMemo(() => {
    const ticket = tickets.find(item => item.id === active);
    return ticket ? { ...ticket, createdAt: ticket.createdAt ?? ticket.updatedAt } : undefined;
  }, [active, tickets]);
  const chat = splitView && active !== null && userId ? (
    <HelpPhotoPortalProvider>
      <HelpKeyboardFrame enabled={focused} style={{
        flex: 1, width: '100%', maxWidth: APP_LAYOUT.chatMaxWidth, alignSelf: 'center',
      }}>
        <FeedbackChat key={`${userId}:${active}`} id={active} userId={userId} summary={summary}
          kanbanSuggestion={active === 'new'} visible={focused} entrySettled canManage={canManage} dockComposer
          onBack={onBack} onCreated={onCreated} onRead={onRead} />
      </HelpKeyboardFrame>
    </HelpPhotoPortalProvider>
  ) : null;

  return (
    <View style={{ flex: 1, flexDirection: 'row', minHeight: 0, backgroundColor: colors.background }}>
      <View style={splitView
        ? { width: APP_LAYOUT.helpListWidth, flexShrink: 0, borderRightWidth: 1, borderRightColor: colors.line }
        : { flex: 1, minWidth: 0 }}>
        {header}
        <KanbanTicketList key={archived ? 'archive' : 'active'} {...{
          tickets, focused, archived, loading, onRestore, canRestore, onOpen, onMenu, canOpenMenu,
        }} selected={splitView ? active : null} />
      </View>
      {splitView && (
        <View testID="kanban-conversation-pane" style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
          {chat ?? (
            <View testID="kanban-select-conversation" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 14 }}>
              <Ionicons name="chatbubbles-outline" size={44} color={colors.accentText} />
              <Text style={{ color: colors.text, fontSize: 24, fontWeight: '600', textAlign: 'center' }}>Чаты задач</Text>
              <Text style={{ color: colors.muted, fontSize: 15, lineHeight: 22, textAlign: 'center' }}>
                {archived ? 'Выберите задачу в архиве' : 'Выберите задачу слева'}
              </Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

function KanbanTicketList({
  tickets, focused, archived, loading, selected, onRestore, canRestore, onOpen, onMenu, canOpenMenu,
}: Pick<Props, 'tickets' | 'focused' | 'archived' | 'loading' | 'onRestore' | 'canRestore' | 'onOpen' | 'onMenu' | 'canOpenMenu'> & {
  selected: Props['active'];
}) {
  const colors = useHelpTheme();
  const scrollRef = useRef<FlashListRef<Ticket>>(null);
  const [laidOut, setLaidOut] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const positioned = useRef<Props['active']>(null);
  const scrollFlight = useRef<Promise<void>>(Promise.resolve());
  const dateNow = Date.now();
  const sorted = useMemo(() => [...tickets].sort((a, b) =>
    (b.chatUpdatedAt ?? b.updatedAt).localeCompare(a.chatUpdatedAt ?? a.updatedAt) || b.id - a.id), [tickets]);
  const selectedIndex = sorted.findIndex(ticket => ticket.id === selected);

  useEffect(() => {
    if (selectedIndex < 0) positioned.current = null;
    if (!focused || !laidOut || !loaded || selectedIndex < 0 || positioned.current === selected) return;
    // FlashList measures intermediate cells while seeking. Finish the previous
    // seek before starting another so rapid selections land on the last task.
    let canceled = false;
    const frame = requestAnimationFrame(() => {
      scrollFlight.current = scrollFlight.current.then(async () => {
        const list = scrollRef.current;
        if (canceled || !list) return;
        await list.scrollToIndex({ index: selectedIndex, animated: false, viewPosition: 0.5 });
        if (!canceled) positioned.current = selected;
      });
    });
    return () => {
      canceled = true;
      cancelAnimationFrame(frame);
    };
  }, [focused, laidOut, loaded, selected, selectedIndex]);

  const renderList = ({ paddingTop, paddingBottom }: { paddingTop: number; paddingBottom: number }) => (
    <FlashList
      ref={scrollRef}
      nativeID={scrollId}
      testID="kanban-chat-list"
      style={{ backgroundColor: colors.background }}
      data={sorted}
      extraData={selected}
      onLayout={({ nativeEvent }) => setLaidOut(nativeEvent.layout.height > 0)}
      onLoad={() => setLoaded(true)}
      keyExtractor={ticket => String(ticket.id)}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={Platform.OS !== 'web'}
      contentContainerStyle={{ paddingTop, paddingBottom }}
      ListEmptyComponent={loading
        ? <ActivityIndicator color={colors.accentText} accessibilityLabel="Загружаем задачи" />
        : <HelpEmptyConversation content={{
          icon: <Ionicons name={archived ? 'archive-outline' : 'chatbubbles-outline'} size={36} color="#fff" />,
          title: archived ? 'Архив пуст' : 'Пока нет чатов',
          subtitle: archived ? '' : 'Здесь появятся чаты задач.',
        }} />}
      renderItem={({ item }) => (
        <View>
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
          {archived && onRestore && (canRestore?.(item) ?? false) ? (
            <View style={{ alignSelf: 'flex-end', marginRight: 16, marginBottom: 4 }}>
              <KanbanHeaderAction label="Вернуть из архива" accessibilityLabel={`Вернуть из архива задачу №${item.id}`}
                icon="arrow-undo-outline" colors={colors.dark ? Colors.dark : Colors.light} onPress={() => onRestore(item)} />
            </View>
          ) : null}
        </View>
      )}
    />
  );

  return Platform.OS === 'web'
    ? <AppListPanel header={null} active={focused} scrollRef={scrollRef} scrollId={scrollId}
        scrollbarLabel="Прокрутка списка обращений" renderList={renderList} ids={{ root: 'kanban-chat-panel' }} />
    : renderList({ paddingTop: 0, paddingBottom: 0 });
}
