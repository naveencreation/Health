import {
  addDaysKey,
  buildHeatGrid,
  computeTotals,
  daysSinceTrained,
  diffDays,
  exerciseSeries,
  longestStreak,
  personalRecords,
  radarFromSets,
  radarSummary,
  ratioToTier,
  recoveryByMuscle,
  setsByMuscle,
  strengthLevel,
  trackedExercises,
  trainedDaysThisWeek,
  trainingStreak,
  volumeInWindow,
  weekSetBars,
  weekStartKey,
} from '../progressMath';
import { makeSession } from '../__fixtures__/progressSessions';

const lookup = {
  'bench-press': { primaryMuscle: 'chest' as const, secondaryMuscles: ['triceps' as const] },
};

describe('date keys', () => {
  it('adds days across month ends and DST, and diffs them', () => {
    expect(addDaysKey('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDaysKey('2026-10-31', 1)).toBe('2026-11-01');
    expect(diffDays('2026-12-09', '2026-12-01')).toBe(8);
  });
  it('finds the Monday of a week', () => {
    expect(weekStartKey('2026-12-09')).toBe('2026-12-07');
    expect(weekStartKey('2026-12-13')).toBe('2026-12-07');
  });
});

describe('totals and windows', () => {
  const ss = [
    makeSession('2026-12-01', { volume: 500, sets: 2 }),
    makeSession('2026-12-08', { volume: 700, sets: 4 }),
    { ...makeSession('2026-12-09'), deleted: true },
  ];
  it('ignores deleted sessions', () => {
    expect(computeTotals(ss)).toEqual({ sessions: 2, sets: 6, seconds: 7200, volumeKg: 1200 });
  });
  it('sums volume in an inclusive window', () => {
    expect(volumeInWindow(ss, '2026-12-09', 2)).toBe(700);
    expect(volumeInWindow(ss, '2026-12-09', 9)).toBe(1200);
  });
});

describe('streak', () => {
  it('chains days with at most one rest day between sessions', () => {
    const ss = ['2026-12-03', '2026-12-05', '2026-12-07', '2026-12-08'].map(d => makeSession(d));
    expect(trainingStreak(ss, '2026-12-09')).toBe(4);
  });
  it('breaks on a two day gap and when the chain is stale', () => {
    const ss = ['2026-12-01', '2026-12-05', '2026-12-06'].map(d => makeSession(d));
    expect(trainingStreak(ss, '2026-12-07')).toBe(2);
    expect(trainingStreak(ss, '2026-12-20')).toBe(0);
    expect(trainingStreak([], '2026-12-20')).toBe(0);
  });
  it('finds the longest chain ever', () => {
    expect(
      longestStreak(['2026-01-01', '2026-01-02', '2026-01-10', '2026-01-12', '2026-01-13'])
    ).toBe(3);
  });
  it('counts trained days this week', () => {
    const ss = ['2026-12-06', '2026-12-07', '2026-12-08'].map(d => makeSession(d));
    expect(trainedDaysThisWeek(ss, '2026-12-09')).toBe(2);
  });
});

describe('heat grid', () => {
  it('has 12 columns of 7 and ranks days by volume', () => {
    const ss = [
      makeSession('2026-12-07', { volume: 100 }),
      makeSession('2026-12-08', { volume: 9000 }),
    ];
    const g = buildHeatGrid(ss, '2026-12-09', 12);
    expect(g).toHaveLength(12);
    expect(g[11].cells).toHaveLength(7);
    const cells = g[11].cells;
    expect(cells[0].level).toBe(1);
    expect(cells[1].level).toBe(3);
    expect(cells[3].future).toBe(true);
    expect(cells[3].level).toBe(0);
  });
});

describe('muscle maths', () => {
  const ss = [makeSession('2026-12-08', { sets: 4 })];
  it('credits primary 1 and secondary 0.5 per working set', () => {
    const m = setsByMuscle(ss, lookup, '2026-12-07', '2026-12-09');
    expect(m.chest).toBe(4);
    expect(m.triceps).toBe(2);
    expect(m.calves).toBe(0);
  });
  it('does not count cardio sets as muscle working sets', () => {
    const run = makeSession('2026-12-08', { sets: 3, exerciseId: 'running', muscle: 'quadriceps' });
    run.exercises[0].exerciseType = 'distance_duration';
    const m = setsByMuscle([run], {}, '2026-12-07', '2026-12-09');
    expect(m.quadriceps).toBe(0);
  });
  it('builds the radar and a summary', () => {
    const radar = radarFromSets(setsByMuscle(ss, lookup, '2026-12-07', '2026-12-09'));
    expect(radar.find(a => a.id === 'chest')?.sets).toBe(4);
    expect(radar.find(a => a.id === 'arms')?.sets).toBe(2);
    expect(radarSummary(radar)).toBe('Train a few days to see your balance');
    expect(radarSummary(radar.map(a => ({ ...a, sets: 10 })))).toBe('Good balance so far');
    expect(radarSummary(radar.map((a, i) => ({ ...a, sets: i === 0 ? 20 : 2 })))).toMatch(
      /^Needs more/
    );
  });
  it('reports days since a muscle was trained', () => {
    const d = daysSinceTrained(ss, lookup, '2026-12-10');
    expect(d.chest).toBe(2);
    expect(d.triceps).toBe(2);
    expect(d.calves).toBeNull();
  });
  it('maps ratio to tier', () => {
    expect([0, 0.2, 0.5, 0.9, 1.2].map(ratioToTier)).toEqual([0, 1, 2, 3, 4]);
  });
});

describe('week bars', () => {
  it('lists Monday to Sunday with sets per day', () => {
    const bars = weekSetBars([makeSession('2026-12-08', { sets: 5 })], '2026-12-09');
    expect(bars.map(b => b.sets)).toEqual([0, 5, 0, 0, 0, 0, 0]);
    expect(bars[0].date).toBe('2026-12-07');
  });
});

describe('exercise series and records', () => {
  const ss = [
    makeSession('2026-11-01', { weightKg: 60, reps: 5 }),
    makeSession('2026-11-08', { weightKg: 70, reps: 5 }),
    makeSession('2026-11-15', { weightKg: 65, reps: 5, exerciseId: 'squat' }),
  ];
  it('keeps best e1RM and heaviest set per day', () => {
    const s = exerciseSeries(ss, 'bench-press');
    expect(s.map(p => p.date)).toEqual(['2026-11-01', '2026-11-08']);
    expect(s[1].topKg).toBe(70);
    expect(s[1].e1rmKg).toBeGreaterThan(s[0].e1rmKg);
  });
  it('tracks exercises logged on 2+ days and ranks records', () => {
    expect(trackedExercises(ss).map(t => t.id)).toEqual(['bench-press']);
    const r = personalRecords(ss);
    expect(r[0].exerciseId).toBe('bench-press');
    expect(r[0].weightKg).toBe(70);
    expect(r).toHaveLength(2);
  });
  it('levels strength by bodyweight ratio', () => {
    expect(strengthLevel(20, 80).label).toBe('Beginner');
    expect(strengthLevel(120, 80).index).toBe(3);
    expect(strengthLevel(500, 80).label).toBe('Elite');
    expect(strengthLevel(100, 0).ratio).toBe(0);
  });
});

describe('recovery', () => {
  const ss = [makeSession('2026-12-09', { sets: 8, hour: 10 })];
  const now = new Date('2026-12-09T12:00:00').getTime();
  it('is fatigued right after a hard session and recovers with time', () => {
    const r0 = recoveryByMuscle(ss, lookup, now);
    expect(r0.chest.zone).toBe('fatigued');
    expect(r0.chest.t80).toBeGreaterThan(0);
    expect(r0.calves.zone).toBe('ready');
    const later = recoveryByMuscle(ss, lookup, now + 4 * 86400000);
    expect(later.chest.pct).toBeGreaterThan(r0.chest.pct);
  });
  it('slower speed recovers slower', () => {
    expect(recoveryByMuscle(ss, lookup, now, 1.35).chest.pct).toBeLessThan(
      recoveryByMuscle(ss, lookup, now, 0.75).chest.pct
    );
  });
});
