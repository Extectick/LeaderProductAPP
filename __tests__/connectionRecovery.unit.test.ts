import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {AppState} from 'react-native';
import {usePresenceHeartbeat} from '../hooks/usePresenceHeartbeat';
import {setServerReachable, setServerUnavailable} from '../src/shared/network/serverStatus';
import {useServerStatus} from '../src/shared/network/useServerStatus';
import {pingPresence} from '../utils/presenceService';
import {resumeAuthRefresh} from '../utils/tokenService';

jest.mock('react-native', () => ({AppState: {currentState: 'active', addEventListener: jest.fn(() => ({remove: jest.fn()}))}}));
jest.mock('../utils/presenceService', () => ({pingPresence: jest.fn(async () => true)}));
jest.mock('../utils/tokenService', () => ({resumeAuthRefresh: jest.fn(() => true)}));

function Probe() {
  usePresenceHeartbeat(true);
  const status = useServerStatus();
  return React.createElement('status', {online: status.isReachable});
}

it('resumes a transient session once on recovery, without requesting in the background or after unmount', async () => {
  jest.useFakeTimers();
  let screen!: TestRenderer.ReactTestRenderer;
  try {
    await act(async () => { screen = TestRenderer.create(React.createElement(Probe)); });
    const change = (state: 'background' | 'active') => {
      AppState.currentState = state;
      const onChange = jest.mocked(AppState.addEventListener).mock.calls[0][1] as (value: string) => void;
      onChange(state);
    };
    expect(pingPresence).toHaveBeenCalledTimes(1);
    await act(async () => setServerUnavailable('offline'));
    expect(screen.toJSON()).toMatchObject({props: {online: false}});
    await act(async () => { setServerReachable(); setServerReachable(); });
    expect(screen.toJSON()).toMatchObject({props: {online: true}});
    expect(pingPresence).toHaveBeenCalledTimes(2);
    await act(async () => { change('background'); setServerUnavailable(); setServerReachable(); });
    expect(pingPresence).toHaveBeenCalledTimes(2);
    await act(async () => { change('active'); change('active'); });
    expect(resumeAuthRefresh).toHaveBeenCalledTimes(2);
    expect(pingPresence).toHaveBeenCalledTimes(3);
    await act(async () => screen.unmount());
    setServerUnavailable(); setServerReachable();
    expect(pingPresence).toHaveBeenCalledTimes(3);
    await jest.advanceTimersByTimeAsync(300_000);
    expect(pingPresence).toHaveBeenCalledTimes(3);
    expect(jest.getTimerCount()).toBe(0);
  } finally {
    jest.useRealTimers();
  }
});
