import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { guidedOrderLayout, orderReferencePane, useNewOrderPicker } from '../src/features/clientOrders/screen/mobile/orderReferencePane';

test.each(['organization','counterparty','agreement','contract','priceType','warehouse','deliveryAddress'] as const)(
  'opens %s beside the header only on wide screens', kind => {
    expect(orderReferencePane(true, true, kind, null)).toBe(true);
    expect(orderReferencePane(false, true, kind, null)).toBe(false);
    expect(orderReferencePane(true, false, kind, null)).toBe(false);
  },
);

test('products, line prices and filters keep the full screen picker', () => {
  expect(orderReferencePane(true, true, 'priceType', 'line-1')).toBe(false);
  expect(orderReferencePane(true, true, 'product', null)).toBe(false);
  expect(orderReferencePane(true, true, 'filterCounterparty', null)).toBe(false);
  expect(orderReferencePane(true, true, null, null)).toBe(false);
});

test.each(['preferred', 'empty', 'dismissed', 'inactive'])('new order picker flow with %s', async scenario => {
  type Picker = 'organization' | 'counterparty' | 'deliveryAddress' | null;
  const calls: Picker[] = [];
  let begin!: () => void;
  let chooseOrg!: (guid: string) => void;
  let pick!: (kind: Picker) => void;
  function Header() {
    const [guid, setGuid] = React.useState('previous');
    const [kind, setKind] = React.useState<Picker>(null);
    chooseOrg = setGuid;
    pick = setKind;
    begin = useNewOrderPicker(scenario !== 'inactive', guid, kind, next => {
      calls.push(next);
      setKind(next);
    }, null).begin;
    return null;
  }
  let view!: TestRenderer.ReactTestRenderer;
  await act(async () => { view = TestRenderer.create(React.createElement(Header)); });
  expect(calls).toEqual([]);
  await act(async () => {
    begin();
    chooseOrg(scenario === 'preferred' ? 'saved' : '');
  });
  expect(calls).toEqual(scenario === 'inactive' ? [] : [scenario === 'preferred' ? 'counterparty' : 'organization']);
  if (scenario === 'dismissed') await act(async () => { pick(null); });
  await act(async () => { chooseOrg('chosen'); });
  await act(async () => { pick('organization'); });
  await act(async () => { chooseOrg('manual'); });
  expect(calls).toEqual(scenario === 'inactive' ? [] : scenario === 'preferred' ? ['counterparty']
    : scenario === 'dismissed' ? ['organization'] : ['organization', 'counterparty']);
  await act(async () => view.unmount());
});

test('new order switches directly from customer to the address and pickup list', async () => {
  let flow!: ReturnType<typeof useNewOrderPicker>;
  let customer: string | null = null;
  let picker: 'counterparty' | 'organization' | 'deliveryAddress' | null = null;
  function Header() {
    flow = useNewOrderPicker(true, 'org', picker, kind => { picker = kind; }, customer);
    return null;
  }
  let view!: TestRenderer.ReactTestRenderer;
  await act(async () => { view = TestRenderer.create(React.createElement(Header)); });
  await act(async () => flow.begin());
  expect(picker).toBe('counterparty');
  customer = 'chosen';
  await act(async () => view.update(React.createElement(Header)));
  expect(picker).toBe('deliveryAddress');
  expect(flow.step).toBe('deliveryAddress');
  picker = null;
  await act(async () => view.update(React.createElement(Header)));
  expect(picker).toBeNull();
  expect(flow.step).toBeNull();
  await act(async () => view.unmount());
});

test.each([true, false])('waits for delivery defaults and checks readiness %s before opening the address picker', async ready => {
  type Picker = 'counterparty' | 'organization' | 'deliveryAddress' | null;
  let flow!: ReturnType<typeof useNewOrderPicker>;
  let setDelivery!: (ready: boolean, pending: boolean) => void;
  const opened = jest.fn();
  function Header() {
    const [picker, setPicker] = React.useState<Picker>(null);
    const [delivery, updateDelivery] = React.useState({ ready: false, pending: true });
    setDelivery = (ready, pending) => updateDelivery({ ready, pending });
    flow = useNewOrderPicker(true, 'org', picker, kind => {
      opened(kind);
      setPicker(kind);
    }, 'customer', { ...delivery, closePicker: () => setPicker(null) });
    return null;
  }
  let view!: TestRenderer.ReactTestRenderer;
  await act(async () => { view = TestRenderer.create(React.createElement(Header)); });
  await act(async () => flow.begin());
  expect(opened.mock.calls).toEqual([['counterparty']]);
  await act(async () => setDelivery(ready, false));
  expect(opened.mock.calls).toEqual(ready ? [['counterparty']] : [['counterparty'], ['deliveryAddress']]);
  expect(flow.step).toBe(ready ? null : 'deliveryAddress');
  await act(async () => view.unmount());
});

test('only landscape tablets start guided order entry', () => {
  expect(guidedOrderLayout(false, 390, 844, 390)).toBe(false);
  expect(guidedOrderLayout(true, 844, 390, 390)).toBe(false);
  expect(guidedOrderLayout(true, 820, 1180, 820)).toBe(false);
  expect(guidedOrderLayout(true, 1080, 600, 600)).toBe(true);
  expect(guidedOrderLayout(true, 1080, 325, 600)).toBe(true);
  expect(guidedOrderLayout(false, 720, 600, 600)).toBe(false);
});
