import { normalizeSettings, applySettingsUpdate, safeInterval } from '../settingsNormalizer';
import { DEFAULT_NOTIFICATION_SETTINGS } from '../defaults';

describe('normalizeSettings', () => {
  it('returns the defaults for nothing or garbage', () => {
    expect(normalizeSettings(undefined)).toEqual(DEFAULT_NOTIFICATION_SETTINGS);
    expect(normalizeSettings('nope')).toEqual(DEFAULT_NOTIFICATION_SETTINGS);
  });

  it('reads the current nested (v2) shape', () => {
    const s = normalizeSettings({
      enabled: false,
      quietHours: { start: '23:00', end: '06:30' },
      meals: {
        enabled: false,
        breakfast: '07:00',
        lunch: '12:00',
        dinner: '20:00',
        skipsBreakfast: true,
      },
      water: { enabled: false, intervalMinutes: 180 },
      steps: { enabled: false },
      streak: { enabled: false },
      weight: { enabled: true, time: '06:45' },
    });
    expect(s.enabled).toBe(false);
    expect(s.quietHours).toEqual({ start: '23:00', end: '06:30' });
    expect(s.meals).toEqual({
      enabled: false,
      breakfast: '07:00',
      lunch: '12:00',
      dinner: '20:00',
      skipsBreakfast: true,
    });
    expect(s.water).toEqual({ enabled: false, intervalMinutes: 180 });
    expect(s.weight).toEqual({ enabled: true, time: '06:45' });
  });

  it('reads the v1 shape (flat flags and quietHoursStart/End)', () => {
    const s = normalizeSettings({
      waterReminder: false,
      mealReminder: false,
      stepReminder: true,
      streakReminder: false,
      waterIntervalMinutes: 60,
      quietHoursStart: '21:30',
      quietHoursEnd: '06:00',
    });
    expect(s.water).toEqual({ enabled: false, intervalMinutes: 60 });
    expect(s.meals.enabled).toBe(false);
    expect(s.steps.enabled).toBe(true);
    expect(s.streak.enabled).toBe(false);
    expect(s.quietHours).toEqual({ start: '21:30', end: '06:00' });
  });

  it('reads early-v2 blobs that carried nested blocks and flat flags (nested wins)', () => {
    const s = normalizeSettings({
      water: { enabled: true, intervalMinutes: 120 },
      waterReminder: false,
      weight: { enabled: false, time: '07:30' },
      weightReminder: true,
      lastWaterLoggedAt: 123,
    });
    expect(s.water.enabled).toBe(true);
    expect(s.weight.enabled).toBe(false);
  });

  it('uses the legacy weight flag when there is no nested weight block', () => {
    expect(normalizeSettings({ weightReminder: true }).weight.enabled).toBe(true);
  });

  it('never outputs legacy flat flags or lastWaterLoggedAt', () => {
    const s = normalizeSettings({ waterReminder: false, lastWaterLoggedAt: 1 });
    expect(Object.keys(s).sort()).toEqual(
      [
        'enabled',
        'meals',
        'quietHours',
        'steps',
        'streak',
        'version',
        'water',
        'weight',
        'workout',
      ].sort()
    );
  });

  it('fills missing flags from the goals seed, below stored values', () => {
    const seeded = normalizeSettings(undefined, { waterReminder: false, stepReminder: false });
    expect(seeded.water.enabled).toBe(false);
    expect(seeded.steps.enabled).toBe(false);
    expect(seeded.meals.enabled).toBe(true);
    const stored = normalizeSettings({ water: { enabled: true } }, { waterReminder: false });
    expect(stored.water.enabled).toBe(true);
  });

  it('rejects malformed times and unknown intervals', () => {
    const s = normalizeSettings({ meals: { lunch: 'noon' }, water: { intervalMinutes: 45 } });
    expect(s.meals.lunch).toBe('13:00');
    expect(s.water.intervalMinutes).toBe(120);
    expect(safeInterval(60)).toBe(60);
    expect(safeInterval('180')).toBe(120);
  });
});

describe('applySettingsUpdate', () => {
  it('merges block by block and keeps untouched values', () => {
    const next = applySettingsUpdate(DEFAULT_NOTIFICATION_SETTINGS, {
      meals: { lunch: '12:15', skipsBreakfast: true },
      water: { enabled: false },
    });
    expect(next.meals).toEqual({
      ...DEFAULT_NOTIFICATION_SETTINGS.meals,
      lunch: '12:15',
      skipsBreakfast: true,
    });
    expect(next.water).toEqual({ enabled: false, intervalMinutes: 120 });
    expect(next.quietHours).toEqual(DEFAULT_NOTIFICATION_SETTINGS.quietHours);
  });

  it('ignores undefined fields in an update', () => {
    const next = applySettingsUpdate(DEFAULT_NOTIFICATION_SETTINGS, {
      meals: { breakfast: undefined, enabled: false },
    });
    expect(next.meals.breakfast).toBe('08:30');
    expect(next.meals.enabled).toBe(false);
  });
});
