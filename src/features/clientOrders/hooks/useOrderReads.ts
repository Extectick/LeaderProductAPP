import React from 'react';

type ReadKind =
  'orders' | 'silentOrders' | 'detail' | 'defaults' | 'enums'
  | 'invoices' | 'invoiceStatuses' | 'today' | 'todayRefresh' | 'detailRefresh' | 'openQueue'
  | 'listRefresh' | 'shipmentJump' | 'shipmentOlder' | 'shipmentNewer'
  | 'inboxCapabilities' | 'inboxPoll' | 'settings';

// Only replaceable reads belong here. Saves and the durable outbox have
// separate lifetimes and must survive leaving the document.
export function useOrderReads(account: string) {
  const readControllers = React.useRef<Partial<Record<ReadKind, AbortController | null>>>({});
  const beginRead = React.useCallback((kind: ReadKind) => {
    readControllers.current[kind]?.abort();
    const controller = new AbortController();
    readControllers.current[kind] = controller;
    return controller;
  }, []);
  React.useLayoutEffect(() => () => {
    const previous = readControllers.current;
    readControllers.current = {};
    for (const controller of Object.values(previous)) controller?.abort();
  }, [account]);
  return { readControllers, beginRead };
}
