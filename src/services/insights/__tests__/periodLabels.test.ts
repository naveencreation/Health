import { buildPeriodRange } from '../periodRange';
import { emptyPeriodLabel, weekRangeLabel, withinPhrase } from '../periodLabels';

const week = (todayStr: string, offset: number) =>
  buildPeriodRange('weekly', offset, todayStr, {}).allDates;

describe('weekRangeLabel', () => {
  it('prints the design labels inside one month', () => {
    const dates = week('2026-11-25', 0); // Mon 23 - Sun 29 Nov
    expect(weekRangeLabel(dates, 'short')).toBe('23 – 29 Nov 2026');
    expect(weekRangeLabel(week('2026-12-10', 0), 'long')).toBe('7 – 13 December 2026');
  });

  it('repeats the month and the year when the week crosses them', () => {
    expect(weekRangeLabel(week('2026-12-02', 0), 'short')).toBe('30 Nov – 6 Dec 2026');
    expect(weekRangeLabel(week('2026-12-31', 0), 'long')).toBe('28 December 2026 – 3 January 2027');
  });
});

describe('emptyPeriodLabel', () => {
  it('uses the range for a week and the existing label for month and year', () => {
    expect(emptyPeriodLabel('weekly', week('2026-11-25', 0), 'x')).toBe('23 – 29 Nov 2026');
    expect(emptyPeriodLabel('monthly', [], 'November 2026')).toBe('November 2026');
    expect(emptyPeriodLabel('yearly', [], '2025')).toBe('2025');
  });
});

describe('withinPhrase', () => {
  it('names the dates the records are limited to', () => {
    expect(withinPhrase('weekly', week('2026-11-25', 0), '')).toBe('within 23–29 November');
    expect(withinPhrase('weekly', week('2026-12-02', 0), '')).toBe(
      'within 30 November – 6 December'
    );
    expect(withinPhrase('monthly', [], 'November 2026')).toBe('within November 2026');
    expect(withinPhrase('yearly', [], '2025')).toBe('within 2025');
  });
});
