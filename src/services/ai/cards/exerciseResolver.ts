import type { ExerciseRef } from '@/types/training';

/**
 * Resolves model-proposed exercise references against the training catalogue. The catalogue lives
 * in `features/training`, which services must not import, so the feature registers a minimal
 * index here at startup (see `features/training/services/registerRiaCatalogue.ts`).
 */
let byKey = new Map<string, ExerciseRef>();
let pending: (() => ExerciseRef[]) | null = null;

const norm = (raw: unknown): string =>
  String(raw ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/**
 * Replaces the registered catalogue. Pass a function to build the index lazily on first use (the
 * training catalogue is built on demand). Earlier entries win on key collisions (id > slug > name
 * > alias).
 */
export function registerExerciseCatalogue(source: ExerciseRef[] | (() => ExerciseRef[])): void {
  if (typeof source === 'function') {
    pending = source;
    byKey = new Map();
    return;
  }
  pending = null;
  const entries = source;
  const next = new Map<string, ExerciseRef>();
  const add = (key: string, ref: ExerciseRef) => {
    if (key && !next.has(key)) next.set(key, ref);
  };
  for (const ref of entries) add(`id:${norm(ref.id)}`, ref);
  for (const ref of entries) add(`slug:${norm(ref.slug)}`, ref);
  for (const ref of entries) add(`name:${norm(ref.name)}`, ref);
  for (const ref of entries)
    for (const alias of ref.aliases ?? []) add(`alias:${norm(alias)}`, ref);
  byKey = next;
}

function ensureBuilt(): void {
  if (!pending) return;
  const build = pending;
  pending = null;
  registerExerciseCatalogue(build());
}

export function hasExerciseCatalogue(): boolean {
  ensureBuilt();
  return byKey.size > 0;
}

/** Tries the proposed id, slug, name, then alias, in that order. */
export function resolveExerciseRef(candidates: {
  id?: unknown;
  slug?: unknown;
  name?: unknown;
}): ExerciseRef | null {
  ensureBuilt();
  const id = norm(candidates.id);
  const slug = norm(candidates.slug);
  const name = norm(candidates.name);
  const lookups = [
    `id:${id}`,
    `slug:${id}`,
    `id:${slug}`,
    `slug:${slug}`,
    `name:${name}`,
    `name:${id}`,
    `alias:${name}`,
    `alias:${id}`,
  ];
  for (const key of lookups) {
    if (key.endsWith(':')) continue;
    const hit = byKey.get(key);
    if (hit) return hit;
  }
  return null;
}
