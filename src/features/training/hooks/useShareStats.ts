import { useMemo } from 'react';
import { MUSCLE_METADATA } from '../services/muscleAnalytics';
import {
  ALL_MUSCLES,
  addDaysKey,
  computeTotals,
  diffDays,
  setsByMuscle,
} from '../services/progressMath';
import type { ShareStats } from '../services/shareText';
import { computeWeeklyTrainingStreak } from '../services/trainingAnalytics';
import { useProgressData } from './useProgressData';

const label = (id: string) => MUSCLE_METADATA.find(m => m.id === id)?.label ?? id;

/** Numbers behind the share cards (streak, week, muscles, before/after pair). */
export function useShareStats(): ShareStats {
  const { sessions, lookup, todayKey, store, settings } = useProgressData();
  const photos = store.photos;
  return useMemo(() => {
    const wk = addDaysKey(todayKey, -6);
    const week = sessions.filter(s => s.date >= wk);
    const w7 = setsByMuscle(sessions, lookup, wk, todayKey);
    const totals = computeTotals(sessions);
    const pair = photos.length >= 2 ? [photos[0], photos[photos.length - 1]] : null;
    return {
      streak: computeWeeklyTrainingStreak(sessions, settings.weeklyWorkoutGoal),
      sessions: totals.sessions,
      volumeKg: totals.volumeKg,
      weekSessions: week.length,
      weekSets: week.reduce((n, s) => n + (s.completedSets || 0), 0),
      topMuscles: ALL_MUSCLES.filter(m => w7[m] > 0)
        .sort((a, b) => w7[b] - w7[a])
        .map(label),
      ba: pair
        ? {
            daysApart: diffDays(pair[1].date, pair[0].date),
            deltaKg:
              pair[0].weightKg != null && pair[1].weightKg != null
                ? Math.round((pair[1].weightKg - pair[0].weightKg) * 10) / 10
                : null,
          }
        : null,
    };
  }, [sessions, lookup, todayKey, photos, settings.weeklyWorkoutGoal]);
}
