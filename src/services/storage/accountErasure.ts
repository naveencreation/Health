import AsyncStorage from '@react-native-async-storage/async-storage';
import { ScopedStorage } from './scopedStorage';
import { eraseProgressFiles } from './progressMedia';
import { LegacyKeys, logoutKeys, userKeys } from './keys';

/**
 * Raw (unscoped) AsyncStorage keys that embed a uid and so are not covered by
 * ScopedStorage.clearUserScope. Both families are legacy keys, no longer written: older installs
 * may still hold them, so deletion still erases them.
 */
export function userOwnedRawKeys(allKeys: readonly string[], uid: string): string[] {
  // legacy key, no longer written (daily insight cache)
  const insightPrefix = LegacyKeys.riaDailyInsightPrefix(uid);
  // legacy key, no longer written (the daily scan limit was removed)
  const scanSuffix = LegacyKeys.aiScansSuffix(uid);
  return allKeys.filter(
    k =>
      k.startsWith(insightPrefix) ||
      (k.startsWith(LegacyKeys.aiScansPrefix) && k.endsWith(scanSuffix))
  );
}

/**
 * Erases every per-user key on this device: the registry's per-user keys (logs, goals, custom
 * foods, Ria memory, notification settings), every ScopedStorage key for the uid (settings,
 * achievements, entitlement, cup prefs, AI usage, training progress metadata, ...), the progress
 * photo files and the legacy uid-embedded keys.
 * Used by account deletion; run it after the cloud purge, never before (see CLAUDE.md). The device
 * mirrors are erased separately by eraseDeviceSessionMirrors.
 */
export async function eraseUserLocalData(uid: string): Promise<void> {
  try {
    await AsyncStorage.multiRemove(userKeys(uid));
    await ScopedStorage.clearUserScope(uid);
    // Training progress photos are files on the phone, not AsyncStorage keys
    await eraseProgressFiles(uid);
    const rawKeys = userOwnedRawKeys(await AsyncStorage.getAllKeys(), uid);
    if (rawKeys.length) await AsyncStorage.multiRemove(rawKeys);
  } catch {
    // Best effort: the account is already gone
  }
}

/** Removes the session record and the device-level goals/logs mirrors (including dead ones). */
export async function eraseDeviceSessionMirrors(uid?: string): Promise<void> {
  try {
    await AsyncStorage.multiRemove(logoutKeys(uid));
  } catch (e) {
    console.warn('AsyncStorage clear error on session erase:', e);
  }
}
