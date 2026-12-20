import React from 'react';
import {Platform, ToastAndroid, AccessibilityInfo} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { getClientOrder } from '@/utils/clientOrdersService';
import type { useClientOrdersWorkspace } from '../useClientOrdersWorkspace';
import { prepareClientOrderForSharing, publishClientOrderShare } from '../lib/orderSharing';
import { fetchOrderOffer, orderOfferCacheLabel } from '../lib/orderOffer';
import { cacheOrderOffer, deliverOrderOffer, readCachedOrderOffer, type OfferFile, type OfferFormat } from '../lib/orderOfferStorage';

type Workspace = ReturnType<typeof useClientOrdersWorkspace>;
type Target = { guid?: string; userId: string };
type Action = 'link' | OfferFormat;
export const orderOfferFormats = [{ format: 'xlsx', name: 'Excel' }, { format: 'docx', name: 'Word' }] as const;

export function useOrderShareActions(workspace: Workspace) {
  const workspaceRef = React.useRef(workspace);
  workspaceRef.current = workspace;
  const [target, setTarget] = React.useState<Target | null>(null);
  const targetRef = React.useRef<Target | null>(null);
  const busyRef = React.useRef(false);
  const [working, setWorking] = React.useState<Action | null>(null);
  const [feedback, setFeedback] = React.useState('');
  const [cached, setCached] = React.useState<{ key: string; files: Partial<Record<OfferFormat, OfferFile>> } | null>(null);
  const [loadingCache, setLoadingCache] = React.useState(false);

  const dialogOpen = !!target && target.userId === workspace.offlineUserId;
  const selected = dialogOpen && target.guid
    ? workspace.orders.find(order => order.guid === target.guid)
    : workspace.selectedOrder;
  const cacheGuid = selected?.guid ?? target?.guid;
  const cacheKey = target && cacheGuid ? `${target.userId}:${cacheGuid}` : null;
  const edited = selected?.origin === 'device' || (selected?.guid === workspace.selectedGuid && workspace.dirty);

  React.useEffect(() => () => { targetRef.current = null; }, []);
  React.useEffect(() => {
    let current = true;
    if (!dialogOpen || !target || !cacheGuid || !cacheKey) {
      setLoadingCache(false);
      return;
    }
    setLoadingCache(true);
    void Promise.all(orderOfferFormats.map(({ format }) =>
      readCachedOrderOffer(target.userId, cacheGuid, format).catch(() => null))).then(([xlsx, docx]) => {
      if (!current) return;
      setCached({ key: cacheKey, files: { xlsx: xlsx ?? undefined, docx: docx ?? undefined } });
      setLoadingCache(false);
    });
    return () => { current = false; };
  }, [cacheGuid, cacheKey, dialogOpen, target]);

  const open = React.useCallback((guid?: string) => {
    const current = workspaceRef.current;
    if (busyRef.current || current.mutationLocked || current.offlineUserId === 'anonymous') return;
    const next = { guid, userId: current.offlineUserId };
    targetRef.current = next;
    setTarget(next);
    setFeedback('');
  }, []);
  const dismiss = React.useCallback(() => {
    targetRef.current = null;
    setTarget(null);
  }, []);
  const close = React.useCallback(() => {
    if (!busyRef.current) dismiss();
  }, [dismiss]);

  const run = React.useCallback(async (action: Action, cachedFile?: OfferFile) => {
    const request = targetRef.current;
    if (!request || busyRef.current) return;
    const isCurrent = () => targetRef.current === request && workspaceRef.current.offlineUserId === request.userId;
    if (!isCurrent()) return;
    busyRef.current = true;
    setWorking(action);
    setFeedback(action === 'link' ? 'Готовлю ссылку…' : 'Готовлю файл…');
    try {
      if (cachedFile) {
        const guid = request.guid ?? workspaceRef.current.selectedOrder?.guid;
        if (cachedFile.orderGuid !== guid) throw new Error('Откройте заказ заново, чтобы найти его сохранённый файл.');
        await deliverOrderOffer(cachedFile, isCurrent);
        if (isCurrent()) setFeedback('');
        return;
      }
      const current = workspaceRef.current;
      const selected = request.guid === undefined ? current.selectedOrder : current.orders.find(order => order.guid === request.guid);
      if ((request.guid === undefined && current.pendingDetail) || selected?.readState?.verificationRequired) {
        throw new Error('Сначала проверьте актуальное состояние заказа в 1С.');
      }
      if (action === 'link') {
        const { link } = await publishClientOrderShare(current, false, request.guid, Number(request.userId));
        if (!isCurrent()) return;
        if (await Clipboard.setStringAsync(link.url) === false) throw new Error('Не удалось скопировать ссылку.');
        if (!isCurrent()) return;
        const message = 'Ссылка скопирована';
        if (Platform.OS === 'web') setFeedback(message);
        else {
          dismiss();
          if (Platform.OS === 'android') ToastAndroid.show(message, ToastAndroid.SHORT);
          else AccessibilityInfo.announceForAccessibility(message);
        }
        return;
      }

      const order = await prepareClientOrderForSharing(current, request.guid);
      if (!isCurrent()) return;
      const detail = Number.isSafeInteger(order.revision)
        ? order
        : await getClientOrder(order.guid, { expectedUserId: Number(request.userId) });
      if (!isCurrent()) return;
      if (detail.readState?.verificationRequired) throw new Error('Сначала проверьте актуальное состояние заказа в 1С.');
      const file = await fetchOrderOffer(order.guid, detail.revision, action, request.userId);
      if (!isCurrent()) return;
      const saved = await cacheOrderOffer(request.userId, order.guid, action, file).then(() => true, () => false);
      if (!isCurrent()) return;
      await deliverOrderOffer(file, isCurrent);
      if (!isCurrent()) return;
      if (saved) {
        const key = `${request.userId}:${order.guid}`;
        setCached(previous => ({ key, files: { ...(previous?.key === key ? previous.files : {}), [action]: file } }));
      }
      setFeedback(saved ? '' : 'Файл подготовлен. Сохраните его через меню отправки, чтобы открыть без связи.');
    } catch (error) {
      if (isCurrent()) setFeedback(error instanceof Error ? error.message : 'Не удалось подготовить предложение.');
    } finally {
      busyRef.current = false;
      setWorking(null);
    }
  }, [dismiss]);

  const options = orderOfferFormats.map(({ format, name }) => {
    const file = cached?.key === cacheKey ? cached?.files[format] : undefined;
    return { format, name, file, cachedLabel: file ? orderOfferCacheLabel(file, selected?.revision, edited) : null };
  });
  return { open, close, dismiss, dialogOpen, run, working, feedback, loadingCache, options };
}
