import { DailyLog } from '@/types';
import { getHydrationFactor } from '@/services/domain/hydration';
import { effectiveWaterMl, getBeverageConfig } from './beverages';
import { PeriodDay, bucketDatesOf, reportAxisOf } from '@/services/insights/periodRange';

/** One chart bucket: intake against the daily goal. */
export interface DayCompletionData {
  dateStr: string;
  dayNum: number | string;
  dayName: string;
  intakeMl: number;
  goalMl: number;
  completionPct: number;
}

/** One chart bucket: intake volume only. */
export interface DayHydrateData {
  dateStr: string;
  dayNum: number | string;
  dayName: string;
  intakeMl: number;
}

export interface DrinkTypeBreakdown {
  id: string;
  name: string;
  color: string;
  amountMl: number;
  pct: number;
}

export interface HydrationAnalyticsResult {
  waterCompletionDays: DayCompletionData[];
  hydrateDays: DayHydrateData[];
  drinkTypesBreakdown: DrinkTypeBreakdown[];
  totalDrinkVolume: number;
  /** Mean completion % over the buckets that have any intake (100 when none do) */
  avgCompletionPct: number;
}

/** One day's water split: plain water vs other drinks, in mL. */
export interface WaterSplit {
  waterMl: number;
  otherMl: number;
}

/** waterMl not covered by entries (older logs, merged totals); it counts as plain water. */
const untrackedWaterMl = (log: DailyLog, entriesMl: number): number =>
  Math.max(0, (log.waterMl || 0) - entriesMl);

/**
 * Plain water vs other drinks per day bucket; entries without a beverage type count as water.
 * Null for a bucket with no drink entries (and for grouped buckets, which carry no single log).
 */
export function splitWaterByDay(days: PeriodDay[]): (WaterSplit | null)[] {
  return days.map(d => {
    const log = d.log;
    const entries = log?.waterEntries;
    if (!log || !entries || entries.length === 0) return null;
    let plain = 0;
    let other = 0;
    let covered = 0;
    entries.forEach(e => {
      const amount = e.amountMl || 0;
      covered += amount;
      const counted = amount * getHydrationFactor(e.beverageType);
      if (!e.beverageType || e.beverageType === 'water') plain += counted;
      else other += counted;
    });
    plain += untrackedWaterMl(log, covered);
    return { waterMl: Math.round(plain), otherMl: Math.round(other) };
  });
}

/**
 * Computes hydration completion percentages, daily intake volumes, and beverage type breakdowns.
 * A day bucket (it carries `log`) shows its own intake; a grouped bucket shows the average over
 * the days of the group that have any intake, so days without a log never drag it down.
 */
export function computeHydrationAnalytics(
  days: PeriodDay[],
  dailyLogs: Record<string, DailyLog>,
  dailyWaterGoal: number
): HydrationAnalyticsResult {
  const cDays: DayCompletionData[] = [];
  const hDays: DayHydrateData[] = [];
  const beverageMap: Record<string, number> = {};
  let grandVolumeMl = 0;

  const addDrinks = (log?: DailyLog) => {
    if (!log) return;
    let entriesMl = 0;
    log.waterEntries?.forEach(wl => {
      const bevId = wl.beverageType || 'water';
      beverageMap[bevId] = (beverageMap[bevId] || 0) + (wl.amountMl || 0);
      entriesMl += wl.amountMl || 0;
    });
    // Untracked water counts as plain water, so the donut agrees with the completion charts
    const untracked = untrackedWaterMl(log, entriesMl);
    if (untracked > 0) beverageMap.water = (beverageMap.water || 0) + untracked;
    grandVolumeMl += entriesMl + untracked;
  };

  days.forEach(item => {
    let ml = 0;

    if ('log' in item) {
      ml = effectiveWaterMl(item.log);
      addDrinks(item.log);
    } else {
      let bucketSum = 0;
      let count = 0;
      bucketDatesOf(item).forEach(d => {
        const w = effectiveWaterMl(dailyLogs[d]);
        if (w && w > 0) {
          bucketSum += w;
          count++;
        }
        addDrinks(dailyLogs[d]);
      });
      ml = count > 0 ? Math.round(bucketSum / count) : 0;
    }

    const base = { dateStr: item.dateStr, dayNum: reportAxisOf(item), dayName: item.dayName };
    cDays.push({
      ...base,
      intakeMl: ml,
      goalMl: dailyWaterGoal,
      completionPct: dailyWaterGoal > 0 ? Math.round((ml / dailyWaterGoal) * 100) : 0,
    });
    hDays.push({ ...base, intakeMl: ml });
  });

  const breakdown: DrinkTypeBreakdown[] = Object.keys(beverageMap)
    .filter(bevId => beverageMap[bevId] > 0)
    .map(bevId => {
      const cfg = getBeverageConfig(bevId);
      const volumeMl = beverageMap[bevId];
      return {
        id: bevId,
        name: cfg.name,
        color: cfg.color,
        amountMl: volumeMl,
        pct: grandVolumeMl > 0 ? Math.round((volumeMl / grandVolumeMl) * 100) : 0,
      };
    });

  breakdown.sort((a, b) => b.amountMl - a.amountMl);

  // Rounding can leave the donut at 99% or 101%: the largest slice takes the difference
  const pctSum = breakdown.reduce((sum, b) => sum + b.pct, 0);
  if (breakdown.length > 0 && pctSum !== 100) breakdown[0].pct += 100 - pctSum;

  const active = cDays.filter(d => d.intakeMl > 0);
  const avgCompletionPct =
    active.length > 0
      ? Math.round(active.reduce((sum, d) => sum + d.completionPct, 0) / active.length)
      : 100;

  return {
    waterCompletionDays: cDays,
    hydrateDays: hDays,
    drinkTypesBreakdown: breakdown,
    totalDrinkVolume: grandVolumeMl,
    avgCompletionPct,
  };
}
