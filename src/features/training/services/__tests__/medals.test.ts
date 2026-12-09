import { computeMedals, medalProgress, MEDALS, unseenMedals } from '../medals';
import { makeSession } from '../__fixtures__/progressSessions';

const find = (m: ReturnType<typeof computeMedals>, id: string) => m.find(x => x.id === id)!;

describe('computeMedals', () => {
  it('has 20 medals with unique ids and nothing won without history', () => {
    expect(MEDALS).toHaveLength(20);
    expect(new Set(MEDALS.map(m => m.id)).size).toBe(20);
    expect(computeMedals({ sessions: [], routines: [] }).every(m => !m.won)).toBe(true);
  });
  it('stamps the day each threshold was crossed', () => {
    const sessions = Array.from({ length: 10 }, (_, i) =>
      makeSession(`2026-11-${String(i + 1).padStart(2, '0')}`, { volume: 150 })
    );
    const m = computeMedals({ sessions, routines: [] });
    expect(find(m, 'first-workout').won).toBe('2026-11-01');
    expect(find(m, 'streak-3').won).toBe('2026-11-03');
    expect(find(m, 'w10').won).toBe('2026-11-10');
    expect(find(m, 'v1').won).toBe('2026-11-07');
    expect(find(m, 'w50').won).toBeNull();
    expect(find(m, 'w50').value).toBe(10);
  });
  it('awards a first record only once a lift is beaten', () => {
    const one = computeMedals({ sessions: [makeSession('2026-11-01')], routines: [] });
    expect(find(one, 'first-record').won).toBeNull();
    const two = computeMedals({
      sessions: [makeSession('2026-11-01'), makeSession('2026-11-05', { weightKg: 70 })],
      routines: [],
    });
    expect(find(two, 'first-record').won).toBe('2026-11-05');
  });
  it('ignores deleted sessions and archived routines; wins first routine from a live one', () => {
    const m = computeMedals({
      sessions: [{ ...makeSession('2026-11-01'), deleted: true }],
      routines: [
        { updatedAt: '2026-10-01T10:00:00Z', archived: true },
        { updatedAt: '2026-10-05T10:00:00Z', lastDoneAt: '2026-10-09T10:00:00Z' },
      ],
    });
    expect(find(m, 'first-workout').won).toBeNull();
    expect(find(m, 'first-routine').won).toBe('2026-10-09');
  });
});

describe('medal helpers', () => {
  const m = computeMedals({ sessions: [makeSession('2026-11-01', { volume: 400 })], routines: [] });
  it('formats progress per metric', () => {
    expect(medalProgress(find(m, 'v1'))).toEqual({ pct: 40, caption: '400 / 1,000 kg' });
    expect(medalProgress(find(m, 'w10')).caption).toBe('1 / 10');
    expect(medalProgress(find(m, 'h10')).caption).toBe('1 / 10 h');
  });
  it('lists earned medals not yet seen', () => {
    expect(unseenMedals(m, []).map(x => x.id)).toEqual(['first-workout']);
    expect(unseenMedals(m, ['first-workout'])).toEqual([]);
  });
});
