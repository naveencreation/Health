import {
  formatTimedSet,
  formatDurationMin,
  formatRestClock,
  formatSessionDate,
  formatVolume,
} from '../trainingFormat';

describe('trainingFormat', () => {
  const now = new Date(2026, 11, 7);

  it('formats session dates, adding the year only outside the current year', () => {
    expect(formatSessionDate('2026-12-04', now)).toBe('Fri 4 Dec');
    expect(formatSessionDate('2025-12-04', now)).toBe('Thu 4 Dec 2025');
    expect(formatSessionDate(new Date(2026, 11, 4, 18, 30).toISOString(), now)).toBe('Fri 4 Dec');
    expect(formatSessionDate('garbage', now)).toBe('');
  });

  it('formats durations', () => {
    expect(formatDurationMin(52 * 60)).toBe('52 min');
    expect(formatDurationMin(75 * 60)).toBe('1 h 15 min');
    expect(formatDurationMin(120 * 60)).toBe('2 h');
    expect(formatDurationMin(-5)).toBe('0 min');
  });

  it('formats volume in kg and lb', () => {
    expect(formatVolume(850)).toBe('850 kg');
    expect(formatVolume(10500)).toBe('10.5 t');
    expect(formatVolume(848, 'lbs')).toBe('1,870 lb');
    expect(formatVolume(10500, 'lbs')).toBe('23.1k lb');
  });

  it('formats the rest clock', () => {
    expect(formatRestClock(90)).toBe('1:30');
    expect(formatRestClock(5)).toBe('0:05');
    expect(formatRestClock(-3)).toBe('0:00');
  });
});

describe('formatTimedSet', () => {
  it('shows m:ss, never raw seconds', () => {
    expect(formatTimedSet({ durationSec: 600 })).toBe('10:00');
    expect(formatTimedSet({ durationSec: 45 })).toBe('0:45');
  });
  it('adds the distance when logged', () => {
    expect(formatTimedSet({ durationSec: 1500, distanceKm: 5 })).toBe('5 km · 25:00');
    expect(formatTimedSet({ durationSec: 600, distanceKm: 0 })).toBe('10:00');
  });
});
