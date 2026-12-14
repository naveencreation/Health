import { useNetworkState, type NetworkState } from 'expo-network';

/**
 * True only when the device reports it has no connection or no reachable internet. Unknown
 * values (still resolving, or a platform that does not say) count as online, so the app never
 * claims to be offline without a signal.
 */
export function isOfflineState(state: Pick<NetworkState, 'isConnected' | 'isInternetReachable'>) {
  return state.isConnected === false || state.isInternetReachable === false;
}

export function useIsOffline(): boolean {
  return isOfflineState(useNetworkState());
}
