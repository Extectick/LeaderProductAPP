import AsyncStorage from '@react-native-async-storage/async-storage';
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { useDeliveryAddressOperation } from '../src/features/clientOrders/hooks/useDeliveryAddressOperation';
import {
  addressPoint,
  deliveryLocationChanged,
  initialDeliveryAddressForm,
  readDeliveryAddressForm,
  readPendingDeliveryAddress,
  requestDeliveryAddressReceipt,
  sameDeliveryAddress,
  saveDeliveryAddressForm,
  searchDeliveryAddressSuggestions,
  type DeliveryAddressCommand,
} from '../src/features/clientOrders/lib/deliveryAddressEditor';
import { apiClient } from '../utils/apiClient';

jest.mock('../utils/apiClient', () => ({ apiClient: jest.fn() }));
jest.mock('expo', () => ({ uuid: { v4: () => '12345678-dd81-400e-9eb5-0123456789ab' } }));

const api = jest.mocked(apiClient);
const oldAddress = { guid: 'legacy', fullAddress: 'Тестовый адрес', latitude: 55.05, longitude: 82.91, comment: 'У входа' };
const command: DeliveryAddressCommand = {
  action: 'update',
  operationId: 'operation-1',
  counterpartyGuid: 'customer',
  addressId: 'legacy',
  expectedVersion: 7,
  address: { fullAddress: oldAddress.fullAddress, comment: 'Позвонить' },
};

beforeEach(async () => {
  api.mockReset();
  await AsyncStorage.clear();
});

it('compares physical locations separately from comments and compatible IDs', () => {
  const updated = { ...oldAddress, addressId: 'stable', comment: 'Ворота справа', version: 8 };
  expect(sameDeliveryAddress(oldAddress, updated)).toBe(true);
  expect(deliveryLocationChanged(oldAddress, updated)).toBe(false);
  expect(deliveryLocationChanged(updated, { ...updated, latitude: 55.15 })).toBe(true);
  expect(deliveryLocationChanged(updated, { ...updated, fullAddress: 'Другой дом' })).toBe(true);
  expect(deliveryLocationChanged({ ...updated, locationVersion: 4 }, { ...updated, locationVersion: 5 })).toBe(true);
  expect(deliveryLocationChanged({ ...updated, latitude: null, longitude: null }, updated)).toBe(false);
  expect(addressPoint({ latitude: 55, longitude: 181 })).toBeNull();
});

it('keeps edited phone drafts scoped by account, customer and address with the original version', async () => {
  const draft = { ...initialDeliveryAddressForm({ ...oldAddress, version: 7 }), query: 'Другой дом, ещё ищу' };
  await saveDeliveryAddressForm('42', 'customer', 'legacy', draft);
  expect(await readDeliveryAddressForm('42', 'customer', 'legacy')).toEqual(draft);
  expect(await readDeliveryAddressForm('42', 'customer', null)).toBeNull();
  expect(await readDeliveryAddressForm('42', 'other', 'legacy')).toBeNull();
  expect(await readDeliveryAddressForm('43', 'customer', 'legacy')).toBeNull();
});

it('keeps only server suggestions that include valid coordinates', async () => {
  const valid = { id: 'suggestion', fullAddress: 'Тестовый адрес, 1', latitude: 55, longitude: 83 };
  api.mockResolvedValueOnce({ ok: true, status: 200, data: {
    suggestions: [valid, { ...valid, id: 'broken', longitude: 181 }, { ...valid, id: 'blank', fullAddress: ' ' }],
  } });
  const signal = new AbortController().signal;
  expect(await searchDeliveryAddressSuggestions('customer', 'Адрес', '42', signal)).toEqual([valid]);
  expect(api).toHaveBeenCalledWith(expect.stringContaining('/suggestions?counterpartyGuid=customer'), {
    expectedUserId: 42, signal, timeoutMs: 12_000, networkRetryCount: 0,
  });
});

it('rejects unrelated receipts and distinguishes expired suggestions from ambiguous responses', async () => {
  api.mockResolvedValueOnce({ ok: true, status: 200, data: {
    operationId: 'other', counterpartyGuid: 'customer', state: 'applied', address: oldAddress,
  } });
  await expect(requestDeliveryAddressReceipt(command, '42', 'POST')).rejects.toThrow('другой операции');
  api.mockResolvedValueOnce({ ok: false, status: 400, backendErrorCode: 'INVALID_ADDRESS_SUGGESTION' });
  await expect(requestDeliveryAddressReceipt(command, '42', 'POST')).resolves.toMatchObject({ state: 'rejected', code: 'INVALID_ADDRESS_SUGGESTION' });
  api.mockResolvedValueOnce({ ok: false, status: 409 });
  await expect(requestDeliveryAddressReceipt(command, '42', 'POST')).rejects.toThrow();
  api.mockResolvedValueOnce({ ok: false, status: 409, backendErrorCode: 'ADDRESS_VERSION_CONFLICT' });
  await expect(requestDeliveryAddressReceipt(command, '42', 'POST')).resolves.toMatchObject({ state: 'rejected', code: 'ADDRESS_VERSION_CONFLICT' });
});

it('persists the same operation through a lost response and applies it only on an acknowledged retry', async () => {
  const applied = jest.fn();
  let operation!: ReturnType<typeof useDeliveryAddressOperation>;
  function Owner({ userId = '42' }: { userId?: string }) {
    operation = useDeliveryAddressOperation({
      userId, counterpartyGuid: 'customer', visible: true, online: true, onApplied: applied,
    });
    return null;
  }
  let screen!: TestRenderer.ReactTestRenderer;
  await act(async () => { screen = TestRenderer.create(React.createElement(Owner)); });
  const { operationId: _id, counterpartyGuid: _customer, ...change } = command;
  api.mockImplementationOnce(async (_path, options) => {
    expect(await readPendingDeliveryAddress('42', 'customer')).toEqual(options?.body);
    return { ok: false, status: 504 };
  });
  await act(async () => { await operation.submit(change); });
  const pending = operation.pending;
  expect(pending).toMatchObject(change);
  expect(applied).not.toHaveBeenCalled();

  api.mockResolvedValueOnce({ ok: false, status: 404 });
  await act(async () => { operation.check(); });
  expect(operation.canRetry).toBe(true);
  expect(await readPendingDeliveryAddress('43', 'customer')).toBeNull();
  expect(await readPendingDeliveryAddress('42', 'customer')).toEqual(pending);

  const receipt = { operationId: pending?.operationId, counterpartyGuid: 'customer', state: 'applied', address: oldAddress };
  api.mockResolvedValueOnce({ ok: true, status: 200, data: receipt });
  await act(async () => { operation.retry(); });
  expect(api).toHaveBeenLastCalledWith(expect.stringContaining('/mutate'), expect.objectContaining({ body: pending, expectedUserId: 42 }));
  expect(applied).toHaveBeenCalledTimes(1);
  expect(applied).toHaveBeenCalledWith(pending, receipt);
  expect(await readPendingDeliveryAddress('42', 'customer')).toBeNull();
  await act(async () => { screen.unmount(); });
});
