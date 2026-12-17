import React from 'react';
import type { ClientOrdersPickerKind } from '../../lib/clientOrdersUi';

// Use the screen's short edge so a soft keyboard cannot turn a phone into a tablet.
export function guidedOrderLayout(wide: boolean, width: number, height: number, shortEdge: number) {
  return wide && width > height && shortEdge >= 540;
}

export function orderReferencePane(wide: boolean, editingHeader: boolean,
  kind: ClientOrdersPickerKind | null, linePriceTarget: string | null) {
  return wide && editingHeader && kind !== null && kind !== 'product' && kind !== 'filterCounterparty'
    && !(kind === 'priceType' && linePriceTarget !== null);
}

// Wait for the newly committed draft. Never use the previous order's organization.
export function useNewOrderPicker(
  active: boolean,
  organizationGuid: string | null | undefined,
  picker: ClientOrdersPickerKind | null,
  open: (kind: 'organization' | 'counterparty' | 'deliveryAddress') => void,
  customerGuid: string | null | undefined,
  delivery?: { ready: boolean; pending: boolean; closePicker: () => void },
) {
  type Step = 'start' | 'organization' | 'counterparty' | 'deliveryAddress' | null;
  const [step, setStep] = React.useState<Step>(null);
  const begin = React.useCallback(() => setStep('start'), []);
  const cancel = React.useCallback(() => setStep(null), []);
  const { ready, pending, closePicker } = delivery ?? {};
  React.useLayoutEffect(() => {
    if (!step) return;
    if (!active) return cancel();
    if (step === 'start') {
      const first = organizationGuid ? 'counterparty' : 'organization';
      setStep(first);
      open(first);
    } else {
      if (picker !== step) return cancel();
      if (step === 'organization' && organizationGuid) {
        setStep('counterparty');
        open('counterparty');
      } else if (step === 'counterparty' && customerGuid) {
        if (ready) {
          cancel();
          closePicker?.();
        } else if (!pending) {
          setStep('deliveryAddress');
          open('deliveryAddress');
        }
      }
    }
  }, [active, organizationGuid, customerGuid, picker, open, step, cancel, ready, pending, closePicker]);
  return { begin, step };
}
