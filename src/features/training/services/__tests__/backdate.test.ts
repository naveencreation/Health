import { clampBackdatedStartMs, defaultBackdatedTime } from '../backdate';

describe('backdate', () => {
  it('defaults to an hour ago rounded down to 15 minutes', () => {
    expect(defaultBackdatedTime(new Date(2026, 11, 7, 14, 40).getTime())).toBe('13:30');
    expect(defaultBackdatedTime(new Date(2026, 11, 7, 9, 5).getTime())).toBe('08:00');
  });

  it('caps start so the workout has ended by now', () => {
    const now = new Date(2026, 11, 7, 10, 0).getTime();
    const future = new Date(2026, 11, 7, 18, 0).getTime();
    expect(clampBackdatedStartMs(future, 45 * 60, now)).toBe(now - 45 * 60_000);
  });

  it('leaves an earlier start untouched', () => {
    const now = new Date(2026, 11, 7, 10, 0).getTime();
    const past = new Date(2026, 11, 6, 18, 0).getTime();
    expect(clampBackdatedStartMs(past, 45 * 60, now)).toBe(past);
  });
});
