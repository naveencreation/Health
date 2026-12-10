import {
  EquipmentType,
  ExerciseDefinition,
  ExerciseLevel,
  ExerciseUserOverride,
  GymProfile,
  MuscleId,
} from '../types/training.types';

/** Applies user visibility without mutating catalogue definitions or historical references. */
export function applyExerciseVisibility(
  exercises: ExerciseDefinition[],
  overrides: Record<string, ExerciseUserOverride> = {}
): ExerciseDefinition[] {
  return exercises.map(ex =>
    !ex.isCustom && overrides[ex.id]?.hidden ? { ...ex, archived: true } : ex
  );
}

const TOKEN_EXPANSIONS: Record<string, string> = {
  db: 'dumbbell',
  bb: 'barbell',
  inc: 'incline',
  rdl: 'romanian deadlift',
  ohp: 'overhead press',
  bp: 'bench press',
  kb: 'kettlebell',
  bw: 'bodyweight',
  tri: 'tricep',
  bi: 'bicep',
};

export function normalizeSearchText(str: string): string {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface IndexedExercise {
  exercise: ExerciseDefinition;
  nameNorm: string;
  haystack: string;
}

const indexCache = new WeakMap<ExerciseDefinition, IndexedExercise>();

function getIndexed(ex: ExerciseDefinition): IndexedExercise {
  let cached = indexCache.get(ex);
  if (!cached) {
    const nameNorm = normalizeSearchText(ex.name);
    const aliasNorm = (ex.aliases || []).map(normalizeSearchText).join(' ');
    const equipNorm = normalizeSearchText(ex.equipment);
    const muscleNorm = normalizeSearchText(
      [ex.primaryMuscle, ...(ex.secondaryMuscles || [])].join(' ')
    );
    cached = {
      exercise: ex,
      nameNorm,
      haystack: `${nameNorm} ${aliasNorm} ${equipNorm} ${muscleNorm}`,
    };
    indexCache.set(ex, cached);
  }
  return cached;
}

const LEVEL_RANK: Record<ExerciseLevel, number> = {
  Beginner: 0,
  Intermediate: 1,
  Advanced: 2,
};

export interface SearchExercisesOptions {
  exercises: ExerciseDefinition[];
  query?: string;
  muscles?: MuscleId[];
  equipment?: EquipmentType[];
  levels?: ExerciseLevel[];
  myGymOnly?: boolean;
  gym?: Pick<GymProfile, 'equipment'> | null;
  includeArchived?: boolean;
  beginnerFirst?: boolean;
}

/**
 * Pure multi-filter exercise search (< 5ms across 300+ items):
 * - AND across filter groups (`muscles`, `equipment`, `levels`, `myGymOnly`)
 * - OR within each filter group
 * - Ranking: exact prefix > first-token prefix > name substring > alias/equipment/muscle match
 */
export function searchExercises(opts: SearchExercisesOptions): ExerciseDefinition[] {
  const queryNorm = normalizeSearchText(opts.query ?? '');
  const tokens = queryNorm
    ? queryNorm
        .split(' ')
        .flatMap(tok => (TOKEN_EXPANSIONS[tok] ? TOKEN_EXPANSIONS[tok].split(' ') : [tok]))
    : [];

  const muscles = opts.muscles ?? [];
  const equipment = opts.equipment ?? [];
  const levels = opts.levels ?? [];
  const gymEq = opts.gym?.equipment;

  const filtered: ExerciseDefinition[] = [];
  for (const ex of opts.exercises) {
    if (ex.deleted) continue;
    if (!opts.includeArchived && ex.archived) continue;

    if (muscles.length > 0) {
      const hasMuscle = muscles.some(
        m => ex.primaryMuscle === m || ex.secondaryMuscles.includes(m)
      );
      if (!hasMuscle) continue;
    }

    if (equipment.length > 0 && !equipment.includes(ex.equipment)) {
      continue;
    }

    if (levels.length > 0 && !levels.includes(ex.level)) {
      continue;
    }

    if (opts.myGymOnly && Array.isArray(gymEq)) {
      const alwaysAvailable = ex.equipment === 'Bodyweight' || ex.equipment === 'Cardio';
      if (!alwaysAvailable && !gymEq.includes(ex.equipment)) {
        continue;
      }
    }

    filtered.push(ex);
  }

  if (!queryNorm) {
    if (opts.beginnerFirst) {
      filtered.sort(
        (a, b) => LEVEL_RANK[a.level] - LEVEL_RANK[b.level] || a.name.localeCompare(b.name)
      );
    }
    return filtered;
  }

  const scored: { ex: ExerciseDefinition; score: number }[] = [];
  for (const ex of filtered) {
    const idx = getIndexed(ex);
    const matchesAll = tokens.every(tok => idx.haystack.includes(tok));
    if (!matchesAll) continue;

    let score = 20;
    if (idx.nameNorm.startsWith(queryNorm)) {
      score = 100;
    } else if (tokens[0] && idx.nameNorm.startsWith(tokens[0])) {
      score = 60;
    } else if (tokens[0] && idx.nameNorm.includes(tokens[0])) {
      score = 40;
    }
    scored.push({ ex, score });
  }

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      (opts.beginnerFirst ? LEVEL_RANK[a.ex.level] - LEVEL_RANK[b.ex.level] : 0) ||
      a.ex.name.localeCompare(b.ex.name)
  );
  return scored.map(item => item.ex);
}

export interface ExerciseCountFilters extends Omit<
  SearchExercisesOptions,
  'exercises' | 'muscles'
> {
  /** Library-only extras that the library list also applies on top of searchExercises. */
  noKit?: boolean;
  onlyMine?: boolean;
  types?: string[];
  showArchived?: boolean;
}

/**
 * The one definition of "how many exercises match" for a set of muscles under the active filters.
 * The library list, its By area sheet and Pick by muscle all count with it so numbers agree.
 */
export function countExercisesForMuscles(
  exercises: ExerciseDefinition[],
  muscles: MuscleId[],
  filters: ExerciseCountFilters = {}
): number {
  const { noKit, onlyMine, types, showArchived, ...search } = filters;
  return searchExercises({
    ...search,
    exercises,
    muscles,
    includeArchived: showArchived || search.includeArchived,
  }).filter(
    ex =>
      (!showArchived || ex.archived) &&
      (!noKit || ex.equipment === 'Bodyweight') &&
      (!onlyMine || ex.isCustom) &&
      (!types || types.length === 0 || types.includes(ex.exerciseType))
  ).length;
}
