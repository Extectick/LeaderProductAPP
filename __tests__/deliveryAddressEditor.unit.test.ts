import AsyncStorage from '@react-native-async-storage/async-storage';
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { useDeliveryAddressOperation } from '../src/features/clientOrders/hooks/useDeliveryAddressOperation';
import {
  addressPoint,
  commentChange, commentDraftId,
  deliveryAddressFormPoint,
  deliveryLocationChanged,
  formatDeliveryAddressComment,
  formatDeliveryAddressTimeInput,
  initialDeliveryAddressForm,
  readDeliveryAddressForm,
  readPendingDeliveryAddress,
  requestDeliveryAddressReceipt,
  sameDeliveryAddress,
  saveDeliveryAddressCoordinates,
  saveDeliveryAddressForm,
  searchDeliveryAddressSuggestions,
  validDeliveryAddressWorkingHours,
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
  expect(addressPoint({ latitude: 55, longitude: 0 })).toBeNull();
});

it('shows the confirmed map point even if a saved comment draft predates it', () => {
  const address = { fullAddress: oldAddress.fullAddress, comment: 'Локальная правка' };
  expect(deliveryAddressFormPoint(address, oldAddress)).toEqual({ latitude: 55.05, longitude: 82.91 });
  expect(deliveryAddressFormPoint({ ...address, fullAddress: 'Другой дом' }, oldAddress)).toBeNull();
  expect(deliveryAddressFormPoint({ ...address, latitude: 5, longitude: 6 }, { ...oldAddress, latitude: null, longitude: null })).toBeNull();
  expect(deliveryAddressFormPoint({ ...address, latitude: 55.1, longitude: 82.9, suggestionId: 'selected' }, oldAddress))
    .toEqual({ latitude: 55.1, longitude: 82.9 });
});

it('keeps edited phone drafts scoped by account, customer and address with the original version', async () => {
  const draft = {
    ...initialDeliveryAddressForm({ ...oldAddress, version: 7 }),
    query: 'Другой дом, ещё ищу',
    workingHours: { from: '09:00', to: '18:' },
  };
  await saveDeliveryAddressForm('42', 'customer', 'legacy', draft);
  expect(await readDeliveryAddressForm('42', 'customer', 'legacy')).toEqual(draft);
  expect(await readDeliveryAddressForm('42', 'customer', null)).toBeNull();
  expect(await readDeliveryAddressForm('42', 'other', 'legacy')).toBeNull();
  expect(await readDeliveryAddressForm('43', 'customer', 'legacy')).toBeNull();
});

it('edits the hours separately and round-trips them through the existing 1C comment', () => {
  const form = initialDeliveryAddressForm({ ...oldAddress, comment: 'с 9:00 - 18:00 79123456789\nПозвонить' });
  expect(form.workingHours).toEqual({ from: '09:00', to: '18:00' });
  expect(form.address.comment).toBe('79123456789\nПозвонить');
  expect(formatDeliveryAddressComment(form)).toBe('с 09:00-18:00\n79123456789\nПозвонить');
  expect(initialDeliveryAddressForm({ ...oldAddress, comment: 'Позвонить в 9:00' }).address.comment).toBe('Позвонить в 9:00');
  expect(validDeliveryAddressWorkingHours({ from: '20:00', to: '02:30' })).toBe(true);
  expect(validDeliveryAddressWorkingHours({ from: '09:00', to: '24:00' })).toBe(true);
  expect(validDeliveryAddressWorkingHours({ from: '09:00', to: '' })).toBe(false);
  expect(validDeliveryAddressWorkingHours({ from: '23:70', to: '09:00' })).toBe(false);
});

it('restores the hours from a draft saved before the separate time fields existed', async () => {
  await AsyncStorage.setItem('lp:delivery-address:v1:42:customer:form:legacy', JSON.stringify({
    query: 'Тестовый адрес',
    address: { fullAddress: 'Тестовый адрес', comment: 'с 08:30–16:00\nУ охраны' },
    baseVersion: 7,
  }));
  expect(await readDeliveryAddressForm('42', 'customer', 'legacy')).toMatchObject({
    address: { comment: 'У охраны' },
    workingHours: { from: '08:30', to: '16:00' },
    baseVersion: 7,
  });
});

it('inserts the separator while typing and erases through it with backspace', () => {
  let time = '';
  for (const digit of '2359') time = formatDeliveryAddressTimeInput(time + digit, time);
  expect(time).toBe('23:59');

  for (const expected of ['23:5', '23:', '2', '']) {
    time = formatDeliveryAddressTimeInput(time.slice(0, -1), time);
    expect(time).toBe(expected);
  }
});

it('rejects impossible times and pastes either digits or a clock time', () => {
  expect(formatDeliveryAddressTimeInput('3', '')).toBe('');
  expect(formatDeliveryAddressTimeInput('29', '2')).toBe('2');
  expect(formatDeliveryAddressTimeInput('23:6', '23:')).toBe('23:');
  expect(formatDeliveryAddressTimeInput('32:32', '')).toBe('');
  expect(formatDeliveryAddressTimeInput('12345', '12:34')).toBe('12:34');
  expect(formatDeliveryAddressTimeInput('0930', '')).toBe('09:30');
  expect(formatDeliveryAddressTimeInput(' 9:30 ', '18:00')).toBe('09:30');
  expect(formatDeliveryAddressTimeInput('24:00', '')).toBe('');
  expect(formatDeliveryAddressTimeInput('2400', '', true)).toBe('24:00');
  expect(formatDeliveryAddressTimeInput('24:1', '24:', true)).toBe('24:');
  expect(formatDeliveryAddressTimeInput('24:01', '24:0', true)).toBe('24:0');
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

it('saves a confirmed point against the original address without submitting an address edit', async () => {
  const point = { latitude: 55.05, longitude: 82.91 };
  const body = { counterpartyGuid: 'customer', addressGuid: 'legacy', fullAddress: oldAddress.fullAddress, ...point };
  const signal = new AbortController().signal;
  api.mockResolvedValueOnce({ ok: true, status: 200, data: point });
  await expect(saveDeliveryAddressCoordinates(body, '42', signal)).resolves.toEqual(point);
  expect(api).toHaveBeenCalledWith('/api/client-orders/delivery-addresses/coordinates', {
    method: 'POST', body, expectedUserId: 42, signal, timeoutMs: 15_000, networkRetryCount: 0,
  });
  api.mockResolvedValueOnce({ ok: true, status: 200, data: { ...point, longitude: 0 } });
  await expect(saveDeliveryAddressCoordinates(body, '42', signal)).rejects.toThrow('Не удалось сохранить точку доставки');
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
  expect(operation.errorMessage).toBe(operation.message);
  expect(operation.errorMessage).not.toBe('');
  expect(applied).not.toHaveBeenCalled();

  api.mockResolvedValueOnce({ ok: true, status: 200, data: {
    operationId: pending?.operationId, counterpartyGuid: 'customer', state: 'pending',
  } });
  await act(async () => { operation.check(); });
  expect(operation.message).toBe('Ждём подтверждения 1С…');
  expect(operation.errorMessage).toBe('');

  api.mockResolvedValueOnce({ ok: false, status: 404 });
  await act(async () => { operation.check(); });
  expect(operation.canRetry).toBe(true);
  expect(operation.errorMessage).toContain('Можно повторить отправку');
  expect(await readPendingDeliveryAddress('43', 'customer')).toBeNull();
  expect(await readPendingDeliveryAddress('42', 'customer')).toEqual(pending);

  const receipt = { operationId: pending?.operationId, counterpartyGuid: 'customer', state: 'applied', address: oldAddress };
  api.mockResolvedValueOnce({ ok: true, status: 200, data: receipt });
  await act(async () => { operation.retry(); });
  expect(api).toHaveBeenLastCalledWith(expect.stringContaining('/mutate'), expect.objectContaining({ body: pending, expectedUserId: 42 }));
  expect(applied).toHaveBeenCalledTimes(1);
  expect(applied).toHaveBeenCalledWith(pending, receipt);
  expect(operation.errorMessage).toBe('');
  expect(await readPendingDeliveryAddress('42', 'customer')).toBeNull();
  await act(async () => { screen.unmount(); });
});

it('comments retain the exact hours and address and cannot move the map point', async () => {
  const item = {...oldAddress, addressId:'stable', version:7, canManage:true, deliveryComment:'с 9:00 до 17:00\nСтарый'};
  const change = commentChange(item, 'Новый');
  expect(change).toEqual({action:'update',addressId:'stable',expectedVersion:7,commentOnly:true,
    address:{fullAddress:oldAddress.fullAddress, comment:'с 9:00 до 17:00\nНовый'}});
  expect(commentChange({...item,canManage:false}, 'Новый')).toBeNull();
  expect(commentChange({...item,version:null}, 'Новый')).toBeNull();
  expect(commentChange({...item,deliveryComment:'09:00-17:00'}, 'Вход')?.address.comment).toBe('09:00-17:00\nВход');
  api.mockResolvedValueOnce({ok:false,status:403});
  await requestDeliveryAddressReceipt({...command,...change}, '42','POST');
  expect(api.mock.calls[0][1]?.body).toEqual({...command,addressId:'stable',expectedVersion:7,
    address:{fullAddress:oldAddress.fullAddress, comment:'с 9:00 до 17:00\nНовый'}});
});

it('keeps unsent edits separate from a comment draft',async()=>{
  const existing=initialDeliveryAddressForm(oldAddress);
  const note=initialDeliveryAddressForm({...oldAddress,comment:'Другой вход'});
  await saveDeliveryAddressForm('42','customer','legacy',existing);
  await saveDeliveryAddressForm('42','customer',commentDraftId('legacy'),note);
  expect((await readDeliveryAddressForm('42','customer','legacy'))?.address.comment).toBe('У входа');
  expect((await readDeliveryAddressForm('42','customer',commentDraftId('legacy')))?.address.comment).toBe('Другой вход');
});
