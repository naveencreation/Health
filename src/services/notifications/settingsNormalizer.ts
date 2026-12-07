/**
 * The only place that understands every stored notification-settings shape:
 *  - v2 nested blocks (current)
 *  - legacy flat flags (`waterReminder`, `mealReminder`, `stepReminder`, `streakReminder`,
 *    `weightReminder`, `waterIntervalMinutes`), written by v1 and by early v2 builds
 *  - v1 quiet hours (`quietHoursStart` / `quietHoursEnd`)
 * It returns the current shape only; the legacy flags are never written back.
 *
 * Pure: no storage, no React.
 */
import { DEFAULT_NOTIFICATION_SETTINGS as D } from './defaults';
import type { NotificationSettings, NotificationSettingsUpdate, SeedGoalsInput } from './types';

type Raw = Record<string, any>;

const TIME_RE = /^\d{1,2}:\d{2}$/;

const bool = (...candidates: unknown[]): boolean | undefined =>
  candidates.find((c): c is boolean => typeof c === 'boolean');

const time = (value: unknown, fallback: string): string =>
  typeof value === 'string' && TIME_RE.test(value.trim()) ? value.trim() : fallback;

export function safeInterval(value: unknown): 60 | 120 | 180 {
  return value === 60 || value === 180 ? value : 120;
}

/** Reads any stored shape (or nothing) into the current settings. `seed` fills missing flags. */
export function normalizeSettings(raw: unknown, seed?: SeedGoalsInput): NotificationSettings {
  const r: Raw = raw && typeof raw === 'object' ? (raw as Raw) : {};
  return {
    version: 2,
    enabled: bool(r.enabled) ?? D.enabled,
    quietHours: {
      start: time(r.quietHours?.start ?? r.quietHoursStart, D.quietHours.start),
      end: time(r.quietHours?.end ?? r.quietHoursEnd, D.quietHours.end),
    },
    meals: {
      enabled: bool(r.meals?.enabled, r.mealReminder, seed?.mealReminder) ?? D.meals.enabled,
      breakfast: time(r.meals?.breakfast, D.meals.breakfast),
      lunch: time(r.meals?.lunch, D.meals.lunch),
      dinner: time(r.meals?.dinner, D.meals.dinner),
      skipsBreakfast: bool(r.meals?.skipsBreakfast) ?? D.meals.skipsBreakfast,
    },
    water: {
      enabled: bool(r.water?.enabled, r.waterReminder, seed?.waterReminder) ?? D.water.enabled,
      intervalMinutes: safeInterval(r.water?.intervalMinutes ?? r.waterIntervalMinutes),
    },
    steps: {
      enabled: bool(r.steps?.enabled, r.stepReminder, seed?.stepReminder) ?? D.steps.enabled,
    },
    streak: {
      enabled: bool(r.streak?.enabled, r.streakReminder, seed?.streakReminder) ?? D.streak.enabled,
    },
    weight: {
      enabled: bool(r.weight?.enabled, r.weightReminder) ?? D.weight.enabled,
      time: time(r.weight?.time, D.weight.time),
    },
    workout: {
      enabled: bool(r.workout?.enabled) ?? D.workout?.enabled ?? false,
      time: time(r.workout?.time, D.workout?.time ?? '18:00'),
    },
  };
}

const defined = <T extends object>(obj: T | undefined): Partial<T> =>
  Object.fromEntries(Object.entries(obj ?? {}).filter(([, v]) => v !== undefined)) as Partial<T>;

/** Merges a partial update into the current settings, block by block. */
export function applySettingsUpdate(
  current: NotificationSettings,
  updates: NotificationSettingsUpdate
): NotificationSettings {
  return normalizeSettings({
    enabled: updates.enabled ?? current.enabled,
    quietHours: { ...current.quietHours, ...defined(updates.quietHours) },
    meals: { ...current.meals, ...defined(updates.meals) },
    water: { ...current.water, ...defined(updates.water) },
    steps: { ...current.steps, ...defined(updates.steps) },
    streak: { ...current.streak, ...defined(updates.streak) },
    weight: { ...current.weight, ...defined(updates.weight) },
    workout: {
      ...(current.workout ?? { enabled: false, time: '18:00' }),
      ...defined(updates.workout),
    },
  });
}
