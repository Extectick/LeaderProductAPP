import React from 'react';
import type { ClientOrder } from '@/utils/clientOrdersService';
import type { useClientOrdersWorkspace } from './useClientOrdersWorkspace';
import { useOrderAction } from './useOrderAction';

type Section = 'header' | 'items';
type Mode = 'editor' | 'orders';
type Flight = { kind: 'new' | 'existing' | 'copy'; origin: Mode; section: Section };
type Options = {
  workspace: Pick<ReturnType<typeof useClientOrdersWorkspace>, 'offlineUserId' | 'mutationLocked' |
    'createDocument' | 'selectOrder' | 'cancelDetailLoading' | 'copyOrderFromList' | 'copyOrder'>;
  mode: Mode;
  section: Section;
  startOrderGuid: string;
  showEditor: (page: Section, reason: Flight['kind']) => void;
  finish: (mode: Mode, restore?: Section) => void;
};

/** One owner for all document transitions. A cancelled read may resolve after
 * another card has opened, but it no longer owns navigation or the busy flag. */
export function useOrderDocumentNavigation({ workspace, mode, section, startOrderGuid, showEditor, finish }: Options) {
  const active = React.useRef<Flight | null>(null);
  const [openingOrderGuid, setOpeningOrderGuid] = React.useState<string | null>(null);
  const handled = React.useRef<string | null>(null);
  const busy = useOrderAction(() => !!active.current);
  const reset = useOrderAction((request: Flight, success: boolean) => {
    if (active.current !== request) return;
    active.current = null;
    setOpeningOrderGuid(null);
    finish(success ? 'editor' : request.origin, success ? undefined : request.section);
  });
  const cancelOpeningOrder = useOrderAction(() => {
    const request = active.current;
    if (!request) return false;
    if (request.kind === 'existing') workspace.cancelDetailLoading();
    reset(request, false);
    return true;
  });
  const returnToOrders = useOrderAction(() => finish('orders'));
  const previousUser = React.useRef(workspace.offlineUserId);
  React.useLayoutEffect(() => {
    if (previousUser.current !== workspace.offlineUserId) {
      previousUser.current = workspace.offlineUserId;
      setOpeningOrderGuid(null);
      returnToOrders();
    }
    return () => { active.current = null; handled.current = null; };
  }, [workspace.offlineUserId, returnToOrders]);

  const createDocument = useOrderAction(async () => {
    if (active.current || workspace.mutationLocked) return;
    const request: Flight = { kind: 'new', origin: mode, section };
    active.current = request;
    try {
      await workspace.createDocument(() => {
        if (active.current === request) showEditor('header', 'new');
      });
    } finally {
      if (active.current === request) active.current = null;
    }
  });

  const selectOrderByGuid = useOrderAction(async (guid: string) => {
    if (active.current) return false;
    const request: Flight = { kind: 'existing', origin: mode, section };
    active.current = request;
    setOpeningOrderGuid(guid);
    showEditor('items', 'existing');
    let opened = false;
    try {
      opened = await workspace.selectOrder(guid);
      return active.current === request && opened;
    } finally {
      reset(request, opened);
    }
  });
  React.useEffect(() => {
    if (!startOrderGuid || workspace.offlineUserId === 'anonymous' || handled.current === startOrderGuid) return;
    handled.current = startOrderGuid;
    void selectOrderByGuid(startOrderGuid);
  }, [selectOrderByGuid, startOrderGuid, workspace.offlineUserId]);

  const openDocumentCopy = useOrderAction(async (target?: ClientOrder) => {
    if (active.current || workspace.mutationLocked) return;
    const request: Flight = { kind: 'copy', origin: mode, section };
    active.current = request;
    showEditor('header', 'copy');
    const shouldOpen = () => active.current === request;
    let opened = false;
    try {
      // Give the shell a paint before serializing a large local copy.
      await new Promise<void>(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
      if (!shouldOpen()) return;
      opened = !!(target ? await workspace.copyOrderFromList(target, { shouldOpen })
        : await workspace.copyOrder({ shouldOpen }));
    } finally {
      reset(request, opened);
    }
  });
  return { busy, openingOrderGuid, cancelOpeningOrder, createDocument, selectOrderByGuid, openDocumentCopy };
}
