import type { RiaCard } from '@/services/ai/types/ai.types';
import { applyCardEvent } from '../cardTransitions';

const meal: RiaCard = {
  type: 'meal',
  data: {
    slot: 'lunch',
    state: 'proposed',
    items: [
      {
        name: 'Dal',
        qty: 1,
        unit: 'katori',
        kcal: 150,
        protein: 9,
        carbs: 20,
        fat: 4,
        source: 'estimate',
      },
    ],
  },
};
const water: RiaCard = { type: 'water', data: { amountMl: 250, state: 'proposed' } };
const weight: RiaCard = { type: 'weight', data: { weightKg: 70, state: 'proposed' } };
const plan: RiaCard = {
  type: 'plan_change',
  data: {
    calories: 1700,
    protein: 130,
    carbs: 180,
    fat: 50,
    currentCalories: 1800,
    currentProtein: 120,
    currentCarbs: 200,
    currentFat: 55,
    reason: 'plateau',
    state: 'proposed',
  },
};
const suggestion: RiaCard = {
  type: 'suggestion',
  data: { options: [{ name: 'Yogurt', kcal: 120, protein: 12, carbs: 8, fat: 3 }] },
};

describe('applyCardEvent', () => {
  it('logging a meal records the entries and a 10 s undo window', () => {
    const next = applyCardEvent(meal, { type: 'mealLogged', entryIds: ['e1'], at: 1000 });
    expect(next).toMatchObject({
      type: 'meal',
      data: { state: 'logged', loggedAt: 1000, undoUntil: 11000, entryIds: ['e1'] },
    });
  });

  it('undoing a meal returns it to proposed and clears the log details', () => {
    const logged = applyCardEvent(meal, { type: 'mealLogged', entryIds: ['e1'], at: 1000 });
    const undone = applyCardEvent(logged, { type: 'mealUndone' });
    expect(undone.type === 'meal' && undone.data).toMatchObject({
      state: 'proposed',
      loggedAt: undefined,
      undoUntil: undefined,
      entryIds: undefined,
    });
  });

  it('logs and undoes water', () => {
    const logged = applyCardEvent(water, { type: 'waterLogged', at: 5 });
    expect(logged.data).toMatchObject({ state: 'logged', loggedAt: 5, undoUntil: 10005 });
    expect(applyCardEvent(logged, { type: 'waterUndone' }).data).toMatchObject({
      state: 'proposed',
      loggedAt: undefined,
      undoUntil: undefined,
    });
  });

  it('marks weight logged and the plan applied', () => {
    expect(applyCardEvent(weight, { type: 'weightLogged', at: 9 }).data).toMatchObject({
      state: 'logged',
      loggedAt: 9,
    });
    expect(applyCardEvent(plan, { type: 'planApplied' }).data).toMatchObject({ state: 'applied' });
  });

  it('remembers each logged suggestion option', () => {
    const once = applyCardEvent(suggestion, { type: 'optionLogged', name: 'Yogurt' });
    const twice = applyCardEvent(once, { type: 'optionLogged', name: 'Nuts' });
    expect(twice.type === 'suggestion' && twice.data.loggedOptions).toEqual(['Yogurt', 'Nuts']);
  });

  it('dismisses meal, weight and plan cards only', () => {
    for (const card of [meal, weight, plan]) {
      expect(applyCardEvent(card, { type: 'dismissed' }).data).toMatchObject({
        state: 'dismissed',
      });
    }
    expect(applyCardEvent(water, { type: 'dismissed' })).toBe(water);
    expect(applyCardEvent(suggestion, { type: 'dismissed' })).toBe(suggestion);
  });

  it('leaves a card alone when the event is for another card type', () => {
    expect(applyCardEvent(water, { type: 'mealLogged', entryIds: [], at: 1 })).toBe(water);
    expect(applyCardEvent(meal, { type: 'planApplied' })).toBe(meal);
  });

  it('does not mutate the card it was given', () => {
    applyCardEvent(meal, { type: 'mealLogged', entryIds: ['e1'], at: 1000 });
    expect(meal.data).toMatchObject({ state: 'proposed' });
  });
});
