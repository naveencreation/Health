import React from 'react';
import { act, render, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { getDoc, getDocs, setDoc } from 'firebase/firestore';
import { mealPhotoService } from '@/services/storage/mealPhotoService';
import { useAuth, useDailyLog, useFoodData, useGoals } from '..';
import { HealthProvider, getUserLogsKey } from '../HealthContext';
import { eraseUserLocalData } from '@/services/storage/accountErasure';
import { logoutKeys, trainingDataKeys, ScopedBases, scopedKey } from '@/services/storage/keys';
import {
  beginTrainingSync,
  isTrainingSyncBlocked,
  resumeTrainingSync,
} from '@/services/training/syncBarrier';
import { toDateString } from '@/utils/dateUtils';
import { TrainingScopedBases, trainingKeyForUser } from '@/services/training/trainingKeys';
import { RestNotificationService } from '@/services/training/restNotifications';
import { migrateGuestTrainingToAccount } from '@/services/training/trainingMigration';
import type { DailyLog, FoodItem } from '@/types';

let mockAuthCallback: ((user: unknown) => Promise<void> | void) | null = null;

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(() => Promise.resolve(null)),
    setItem: jest.fn(() => Promise.resolve()),
    removeItem: jest.fn(() => Promise.resolve()),
    multiRemove: jest.fn(() => Promise.resolve()),
    getAllKeys: jest.fn(() => Promise.resolve([])),
  },
}));

jest.mock('@/services/firebase', () => ({
  auth: { currentUser: null },
  db: {},
}));

jest.mock('firebase/auth', () => ({
  createUserWithEmailAndPassword: jest.fn(),
  signInWithEmailAndPassword: jest.fn(),
  sendPasswordResetEmail: jest.fn(),
  signOut: jest.fn(() => Promise.resolve()),
  onAuthStateChanged: jest.fn((_auth: unknown, cb: (user: unknown) => void) => {
    mockAuthCallback = cb;
    return jest.fn();
  }),
  updateProfile: jest.fn(() => Promise.resolve()),
  deleteUser: jest.fn(),
  reauthenticateWithCredential: jest.fn(),
  EmailAuthProvider: { credential: jest.fn() },
}));

jest.mock('firebase/firestore', () => ({
  doc: jest.fn((_db: unknown, ...segs: string[]) => segs.join('/')),
  setDoc: jest.fn(() => Promise.resolve()),
  getDoc: jest.fn(() => Promise.resolve({ exists: () => false })),
  collection: jest.fn((_db: unknown, ...segs: string[]) => segs.join('/')),
  getDocs: jest.fn(() => Promise.resolve({ docs: [], empty: true })),
  deleteDoc: jest.fn(() => Promise.resolve()),
  deleteField: jest.fn(() => ({ _delete: true })),
  writeBatch: jest.fn(),
  query: jest.fn((...a: unknown[]) => a),
  orderBy: jest.fn(),
  limit: jest.fn(),
}));

jest.mock('@/services/storage/accountErasure', () => ({
  eraseUserLocalData: jest.fn(() => Promise.resolve()),
  eraseDeviceSessionMirrors: jest.fn(() => Promise.resolve()),
}));

jest.mock('@/services/training/restNotifications', () => ({
  RestNotificationService: { cancelRestEnd: jest.fn(() => Promise.resolve()) },
}));

jest.mock('@/services/training/trainingMigration', () => {
  const migrate = jest.fn(() => Promise.resolve(0));
  const memo = new Map<string, Promise<number>>();
  return {
    migrateGuestTrainingToAccount: migrate,
    // Same per-uid memoization as the real module
    ensureGuestTrainingMigration: (uid: string) => {
      if (!memo.has(uid)) memo.set(uid, (migrate as any)(uid));
      return memo.get(uid);
    },
  };
});

jest.mock('@/services/ai/storage/SecureKeyStorage', () => ({
  SecureKeyStorage: {
    restoreFromFirestore: jest.fn(() => Promise.resolve(false)),
    invalidateCache: jest.fn(),
    removeApiKey: jest.fn(() => Promise.resolve()),
  },
}));

jest.mock('@/data/avatars', () => ({
  DEFAULT_AVATAR_URL: 'asset:men',
  LOCAL_AVATAR_ASSETS: {},
  isLocalAssetAvatar: jest.fn(),
  getLocalAssetSource: jest.fn(),
  AVATAR_PRESETS: [],
}));

// The mocked module's auth object: tests set currentUser to simulate the Firebase session
// eslint-disable-next-line @typescript-eslint/no-require-imports
const firebaseAuth = (require('@/services/firebase') as { auth: { currentUser: unknown } }).auth;

const useSlices = () => ({ ...useAuth(), ...useGoals(), ...useDailyLog(), ...useFoodData() });
let result: ReturnType<typeof useSlices>;
function Consumer() {
  result = useSlices();
  return null;
}

async function mountProvider() {
  await render(
    <HealthProvider>
      <Consumer />
    </HealthProvider>
  );
  await waitFor(() => expect(Object.keys(result.dailyLogs).length).toBeGreaterThan(0));
  await waitFor(() => expect(mockAuthCallback).not.toBeNull());
}

const cloudWrites = () =>
  (setDoc as jest.Mock).mock.calls.filter(c => String(c[0]).includes('dailyLogs'));

const waterLog = (date: string, waterMl: number): DailyLog => ({
  date,
  meals: [],
  waterMl,
  steps: 0,
  activities: [],
});

const firebaseUser = (uid: string) => ({ uid, email: `${uid}@x.test`, displayName: 'Tester' });

beforeEach(() => {
  mockAuthCallback = null;
  firebaseAuth.currentUser = null;
  resumeTrainingSync('u1');
  resumeTrainingSync('u2');
  jest.clearAllMocks();
  (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
});

describe('auth flows', () => {
  beforeEach(mountProvider);

  test('register resolves with the new uid', async () => {
    (createUserWithEmailAndPassword as jest.Mock).mockResolvedValue({ user: firebaseUser('u1') });
    let res: unknown;
    await act(async () => {
      res = await result.register({ name: 'Tester', email: ' A@X.test ', password: 'secret1' });
    });
    expect(res).toEqual({ success: true, uid: 'u1' });
    expect((createUserWithEmailAndPassword as jest.Mock).mock.calls[0][1]).toBe('a@x.test');
    expect(result.currentUser?.id).toBe('u1');
  });

  test.each([
    ['auth/email-already-in-use'],
    ['auth/weak-password'],
    ['auth/network-request-failed'],
  ])('register maps %s to a typed failure', async code => {
    (createUserWithEmailAndPassword as jest.Mock).mockRejectedValue({ code, message: 'sdk' });
    let res: any;
    await act(async () => {
      res = await result.register({ name: 'T', email: 'a@x.test', password: 'pw' });
    });
    expect(res.success).toBe(false);
    expect(res.code).toBe(code);
    expect(res.error.length).toBeGreaterThan(0);
    expect(result.currentUser).toBeNull();
  });

  test('login resolves with the uid and signs the user in', async () => {
    (signInWithEmailAndPassword as jest.Mock).mockResolvedValue({ user: firebaseUser('u2') });
    let res: unknown;
    await act(async () => {
      res = await result.login('U2@x.test', 'pw');
    });
    expect(res).toEqual({ success: true, uid: 'u2' });
    expect(result.currentUser?.id).toBe('u2');
  });

  test.each([
    ['auth/invalid-credential', 'Invalid email or password'],
    ['auth/too-many-requests', 'Too many attempts. Please try again later.'],
  ])('login maps %s', async (code, message) => {
    (signInWithEmailAndPassword as jest.Mock).mockRejectedValue({ code });
    let res: unknown;
    await act(async () => {
      res = await result.login('a@x.test', 'bad');
    });
    expect(res).toEqual({ success: false, error: message, code });
    expect(result.currentUser).toBeNull();
  });

  test('login reports a network failure', async () => {
    (signInWithEmailAndPassword as jest.Mock).mockRejectedValue({
      code: 'auth/network-request-failed',
    });
    let res: any;
    await act(async () => {
      res = await result.login('a@x.test', 'pw');
    });
    expect(res.code).toBe('auth/network-request-failed');
    expect(res.error).toMatch(/network/i);
  });

  test('sendPasswordReset succeeds and maps errors with the reset context', async () => {
    (sendPasswordResetEmail as jest.Mock).mockResolvedValueOnce(undefined);
    await expect(result.sendPasswordReset('a@x.test')).resolves.toEqual({ success: true });

    (sendPasswordResetEmail as jest.Mock).mockRejectedValueOnce({ code: 'auth/user-not-found' });
    await expect(result.sendPasswordReset('a@x.test')).resolves.toEqual({
      success: false,
      error: 'No account found with this email address.',
    });

    (sendPasswordResetEmail as jest.Mock).mockRejectedValueOnce({
      code: 'auth/too-many-requests',
    });
    const res = await result.sendPasswordReset('a@x.test');
    expect(res.error).toMatch(/Too many reset attempts/);
  });
});

describe('logout', () => {
  beforeEach(mountProvider);

  test('signs out, removes the session and device mirror keys and ends the session', async () => {
    firebaseAuth.currentUser = firebaseUser('u1');
    (signInWithEmailAndPassword as jest.Mock).mockResolvedValue({ user: firebaseUser('u1') });
    await act(async () => {
      await result.login('u1@x.test', 'pw');
    });
    (AsyncStorage.multiRemove as jest.Mock).mockClear();

    let ok = false;
    await act(async () => {
      ok = await result.logout();
    });
    expect(ok).toBe(true);
    expect(signOut).toHaveBeenCalled();
    expect(AsyncStorage.multiRemove).toHaveBeenCalledWith(logoutKeys('u1'));
    expect(result.currentUser).toBeNull();
    expect(isTrainingSyncBlocked('u1')).toBe(true);

    // Signing back in as u1 resumes training sync cleanly
    await act(async () => {
      await result.login('u1@x.test', 'pw');
    });
    expect(isTrainingSyncBlocked('u1')).toBe(false);
  });

  test.each([
    ['clears', [], true],
    ['keeps (for the next sign-in upload)', [{ entity: 'routines', id: 'r1' }], false],
  ])('logout %s training data (sync queue empty or pending)', async (_label, queue, cleared) => {
    const queueKey = scopedKey(ScopedBases.trainingSyncQueue, 'u1');
    (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) =>
      Promise.resolve(key === queueKey ? JSON.stringify(queue) : null)
    );
    firebaseAuth.currentUser = firebaseUser('u1');
    (signInWithEmailAndPassword as jest.Mock).mockResolvedValue({ user: firebaseUser('u1') });
    await act(async () => {
      await result.login('u1@x.test', 'pw');
    });
    (AsyncStorage.multiRemove as jest.Mock).mockClear();
    await act(async () => {
      await result.logout();
    });
    const removed = (AsyncStorage.multiRemove as jest.Mock).mock.calls.flatMap(c => c[0]);
    for (const key of trainingDataKeys('u1')) {
      if (cleared) expect(removed).toContain(key);
      else expect(removed).not.toContain(key);
    }
  });

  test('logout aborts and resumes training sync if an in-flight training sync times out', async () => {
    jest.useFakeTimers();
    let finishTraining!: () => void;
    try {
      firebaseAuth.currentUser = firebaseUser('u1');
      (signInWithEmailAndPassword as jest.Mock).mockResolvedValue({ user: firebaseUser('u1') });
      await act(async () => {
        await result.login('u1@x.test', 'pw');
      });
      finishTraining = beginTrainingSync('u1')!;
      let ok = true;
      await act(async () => {
        const pending = result.logout();
        await jest.advanceTimersByTimeAsync(5100);
        ok = await pending;
      });
      expect(ok).toBe(false);
      expect(signOut).not.toHaveBeenCalled();
      expect(isTrainingSyncBlocked('u1')).toBe(false);
      expect(result.currentUser?.id).toBe('u1');
    } finally {
      finishTraining?.();
      jest.useRealTimers();
    }
  });

  test('no cloud write happens for an edit made after logout', async () => {
    jest.useFakeTimers();
    try {
      firebaseAuth.currentUser = firebaseUser('u1');
      (signInWithEmailAndPassword as jest.Mock).mockResolvedValue({ user: firebaseUser('u1') });
      await act(async () => {
        await result.login('u1@x.test', 'pw');
      });
      await act(async () => {
        await jest.advanceTimersByTimeAsync(2000);
      });
      await act(async () => {
        await result.logout();
      });
      (setDoc as jest.Mock).mockClear();
      await act(async () => {
        result.addWater(250);
        await jest.advanceTimersByTimeAsync(3000);
      });
      expect(cloudWrites()).toHaveLength(0);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('guest sign-up training migration', () => {
  beforeEach(mountProvider);

  test('migrates once, before currentUser switches to the new uid; never on sign-in', async () => {
    await act(async () => {
      await result.loginAnonymous('Pal');
    });
    expect(result.currentUser?.isGuest).toBe(true);

    let userAtMigration: string | null | undefined = 'unset';
    (migrateGuestTrainingToAccount as jest.Mock).mockImplementationOnce(async () => {
      userAtMigration = result.currentUser?.id ?? null;
      return 0;
    });
    (createUserWithEmailAndPassword as jest.Mock).mockImplementation(async () => {
      const user = firebaseUser('u1');
      // Firebase fires the auth listener before createUser resolves
      await mockAuthCallback?.(user);
      return { user };
    });
    await act(async () => {
      await result.register({ name: 'Tester', email: 'a@x.test', password: 'secret1' });
    });
    expect(migrateGuestTrainingToAccount).toHaveBeenCalledTimes(1);
    expect(migrateGuestTrainingToAccount).toHaveBeenCalledWith('u1');
    expect(userAtMigration).not.toBe('u1');
    expect(result.currentUser?.id).toBe('u1');

    (migrateGuestTrainingToAccount as jest.Mock).mockClear();
    await act(async () => {
      await mockAuthCallback?.(firebaseUser('u2'));
    });
    expect(migrateGuestTrainingToAccount).not.toHaveBeenCalled();
  });

  test('register waits for the migration even when the auth listener fires after it', async () => {
    await act(async () => {
      await result.loginAnonymous('Pal');
    });
    let finishMigration: (n: number) => void = () => {};
    let userAtFinish: string | null | undefined = 'unset';
    (migrateGuestTrainingToAccount as jest.Mock).mockImplementationOnce(
      () =>
        new Promise<number>(resolve => {
          finishMigration = n => {
            userAtFinish = result.currentUser?.id ?? null;
            resolve(n);
          };
        })
    );
    const user = firebaseUser('u3');
    (createUserWithEmailAndPassword as jest.Mock).mockImplementation(async () => ({ user }));
    let registerDone = false;
    let registering: Promise<unknown> = Promise.resolve();
    await act(async () => {
      registering = result
        .register({ name: 'Tester', email: 'b@x.test', password: 'secret1' })
        .then(() => {
          registerDone = true;
        });
      await new Promise(r => setTimeout(r, 20));
    });
    // register is blocked on the migration; currentUser must not have switched yet
    expect(registerDone).toBe(false);
    expect(result.currentUser?.id).not.toBe('u3');
    // The listener fires late and shares the same migration
    await act(async () => {
      void mockAuthCallback?.(user);
      finishMigration(0);
      await registering;
    });
    expect(migrateGuestTrainingToAccount).toHaveBeenCalledTimes(1);
    expect(userAtFinish).not.toBe('u3');
    expect(result.currentUser?.id).toBe('u3');
  });
});

describe('local-only users never reach the cloud', () => {
  beforeEach(mountProvider);

  test.each([['guest'], ['demo_ user']])('%s edits are not written to Firestore', async name => {
    jest.useFakeTimers();
    try {
      await act(async () => {
        if (name === 'guest') await result.loginAnonymous('Pal');
        else await result.loginDemo();
      });
      expect(result.currentUser?.isGuest).toBe(true);
      await act(async () => {
        result.addWater(250);
        result.updateGoals({ dailyCalorieBudget: 2400 });
        await jest.advanceTimersByTimeAsync(3000);
      });
      expect(setDoc).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('deleteAccount', () => {
  beforeEach(mountProvider);

  test('erases the per-user local data once the auth delete succeeded and waits for in-flight training sync', async () => {
    (deleteUser as jest.Mock).mockResolvedValue(undefined);
    firebaseAuth.currentUser = { ...firebaseUser('u1'), email: null, isAnonymous: true };
    const finishTraining = beginTrainingSync('u1')!;
    let settled = false;
    let res: unknown;
    const pending = result.deleteAccount().then(r => {
      settled = true;
      res = r;
    });
    await Promise.resolve();
    expect(settled).toBe(false);
    expect(deleteUser).not.toHaveBeenCalled();
    expect(eraseUserLocalData).not.toHaveBeenCalled();

    await act(async () => {
      finishTraining();
      await pending;
    });
    expect(res).toEqual({ success: true });
    expect(eraseUserLocalData).toHaveBeenCalledWith('u1');
    expect(isTrainingSyncBlocked('u1')).toBe(true);
  });

  test('a failed auth delete keeps the local data and resumes training sync', async () => {
    (deleteUser as jest.Mock).mockRejectedValue({ code: 'auth/requires-recent-login' });
    firebaseAuth.currentUser = { ...firebaseUser('u1'), email: null, isAnonymous: true };
    let res: any;
    await act(async () => {
      res = await result.deleteAccount();
    });
    expect(res.success).toBe(false);
    expect(eraseUserLocalData).not.toHaveBeenCalled();
    expect(isTrainingSyncBlocked('u1')).toBe(false);
  });
});

describe('hydration and cloud sync', () => {
  const today = toDateString();

  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => jest.useRealTimers());

  test('writes nothing until hydration finishes, then uploads the pre-hydration edit', async () => {
    await mountProvider();
    firebaseAuth.currentUser = firebaseUser('u1');

    let releaseCloud: (v: unknown) => void = () => {};
    // Only the dailyLogs query (an array from the query mock) waits; customFoods resolves empty
    (getDocs as jest.Mock).mockImplementation((ref: unknown) =>
      Array.isArray(ref)
        ? new Promise(resolve => {
            releaseCloud = resolve;
          })
        : Promise.resolve({ empty: true, docs: [] })
    );
    (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) =>
      Promise.resolve(
        key === getUserLogsKey('u1') ? JSON.stringify({ [today]: waterLog(today, 100) }) : null
      )
    );

    await act(async () => {
      void mockAuthCallback?.(firebaseUser('u1'));
      await jest.advanceTimersByTimeAsync(10);
    });

    // An edit while the cloud fetch is still in flight must not upload yet
    await act(async () => {
      result.addWater(50);
      await jest.advanceTimersByTimeAsync(3000);
    });
    expect(cloudWrites()).toHaveLength(0);

    await act(async () => {
      releaseCloud({ empty: false, docs: [{ id: today, data: () => waterLog(today, 900) }] });
      await jest.advanceTimersByTimeAsync(3000);
    });
    expect(cloudWrites().length).toBeGreaterThan(0);
    expect(String(cloudWrites()[0][0])).toBe(`users/u1/dailyLogs/${today}`);
  });

  test('cloud-only days are merged in and a later local edit uploads once after 1 s', async () => {
    await mountProvider();
    firebaseAuth.currentUser = firebaseUser('u1');
    const past = '2020-01-02';
    (getDocs as jest.Mock).mockImplementation((ref: unknown) =>
      Promise.resolve(
        Array.isArray(ref)
          ? { empty: false, docs: [{ id: past, data: () => waterLog(past, 700) }] }
          : { empty: true, docs: [] }
      )
    );

    await act(async () => {
      void mockAuthCallback?.(firebaseUser('u1'));
      await jest.advanceTimersByTimeAsync(50);
    });
    expect(result.dailyLogs[past]?.waterMl).toBe(700);

    await act(async () => {
      await jest.advanceTimersByTimeAsync(3000);
    });
    (setDoc as jest.Mock).mockClear();

    await act(async () => {
      result.addWater(250);
    });
    await act(async () => {
      await jest.advanceTimersByTimeAsync(900);
    });
    expect(cloudWrites()).toHaveLength(0);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(200);
    });
    const writes = cloudWrites();
    expect(writes).toHaveLength(1);
    expect(String(writes[0][0])).toBe(`users/u1/dailyLogs/${today}`);
  });
});

describe('hydration edge cases', () => {
  const today = toDateString();

  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => jest.useRealTimers());

  const isLogsQuery = (ref: unknown) => Array.isArray(ref);

  test('goals set while hydrating upload once hydration ends', async () => {
    await mountProvider();
    firebaseAuth.currentUser = firebaseUser('u1');
    let releaseUserDoc: (v: unknown) => void = () => {};
    (getDoc as jest.Mock).mockImplementationOnce(
      () =>
        new Promise(resolve => {
          releaseUserDoc = resolve;
        })
    );

    await act(async () => {
      void mockAuthCallback?.(firebaseUser('u1'));
      await jest.advanceTimersByTimeAsync(10);
    });
    await act(async () => {
      result.updateGoals({ dailyCalorieBudget: 2400 });
      await jest.advanceTimersByTimeAsync(3000);
    });
    const goalWrites = () =>
      (setDoc as jest.Mock).mock.calls.filter(c => String(c[0]) === 'users/u1');
    expect(goalWrites()).toHaveLength(0);

    await act(async () => {
      releaseUserDoc({ exists: () => false });
      await jest.advanceTimersByTimeAsync(3000);
    });
    expect(goalWrites().length).toBeGreaterThan(0);
    expect(result.userGoals.dailyCalorieBudget).toBe(2400);
  });

  test('a goal edited while hydrating keeps the cloud values of every other goal', async () => {
    await mountProvider();
    firebaseAuth.currentUser = firebaseUser('u1');
    let releaseUserDoc: (v: unknown) => void = () => {};
    (getDoc as jest.Mock).mockImplementationOnce(
      () =>
        new Promise(resolve => {
          releaseUserDoc = resolve;
        })
    );

    await act(async () => {
      void mockAuthCallback?.(firebaseUser('u1'));
      await jest.advanceTimersByTimeAsync(10);
    });
    await act(async () => {
      result.updateGoals({ waterGoalMl: 3500 });
      await jest.advanceTimersByTimeAsync(10);
    });
    await act(async () => {
      releaseUserDoc({
        exists: () => true,
        data: () => ({
          goals: { dailyCalorieBudget: 1800, age: 41, gender: 'female', heightCm: 168 },
        }),
      });
      await jest.advanceTimersByTimeAsync(10);
    });
    await act(async () => {
      await jest.advanceTimersByTimeAsync(3000);
    });

    expect(result.userGoals).toMatchObject({
      dailyCalorieBudget: 1800,
      age: 41,
      gender: 'female',
      heightCm: 168,
      waterGoalMl: 3500,
    });
    const uploaded = (setDoc as jest.Mock).mock.calls
      .filter(c => String(c[0]) === 'users/u1')
      .map(c => (c[1] as { goals: Record<string, unknown> }).goals);
    expect(uploaded.length).toBeGreaterThan(0);
    expect(uploaded[uploaded.length - 1]).toMatchObject({
      dailyCalorieBudget: 1800,
      age: 41,
      gender: 'female',
      heightCm: 168,
      waterGoalMl: 3500,
    });
  });

  test('hydration persists edits made after the merge, not its own merged copy', async () => {
    await mountProvider();
    firebaseAuth.currentUser = firebaseUser('u1');
    let releaseFoods: (v: unknown) => void = () => {};
    (getDocs as jest.Mock).mockImplementation((ref: unknown) =>
      isLogsQuery(ref)
        ? Promise.resolve({ empty: true, docs: [] })
        : new Promise(resolve => {
            releaseFoods = resolve;
          })
    );

    await act(async () => {
      void mockAuthCallback?.(firebaseUser('u1'));
      await jest.advanceTimersByTimeAsync(50);
    });
    await act(async () => {
      result.addWater(300);
    });
    await act(async () => {
      releaseFoods({ empty: true, docs: [] });
      await jest.advanceTimersByTimeAsync(3000);
    });

    const logWrites = (AsyncStorage.setItem as jest.Mock).mock.calls.filter(
      c => c[0] === getUserLogsKey('u1')
    );
    const last = JSON.parse(logWrites[logWrites.length - 1][1]);
    expect(last[today].waterMl).toBe(300);
    // and the edit is uploaded, not just stored
    expect(cloudWrites().some(c => (c[1] as { waterMl?: number }).waterMl === 300)).toBe(true);
  });

  test('a forced logout with unsynced edits keeps the user logs key', async () => {
    await mountProvider();
    firebaseAuth.currentUser = firebaseUser('u1');
    (getDocs as jest.Mock).mockImplementation((ref: unknown) =>
      isLogsQuery(ref) ? new Promise(() => {}) : Promise.resolve({ empty: true, docs: [] })
    );
    await act(async () => {
      void mockAuthCallback?.(firebaseUser('u1'));
      await jest.advanceTimersByTimeAsync(50);
    });
    await act(async () => {
      result.addWater(200);
    });
    (AsyncStorage.multiRemove as jest.Mock).mockClear();

    let ok = true;
    await act(async () => {
      ok = await result.logout();
    });
    expect(ok).toBe(false);
    expect(AsyncStorage.multiRemove).not.toHaveBeenCalled();

    await act(async () => {
      ok = await result.logout(true);
    });
    expect(ok).toBe(true);
    const removed = (AsyncStorage.multiRemove as jest.Mock).mock.calls[0][0] as string[];
    expect(removed).not.toContain(getUserLogsKey('u1'));
    expect(removed).toEqual(logoutKeys('u1').filter(k => k !== getUserLogsKey('u1')));
  });
  test('a forced logout proceeds when the training sync barrier times out', async () => {
    await mountProvider();
    firebaseAuth.currentUser = firebaseUser('u1');
    await act(async () => {
      void mockAuthCallback?.(firebaseUser('u1'));
      await jest.advanceTimersByTimeAsync(50);
    });
    const barrier = require('@/services/training/syncBarrier');
    const spy = jest.spyOn(barrier, 'pauseTrainingSync').mockResolvedValue(false);
    try {
      let ok = true;
      await act(async () => {
        ok = await result.logout();
      });
      expect(ok).toBe(false);
      await act(async () => {
        ok = await result.logout(true);
      });
      expect(ok).toBe(true);
    } finally {
      spy.mockRestore();
    }
  });

  test('logout cancels the live draft rest notification', async () => {
    await mountProvider();
    firebaseAuth.currentUser = firebaseUser('u1');
    await act(async () => {
      void mockAuthCallback?.(firebaseUser('u1'));
      await jest.advanceTimersByTimeAsync(50);
    });
    const draftKey = trainingKeyForUser(TrainingScopedBases.liveDraft, 'u1');
    (AsyncStorage.getItem as jest.Mock).mockImplementation(async (k: string) =>
      k === draftKey ? JSON.stringify({ id: 'ses_live' }) : null
    );
    try {
      await act(async () => {
        await result.logout(true);
      });
    } finally {
      (AsyncStorage.getItem as jest.Mock).mockReset();
    }
    expect(RestNotificationService.cancelRestEnd).toHaveBeenCalledWith('ses_live');
  });

  test('a forced logout whose sign-out fails does not overwrite the user logs key', async () => {
    await mountProvider();
    firebaseAuth.currentUser = firebaseUser('u1');
    (getDocs as jest.Mock).mockImplementation((ref: unknown) =>
      isLogsQuery(ref) ? new Promise(() => {}) : Promise.resolve({ empty: true, docs: [] })
    );
    await act(async () => {
      void mockAuthCallback?.(firebaseUser('u1'));
      await jest.advanceTimersByTimeAsync(50);
    });
    await act(async () => {
      result.addWater(200);
    });
    (signOut as jest.Mock).mockRejectedValueOnce(new Error('sign-out failed'));
    (AsyncStorage.setItem as jest.Mock).mockClear();

    await act(async () => {
      await result.logout(true);
    });
    const userLogWrites = (AsyncStorage.setItem as jest.Mock).mock.calls.filter(
      c => c[0] === getUserLogsKey('u1')
    );
    expect(userLogWrites).toHaveLength(0);
  });

  test('after a forced logout, a guest logout is not blocked by the previous user queue', async () => {
    await mountProvider();
    firebaseAuth.currentUser = firebaseUser('u1');
    (getDocs as jest.Mock).mockImplementation((ref: unknown) =>
      isLogsQuery(ref) ? new Promise(() => {}) : Promise.resolve({ empty: true, docs: [] })
    );
    await act(async () => {
      void mockAuthCallback?.(firebaseUser('u1'));
      await jest.advanceTimersByTimeAsync(50);
    });
    await act(async () => {
      result.addWater(200);
    });
    await act(async () => {
      await result.logout(true);
    });
    firebaseAuth.currentUser = null;
    await act(async () => {
      await jest.advanceTimersByTimeAsync(600);
    });

    let ok = false;
    await act(async () => {
      ok = await result.logout();
    });
    expect(ok).toBe(true);
  });
});

describe('removing a meal keeps a shared photo', () => {
  beforeEach(mountProvider);

  const food = (imageUrl: string): FoodItem => ({
    id: 'x',
    name: 'Plate',
    category: 'snacks',
    categoryLabel: 'Snacks',
    servingUnit: 'plate',
    defaultServingSize: 1,
    calories: 100,
    carbs: 10,
    protein: 5,
    fat: 2,
    fiber: 1,
    imageUrl,
  });

  test('deletes the photo only when no custom food or meal still uses it', async () => {
    const del = jest.spyOn(mealPhotoService, 'deleteMealPhoto').mockResolvedValue();
    await act(async () => {
      await result.loginAnonymous('Pal');
    });
    await act(async () => {
      result.addCustomFood({ ...food('photo-a'), isCustom: true });
      result.addMealItem('lunch', food('photo-a'), 1, 'm1');
      result.addMealItem('dinner', food('photo-b'), 1, 'm2');
      result.addMealItem('snacks', food('photo-b'), 1, 'm3');
    });
    await act(async () => {
      result.removeMealItem('m1'); // custom food still shows photo-a
      result.removeMealItem('m2'); // m3 still shows photo-b
    });
    expect(del).not.toHaveBeenCalled();
    await act(async () => {
      result.removeMealItem('m3');
    });
    expect(del).toHaveBeenCalledTimes(1);
    expect(del.mock.calls[0][1]).toBe('m3');
    del.mockRestore();
  });
});
