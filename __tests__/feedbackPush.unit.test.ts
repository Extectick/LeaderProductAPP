import {feedbackNotificationRoute, parseFeedbackNotice} from '../src/features/feedback/feedbackPush';

const notice = {type: 'FEEDBACK', eventId: 1, ticketId: 2, recipientUserId: 3};

test('Feedback notification route only uses the validated ticket ID', () => {
  expect(parseFeedbackNotice({...notice, preview: 'private', pathname: '/admin'})).toEqual(notice);
  expect(feedbackNotificationRoute(notice.ticketId)).toEqual({
    pathname: '/services/feedback', params: {ticketId: '2'},
  });
});

test('Feedback notification requires an explicit recipient and valid event and ticket IDs', () => {
  for (const payload of [null, {...notice, recipientUserId: undefined}, {...notice, ticketId: '2'}, {...notice, eventId: 0}]) {
    expect(parseFeedbackNotice(payload)).toBeNull();
  }
});

test('an open feedback chat only suppresses banners for that service and account', () => {
  const {publishHelpActivity, readHelpActivity} = require('../src/features/help/helpActivity');
  const close = publishHelpActivity({}, {userId: 3, ticketId: 2, service: 'feedback'});
  expect(readHelpActivity(3, 'feedback')).toBe(2);
  expect(readHelpActivity(3)).toBeNull();
  expect(readHelpActivity(5, 'feedback')).toBeNull();
  close();
  expect(readHelpActivity(3, 'feedback')).toBeNull();
});
