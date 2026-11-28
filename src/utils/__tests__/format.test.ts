import {
  fmtCompact,
  fmtDuration,
  fmtInt,
  fmtLitres,
  formatDayHeader,
  formatTime12h,
} from '../format';
import { toDateString } from '../dateUtils';

describe('format', () => {
  it('formats integers and litres', () => {
    expect(fmtInt(1234.6)).toBe((1235).toLocaleString());
    expect(fmtLitres(2500, 2)).toBe('2.5');
    expect(fmtLitres(2000)).toBe('2');
  });

  it('compacts thousands with a lowercase k', () => {
    expect(fmtCompact(950)).toBe('950');
    expect(fmtCompact(1234)).toBe('1.2k');
    expect(fmtCompact(12400)).toBe('12k');
    expect(fmtCompact(5432, 10000)).toBe((5432).toLocaleString());
  });

  it('formats 12-hour time with the caller fallback', () => {
    expect(formatTime12h(new Date(2026, 0, 1, 0, 5))).toBe('12:05 AM');
    expect(formatTime12h(new Date(2026, 0, 1, 13, 30))).toBe('1:30 PM');
    expect(formatTime12h(undefined, '08:00 AM')).toBe('08:00 AM');
    expect(formatTime12h('not a date', '')).toBe('');
  });

  it('builds Today / Yesterday / plain day headers', () => {
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    expect(formatDayHeader(toDateString(today))).toMatch(/^Today, [A-Z][a-z]{2} \d{1,2}, \d{4}$/);
    expect(formatDayHeader(toDateString(yesterday))).toMatch(/^Yesterday, /);
    expect(formatDayHeader('2020-12-19')).toBe('Dec 19, 2020');
    expect(formatDayHeader('2020-12-19', { weekday: true })).toBe('Saturday, Dec 19, 2020');
  });

  it('formats durations, keeping or dropping zero minutes on whole hours', () => {
    expect(fmtDuration(0)).toBe('0m');
    expect(fmtDuration(45)).toBe('45m');
    expect(fmtDuration(65)).toBe('1h 5m');
    expect(fmtDuration(60)).toBe('1h');
    expect(fmtDuration(60, { keepZeroMinutes: true })).toBe('1h 0m');
    expect(fmtDuration(-5)).toBe('0m');
  });
});
