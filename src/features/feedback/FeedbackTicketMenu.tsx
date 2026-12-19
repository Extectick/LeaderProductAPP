import React, { useEffect, useState } from 'react';
import { ScrollView, Text, useWindowDimensions } from 'react-native';
import { HelpDropdown, HelpDropdownAction } from '../help/components/HelpDropdown';
import { HelpSheet } from '../help/components/HelpPrimitives';
import { helpTicketMenuFrame, type HelpTicketMenuAnchor } from '../help/helpTicketMenu';
import { useHelpTheme } from '../help/helpTheme';
import { categoryLabels, feedbackApi, statusLabels, type Status, type Ticket } from './feedbackApi';

const statuses = ['IN_PROGRESS', 'NEEDS_INFO', 'PLANNED', 'CLOSED'] as const;

export function FeedbackTicketMenu({ ticket, userId, canManage, anchor, busy, onClose, onAction }: {
  ticket: Ticket; userId: number; canManage: boolean; anchor: HelpTicketMenuAnchor; busy: boolean;
  onClose: () => void; onAction: (action: 'claim' | 'status' | 'reopen', status?: Status) => void;
}) {
  const [page, setPage] = useState<'actions' | 'details' | 'status'>('actions');
  const [description, setDescription] = useState('');
  const viewport = useWindowDimensions();
  const c = useHelpTheme();
  const owner = ticket.ownerId === userId;
  const assigned = canManage && ticket.assigneeId === userId;
  const closed = ticket.status === 'CLOSED';
  const claim = canManage && !owner && ticket.assigneeId === null && ['NEW', 'OPEN'].includes(ticket.status);
  useEffect(() => {
    if (page !== 'details' || ticket.description) return;
    let current = true;
    void feedbackApi(userId).detail(ticket.id).then(detail => {
      if (current) setDescription(detail.ticket.description || (!detail.nextBeforeId && detail.messages[0]?.text) || ticket.subject);
    }).catch(() => { if (current) setDescription(ticket.subject); });
    return () => { current = false; };
  }, [page, ticket.id, ticket.description, ticket.subject, userId]);
  const technicalInfo = canManage && [ticket.platform, ticket.appVersion, ticket.otaVersion].filter(Boolean).join(' · ');
  if (page === 'details') return <HelpSheet title={`Обращение №${ticket.id}`} onClose={onClose}>
    <ScrollView nestedScrollEnabled style={{maxHeight: viewport.height * .55}} contentContainerStyle={{gap:8}}><Text selectable style={{color:c.text}}>{ticket.description || description || ticket.subject}</Text>
    <Text style={{color:c.muted}}>{[categoryLabels[ticket.category], statusLabels[ticket.status], ticket.assigneeName].filter(Boolean).join(' · ')}</Text>
    {technicalInfo ? <Text style={{color:c.muted}}>{technicalInfo}</Text> : null}
    </ScrollView>
  </HelpSheet>;
  const editStatus = assigned && !closed;
  const close = owner && !closed;
  const reopen = (owner || assigned) && closed;
  const count = page === 'status' ? statuses.length : 1 + [claim, editStatus, close, reopen].filter(Boolean).length;
  return <HelpDropdown testID="feedback-ticket-menu" label="Закрыть меню обращения" onClose={onClose} {...helpTicketMenuFrame(anchor, viewport, count)}>
    {page === 'status' ? statuses.map(status => <HelpDropdownAction key={status} label={statusLabels[status]}
      icon={status === ticket.status ? 'checkmark-circle' : 'ellipse-outline'} disabled={busy || status === ticket.status}
      onPress={() => onAction('status', status)} />) : <>
      <HelpDropdownAction label="Описание обращения" icon="document-text-outline" onPress={() => setPage('details')} />
      {claim && <HelpDropdownAction label="Взять в работу" icon="headset-outline" disabled={busy} onPress={() => onAction('claim')} />}
      {editStatus && <HelpDropdownAction label="Изменить статус" icon="list-outline" disabled={busy} onPress={() => setPage('status')} />}
      {close && <HelpDropdownAction label="Закрыть обращение" icon="checkmark-circle-outline" disabled={busy} onPress={() => onAction('status', 'CLOSED')} />}
      {reopen && <HelpDropdownAction label="Открыть снова" icon="refresh-outline" disabled={busy} onPress={() => onAction('reopen')} />}
    </>}
  </HelpDropdown>;
}
