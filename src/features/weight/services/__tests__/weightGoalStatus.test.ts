import { changeIsTowardGoal, weightGoalStatus } from '../weightGoalStatus';

describe('weightGoalStatus', () => {
  test('loss goal in progress', () => {
    expect(weightGoalStatus(90, 87, 80)).toEqual({
      goalReached: false,
      toGoKg: 7,
      pastGoalKg: 0,
      totalChangeKg: -3,
      changeTowardGoal: true,
    });
  });

  test('loss goal reached exactly and when passed', () => {
    expect(weightGoalStatus(90, 80, 80).goalReached).toBe(true);
    const past = weightGoalStatus(90, 78.5, 80);
    expect(past.goalReached).toBe(true);
    expect(past.toGoKg).toBe(0);
    expect(past.changeTowardGoal).toBe(true);
  });

  test('loss goal moving away', () => {
    const s = weightGoalStatus(90, 91.2, 80);
    expect(s.goalReached).toBe(false);
    expect(s.totalChangeKg).toBe(1.2);
    expect(s.changeTowardGoal).toBe(false);
    expect(s.toGoKg).toBe(11.2);
  });

  test('gain goal', () => {
    expect(weightGoalStatus(60, 62, 65)).toEqual({
      goalReached: false,
      toGoKg: 3,
      pastGoalKg: 0,
      totalChangeKg: 2,
      changeTowardGoal: true,
    });
    expect(weightGoalStatus(60, 65.4, 65).goalReached).toBe(true);
    expect(weightGoalStatus(60, 65.4, 65).toGoKg).toBe(0);
    expect(weightGoalStatus(60, 59, 65).changeTowardGoal).toBe(false);
  });

  test('equal start and target is reached within 0.05 kg', () => {
    expect(weightGoalStatus(70, 70.04, 70).goalReached).toBe(true);
    const off = weightGoalStatus(70, 70.5, 70);
    expect(off.goalReached).toBe(false);
    expect(off.toGoKg).toBe(0.5);
    expect(off.changeTowardGoal).toBe(false);
  });

  test('rounding and zero change', () => {
    const s = weightGoalStatus(80, 80, 75);
    expect(s.totalChangeKg).toBe(0);
    expect(s.changeTowardGoal).toBe(false);
    expect(weightGoalStatus(80, 79.96, 75).totalChangeKg).toBe(0);
    expect(weightGoalStatus(80, 75.04, 75).toGoKg).toBe(0.1);
    expect(weightGoalStatus(80, 77.26, 75).toGoKg).toBe(2.3);
  });
});

describe('weightGoalStatus pastGoalKg', () => {
  test('loss goal: distance below the target', () => {
    expect(weightGoalStatus(90, 78.5, 80).pastGoalKg).toBe(1.5);
  });
  test('gain goal: distance above the target', () => {
    expect(weightGoalStatus(60, 66.2, 65).pastGoalKg).toBe(1.2);
  });
  test('0 exactly at the goal, before it and for maintain goals', () => {
    expect(weightGoalStatus(90, 80, 80).pastGoalKg).toBe(0);
    expect(weightGoalStatus(90, 85, 80).pastGoalKg).toBe(0);
    expect(weightGoalStatus(80, 80.3, 80).pastGoalKg).toBe(0);
  });
});

describe('changeIsTowardGoal', () => {
  test('loss goal wants a negative change', () => {
    expect(changeIsTowardGoal(90, 80, -0.5)).toBe(true);
    expect(changeIsTowardGoal(90, 80, 0.5)).toBe(false);
  });

  test('gain goal wants a positive change', () => {
    expect(changeIsTowardGoal(70, 80, 0.5)).toBe(true);
    expect(changeIsTowardGoal(70, 80, -0.5)).toBe(false);
  });

  test('no change and maintain goals are never toward the goal', () => {
    expect(changeIsTowardGoal(90, 80, 0)).toBe(false);
    expect(changeIsTowardGoal(80, 80, 0.5)).toBe(false);
    expect(changeIsTowardGoal(80, 80, -0.5)).toBe(false);
  });
});
