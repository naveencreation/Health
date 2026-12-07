import type { DailyLog } from '@/types';
import { emptyDailyLog, removeTrainingActivity, upsertTrainingActivity } from '../logMutations';

describe('logMutations Training bridge', () => {
  it('upserts idempotently by training_<sessionId> and moves cleanly across dates', () => {
    let logs: Record<string, DailyLog> = {
      '2026-12-06': emptyDailyLog('2026-12-06'),
      '2026-12-05': emptyDailyLog('2026-12-05'),
    };

    logs = upsertTrainingActivity(logs, {
      sessionId: 'sess_1',
      date: '2026-12-06',
      name: 'Push Day',
      durationMinutes: 45,
      caloriesBurned: 0,
      loggedAt: '2026-12-06T18:00:00.000Z',
    });
    expect(logs['2026-12-06'].activities).toHaveLength(1);
    expect(logs['2026-12-06'].activities[0].id).toBe('training_sess_1');

    // Re-upserting same session id replaces in place rather than duplicating
    logs = upsertTrainingActivity(logs, {
      sessionId: 'sess_1',
      date: '2026-12-06',
      name: 'Push Day',
      durationMinutes: 50,
      caloriesBurned: 210,
      loggedAt: '2026-12-06T18:00:00.000Z',
    });
    expect(logs['2026-12-06'].activities).toHaveLength(1);
    expect(logs['2026-12-06'].activities[0].caloriesBurned).toBe(210);

    // Moving a backdated session cleans old date
    logs = upsertTrainingActivity(logs, {
      sessionId: 'sess_1',
      date: '2026-12-05',
      previousDate: '2026-12-06',
      name: 'Push Day',
      durationMinutes: 50,
      caloriesBurned: 210,
      loggedAt: '2026-12-05T18:00:00.000Z',
    });
    expect(logs['2026-12-06'].activities).toHaveLength(0);
    expect(logs['2026-12-05'].activities).toHaveLength(1);

    logs = removeTrainingActivity(logs, { sessionId: 'sess_1', date: '2026-12-05' });
    expect(logs['2026-12-05'].activities).toHaveLength(0);
  });
});
