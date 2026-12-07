import { estimateRoutineMinutes } from '../routineEstimate';

describe('estimateRoutineMinutes', () => {
  it('is 0 for an empty routine', () => {
    expect(estimateRoutineMinutes([])).toBe(0);
  });

  it('adds work and rest per set and rounds to 5 minutes', () => {
    // 3 sets x (45 + 90) = 405 s = 6.75 min -> 5
    expect(estimateRoutineMinutes([{ sets: 3, restSec: 90 }])).toBe(5);
    // 5 exercises x 3 sets x (45 + 105) = 2250 s = 37.5 min -> 40
    expect(estimateRoutineMinutes(Array(5).fill({ sets: 3, restSec: 105 }))).toBe(40);
  });

  it('assumes 90 s rest when none is set', () => {
    expect(estimateRoutineMinutes([{ sets: 4 }])).toBe(10);
  });
});
