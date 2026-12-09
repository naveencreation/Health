import AsyncStorage from '@react-native-async-storage/async-storage';
import { ScopedBases } from '@/services/storage/keys';
import { eraseUserLocalData } from '@/services/storage/accountErasure';

const mockDelete = jest.fn().mockResolvedValue(undefined);
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///docs/',
  getInfoAsync: jest.fn().mockResolvedValue({ exists: true }),
  makeDirectoryAsync: jest.fn().mockResolvedValue(undefined),
  copyAsync: jest.fn().mockResolvedValue(undefined),
  deleteAsync: (...a: unknown[]) => mockDelete(...a),
}));

import {
  addCustomMeasure,
  addMoment,
  addPoseToDay,
  deleteMoments,
  deletePhotoDay,
  deletePose,
  getProgressState,
  loadProgress,
  removeCustomMeasure,
  resetProgressStoreCache,
  saveReading,
  setMedalsSeen,
  setMomentNote,
  setPrefs,
  DEFAULT_PREFS,
} from '../progressStore';
import { ScopedStorage } from '@/services/storage/scopedStorage';

beforeEach(async () => {
  await AsyncStorage.clear();
  resetProgressStoreCache();
  mockDelete.mockClear();
});

const flush = () => new Promise(r => setTimeout(r, 0));

describe('progress store', () => {
  it('loads defaults for a new user and persists changes under scoped keys', async () => {
    await loadProgress('u1');
    const s = getProgressState('u1');
    expect(s.loaded).toBe(true);
    expect(s.prefs).toEqual(DEFAULT_PREFS);
    expect(s.medalsSeen).toBeNull();
    addPoseToDay('u1', '2026-12-01', 'front', 'file:///docs/progress/u1/a.jpg', 82);
    await flush();
    expect(await ScopedStorage.getItem(ScopedBases.trainingProgressPhotos, 'u1')).toHaveLength(1);
    // A fresh process reads it back
    resetProgressStoreCache();
    await loadProgress('u1');
    expect(getProgressState('u1').photos[0].poses.front).toContain('a.jpg');
  });

  it('keeps users separate', async () => {
    await loadProgress('u1');
    await loadProgress('u2');
    addMoment('u1', '2026-12-01', 'file:///x.jpg');
    expect(getProgressState('u1').moments).toHaveLength(1);
    expect(getProgressState('u2').moments).toHaveLength(0);
  });

  it('adds poses, replaces one, deletes a pose and a day (files removed)', async () => {
    await loadProgress('u1');
    addPoseToDay('u1', '2026-12-01', 'front', 'f1', 80);
    addPoseToDay('u1', '2026-12-01', 'side', 's1');
    addPoseToDay('u1', '2026-12-01', 'front', 'f2');
    const day = getProgressState('u1').photos[0];
    expect(day.poses).toEqual({ front: 'f2', side: 's1' });
    expect(day.weightKg).toBe(80);
    expect(mockDelete).toHaveBeenCalledWith('f1', { idempotent: true });
    deletePose('u1', day.id, 'side');
    expect(getProgressState('u1').photos[0].poses).toEqual({ front: 'f2' });
    deletePhotoDay('u1', day.id);
    expect(getProgressState('u1').photos).toHaveLength(0);
    expect(mockDelete).toHaveBeenCalledWith('f2', { idempotent: true });
  });

  it('keeps photo days sorted oldest first', async () => {
    await loadProgress('u1');
    addPoseToDay('u1', '2026-12-05', 'front', 'b');
    addPoseToDay('u1', '2026-12-01', 'front', 'a');
    expect(getProgressState('u1').photos.map(p => p.date)).toEqual(['2026-12-01', '2026-12-05']);
  });

  it('edits moments and removes their files', async () => {
    await loadProgress('u1');
    addMoment('u1', '2026-12-01', 'm1');
    const id = getProgressState('u1').moments[0].id;
    setMomentNote('u1', id, '  Squat rack  ');
    expect(getProgressState('u1').moments[0].note).toBe('Squat rack');
    deleteMoments('u1', [id]);
    expect(getProgressState('u1').moments).toHaveLength(0);
    expect(mockDelete).toHaveBeenCalledWith('m1', { idempotent: true });
  });

  it('stores readings in date order and removes a custom measure with its readings', async () => {
    await loadProgress('u1');
    saveReading('u1', 'waist', '2026-12-05', 80);
    saveReading('u1', 'waist', '2026-12-01', 82, 'morning');
    expect(getProgressState('u1').measurements.readings.waist.map(r => r.value)).toEqual([82, 80]);
    const key = addCustomMeasure('u1', ' Wrist ', 'other', 'mm');
    saveReading('u1', key, '2026-12-01', 165);
    removeCustomMeasure('u1', key);
    const m = getProgressState('u1').measurements;
    expect(m.custom).toHaveLength(0);
    expect(m.readings[key]).toBeUndefined();
  });

  it('stores prefs and seen medals', async () => {
    await loadProgress('u1');
    setPrefs('u1', { photoRemindDays: 60 });
    setMedalsSeen('u1', ['first-workout']);
    expect(getProgressState('u1').prefs.photoRemindDays).toBe(60);
    expect(getProgressState('u1').medalsSeen).toEqual(['first-workout']);
  });
});

describe('account erasure', () => {
  it('removes every progress key and the photo folder for the deleted user only', async () => {
    await loadProgress('gone');
    await loadProgress('stay');
    addPoseToDay('gone', '2026-12-01', 'front', 'x');
    addMoment('gone', '2026-12-01', 'y');
    saveReading('gone', 'waist', '2026-12-01', 80);
    setPrefs('gone', { photoRemindDays: 15 });
    setMedalsSeen('gone', ['a']);
    addMoment('stay', '2026-12-01', 'z');
    await flush();
    await eraseUserLocalData('gone');
    for (const base of [
      ScopedBases.trainingProgressPhotos,
      ScopedBases.trainingMoments,
      ScopedBases.trainingMeasurements,
      ScopedBases.trainingProgressPrefs,
      ScopedBases.trainingMedalsSeen,
    ]) {
      expect(await ScopedStorage.getItem(base, 'gone')).toBeNull();
    }
    expect(await ScopedStorage.getItem(ScopedBases.trainingMoments, 'stay')).toHaveLength(1);
    expect(mockDelete).toHaveBeenCalledWith('file:///docs/progress/gone/', { idempotent: true });
    expect(mockDelete).not.toHaveBeenCalledWith('file:///docs/progress/stay/', expect.anything());
  });
});

describe('write before first load', () => {
  it('keeps stored data and applies the change', async () => {
    await ScopedStorage.setItem(
      ScopedBases.trainingMoments,
      [{ id: 'm0', date: '2026-01-01', uri: 'u', note: '' }],
      'u1'
    );
    resetProgressStoreCache();
    addMoment('u1', '2026-02-02', 'file://x');
    await flush();
    await flush();
    const ids = getProgressState('u1').moments.map(m => m.date);
    expect(ids).toEqual(expect.arrayContaining(['2026-01-01', '2026-02-02']));
    expect(getProgressState('u1').moments).toHaveLength(2);
  });
});
