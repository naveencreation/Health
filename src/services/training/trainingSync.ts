import { collection, doc, getDocs, query, runTransaction, where } from 'firebase/firestore';
import { db } from '@/services/firebase';
import { canSync, isSyncableUid } from '@/services/sync/canSync';
import { ScopedStorage } from '@/services/storage/scopedStorage';
import { beginTrainingSync, isTrainingSyncBlocked } from './syncBarrier';
import { TRAINING_COLLECTIONS, TrainingScopedBases } from './trainingKeys';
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
} from './trainingSchemas';
import type {
  ExerciseDefinition,
  GymProfile,
  Routine,
  TrainingMetaState,
  TrainingSyncEntity,
  TrainingSyncQueueItem,
  WorkoutSession,
} from '@/types/training';

export interface FirestoreTrainingAdapter {
  putDoc: (
    uid: string,
    collectionName: string,
    docId: string,
    payload: Record<string, unknown>
  ) => Promise<void>;
  /** `sinceIso` limits the read to documents whose ISO `updatedAt` is strictly greater. */
  listDocs: (
    uid: string,
    collectionName: string,
    sinceIso?: string
  ) => Promise<Record<string, unknown>[]>;
}

export const defaultTrainingAdapter: FirestoreTrainingAdapter = {
  async putDoc(uid, collectionName, docId, payload) {
    const ref = doc(db, 'users', uid, collectionName, docId);
    await runTransaction(db, async transaction => {
      const snapshot = await transaction.get(ref);
      const remoteUpdatedAt = snapshot.data()?.updatedAt;
      if (
        typeof remoteUpdatedAt === 'string' &&
        typeof payload.updatedAt === 'string' &&
        remoteUpdatedAt > payload.updatedAt
      )
        return;
      // Payloads are whole entities: write the full document (no merge) so fields and map keys
      // removed locally are removed in the cloud too.
      transaction.set(ref, payload);
    });
  },
  async listDocs(uid, collectionName, sinceIso) {
    const col = collection(db, 'users', uid, collectionName);
    const snap = await getDocs(sinceIso ? query(col, where('updatedAt', '>', sinceIso)) : col);
    return snap.docs.map(d => d.data() as Record<string, unknown>);
  },
};

export interface VersionedEntity {
  id: string;
  updatedAt?: string;
  deleted?: boolean;
}

/**
 * Pure per-document Last-Write-Wins merge using ISO-8601 `updatedAt` timestamps.
 * Never bulk-overwrites local arrays with stale remote state and honors soft-delete tombstones.
 */
export function mergeByUpdatedAt<T extends VersionedEntity>(localList: T[], remoteList: T[]): T[] {
  const byId = new Map<string, T>();
  for (const item of localList) {
    byId.set(item.id, item);
  }
  for (const remote of remoteList) {
    const local = byId.get(remote.id);
    if (!local) {
      byId.set(remote.id, remote);
      continue;
    }
    const rTime = remote.updatedAt ?? '';
    const lTime = local.updatedAt ?? '';
    if (rTime > lTime) {
      byId.set(remote.id, remote);
    }
  }
  return Array.from(byId.values());
}

const queueLocks = new Map<string, Promise<void>>();
const flushLocks = new Map<string, Promise<number>>();
let operationSequence = 0;

async function updateQueue(
  uid: string,
  update: (queue: TrainingSyncQueueItem[]) => TrainingSyncQueueItem[]
): Promise<number> {
  const previous = queueLocks.get(uid) ?? Promise.resolve();
  let updatedLength = 0;
  const next = previous
    .catch(() => {})
    .then(async () => {
      if (isTrainingSyncBlocked(uid)) return;
      const queue = await ScopedStorage.getItem<TrainingSyncQueueItem[]>(
        TrainingScopedBases.syncQueue,
        uid,
        []
      );
      if (isTrainingSyncBlocked(uid)) return;
      const nextQueue = update(queue ?? []);
      updatedLength = nextQueue.length;
      await ScopedStorage.setItem(TrainingScopedBases.syncQueue, nextQueue, uid);
    });
  queueLocks.set(uid, next);
  try {
    await next;
    return updatedLength;
  } finally {
    if (queueLocks.get(uid) === next) queueLocks.delete(uid);
  }
}

export async function enqueueSyncOp(
  uid: string | undefined,
  item: TrainingSyncQueueItem
): Promise<number> {
  if (!isSyncableUid(uid) || isTrainingSyncBlocked(uid!)) return 0;
  const finish = beginTrainingSync(uid!);
  if (!finish) return 0;
  try {
    const operationId = `${Date.now().toString(36)}-${(++operationSequence).toString(36)}-${Math.random().toString(36).slice(2)}`;
    return await updateQueue(uid!, existing => [
      ...existing.filter(q => !(q.entity === item.entity && q.id === item.id)),
      { ...item, operationId },
    ]);
  } finally {
    finish();
  }
}

export interface FlushTrainingSyncInput {
  user?: { id: string; isGuest?: boolean } | null;
  uid?: string | null;
  sessions: WorkoutSession[];
  routines: Routine[];
  customExercises: ExerciseDefinition[];
  gymProfiles: GymProfile[];
  meta: TrainingMetaState;
  adapter?: FirestoreTrainingAdapter;
  /** Incremental pull: only read documents changed after this ISO time (minus an overlap). */
  pullSinceIso?: string | null;
}

export async function flushTrainingSyncQueue(input: FlushTrainingSyncInput): Promise<number> {
  if (!input.uid || !canSync(input.user, input.uid) || !isSyncableUid(input.uid)) {
    return 0;
  }
  const uid = input.uid;
  const finishSync = beginTrainingSync(uid);
  if (!finishSync) return 0;

  const previousFlush = flushLocks.get(uid) ?? Promise.resolve(0);
  const nextFlush = previousFlush
    .catch(() => 0)
    .then(async () => {
      if (isTrainingSyncBlocked(uid)) return 0;
      const adapter = input.adapter ?? defaultTrainingAdapter;
      const queue =
        (await ScopedStorage.getItem<TrainingSyncQueueItem[]>(
          TrainingScopedBases.syncQueue,
          uid,
          []
        )) ?? [];
      if (queue.length === 0 || isTrainingSyncBlocked(uid)) return 0;

      const completed: TrainingSyncQueueItem[] = [];
      let flushed = 0;

      for (const op of queue) {
        if (isTrainingSyncBlocked(uid)) break;
        try {
          const payload = serializeOpPayload(op, input);
          // A React state snapshot can lag behind the queued mutation. Never acknowledge
          // or upload an older version of the entity for a newer queued operation.
          if (
            payload &&
            typeof payload.updatedAt === 'string' &&
            payload.updatedAt >= op.updatedAt
          ) {
            const colName = COLLECTION_MAP[op.entity];
            const docId = op.entity === 'trainingMeta' ? TRAINING_COLLECTIONS.metaDocId : op.id;
            await adapter.putDoc(uid, colName, docId, payload);
            flushed++;
            completed.push(op);
          }
        } catch (err) {
          const code =
            typeof err === 'object' && err !== null && 'code' in err
              ? String((err as { code?: unknown }).code)
              : '';
          if (
            code === 'permission-denied' ||
            code.endsWith('/permission-denied') ||
            code === 'invalid-argument' ||
            code.endsWith('/invalid-argument')
          ) {
            // Drop permanently invalid/rejected payloads so the remaining queue can flush.
            completed.push(op);
          }
        }
      }

      if (completed.length > 0 && !isTrainingSyncBlocked(uid)) {
        await updateQueue(uid, current =>
          current.filter(
            item =>
              !completed.some(
                done =>
                  done.entity === item.entity &&
                  done.id === item.id &&
                  done.updatedAt === item.updatedAt &&
                  done.op === item.op &&
                  done.operationId === item.operationId
              )
          )
        );
      }
      return flushed;
    });

  flushLocks.set(uid, nextFlush);
  try {
    return await nextFlush;
  } finally {
    if (flushLocks.get(uid) === nextFlush) flushLocks.delete(uid);
    finishSync();
  }
}

const COLLECTION_MAP: Record<TrainingSyncEntity, string> = {
  workoutSessions: TRAINING_COLLECTIONS.sessions,
  routines: TRAINING_COLLECTIONS.routines,
  customExercises: TRAINING_COLLECTIONS.customExercises,
  gymProfiles: TRAINING_COLLECTIONS.gymProfiles,
  trainingMeta: TRAINING_COLLECTIONS.meta,
};

function serializeOpPayload(
  op: TrainingSyncQueueItem,
  data: FlushTrainingSyncInput
): Record<string, unknown> | null {
  switch (op.entity) {
    case 'workoutSessions': {
      const item = data.sessions.find(s => s.id === op.id);
      if (!item) return null;
      return workoutSessionToFirestore(
        op.op === 'delete' ? { ...item, deleted: true, updatedAt: op.updatedAt } : item
      );
    }
    case 'routines': {
      const item = data.routines.find(r => r.id === op.id);
      if (!item) return null;
      return routineToFirestore(
        op.op === 'delete' ? { ...item, deleted: true, updatedAt: op.updatedAt } : item
      );
    }
    case 'customExercises': {
      const item = data.customExercises.find(e => e.id === op.id);
      if (!item) return null;
      return customExerciseToFirestore(
        op.op === 'delete' ? { ...item, deleted: true, updatedAt: op.updatedAt } : item
      );
    }
    case 'gymProfiles': {
      const item = data.gymProfiles.find(g => g.id === op.id);
      if (!item) return null;
      return gymProfileToFirestore(
        op.op === 'delete' ? { ...item, deleted: true, updatedAt: op.updatedAt } : item
      );
    }
    case 'trainingMeta':
      return trainingMetaToFirestore(data.meta);
  }
}

export interface PullTrainingCloudResult {
  sessions: WorkoutSession[];
  routines: Routine[];
  customExercises: ExerciseDefinition[];
  gymProfiles: GymProfile[];
  meta: TrainingMetaState;
  /** Wall-clock ISO time taken before the read; pass back (as `pullSinceIso`) next time. */
  pulledAt: string;
}

/** Tolerates client clock skew between devices when pulling incrementally. */
export const PULL_OVERLAP_MS = 10 * 60 * 1000;

export async function pullAndMergeTrainingCloud(
  input: FlushTrainingSyncInput
): Promise<PullTrainingCloudResult> {
  const unchanged: PullTrainingCloudResult = {
    sessions: input.sessions,
    routines: input.routines,
    customExercises: input.customExercises,
    gymProfiles: input.gymProfiles,
    meta: input.meta,
    pulledAt: input.pullSinceIso ?? new Date(0).toISOString(),
  };
  if (!input.uid || !canSync(input.user, input.uid) || !isSyncableUid(input.uid)) {
    return unchanged;
  }
  const uid = input.uid;
  const finishSync = beginTrainingSync(uid);
  if (!finishSync) return unchanged;
  const adapter = input.adapter ?? defaultTrainingAdapter;

  const pulledAt = new Date().toISOString();
  const sinceMs = input.pullSinceIso ? Date.parse(input.pullSinceIso) : NaN;
  const since = Number.isFinite(sinceMs)
    ? new Date(sinceMs - PULL_OVERLAP_MS).toISOString()
    : undefined;

  try {
    const [rawSess, rawRout, rawCex, rawGyms, rawMeta] = await Promise.all([
      adapter.listDocs(uid, TRAINING_COLLECTIONS.sessions, since),
      adapter.listDocs(uid, TRAINING_COLLECTIONS.routines, since),
      adapter.listDocs(uid, TRAINING_COLLECTIONS.customExercises, since),
      adapter.listDocs(uid, TRAINING_COLLECTIONS.gymProfiles, since),
      adapter.listDocs(uid, TRAINING_COLLECTIONS.meta, since),
    ]);

    if (isTrainingSyncBlocked(uid)) {
      return unchanged;
    }

    const remoteSessions = rawSess
      .map(workoutSessionFromFirestore)
      .filter((x): x is WorkoutSession => !!x);
    const remoteRoutines = rawRout.map(routineFromFirestore).filter((x): x is Routine => !!x);
    const remoteCex = rawCex
      .map(customExerciseFromFirestore)
      .filter((x): x is ExerciseDefinition => !!x);
    const remoteGyms = rawGyms.map(gymProfileFromFirestore).filter((x): x is GymProfile => !!x);

    let mergedMeta = input.meta;
    const metaDoc = rawMeta.map(trainingMetaFromFirestore).find((x): x is TrainingMetaState => !!x);
    if (metaDoc && metaDoc.updatedAt > input.meta.updatedAt) {
      mergedMeta = metaDoc;
    }

    return {
      sessions: mergeByUpdatedAt(input.sessions, remoteSessions),
      routines: mergeByUpdatedAt(input.routines, remoteRoutines),
      customExercises: mergeByUpdatedAt(input.customExercises, remoteCex),
      gymProfiles: mergeByUpdatedAt(input.gymProfiles, remoteGyms),
      meta: mergedMeta,
      pulledAt,
    };
  } finally {
    finishSync();
  }
}

/**
 * Queues many operations in one storage write (e.g. guest -> account migration). Same dedupe and
 * barrier rules as `enqueueSyncOp`.
 */
export async function enqueueSyncOps(
  uid: string | undefined,
  items: TrainingSyncQueueItem[]
): Promise<number> {
  if (items.length === 0) return 0;
  if (!isSyncableUid(uid) || isTrainingSyncBlocked(uid!)) return 0;
  const finish = beginTrainingSync(uid!);
  if (!finish) return 0;
  try {
    const stamped = items.map(item => ({
      ...item,
      operationId: `${Date.now().toString(36)}-${(++operationSequence).toString(36)}-${Math.random().toString(36).slice(2)}`,
    }));
    return await updateQueue(uid!, existing => [
      ...existing.filter(q => !stamped.some(s => s.entity === q.entity && s.id === q.id)),
      ...stamped,
    ]);
  } finally {
    finish();
  }
}
