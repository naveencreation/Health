import { emptyDailyLog, upsertTrainingActivity } from '@/services/logs/logMutations';
import type { WorkoutSession } from '../../types/training.types';
import { reconcileTrainingActivities } from '../reconcileTrainingActivities';

const session = {
  id: 's1',
  date: '2026-12-06',
  name: 'Upper',
  startedAt: '2026-12-06T10:00:00.000Z',
  durationSec: 1800,
  countedKcal: 120,
  updatedAt: '2026-12-06T11:00:00.000Z',
} as WorkoutSession;

it('reconciles a downloaded workout and is idempotent', () => {
  const first = reconcileTrainingActivities([session], {}, true);
  expect(first.upserts).toEqual([
    expect.objectContaining({ sessionId: 's1', caloriesBurned: 120 }),
  ]);
  const logs = upsertTrainingActivity({}, first.upserts[0]);
  expect(reconcileTrainingActivities([session], logs, true)).toEqual({ removes: [], upserts: [] });
  expect(reconcileTrainingActivities([session], logs, false).upserts[0].caloriesBurned).toBe(0);
});

it('removes moved and deleted workouts without touching unknown activities', () => {
  const oldDate = '2026-12-05';
  const logs = upsertTrainingActivity(
    { [oldDate]: emptyDailyLog(oldDate) },
    {
      sessionId: 's1',
      date: oldDate,
      name: 'Upper',
      durationMinutes: 30,
      caloriesBurned: 120,
      loggedAt: session.startedAt,
    }
  );
  expect(reconcileTrainingActivities([session], logs, true).removes).toEqual([
    { sessionId: 's1', date: oldDate },
  ]);
  expect(reconcileTrainingActivities([{ ...session, deleted: true }], logs, true)).toEqual({
    removes: [{ sessionId: 's1', date: oldDate }],
    upserts: [],
  });
  expect(reconcileTrainingActivities([], logs, true).removes).toEqual([]);
});
