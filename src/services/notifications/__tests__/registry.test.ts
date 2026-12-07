import {
  REMINDERS,
  REMINDER_KINDS,
  MEAL_REMINDER_KINDS,
  REMINDER_CHANNELS,
  reminderId,
  isReminderId,
  reminderChannelId,
} from '../registry';

describe('reminder registry', () => {
  it('keeps the id format already scheduled on phones', () => {
    expect(reminderId('meal_lunch', '2026-10-10')).toBe('calori_meal_lunch_2026-10-10');
    expect(reminderId('water', '2026-10-10', 3)).toBe('calori_water_2026-10-10_3');
    expect(reminderId('weight', '2026-10-10')).toBe('calori_weight_2026-10-10');
    expect(isReminderId('calori_streak_2026-10-10')).toBe(true);
    expect(isReminderId('calori_rest_sess_1')).toBe(false);
    expect(isReminderId('other_thing')).toBe(false);
  });

  it('keeps the Android channel ids and colours', () => {
    expect(REMINDER_CHANNELS).toEqual({
      meals: { id: 'reminders-meals', lightColor: '#F47551' },
      water: { id: 'reminders-water', lightColor: '#0284C7' },
      streak: { id: 'reminders-streak', lightColor: '#EA580C' },
      steps: { id: 'reminders-steps', lightColor: '#EA580C' },
      weight: { id: 'reminders-weight', lightColor: '#8B5CF6' },
      workout: { id: 'reminders-workout', lightColor: '#4F46E5' },
    });
    expect(reminderChannelId('meal_dinner')).toBe('reminders-meals');
  });

  it('describes every kind consistently', () => {
    expect(MEAL_REMINDER_KINDS).toEqual(['meal_breakfast', 'meal_lunch', 'meal_dinner']);
    for (const kind of REMINDER_KINDS) {
      expect(REMINDERS[kind].kind).toBe(kind);
      expect(REMINDERS[kind].copy.title.length).toBeGreaterThan(0);
    }
    expect(REMINDERS.steps.fixedTime).toBe('17:30');
    expect(REMINDERS.streak.fixedTime).toBe('21:00');
  });
});
