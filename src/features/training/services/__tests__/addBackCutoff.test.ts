import { applyAddBackCutoff } from '../addBackCutoff';

const act = (cal: number) => ({
  id: 'training_s1',
  name: 'Push',
  durationMinutes: 45,
  caloriesBurned: cal,
  loggedAt: 't',
});
const logs = (date: string, cal: number) =>
  ({ [date]: { date, meals: [], waterMl: 0, steps: 0, activities: [act(cal)] } }) as any;
const item = (date: string, cal: number, name = 'Push') => ({
  sessionId: 's1',
  date,
  name,
  durationMinutes: 45,
  caloriesBurned: cal,
  loggedAt: 't',
});

describe('applyAddBackCutoff', () => {
  it('keeps upserts for today and future days', () => {
    expect(
      applyAddBackCutoff([item('2026-12-07', 0)], logs('2026-12-07', 200), '2026-12-07')
    ).toHaveLength(1);
    expect(applyAddBackCutoff([item('2026-12-09', 0)], {}, '2026-12-07')).toHaveLength(1);
  });
  it('skips calorie-only changes on past days', () => {
    expect(
      applyAddBackCutoff([item('2026-12-01', 0)], logs('2026-12-01', 200), '2026-12-07')
    ).toEqual([]);
  });
  it('preserves counted calories when a past session is otherwise edited', () => {
    const out = applyAddBackCutoff(
      [item('2026-12-01', 0, 'Renamed')],
      logs('2026-12-01', 200),
      '2026-12-07'
    );
    expect(out).toEqual([expect.objectContaining({ name: 'Renamed', caloriesBurned: 200 })]);
  });
  it('writes missing past activities with the current setting', () => {
    expect(applyAddBackCutoff([item('2026-12-01', 150)], {}, '2026-12-07')).toHaveLength(1);
  });
});
