import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { CoveredOrderEditor } from '../src/features/clientOrders/screen/mobile/CoveredOrderEditor';

it('leaves the covered pager mounted and shows the latest quantities on return', () => {
  const renders: number[] = [];
  const unmount = jest.fn();
  function Pager({ quantity }: { quantity: number }) {
    renders.push(quantity);
    React.useEffect(() => unmount, []);
    return null;
  }
  const page = (covered: boolean, quantity: number, userId = '1') => (
    React.createElement(CoveredOrderEditor, {
      covered, userId, documentId: 'draft', readOnly: false, children: React.createElement(Pager, {quantity}),
    })
  );
  let view!: TestRenderer.ReactTestRenderer;
  act(() => { view = TestRenderer.create(page(false, 1)); });
  for (let quantity = 2; quantity <= 20; quantity++) {
    act(() => view.update(page(true, quantity)));
  }
  expect(renders).toEqual([1]);
  act(() => view.update(page(false, 20)));
  expect(renders).toEqual([1, 20]);
  act(() => view.update(page(true, 0, '2')));
  expect(renders).toEqual([1, 20, 0]);
  expect(unmount).not.toHaveBeenCalled();
  act(() => view.unmount());
});
