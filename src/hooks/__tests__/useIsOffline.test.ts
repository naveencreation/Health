import { isOfflineState } from '../useIsOffline';

describe('isOfflineState', () => {
  it('is online when connected and reachable', () => {
    expect(isOfflineState({ isConnected: true, isInternetReachable: true })).toBe(false);
  });

  it('is offline without a connection', () => {
    expect(isOfflineState({ isConnected: false, isInternetReachable: false })).toBe(true);
    expect(isOfflineState({ isConnected: false })).toBe(true);
  });

  it('is offline when connected but the internet is not reachable', () => {
    expect(isOfflineState({ isConnected: true, isInternetReachable: false })).toBe(true);
  });

  it('defaults to online while the state is unknown', () => {
    expect(isOfflineState({})).toBe(false);
    expect(isOfflineState({ isConnected: true })).toBe(false);
    expect(isOfflineState({ isInternetReachable: undefined })).toBe(false);
  });
});
