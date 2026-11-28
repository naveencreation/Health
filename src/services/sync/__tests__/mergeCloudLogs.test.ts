import { mergeCloudLogs, cloudLogsFromDocs } from '../mergeCloudLogs';
import type { DailyLog } from '@/types';

const meal = (id: string) => ({ id }) as any;
const log = (date: string, p: Partial<DailyLog> = {}): DailyLog => ({
  date,
  meals: [],
  waterMl: 0,
  steps: 0,
  activities: [],
  ...p,
});

describe('mergeCloudLogs', () => {
  const d = '2026-01-02';

  it('pending date keeps local log entirely', () => {
    const local = { [d]: log(d, { meals: [meal('offline')], waterMl: 100 }) };
    const cloud = { [d]: log(d, { meals: [meal('cloud')], waterMl: 500, steps: 9 }) };
    const out = mergeCloudLogs(local, cloud, new Set([d]));
    expect(out[d]).toBe(local[d]);
  });

  it('non-pending date: cloud meals win, water/steps max, longer water entries', () => {
    const local = {
      [d]: log(d, {
        meals: [meal('l')],
        waterMl: 900,
        steps: 1,
        waterEntries: [{ id: 'a' }, { id: 'b' }] as any,
        activities: [{ id: 'la' }] as any,
      }),
    };
    const cloud = {
      [d]: log(d, {
        meals: [meal('c')],
        waterMl: 500,
        steps: 7,
        waterEntries: [{ id: 'a' }] as any,
      }),
    };
    const out = mergeCloudLogs(local, cloud, new Set())[d];
    expect(out.meals).toEqual([meal('c')]);
    expect(out.waterMl).toBe(900);
    expect(out.steps).toBe(7);
    expect(out.waterEntries).toHaveLength(2);
    expect(out.activities).toEqual([{ id: 'la' }]);
  });

  it('keeps local-only and cloud-only dates', () => {
    const local = { '2026-01-01': log('2026-01-01') };
    const cloud = { '2026-01-03': log('2026-01-03') };
    const out = mergeCloudLogs(local, cloud, new Set(['2026-01-01']));
    expect(Object.keys(out).sort()).toEqual(['2026-01-01', '2026-01-03']);
  });

  it('empty pending set matches cloud-wins behaviour; local meals kept if cloud empty', () => {
    const local = { [d]: log(d, { meals: [meal('l')] }) };
    const cloud = { [d]: log(d) };
    expect(mergeCloudLogs(local, cloud, new Set())[d].meals).toEqual([meal('l')]);
  });

  it('weight and step entries (and weightKg) always come from the cloud copy', () => {
    const local = {
      [d]: log(d, {
        weightKg: 80,
        weightEntries: [{ id: 'lw' }] as any,
        stepEntries: [{ id: 'ls' }] as any,
      }),
    };
    const cloud = {
      [d]: log(d, { weightKg: 70, weightEntries: [{ id: 'cw' }] as any, stepEntries: [] }),
    };
    const out = mergeCloudLogs(local, cloud, new Set())[d];
    expect(out.weightKg).toBe(70);
    expect(out.weightEntries).toEqual([{ id: 'cw' }]);
    expect(out.stepEntries).toEqual([]);
  });

  it('equal water entry counts prefer the cloud list; a larger local list wins', () => {
    const mk = (n: number, tag: string) =>
      Array.from({ length: n }, (_, i) => ({ id: `${tag}${i}` })) as any;
    const local = { [d]: log(d, { waterEntries: mk(2, 'l') }) };
    expect(
      mergeCloudLogs(local, { [d]: log(d, { waterEntries: mk(2, 'c') }) }, new Set())[d]
        .waterEntries
    ).toEqual(mk(2, 'c'));
    expect(
      mergeCloudLogs(local, { [d]: log(d, { waterEntries: mk(1, 'c') }) }, new Set())[d]
        .waterEntries
    ).toEqual(mk(2, 'l'));
  });
});

describe('cloudLogsFromDocs', () => {
  const docOf = (id: string, data: object) => ({ id, data: () => data });

  it('drops future-dated docs and reports sample-data docs', () => {
    const { logs, mockDates } = cloudLogsFromDocs(
      [
        docOf('2026-01-02', {
          date: '2026-01-02',
          meals: [],
          waterMl: 5,
          steps: 0,
          activities: [],
        }),
        docOf('2026-01-09', {
          date: '2026-01-09',
          meals: [],
          waterMl: 0,
          steps: 0,
          activities: [],
        }),
        docOf('2026-01-01', {
          date: '2026-01-01',
          meals: [{ id: 'sample_1' }],
          waterMl: 1250,
          steps: 4620,
          activities: [],
        }),
      ],
      '2026-01-05'
    );
    expect(Object.keys(logs).sort()).toEqual(['2026-01-01', '2026-01-02']);
    expect(logs['2026-01-01'].meals).toEqual([]);
    expect(logs['2026-01-01'].waterMl).toBe(0);
    expect(mockDates).toEqual(['2026-01-01']);
  });
});
