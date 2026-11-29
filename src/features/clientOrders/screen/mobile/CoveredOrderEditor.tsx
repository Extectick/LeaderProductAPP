import React from 'react';

type Props = {
  covered: boolean;
  userId?: string | number | null;
  documentId?: string | null;
  readOnly: boolean;
  children: React.ReactElement;
};

// Keep the native pager and its scroll positions mounted behind the picker.
// On reveal React receives the latest document, including background updates.
export const CoveredOrderEditor = React.memo(function CoveredOrderEditor({ children }: Props) {
  return children;
}, (previous, next) => next.covered && !!next.documentId
  && previous.documentId === next.documentId && previous.userId === next.userId
  && previous.readOnly === next.readOnly);
