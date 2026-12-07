import {
  EquipmentType,
  ExerciseDefinition,
  ExerciseLevel,
  MuscleId,
  TrackingType,
} from '../types/training.types';
import { CURATED_EXERCISES } from './curatedExercises';
import { EXERCISE_ART_THUMBS, EXERCISE_ART_VIEWBOX, ExerciseArtFrames } from './exerciseArtThumbs';
import { EXERCISE_MANIFEST, ExerciseManifestEntry } from './exerciseManifest';

const MUSCLE_MAP: Record<string, MuscleId> = {
  chest: 'chest',
  back: 'upper-back',
  lats: 'upper-back',
  'upper back': 'upper-back',
  'rear delts': 'deltoids',
  shoulders: 'deltoids',
  traps: 'trapezius',
  'lower back': 'lower-back',
  'posterior chain': 'hamstring',
  biceps: 'biceps',
  triceps: 'triceps',
  forearms: 'forearm',
  grip: 'forearm',
  core: 'abs',
  abs: 'abs',
  obliques: 'obliques',
  quads: 'quadriceps',
  legs: 'quadriceps',
  hamstrings: 'hamstring',
  glutes: 'gluteal',
  hips: 'gluteal',
  adductors: 'adductors',
  groin: 'adductors',
  calves: 'calves',
  cardio: 'quadriceps',
  mobility: 'lower-back',
};

const EQUIPMENT_MAP: Record<string, EquipmentType> = {
  barbell: 'Barbell',
  dumbbell: 'Dumbbell',
  cable: 'Cable',
  machine: 'Machine',
  kettlebell: 'Kettlebell',
  bodyweight: 'Bodyweight',
  cardio: 'Cardio',
  'resistance band': 'Band',
  'pull-up bar': 'Bodyweight',
  bench: 'Other',
  plate: 'Other',
  wall: 'Bodyweight',
  chair: 'Bodyweight',
  doorway: 'Bodyweight',
  towel: 'Other',
  box: 'Other',
  'stability ball': 'Other',
};

const MUSCLE_HUMAN_LABEL: Record<MuscleId, string> = {
  chest: 'chest',
  'upper-back': 'upper back',
  'lower-back': 'lower back',
  deltoids: 'shoulders',
  trapezius: 'traps',
  biceps: 'biceps',
  triceps: 'triceps',
  forearm: 'forearms',
  abs: 'core',
  obliques: 'obliques',
  quadriceps: 'quads',
  hamstring: 'hamstrings',
  gluteal: 'glutes',
  adductors: 'adductors',
  calves: 'calves',
};

export function normalizeMuscleName(raw: string): MuscleId {
  return MUSCLE_MAP[raw.trim().toLowerCase()] ?? 'chest';
}

export function normalizeEquipmentName(raw: string): EquipmentType {
  return EQUIPMENT_MAP[raw.trim().toLowerCase()] ?? 'Other';
}

function normalizeTrackingType(raw: string): TrackingType {
  if (raw === 'assisted_bodyweight' || raw === 'assisted') return 'assisted';
  if (raw === 'bodyweight_reps') return 'bodyweight_reps';
  if (raw === 'duration') return 'duration';
  if (raw === 'distance_duration') return 'distance_duration';
  return 'weight_reps';
}

function inferCompound(entry: ExerciseManifestEntry, type: TrackingType): boolean {
  if (entry.secondaryMuscles.length >= 2) return true;
  const n = entry.name.toLowerCase();
  return (
    type === 'distance_duration' ||
    /\b(press|squat|deadlift|row|pull-up|chin-up|pulldown|lunge|thruster|clean|snatch|dip)\b/.test(
      n
    )
  );
}

function inferLevel(entry: ExerciseManifestEntry, equipment: EquipmentType): ExerciseLevel {
  const n = entry.name.toLowerCase();
  if (/\b(muscle-up|pistol|snatch|clean|handstand|dragon)\b/.test(n)) return 'Advanced';
  if (equipment === 'Barbell' || equipment === 'Kettlebell') return 'Intermediate';
  return 'Beginner';
}

function inferMet(type: TrackingType, isCompound: boolean, isStretch: boolean): number {
  if (isStretch) return 2.5;
  if (type === 'distance_duration') return 7.0;
  if (type === 'duration') return 3.5;
  return isCompound ? 5.2 : 3.8;
}

function synthesizeOriginalInstructions(
  entry: ExerciseManifestEntry,
  primary: MuscleId,
  equipment: EquipmentType,
  type: TrackingType
): { steps: string[]; cues: string[] } {
  const targetLabel = MUSCLE_HUMAN_LABEL[primary];
  if (entry.isStretch) {
    return {
      steps: [
        `Move gently into the starting position for ${entry.name} so you feel light tension along your ${targetLabel}.`,
        'Relax your shoulders and breathe steadily in through your nose and out through your mouth.',
        'Hold the comfortable stretch for 20 to 30 seconds without bouncing, then release slowly.',
      ],
      cues: [
        'Stay below any sharp joint pain threshold.',
        'Keep your breathing slow so the muscle can relax.',
      ],
    };
  }
  if (type === 'duration') {
    return {
      steps: [
        `Set up cleanly using ${equipment.toLowerCase()} with your torso braced and joints stacked.`,
        `Engage your ${targetLabel} evenly and hold the target position without shifting weight.`,
        'Maintain smooth breathing until the timer completes, then exit with control.',
      ],
      cues: [
        'Keep your spine neutral throughout the hold.',
        'Stop if form breaks down before the target time.',
      ],
    };
  }
  if (type === 'distance_duration') {
    return {
      steps: [
        `Set your posture tall for ${entry.name} and start at a comfortable, repeatable pace.`,
        'Maintain steady rhythm and full breathing across the interval or distance.',
        'Slow down smoothly as you finish the set.',
      ],
      cues: [
        'Prioritize smooth mechanics over rushing speed.',
        'Keep shoulders relaxed away from your ears.',
      ],
    };
  }
  return {
    steps: [
      `Set up cleanly using ${equipment.toLowerCase()} so your joints align comfortably for ${entry.name}.`,
      `Move steadily through the working range while focusing tension on your ${targetLabel}.`,
      'Pause briefly at peak contraction, then return smoothly to the starting position.',
    ],
    cues: [
      'Control the lowering half of every repetition.',
      'Keep your trunk stable rather than using momentum.',
    ],
  };
}

function buildDefinition(entry: ExerciseManifestEntry): ExerciseDefinition {
  const curated = CURATED_EXERCISES[entry.slug];
  const primary = curated?.primaryMuscle ?? normalizeMuscleName(entry.primaryMuscle);
  const secondarySet = new Set<MuscleId>();
  if (curated?.secondaryMuscles) {
    for (const mapped of curated.secondaryMuscles) {
      if (mapped !== primary) secondarySet.add(mapped);
    }
  } else {
    for (const sec of entry.secondaryMuscles) {
      const secKey = sec.trim().toLowerCase();
      if (secKey === 'cardio' || secKey === 'mobility') continue;
      const mapped = normalizeMuscleName(sec);
      if (mapped !== primary) secondarySet.add(mapped);
    }
  }
  const equipment = curated?.equipment ?? normalizeEquipmentName(entry.equipment);
  const tracking = curated?.exerciseType ?? normalizeTrackingType(entry.exerciseType);

  const isCompound = curated ? curated.isCompound : inferCompound(entry, tracking);
  const level = curated ? curated.level : inferLevel(entry, equipment);
  const met = curated ? curated.met : inferMet(tracking, isCompound, entry.isStretch);
  const text = curated ?? synthesizeOriginalInstructions(entry, primary, equipment, tracking);

  return {
    id: entry.slug,
    slug: entry.slug,
    name: entry.name,
    exerciseType: tracking,
    equipment,
    primaryMuscle: primary,
    secondaryMuscles: Array.from(secondarySet),
    level,
    isCompound,
    defaultRestSec: isCompound ? 120 : 90,
    met,
    aliases: curated?.aliases ?? [],
    steps: text.steps,
    cues: text.cues,
    bwFactor: curated?.bwFactor,
    isCustom: false,
  };
}

let cachedCatalog: ExerciseDefinition[] | null = null;
let detailFrames: Record<string, ExerciseArtFrames> | null = null;

/** Lazily builds all 302 verified ExerciseDefinitions on first Training visit (0 ms cold start). */
export function getExerciseCatalog(): ExerciseDefinition[] {
  if (!cachedCatalog) {
    cachedCatalog = EXERCISE_MANIFEST.map(buildDefinition);
  }
  return cachedCatalog;
}

export function getCatalogExerciseById(
  idOrSlug: string,
  customExercises: ExerciseDefinition[] = []
): ExerciseDefinition | null {
  if (!idOrSlug) return null;
  const fromCustom = customExercises.find(c => c.id === idOrSlug || c.slug === idOrSlug);
  if (fromCustom) return fromCustom;
  return getExerciseCatalog().find(c => c.id === idOrSlug || c.slug === idOrSlug) ?? null;
}

/** True when the slug has bundled line art (thumbnail always; detail frames load lazily). */
export function hasExerciseArt(slug?: string | null): boolean {
  return !!slug && slug !== 'custom' && !!EXERCISE_ART_THUMBS[slug];
}

/** Always-bundled single-frame art; synchronous, so lists never flash a fallback. */
export function getExerciseArtThumb(slug?: string | null): string | null {
  if (!slug || slug === 'custom') return null;
  return EXERCISE_ART_THUMBS[slug] ?? null;
}

export function getExerciseArtViewBox(slug?: string | null): string {
  if (!slug || slug === 'custom') return '0 0 512 512';
  return EXERCISE_ART_VIEWBOX[slug] ?? '0 0 512 512';
}

function getDetailFramesModule(): Record<string, ExerciseArtFrames> {
  if (!detailFrames) {
    // Deferred on purpose: evaluating the ~7 MB module is only paid when detail art is shown.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    detailFrames = require('./exerciseArtFrames').EXERCISE_ART_FRAMES;
  }
  return detailFrames as Record<string, ExerciseArtFrames>;
}

/** Detail frames if the lazy module has already been evaluated, otherwise null (never loads). */
export function getSyncExerciseArtFrames(slug?: string | null): ExerciseArtFrames | null {
  if (!slug || slug === 'custom' || !detailFrames) return null;
  return detailFrames[slug] ?? null;
}

/** Loads the kept detail frames after the current frame has painted. */
export function loadExerciseArtFramesAsync(
  slug?: string | null
): Promise<ExerciseArtFrames | null> {
  if (!slug || slug === 'custom') return Promise.resolve(null);
  const cached = getSyncExerciseArtFrames(slug);
  if (cached) return Promise.resolve(cached);
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      try {
        resolve(getDetailFramesModule()[slug] ?? null);
      } catch (err) {
        reject(err);
      }
    }, 0);
  });
}
