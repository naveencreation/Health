import { BIOMETRIC_DEFAULTS } from '@/constants/biometricDefaults';
import { StepLogEntry } from '@/types';
import {
  calculateE1rm,
  calculateSessionVolumeKg,
  calculateSetVolumeKg,
  calculateTargetLoadFromRpe,
  computeStepOverlapKcal,
  estimateWorkoutCalories,
  isCardioType,
  isWorkoutAddBackDefaultOn,
  resolveDefaultRestSec,
  rirToRpe,
  rpeToRir,
  sessionDurationSec,
  totalCardioSec,
} from '../trainingMath';

describe('trainingMath domain engine', () => {
  it('computes Epley e1RM with exact 1-rep guard and 12-rep cap', () => {
    expect(calculateE1rm(100, 1)).toBe(100);
    expect(calculateE1rm(100, 5)).toBe(116.7);
    expect(calculateE1rm(100, 20)).toBe(calculateE1rm(100, 12));
    expect(calculateE1rm(0, 5)).toBe(0);
    expect(calculateE1rm(-50, 5)).toBe(0);
    expect(calculateE1rm(100, 0)).toBe(0);
  });

  it('uses RTS %1RM table when RPE is provided and computes target loads', () => {
    expect(calculateE1rm(100, 1, 10)).toBe(100);
    expect(calculateE1rm(86.3, 5, 10)).toBeCloseTo(100, 0);
    expect(rpeToRir(8.5)).toBe(1.5);
    expect(rirToRpe(2)).toBe(8);
    expect(calculateTargetLoadFromRpe(100, 5, 8, 2.5)).toBe(80);
    expect(calculateTargetLoadFromRpe(225, 5, 8, 5)).toBe(180);
  });

  it('excludes warm-up sets and handles bodyweight/assisted set volume', () => {
    expect(calculateSetVolumeKg({ kind: 'W', weightKg: 60, reps: 10 }, 'weight_reps', 72)).toBe(0);
    expect(calculateSetVolumeKg({ kind: 'N', weightKg: 80, reps: 5 }, 'weight_reps', 72)).toBe(400);
    expect(
      calculateSetVolumeKg({ kind: 'N', weightKg: 10, reps: 10 }, 'bodyweight_reps', 70, 0.65)
    ).toBe(555);
    expect(calculateSetVolumeKg({ kind: 'N', weightKg: 20, reps: 10 }, 'assisted', 70)).toBe(500);
    expect(calculateSetVolumeKg({ kind: 'N', weightKg: -20, reps: 10 }, 'assisted', 70)).toBe(500);

    const sessVol = calculateSessionVolumeKg(
      [
        {
          exerciseId: 'bench-press',
          exerciseType: 'weight_reps',
          sets: [
            { kind: 'W', weightKg: 40, reps: 10, done: true },
            { kind: 'N', weightKg: 80, reps: 5, done: true },
            { kind: 'N', weightKg: 80, reps: 5, done: false },
          ],
        },
      ],
      72
    );
    expect(sessVol).toBe(400);
  });

  it('enforces 4-level rest override precedence with 120s compound / 90s isolation defaults', () => {
    expect(resolveDefaultRestSec({ isCompound: true })).toBe(120);
    expect(resolveDefaultRestSec({ isCompound: false })).toBe(90);
    expect(
      resolveDefaultRestSec({
        isCompound: true,
        defaultRestCompoundSec: 150,
        catalogDefaultRestSec: 135,
        exerciseUserOverrideSec: 105,
      })
    ).toBe(105);
    expect(
      resolveDefaultRestSec({
        isCompound: true,
        exerciseUserOverrideSec: 105,
        routineExerciseRestSec: 75,
        setRestOverrideSec: 60,
      })
    ).toBe(60);
  });

  it('computes time-proportional Health Connect step overlap and ignores synthetic/manual rows', () => {
    const stepLogs: StepLogEntry[] = [
      {
        id: 'hc_2026-12-06_18',
        steps: 1000,
        durationMinutes: 10,
        distanceKm: 0.76,
        caloriesBurned: 40,
        loggedAt: '2026-12-06T18:59:00.000Z',
        source: 'health_connect',
        startTime: '2026-12-06T18:00:00.000Z',
        endTime: '2026-12-06T19:00:00.000Z',
      },
      {
        id: 'synth_2026-12-06_1',
        steps: 2000,
        durationMinutes: 20,
        distanceKm: 1.52,
        caloriesBurned: 80,
        loggedAt: '2026-12-06T18:20:00.000Z',
        source: 'synthetic',
      },
    ];

    // 30 minutes overlap inside a 60-minute HC bucket -> 50% of 40 = 20 kcal deducted
    expect(
      computeStepOverlapKcal('2026-12-06T18:15:00.000Z', '2026-12-06T18:45:00.000Z', stepLogs)
    ).toBe(20);

    const est = estimateWorkoutCalories({
      startedAt: '2026-12-06T18:15:00.000Z',
      endedAt: '2026-12-06T18:45:00.000Z',
      durationSec: 1800,
      exercises: [
        {
          exerciseId: 'bench-press',
          exerciseType: 'weight_reps',
          sets: [{ kind: 'N', weightKg: 80, reps: 8, done: true }],
        },
      ],
      bodyWeightKg: 72,
      metByExerciseId: { 'bench-press': 5.5 },
      stepEntries: stepLogs,
    });
    // Net MET 4.5 * 72 * 0.5h * 0.85 = 137.7 -> 138 kcal; overlap 20 -> counted 118
    expect(est.estimatedNetKcal).toBe(138);
    expect(est.overlapStepsKcal).toBe(20);
    expect(est.countedKcal).toBe(118);
  });

  it('defaults workout calorie add-back to Off for moderate+ TDEE multipliers (Option C2)', () => {
    expect(isWorkoutAddBackDefaultOn('sedentary')).toBe(true);
    expect(isWorkoutAddBackDefaultOn('lightly_active')).toBe(true);
    expect(isWorkoutAddBackDefaultOn('moderately_active')).toBe(false);
    expect(isWorkoutAddBackDefaultOn('very_active')).toBe(false);
    expect(isWorkoutAddBackDefaultOn(undefined)).toBe(false);
  });

  it('derives step overlap from steps at the shared 0.04 kcal/step factor, not caloriesBurned', () => {
    const entries: StepLogEntry[] = [
      {
        id: 'hc_x',
        steps: 1000,
        durationMinutes: 10,
        distanceKm: 0.76,
        caloriesBurned: 999,
        loggedAt: '2026-12-06T18:59:00.000Z',
        source: 'health_connect',
        startTime: '2026-12-06T18:00:00.000Z',
        endTime: '2026-12-06T19:00:00.000Z',
      },
    ];
    // 50% of stepBurnKcal(1000) = 40 -> 20
    expect(
      computeStepOverlapKcal('2026-12-06T18:15:00.000Z', '2026-12-06T18:45:00.000Z', entries)
    ).toBe(20);
  });

  it('falls back to the biometric default body weight when none is given', () => {
    const est = estimateWorkoutCalories({
      startedAt: '2026-12-06T18:00:00.000Z',
      endedAt: '2026-12-06T19:00:00.000Z',
      durationSec: 3600,
      exercises: [
        {
          exerciseId: 'a',
          exerciseType: 'weight_reps',
          sets: [{ kind: 'N', weightKg: 10, reps: 10, done: true }],
        },
      ],
      bodyWeightKg: 0,
      metByExerciseId: { a: 5 },
    });
    // net MET 4 * 68 kg * 1h * 0.85
    expect(est.estimatedNetKcal).toBe(Math.round(4 * BIOMETRIC_DEFAULTS.currentWeightKg * 0.85));
  });

  describe('cardio sets', () => {
    const run = {
      exerciseId: 'run',
      exerciseType: 'distance_duration' as const,
      sets: [
        { kind: 'N' as const, durationSec: 600, done: true },
        { kind: 'N' as const, durationSec: 600, done: true },
        { kind: 'N' as const, durationSec: 600, done: true },
      ],
    };

    it('identifies cardio and totals only completed non-warm-up durations', () => {
      expect(isCardioType('distance_duration')).toBe(true);
      expect(isCardioType('duration')).toBe(false);
      const withExtras = {
        ...run,
        sets: [
          ...run.sets,
          { kind: 'W' as const, durationSec: 300, done: true },
          { kind: 'N' as const, durationSec: 300, done: false },
        ],
      };
      expect(totalCardioSec([withExtras])).toBe(1800);
    });

    it('session duration is never shorter than the cardio logged', () => {
      expect(sessionDurationSec(60, [run])).toBe(1800);
      expect(sessionDurationSec(2400, [run])).toBe(2400);
    });

    it('excludes cardio from kg volume', () => {
      expect(calculateSessionVolumeKg([run], 80)).toBe(0);
    });

    it('estimates cardio kcal from its duration and MET', () => {
      const est = estimateWorkoutCalories({
        startedAt: '2026-12-06T18:00:00.000Z',
        endedAt: '2026-12-06T18:01:00.000Z',
        durationSec: 1800,
        exercises: [run],
        bodyWeightKg: 80,
        metByExerciseId: { run: 8 },
      });
      // gross 8 * 80 * 0.5 h = 320, net (8 - 1) * 80 * 0.5 = 280, no duty factor for a continuous run
      expect(est.estimatedGrossKcal).toBe(320);
      expect(est.estimatedNetKcal).toBe(280);
      expect(est.avgMet).toBe(8);
    });

    it('splits a mixed session: cardio by its clock, strength by the remaining time', () => {
      const lift = {
        exerciseId: 'a',
        exerciseType: 'weight_reps' as const,
        sets: [{ kind: 'N' as const, weightKg: 10, reps: 10, done: true }],
      };
      const est = estimateWorkoutCalories({
        startedAt: '2026-12-06T18:00:00.000Z',
        endedAt: '2026-12-06T19:00:00.000Z',
        durationSec: 3600,
        exercises: [lift, run],
        bodyWeightKg: 80,
        metByExerciseId: { a: 5, run: 8 },
      });
      // strength: net 4 * 80 * 0.5 h * 0.85 = 136; cardio net 7 * 80 * 0.5 = 280
      expect(est.estimatedNetKcal).toBe(416);
    });
  });
});
