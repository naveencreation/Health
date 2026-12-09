import { ScopedBases } from '@/services/storage/keys';
import { ScopedStorage } from '@/services/storage/scopedStorage';
import { deleteProgressImage } from '@/services/storage/progressMedia';
import type { BwAim } from './bodyweightStats';

/**
 * Local-only store for the Progress extras: progress photos, "your photos", measurements,
 * preferences and the medals the user has already seen. Everything lives in ScopedStorage (per
 * user, on the phone) and the image files in the per-user progress folder. Never synced.
 * Module singleton so every mounted Progress screen sees the same data.
 */

export type Pose = 'front' | 'side' | 'back';
export const POSES: Pose[] = ['front', 'side', 'back'];

export interface ProgressPhotoDay {
  id: string;
  date: string;
  poses: Partial<Record<Pose, string>>;
  weightKg?: number;
}
export interface MomentPhoto {
  id: string;
  date: string;
  uri: string;
  note: string;
}
export interface MeasurementDef {
  key: string;
  label: string;
  kind: 'length' | 'other';
  unit?: string;
  custom?: boolean;
}
export interface MeasurementReading {
  id: string;
  date: string;
  /** cm for lengths, the custom unit otherwise */
  value: number;
  note?: string;
}
export interface MeasurementsData {
  custom: MeasurementDef[];
  readings: Record<string, MeasurementReading[]>;
}
export interface ProgressPrefs {
  photoRemindDays: number;
  measureRemindDays: number;
  bwAim: BwAim;
  hidePhotos: boolean;
  /** 1 normal, 1.35 slower, 0.75 faster */
  recoverySpeed: number;
}

export const BUILT_IN_MEASURES: MeasurementDef[] = [
  { key: 'neck', label: 'Neck', kind: 'length' },
  { key: 'shoulders', label: 'Shoulders', kind: 'length' },
  { key: 'chest', label: 'Chest', kind: 'length' },
  { key: 'waist', label: 'Waist', kind: 'length' },
  { key: 'hips', label: 'Hips', kind: 'length' },
  { key: 'bicepL', label: 'Biceps left', kind: 'length' },
  { key: 'bicepR', label: 'Biceps right', kind: 'length' },
  { key: 'thigh', label: 'Thigh', kind: 'length' },
  { key: 'calf', label: 'Calf', kind: 'length' },
];

export interface ProgressState {
  loaded: boolean;
  photos: ProgressPhotoDay[];
  moments: MomentPhoto[];
  measurements: MeasurementsData;
  prefs: ProgressPrefs;
  /** null until first load of the medals screen: existing medals are then marked seen silently */
  medalsSeen: string[] | null;
}

export const DEFAULT_PREFS: ProgressPrefs = {
  photoRemindDays: 30,
  measureRemindDays: 30,
  bwAim: 'auto',
  hidePhotos: false,
  recoverySpeed: 1,
};

const emptyState = (): ProgressState => ({
  loaded: false,
  photos: [],
  moments: [],
  measurements: { custom: [], readings: {} },
  prefs: { ...DEFAULT_PREFS },
  medalsSeen: null,
});

const states = new Map<string, ProgressState>();
const loading = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();

const keyOf = (uid?: string): string => uid || 'guest';
const emit = () => listeners.forEach(l => l());

export const subscribeProgress = (l: () => void): (() => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

const EMPTY = emptyState();
export const getProgressState = (uid?: string): ProgressState => states.get(keyOf(uid)) ?? EMPTY;

let idSeq = 0;
export const newId = (prefix: string): string =>
  `${prefix}_${Date.now().toString(36)}${(idSeq++).toString(36)}`;

export async function loadProgress(uid?: string): Promise<void> {
  const k = keyOf(uid);
  if (states.get(k)?.loaded) return;
  const pending = loading.get(k);
  if (pending) return pending;
  const p = (async () => {
    const [photos, moments, measurements, prefs, seen] = await Promise.all([
      ScopedStorage.getItem<ProgressPhotoDay[]>(ScopedBases.trainingProgressPhotos, k, []),
      ScopedStorage.getItem<MomentPhoto[]>(ScopedBases.trainingMoments, k, []),
      ScopedStorage.getItem<MeasurementsData>(ScopedBases.trainingMeasurements, k, null),
      ScopedStorage.getItem<Partial<ProgressPrefs>>(ScopedBases.trainingProgressPrefs, k, null),
      ScopedStorage.getItem<string[]>(ScopedBases.trainingMedalsSeen, k, null),
    ]);
    states.set(k, {
      loaded: true,
      photos: Array.isArray(photos) ? photos : [],
      moments: Array.isArray(moments) ? moments : [],
      measurements: {
        custom: Array.isArray(measurements?.custom) ? measurements!.custom : [],
        readings:
          measurements?.readings && typeof measurements.readings === 'object'
            ? measurements.readings
            : {},
      },
      prefs: { ...DEFAULT_PREFS, ...(prefs ?? {}) },
      medalsSeen: Array.isArray(seen) ? seen : null,
    });
    emit();
  })().finally(() => loading.delete(k));
  loading.set(k, p);
  return p;
}

type Slice = 'photos' | 'moments' | 'measurements' | 'prefs' | 'medalsSeen';
const BASES: Record<Slice, string> = {
  photos: ScopedBases.trainingProgressPhotos,
  moments: ScopedBases.trainingMoments,
  measurements: ScopedBases.trainingMeasurements,
  prefs: ScopedBases.trainingProgressPrefs,
  medalsSeen: ScopedBases.trainingMedalsSeen,
};

function commit<K extends Slice>(uid: string | undefined, slice: K, value: ProgressState[K]): void {
  const k = keyOf(uid);
  const cur = states.get(k) ?? emptyState();
  states.set(k, { ...cur, [slice]: value });
  emit();
  void ScopedStorage.setItem(BASES[slice], value, k);
}

/**
 * A write before the first load would build on empty defaults and then overwrite the stored data,
 * so it waits for the load and re-runs. Returns true when the call was deferred.
 */
function deferUntilLoaded(uid: string | undefined, rerun: () => void): boolean {
  if (states.get(keyOf(uid))?.loaded) return false;
  void loadProgress(uid).then(rerun, () => undefined);
  return true;
}

const sortPhotos = (l: ProgressPhotoDay[]) => [...l].sort((a, b) => a.date.localeCompare(b.date));

/** Adds a pose photo to the day (creating it); an existing pose photo is replaced. */
export function addPoseToDay(
  uid: string | undefined,
  date: string,
  pose: Pose,
  uri: string,
  weightKg?: number
): void {
  if (deferUntilLoaded(uid, () => addPoseToDay(uid, date, pose, uri, weightKg))) return;
  const { photos } = getProgressState(uid);
  const day = photos.find(p => p.date === date);
  if (day?.poses[pose] && day.poses[pose] !== uri) void deleteProgressImage(day.poses[pose]);
  const next = day
    ? photos.map(p =>
        p.date === date
          ? { ...p, poses: { ...p.poses, [pose]: uri }, weightKg: p.weightKg ?? weightKg }
          : p
      )
    : [...photos, { id: newId('ph'), date, poses: { [pose]: uri }, weightKg }];
  commit(uid, 'photos', sortPhotos(next));
}

export function deletePose(uid: string | undefined, dayId: string, pose: Pose): void {
  if (deferUntilLoaded(uid, () => deletePose(uid, dayId, pose))) return;
  const { photos } = getProgressState(uid);
  const day = photos.find(p => p.id === dayId);
  if (!day) return;
  void deleteProgressImage(day.poses[pose]);
  const poses = { ...day.poses };
  delete poses[pose];
  const next = Object.keys(poses).length
    ? photos.map(p => (p.id === dayId ? { ...p, poses } : p))
    : photos.filter(p => p.id !== dayId);
  commit(uid, 'photos', next);
}

export function deletePhotoDay(uid: string | undefined, dayId: string): void {
  if (deferUntilLoaded(uid, () => deletePhotoDay(uid, dayId))) return;
  const { photos } = getProgressState(uid);
  const day = photos.find(p => p.id === dayId);
  if (!day) return;
  for (const uri of Object.values(day.poses)) void deleteProgressImage(uri);
  commit(
    uid,
    'photos',
    photos.filter(p => p.id !== dayId)
  );
}

export function addMoment(uid: string | undefined, date: string, uri: string): void {
  if (deferUntilLoaded(uid, () => addMoment(uid, date, uri))) return;
  const { moments } = getProgressState(uid);
  commit(uid, 'moments', [{ id: newId('mo'), date, uri, note: '' }, ...moments]);
}
export function setMomentNote(uid: string | undefined, id: string, note: string): void {
  if (deferUntilLoaded(uid, () => setMomentNote(uid, id, note))) return;
  const { moments } = getProgressState(uid);
  commit(
    uid,
    'moments',
    moments.map(m => (m.id === id ? { ...m, note: note.trim().slice(0, 140) } : m))
  );
}
export function deleteMoments(uid: string | undefined, ids: string[]): void {
  if (deferUntilLoaded(uid, () => deleteMoments(uid, ids))) return;
  const { moments } = getProgressState(uid);
  const gone = new Set(ids);
  for (const m of moments) if (gone.has(m.id)) void deleteProgressImage(m.uri);
  commit(
    uid,
    'moments',
    moments.filter(m => !gone.has(m.id))
  );
}

export function saveReading(
  uid: string | undefined,
  key: string,
  date: string,
  value: number,
  note?: string
): void {
  if (deferUntilLoaded(uid, () => saveReading(uid, key, date, value, note))) return;
  const { measurements } = getProgressState(uid);
  const list = measurements.readings[key] ?? [];
  const reading: MeasurementReading = { id: newId('mr'), date, value, ...(note ? { note } : {}) };
  const next = [...list, reading].sort((a, b) => a.date.localeCompare(b.date));
  commit(uid, 'measurements', {
    ...measurements,
    readings: { ...measurements.readings, [key]: next },
  });
}
export function deleteReading(uid: string | undefined, key: string, id: string): void {
  if (deferUntilLoaded(uid, () => deleteReading(uid, key, id))) return;
  const { measurements } = getProgressState(uid);
  const list = (measurements.readings[key] ?? []).filter(r => r.id !== id);
  commit(uid, 'measurements', {
    ...measurements,
    readings: { ...measurements.readings, [key]: list },
  });
}
export function addCustomMeasure(
  uid: string | undefined,
  label: string,
  kind: 'length' | 'other',
  unit?: string,
  presetKey?: string
): string {
  const key = presetKey ?? newId('cm');
  if (deferUntilLoaded(uid, () => addCustomMeasure(uid, label, kind, unit, key))) return key;
  const { measurements } = getProgressState(uid);
  const def: MeasurementDef = {
    key,
    label: label.trim().slice(0, 40),
    kind,
    custom: true,
    ...(kind === 'other' ? { unit: (unit ?? '').trim().slice(0, 8) } : {}),
  };
  commit(uid, 'measurements', { ...measurements, custom: [...measurements.custom, def] });
  return key;
}
export function removeCustomMeasure(uid: string | undefined, key: string): void {
  if (deferUntilLoaded(uid, () => removeCustomMeasure(uid, key))) return;
  const { measurements } = getProgressState(uid);
  const readings = { ...measurements.readings };
  delete readings[key];
  commit(uid, 'measurements', { custom: measurements.custom.filter(c => c.key !== key), readings });
}

export function setPrefs(uid: string | undefined, patch: Partial<ProgressPrefs>): void {
  if (deferUntilLoaded(uid, () => setPrefs(uid, patch))) return;
  commit(uid, 'prefs', { ...getProgressState(uid).prefs, ...patch });
}
export function setMedalsSeen(uid: string | undefined, ids: string[]): void {
  if (deferUntilLoaded(uid, () => setMedalsSeen(uid, ids))) return;
  commit(uid, 'medalsSeen', ids);
}

/** Test helper: forget the in-memory cache. */
export function resetProgressStoreCache(): void {
  states.clear();
  loading.clear();
  emit();
}
