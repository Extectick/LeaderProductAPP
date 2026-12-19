import { feedbackApi } from '../src/features/feedback/feedbackApi';
import { feedbackRequest } from '../src/features/help/helpApi';

jest.mock('../src/features/help/helpApi', () => ({ feedbackRequest: jest.fn() }));

test('feedback lists all statuses by default and keeps selected statuses on the next page', () => {
  const api = feedbackApi(7);
  api.list('mine');
  expect(feedbackRequest).toHaveBeenLastCalledWith(7, '/tickets?scope=mine&limit=50');
  api.list('queue', 'next+page', ['OPEN', 'PLANNED']);
  expect(feedbackRequest).toHaveBeenLastCalledWith(7, '/tickets?scope=queue&limit=50&statuses=OPEN,PLANNED&cursor=next%2Bpage');
  api.list('queue', undefined, []);
  expect(feedbackRequest).toHaveBeenLastCalledWith(7, '/tickets?scope=queue&limit=50');
});
