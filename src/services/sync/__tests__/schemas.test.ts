import fs from 'fs';
import path from 'path';
import type { DailyLog, FoodItem, UserGoals } from '@/types';
import {
  cleanDailyLog,
  dailyLogToFirestore,
  userGoalsToFirestore,
  userGoalsFromFirestore,
  registerProfileToFirestore,
  customFoodToFirestore,
  customFoodFromFirestore,
  chatRecentToFirestore,
  chatSummaryToFirestore,
} from '../schemas';
import { canSync, isSyncableUid } from '../canSync';

// --- The rules file is the source of truth for which keys a doc may carry ---

const rulesText = fs.readFileSync(path.join(__dirname, '../../../../firestore.rules'), 'utf8');

/** The `keys().hasOnly([...])` list inside `function <name>(...) { ... }`. */
function allowedKeys(validator: string): string[] {
  const start = rulesText.indexOf(`function ${validator}(`);
  if (start < 0) throw new Error(`validator ${validator} not found in firestore.rules`);
  const m = /keys\(\)\.hasOnly\(\[([\s\S]*?)\]\)/.exec(rulesText.slice(start));
  if (!m) throw new Error(`no hasOnly list in ${validator}`);
  return [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]);
}

const expectKeysAllowed = (payload: Record<string, unknown>, validator: string) => {
  const allowed = allowedKeys(validator);
  expect(allowed.length).toBeGreaterThan(0);
  expect(Object.keys(payload).filter(k => !allowed.includes(k))).toEqual([]);
};

const goals = {
  name: 'A',
  currentWeightKg: 70,
  startWeightKg: 75,
  heightCm: 170,
  weightUnit: 'kg',
} as unknown as UserGoals;

const fullLog: DailyLog = {
  date: '2026-01-02',
  meals: [],
  waterMl: 10,
  steps: 5,
  activities: [],
  waterEntries: [],
  weightKg: 70,
  weightEntries: [],
  stepEntries: [],
};

const food = {
  id: 'custom_1',
  name: 'Oats',
  category: 'snacks',
  categoryLabel: 'Custom',
  servingUnit: 'g',
  defaultServingSize: 40,
  calories: 150,
  carbs: 27,
  protein: 5,
  fat: 3,
  fiber: 4,
  icon: 'x',
  imageUrl: 'https://example.com/a.png',
  isCustom: true,
} as FoodItem;

describe('toFirestore payloads stay inside the firestore.rules allowlists', () => {
  it('dailyLogs doc (all optional fields present, and weight cleared)', () => {
    expectKeysAllowed(dailyLogToFirestore(fullLog, fullLog.date), 'isValidDailyLogDoc');
    expectKeysAllowed(
      dailyLogToFirestore({ ...fullLog, weightKg: undefined }, fullLog.date),
      'isValidDailyLogDoc'
    );
    expectKeysAllowed(
      dailyLogToFirestore({ date: 'd', meals: [], waterMl: 0, steps: 0, activities: [] }, 'd'),
      'isValidDailyLogDoc'
    );
  });

  it('user root: goals write and register profile', () => {
    expectKeysAllowed(userGoalsToFirestore(goals), 'isValidUserDoc');
    expectKeysAllowed(
      registerProfileToFirestore({
        id: 'u',
        name: 'n',
        email: 'a@b.co',
        age: 30,
        weight: 70,
        weightUnit: 'kg',
        goal: 'lose',
        gender: 'male',
        heightCm: 170,
        startWeightKg: 75,
        goals,
      }),
      'isValidUserDoc'
    );
  });

  it('custom food doc', () => {
    expectKeysAllowed(customFoodToFirestore(food), 'isValidCustomFoodDoc');
  });

  it('chat docs', () => {
    expectKeysAllowed(chatRecentToFirestore([{ id: 1 }]), 'isValidRecentChatDoc');
    expectKeysAllowed(
      chatSummaryToFirestore({ text: 't', lastSummarizedIndex: 1, updatedAt: 'x' }),
      'isValidChatSummaryDoc'
    );
  });

  it('the checker itself fails on a key the rules do not list', () => {
    expect(() => expectKeysAllowed({ date: 'd', surprise: 1 }, 'isValidDailyLogDoc')).toThrow();
  });
});

describe('dailyLogToFirestore', () => {
  it('strips undefined and clamps negatives', () => {
    const out = dailyLogToFirestore(
      { ...fullLog, waterMl: -5, weightKg: undefined, weightEntries: [{ id: 'w' } as any] },
      fullLog.date
    );
    expect(out.waterMl).toBe(0);
    expect('weightKg' in out).toBe(false);
  });

  it('writes deleteField() for weightKg once every weigh-in is gone', () => {
    const out = dailyLogToFirestore({ ...fullLog, weightKg: undefined }, fullLog.date);
    expect(out.weightKg).toEqual({ _delete: true });
  });

  it('can skip the weight clear for re-saves of cloud content', () => {
    const out = dailyLogToFirestore({ ...fullLog, weightKg: undefined }, fullLog.date, {
      clearMissingWeight: false,
    });
    expect('weightKg' in out).toBe(false);
  });

  it('a day that never had a weigh-in list does not clear anything', () => {
    const out = dailyLogToFirestore(
      { date: 'd', meals: [], waterMl: 0, steps: 0, activities: [] },
      'd'
    );
    expect('weightKg' in out).toBe(false);
  });
});

describe('user and food shapes', () => {
  it('goals write includes only in-range flat profile fields', () => {
    const out = userGoalsToFirestore({ ...goals, currentWeightKg: 5, heightCm: 170 }, 'now');
    expect(out.weight).toBeUndefined();
    expect(out.heightCm).toBe(170);
    expect(out.updatedAt).toBe('now');
  });

  it('userGoalsFromFirestore needs a goals map and falls back to flat fields', () => {
    const fb = { startWeightKg: 1, currentWeightKg: 2, heightCm: 3 };
    expect(userGoalsFromFirestore({}, goals, fb)).toBeNull();
    const out = userGoalsFromFirestore({ goals: {}, weight: 66, age: 30 }, goals, fb)!;
    expect(out.currentWeightKg).toBe(66);
    expect(out.age).toBe(30);
  });

  it('custom food round-trips through the cloud mapping', () => {
    const back = customFoodFromFirestore(customFoodToFirestore(food), 'doc');
    expect(back).toMatchObject({ id: 'custom_1', name: 'Oats', calories: 150, isCustom: true });
  });
});

describe('canSync', () => {
  it('needs a Firebase session and a real (non-guest, non-demo) user', () => {
    expect(canSync({ id: 'u1' }, 'u1')).toBe(true);
    expect(canSync({ id: 'u1' }, null)).toBe(false);
    expect(canSync({ id: 'g', isGuest: true }, 'g')).toBe(false);
    expect(canSync({ id: 'demo_1' }, 'demo_1')).toBe(false);
    expect(canSync(null, 'u1')).toBe(true);
    expect(canSync(null, undefined)).toBe(false);
  });

  it('isSyncableUid rejects guest, demo and empty', () => {
    expect(isSyncableUid('u1')).toBe(true);
    expect(isSyncableUid('guest')).toBe(false);
    expect(isSyncableUid('demo_x')).toBe(false);
    expect(isSyncableUid(undefined)).toBe(false);
  });
});

describe('cleanDailyLog', () => {
  test('returns an empty log for null/undefined input', () => {
    expect(cleanDailyLog(undefined)).toEqual({
      date: '',
      meals: [],
      waterMl: 0,
      steps: 0,
      activities: [],
    });
  });

  test('strips sample meals and the demo activity', () => {
    const log: DailyLog = {
      date: '2026-09-23',
      waterMl: 1250,
      steps: 4620,
      meals: [
        {
          id: 'sample_1',
          name: 'Idli',
          mealType: 'breakfast',
          foodId: 'f',
          servingUnit: 's',
          quantity: 1,
          calories: 1,
          carbs: 1,
          protein: 1,
          fat: 1,
          fiber: 1,
          loggedAt: '',
        },
        {
          id: 'meal_keep',
          name: 'Real',
          mealType: 'lunch',
          foodId: 'f',
          servingUnit: 's',
          quantity: 1,
          calories: 1,
          carbs: 1,
          protein: 1,
          fat: 1,
          fiber: 1,
          loggedAt: '',
        },
      ],
      activities: [
        { id: 'act_1', name: 'Walk', durationMinutes: 25, caloriesBurned: 120, loggedAt: '' },
        { id: 'act_keep', name: 'Run', durationMinutes: 10, caloriesBurned: 50, loggedAt: '' },
      ],
    };
    const cleaned = cleanDailyLog(log);
    expect(cleaned.meals.map(m => m.id)).toEqual(['meal_keep']);
    expect(cleaned.activities.map(a => a.id)).toEqual(['act_keep']);
    expect(cleaned.waterMl).toBe(0);
    expect(cleaned.steps).toBe(0);
  });

  test('preserves legitimate water and step values', () => {
    const cleaned = cleanDailyLog({
      date: 'x',
      meals: [],
      waterMl: 750,
      steps: 8000,
      activities: [],
    });
    expect(cleaned.waterMl).toBe(750);
    expect(cleaned.steps).toBe(8000);
  });
});
