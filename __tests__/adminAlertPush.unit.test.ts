import { parseAdminAlertPush, adminAlertPushMatches } from '../src/features/admin/adminAlertPush';
import { bindPushNavigation, initPushNotifications } from '../utils/pushNotifications';

const mockRemove = jest.fn();
let mockListener: (response: any) => void;
let mockForeground: (notification: any) => Promise<any>;
let mockLast: any = null;
let mockProfileId = 12;
jest.mock('expo-constants', () => ({__esModule:true,default:{executionEnvironment:'standalone'}}));
jest.mock('expo-task-manager', () => ({isTaskDefined: () => true}));
jest.mock('expo-notifications', () => ({
  getLastNotificationResponseAsync: async () => mockLast,
  clearLastNotificationResponseAsync: async () => {mockLast = null;},
  addNotificationResponseReceivedListener: (listener: typeof mockListener) => {mockListener=listener;return {remove:mockRemove};},
  registerTaskAsync: jest.fn(), addNotificationReceivedListener: jest.fn(),
  setNotificationHandler: ({handleNotification}: any) => {mockForeground=handleNotification;},
  setNotificationChannelAsync: jest.fn(),AndroidImportance: {HIGH: 4,MAX: 5},
}));
jest.mock('../utils/tokenService', () => ({getAccessToken:jest.fn(),getAccessTokenForRequest:jest.fn()}));
jest.mock('../utils/apiClient', () => ({apiClient:jest.fn()}));
jest.mock('../src/features/profile/model/ownProfileCache', () => ({
  currentOwnProfile: () => ({id: mockProfileId, profileStatus:'ACTIVE',employeeProfile:{status:'ACTIVE'}}),
}));
const response = (identifier: string) => ({
  actionIdentifier:'default', notification:{date: 1,request:{identifier,content:{data:{type:'ADMIN_ALERT',recipientUserId:12}}}},
});

test('native alert taps restore after login for the intended administrator and dispatch once', async () => {
  const open=jest.fn(), appeal=jest.fn(), help=jest.fn();
  const handler=(userId:number) => (recipient:number) => {
    if (!adminAlertPushMatches(recipient,userId)) return false;
    open(); return true;
  };
  mockLast=response('cold');
  const wrong=await bindPushNavigation(appeal,help,handler(15));
  expect(open).not.toHaveBeenCalled(); expect(mockLast).not.toBeNull(); wrong();
  const correct=await bindPushNavigation(appeal,help,handler(12));
  expect(open).toHaveBeenCalledTimes(1);
  mockListener(response('cold')); expect(open).toHaveBeenCalledTimes(1);
  mockListener(response('warm')); expect(open).toHaveBeenCalledTimes(2);
  expect(appeal).not.toHaveBeenCalled(); expect(help).not.toHaveBeenCalled();
  correct();
});

test('foreground presentation drops alerts for a stale account', async () => {
  await initPushNotifications();
  const n = response('foreground').notification;
  expect(parseAdminAlertPush(n.request.content.data)?.recipientUserId).toBe(12);
  expect(await mockForeground(n)).toMatchObject({shouldShowAlert:true,shouldPlaySound:true});
  mockProfileId = 44;
  expect(await mockForeground(n)).toMatchObject({shouldShowAlert:false,shouldPlaySound:false,shouldShowList:false});
});
