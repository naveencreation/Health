/**
 * One toFirestore / fromFirestore pair per synced shape. These are the only places that decide
 * which keys reach Firestore; every key must be in the matching `hasOnly([...])` list of
 * firestore.rules (schemas.test.ts parses the rules and checks this).
 * Payloads go through sanitizeForFirestore because Firestore rejects `undefined`.
 */
import { deleteField } from 'firebase/firestore';
import type { DailyLog, FoodItem, UserGoals } from '@/types';
import { HealthSyncService } from './healthSyncService';

export const sanitizeForFirestore = <T>(data: T): T => HealthSyncService.sanitizeForFirestore(data);

/**
 * Purges developer sample data (Idli, Sambar, fake 1,250 ml / 4,620 steps) from a DailyLog so
 * real users never see it. Also fills the optional arrays, so the result is the in-app shape.
 */
export const cleanDailyLog = (log?: DailyLog): DailyLog => {
  if (!log) {
    return { date: '', meals: [], waterMl: 0, steps: 0, activities: [] };
  }
  const cleanMeals = (log.meals || []).filter(
    m =>
      !m.id.startsWith('sample_') &&
      m.id !== 'sample_1' &&
      m.id !== 'sample_2' &&
      m.id !== 'sample_3' &&
      m.id !== 'sample_4' &&
      m.id !== 'sample_5' &&
      m.id !== 'sample_6'
  );
  const cleanActivities = (log.activities || []).filter(a => a.id !== 'act_1');
  const isMockLog =
    (log.activities || []).some(a => a.id === 'act_1') ||
    (log.meals || []).some(m => m.id.startsWith('sample_'));
  const cleanWater = isMockLog && log.waterMl === 1250 ? 0 : log.waterMl || 0;
  const cleanSteps = isMockLog && log.steps === 4620 ? 0 : log.steps || 0;
  return {
    ...log,
    meals: cleanMeals,
    activities: cleanActivities,
    waterMl: cleanWater,
    steps: cleanSteps,
    waterEntries: log.waterEntries || [],
    weightKg: log.weightKg,
    weightEntries: log.weightEntries || [],
    stepEntries: log.stepEntries || [],
  };
};

/** True for a cloud doc that still carries the legacy sample data. */
export const isMockDailyLog = (raw: Partial<DailyLog>): boolean =>
  (raw.activities || []).some(a => a.id === 'act_1') ||
  (raw.meals || []).some(m => m.id.startsWith('sample_'));

/** A cloud dailyLogs doc as the in-app log (sample data removed, optional arrays filled). */
export const dailyLogFromFirestore = (raw: unknown): DailyLog => cleanDailyLog(raw as DailyLog);

/**
 * The write payload for one day. With `merge: true`, a weightKg that is simply absent would
 * leave the cloud value in place and revive it at the next hydration, so a day whose weigh-ins
 * are all gone writes `deleteField()` for weightKg. (`clearMissingWeight: false` skips this for
 * writes that only re-save existing cloud content.) Every other optional field is a list, and a
 * cleared list is written as `[]`, which overwrites.
 */
export function dailyLogToFirestore(
  log: DailyLog,
  date: string,
  opts: { clearMissingWeight?: boolean } = {}
): Record<string, unknown> {
  const payload: Record<string, unknown> = sanitizeForFirestore({
    date,
    waterMl: typeof log.waterMl === 'number' ? Math.max(0, log.waterMl) : 0,
    steps: typeof log.steps === 'number' ? Math.max(0, log.steps) : 0,
    meals: Array.isArray(log.meals) ? log.meals : [],
    activities: Array.isArray(log.activities) ? log.activities : [],
    ...(Array.isArray(log.waterEntries) ? { waterEntries: log.waterEntries } : {}),
    ...(typeof log.weightKg === 'number' ? { weightKg: log.weightKg } : {}),
    ...(Array.isArray(log.weightEntries) ? { weightEntries: log.weightEntries } : {}),
    ...(Array.isArray(log.stepEntries) ? { stepEntries: log.stepEntries } : {}),
  });
  const clearsWeight =
    typeof log.weightKg !== 'number' &&
    Array.isArray(log.weightEntries) &&
    log.weightEntries.length === 0;
  if (clearsWeight && opts.clearMissingWeight !== false) payload.weightKg = deleteField();
  return payload;
}

const inRange = (n: unknown, min: number, max: number): n is number =>
  typeof n === 'number' && n >= min && n <= max;

/** The goals write: the goals map plus the flat profile fields the rules range-check. */
export function userGoalsToFirestore(
  goals: UserGoals,
  nowIso: string = new Date().toISOString()
): Record<string, unknown> {
  const out: Record<string, unknown> = { updatedAt: nowIso, goals };
  if (inRange(goals.currentWeightKg, 10, 500)) out.weight = goals.currentWeightKg;
  if (goals.weightUnit === 'kg' || goals.weightUnit === 'lbs') out.weightUnit = goals.weightUnit;
  if (inRange(goals.startWeightKg, 10, 500)) out.startWeightKg = goals.startWeightKg;
  if (inRange(goals.heightCm, 50, 300)) out.heightCm = goals.heightCm;
  return sanitizeForFirestore(out);
}

/**
 * The goals held by a cloud user doc, with the flat profile fields as fallbacks (older docs
 * kept them there). Null when the doc has no `goals` map.
 */
export function userGoalsFromFirestore(
  data: Record<string, any> | undefined,
  defaults: UserGoals,
  fallbacks: { startWeightKg?: number; currentWeightKg?: number; heightCm?: number }
): UserGoals | null {
  if (!data?.goals) return null;
  return {
    ...defaults,
    ...data.goals,
    age: data.goals?.age ?? data.age,
    gender: data.goals?.gender ?? data.gender,
    goal: data.goals?.goal ?? data.goal,
    weightUnit: data.goals?.weightUnit ?? data.weightUnit ?? 'kg',
    startWeightKg:
      data.goals?.startWeightKg ?? data.startWeightKg ?? data.weight ?? fallbacks.startWeightKg,
    currentWeightKg: data.goals?.currentWeightKg ?? data.weight ?? fallbacks.currentWeightKg,
    heightCm: data.goals?.heightCm ?? data.heightCm ?? fallbacks.heightCm,
  };
}

/** The full profile document written when an account is registered. */
export function registerProfileToFirestore(p: {
  id: string;
  name: string;
  email: string;
  age?: number;
  weight?: number;
  weightUnit?: string;
  goal?: string;
  gender?: string;
  heightCm?: number;
  startWeightKg?: number;
  goals: UserGoals;
  nowIso?: string;
}): Record<string, unknown> {
  const nowIso = p.nowIso ?? new Date().toISOString();
  return sanitizeForFirestore({
    id: p.id,
    name: p.name,
    email: p.email,
    age: p.age,
    weight: p.weight,
    weightUnit: p.weightUnit,
    goal: p.goal,
    gender: p.gender,
    heightCm: p.heightCm,
    startWeightKg: p.startWeightKg,
    goals: sanitizeForFirestore(p.goals),
    createdAt: nowIso,
    updatedAt: nowIso,
  });
}

export function customFoodToFirestore(food: FoodItem): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: food.id,
    name: food.name,
    calories: food.calories,
    carbs: food.carbs,
    protein: food.protein,
    fat: food.fat,
    fiber: food.fiber,
    isCustom: true,
    category: food.category || 'snacks',
    categoryLabel: food.categoryLabel || 'Custom',
    defaultServingSize: food.defaultServingSize || 1,
    servingUnit: food.servingUnit || 'serving',
  };
  if (food.icon && typeof food.icon === 'string') payload.icon = food.icon.slice(0, 30);
  if (food.imageUrl && typeof food.imageUrl === 'string' && food.imageUrl.length <= 2000) {
    payload.imageUrl = food.imageUrl;
  }
  return sanitizeForFirestore(payload);
}

export function customFoodFromFirestore(raw: Record<string, any>, docId: string): FoodItem {
  return {
    id: typeof raw.id === 'string' && raw.id.length > 0 ? raw.id : docId,
    name:
      typeof raw.name === 'string' && raw.name.trim().length > 0 ? raw.name.trim() : 'Unnamed Food',
    category: raw.category || 'snacks',
    categoryLabel: raw.categoryLabel || 'Custom Food',
    servingUnit: typeof raw.servingUnit === 'string' ? raw.servingUnit : 'serving',
    defaultServingSize:
      typeof raw.defaultServingSize === 'number' ? Math.max(1, raw.defaultServingSize) : 1,
    calories: Math.max(0, Math.round(Number(raw.calories) || 0)),
    carbs: Math.max(0, Math.round((Number(raw.carbs) || 0) * 10) / 10),
    protein: Math.max(0, Math.round((Number(raw.protein) || 0) * 10) / 10),
    fat: Math.max(0, Math.round((Number(raw.fat) || 0) * 10) / 10),
    fiber: Math.max(0, Math.round((Number(raw.fiber) || 0) * 10) / 10),
    icon: typeof raw.icon === 'string' ? raw.icon : '🍽️',
    imageUrl: typeof raw.imageUrl === 'string' ? raw.imageUrl : undefined,
    isCustom: true,
  };
}

/** Card states carry optional fields, so the messages are sanitized. */
export function chatRecentToFirestore(
  messages: unknown[],
  nowIso: string = new Date().toISOString()
): Record<string, unknown> {
  return { messages: sanitizeForFirestore(messages), updatedAt: nowIso };
}

export function chatSummaryToFirestore(summary: {
  text: string;
  lastSummarizedIndex: number;
  updatedAt: string;
}): Record<string, unknown> {
  return sanitizeForFirestore({
    text: summary.text,
    lastSummarizedIndex: summary.lastSummarizedIndex,
    updatedAt: summary.updatedAt,
  });
}
