import React from 'react';
import { uuid } from 'expo';
import {
  clearDeliveryAddressForm,
  commentDraftId,
  clearPendingDeliveryAddress,
  readPendingDeliveryAddress,
  requestDeliveryAddressReceipt,
  savePendingDeliveryAddress,
  type DeliveryAddressCommand,
  type DeliveryAddressReceipt,
} from '../lib/deliveryAddressEditor';

type Props = {
  userId: string;
  counterpartyGuid: string;
  visible: boolean;
  online: boolean;
  onApplied: (command: DeliveryAddressCommand, receipt: DeliveryAddressReceipt) => void | Promise<void>;
};

export function useDeliveryAddressOperation({ userId, counterpartyGuid, visible, online, onApplied }: Props) {
  const scope = JSON.stringify([userId, counterpartyGuid]);
  const activeScope = React.useRef(scope);
  const onAppliedRef = React.useRef(onApplied);
  const request = React.useRef<AbortController | null>(null);
  const [state, setState] = React.useState<{
    scope: string;
    pending: DeliveryAddressCommand | null;
    loaded: boolean;
    canRetry: boolean;
    working: boolean;
    message: string;
    failed?: boolean;
    code?: string;
  }>({ scope, pending: null, loaded: false, canRetry: false, working: false, message: '' });
  const current = state.scope === scope ? state : null;

  React.useLayoutEffect(() => {
    activeScope.current = scope;
    return () => {
      request.current?.abort();
      request.current = null;
    };
  }, [scope]);
  React.useLayoutEffect(() => { onAppliedRef.current = onApplied; }, [onApplied]);

  React.useEffect(() => {
    if (!visible || !counterpartyGuid || userId === 'anonymous') return;
    let mounted = true;
    void readPendingDeliveryAddress(userId, counterpartyGuid).then(pending => {
      if (!mounted || scope !== activeScope.current) return;
      setState(previous => previous.scope === scope && previous.loaded ? previous : {
        scope, pending, loaded: true, canRetry: false, working: false, message: '',
      });
    }).catch(() => {
      if (!mounted || scope !== activeScope.current) return;
      setState({ scope, pending: null, loaded: false, canRetry: false, working: false,
        failed: true, message: 'Не удалось прочитать сохранённые действия с адресами' });
    });
    return () => { mounted = false; };
  }, [counterpartyGuid, scope, userId, visible]);

  const run = React.useCallback(async (command: DeliveryAddressCommand, method: 'GET' | 'POST', persist = false) => {
    if (!online || request.current || activeScope.current !== scope) return;
    const controller = new AbortController();
    const isCurrent = () => !controller.signal.aborted && activeScope.current === scope;
    const update = (patch: Partial<Omit<typeof state, 'scope'>>) => {
      if (isCurrent()) setState(previous => previous.scope === scope ? { ...previous, ...patch } : previous);
    };
    request.current = controller;
    update(method === 'POST'
      ? { working: true, message: 'Сохраняем в 1С…', failed: false, canRetry: false, code: undefined }
      : { working: true });
    try {
      if (persist) {
        await savePendingDeliveryAddress(userId, command);
        if (!isCurrent()) return;
        update({ pending: command });
      }
      const result = await requestDeliveryAddressReceipt(command, userId, method, controller.signal);
      if (!isCurrent()) return;
      if (result.state === 'not-found') {
        update({ failed: true, canRetry: true, message: 'Сервер пока не принял операцию. Можно повторить отправку.' });
        return;
      }
      if (result.state === 'received' && result.receipt.state === 'pending') {
        update({ failed: false, canRetry: false, message: 'Ждём подтверждения 1С…' });
        return;
      }
      if (result.state === 'received' && result.receipt.state === 'applied') {
        await onAppliedRef.current(command, result.receipt);
        if (command.action !== 'delete') {
          await clearDeliveryAddressForm(userId, counterpartyGuid, command.commentOnly && command.addressId ? commentDraftId(command.addressId) : command.addressId).catch(() => {});
        }
      }
      await clearPendingDeliveryAddress(userId, counterpartyGuid);
      update({
        pending: null,
        failed: result.state === 'rejected' || result.receipt.state === 'failed',
        code: result.state === 'rejected' ? result.code : result.receipt.code,
        message: result.state === 'rejected'
          ? result.message
          : result.receipt.state === 'failed'
            ? result.receipt.message || '1С отклонила изменение адреса'
            : command.action === 'delete' ? 'Адрес удалён в 1С' : 'Адрес сохранён в 1С',
      });
    } catch (error) {
      update({ failed: true, message: (error instanceof Error && error.message) || 'Проверьте подключение и повторите' });
    } finally {
      if (request.current === controller) request.current = null;
      update({ working: false });
    }
  }, [counterpartyGuid, online, scope, userId]);

  const pending = current?.pending ?? null;
  const canRetry = current?.canRetry === true;
  React.useEffect(() => {
    if (!visible || !online || !pending || canRetry) return;
    const timer = setInterval(() => void run(pending, 'GET'), 2_500);
    return () => clearInterval(timer);
  }, [canRetry, online, pending, run, visible]);

  return {
    loaded: current?.loaded === true,
    pending,
    working: current?.working === true,
    message: current?.message ?? '',
    errorMessage: current?.failed ? current.message : '',
    code: current?.code,
    clearMessage: () => setState(previous => previous.scope === scope && !previous.pending
      ? { ...previous, message: '', failed: false, code: undefined }
      : previous),
    canRetry,
    submit: (change: Omit<DeliveryAddressCommand, 'operationId' | 'counterpartyGuid'>) => {
      if (!current?.loaded || pending) return;
      return run({ ...change, operationId: uuid.v4(), counterpartyGuid }, 'POST', true);
    },
    retry: () => { if (pending && canRetry) void run(pending, 'POST'); },
    check: () => { if (pending) void run(pending, 'GET'); },
  };
}
