import { registerExerciseCatalogue } from '@/services/ai/cards/exerciseResolver';
import { getExerciseCatalog } from '../data/exerciseCatalog';
import type { ExerciseDefinition } from '../types/training.types';

/**
 * Gives the Ria workout-card builder (a service, which must not import this feature) the
 * exercise catalogue to validate proposals against. Includes the user's custom exercises.
 */
export function registerRiaCatalogue(customExercises: ExerciseDefinition[] = []): void {
  registerExerciseCatalogue(() =>
    [...getExerciseCatalog(), ...customExercises.filter(e => !e.deleted)].map(e => ({
      id: e.id,
      slug: e.slug,
      name: e.name,
      aliases: e.aliases,
    }))
  );
}
