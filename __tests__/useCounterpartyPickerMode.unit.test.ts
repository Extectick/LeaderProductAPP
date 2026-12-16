import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import TestRenderer, { act } from 'react-test-renderer';
import { useCounterpartyPickerMode } from '../src/features/clientOrders/hooks/useCounterpartyPickerMode';

const key = 'clientOrders.counterpartyPicker.mode:121';
let preference: ReturnType<typeof useCounterpartyPickerMode>;
let view: TestRenderer.ReactTestRenderer | undefined;

function Picker({ userId }: { userId?: number }) {
  preference = useCounterpartyPickerMode(userId);
  return null;
}

const open = (userId?: number) => act(async () => {
  const element = React.createElement(Picker, { userId });
  if (view) view.update(element);
  else view = TestRenderer.create(element);
});

const close = () => act(async () => {
  view?.unmount();
  view = undefined;
});

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
});
afterEach(close);

test('restores a saved mode on reopen and isolates account changes and anonymous picks', async () => {
  await open(121);
  expect(preference[0]).toBe('counterparties');
  await act(async () => preference[1]('addresses'));
  expect(await AsyncStorage.getItem(key)).toBe('addresses');
  await close();
  await open(121);
  expect(preference[0]).toBe('addresses');
  await open(122);
  expect(preference[0]).toBe('counterparties');
  await open();
  expect(preference[0]).toBe('counterparties');
  await act(async () => preference[1]('addresses'));
  expect(await AsyncStorage.getAllKeys()).toEqual([key]);
  await open(121);
  expect(preference[0]).toBe('addresses');
});

test('a late storage read cannot overwrite an explicit pick', async () => {
  const userId = 123;
  let finishRead!: (mode: string | null) => void;
  jest.mocked(AsyncStorage.getItem).mockImplementationOnce(() => new Promise(resolve => {
    finishRead = resolve;
  }));
  await open(userId);
  await act(async () => preference[1]('addresses'));
  await act(async () => finishRead('counterparties'));
  expect(preference[0]).toBe('addresses');
  expect(await AsyncStorage.getItem(`clientOrders.counterpartyPicker.mode:${userId}`)).toBe('addresses');
});

test('a read from the previous account cannot replace the current account mode', async () => {
  let finishRead!: (mode: string | null) => void;
  jest.mocked(AsyncStorage.getItem).mockImplementationOnce(() => new Promise(resolve => {
    finishRead = resolve;
  }));
  await open(124);
  await open(125);
  await act(async () => finishRead('addresses'));
  expect(preference[0]).toBe('counterparties');
});
