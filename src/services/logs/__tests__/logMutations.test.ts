import type { DailyLog, FoodItem, UserGoals } from '@/types';
import { BIOMETRIC_DEFAULTS } from '@/constants/biometricDefaults';
import {
  addMeal,
  addSteps,
  addWater,
  addWorkout,
  batchUpdateDailySteps,
  buildMealItem,
  clampToToday,
  deleteWeightEntry,
  emptyDailyLog,
  goalsAfterWeightEdit,
  latestWeighIn,
  legacyWeightEntryId,
  logWeight,
  removeMeal,
  removeStepEntry,
  removeWaterEntry,
  removeWorkout,
  resetWater,
  updateMealQuantity,
  updateWaterEntry,
  updateWeightEntry,
  updateWorkout,
  waterTotalRowId,
  WATER_BALANCE_ID,
} from '../logMutations';
import { synthesizeSessionsFromTotal } from '@/services/domain/stepSessions';

const TODAY = '2026-06-10';
const PAST = '2026-06-05';
const FUTURE = '2026-06-20';
const NOW = new Date('2026-06-10T09:30:00');

const food = {
  id: 'f1',
  name: 'Rice',
  category: 'rice',
  categoryLabel: 'Grains',
  servingUnit: 'bowl',
  defaultServingSize: 1,
  calories: 200,
  carbs: 44.4,
  protein: 4.2,
  fat: 0.5,
  fiber: 1.1,
  icon: 'x',
} as FoodItem;

describe('clampToToday / emptyDailyLog', () => {
  test('clamps only future dates', () => {
    expect(clampToToday(FUTURE, TODAY)).toBe(TODAY);
    expect(clampToToday(PAST, TODAY)).toBe(PAST);
    expect(clampToToday(TODAY, TODAY)).toBe(TODAY);
  });

  test('empty log shape', () => {
    expect(emptyDailyLog(PAST)).toEqual({
      date: PAST,
      meals: [],
      waterMl: 0,
      steps: 0,
      activities: [],
    });
  });
});

describe('meals', () => {
  test('buildMealItem scales nutrition and uses the caller id', () => {
    const item = buildMealItem(
      { mealType: 'lunch', food, quantity: 2, date: TODAY, id: 'meal_photo_1', now: NOW },
      TODAY
    );
    expect(item.id).toBe('meal_photo_1');
    expect(item.calories).toBe(400);
    expect(item.carbs).toBe(88.8);
    expect(item.baseNutrition?.calories).toBe(200);
    expect(item.loggedAt).toBe(NOW.toISOString());
  });

  test('without a caller id one is generated', () => {
    const a = buildMealItem({ mealType: 'lunch', food, quantity: 1, date: TODAY, now: NOW }, TODAY);
    expect(a.id).toMatch(/^meal_\d+_[a-z0-9]+$/);
  });

  test('past-day meals are stamped at local noon', () => {
    const item = buildMealItem({ mealType: 'lunch', food, quantity: 1, date: PAST }, TODAY);
    expect(item.loggedAt).toBe(new Date(`${PAST}T12:00:00`).toISOString());
  });

  test('addMeal clamps a future date to today', () => {
    const item = buildMealItem({ mealType: 'lunch', food, quantity: 1, date: TODAY }, TODAY);
    const next = addMeal({}, { date: FUTURE, item }, TODAY);
    expect(next[TODAY].meals).toEqual([item]);
    expect(next[FUTURE]).toBeUndefined();
  });

  test('removeMeal drops by id and is a no-op for a missing day', () => {
    const item = buildMealItem(
      { mealType: 'lunch', food, quantity: 1, date: TODAY, id: 'm1' },
      TODAY
    );
    const logs = addMeal({}, { date: TODAY, item }, TODAY);
    expect(removeMeal(logs, { date: TODAY, id: 'm1' }, TODAY)[TODAY].meals).toEqual([]);
    expect(removeMeal(logs, { date: PAST, id: 'm1' }, TODAY)).toBe(logs);
  });

  test('updateMealQuantity rescales from baseNutrition, then catalog, then derived values', () => {
    const withBase = buildMealItem(
      { mealType: 'lunch', food, quantity: 1, date: TODAY, id: 'a' },
      TODAY
    );
    const { baseNutrition: _unused, ...legacy } = withBase;
    const logs = {
      [TODAY]: {
        ...emptyDailyLog(TODAY),
        meals: [withBase, { ...legacy, id: 'b' }, { ...legacy, id: 'c', foodId: 'unknown' }],
      },
    };
    const next = updateMealQuantity(logs, { date: TODAY, id: 'a', quantity: 3 }, TODAY);
    expect(next[TODAY].meals[0]).toMatchObject({ quantity: 3, calories: 600, carbs: 133.2 });

    const viaCatalog = updateMealQuantity(
      logs,
      { date: TODAY, id: 'b', quantity: 2, findFood: id => (id === 'f1' ? food : undefined) },
      TODAY
    );
    expect(viaCatalog[TODAY].meals[1].calories).toBe(400);

    const derived = updateMealQuantity(logs, { date: TODAY, id: 'c', quantity: 4 }, TODAY);
    expect(derived[TODAY].meals[2].calories).toBe(800);
  });
});

describe('water', () => {
  test('adds an entry newest first and sums the day', () => {
    let logs = addWater({}, { ml: 250, date: TODAY, now: NOW, id: 'w1' }, TODAY);
    logs = addWater(logs, { ml: 500, beverageType: 'tea', date: TODAY, now: NOW, id: 'w2' }, TODAY);
    expect(logs[TODAY].waterMl).toBe(750);
    expect(logs[TODAY].waterEntries?.map(e => e.id)).toEqual(['w2', 'w1']);
  });

  test('clamps a future date', () => {
    const logs = addWater({}, { ml: 250, date: FUTURE, now: NOW }, TODAY);
    expect(Object.keys(logs)).toEqual([TODAY]);
  });

  test('negative amounts consume matching entries and never go below zero', () => {
    let logs = addWater({}, { ml: 250, date: TODAY, now: NOW, id: 'w1' }, TODAY);
    logs = addWater(logs, { ml: 300, date: TODAY, now: NOW, id: 'w2' }, TODAY);
    logs = addWater(logs, { ml: -400, date: TODAY }, TODAY);
    expect(logs[TODAY].waterMl).toBe(150);
    expect(logs[TODAY].waterEntries).toEqual([
      expect.objectContaining({ id: 'w1', amountMl: 150 }),
    ]);
    logs = addWater(logs, { ml: -1000, date: TODAY }, TODAY);
    expect(logs[TODAY].waterMl).toBe(0);
    expect(logs[TODAY].waterEntries).toEqual([]);
  });

  test('restoring water preserves identity and time without duplicating an entry', () => {
    const original = addWater(
      {},
      { date: TODAY, ml: 250, id: 'drink_1', loggedAt: '2026-11-10T08:00:00.000Z' },
      TODAY
    );
    const deleted = removeWaterEntry(original, { date: TODAY, id: 'drink_1' });
    const restored = addWater(
      deleted,
      { date: TODAY, ml: 250, id: 'drink_1', loggedAt: '2026-11-10T08:00:00.000Z' },
      TODAY
    );
    expect(restored[TODAY].waterEntries?.[0]).toMatchObject({
      id: 'drink_1',
      loggedAt: '2026-11-10T08:00:00.000Z',
    });
    expect(addWater(restored, { date: TODAY, ml: 250, id: 'drink_1' }, TODAY)[TODAY].waterMl).toBe(
      250
    );
  });

  test('removeWaterEntry does not clamp, and the day-total row clears the day', () => {
    const logs = addWater({}, { ml: 250, date: TODAY, now: NOW, id: 'w1' }, TODAY);
    expect(removeWaterEntry(logs, { date: TODAY, id: 'w1' })[TODAY].waterMl).toBe(0);
    expect(removeWaterEntry(logs, { date: FUTURE, id: 'w1' })).toBe(logs);
    expect(
      removeWaterEntry(logs, { date: TODAY, id: waterTotalRowId(TODAY) })[TODAY]
    ).toMatchObject({
      waterMl: 0,
      waterEntries: [],
    });
  });

  test('the balance row covers water the entries do not: remove keeps the entries', () => {
    const base: Record<string, DailyLog> = {
      [TODAY]: {
        ...emptyDailyLog(TODAY),
        waterMl: 1000,
        waterEntries: [
          { id: 'w1', amountMl: 250, beverageType: 'water', loggedAt: NOW.toISOString() },
        ],
      },
    };
    const removed = removeWaterEntry(base, { date: TODAY, id: WATER_BALANCE_ID });
    expect(removed[TODAY].waterMl).toBe(250);
    expect(removed[TODAY].waterEntries).toHaveLength(1);
  });

  test('editing the balance row turns it into a real entry beside the others', () => {
    const base: Record<string, DailyLog> = {
      [TODAY]: {
        ...emptyDailyLog(TODAY),
        waterMl: 1000,
        waterEntries: [
          { id: 'w1', amountMl: 250, beverageType: 'water', loggedAt: NOW.toISOString() },
        ],
      },
    };
    const next = updateWaterEntry(base, {
      date: TODAY,
      id: WATER_BALANCE_ID,
      updates: { amountMl: 500, beverageType: 'tea' },
      now: NOW,
    });
    expect(next[TODAY].waterMl).toBe(750);
    expect(next[TODAY].waterEntries).toHaveLength(2);
    expect(next[TODAY].waterEntries?.[1]).toMatchObject({ amountMl: 500, beverageType: 'tea' });
  });

  test('updateWaterEntry applies only the delta', () => {
    const base: Record<string, DailyLog> = {
      [TODAY]: {
        ...emptyDailyLog(TODAY),
        waterMl: 1000,
        waterEntries: [
          { id: 'w1', amountMl: 250, beverageType: 'water', loggedAt: NOW.toISOString() },
        ],
      },
    };
    const next = updateWaterEntry(base, { date: TODAY, id: 'w1', updates: { amountMl: 400 } });
    expect(next[TODAY].waterMl).toBe(1150);
  });

  test('updateWaterEntry on the legacy total makes it one real entry', () => {
    const base = { [TODAY]: { ...emptyDailyLog(TODAY), waterMl: 900 } };
    const next = updateWaterEntry(base, {
      date: TODAY,
      id: waterTotalRowId(TODAY),
      updates: {},
      now: NOW,
    });
    expect(next[TODAY].waterMl).toBe(900);
    expect(next[TODAY].waterEntries).toHaveLength(1);
  });

  test('resetWater zeroes the day', () => {
    const logs = addWater({}, { ml: 250, date: TODAY, now: NOW }, TODAY);
    expect(resetWater(logs, { date: TODAY })[TODAY]).toMatchObject({
      waterMl: 0,
      waterEntries: [],
    });
  });
});

describe('workouts', () => {
  test('add and remove, without clamping', () => {
    let logs = addWorkout(
      {},
      { date: FUTURE, name: 'Run', durationMinutes: 30, caloriesBurned: 300, id: 'wk', now: NOW }
    );
    expect(logs[FUTURE].activities).toHaveLength(1);
    logs = removeWorkout(logs, { date: FUTURE, id: 'wk' });
    expect(logs[FUTURE].activities).toEqual([]);
  });
});

describe('updateWorkout', () => {
  test('edits a workout in place and keeps its id and time', () => {
    const logs = addWorkout(
      {},
      { date: TODAY, name: 'Run', durationMinutes: 30, caloriesBurned: 200, id: 'a', now: NOW }
    );
    const next = updateWorkout(logs, {
      date: TODAY,
      id: 'a',
      updates: { name: 'Jog', caloriesBurned: 150 },
    });
    expect(next[TODAY].activities).toEqual([
      expect.objectContaining({
        id: 'a',
        name: 'Jog',
        durationMinutes: 30,
        caloriesBurned: 150,
        loggedAt: NOW.toISOString(),
      }),
    ]);
    expect(updateWorkout(logs, { date: TODAY, id: 'missing', updates: { name: 'x' } })).toBe(logs);
  });
});

describe('steps', () => {
  test('addSteps keeps manual steps in one entry and clamps a future date', () => {
    let logs = addSteps({}, { date: FUTURE, count: 1000, now: NOW }, TODAY);
    logs = addSteps(logs, { date: TODAY, count: 500, now: NOW }, TODAY);
    expect(Object.keys(logs)).toEqual([TODAY]);
    expect(logs[TODAY].steps).toBe(1500);
    expect(logs[TODAY].stepEntries).toEqual([
      expect.objectContaining({ id: `manual_${TODAY}`, steps: 1500, source: 'manual' }),
    ]);
    logs = addSteps(logs, { date: TODAY, count: -5000, now: NOW }, TODAY);
    expect(logs[TODAY].steps).toBe(0);
    expect(logs[TODAY].stepEntries).toEqual([]);
  });

  test('removeStepEntry on a derived session stores the others and deducts its steps', () => {
    const logs = { [TODAY]: { ...emptyDailyLog(TODAY), steps: 3000 } };
    const sessions = synthesizeSessionsFromTotal(3000, TODAY);
    const next = removeStepEntry(logs, { date: TODAY, id: sessions[0].id });
    expect(next[TODAY].steps).toBe(3000 - sessions[0].steps);
    expect(next[TODAY].stepEntries?.map(e => e.id)).toEqual(sessions.slice(1).map(e => e.id));
    // an unknown synthetic id changes nothing
    expect(removeStepEntry(logs, { date: TODAY, id: `synth_${TODAY}_9` })[TODAY].steps).toBe(3000);
  });

  test('removeStepEntry deducts the entry steps', () => {
    const logs = addSteps({}, { date: TODAY, count: 800, now: NOW }, TODAY);
    const next = removeStepEntry(logs, { date: TODAY, id: `manual_${TODAY}` });
    expect(next[TODAY].steps).toBe(0);
    expect(removeStepEntry(logs, { date: PAST, id: 'x' })).toBe(logs);
  });

  test('subtracting manual steps cannot reduce synced steps', () => {
    const synced = batchUpdateDailySteps({}, [{ dateStr: TODAY, steps: 5000 }]);
    const withManual = addSteps(synced, { date: TODAY, count: 200, now: NOW }, TODAY);
    const result = addSteps(withManual, { date: TODAY, count: -1000, now: NOW }, TODAY);
    expect(result[TODAY].steps).toBe(5000);
  });

  test('batchUpdateDailySteps keeps manual steps on top of the synced total', () => {
    const logs = addSteps({}, { date: PAST, count: 200, now: NOW }, TODAY);
    const next = batchUpdateDailySteps(logs, [{ dateStr: PAST, steps: 5000 }]);
    expect(next[PAST].steps).toBe(5200);
    expect(next[PAST].stepEntries?.[0].source).toBe('manual');
    expect(batchUpdateDailySteps(logs, [])).toBe(logs);
  });

  test('batchUpdateDailySteps does not clamp a future date', () => {
    const next = batchUpdateDailySteps({}, [{ dateStr: FUTURE, steps: 100 }]);
    expect(next[FUTURE].steps).toBe(100);
  });
});

describe('weight', () => {
  const at = (h: number) => new Date(2026, 5, 10, h, 0, 0).toISOString();

  test('weightEntries[0] is the newest entry and weightKg mirrors it', () => {
    let logs = logWeight({}, { weightKg: 80, date: TODAY, loggedAt: at(8), id: 'a' }, TODAY);
    logs = logWeight(logs, { weightKg: 79.5, date: TODAY, loggedAt: at(20), id: 'b' }, TODAY);
    logs = logWeight(logs, { weightKg: 81, date: TODAY, loggedAt: at(6), id: 'c' }, TODAY);
    expect(logs[TODAY].weightEntries?.map(e => e.id)).toEqual(['b', 'a', 'c']);
    expect(logs[TODAY].weightKg).toBe(79.5);
  });

  test('rounds to two decimals and clamps a future date', () => {
    const logs = logWeight({}, { weightKg: 70.456, date: FUTURE, now: NOW }, TODAY);
    expect(Object.keys(logs)).toEqual([TODAY]);
    expect(logs[TODAY].weightKg).toBe(70.46);
  });

  test('re-logging an id (Undo) replaces instead of duplicating', () => {
    let logs = logWeight({}, { weightKg: 80, date: TODAY, loggedAt: at(8), id: 'a' }, TODAY);
    logs = logWeight(logs, { weightKg: 80, date: TODAY, loggedAt: at(8), id: 'a' }, TODAY);
    expect(logs[TODAY].weightEntries).toHaveLength(1);
  });

  test('past days default to 08:00 local', () => {
    const logs = logWeight({}, { weightKg: 80, date: PAST }, TODAY);
    expect(logs[PAST].weightEntries?.[0].loggedAt).toBe(
      new Date(2026, 5, 5, 8, 0, 0).toISOString()
    );
  });

  test('deleteWeightEntry promotes the next entry and clears the day when empty', () => {
    let logs = logWeight({}, { weightKg: 80, date: TODAY, loggedAt: at(8), id: 'a' }, TODAY);
    logs = logWeight(logs, { weightKg: 79, date: TODAY, loggedAt: at(20), id: 'b' }, TODAY);
    logs = deleteWeightEntry(logs, { date: TODAY, id: 'b' });
    expect(logs[TODAY].weightKg).toBe(80);
    logs = deleteWeightEntry(logs, { date: TODAY, id: 'a' });
    expect(logs[TODAY].weightKg).toBeUndefined();
    expect(logs[TODAY].weightEntries).toEqual([]);
  });

  test('a legacy row (weightKg without entries) can be deleted and Undo does not duplicate', () => {
    const legacy = { [TODAY]: { ...emptyDailyLog(TODAY), weightKg: 82 } };
    const id = legacyWeightEntryId(TODAY);
    const deleted = deleteWeightEntry(legacy, { date: TODAY, id });
    expect(deleted[TODAY].weightKg).toBeUndefined();
    expect(deleted[TODAY].weightEntries).toEqual([]);
    const undone = logWeight(deleted, { weightKg: 82, date: TODAY, id, loggedAt: at(8) }, TODAY);
    expect(undone[TODAY].weightEntries).toHaveLength(1);
    // an unrelated id on a legacy day stays a no-op
    expect(deleteWeightEntry(legacy, { date: TODAY, id: 'nope' })).toBe(legacy);
  });

  test('a legacy row can be edited: it becomes a real entry with the same id', () => {
    const legacy = { [TODAY]: { ...emptyDailyLog(TODAY), weightKg: 82 } };
    const id = legacyWeightEntryId(TODAY);
    const edited = updateWeightEntry(legacy, { date: TODAY, id, updates: { weightKg: 81.5 } });
    expect(edited[TODAY].weightKg).toBe(81.5);
    expect(edited[TODAY].weightEntries).toEqual([expect.objectContaining({ id, weightKg: 81.5 })]);

    const moved = updateWeightEntry(legacy, { date: TODAY, id, updates: {}, newDate: PAST });
    expect(moved[TODAY].weightEntries).toEqual([]);
    expect(moved[PAST].weightEntries?.[0]).toMatchObject({ id, weightKg: 82 });
  });

  test('updateWeightEntry re-sorts within a day and can move an entry to another day', () => {
    let logs = logWeight({}, { weightKg: 80, date: TODAY, loggedAt: at(8), id: 'a' }, TODAY);
    logs = logWeight(logs, { weightKg: 79, date: TODAY, loggedAt: at(20), id: 'b' }, TODAY);
    const resorted = updateWeightEntry(logs, {
      date: TODAY,
      id: 'a',
      updates: { loggedAt: at(22) },
    });
    expect(resorted[TODAY].weightEntries?.[0].id).toBe('a');
    expect(resorted[TODAY].weightKg).toBe(80);

    const moved = updateWeightEntry(logs, { date: TODAY, id: 'a', updates: {}, newDate: PAST });
    expect(moved[TODAY].weightEntries?.map(e => e.id)).toEqual(['b']);
    expect(moved[PAST].weightEntries?.map(e => e.id)).toEqual(['a']);
    expect(updateWeightEntry(logs, { date: TODAY, id: 'missing', updates: {} })).toBe(logs);
  });

  test('latestWeighIn is the latest date with a positive weight', () => {
    expect(latestWeighIn({})).toBeNull();
    const logs = {
      [PAST]: { ...emptyDailyLog(PAST), weightKg: 80 },
      [TODAY]: { ...emptyDailyLog(TODAY), weightKg: 0 },
    };
    expect(latestWeighIn(logs)).toEqual({ date: PAST, weightKg: 80 });
  });
});

describe('goalsAfterWeightEdit', () => {
  const goals = {
    ...BIOMETRIC_DEFAULTS,
    name: 'U',
    startWeightKg: 0,
    currentWeightKg: 70,
  } as UserGoals;

  test('logging the newest weigh-in sets current and seeds start', () => {
    const logs = logWeight({}, { weightKg: 75, date: TODAY, now: NOW }, TODAY);
    expect(goalsAfterWeightEdit(goals, logs, { kind: 'log', date: TODAY })).toMatchObject({
      currentWeightKg: 75,
      startWeightKg: 75,
    });
  });

  test('logging an older day leaves the goals alone', () => {
    let logs = logWeight({}, { weightKg: 75, date: TODAY, now: NOW }, TODAY);
    logs = logWeight(logs, { weightKg: 90, date: PAST }, TODAY);
    expect(goalsAfterWeightEdit(goals, logs, { kind: 'log', date: PAST })).toBeNull();
  });

  test('deleting the last weigh-in falls back to start weight, then the default', () => {
    expect(
      goalsAfterWeightEdit({ ...goals, startWeightKg: 72 }, {}, { kind: 'delete' })?.currentWeightKg
    ).toBe(72);
    expect(goalsAfterWeightEdit(goals, {}, { kind: 'delete' })?.currentWeightKg).toBe(
      BIOMETRIC_DEFAULTS.currentWeightKg
    );
  });

  test('update follows the newest weigh-in or does nothing', () => {
    expect(goalsAfterWeightEdit(goals, {}, { kind: 'update' })).toBeNull();
    const logs = logWeight({}, { weightKg: 75, date: TODAY, now: NOW }, TODAY);
    expect(goalsAfterWeightEdit(goals, logs, { kind: 'update' })?.currentWeightKg).toBe(75);
  });
});
