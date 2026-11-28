import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  initializeHealthConnect,
  getStepsAggregateForDate,
  getStepsRecordsForDate,
} from './healthConnect';

import { hasStepsPermission, requestStepsPermission } from './healthPermissions';
import { shiftDateClamped, toDateString } from '@/utils/dateUtils';
import { auth } from '@/services/firebase';
import { ScopedStorage } from '@/services/storage/scopedStorage';
import { LegacyKeys, ScopedBases } from '@/services/storage/keys';

// Per user (the backfilled steps land in that user's logs). The old device-global flag is read
// once and copied into the user's key, so users who already backfilled are not backfilled again.
export const BACKFILL_STORAGE_KEY = ScopedBases.hcBackfillCompleted;

export async function isBackfillCompleted(): Promise<boolean> {
  try {
    const val = await ScopedStorage.getRawWithLegacy(
      BACKFILL_STORAGE_KEY,
      auth.currentUser?.uid,
      LegacyKeys.hcBackfillCompleted
    );
    return val === 'true';
  } catch {
    return false;
  }
}

export async function markBackfillCompleted(): Promise<void> {
  try {
    await AsyncStorage.setItem(
      ScopedStorage.getKey(BACKFILL_STORAGE_KEY, auth.currentUser?.uid),
      'true'
    );
  } catch (e) {
    console.warn('[healthService] Failed to mark backfill completed:', e);
  }
}

export async function connectHealth() {
  const initialized = await initializeHealthConnect();

  if (!initialized) {
    return {
      success: false,
      reason: 'HEALTH_CONNECT_UNAVAILABLE' as const,
    };
  }

  let hasPermission = await hasStepsPermission();

  if (!hasPermission) {
    hasPermission = await requestStepsPermission();
  }

  if (!hasPermission) {
    return {
      success: false,
      reason: 'STEPS_PERMISSION_DENIED' as const,
    };
  }

  return {
    success: true,
    reason: null,
  };
}

/**
 * Reads both aggregate and interval records for any single YYYY-MM-DD date
 */
export async function getStepsForDate(dateStr: string): Promise<{ steps: number; records: any[] }> {
  try {
    const [result, records] = await Promise.all([
      getStepsAggregateForDate(dateStr),
      getStepsRecordsForDate(dateStr),
    ]);

    // Aggregate failed and no records to sum: unknown, not "0 steps", so callers skip this date
    if (!result && !records?.length) throw new Error('Health Connect read failed');

    const aggregateTotal = result?.COUNT_TOTAL ?? 0;
    if (aggregateTotal > 0) {
      return {
        steps: Math.round(aggregateTotal),
        records: records || [],
      };
    }

    // Fallback to summing raw records if aggregate returns 0
    if (Array.isArray(records) && records.length > 0) {
      const sum = records.reduce((acc, r: any) => acc + (r.count || 0), 0);
      return {
        steps: Math.round(sum),
        records,
      };
    }

    return { steps: 0, records: [] };
  } catch (error) {
    // Rethrow: callers already catch, and a 0 here would overwrite the day's real steps
    console.error('[healthService] Error fetching steps for:', dateStr, error);
    throw error;
  }
}

/**
 * Tier 2: Rolling 48-Hour Sync (Today + Yesterday)
 * Catches smartwatch sync delays (steps taken late at night that sync the next morning)
 */
export async function syncRolling48Hours(): Promise<{
  today: { dateStr: string; steps: number; records: any[] };
  yesterday: { dateStr: string; steps: number; records: any[] };
}> {
  const todayStr = toDateString();
  const yesterdayStr = shiftDateClamped(todayStr, -1);

  const [todayData, yesterdayData] = await Promise.all([
    getStepsForDate(todayStr),
    getStepsForDate(yesterdayStr),
  ]);

  return {
    today: { dateStr: todayStr, ...todayData },
    yesterday: { dateStr: yesterdayStr, ...yesterdayData },
  };
}

/**
 * Tier 1: Initial 7-Day Backfill (One-time on first connect)
 * Backfills past 7 days prior to today so history screen immediately has real data
 */
export async function backfillPastSevenDays(): Promise<
  Array<{ dateStr: string; steps: number; records: any[] }>
> {
  const dates: string[] = [];
  const today = new Date();

  for (let i = 1; i <= 7; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    dates.push(toDateString(d));
  }

  const results = await Promise.all(
    dates.map(async dateStr => {
      const data = await getStepsForDate(dateStr);
      return { dateStr, ...data };
    })
  );

  await markBackfillCompleted();
  return results.filter(r => r.steps > 0);
}
