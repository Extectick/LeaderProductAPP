import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Button, Text } from 'react-native-paper';
import { LastOrderErrorDetails } from '../src/features/clientOrders/screen/LastOrderErrorDetails';
import { readLastOrderLoopReport } from '../src/features/clientOrders/screen/orderLoopReport';

jest.mock('react-native-paper', () => ({ Button: 'Button', Text: 'Text' }));
jest.mock('../src/features/clientOrders/screen/orderLoopReport', () => ({ readLastOrderLoopReport: jest.fn() }));

test('shows selectable saved details on demand after leaving and reopening the profile', async () => {
  const report = '2026-11-24T10:33:00.000Z\nProductEditor (1:3456)';
  jest.mocked(readLastOrderLoopReport).mockResolvedValue(report);
  for (let visit = 0; visit < 2; visit++) {
    let app!: TestRenderer.ReactTestRenderer;
    await act(async () => { app = TestRenderer.create(React.createElement(LastOrderErrorDetails)); });
    expect(readLastOrderLoopReport).toHaveBeenCalledTimes(visit);
    await act(async () => { await app.root.findByType(Button).props.onPress(); });
    expect(app.root.findByType(Text).props).toMatchObject({ selectable: true, children: report });
    await act(async () => { app.unmount(); });
  }
});
