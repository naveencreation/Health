import { renderHook } from '@testing-library/react-native';
import { useWeight } from '../useWeight';

let mockDailyLogData: any = {
  weightKg: 70.0,
  weightEntries: [
    { id: 'w_1', weightKg: 70.0, loggedAt: '2026-10-04T08:00:00Z' },
    { id: 'w_2', weightKg: 70.5, loggedAt: '2026-10-04T07:00:00Z' },
  ],
};

let mockGoalsData: any = {
  currentWeightKg: 70.0,
  startWeightKg: 75.0,
  targetWeightKg: 65.0,
  weightUnit: 'kg',
  heightCm: 178,
};

jest.mock('@/context', () => ({
  useDailyLog: () => ({
    selectedDate: '2026-10-04',
    currentLog: mockDailyLogData,
    dailyLogs: {
      '2026-10-04': mockDailyLogData,
      '2026-10-03': { weightKg: 70.8, weightEntries: [] },
    },
  }),
  useGoals: () => ({
    userGoals: mockGoalsData,
  }),
}));

describe('useWeight Hook', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDailyLogData = {
      weightKg: 70.0,
      weightEntries: [
        { id: 'w_1', weightKg: 70.0, loggedAt: '2026-10-04T08:00:00Z' },
        { id: 'w_2', weightKg: 70.5, loggedAt: '2026-10-04T07:00:00Z' },
      ],
    };
    mockGoalsData = {
      currentWeightKg: 70.0,
      startWeightKg: 75.0,
      targetWeightKg: 65.0,
      weightUnit: 'kg',
      heightCm: 178,
    };
  });

  test('computes weight metrics, progress percentage, and BMI correctly', async () => {
    const { result } = await renderHook(() => useWeight());

    expect(result.current.date).toBe('2026-10-04');
    expect(result.current.unit).toBe('kg');
    expect(result.current.currentWeightKg).toBe(70.0);
    expect(result.current.startWeightKg).toBe(75.0);
    expect(result.current.targetWeightKg).toBe(65.0);
    expect(result.current.displayCurrentWeight).toBe('70.0');
    // Start is 75, target is 65 (span 10). Current is 70 (lost 5kg). Progress = 50%
    expect(result.current.progressPercent).toBe(50);
    // Delta between entries: 70.0 - 70.5 = -0.5
    expect(result.current.deltaKg).toBe(-0.5);
    expect(result.current.isLoss).toBe(true);
    expect(result.current.isGain).toBe(false);
    expect(result.current.displayDelta).toBe('0.5');
    // Loss goal (75 to 65), weight dropped: the change moves toward the goal
    expect(result.current.deltaTowardGoal).toBe(true);
    // BMI: 70 / (1.78 * 1.78) = 22.1
    expect(result.current.bmi).toBe(22.1);
    expect(result.current.bmiCategory?.name).toBe('Normal');
  });

  test('deltaTowardGoal follows the goal direction, not the sign of the change', async () => {
    // Gain goal (60 to 70) while the weight dropped 0.5: away from the goal
    mockGoalsData = { ...mockGoalsData, startWeightKg: 60, targetWeightKg: 70 };
    const { result } = await renderHook(() => useWeight());
    expect(result.current.isLoss).toBe(true);
    expect(result.current.deltaTowardGoal).toBe(false);
  });

  test('handles lbs conversion accurately', async () => {
    mockGoalsData = {
      ...mockGoalsData,
      weightUnit: 'lbs',
    };

    const { result } = await renderHook(() => useWeight());

    expect(result.current.unit).toBe('lbs');
    // 70 kg * 2.20462 = 154.3 lbs
    expect(result.current.displayCurrentWeight).toBe('154.3');
  });
});
