import { ScopedStorage } from '@/services/storage/scopedStorage';
import type { TrainingMetaState, TrainingSyncQueueItem } from '@/types/training';
import { TrainingScopedBases } from './trainingKeys';
import { enqueueSyncOps } from './trainingSync';

export const GUEST_TRAINING_UID = 'guest';

const EPOCH = new Date(0).toISOString();

type Versioned = { id: string; updatedAt?: string };

function toOps(entity: TrainingSyncQueueItem['entity'], list: unknown): TrainingSyncQueueItem[] {
  if (!Array.isArray(list)) return [];
  const ops: TrainingSyncQueueItem[] = [];
  for (const item of list as Versioned[]) {
    // Seeded defaults carry the epoch timestamp: they are not edits, so they are not uploaded.
    if (!item?.id || !item.updatedAt || item.updatedAt === EPOCH) continue;
    ops.push({ entity, id: item.id, op: 'upsert', updatedAt: item.updatedAt });
  }
  return ops;
}

/**
 * Decision D-A5: a guest who creates an account keeps their training data, like daily logs.
 * Moves the guest scope's training data to the new uid and queues it for upload. Never run when
 * signing in to an existing account. Returns the number of queued operations.
 */
export async function migrateGuestTrainingToAccount(newUid: string): Promise<number> {
  if (!newUid || newUid === GUEST_TRAINING_UID) return 0;
  const bases = [
    TrainingScopedBases.sessions,
    TrainingScopedBases.routines,
    TrainingScopedBases.customExercises,
    TrainingScopedBases.gymProfiles,
    TrainingScopedBases.meta,
    TrainingScopedBases.liveDraft,
  ];
  const values = new Map<string, unknown>();
  for (const base of bases) {
    const value = await ScopedStorage.getItem<unknown>(base, GUEST_TRAINING_UID, null);
    if (value === null || value === undefined) continue;
    values.set(base, value);
    try {
      await ScopedStorage.setItemStrict(base, value, newUid);
    } catch {
      // Leave the guest data in place; the next sign-up or launch can retry
      return 0;
    }
  }
  if (values.size === 0) return 0;

  const ops: TrainingSyncQueueItem[] = [
    ...toOps('workoutSessions', values.get(TrainingScopedBases.sessions)),
    ...toOps('routines', values.get(TrainingScopedBases.routines)),
    ...toOps('customExercises', values.get(TrainingScopedBases.customExercises)),
    ...toOps('gymProfiles', values.get(TrainingScopedBases.gymProfiles)),
  ];
  const meta = values.get(TrainingScopedBases.meta) as TrainingMetaState | undefined;
  if (meta?.updatedAt && meta.updatedAt !== EPOCH) {
    ops.push({ entity: 'trainingMeta', id: 'state', op: 'upsert', updatedAt: meta.updatedAt });
  }
  const queued = await enqueueSyncOps(newUid, ops);

  // Copied (and queued): clear the guest scope so a later guest does not inherit it.
  for (const base of values.keys()) await ScopedStorage.removeItem(base, GUEST_TRAINING_UID);
  return queued;
}

const migrations = new Map<string, Promise<number>>();

/**
 * Memoized per uid: the auth listener and register() both need the guest data copied before the
 * new uid becomes the current user, and whichever runs first does the work for both.
 */
export function ensureGuestTrainingMigration(newUid: string): Promise<number> {
  let pending = migrations.get(newUid);
  if (!pending) {
    pending = migrateGuestTrainingToAccount(newUid).catch(() => 0);
    migrations.set(newUid, pending);
  }
  return pending;
}
