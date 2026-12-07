import fs from 'fs';
import path from 'path';
import type {
  ExerciseDefinition,
  GymProfile,
  Routine,
  TrainingMetaState,
  WorkoutSession,
} from '@/types/training';
import { TRAINING_COLLECTIONS } from '../trainingKeys';
import {
  customExerciseFromFirestore,
  customExerciseToFirestore,
  gymProfileFromFirestore,
  gymProfileToFirestore,
  routineFromFirestore,
  routineToFirestore,
  trainingMetaFromFirestore,
  trainingMetaToFirestore,
  workoutSessionFromFirestore,
  workoutSessionToFirestore,
} from '../trainingSchemas';

const rulesText = fs.readFileSync(path.join(__dirname, '../../../../firestore.rules'), 'utf8');

function validatorBody(validator: string): string {
  const start = rulesText.indexOf(`function ${validator}(`);
  if (start < 0) throw new Error(`validator ${validator} not found in firestore.rules`);
  const end = rulesText.indexOf('\n    }', start);
  return end > start ? rulesText.slice(start, end + 6) : rulesText.slice(start);
}

function allowedKeys(validator: string): string[] {
  const body = validatorBody(validator);
  const m = /keys\(\)\.hasOnly\(\[([\s\S]*?)\]\)/.exec(body);
  if (!m) throw new Error(`no hasOnly list in ${validator}`);
  return [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]);
}

function expectKeysAllowed(payload: Record<string, unknown>, validator: string) {
  const allowed = allowedKeys(validator);
  expect(allowed.length).toBeGreaterThan(0);
  const disallowed = Object.keys(payload).filter(k => !allowed.includes(k));
  expect(disallowed).toEqual([]);
  const missing = allowed.filter(k => !(k in payload));
  expect(missing).toEqual([]);
}

describe('trainingSchemas align with firestore.rules allowlists', () => {
  it('declares 1:1 subcollection match blocks and validators for all 5 training entities', () => {
    const pairs: [string, string][] = [
      [TRAINING_COLLECTIONS.sessions, 'isValidWorkoutSessionDoc'],
      [TRAINING_COLLECTIONS.routines, 'isValidRoutineDoc'],
      [TRAINING_COLLECTIONS.customExercises, 'isValidCustomExerciseDoc'],
      [TRAINING_COLLECTIONS.gymProfiles, 'isValidGymProfileDoc'],
      [TRAINING_COLLECTIONS.meta, 'isValidTrainingMetaDoc'],
    ];
    for (const [col, fn] of pairs) {
      expect(rulesText).toContain(`match /${col}/`);
      expect(rulesText).toContain(`${fn}()`);
    }
  });

  it('workoutSessionToFirestore stays within isValidWorkoutSessionDoc', () => {
    const session: WorkoutSession = {
      id: 'sess_1',
      date: '2026-12-06',
      name: 'Push Day',
      routineId: 'rout_push',
      startedAt: '2026-12-06T18:00:00.000Z',
      endedAt: '2026-12-06T18:45:00.000Z',
      durationSec: 2700,
      exercises: [],
      totalVolumeKg: 3500,
      completedSets: 12,
      estimatedGrossKcal: 260,
      estimatedNetKcal: 210,
      overlapStepsKcal: 15,
      countedKcal: 195,
      prCount: 2,
      prRecords: [
        {
          kind: 'weight',
          exerciseId: 'bench-press',
          exerciseName: 'Bench Press',
          setId: 'set_1',
          weightKg: 100,
          reps: 5,
          value: 100,
        },
      ],
      bodyWeightKg: 74.5,
      feeling: 'okay',
      note: 'Good pace',
      backdated: false,
      deleted: false,
      updatedAt: '2026-12-06T18:45:00.000Z',
    };
    const payload = workoutSessionToFirestore(session);
    expectKeysAllowed(payload, 'isValidWorkoutSessionDoc');
    const hydrated = workoutSessionFromFirestore(payload);
    expect(hydrated?.id).toBe('sess_1');
    expect(hydrated?.bodyWeightKg).toBe(74.5);
    expect(hydrated?.prRecords).toHaveLength(1);
    const rules = validatorBody('isValidWorkoutSessionDoc');
    expect(rules).toContain('prRecords is list');
    expect(rules).toContain('bodyWeightKg is number');
  });

  it('routineToFirestore stays within isValidRoutineDoc', () => {
    const routine: Routine = {
      id: 'rout_push',
      name: 'Push Day',
      archived: false,
      exercises: [{ exerciseId: 'bench-press', sets: 3, repMin: 8, repMax: 12, restSec: 120 }],
      lastDoneAt: '2026-12-06T18:45:00.000Z',
      deleted: false,
      updatedAt: '2026-12-06T18:45:00.000Z',
    };
    const payload = routineToFirestore(routine);
    expectKeysAllowed(payload, 'isValidRoutineDoc');
    expect(routineFromFirestore(payload)?.name).toBe('Push Day');
  });

  it('customExerciseToFirestore stays within isValidCustomExerciseDoc', () => {
    const ex: ExerciseDefinition = {
      id: 'cex_1',
      slug: 'custom',
      name: 'Cable Lateral Raise',
      exerciseType: 'weight_reps',
      equipment: 'Cable',
      primaryMuscle: 'deltoids',
      secondaryMuscles: [],
      level: 'Beginner',
      isCompound: false,
      defaultRestSec: 90,
      met: 3.8,
      aliases: [],
      steps: ['Pull across body cleanly.'],
      cues: ['Keep torso still.'],
      bwFactor: undefined,
      isCustom: true,
      archived: false,
      deleted: false,
      updatedAt: '2026-12-06T18:45:00.000Z',
    };
    const payload = customExerciseToFirestore(ex);
    expect('bwFactor' in payload).toBe(false);
    expectKeysAllowed({ ...payload, bwFactor: 0.7 }, 'isValidCustomExerciseDoc');
    const withBw = customExerciseToFirestore({ ...ex, bwFactor: 0.7 });
    expectKeysAllowed(withBw, 'isValidCustomExerciseDoc');
    expect(customExerciseFromFirestore(payload)?.isCustom).toBe(true);
  });

  it('gymProfileToFirestore stays within isValidGymProfileDoc', () => {
    const gym: GymProfile = {
      id: 'gym_1',
      name: 'Home Gym',
      preset: 'Commercial gym',
      equipment: ['Barbell', 'Dumbbell'],
      barKg: 20,
      availableBarsKg: [20, 15],
      platesPairs: { '20': 4, '10': 2 },
      dumbbellMinKg: 2,
      dumbbellMaxKg: 40,
      dumbbellStepKg: 2,
      machineStepKg: 5,
      machineStepsKg: { 'Cable station': 2.5, 'Leg press': 5 },
      deleted: false,
      updatedAt: '2026-12-06T18:45:00.000Z',
    };
    const payload = gymProfileToFirestore(gym);
    expectKeysAllowed(payload, 'isValidGymProfileDoc');
    expect(gymProfileFromFirestore(payload)?.barKg).toBe(20);
    expect(gymProfileFromFirestore(payload)?.machineStepsKg).toEqual({
      'Cable station': 2.5,
      'Leg press': 5,
    });
    expect(validatorBody('isValidGymProfileDoc')).toContain('machineStepsKg is map');
    const legacy = { ...payload };
    delete legacy.machineStepsKg;
    expect(gymProfileFromFirestore(legacy)?.machineStepsKg).toBeUndefined();
  });

  it('trainingMetaToFirestore stays within isValidTrainingMetaDoc', () => {
    const meta: TrainingMetaState = {
      settings: {
        defaultRestCompoundSec: 120,
        defaultRestIsolationSec: 90,
        restNotificationEnabled: true,
        vibrateAtRestEnd: true,
        weightStepKg: 2.5,
        weightStepLb: 5,
        rpeMode: 'off',
        weeklyWorkoutGoal: 3,
        muscleSetTarget: 10,
        keepScreenOn: true,
        bodyMapSex: 'male',
        addWorkoutKcalToBudget: false,
      },
      activeProgram: {
        programId: 'prog_ppl',
        scheduleKind: 'weekdays',
        weekdays: [1, 3, 5],
        routineWeekdays: { '1': 'rout_push', '3': 'rout_pull' },
        rotationIndex: 0,
        weekNumber: 1,
        startedAt: '2026-12-01T00:00:00.000Z',
      },
      exerciseOverrides: { 'bench-press': { restSec: 150, note: 'Pause', hidden: false } },
      activeGymId: 'gym_1',
      updatedAt: '2026-12-06T18:45:00.000Z',
    };
    const payload = trainingMetaToFirestore(meta);
    expectKeysAllowed(payload, 'isValidTrainingMetaDoc');
    const hydrated = trainingMetaFromFirestore(payload);
    expect(hydrated?.settings.addWorkoutKcalToBudget).toBe(false);
    expect(hydrated?.settings.weightStepLb).toBe(5);
    expect(hydrated?.settings.muscleSetTarget).toBe(10);
    expect(hydrated?.activeProgram?.routineWeekdays).toEqual({
      '1': 'rout_push',
      '3': 'rout_pull',
    });
    const rules = validatorBody('isValidTrainingMetaDoc');
    expect(rules).toContain('weightStepLb is number');
    expect(rules).toContain('muscleSetTarget is number');
    expect(rules).toContain('routineWeekdays is map');
  });

  it('clamps oversized session duration/names and merges partial settings defaults', () => {
    const oversized = workoutSessionToFirestore({
      id: 'sess_over',
      date: '2026-12-06',
      name: 'X'.repeat(220),
      startedAt: '2026-12-06T10:00:00.000Z',
      endedAt: '2026-12-07T18:00:00.000Z',
      durationSec: 120000,
      exercises: [],
      totalVolumeKg: 0,
      completedSets: 0,
      estimatedGrossKcal: 0,
      estimatedNetKcal: 0,
      overlapStepsKcal: 0,
      countedKcal: 0,
      prCount: 0,
      updatedAt: '2026-12-06T18:00:00.000Z',
    });
    expect(String(oversized.name).length).toBe(150);
    expect(oversized.durationSec).toBe(86400);

    const partialMeta = trainingMetaFromFirestore({
      settings: { defaultRestCompoundSec: 150 },
      updatedAt: '2026-12-06T18:00:00.000Z',
    });
    expect(partialMeta?.settings.defaultRestCompoundSec).toBe(150);
    expect(partialMeta?.settings.weightStepLb).toBe(5);
    expect(partialMeta?.settings.muscleSetTarget).toBe(10);
  });
});
