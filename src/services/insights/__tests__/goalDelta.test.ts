import { goalDelta } from '../goalDelta';

describe('goalDelta', () => {
  it('reads above, below and on goal', () => {
    expect(goalDelta(6791, 6000)).toEqual({ direction: 'above', percent: 13, text: '13% above your goal' });
    expect(goalDelta(5520, 6000)?.text).toBe('8% below your goal');
    expect(goalDelta(6010, 6000)).toEqual({ direction: 'on', percent: 0, text: 'Right on your goal' });
  });
  it('takes another goal word', () => {
    expect(goalDelta(6594, 6000, 'daily goal')?.text).toBe('10% above daily goal');
    expect(goalDelta(6000, 6000, 'daily goal')?.text).toBe('Right on daily goal');
  });
  it('returns null without a goal', () => {
    expect(goalDelta(100, 0)).toBeNull();
  });
});
