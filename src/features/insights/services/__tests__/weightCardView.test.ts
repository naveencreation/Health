import { buildWeightCardView, type WeightCardInput } from '../weightCardView';

const base: WeightCardInput = {
  timeframe: 'monthly',
  isCurrent: true,
  unit: 'kg',
  last: { weightKg: 91.2, dateStr: '2026-11-28' },
  changeKg: -1.6,
  dayPoints: [
    { date: '2026-11-02', kg: 92.8 },
    { date: '2026-11-15', kg: 92 },
    { date: '2026-11-28', kg: 91.2 },
  ],
  startWeightKg: 95,
  targetWeightKg: 90,
  goalReached: false,
  toGoKg: 1.2,
  pastGoalKg: 0,
};

describe('buildWeightCardView (month)', () => {
  const v = buildWeightCardView(base);
  it('prints the latest weigh-in, the change and the date range', () => {
    expect(v.current).toEqual({ text: '91.2', unit: 'kg', lastLabel: '28 Nov' });
    expect(v.change).toBe('−1.6 kg');
    expect(v.changeCaption).toBe('This month');
    expect(v.dateLabels).toEqual(['2 Nov', '28 Nov']);
    expect(v.goal).toBe(90);
    expect(v.goalLabel).toBe('90 kg goal');
    expect(v.points.map(p => p.pos)).toEqual([0, 13 / 26, 1]);
  });
  it('prints the three stats of the design', () => {
    expect(v.stats).toEqual([
      { value: '95 kg', label: 'Starting weight' },
      { value: '90 kg', label: 'Goal' },
      { value: '1.2 kg', label: 'To goal' },
    ]);
  });
  it('words a past month and the empty chart', () => {
    const past = buildWeightCardView({ ...base, isCurrent: false, dayPoints: [] });
    expect(past.changeCaption).toBe('That month');
    expect(past.dateLabels).toBeNull();
    expect(past.emptyText).toBe('Fewer than two weigh-ins were logged that month.');
    expect(buildWeightCardView({ ...base, dayPoints: [] }).emptyText).toBe(
      'Log two weigh-ins this month to see your trend.'
    );
  });
  it('shows Reached and past-goal wording', () => {
    const reached = buildWeightCardView({ ...base, goalReached: true, pastGoalKg: 0.04 });
    expect(reached.stats[2]).toEqual({ value: 'Reached', label: 'To goal' });
    const past = buildWeightCardView({ ...base, goalReached: true, pastGoalKg: 1.4 });
    expect(past.stats[2]).toEqual({ value: '1.4 kg', label: 'Past goal' });
  });
  it('has no change and no current weight when nothing is logged', () => {
    const none = buildWeightCardView({ ...base, last: null, changeKg: null, dayPoints: [] });
    expect(none.current).toBeNull();
    expect(none.change).toBeNull();
  });
  it('converts to pounds', () => {
    const lbs = buildWeightCardView({ ...base, unit: 'lbs' });
    expect(lbs.current?.unit).toBe('lbs');
    expect(lbs.stats[1].value).toBe('198.4 lbs');
  });
});

describe('buildWeightCardView (year)', () => {
  const monthPoints = Array.from({ length: 12 }, (_, m) =>
    m === 0 || m === 11 ? { date: `2026-${m === 0 ? '01' : '12'}-10`, kg: m === 0 ? 95 : 91 } : null
  );
  const v = buildWeightCardView({
    ...base,
    timeframe: 'yearly',
    monthPoints,
    firstOfYearKg: 95,
    changeKg: -4,
    toGoKg: 1,
  });
  it('places points by month and words the year', () => {
    expect(v.points).toEqual([
      { pos: 0, value: 95 },
      { pos: 1, value: 91 },
    ]);
    expect(v.change).toBe('−4.0 kg');
    expect(v.changeCaption).toBe('This year');
    expect(v.stats.map(s => s.label)).toEqual(['Year start', 'Goal weight', 'To goal']);
    expect(v.stats[0].value).toBe('95 kg');
    expect(v.stats[2].value).toBe('1 kg');
  });
});
