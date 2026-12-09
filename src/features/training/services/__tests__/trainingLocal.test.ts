import AsyncStorage from '@react-native-async-storage/async-storage';
import { eraseUserLocalData } from '@/services/storage/accountErasure';
import { scopedKey, ScopedBases } from '@/services/storage/keys';
import {
  allLocalStores,
  journalStore,
  normalizeCircuits,
  normalizeGymPass,
  normalizeJournal,
  normalizePrefs,
  normalizeRecovery,
  prefsStore,
} from '../trainingLocal';

describe('trainingLocal normalizers', () => {
  it('falls back to defaults on junk', () => {
    expect(normalizePrefs(null).onboardingDone).toBe(false);
    expect(normalizePrefs('x').showGymPass).toBe(true);
    expect(normalizeJournal(5)).toEqual({ notes: [], folders: [] });
    expect(normalizeGymPass([])).toEqual({ passes: [] });
    expect(normalizeCircuits(undefined)).toEqual({ circuits: [], log: [] });
    expect(normalizeRecovery({ log: 'nope' }).log).toEqual([]);
  });
  it('drops malformed rows and clamps numbers', () => {
    const j = normalizeJournal({
      notes: [{ id: 'a', text: 'x', date: '2026-11-01', kind: 'bad', pin: true }, { id: 1 }],
    });
    expect(j.notes).toHaveLength(1);
    expect(j.notes[0].kind).toBe('note');
    expect(j.notes[0].pin).toBe(false); // a pin needs an exercise
    const c = normalizeCircuits({
      circuits: [{ id: 'c', rounds: 999, steps: [{ name: 'A', workSec: 1 }] }],
    });
    expect(c.circuits[0].rounds).toBe(50);
    expect(c.circuits[0].steps[0].workSec).toBe(5);
    expect(normalizePrefs({ circuitLeadSec: 99 }).circuitLeadSec).toBe(10);
  });
});

describe('phone-only stores', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    allLocalStores.forEach(s => s.resetCache());
  });

  it('persists per user and erases with the account', async () => {
    await journalStore.load('u1');
    journalStore.update('u1', cur => ({
      ...cur,
      folders: [{ id: 'f', name: 'Rehab', color: '#fff' }],
    }));
    prefsStore.update('u1', cur => ({ ...cur, onboardingDone: true }));
    await new Promise(r => setTimeout(r, 0));
    const key = scopedKey(ScopedBases.trainingNotes, 'u1');
    expect(await AsyncStorage.getItem(key)).toContain('Rehab');
    expect(await AsyncStorage.getItem(scopedKey(ScopedBases.trainingLocalPrefs, 'u1'))).toContain(
      'true'
    );
    // other users never see it
    expect(await AsyncStorage.getItem(scopedKey(ScopedBases.trainingNotes, 'u2'))).toBeNull();

    await eraseUserLocalData('u1');
    expect(await AsyncStorage.getItem(key)).toBeNull();
    expect(await AsyncStorage.getItem(scopedKey(ScopedBases.trainingLocalPrefs, 'u1'))).toBeNull();
  });
});

describe('update before first load', () => {
  it('preserves stored fields and applies the change', async () => {
    const { ScopedStorage } = require('@/services/storage/scopedStorage');
    await ScopedStorage.setItem(
      prefsStore.base,
      { ...normalizePrefs(null), showGymPass: false },
      'u9'
    );
    prefsStore.resetCache();
    prefsStore.update('u9', c => ({ ...c, onboardingDone: true }));
    await new Promise(r => setTimeout(r, 0));
    await new Promise(r => setTimeout(r, 0));
    expect(prefsStore.get('u9').showGymPass).toBe(false);
    expect(prefsStore.get('u9').onboardingDone).toBe(true);
  });
});
