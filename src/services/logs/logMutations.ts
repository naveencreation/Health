/**
 * Every edit to the daily-logs map, as a pure reducer: (logs, args, today) => logs.
 *
 * A reducer returns the same `logs` object when the edit changes nothing (so callers can skip
 * the state update), never mutates its input, and keeps side effects (storage, analytics,
 * goals) out. The one impurity is the default for ids and timestamps, which come from `now`
 * (and `id`) in the args so tests and callers can pin them.
 *
 * Which edits clamp a future date to today is deliberate:
 *   clamp:     addMeal, removeMeal, updateMealQuantity, addWater, addSteps, logWeight
 *   no clamp:  removeWaterEntry, updateWaterEntry, resetWater, addWorkout, removeWorkout,
 *              removeStepEntry, batchUpdateDailySteps, deleteWeightEntry, updateWeightEntry
 * (the UI never offers a future date for the unclamped ones; do not "fix" it here).
 *
 * Weight convention, written once: `weightEntries[0]` is the NEWEST entry of the day (sorted by
 * `loggedAt` descending) and `weightKg` of the day always mirrors it. The newest weigh-in
 * overall is the latest DATE whose `weightKg` is a positive number (`latestWeighIn`).
 */
import type {
  DailyLog,
  FoodItem,
  LoggedMealItem,
  MealType,
  StepLogEntry,
  UserGoals,
  WaterLogEntry,
  WeightLogEntry,
  WorkoutActivity,
} from '@/types';
import { BIOMETRIC_DEFAULTS } from '@/constants/biometricDefaults';
import { scaleNutrition, type NutritionPerUnit } from '@/services/domain/nutritionMath';
import { calculateStepMetrics } from '@/services/domain/stepMetrics';
import {
  isSyntheticStepId,
  mapHealthConnectRecordsToStepEntries,
  synthesizeSessionsFromTotal,
} from '@/services/domain/stepSessions';

export type DailyLogs = Record<string, DailyLog>;

/** A blank day. The only place the empty-log shape is written. */
export const emptyDailyLog = (date: string): DailyLog => ({
  date,
  meals: [],
  waterMl: 0,
  steps: 0,
  activities: [],
});

/** A date can never be later than today (YYYY-MM-DD strings compare lexically). */
export const clampToToday = (date: string, today: string): string => (date > today ? today : date);

const randomSuffix = (len: number): string =>
  Math.random()
    .toString(36)
    .substring(2, 2 + len);

const withLog = (logs: DailyLogs, date: string, log: DailyLog): DailyLogs => ({
  ...logs,
  [date]: log,
});

const timeOf = (entry: { loggedAt?: string }): number =>
  entry.loggedAt ? new Date(entry.loggedAt).getTime() : 0;

/** Newest first. */
const byNewest = (a: { loggedAt?: string }, b: { loggedAt?: string }): number =>
  timeOf(b) - timeOf(a);

export interface BuildMealArgs {
  mealType: MealType;
  food: FoodItem;
  quantity: number;
  /** The date the meal lands on, already clamped to today */
  date: string;
  /** Caller-supplied id (the meal photo is stored under it); generated when omitted */
  id?: string;
  now?: Date;
}

/** The logged item for `quantity` servings of `food`. */
export function buildMealItem(args: BuildMealArgs, today: string): LoggedMealItem {
  const { mealType, food, quantity, date, now = new Date() } = args;
  const id = args.id ?? `meal_${now.getTime()}_${randomSuffix(5)}`;
  return {
    id,
    foodId: food.id,
    name: food.name,
    mealType,
    servingUnit: food.servingUnit,
    quantity,
    ...scaleNutrition(food, quantity),
    imageUrl: food.imageUrl,
    // Past days: local noon (no Z), so the timestamp stays on the date in every timezone
    loggedAt: date === today ? now.toISOString() : new Date(`${date}T12:00:00`).toISOString(),
    baseNutrition: {
      calories: food.calories || 0,
      carbs: food.carbs || 0,
      protein: food.protein || 0,
      fat: food.fat || 0,
      fiber: food.fiber || 0,
    },
  };
}

export function addMeal(
  logs: DailyLogs,
  args: { date: string; item: LoggedMealItem },
  today: string
): DailyLogs {
  const date = clampToToday(args.date, today);
  const existing = logs[date] || emptyDailyLog(date);
  return withLog(logs, date, { ...existing, meals: [...existing.meals, args.item] });
}

export function removeMeal(
  logs: DailyLogs,
  args: { date: string; id: string },
  today: string
): DailyLogs {
  const date = clampToToday(args.date, today);
  const existing = logs[date];
  if (!existing) return logs;
  return withLog(logs, date, {
    ...existing,
    meals: existing.meals.filter(m => m.id !== args.id),
  });
}

export function updateMealQuantity(
  logs: DailyLogs,
  args: {
    date: string;
    id: string;
    quantity: number;
    /** Catalog lookup for meals logged before `baseNutrition` existed */
    findFood?: (foodId: string) => NutritionPerUnit | undefined;
  },
  today: string
): DailyLogs {
  const date = clampToToday(args.date, today);
  const existing = logs[date];
  if (!existing) return logs;
  const { id, quantity, findFood } = args;
  return withLog(logs, date, {
    ...existing,
    meals: existing.meals.map(item => {
      if (item.id !== id) return item;
      // Prefer log-time per-unit values; older items fall back to the catalog, then derive
      const base = item.baseNutrition ?? findFood?.(item.foodId);
      const q = item.quantity || 1;
      const perUnit: NutritionPerUnit = base ?? {
        calories: item.calories / q,
        carbs: item.carbs / q,
        protein: item.protein / q,
        fat: item.fat / q,
        fiber: (item.fiber || 0) / q,
      };
      return { ...item, quantity, ...scaleNutrition(perUnit, quantity) };
    }),
  });
}

/**
 * Water rows the UI shows for water that has no entry (not stored, built by waterRowsForDay):
 *   synth_<date>     the whole day's total, when the day has no entries at all
 *   legacy_balance   the part of the total the entries do not add up to
 */
export const WATER_BALANCE_ID = 'legacy_balance';
export const waterTotalRowId = (date: string): string => 'synth_' + date;
export const isLegacyWaterId = (id: string): boolean =>
  id === WATER_BALANCE_ID || id.startsWith('synth_');

const sumWater = (entries: WaterLogEntry[]): number =>
  entries.reduce((sum, e) => sum + (e.amountMl || 0), 0);

export interface AddWaterArgs {
  /** Millilitres; negative removes water (entries are consumed newest first) */
  ml: number;
  beverageType?: string;
  date: string;
  id?: string;
  loggedAt?: string;
  now?: Date;
}

export function addWater(logs: DailyLogs, args: AddWaterArgs, today: string): DailyLogs {
  const { ml, beverageType = 'water', now = new Date() } = args;
  const date = clampToToday(args.date, today);
  const existing = logs[date] || emptyDailyLog(date);
  const updated = Math.max(0, existing.waterMl + ml);
  let entries = existing.waterEntries ? [...existing.waterEntries] : [];

  if (ml > 0) {
    if (args.id && entries.some(entry => entry.id === args.id)) return logs;
    const loggedAt =
      args.loggedAt ??
      (date === today
        ? now.toISOString()
        : new Date(`${date}T${now.toTimeString().split(' ')[0]}`).toISOString());
    const entry: WaterLogEntry = {
      id: args.id ?? `water_${now.getTime()}_${randomSuffix(4)}`,
      amountMl: ml,
      beverageType,
      loggedAt,
    };
    entries = [entry, ...entries].sort((a, b) => b.loggedAt.localeCompare(a.loggedAt));
  } else if (ml < 0 && entries.length > 0) {
    let remainingToDeduct = Math.abs(ml);
    const targetType = (beverageType || 'water').toLowerCase();
    const typeOf = (e: WaterLogEntry) => (e.beverageType || 'water').toLowerCase();
    const hasMatching = entries.some(e => typeOf(e) === targetType);

    const kept: WaterLogEntry[] = [];
    let actualDeducted = 0;
    for (const entry of entries) {
      const isTarget = hasMatching ? typeOf(entry) === targetType : true;
      if (!isTarget || remainingToDeduct <= 0) {
        kept.push(entry);
      } else if (entry.amountMl <= remainingToDeduct) {
        remainingToDeduct -= entry.amountMl;
        actualDeducted += entry.amountMl;
      } else {
        kept.push({ ...entry, amountMl: entry.amountMl - remainingToDeduct });
        actualDeducted += remainingToDeduct;
        remainingToDeduct = 0;
      }
    }
    const effectiveDeducted = actualDeducted > 0 ? actualDeducted : Math.abs(ml);
    const recalculated = Math.max(0, existing.waterMl - effectiveDeducted);
    return withLog(logs, date, {
      ...existing,
      waterMl: recalculated,
      waterEntries: recalculated === 0 ? [] : kept,
    });
  }

  if (updated === 0) entries = [];
  return withLog(logs, date, { ...existing, waterMl: updated, waterEntries: entries });
}

export function removeWaterEntry(logs: DailyLogs, args: { date: string; id: string }): DailyLogs {
  const { date, id } = args;
  const existing = logs[date];
  if (!existing) return logs;

  // The balance row is the water the entries do not cover: removing it keeps the entries
  if (id === WATER_BALANCE_ID) {
    const entries = existing.waterEntries || [];
    return withLog(logs, date, { ...existing, waterMl: sumWater(entries) });
  }
  // The unitemised total is not a real entry: removing it clears the day's water
  if (isLegacyWaterId(id)) {
    return withLog(logs, date, { ...existing, waterMl: 0, waterEntries: [] });
  }
  if (!existing.waterEntries) return logs;
  const target = existing.waterEntries.find(e => e.id === id);
  return withLog(logs, date, {
    ...existing,
    waterMl: Math.max(0, existing.waterMl - (target ? target.amountMl : 0)),
    waterEntries: existing.waterEntries.filter(e => e.id !== id),
  });
}

export function updateWaterEntry(
  logs: DailyLogs,
  args: { date: string; id: string; updates: Partial<WaterLogEntry>; now?: Date }
): DailyLogs {
  const { date, id, updates, now = new Date() } = args;
  const existing = logs[date];
  if (!existing) return logs;
  const entries = existing.waterEntries ? [...existing.waterEntries] : [];

  // Editing the balance row turns it into one real entry next to the existing ones
  if (id === WATER_BALANCE_ID) {
    const balance = Math.max(0, existing.waterMl - sumWater(entries));
    const amount = updates.amountMl !== undefined ? updates.amountMl : balance;
    return withLog(logs, date, {
      ...existing,
      waterMl: sumWater(entries) + amount,
      waterEntries: [
        ...entries,
        {
          id: 'water_' + now.getTime(),
          amountMl: amount,
          beverageType: updates.beverageType || 'water',
          loggedAt: new Date(date + 'T08:00:00').toISOString(),
        },
      ],
    });
  }
  // Editing the unitemised total turns it into one real entry
  if (isLegacyWaterId(id)) {
    const amount = updates.amountMl !== undefined ? updates.amountMl : existing.waterMl;
    return withLog(logs, date, {
      ...existing,
      waterMl: amount,
      waterEntries: [
        {
          id: `water_${now.getTime()}`,
          amountMl: amount,
          beverageType: updates.beverageType || 'water',
          loggedAt: new Date(`${date}T08:00:00`).toISOString(),
        },
      ],
    });
  }

  const old = entries.find(e => e.id === id);
  // Apply only the edit's delta so water logged without an entry isn't dropped
  const delta = old && updates.amountMl !== undefined ? updates.amountMl - (old.amountMl || 0) : 0;
  return withLog(logs, date, {
    ...existing,
    waterMl: Math.max(0, existing.waterMl + delta),
    waterEntries: entries.map(e => (e.id === id ? { ...e, ...updates } : e)),
  });
}

export function resetWater(logs: DailyLogs, args: { date: string }): DailyLogs {
  const existing = logs[args.date];
  if (!existing) return logs;
  return withLog(logs, args.date, { ...existing, waterMl: 0, waterEntries: [] });
}

export function addWorkout(
  logs: DailyLogs,
  args: {
    date: string;
    name: string;
    durationMinutes: number;
    caloriesBurned: number;
    id?: string;
    now?: Date;
  }
): DailyLogs {
  const { date, now = new Date() } = args;
  const workout: WorkoutActivity = {
    id: args.id ?? `work_${now.getTime()}`,
    name: args.name,
    durationMinutes: args.durationMinutes,
    caloriesBurned: args.caloriesBurned,
    loggedAt: now.toISOString(),
  };
  const existing = logs[date] || emptyDailyLog(date);
  return withLog(logs, date, { ...existing, activities: [...existing.activities, workout] });
}

/** Edits a workout in place (same id and logged time). */
export function updateWorkout(
  logs: DailyLogs,
  args: {
    date: string;
    id: string;
    updates: Partial<Pick<WorkoutActivity, 'name' | 'durationMinutes' | 'caloriesBurned'>>;
  }
): DailyLogs {
  const existing = logs[args.date];
  if (!existing || !existing.activities.some(a => a.id === args.id)) return logs;
  return withLog(logs, args.date, {
    ...existing,
    activities: existing.activities.map(a => (a.id === args.id ? { ...a, ...args.updates } : a)),
  });
}

export function removeWorkout(logs: DailyLogs, args: { date: string; id: string }): DailyLogs {
  const existing = logs[args.date];
  if (!existing) return logs;
  return withLog(logs, args.date, {
    ...existing,
    activities: existing.activities.filter(a => a.id !== args.id),
  });
}

/**
 * Idempotent Training bridge: upserts one summary WorkoutActivity (`id: 'training_' + sessionId`)
 * on `args.date`, removing any stale copy on `args.previousDate` if a backdated session moved dates.
 */
export function upsertTrainingActivity(
  logs: DailyLogs,
  args: {
    sessionId: string;
    date: string;
    previousDate?: string;
    name: string;
    durationMinutes: number;
    caloriesBurned: number;
    loggedAt: string;
  }
): DailyLogs {
  const activityId = `training_${args.sessionId}`;
  let next = logs;
  if (args.previousDate && args.previousDate !== args.date) {
    next = removeWorkout(next, { date: args.previousDate, id: activityId });
  }
  const dest = next[args.date] || emptyDailyLog(args.date);
  const entry: WorkoutActivity = {
    id: activityId,
    name: args.name,
    durationMinutes: Math.max(1, Math.round(args.durationMinutes)),
    caloriesBurned: Math.max(0, Math.round(args.caloriesBurned)),
    loggedAt: args.loggedAt,
  };
  const filtered = (dest.activities || []).filter(a => a.id !== activityId);
  return withLog(next, args.date, { ...dest, activities: [...filtered, entry] });
}

export function removeTrainingActivity(
  logs: DailyLogs,
  args: { sessionId: string; date: string }
): DailyLogs {
  return removeWorkout(logs, { date: args.date, id: `training_${args.sessionId}` });
}

/** Adds (or, if negative, takes away) manually entered steps. */
export function addSteps(
  logs: DailyLogs,
  args: { date: string; count: number; now?: Date },
  today: string
): DailyLogs {
  const { count, now = new Date() } = args;
  const date = clampToToday(args.date, today);
  const existing = logs[date] || emptyDailyLog(date);
  // Manual steps live in one 'manual' entry so a Health Connect sync can keep them
  const entries = existing.stepEntries || [];
  const prevManual = entries.find(e => e.source === 'manual')?.steps ?? 0;
  const manualSteps = Math.max(0, prevManual + count);
  const steps = Math.max(0, existing.steps + manualSteps - prevManual);
  const m = calculateStepMetrics(manualSteps);
  const manual: StepLogEntry[] =
    manualSteps > 0
      ? [
          {
            id: `manual_${date}`,
            steps: manualSteps,
            durationMinutes: m.durationMinutes,
            caloriesBurned: m.calories,
            distanceKm: m.distanceKm,
            loggedAt: now.toISOString(),
            source: 'manual',
          },
        ]
      : [];
  return withLog(logs, date, {
    ...existing,
    steps,
    stepEntries: [...manual, ...entries.filter(e => e.source !== 'manual')],
  });
}

export function removeStepEntry(logs: DailyLogs, args: { date: string; id: string }): DailyLogs {
  const existing = logs[args.date];
  if (!existing) return logs;
  let entries = existing.stepEntries || [];
  // A day with a total but no entries shows derived sessions (synth_<date>_<n>): deleting one
  // stores the others, so the delete is real and survives the next render
  if (entries.length === 0 && existing.steps > 0 && isSyntheticStepId(args.id, args.date)) {
    entries = synthesizeSessionsFromTotal(existing.steps, args.date);
  }
  const removed = entries.find(e => e.id === args.id);
  return withLog(logs, args.date, {
    ...existing,
    steps: Math.max(0, existing.steps - (removed ? removed.steps : 0)),
    stepEntries: entries.filter(e => e.id !== args.id),
  });
}

export interface DailyStepsUpdate {
  dateStr: string;
  steps: number;
  records?: unknown[];
}

/** Health Connect totals per day. It owns the synced part; manual entries are kept on top. */
export function batchUpdateDailySteps(logs: DailyLogs, updates: DailyStepsUpdate[]): DailyLogs {
  if (!updates || updates.length === 0) return logs;
  const next = { ...logs };
  for (const { dateStr, steps, records } of updates) {
    if (!dateStr) continue;
    const existing = next[dateStr] || emptyDailyLog(dateStr);
    const manual = (existing.stepEntries || []).filter(e => e.source === 'manual');
    const manualSteps = manual.reduce((sum, e) => sum + e.steps, 0);
    let synced = (existing.stepEntries || []).filter(e => e.source !== 'manual');
    if (records && records.length > 0) {
      synced = mapHealthConnectRecordsToStepEntries(records as any[]);
    } else if (steps > 0 && synced.length === 0) {
      synced = synthesizeSessionsFromTotal(steps, dateStr);
    }
    next[dateStr] = {
      ...existing,
      steps: steps + manualSteps,
      stepEntries: [...manual, ...synced],
    };
  }
  return next;
}

/**
 * Id of the row the UI shows for a day that has a `weightKg` but no `weightEntries` (data from
 * before entries existed). It is not stored; deleting it clears the day's weight.
 */
export const legacyWeightEntryId = (date: string): string => `weight_${date}`;

/** The newest weigh-in overall: the latest date whose `weightKg` is positive. */
export function latestWeighIn(logs: DailyLogs): { date: string; weightKg: number } | null {
  let best: string | null = null;
  for (const d of Object.keys(logs)) {
    const w = logs[d]?.weightKg;
    if (typeof w === 'number' && w > 0 && (best === null || d > best)) best = d;
  }
  return best === null ? null : { date: best, weightKg: logs[best]!.weightKg! };
}

export interface LogWeightArgs {
  weightKg: number;
  date: string;
  note?: string;
  /** ISO time of the weigh-in; defaults to now (today) or 08:00 local (past days) */
  loggedAt?: string;
  /** Pass the id of a deleted entry to restore it (Undo); replaces any entry with that id */
  id?: string;
  now?: Date;
}

export function logWeight(logs: DailyLogs, args: LogWeightArgs, today: string): DailyLogs {
  const { note, now = new Date() } = args;
  const date = clampToToday(args.date, today);

  let defaultLoggedAt: string;
  let defaultStamp: number;
  if (date === today) {
    defaultLoggedAt = now.toISOString();
    defaultStamp = now.getTime();
  } else {
    const [y, m, d] = date.split('-').map(Number);
    const morning = new Date(y, m - 1, d, 8, 0, 0);
    defaultLoggedAt = morning.toISOString();
    defaultStamp = morning.getTime();
  }
  const loggedAt = args.loggedAt || defaultLoggedAt;
  const stamp = args.loggedAt ? new Date(args.loggedAt).getTime() : defaultStamp;
  const id = args.id || `weight_${stamp}_${randomSuffix(4)}`;

  const entry: WeightLogEntry = {
    id,
    weightKg: Math.round(args.weightKg * 100) / 100,
    loggedAt,
    note,
  };
  const existing = logs[date] || emptyDailyLog(date);
  const others = existing.weightEntries ? existing.weightEntries.filter(e => e.id !== id) : [];
  const entries = [entry, ...others].sort(byNewest);
  return withLog(logs, date, {
    ...existing,
    weightKg: entries[0].weightKg,
    weightEntries: entries,
  });
}

export function deleteWeightEntry(logs: DailyLogs, args: { date: string; id: string }): DailyLogs {
  const { date, id } = args;
  const existing = logs[date];
  if (!existing) return logs;

  if (!existing.weightEntries) {
    // Legacy day (weightKg without entries): its one visible row has the synthetic id
    if (id === legacyWeightEntryId(date) && typeof existing.weightKg === 'number') {
      return withLog(logs, date, { ...existing, weightKg: undefined, weightEntries: [] });
    }
    return logs;
  }
  const remaining = existing.weightEntries.filter(e => e.id !== id);
  return withLog(logs, date, {
    ...existing,
    weightKg: remaining.length > 0 ? remaining[0].weightKg : undefined,
    weightEntries: remaining,
  });
}

/** Edits an entry; `newDate` moves it to another day. */
export function updateWeightEntry(
  logs: DailyLogs,
  args: { date: string; id: string; updates: Partial<WeightLogEntry>; newDate?: string }
): DailyLogs {
  const { date, id, updates } = args;
  const destDate = args.newDate || date;
  const existing = logs[date];
  if (!existing) return logs;
  // A legacy day (weightKg without entries) has one visible row with the synthetic id: editing
  // it turns it into a real entry that keeps that id
  const isLegacyRow =
    !existing.weightEntries?.length &&
    id === legacyWeightEntryId(date) &&
    typeof existing.weightKg === 'number';
  const dayEntries: WeightLogEntry[] = isLegacyRow
    ? [
        {
          id,
          weightKg: existing.weightKg as number,
          loggedAt: new Date(`${date}T08:00:00`).toISOString(),
        },
      ]
    : (existing.weightEntries ?? []);
  const found = dayEntries.find(e => e.id === id);
  if (!found) return logs;
  const updated: WeightLogEntry = { ...found, ...updates };
  const next = { ...logs };

  if (destDate !== date) {
    const remaining = dayEntries.filter(e => e.id !== id);
    next[date] = {
      ...existing,
      weightKg: remaining.length > 0 ? remaining[0].weightKg : undefined,
      weightEntries: remaining,
    };
    const dest = logs[destDate] || emptyDailyLog(destDate);
    const merged = [updated, ...(dest.weightEntries || []).filter(e => e.id !== id)].sort(byNewest);
    next[destDate] = { ...dest, weightKg: merged[0].weightKg, weightEntries: merged };
  } else {
    const entries = dayEntries.map(e => (e.id === id ? updated : e)).sort(byNewest);
    next[date] = {
      ...existing,
      weightKg: entries.length > 0 ? entries[0].weightKg : existing.weightKg,
      weightEntries: entries,
    };
  }
  return next;
}

/**
 * The goal fields a weight edit moves, given the logs AFTER the edit. `currentWeightKg` follows
 * the newest weigh-in; logging the first-ever weight also seeds `startWeightKg`. Returns null
 * when the goals stay as they are.
 */
export function goalsAfterWeightEdit(
  goals: UserGoals,
  logsAfter: DailyLogs,
  edit: { kind: 'log'; date: string } | { kind: 'delete' } | { kind: 'update' }
): UserGoals | null {
  const latest = latestWeighIn(logsAfter);
  switch (edit.kind) {
    case 'log':
      if (!latest || latest.date !== edit.date) return null;
      return {
        ...goals,
        currentWeightKg: latest.weightKg,
        startWeightKg: goals.startWeightKg ? goals.startWeightKg : latest.weightKg,
      };
    case 'delete':
      // With nothing left, fall back so currentWeightKg never stays on a deleted entry
      return {
        ...goals,
        currentWeightKg: latest
          ? latest.weightKg
          : goals.startWeightKg || BIOMETRIC_DEFAULTS.currentWeightKg,
      };
    case 'update':
      return latest ? { ...goals, currentWeightKg: latest.weightKg } : null;
  }
}
