import { buildCircuitPhases, circuitTotalSec, clock, phaseExerciseIndex } from '../circuitMath';
import type { Circuit } from '../trainingLocal';

const c: Circuit = {
  id: 'c',
  name: 'Core',
  rounds: 2,
  roundRestSec: 60,
  steps: [
    { name: 'Plank', workSec: 40, restSec: 15 },
    { name: 'Twist', workSec: 40, restSec: 15 },
  ],
};

describe('circuitMath', () => {
  it('builds lead, work, rest and round-rest phases', () => {
    const p = buildCircuitPhases(c, 5);
    expect(p.map(x => x.kind)).toEqual([
      'lead',
      'work',
      'rest',
      'work',
      'round',
      'work',
      'rest',
      'work',
    ]);
    expect(buildCircuitPhases(c, 0)[0].kind).toBe('work');
  });
  it('skips the rest after the last step of a round and a zero rest', () => {
    const p = buildCircuitPhases(
      {
        ...c,
        roundRestSec: 0,
        steps: [
          { name: 'A', workSec: 30, restSec: 0 },
          { name: 'B', workSec: 30, restSec: 0 },
        ],
      },
      0
    );
    expect(p.every(x => x.kind === 'work')).toBe(true);
  });
  it('totals the circuit', () => {
    // per round: 40+15+40 = 95, two rounds = 190, plus one round rest 60
    expect(circuitTotalSec(c)).toBe(250);
    expect(circuitTotalSec({ ...c, rounds: 1 })).toBe(95);
  });
  it('formats a clock', () => {
    expect(clock(75)).toBe('1:15');
    expect(clock(-3)).toBe('0:00');
  });
  it('shows the next exercise during a rest', () => {
    const p = buildCircuitPhases(c, 5);
    expect(phaseExerciseIndex(c, p[0])).toBe(0);
    expect(phaseExerciseIndex(c, p[2])).toBe(1);
    expect(phaseExerciseIndex(c, p[4])).toBe(0);
  });
});
