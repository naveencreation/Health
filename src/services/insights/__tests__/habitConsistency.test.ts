import {
  buildMonthCalendar,
  cellLevel,
  countHabitDays,
  coverageShade,
  habitCount,
  habitFlags,
  monthCoverage,
  monthOffsetFor,
} from '../habitConsistency';
import { datesOfMonth } from '../periodBreakdown';

const meal = { name: 'Dal', calories: 300 };
const logs: any = {
  '2026-11-01': { meals: [meal], waterMl: 500, steps: 4000 },
  '2026-11-02': { meals: [meal], waterMl: 0, steps: 100 },
  '2026-11-03': { meals: [], waterMl: 800, steps: 0 },
  '2026-11-04': { meals: [], waterMl: 0, steps: 0 },
  '2026-11-19': { meals: [meal], waterMl: 100, steps: 100 }, // after today: ignored
};
const TODAY = '2026-11-04';

describe('habitFlags', () => {
  it('counts a meal item, water and steps above zero', () => {
    expect(habitFlags(logs['2026-11-01'])).toEqual({ food: true, water: true, steps: true });
    expect(habitFlags(logs['2026-11-03'])).toEqual({ food: false, water: true, steps: false });
    expect(habitFlags(undefined)).toEqual({ food: false, water: false, steps: false });
    expect(habitCount(habitFlags(logs['2026-11-02']))).toBe(2);
  });
});

describe('buildMonthCalendar', () => {
  const cal = buildMonthCalendar(datesOfMonth(2026, 10), logs, TODAY);
  it('starts a Monday-first grid: 1 Nov 2026 is a Sunday, so six blanks', () => {
    expect(cal.leadingBlanks).toBe(6);
    expect(cal.cells).toHaveLength(30);
    expect(cal.cells[0].day).toBe(1);
  });
  it('counts habits per day and leaves future days empty', () => {
    expect(cal.cells[0].count).toBe(3);
    expect(cal.cells[1].count).toBe(2);
    expect(cal.cells[3].count).toBe(0);
    expect(cal.cells[18].flags).toBeNull();
    expect(cal.cells[18].count).toBe(0);
  });
  it('has no blanks when the month starts on a Monday', () => {
    expect(buildMonthCalendar(datesOfMonth(2026, 5), {}, TODAY).leadingBlanks).toBe(0);
  });
  it('levels: all gives 0-3, one habit 0 or 1, future null', () => {
    expect(cellLevel(cal.cells[0], 'all')).toBe(3);
    expect(cellLevel(cal.cells[1], 'food')).toBe(1);
    expect(cellLevel(cal.cells[1], 'water')).toBe(0);
    expect(cellLevel(cal.cells[10], 'all')).toBeNull();
  });
});

describe('countHabitDays', () => {
  it('counts logged days among those that have started', () => {
    expect(countHabitDays(datesOfMonth(2026, 10), logs, TODAY)).toEqual({
      food: 2,
      water: 2,
      steps: 2,
      elapsed: 4,
    });
  });
});

describe('monthCoverage', () => {
  const months = [datesOfMonth(2026, 10), datesOfMonth(2026, 11)];
  it('gives the share of started days, and null for a month ahead', () => {
    const all = monthCoverage(months, logs, TODAY, 'all');
    expect(all[0]).toMatchObject({ elapsed: 4, logged: 6, possible: 12, ratio: 0.5 });
    expect(all[1]).toEqual({ elapsed: 0, logged: 0, possible: 0, ratio: null });
    expect(monthCoverage(months, logs, TODAY, 'food')[0]).toMatchObject({ logged: 2, possible: 4 });
  });
  it('shades at 85% and 65%', () => {
    expect(coverageShade(0.85)).toBe(2);
    expect(coverageShade(0.84)).toBe(1);
    expect(coverageShade(0.65)).toBe(1);
    expect(coverageShade(0.64)).toBe(0);
  });
});

describe('monthOffsetFor', () => {
  it('counts months back from today', () => {
    expect(monthOffsetFor(2026, 10, '2026-11-18')).toBe(0);
    expect(monthOffsetFor(2026, 0, '2026-11-18')).toBe(-10);
    expect(monthOffsetFor(2025, 11, '2026-11-18')).toBe(-11);
  });
});
