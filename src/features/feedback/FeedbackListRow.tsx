import React from 'react';

import { HelpTicketRow, type HelpTicketRowProps } from '../help/components/HelpTicketRow';
import type { HelpTicketMenuAnchor } from '../help/helpTicketMenu';
import { asHelpTicket, statusLabels, type Ticket } from './feedbackApi';

export const FeedbackListRow = React.memo(function FeedbackListRow({ ticket, dateNow, onOpen, onMenu, badgeIcon }: {
  badgeIcon?: HelpTicketRowProps['badgeIcon'];
  ticket: Ticket; dateNow: number; onOpen: (id: number) => void; onMenu?: (id: number, anchor: HelpTicketMenuAnchor) => void;
}) {
  return <HelpTicketRow anchorLongPress onMenu={onMenu ? anchor => { if (anchor) onMenu(ticket.id, anchor); } : undefined} ticket={asHelpTicket(ticket)} dateNow={dateNow} diagnostics={false}
    hideMessagePreview={ticket.status === 'CLOSED' && ticket.lastMessage?.authorRole === 'SYSTEM' &&
      ticket.lastMessage.text === `Статус: ${statusLabels.CLOSED}`}
    badge={statusLabels[ticket.status]} badgeIcon={badgeIcon}
    leadingUser={{ id: ticket.assigneeId ?? ticket.ownerId, name: ticket.assigneeName || 'ИТ', avatarUrl: null }}
    onPress={() => onOpen(ticket.id)} />;
});
