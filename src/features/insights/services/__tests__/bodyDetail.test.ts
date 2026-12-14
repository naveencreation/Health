import type { DailyLog, UserGoals } from '@/types';
import { buildPeriodRange } from '@/services/insights/periodRange';
import { buildBodyDetail, weightAxis, type BodyDetail } from '../bodyDetail';

const TODAY = '2026-12-13'; // Sunday; the week is Mon 7 - Sun 13

const goals = (over: Partial<UserGoals> = {}) =>
  ({
    targetWeightKg: 90,
    startWeightKg: 95,
    heightCm: 182,
    weightUnit: 'kg',
    ...over,
  }) as unknown as UserGoals;

const weigh = (date: string, kg: number, hour?: number): DailyLog =>
  ({
    date,
    meals: [],
    waterMl: 0,
    steps: 0,
    activities: [],
    weightEntries: [
      {
        id: `${date}-${kg}`,
        weightKg: kg,
        loggedAt:
          hour === undefined
            ? undefined
            : new Date(`${date}T${String(hour).padStart(2, '0')}:39:00`).toISOString(),
      },
    ],
  }) as unknown as DailyLog;

const logsOf = (...l: DailyLog[]) => Object.fromEntries(l.map(x => [x.date, x]));

const build = (
  logs: Record<string, DailyLog>,
  over: {
    offset?: number;
    timeframe?: 'weekly' | 'monthly' | 'yearly';
    userGoals?: UserGoals;
    unit?: 'kg' | 'lbs';
  } = {}
): BodyDetail => {
  const timeframe = over.timeframe ?? 'weekly';
  return buildBodyDetail({
    timeframe,
    range: buildPeriodRange(timeframe, over.offset ?? 0, TODAY, logs),
    dailyLogs: logs,
    userGoals: over.userGoals ?? goals(),
    todayStr: TODAY,
    unit: over.unit ?? 'kg',
  });
};

/** Every number anywhere in the view model is finite. */
function expectFinite(value: unknown, path = 'detail') {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error(`${path} is ${value}`);
  } else if (typeof value === 'string') {
    expect(value).not.toMatch(/NaN|Infinity|undefined/);
  } else if (Array.isArray(value)) {
    value.forEach((v, i) => expectFinite(v, `${path}[${i}]`));
  } else if (value && typeof value === 'object') {
    Object.entries(value).forEach(([k, v]) => expectFinite(v, `${path}.${k}`));
  }
}

describe('weightAxis', () => {
  it('pads the design example to 75-95 in steps of 5', () => {
    const a = weightAxis([81, 87, 90]);
    expect(a.ticks.map(t => t.value)).toEqual([75, 80, 85, 90, 95]);
    expect(a.ticks[0].label).toBe('75');
  });

  it('opens a window around a single value', () => {
    const a = weightAxis([87]);
    expect(a.bottom).toBeLessThan(87);
    expect(a.top).toBeGreaterThan(87);
    expect(a.ticks.length).toBeGreaterThanOrEqual(3);
  });

  it('is empty without values', () => {
    expect(weightAxis([]).ticks).toEqual([]);
  });
});

describe('buildBodyDetail', () => {
  describe('readings', () => {
    it('is calm with no readings at all', () => {
      const d = build({});
      expect(d.hasAny).toBe(false);
      expect(d.hero.kind).toBe('none');
      expect(d.hero.valueText).toBeNull();
      expect(d.hero.headline).toBe('No weigh-ins yet.');
      expect(d.chart.mode).toBe('empty');
      expect(d.chart.points).toEqual([]);
      expect(d.closer).toBeNull();
      expect(d.journey).toBeNull();
      expect(d.bmi).toBeNull();
      expect(d.journal.entries).toEqual([]);
      expectFinite(d);
    });

    it('draws one reading as a single point without a line', () => {
      const d = build(logsOf(weigh('2026-12-10', 87, 23)));
      expect(d.hero.kind).toBe('period');
      expect(d.hero.valueText).toBe('87.0');
      expect(d.hero.countTag).toBe('1 weigh-in');
      expect(d.hero.delta).toBeNull();
      expect(d.hero.headline).toBe('A starting point.');
      expect(d.chart.mode).toBe('one');
      expect(d.chart.points).toHaveLength(1);
      expect(d.chart.sparse).toBe(false);
      expect(d.chart.note).toMatch(/single point, so there is no line/);
      expect(d.closer?.changeText).toBe('—');
      expect(d.closer?.lowest.value).toBe('87.0');
      expectFinite(d);
    });

    it('joins two or more real readings, oldest first, with the sparse note', () => {
      const d = build(logsOf(weigh('2026-12-09', 81, 9), weigh('2026-12-10', 87, 23)));
      expect(d.chart.mode).toBe('many');
      expect(d.chart.sparse).toBe(true);
      expect(d.chart.points.map(p => p.valueText)).toEqual(['81.0', '87.0']);
      expect(d.chart.points[0].pos).toBeCloseTo(2 / 6);
      expect(d.chart.points[1].pos).toBeCloseTo(3 / 6);
      expect(d.chart.points[1].label).toBe('10 Dec · 87.0 kg · 11:39 PM');
      expect(d.chart.note).toBe(
        'Only two records in this week. The dashed connection is not an estimate of intervening weights.'
      );
      expect(d.hero.countTag).toBe('2 weigh-ins');
      expect(d.hero.delta).toEqual({ text: '+6.0 kg', caption: 'Since previous weigh-in' });
      expect(d.hero.dateText).toBe('10 Dec · 11:39 PM');
      expect(d.hero.headline).toBe('Look at the bigger picture.');
      expect(d.closer).toMatchObject({
        lowest: { value: '81.0', caption: '9 December' },
        highest: { value: '87.0', caption: '10 December' },
        countText: '2',
        changeText: '+6.0 kg',
      });
      expectFinite(d);
    });

    it('draws a solid line once there are four or more points', () => {
      const d = build(
        logsOf(
          weigh('2026-12-07', 88),
          weigh('2026-12-08', 87.6),
          weigh('2026-12-09', 87.9),
          weigh('2026-12-11', 87.1)
        )
      );
      expect(d.chart.sparse).toBe(false);
      expect(d.chart.note).toMatch(/joins recorded weigh-ins only/);
      expect(d.chart.showValues).toBe(true);
    });

    it('keeps the latest reading of a day on the chart and every reading in the journal', () => {
      const day = {
        ...weigh('2026-12-10', 80, 8),
        weightEntries: [
          { id: 'a', weightKg: 80, loggedAt: new Date('2026-12-10T08:00:00').toISOString() },
          { id: 'b', weightKg: 79, loggedAt: new Date('2026-12-10T20:00:00').toISOString() },
        ],
      } as unknown as DailyLog;
      const d = build(logsOf(day));
      expect(d.chart.points).toHaveLength(1);
      expect(d.chart.points[0].valueText).toBe('79.0');
      expect(d.journal.entries.map(e => e.valueText)).toEqual(['79.0', '80.0']);
      expect(d.journal.entries[0].deltaText).toBe('−1.0 kg');
    });
  });

  describe('periods', () => {
    it('never lets a later reading into a past period', () => {
      const logs = logsOf(weigh('2026-12-02', 90), weigh('2026-12-10', 85));
      const last = build(logs, { offset: -1 }); // Mon 30 Nov - Sun 6 Dec
      expect(last.hero.kind).toBe('period');
      expect(last.hero.valueText).toBe('90.0');
      expect(last.chart.points.map(p => p.valueText)).toEqual(['90.0']);
      expect(last.journal.entries.map(e => e.valueText)).toEqual(['90.0']);
      expect(last.closer?.highest.value).toBe('90.0');
      expect(last.closer?.lowest.value).toBe('90.0');
      // The journey is as of the period's end, not today
      expect(last.journey?.track.points.find(p => p.key === 'latest')?.label).toBe('90 kg');
      expectFinite(last);
    });

    it('shows a dated earlier reading, labelled outside the period, when the period has none', () => {
      const logs = logsOf(weigh('2026-11-20', 88, 7), weigh('2026-12-10', 85));
      const d = build(logs, { offset: -1 });
      expect(d.hero.kind).toBe('outside');
      expect(d.hero.valueText).toBe('88.0');
      expect(d.hero.caption).toBe('Latest earlier weight · outside that week');
      expect(d.hero.dateText).toBe('20 Nov · 7:39 AM');
      expect(d.hero.countTag).toBeNull();
      expect(d.hero.delta).toBeNull();
      expect(d.hero.headline).toBe('Nothing recorded that week.');
      expect(d.hero.body).toMatch(/20 November/);
      expect(d.chart.mode).toBe('empty');
      expect(d.chart.emptyText).toBe('No weigh-ins were recorded that week.');
      expect(d.closer).toBeNull();
      expect(d.journal.entries).toEqual([]);
      if (d.bmi?.state === 'ready')
        expect(d.bmi.basedOn).toBe('Based on 20 Nov · outside that week');
      expectFinite(d);
    });

    it('invites a first weigh-in on an empty current period', () => {
      const d = build(logsOf(weigh('2026-11-20', 88)));
      expect(d.hero.kind).toBe('outside');
      expect(d.chart.emptyText).toMatch(/this week\. Log one to start your trend\.$/);
    });

    it('buckets a year to the latest reading of each month and says so', () => {
      const logs = logsOf(
        weigh('2026-01-05', 95),
        weigh('2026-01-28', 94),
        weigh('2026-03-10', 92),
        weigh('2026-12-02', 88),
        weigh('2026-12-09', 87)
      );
      const d = build(logs, { timeframe: 'yearly' });
      expect(d.chart.points.map(p => p.valueText)).toEqual(['94.0', '92.0', '87.0']);
      expect(d.chart.points.map(p => p.pos)).toEqual([0, 2 / 11, 11 / 11]);
      expect(d.chart.points[0].label).toBe('Jan · latest 28 Jan · 94.0 kg');
      expect(d.chart.tag).toBe('Monthly latest');
      expect(d.chart.axisLabels).toHaveLength(12);
      // Facts read every reading of the year
      expect(d.closer?.highest.value).toBe('95.0');
      expect(d.closer?.countText).toBe('5');
      expect(d.closer?.changeText).toBe('−8.0 kg');
      expectFinite(d);
    });

    it('labels a month with its readings', () => {
      const d = build(logsOf(weigh('2026-12-01', 88), weigh('2026-12-12', 86)), {
        timeframe: 'monthly',
      });
      expect(d.chart.tag).toBe('Selected month');
      expect(d.chart.points[0].pos).toBe(0);
      expect(d.chart.axisLabels[0].text).toBe('1 Dec');
      expect(d.chart.axisLabels[d.chart.axisLabels.length - 1].text).toBe('31 Dec');
    });
  });

  describe('journey', () => {
    it('reads a loss journey that passed its goal', () => {
      const d = build(logsOf(weigh('2026-12-10', 87)));
      expect(d.journey).toMatchObject({
        changeValue: '−8.0',
        unit: 'kg',
        progressText: '100%',
        badge: 'Goal passed',
        statusText: 'Latest is 3.0 kg below your goal',
        goalLinkLabel: 'Review goal',
      });
      expect(d.journey?.track.points.map(p => p.label)).toEqual(['95 kg', '90 kg', '87 kg']);
      expect(d.chart.goal).toEqual({ value: 90, label: '90 kg goal' });
      expectFinite(d);
    });

    it('reads a loss journey in progress', () => {
      const d = build(logsOf(weigh('2026-12-10', 93)));
      expect(d.journey).toMatchObject({
        changeValue: '−2.0',
        progressText: '40%',
        badge: 'Weight loss goal',
        statusText: 'Latest is 3.0 kg above your goal',
      });
    });

    it('reads a gain journey', () => {
      const d = build(logsOf(weigh('2026-12-10', 66)), {
        userGoals: goals({ startWeightKg: 60, targetWeightKg: 70 }),
      });
      expect(d.journey).toMatchObject({
        changeValue: '+6.0',
        progressText: '60%',
        badge: 'Weight gain goal',
        statusText: 'Latest is 4.0 kg below your goal',
      });
      const past = build(logsOf(weigh('2026-12-10', 72)), {
        userGoals: goals({ startWeightKg: 60, targetWeightKg: 70 }),
      });
      expect(past.journey).toMatchObject({
        badge: 'Goal passed',
        progressText: '100%',
        statusText: 'Latest is 2.0 kg above your goal',
      });
    });

    it('says reached, not passed, when the reading meets the goal', () => {
      const d = build(logsOf(weigh('2026-12-10', 90)));
      expect(d.journey?.badge).toBe('Goal reached');
      expect(d.journey?.statusText).toBe('Latest is at your goal weight');
      // Goal and latest share a spot on the track
      const pts = d.journey!.track.points;
      expect(pts.find(p => p.key === 'goal')?.fraction).toBeCloseTo(
        pts.find(p => p.key === 'latest')!.fraction
      );
    });

    it('moving away from the goal is 0%, never negative', () => {
      const d = build(logsOf(weigh('2026-12-10', 97)));
      expect(d.journey?.progressText).toBe('0%');
      expect(d.journey?.changeValue).toBe('+2.0');
    });

    it('handles maintain goals without dividing by zero', () => {
      const d = build(logsOf(weigh('2026-12-10', 80.4)), {
        userGoals: goals({ startWeightKg: 80, targetWeightKg: 80 }),
      });
      expect(d.journey?.progressText).toBeNull();
      expect(d.journey?.badge).toBe('Maintaining weight');
      expect(d.journey?.statusText).toBe('Latest is 0.4 kg above your goal');
      expect(d.journey?.note).toMatch(/steady weight/);
      expectFinite(d);
      const exact = build(logsOf(weigh('2026-12-10', 80)), {
        userGoals: goals({ startWeightKg: 80, targetWeightKg: 80 }),
      });
      expect(exact.journey?.badge).toBe('Goal reached');
      expect(exact.journey?.changeValue).toBe('0.0');
      expectFinite(exact);
    });

    it('hides the goal parts without a goal', () => {
      const d = build(logsOf(weigh('2026-12-10', 87)), {
        userGoals: goals({ targetWeightKg: 0 }),
      });
      expect(d.chart.goal).toBeNull();
      expect(d.journey?.badge).toBeNull();
      expect(d.journey?.progressText).toBeNull();
      expect(d.journey?.track.hasGoal).toBe(false);
      expect(d.journey?.track.points.map(p => p.key)).toEqual(['start', 'latest']);
      expect(d.journey?.goalLinkLabel).toBe('Set a goal');
      expectFinite(d);
    });

    it('starts from the first weigh-in when no start weight is set', () => {
      const d = build(logsOf(weigh('2026-12-01', 92), weigh('2026-12-10', 91)), {
        userGoals: goals({ startWeightKg: undefined }),
      });
      expect(d.journey?.changeValue).toBe('−1.0');
    });
  });

  describe('BMI', () => {
    it('uses the BMI domain bands and the reading it is based on', () => {
      const d = build(logsOf(weigh('2026-12-10', 87)));
      expect(d.bmi).toMatchObject({
        state: 'ready',
        valueText: '26.3',
        bandIndex: 2,
        rangeLabel: 'Overweight range',
        heightText: '182 cm',
        basedOn: 'Based on 10 Dec',
      });
      if (d.bmi?.state === 'ready') {
        expect(d.bmi.markerFraction).toBeGreaterThan(0.5);
        expect(d.bmi.markerFraction).toBeLessThan(0.75);
        expect(d.bmi.bandLabels).toEqual(['Under 18.5', '18.5–24.9', '25–29.9', '30+']);
      }
    });

    it('places very high and very low values on the bar edges', () => {
      const hi = build(logsOf(weigh('2026-12-10', 200)));
      const lo = build(logsOf(weigh('2026-12-10', 40)));
      if (hi.bmi?.state === 'ready') expect(hi.bmi.markerFraction).toBeLessThanOrEqual(1);
      if (lo.bmi?.state === 'ready') {
        expect(lo.bmi.bandIndex).toBe(0);
        expect(lo.bmi.markerFraction).toBeGreaterThanOrEqual(0);
      }
    });

    it.each([undefined, 0, 50, 300, NaN])('shows no BMI for height %p', h => {
      const d = build(logsOf(weigh('2026-12-10', 87)), {
        userGoals: goals({ heightCm: h as number | undefined }),
      });
      expect(d.bmi).toEqual({ state: 'missingHeight', text: 'Add your height to see your BMI.' });
      expectFinite(d);
    });

    it('has no BMI card at all without a weight', () => {
      expect(build({}, { userGoals: goals({ heightCm: undefined }) }).bmi).toBeNull();
    });
  });

  describe('units and journal', () => {
    it('shows pounds when asked', () => {
      const d = build(logsOf(weigh('2026-12-09', 81), weigh('2026-12-10', 87)), { unit: 'lbs' });
      expect(d.hero.unit).toBe('lbs');
      expect(d.hero.valueText).toBe('191.8');
      expect(d.hero.delta?.text).toBe('+13.2 lbs');
      expect(d.chart.points.map(p => p.valueText)).toEqual(['178.6', '191.8']);
      expect(d.chart.goal?.label).toBe('198.4 lbs goal');
      expect(d.closer?.lowest.value).toBe('178.6');
      expect(d.journey?.unit).toBe('lbs');
      expect(d.journal.entries[0].unit).toBe('lbs');
      expectFinite(d);
    });

    it('lists entries newest first with date, time or "Time unavailable", and deltas', () => {
      const d = build(logsOf(weigh('2026-12-09', 81), weigh('2026-12-10', 87, 23)));
      expect(d.journal.countTag).toBe('2 entries');
      expect(d.journal.entries).toEqual([
        {
          key: expect.any(String),
          title: 'Thursday, 10 December',
          time: '11:39 PM',
          valueText: '87.0',
          unit: 'kg',
          deltaText: '+6.0 kg',
        },
        {
          key: expect.any(String),
          title: 'Wednesday, 9 December',
          time: 'Time unavailable',
          valueText: '81.0',
          unit: 'kg',
          deltaText: null,
        },
      ]);
    });

    it('measures the first entry of a period against the weigh-in before it', () => {
      const d = build(logsOf(weigh('2026-11-20', 90), weigh('2026-12-09', 88)));
      expect(d.journal.entries[0].deltaText).toBe('−2.0 kg');
      expect(d.hero.delta?.text).toBe('−2.0 kg');
    });

    it('ignores readings after today', () => {
      const d = build(logsOf(weigh('2026-12-20', 70), weigh('2026-12-10', 87)));
      expect(d.hero.valueText).toBe('87.0');
      expect(d.journal.entries).toHaveLength(1);
    });

    it('has Ria copy', () => {
      expect(build({}).ria.subtitle).toBe('Your body reflection');
    });
  });
});
