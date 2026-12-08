import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { toDateString, shiftDateClamped } from '@/utils/dateUtils';
import {
  DailyLog,
  FoodItem,
  LoggedMealItem,
  MealType,
  UserGoals,
  AuthUser,
  RegisterData,
  WaterLogEntry,
  WeightLogEntry,
  OnboardingPlanPayload,
} from '@/types';
import { NotificationScheduler } from '@/services/notifications';
import { ScopedStorage } from '@/services/storage/scopedStorage';
import { INITIAL_FOOD_DATABASE } from '@/data/foodDatabase';
import { DEFAULT_AVATAR_URL } from '@/data/avatars';
import { auth, db } from '@/services/firebase';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  sendPasswordResetEmail,
  onAuthStateChanged,
  updateProfile,
  deleteUser,
  reauthenticateWithCredential,
  EmailAuthProvider,
} from 'firebase/auth';
import {
  doc,
  setDoc,
  getDoc,
  collection,
  getDocs,
  deleteDoc,
  writeBatch,
  query,
  orderBy,
  limit,
} from 'firebase/firestore';
import { SecureKeyStorage } from '@/services/ai/storage/SecureKeyStorage';
import { PaymentService } from '@/services/payments/paymentService';
import {
  addMeal,
  removeMeal,
  updateMealQuantity as updateMealQuantityIn,
  buildMealItem,
  addWater as addWaterTo,
  removeWaterEntry as removeWaterEntryFrom,
  updateWaterEntry as updateWaterEntryIn,
  resetWater as resetWaterIn,
  addWorkout as addWorkoutTo,
  removeWorkout as removeWorkoutFrom,
  updateWorkout as updateWorkoutIn,
  upsertTrainingActivity as upsertTrainingActivityIn,
  removeTrainingActivity as removeTrainingActivityFrom,
  addSteps as addStepsTo,
  removeStepEntry as removeStepEntryFrom,
  batchUpdateDailySteps as batchUpdateStepsIn,
  logWeight as logWeightIn,
  deleteWeightEntry as deleteWeightEntryFrom,
  updateWeightEntry as updateWeightEntryIn,
  goalsAfterWeightEdit,
  clampToToday,
  emptyDailyLog,
} from '@/services/logs/logMutations';
import {
  DEFAULT_GOALS,
  DEMO_USER,
  mapAuthError,
  mapReauthError,
  toAuthErrorCode,
  type AuthResult,
  resetToSignedOut,
  toAuthUser,
  toGuestUser,
} from './authAdapter';
import { Monitoring } from '@/services/monitoring';
import { mealPhotoService } from '@/services/storage/mealPhotoService';
import { isMealPhotoStillUsed } from '@/services/storage/mealPhotoUsage';
import { eraseDeviceSessionMirrors, eraseUserLocalData } from '@/services/storage/accountErasure';
import { pauseTrainingSync, resumeTrainingSync } from '@/services/training/syncBarrier';
import { RestNotificationService } from '@/services/training/restNotifications';
import { TrainingScopedBases, trainingKeyForUser } from '@/services/training/trainingKeys';
import { ensureGuestTrainingMigration } from '@/services/training/trainingMigration';
import { loadLocalCustomFoods } from '@/services/storage/customFoodsStorage';
import {
  GlobalKeys,
  ScopedBases,
  logoutKeys,
  trainingDataKeys,
  getUserCustomFoodsKey,
  getUserGoalsKey,
  getUserLogsKey,
} from '@/services/storage/keys';
import { mergeCloudLogs, cloudLogsFromDocs } from '@/services/sync/mergeCloudLogs';
import { changedLogDates } from '@/services/sync/changedLogDates';
import { canSync } from '@/services/sync/canSync';
import { LogSync } from '@/services/sync/logSync';
import { changedGoalKeys, withGoalKeys } from '@/services/sync/goalsEdit';
import {
  cleanDailyLog,
  dailyLogFromFirestore,
  dailyLogToFirestore,
  userGoalsToFirestore,
  userGoalsFromFirestore,
  registerProfileToFirestore,
  customFoodToFirestore,
  customFoodFromFirestore,
} from '@/services/sync/schemas';

export const STORAGE_KEYS = {
  DAILY_LOGS: GlobalKeys.dailyLogsMirror,
  USER_GOALS: GlobalKeys.userGoalsMirror,
  CUSTOM_FOODS: GlobalKeys.customFoodsMirror,
  AUTH: GlobalKeys.auth,
};

export { getUserLogsKey, getUserGoalsKey, getUserCustomFoodsKey };

import { BIOMETRIC_DEFAULTS } from '@/constants/biometricDefaults';

/**
 * Consecutive days with something the user logged: a meal, water, a weigh-in or a workout.
 * Steps alone don't count, since Health Connect syncs them without the user doing anything.
 * An empty today doesn't break the streak until the day is over. 0 when nothing is logged.
 */
export const computeStreak = (logs: Record<string, DailyLog>, now: Date = new Date()): number => {
  const isActive = (log?: DailyLog) =>
    Boolean(
      log &&
      ((log.meals?.length ?? 0) > 0 ||
        (log.waterMl ?? 0) > 0 ||
        (log.weightEntries?.length ?? 0) > 0 ||
        (log.activities?.length ?? 0) > 0)
    );
  const d = new Date(now);
  if (!isActive(logs[toDateString(d)])) d.setDate(d.getDate() - 1);
  let streak = 0;
  // Ends at the first gap; logs are finite, so this terminates
  while (isActive(logs[toDateString(d)])) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
};

import { AuthContext, AuthContextValue } from './auth';
import { GoalsContext, GoalsContextValue } from './goals';
import { DailyLogContext, DailyLogContextValue, WorkoutUpdates } from './logs';
import { FoodContext, FoodContextValue } from './food';
import { dayBurnKcal } from '@/services/domain/stepMetrics';
import { resolveGoals } from '@/services/domain/goals';
import { planToGoals } from '@/services/domain/plan';
import { sumMeals, remainingKcal } from '@/services/domain/nutritionMath';
import { MEALS, toMealType } from '@/services/domain/meals';

export const HealthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [selectedDate, setSelectedDateState] = useState<string>(toDateString());
  const [todayStr, setTodayStr] = useState<string>(toDateString());
  const todayRef = useRef<string>(todayStr);

  // Strict date ceiling clamp: selectedDate can NEVER exceed today
  const setSelectedDate = useCallback((action: string | ((prev: string) => string)) => {
    setSelectedDateState(prev => {
      const resolved = typeof action === 'function' ? action(prev) : action;
      const today = toDateString();
      return resolved > today ? today : resolved;
    });
  }, []);

  // Midnight rollover & AppState resume listener
  useEffect(() => {
    const handleCheckDate = () => {
      const currentRealToday = toDateString();
      if (currentRealToday !== todayRef.current) {
        const previousToday = todayRef.current;
        todayRef.current = currentRealToday;
        setTodayStr(currentRealToday);
        // If user was viewing yesterday's date, advance to new Today
        setSelectedDateState(prev => (prev === previousToday ? currentRealToday : prev));
      }
    };

    const sub = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') {
        handleCheckDate();
      }
    });

    const interval = setInterval(handleCheckDate, 30000);

    return () => {
      sub.remove();
      clearInterval(interval);
    };
  }, []);
  const [userGoals, setUserGoals] = useState<UserGoals>(DEFAULT_GOALS);
  const [dailyLogs, setDailyLogsState] = useState<Record<string, DailyLog>>({});
  // Always the latest logs, including edits not rendered yet. Every write goes through
  // setDailyLogs below, so a mutation computes its next logs from this (not from a stale
  // render) and can do its side effects outside any state updater.
  const dailyLogsRef = useRef<Record<string, DailyLog>>({});
  const setDailyLogs = useCallback(
    (
      action:
        Record<string, DailyLog> | ((prev: Record<string, DailyLog>) => Record<string, DailyLog>)
    ) => {
      const next = typeof action === 'function' ? action(dailyLogsRef.current) : action;
      dailyLogsRef.current = next;
      setDailyLogsState(next);
    },
    []
  );
  const [customFoods, setCustomFoodsState] = useState<FoodItem[]>([]);
  // Same single-write-path pattern as the logs: mutations read the latest list from the ref
  const customFoodsRef = useRef<FoodItem[]>([]);
  const setCustomFoods = useCallback((next: FoodItem[]) => {
    customFoodsRef.current = next;
    setCustomFoodsState(next);
  }, []);
  const [isLoaded, setIsLoaded] = useState(false);
  const [logsHydratedUid, setLogsHydratedUid] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  // Synchronization and lifecycle protection refs
  const isLoggingOutRef = useRef(false);
  const authResolvedRef = useRef(false);
  const isHydratingRef = useRef(false);
  const hydratedUidRef = useRef<string | null>(null);
  // True while a guest's account is being created, so the auth listener doesn't hydrate over their logs
  const guestSignUpRef = useRef(false);
  const firestoreGoalsDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const logoutResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);
  const currentUserRef = useRef<AuthUser | null>(null);
  // The pending-dates queue, last-confirmed copies, debounce and flush for dailyLogs live in LogSync
  // The one gate for every cloud write of the user's own data: the uid to write under, or null
  // while logging out, hydrating, not a syncable user, or before hydration for that uid finished.
  // It reads only refs and auth, so one instance is safe to keep for the provider's lifetime.
  const getSyncUid = (): string | null => {
    const fbUid = auth.currentUser?.uid;
    if (
      isLoggingOutRef.current ||
      isHydratingRef.current ||
      !canSync(currentUserRef.current, fbUid) ||
      hydratedUidRef.current !== fbUid
    ) {
      return null;
    }
    return fbUid ?? null;
  };
  const logSyncRef = useRef<LogSync | null>(null);
  if (!logSyncRef.current) {
    logSyncRef.current = new LogSync({
      getSyncUid,
      writeDay: (uid, date, log) =>
        setDoc(doc(db, 'users', uid, 'dailyLogs', date), dailyLogToFirestore(log, date), {
          merge: true,
        }),
      persistPending: (uid, dates) =>
        ScopedStorage.setItem(ScopedBases.pendingLogDates, dates, uid),
    });
  }
  const logSync = logSyncRef.current;
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      logSync.cancel();
      if (firestoreGoalsDebounceRef.current) {
        clearTimeout(firestoreGoalsDebounceRef.current);
        firestoreGoalsDebounceRef.current = null;
      }
      if (logoutResetTimerRef.current) {
        clearTimeout(logoutResetTimerRef.current);
        logoutResetTimerRef.current = null;
      }
    };
  }, [logSync]);
  const latestLogsRef = useRef<Record<string, DailyLog>>({});
  // Edits made before hydration finished (date -> latest log), re-applied over the hydrated state
  const preHydrationEditsRef = useRef<Map<string, DailyLog>>(new Map());
  const preHydrationEditsUidRef = useRef<string | null>(null);
  // Log maps and goals set by hydration itself, so the persist effects don't treat them as edits
  const hydrationLogsRef = useRef<WeakSet<object>>(new WeakSet());
  const hydrationGoalsRef = useRef<object | null>(null);
  // Goal keys the user changed while hydration blocked uploads; their local values go over the
  // cloud copy and upload once hydration ends
  const goalsEditedWhileHydratingRef = useRef<Set<keyof UserGoals>>(new Set());
  const userGoalsRef = useRef<UserGoals>(DEFAULT_GOALS);
  const prevLogsRef = useRef<Record<string, DailyLog> | null>(null);
  const prevGoalsRef = useRef<UserGoals | null>(null);

  const fetchAndHydrateUserData = async (uid: string, _userObj?: AuthUser | null) => {
    if (!uid) return;
    isHydratingRef.current = true;
    goalsEditedWhileHydratingRef.current = new Set();
    try {
      const storedPending = await ScopedStorage.getItem<string[]>(
        ScopedBases.pendingLogDates,
        uid,
        []
      );
      logSync.beginHydration(uid, Array.isArray(storedPending) ? storedPending : []);
      const userLogsKey = getUserLogsKey(uid);
      const userGoalsKey = getUserGoalsKey(uid);
      const goalsPending = !!(await ScopedStorage.getItem<boolean>(
        ScopedBases.pendingGoals,
        uid,
        false
      ));

      // Puts edits made while hydrating back over `logs` and queues them for upload
      const applyPreHydrationEdits = (logs: Record<string, DailyLog>) => {
        if (preHydrationEditsUidRef.current !== uid || preHydrationEditsRef.current.size === 0) {
          return;
        }
        for (const [date, log] of preHydrationEditsRef.current) logs[date] = log;
        logSync.addPending(uid, preHydrationEditsRef.current.keys());
      };

      let initialUserLogs: Record<string, DailyLog> = {};
      try {
        const [cachedLogsStr, cachedGoalsStr] = await Promise.all([
          AsyncStorage.getItem(userLogsKey),
          AsyncStorage.getItem(userGoalsKey),
        ]);

        if (cachedGoalsStr) {
          const parsedCachedGoals = JSON.parse(cachedGoalsStr);
          const cachedGoals = { ...userGoalsRef.current, ...parsedCachedGoals };
          hydrationGoalsRef.current = cachedGoals;
          setUserGoals(cachedGoals);
        }

        if (cachedLogsStr) {
          const parsedCachedLogs = JSON.parse(cachedLogsStr);
          for (const [k, v] of Object.entries(parsedCachedLogs)) {
            initialUserLogs[k] = cleanDailyLog(v as DailyLog);
          }
        }
        applyPreHydrationEdits(initialUserLogs);
        if (Object.keys(initialUserLogs).length > 0) {
          hydrationLogsRef.current.add(initialUserLogs);
          setDailyLogs(initialUserLogs);
        }
      } catch (cacheErr) {
        console.warn('User cache read error:', cacheErr);
      }

      try {
        const userDoc = await getDoc(doc(db, 'users', uid));
        if (userDoc.exists()) {
          const data = userDoc.data();
          // Offline goal edits not yet uploaded win over the cloud copy; the goals effect uploads them
          const cloudGoals = goalsPending
            ? null
            : userGoalsFromFirestore(data, DEFAULT_GOALS, {
                startWeightKg: BIOMETRIC_DEFAULTS.startWeightKg,
                currentWeightKg: BIOMETRIC_DEFAULTS.currentWeightKg,
                heightCm: BIOMETRIC_DEFAULTS.heightCm,
              });
          // Only the keys edited meanwhile stay local; the rest of the account's goals come from the cloud
          const mergedGoals = cloudGoals
            ? withGoalKeys(cloudGoals, userGoalsRef.current, goalsEditedWhileHydratingRef.current)
            : null;
          if (mergedGoals) {
            hydrationGoalsRef.current = mergedGoals;
            setUserGoals(mergedGoals);
            AsyncStorage.setItem(userGoalsKey, JSON.stringify(mergedGoals)).catch(() => {});
            AsyncStorage.setItem(STORAGE_KEYS.USER_GOALS, JSON.stringify(mergedGoals)).catch(
              () => {}
            );
          }
        }
      } catch (userDocErr) {
        console.warn('Firestore fetch user doc error:', userDocErr);
      }

      // 3. The newest 90 dailyLogs docs (not 90 days), to bound cold start; older history stays cloud-only
      const cloudLogs: Record<string, DailyLog> = {};
      try {
        const logsCollectionRef = collection(db, 'users', uid, 'dailyLogs');
        const boundedQuery = query(logsCollectionRef, orderBy('date', 'desc'), limit(90));
        const logsSnap = await getDocs(boundedQuery);
        const parsed = cloudLogsFromDocs(logsSnap.docs, toDateString());
        Object.assign(cloudLogs, parsed.logs);
        // Legacy cloud docs that held sample data are re-saved cleaned
        for (const dateKey of parsed.mockDates) {
          setDoc(
            doc(db, 'users', uid, 'dailyLogs', dateKey),
            dailyLogToFirestore(parsed.logs[dateKey], dateKey, { clearMissingWeight: false }),
            { merge: true }
          ).catch(() => {});
        }
      } catch (colErr) {
        if (__DEV__) console.warn('Firestore dailyLogs collection query error:', colErr);
        // Fallback: try fetching today's document directly
        try {
          const todayKey = toDateString();
          const logDoc = await getDoc(doc(db, 'users', uid, 'dailyLogs', todayKey));
          if (logDoc.exists()) {
            cloudLogs[todayKey] = dailyLogFromFirestore(logDoc.data());
          }
        } catch (todayErr) {
          console.warn('Firestore fetch today log fallback error:', todayErr);
        }
      }

      const todayKey = toDateString();
      applyPreHydrationEdits(initialUserLogs); // edits made during the network wait
      const merged = mergeCloudLogs(initialUserLogs, cloudLogs, logSync.pendingDates);

      if (!merged[todayKey]) {
        merged[todayKey] = {
          date: todayKey,
          meals: [],
          waterMl: 0,
          steps: 0,
          activities: [],
        };
      }

      // Dates identical to the cloud copy are already synced; the rest (pending, local-only) upload
      logSync.markSyncedFromCloud(merged, cloudLogs);

      hydrationLogsRef.current.add(merged);
      setDailyLogs(merged);

      const userCustomFoodsKey = getUserCustomFoodsKey(uid);
      try {
        const cachedCustomStr = await AsyncStorage.getItem(userCustomFoodsKey);
        if (cachedCustomStr) {
          const parsedCustom = JSON.parse(cachedCustomStr);
          if (Array.isArray(parsedCustom)) {
            setCustomFoods(parsedCustom);
          }
        }
      } catch (cacheErr) {
        console.warn('User custom foods cache read error:', cacheErr);
      }

      try {
        const customColRef = collection(db, 'users', uid, 'customFoods');
        const customSnap = await getDocs(customColRef);
        if (!customSnap.empty) {
          const fetchedCustom: FoodItem[] = customSnap.docs.map(d =>
            customFoodFromFirestore(d.data(), d.id)
          );
          setCustomFoods(fetchedCustom);
          AsyncStorage.setItem(userCustomFoodsKey, JSON.stringify(fetchedCustom)).catch(() => {});
        }
      } catch (colErr) {
        console.warn('Firestore customFoods collection query error:', colErr);
      }

      // Edits made after setDailyLogs(merged) are in the ref; persisting `merged` would drop them
      const latestJson = JSON.stringify(dailyLogsRef.current);
      await Promise.all([
        AsyncStorage.setItem(userLogsKey, latestJson),
        AsyncStorage.setItem(STORAGE_KEYS.DAILY_LOGS, latestJson),
      ]);

      // 6. Restore Gemini API key from Firestore backup (BYOK persistence across logout/login)
      SecureKeyStorage.restoreFromFirestore(uid).catch(err => {
        console.warn('fetchAndHydrateUserData: Gemini key restore failed (non-fatal)', err);
      });

      hydratedUidRef.current = uid;
      setLogsHydratedUid(uid);
      // Re-run the goals effect now that uploads are allowed, for goals still waiting to upload
      if (goalsPending || goalsEditedWhileHydratingRef.current.size > 0)
        setUserGoals(prev => ({ ...prev }));
    } catch (err) {
      console.error('fetchAndHydrateUserData error:', err);
    } finally {
      isHydratingRef.current = false;
      if (preHydrationEditsUidRef.current === uid) preHydrationEditsRef.current.clear();
      // The sync effect ran while hydration blocked it, so upload pending dates now, not on the next edit
      if (hydratedUidRef.current === uid) {
        // Queue edits made while hydrating (update() could not while the gate was closed), then upload
        logSync.update(dailyLogsRef.current);
        logSync.flush().catch(() => {});
      }
    }
  };

  useEffect(() => {
    const loadData = async () => {
      // Prune local meal photos older than 30 days to enforce storage ceiling
      mealPhotoService.pruneOldLocalPhotos(30).catch(() => {});

      try {
        const todayStr = toDateString();
        const savedAuth = await AsyncStorage.getItem(STORAGE_KEYS.AUTH);
        const parsedAuth: AuthUser | null = savedAuth ? JSON.parse(savedAuth) : null;
        const isGuest = parsedAuth?.isGuest;

        // Optimistic restore: render from the cached user immediately.
        // onAuthStateChanged is authoritative and confirms/corrects this.
        if (parsedAuth?.id && !authResolvedRef.current) {
          setCurrentUser(parsedAuth);
          setIsAuthLoading(false);
        }

        const userScopedGoals =
          parsedAuth?.id && !isGuest
            ? await AsyncStorage.getItem(getUserGoalsKey(parsedAuth.id))
            : null;
        const savedGoals = userScopedGoals || (await AsyncStorage.getItem(STORAGE_KEYS.USER_GOALS));

        if (savedGoals) {
          try {
            const parsed = JSON.parse(savedGoals);
            const validUrls = [
              'asset:men',
              'asset:women',
              'asset:boy',
              'asset:girl',
              'asset:grandpa',
              'asset:grandma',
            ];
            if (!parsed.avatarUrl || !validUrls.includes(parsed.avatarUrl)) {
              parsed.avatarUrl = DEFAULT_AVATAR_URL;
            }
            setUserGoals(parsed);
          } catch (e) {}
        }

        // Real users read their own key; guests read their own key merged with the pre-uid one
        try {
          const foods = await loadLocalCustomFoods(parsedAuth?.id, !!parsedAuth && !isGuest);
          if (foods.length > 0) setCustomFoods(foods);
        } catch (e) {}

        let parsedLogs: Record<string, DailyLog> = {};

        // If a real user is already active, try their user-scoped logs first
        if (parsedAuth && !isGuest && parsedAuth.id) {
          const userLogs = await AsyncStorage.getItem(getUserLogsKey(parsedAuth.id));
          if (userLogs) {
            try {
              parsedLogs = JSON.parse(userLogs);
            } catch (e) {}
          }
        }

        if (Object.keys(parsedLogs).length === 0) {
          const savedLogs = await AsyncStorage.getItem(STORAGE_KEYS.DAILY_LOGS);
          if (savedLogs) {
            try {
              parsedLogs = JSON.parse(savedLogs);
            } catch (e) {}
          }
        }

        // For non-guest users, thoroughly cleanse ALL historical dates of mock data
        if (!isGuest) {
          const cleaned: Record<string, DailyLog> = {};
          for (const [key, val] of Object.entries(parsedLogs)) {
            cleaned[key] = cleanDailyLog(val);
          }
          parsedLogs = cleaned;
        }

        if (!parsedLogs[todayStr]) {
          parsedLogs[todayStr] = {
            date: todayStr,
            meals: [],
            waterMl: 0,
            steps: 0,
            activities: [],
          };
        }

        setDailyLogs(parsedLogs);
      } catch (err) {
        console.error('Error loading stored health data:', err);
      } finally {
        setIsLoaded(true);
      }
    };

    loadData();
  }, []);

  // Firebase Auth State Listener & Cloud Sync
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async fbUser => {
      authResolvedRef.current = true;
      const fromGuestSignUp = guestSignUpRef.current;
      if (fbUser?.isAnonymous) {
        // Legacy anonymous session: treat as a local-only guest, never hydrate or sync
        const savedAuth = await AsyncStorage.getItem(STORAGE_KEYS.AUTH).catch(() => null);
        let parsed: { name?: string } | null = null;
        try {
          parsed = savedAuth ? JSON.parse(savedAuth) : null;
        } catch {
          parsed = null;
        }
        const guestUser = toAuthUser(fbUser, { guestName: parsed?.name });
        setCurrentUser(guestUser);
        Monitoring.setUserId(fbUser.uid);
        Monitoring.logEvent('user_session_start', { isAnonymous: true });
        await AsyncStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(guestUser));
        hydratedUidRef.current = fbUser.uid;
        setIsAuthLoading(false);
        return;
      }
      if (fbUser) {
        resumeTrainingSync(fbUser.uid);
        if (fromGuestSignUp) {
          // D-A5: training data follows the guest into the new account (sign-in does not). It must
          // be copied before currentUser changes, or the training providers hydrate the new uid
          // from empty storage and overwrite the migrated data.
          await ensureGuestTrainingMigration(fbUser.uid);
        }
        const userObj = toAuthUser(fbUser);
        setCurrentUser(userObj);
        Monitoring.setUserId(fbUser.uid);
        Monitoring.logEvent('user_session_start', { isAnonymous: fbUser.isAnonymous });
        await AsyncStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(userObj));

        if (fromGuestSignUp) {
          hydratedUidRef.current = fbUser.uid;
          setLogsHydratedUid(fbUser.uid);
        }
        if (hydratedUidRef.current !== fbUser.uid) {
          await fetchAndHydrateUserData(fbUser.uid, userObj);
        }
      } else {
        Monitoring.setUserId(null);
        if (!isLoggingOutRef.current) {
          const savedAuth = await AsyncStorage.getItem(STORAGE_KEYS.AUTH);
          const parsed = savedAuth ? JSON.parse(savedAuth) : null;
          if (!parsed?.isGuest) {
            setCurrentUser(null);
            hydratedUidRef.current = null;
            setLogsHydratedUid(null);
          }
        }
      }
      setIsAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Keeps the sync gate's view of the signed-in user current; declared before the sync effects
  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  // Save changes & sync dailyLogs to Firestore (1000ms Debounced Cloud Sync)
  useEffect(() => {
    if (!isLoaded) return;
    const targetKey =
      auth.currentUser && !currentUser?.isGuest
        ? getUserLogsKey(auth.currentUser.uid)
        : STORAGE_KEYS.DAILY_LOGS;

    // While logging out the logs are the reset ones; if sign-out failed, targetKey is still the
    // old user's key and would erase their unsynced logs
    if (!isLoggingOutRef.current) {
      AsyncStorage.setItem(targetKey, JSON.stringify(dailyLogs)).catch(() => {});
    }

    latestLogsRef.current = dailyLogs;

    // Edits before hydration finishes would be overwritten by it, so remember them to re-apply
    const prevLogs = prevLogsRef.current;
    prevLogsRef.current = dailyLogs;
    if (
      prevLogs &&
      prevLogs !== dailyLogs &&
      !hydrationLogsRef.current.has(dailyLogs) &&
      currentUser &&
      canSync(currentUser, currentUser.id) &&
      !isLoggingOutRef.current &&
      (isHydratingRef.current || hydratedUidRef.current !== currentUser.id)
    ) {
      if (preHydrationEditsUidRef.current !== currentUser.id) {
        preHydrationEditsRef.current = new Map();
        preHydrationEditsUidRef.current = currentUser.id;
      }
      for (const date of changedLogDates(prevLogs, dailyLogs)) {
        preHydrationEditsRef.current.set(date, dailyLogs[date]);
      }
    }

    // Queues unsent dates and (re)starts the 1000ms debounced upload
    logSync.update(dailyLogs);
  }, [dailyLogs, isLoaded, currentUser]);

  // Retry edits that failed to upload (offline, expired token) when the app returns to foreground
  useEffect(() => {
    const sub = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') logSync.flush().catch(() => {});
    });
    return () => sub.remove();
  }, [logSync]);

  // Save changes & sync userGoals to Firestore (1000ms Debounced Cloud Sync)
  useEffect(() => {
    if (!isLoaded) return;
    const targetKey =
      auth.currentUser && !currentUser?.isGuest
        ? getUserGoalsKey(auth.currentUser.uid)
        : STORAGE_KEYS.USER_GOALS;

    AsyncStorage.setItem(targetKey, JSON.stringify(userGoals)).catch(() => {});

    // A real edit (not hydration's own set) is flagged until the cloud write lands, so a restart
    // before that doesn't let the older cloud goals overwrite it
    const goalsChanged = prevGoalsRef.current !== userGoals;
    const goalsBefore = prevGoalsRef.current;
    prevGoalsRef.current = userGoals;
    userGoalsRef.current = userGoals;
    if (
      goalsChanged &&
      userGoals !== hydrationGoalsRef.current &&
      isHydratingRef.current &&
      !isLoggingOutRef.current &&
      canSync(currentUser, auth.currentUser?.uid)
    ) {
      for (const key of changedGoalKeys(goalsBefore, userGoals)) {
        goalsEditedWhileHydratingRef.current.add(key);
      }
    }
    const pendingGoalsUid = getSyncUid();
    if (goalsChanged && userGoals !== hydrationGoalsRef.current && pendingGoalsUid) {
      ScopedStorage.setItem(ScopedBases.pendingGoals, true, pendingGoalsUid).catch(() => {});
    }

    if (firestoreGoalsDebounceRef.current) {
      clearTimeout(firestoreGoalsDebounceRef.current);
    }

    firestoreGoalsDebounceRef.current = setTimeout(() => {
      // Gated like the logs: nothing uploads before hydration for this uid has finished
      const goalsUid = getSyncUid();
      if (goalsUid) {
        try {
          const payload = userGoalsToFirestore(userGoals);
          setDoc(doc(db, 'users', goalsUid), payload, { merge: true })
            .then(() => {
              // Newer edits keep the flag until their own write lands
              if (prevGoalsRef.current === userGoals) {
                ScopedStorage.setItem(ScopedBases.pendingGoals, false, goalsUid).catch(() => {});
              }
            })
            .catch(err => {
              if (__DEV__) console.warn('userGoals setDoc async error:', err);
            });
        } catch (err) {
          if (__DEV__) console.warn('userGoals setDoc sync error:', err);
        }
      }
    }, 1000);
  }, [userGoals, isLoaded, currentUser]);

  useEffect(() => {
    if (!isLoaded) return;
    const uid = currentUser?.id || 'guest';
    AsyncStorage.setItem(getUserCustomFoodsKey(uid), JSON.stringify(customFoods)).catch(() => {});
  }, [customFoods, isLoaded, currentUser]);

  // The streak is computed from the logs (todayStr: a day passing with no log can end it). It is
  // still written into the persisted goals so the Firestore shape does not change, but readers
  // get the computed value below, never a lagging stored copy.
  const streakDays = useMemo(
    () => computeStreak(dailyLogs),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dailyLogs, todayStr]
  );
  useEffect(() => {
    if (!isLoaded) return;
    setUserGoals(prev => (prev.streakDays === streakDays ? prev : { ...prev, streakDays }));
  }, [streakDays, isLoaded]);
  const publishedGoals = useMemo(
    () =>
      isLoaded && userGoals.streakDays !== streakDays ? { ...userGoals, streakDays } : userGoals,
    [userGoals, streakDays, isLoaded]
  );

  const foodDatabase = useMemo(() => {
    return [...customFoods, ...INITIAL_FOOD_DATABASE];
  }, [customFoods]);

  const currentLog = useMemo((): DailyLog => {
    const raw = dailyLogs[selectedDate];
    return {
      ...raw,
      date: raw?.date || selectedDate,
      meals: Array.isArray(raw?.meals) ? raw.meals : [],
      waterMl: typeof raw?.waterMl === 'number' ? raw.waterMl : 0,
      steps: typeof raw?.steps === 'number' ? raw.steps : 0,
      activities: Array.isArray(raw?.activities) ? raw.activities : [],
    };
  }, [dailyLogs, selectedDate]);

  const shiftDate = useCallback(
    (days: number) => {
      setSelectedDate(prev => {
        const today = toDateString();
        return shiftDateClamped(prev, days, today);
      });
    },
    [setSelectedDate]
  );

  const mealsByType = useMemo(() => {
    const grouped = Object.fromEntries(MEALS.map(m => [m.id, [] as LoggedMealItem[]])) as Record<
      MealType,
      LoggedMealItem[]
    >;
    currentLog.meals.forEach(m => {
      const slot = toMealType(m.mealType, m.mealType);
      if (grouped[slot]) {
        grouped[slot].push(m);
      }
    });
    return grouped;
  }, [currentLog.meals]);

  const mealCalories = useMemo(
    () =>
      Object.fromEntries(MEALS.map(m => [m.id, sumMeals(mealsByType[m.id]).calories])) as Record<
        MealType,
        number
      >,
    [mealsByType]
  );

  const dayTotals = useMemo(() => sumMeals(currentLog.meals), [currentLog.meals]);
  const totalConsumed = dayTotals.calories;
  const totalCarbs = dayTotals.carbs;
  const totalProtein = dayTotals.protein;
  const totalFat = dayTotals.fat;
  const totalFiber = dayTotals.fiber;

  const totalBurned = useMemo(() => {
    return dayBurnKcal(currentLog);
  }, [currentLog]);

  // Remaining = goal - consumed + burned
  const remainingCalories = useMemo(() => {
    return remainingKcal(resolveGoals(userGoals).dailyCalorieBudget, totalConsumed, totalBurned);
  }, [userGoals.dailyCalorieBudget, totalConsumed, totalBurned]);

  // Mutations: compute the next logs with a pure reducer (services/logs/logMutations), store
  // them, then do the side effects. Nothing here runs inside a state updater.
  const commitLogs = useCallback(
    (reducer: (logs: Record<string, DailyLog>) => Record<string, DailyLog>) => {
      const prev = dailyLogsRef.current;
      const next = reducer(prev);
      if (next !== prev) setDailyLogs(next);
      return next;
    },
    [setDailyLogs]
  );

  const addMealItem = useCallback(
    (mealType: MealType, food: FoodItem, quantity: number, id?: string, date?: string) => {
      const today = toDateString();
      const targetDate = date || selectedDate;
      const item = buildMealItem(
        { mealType, food, quantity, date: clampToToday(targetDate, today), id },
        today
      );
      commitLogs(logs => addMeal(logs, { date: targetDate, item }, today));
      Monitoring.logEvent('meal_logged', {
        meal_type: mealType,
        calories: Math.round(item.calories),
      });
      return item;
    },
    [selectedDate, commitLogs]
  );

  const removeMealItem = useCallback(
    (mealId: string, date?: string) => {
      const targetDate = date || selectedDate;
      const removedImageUrl = dailyLogsRef.current[targetDate]?.meals?.find(
        m => m.id === mealId
      )?.imageUrl;
      const nextLogs = commitLogs(logs =>
        removeMeal(logs, { date: targetDate, id: mealId }, toDateString())
      );
      // Free the local and remote photo, unless a custom food or another meal shares it
      const photoShared = isMealPhotoStillUsed(removedImageUrl, {
        logs: nextLogs,
        customFoods: customFoodsRef.current,
      });
      if (mealId && !photoShared) {
        mealPhotoService.deleteMealPhoto(currentUser?.id, mealId).catch(() => {});
      }
    },
    [selectedDate, currentUser?.id, commitLogs]
  );

  const updateMealQuantity = useCallback(
    (mealId: string, quantity: number) => {
      commitLogs(logs =>
        updateMealQuantityIn(
          logs,
          {
            date: selectedDate,
            id: mealId,
            quantity,
            findFood: foodId => foodDatabase.find(f => f.id === foodId),
          },
          toDateString()
        )
      );
    },
    [selectedDate, foodDatabase, commitLogs]
  );

  const addWater = useCallback(
    (ml: number, beverageType: string = 'water', date?: string, id?: string, loggedAt?: string) => {
      commitLogs(logs =>
        addWaterTo(
          logs,
          { ml, beverageType, date: date || selectedDate, id, loggedAt },
          toDateString()
        )
      );
      Monitoring.logEvent('water_logged', { amount_ml: ml });
    },
    [selectedDate, commitLogs]
  );

  const removeWaterEntry = useCallback(
    (id: string, date?: string) => {
      commitLogs(logs => removeWaterEntryFrom(logs, { date: date || selectedDate, id }));
    },
    [selectedDate, commitLogs]
  );

  const updateWaterEntry = useCallback(
    (id: string, updates: Partial<WaterLogEntry>, date?: string) => {
      commitLogs(logs => updateWaterEntryIn(logs, { date: date || selectedDate, id, updates }));
    },
    [selectedDate, commitLogs]
  );

  const resetWater = useCallback(() => {
    commitLogs(logs => resetWaterIn(logs, { date: selectedDate }));
  }, [selectedDate, commitLogs]);

  const addWorkout = useCallback(
    (name: string, durationMinutes: number, caloriesBurned: number) => {
      commitLogs(logs =>
        addWorkoutTo(logs, { date: selectedDate, name, durationMinutes, caloriesBurned })
      );
    },
    [selectedDate, commitLogs]
  );

  const updateWorkout = useCallback(
    (id: string, updates: WorkoutUpdates) => {
      commitLogs(logs => updateWorkoutIn(logs, { date: selectedDate, id, updates }));
    },
    [selectedDate, commitLogs]
  );

  const removeWorkout = useCallback(
    (id: string) => {
      commitLogs(logs => removeWorkoutFrom(logs, { date: selectedDate, id }));
    },
    [selectedDate, commitLogs]
  );

  const upsertTrainingActivity = useCallback(
    (args: {
      sessionId: string;
      date: string;
      previousDate?: string;
      name: string;
      durationMinutes: number;
      caloriesBurned: number;
      loggedAt: string;
    }) => {
      commitLogs(logs => upsertTrainingActivityIn(logs, args));
    },
    [commitLogs]
  );

  const removeTrainingActivity = useCallback(
    (sessionId: string, date: string) => {
      commitLogs(logs => removeTrainingActivityFrom(logs, { sessionId, date }));
    },
    [commitLogs]
  );

  const addSteps = useCallback(
    (count: number) => {
      commitLogs(logs => addStepsTo(logs, { date: selectedDate, count }, toDateString()));
    },
    [selectedDate, commitLogs]
  );

  const removeStepEntry = useCallback(
    (id: string, date?: string) => {
      commitLogs(logs => removeStepEntryFrom(logs, { date: date || selectedDate, id }));
    },
    [selectedDate, commitLogs]
  );

  const batchUpdateDailySteps = useCallback(
    (updates: Array<{ dateStr: string; steps: number; records?: unknown[] }>) => {
      commitLogs(logs => batchUpdateStepsIn(logs, updates));
    },
    [commitLogs]
  );

  // currentWeightKg is a persisted goal that follows the newest weigh-in
  const syncGoalsToWeight = useCallback(
    (logsAfter: Record<string, DailyLog>, edit: Parameters<typeof goalsAfterWeightEdit>[2]) => {
      setUserGoals(g => goalsAfterWeightEdit(g, logsAfter, edit) ?? g);
    },
    []
  );

  const logWeight = useCallback(
    (
      weightKg: number,
      date?: string,
      note?: string,
      customLoggedAt?: string,
      customId?: string
    ) => {
      const today = toDateString();
      const target = clampToToday(date || selectedDate, today);
      const next = commitLogs(logs =>
        logWeightIn(
          logs,
          { weightKg, date: target, note, loggedAt: customLoggedAt, id: customId },
          today
        )
      );
      syncGoalsToWeight(next, { kind: 'log', date: target });
    },
    [selectedDate, commitLogs, syncGoalsToWeight]
  );

  const deleteWeightEntry = useCallback(
    (id: string, date?: string) => {
      const prev = dailyLogsRef.current;
      const next = commitLogs(logs =>
        deleteWeightEntryFrom(logs, { date: date || selectedDate, id })
      );
      if (next !== prev) syncGoalsToWeight(next, { kind: 'delete' });
    },
    [selectedDate, commitLogs, syncGoalsToWeight]
  );

  const updateWeightEntry = useCallback(
    (id: string, updates: Partial<WeightLogEntry>, date?: string, newDate?: string) => {
      const prev = dailyLogsRef.current;
      const next = commitLogs(logs =>
        updateWeightEntryIn(logs, { date: date || selectedDate, id, updates, newDate })
      );
      if (next !== prev) syncGoalsToWeight(next, { kind: 'update' });
    },
    [selectedDate, commitLogs, syncGoalsToWeight]
  );

  const addCustomFood = useCallback(
    (foodData: Omit<FoodItem, 'id'>): FoodItem => {
      const newFood: FoodItem = {
        ...foodData,
        id: 'custom_' + Date.now(),
        name: (foodData.name || 'Custom Food').trim().slice(0, 150),
        calories: Math.max(0, Math.min(15000, Math.round(Number(foodData.calories) || 0))),
        carbs: Math.max(0, Math.min(1000, Math.round((Number(foodData.carbs) || 0) * 10) / 10)),
        protein: Math.max(0, Math.min(1000, Math.round((Number(foodData.protein) || 0) * 10) / 10)),
        fat: Math.max(0, Math.min(1000, Math.round((Number(foodData.fat) || 0) * 10) / 10)),
        fiber: Math.max(0, Math.min(500, Math.round((Number(foodData.fiber) || 0) * 10) / 10)),
        isCustom: true,
      };
      const updated = [newFood, ...customFoodsRef.current];
      setCustomFoods(updated);
      const uid = currentUser?.id || 'guest';
      AsyncStorage.setItem(getUserCustomFoodsKey(uid), JSON.stringify(updated)).catch(
        console.error
      );

      const authUid = auth.currentUser?.uid;
      if (currentUser && canSync(currentUser, authUid) && authUid === currentUser.id) {
        setDoc(
          doc(db, 'users', currentUser.id, 'customFoods', newFood.id),
          customFoodToFirestore(newFood)
        ).catch(err => {
          console.warn('Firestore customFoods setDoc error:', err);
        });
      }
      return newFood;
    },
    [currentUser, setCustomFoods]
  );

  const deleteCustomFood = useCallback(
    (foodId: string) => {
      const updated = customFoodsRef.current.filter(f => f.id !== foodId);
      setCustomFoods(updated);
      const uid = currentUser?.id || 'guest';
      AsyncStorage.setItem(getUserCustomFoodsKey(uid), JSON.stringify(updated)).catch(
        console.error
      );

      const authUid = auth.currentUser?.uid;
      if (currentUser && canSync(currentUser, authUid) && authUid === currentUser.id) {
        deleteDoc(doc(db, 'users', currentUser.id, 'customFoods', foodId)).catch(err => {
          console.warn('Firestore customFoods deleteDoc error:', err);
        });
      }
    },
    [currentUser, setCustomFoods]
  );

  const updateGoals = useCallback((newGoals: Partial<UserGoals>) => {
    setUserGoals(prev => ({
      ...prev,
      ...newGoals,
    }));
  }, []);

  const login = useCallback(async (email: string, pass: string): Promise<AuthResult> => {
    try {
      isLoggingOutRef.current = false;
      const normalizedEmail = email.toLowerCase().trim();
      try {
        const userCredential = await signInWithEmailAndPassword(auth, normalizedEmail, pass);
        const fbUser = userCredential.user;
        resumeTrainingSync(fbUser.uid);
        const userObj = toAuthUser(fbUser, { fallbackEmail: normalizedEmail });
        setCurrentUser(userObj);
        await AsyncStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(userObj));

        // Await full hydration of profile, goals, and all historical dailyLogs from Firestore
        await fetchAndHydrateUserData(fbUser.uid, userObj);

        return { success: true, uid: fbUser.uid };
      } catch (fbErr: any) {
        return {
          success: false,
          error: mapAuthError(fbErr.code, 'login', fbErr.message),
          code: toAuthErrorCode(fbErr.code),
        };
      }
    } catch (err: any) {
      return { success: false, error: err.message || 'Login failed', code: 'unknown' };
    }
  }, []);

  const register = useCallback(
    async (data: RegisterData): Promise<AuthResult> => {
      try {
        const normalizedEmail = data.email.toLowerCase().trim();
        // Captured before auth changes: a guest keeps their goals and logs
        const wasGuest = Boolean(currentUser?.isGuest);
        const guestLogs = dailyLogs;
        // Entitlement keys follow auth.currentUser, so read the guest's Pro before the switch
        const guestEntitlement = await PaymentService.getEntitlement();
        guestSignUpRef.current = wasGuest;
        try {
          const userCredential = await createUserWithEmailAndPassword(
            auth,
            normalizedEmail,
            data.password
          );
          const fbUser = userCredential.user;
          resumeTrainingSync(fbUser.uid);
          if (guestEntitlement.isPro) await PaymentService.saveEntitlement(guestEntitlement);

          await updateProfile(fbUser, { displayName: data.name }).catch(() => {});

          const userObj: AuthUser = {
            id: fbUser.uid,
            email: normalizedEmail,
            name: data.name,
          };
          // Guest data uploads from scratch under the new uid via the debounced sync effect
          if (wasGuest) {
            logSync.forgetSynced();
            hydratedUidRef.current = fbUser.uid;
            await AsyncStorage.setItem(getUserLogsKey(fbUser.uid), JSON.stringify(guestLogs));
            await AsyncStorage.setItem(STORAGE_KEYS.DAILY_LOGS, JSON.stringify(guestLogs));
          }
          // The auth listener may fire late; both paths share one migration per uid
          if (wasGuest) await ensureGuestTrainingMigration(fbUser.uid);
          setCurrentUser(userObj);
          await AsyncStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(userObj));

          // Registering only sets the name. Onboarding writes the plan through
          // applyOnboardingPlan (SavePlanScreen is the only caller of register), and a guest
          // keeps the goals they already had.
          const newGoals: UserGoals = { ...userGoals, name: data.name || userGoals.name };
          updateGoals(newGoals);
          const resolved = resolveGoals(newGoals);

          try {
            const profilePayload = registerProfileToFirestore({
              id: fbUser.uid,
              name: data.name,
              email: normalizedEmail,
              age: (wasGuest ? newGoals.age : data.age) || resolved.age,
              weight:
                (wasGuest ? newGoals.currentWeightKg : data.weight) || resolved.currentWeightKg,
              weightUnit: data.weightUnit || resolved.weightUnit,
              goal: (wasGuest ? newGoals.goal : data.goal) || resolved.goal,
              gender: (wasGuest ? newGoals.gender : data.gender) || resolved.gender,
              heightCm: (wasGuest ? newGoals.heightCm : data.heightCm) || resolved.heightCm,
              startWeightKg: newGoals.startWeightKg || data.weight || resolved.currentWeightKg,
              goals: newGoals,
            });
            await setDoc(doc(db, 'users', fbUser.uid), profilePayload, { merge: true });
            hydratedUidRef.current = fbUser.uid;

            if (!wasGuest) {
              const todayStr = toDateString();
              const cleanLog = emptyDailyLog(todayStr);
              setDailyLogs({ [todayStr]: cleanLog });
              await AsyncStorage.setItem(
                STORAGE_KEYS.DAILY_LOGS,
                JSON.stringify({ [todayStr]: cleanLog })
              );
              await AsyncStorage.setItem(
                getUserLogsKey(fbUser.uid),
                JSON.stringify({ [todayStr]: cleanLog })
              );
              await setDoc(
                doc(db, 'users', fbUser.uid, 'dailyLogs', todayStr),
                dailyLogToFirestore(cleanLog, todayStr, { clearMissingWeight: false }),
                { merge: true }
              );
              hydratedUidRef.current = fbUser.uid;
            }
          } catch (fsErr) {
            console.warn('Firestore register doc write error:', fsErr);
          }

          return { success: true, uid: fbUser.uid };
        } catch (fbErr: any) {
          return {
            success: false,
            error: mapAuthError(fbErr.code, 'register', fbErr.message),
            code: toAuthErrorCode(fbErr.code),
          };
        }
      } catch (err: any) {
        return { success: false, error: err.message || 'Registration failed', code: 'unknown' };
      } finally {
        guestSignUpRef.current = false;
      }
    },
    [userGoals, updateGoals, currentUser, dailyLogs]
  );

  // Returns false (and stays signed in) when recent edits could not reach the cloud, unless forced
  const logout = useCallback(async (force = false): Promise<boolean> => {
    logSync.cancel();
    const signedInUid = auth.currentUser?.uid;
    if (signedInUid && preHydrationEditsUidRef.current === signedInUid) {
      // Edits made while hydrating were never queued; queue them so they count as unsynced
      logSync.addPending(signedInUid, preHydrationEditsRef.current.keys());
    }
    let flushTimeoutId: ReturnType<typeof setTimeout> | null = null;
    const synced = await Promise.race([
      logSync.flush(),
      new Promise<boolean>(resolve => {
        flushTimeoutId = setTimeout(() => resolve(false), 5000);
      }),
    ]);
    if (flushTimeoutId) clearTimeout(flushTimeoutId);
    if (!synced && !force) return false;
    // Writes are blocked as soon as the barrier is set, so a forced logout proceeds on timeout
    if (signedInUid && !(await pauseTrainingSync(signedInUid)) && !force) {
      resumeTrainingSync(signedInUid);
      return false;
    }

    isLoggingOutRef.current = true;
    hydratedUidRef.current = null;
    setLogsHydratedUid(null);
    preHydrationEditsRef.current.clear();

    // Invalidate in-memory API key cache so next login restores from Firestore
    SecureKeyStorage.invalidateCache();

    const uid = auth.currentUser?.uid;
    // The live workout draft is discarded below; its scheduled "Rest done" must go with it
    try {
      const rawDraft = await AsyncStorage.getItem(
        trainingKeyForUser(TrainingScopedBases.liveDraft, uid ?? 'guest')
      );
      const draftId = rawDraft ? (JSON.parse(rawDraft) as { id?: unknown }).id : null;
      if (typeof draftId === 'string') await RestNotificationService.cancelRestEnd(draftId);
    } catch {
      // Best effort
    }
    // Reminders are per user; nothing reconciles them once signed out
    await NotificationScheduler.cancelAllAndReset(uid).catch(() => {});

    try {
      await firebaseSignOut(auth);
    } catch {
      // Ignored
    } finally {
      const reset = resetToSignedOut(toDateString());
      setCurrentUser(null);
      setUserGoals(reset.userGoals);
      setDailyLogs(reset.dailyLogs);
      setCustomFoods(reset.customFoods);
      setSelectedDate(reset.selectedDate);
      // This user's queue is persisted; a stale in-memory one would fail the next logout's flush
      logSync.reset();
      try {
        // Unsynced edits (forced logout) stay in the user's own logs key and pending queue, so the
        // next sign-in of this uid uploads them
        const keysToClear = logoutKeys(uid).filter(
          key => synced || key !== getUserLogsKey(uid ?? '')
        );
        await AsyncStorage.multiRemove(keysToClear);
        // Training data is per user too: clear it unless unsynced ops are still queued
        if (uid) {
          const pending = await ScopedStorage.getItem<unknown[]>(
            ScopedBases.trainingSyncQueue,
            uid,
            []
          );
          if (!Array.isArray(pending) || pending.length === 0) {
            await AsyncStorage.multiRemove(trainingDataKeys(uid));
          }
        }
      } catch (storageErr) {
        console.warn('AsyncStorage clear error on logout:', storageErr);
      }

      if (logoutResetTimerRef.current) clearTimeout(logoutResetTimerRef.current);
      if (mountedRef.current) {
        logoutResetTimerRef.current = setTimeout(() => {
          logoutResetTimerRef.current = null;
          isLoggingOutRef.current = false;
        }, 500);
      }
    }
    return true;
  }, []);

  const deleteAccount = useCallback(
    async (password?: string): Promise<{ success: boolean; error?: string }> => {
      let accountDeleted = false;
      try {
        const fbUser = auth.currentUser;
        // Reauthenticate before touching data: a stale login would fail deleteUser after the purge
        if (fbUser?.email && !fbUser.isAnonymous) {
          if (!password) return { success: false, error: 'Enter your password to confirm.' };
          try {
            await reauthenticateWithCredential(
              fbUser,
              EmailAuthProvider.credential(fbUser.email, password)
            );
          } catch (reauthErr: any) {
            return { success: false, error: mapReauthError(reauthErr?.code) };
          }
        }

        if (fbUser && !(await pauseTrainingSync(fbUser.uid))) {
          resumeTrainingSync(fbUser.uid);
          return { success: false, error: 'Training sync is still finishing. Please try again.' };
        }
        isLoggingOutRef.current = true;
        hydratedUidRef.current = null;
        setLogsHydratedUid(null);
        preHydrationEditsRef.current.clear();
        logSync.cancel();
        if (firestoreGoalsDebounceRef.current) clearTimeout(firestoreGoalsDebounceRef.current);
        if (fbUser) {
          const uid = fbUser.uid;

          // 0. Remove the Gemini key first: removeApiKey merge-writes users/{uid}, which would
          // recreate the root doc if it ran after step 2
          await SecureKeyStorage.removeApiKey(uid).catch(() => {});

          // 0b. Delete this user's local meal photos (paths live in meal imageUrl)
          const photoUris = Object.values(latestLogsRef.current).flatMap(l =>
            (l.meals ?? []).map(m => m.imageUrl).filter((u): u is string => !!u)
          );
          await mealPhotoService.deleteLocalPhotos(photoUris).catch(() => {});

          // 1. Purge all user subcollections in Firestore before root document deletion (prevents orphaned PII)
          const subcollections = [
            'dailyLogs',
            'customFoods',
            'chatHistory',
            'workoutSessions',
            'routines',
            'customExercises',
            'gymProfiles',
            'trainingMeta',
          ];
          for (const sub of subcollections) {
            try {
              const colRef = collection(db, 'users', uid, sub);
              const snap = await getDocs(colRef);
              if (!snap.empty) {
                const BATCH_SIZE = 400;
                for (let i = 0; i < snap.docs.length; i += BATCH_SIZE) {
                  const batch = writeBatch(db);
                  const chunk = snap.docs.slice(i, i + BATCH_SIZE);
                  chunk.forEach(d => batch.delete(d.ref));
                  await batch.commit();
                }
              }
            } catch (subErr) {
              console.warn('Error purging subcollection during account deletion:', sub, subErr);
            }
          }

          // 2. Delete Firestore root user document
          try {
            await deleteDoc(doc(db, 'users', uid));
          } catch (fsErr) {
            console.warn('Error deleting Firestore user document:', fsErr);
          }

          // 2b. Purge all user photos in Firebase Storage (zero orphaned storage without Cloud Functions)
          try {
            await mealPhotoService.deleteAllUserPhotos(uid);
          } catch (photoErr) {
            console.warn('Error purging user photos during account deletion:', photoErr);
          }

          // 3. Delete user from Firebase Auth
          try {
            await deleteUser(fbUser);
            accountDeleted = true;
          } catch (authErr: any) {
            resumeTrainingSync(uid);
            isLoggingOutRef.current = false;
            return {
              success: false,
              error: mapAuthError(
                authErr.code,
                'delete',
                authErr.code === 'auth/requires-recent-login' ? undefined : authErr.message
              ),
            };
          }

          // 4. Clear user-scoped offline storage: logs, goals, foods, Ria memory, scoped settings, reminders
          try {
            await eraseUserLocalData(uid);
          } catch (e) {}
          await NotificationScheduler.cancelAllAndReset(uid).catch(() => {});
        }

        // 4. Clear local state and cache
        const reset = resetToSignedOut(toDateString());
        setCurrentUser(null);
        setUserGoals(reset.userGoals);
        setDailyLogs(reset.dailyLogs);
        setCustomFoods(reset.customFoods);
        setSelectedDate(reset.selectedDate);
        await eraseDeviceSessionMirrors();

        return { success: true };
      } catch (err: any) {
        if (!accountDeleted && auth.currentUser?.uid) resumeTrainingSync(auth.currentUser.uid);
        return { success: false, error: err.message || 'Failed to delete account' };
      } finally {
        if (logoutResetTimerRef.current) clearTimeout(logoutResetTimerRef.current);
        if (mountedRef.current) {
          logoutResetTimerRef.current = setTimeout(() => {
            logoutResetTimerRef.current = null;
            isLoggingOutRef.current = false;
          }, 500);
        }
      }
    },
    []
  );

  const loginDemo = useCallback(async (): Promise<void> => {
    setCurrentUser(DEMO_USER);
    await AsyncStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(DEMO_USER));
  }, []);

  const loginAnonymous = useCallback(
    async (guestName?: string): Promise<{ success: boolean; error?: string }> => {
      try {
        const uid = 'guest_' + Date.now();
        const guestUser = toGuestUser(uid, guestName);
        setCurrentUser(guestUser);
        await AsyncStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(guestUser));
        hydratedUidRef.current = uid;
        return { success: true };
      } catch (err: any) {
        return { success: false, error: err.message || 'Guest login failed' };
      }
    },
    []
  );

  const sendPasswordReset = useCallback(
    async (email: string): Promise<{ success: boolean; error?: string }> => {
      try {
        await sendPasswordResetEmail(auth, email);
        return { success: true };
      } catch (err: any) {
        return { success: false, error: mapAuthError(err.code, 'reset', err.message) };
      }
    },
    []
  );

  const applyOnboardingPlan = useCallback(
    async (data: OnboardingPlanPayload) => {
      try {
        const uid = auth.currentUser?.uid || currentUser?.id || 'guest';

        const newGoals: UserGoals = {
          ...userGoals,
          name: data.biometrics.name?.trim() || userGoals.name || 'Friend',
          ...planToGoals(data.plan, data.biometrics),
        };

        setUserGoals(newGoals);

        const userGoalsKey = getUserGoalsKey(uid);
        await Promise.all([
          AsyncStorage.setItem(STORAGE_KEYS.USER_GOALS, JSON.stringify(newGoals)).catch(() => {}),
          AsyncStorage.setItem(userGoalsKey, JSON.stringify(newGoals)).catch(() => {}),
        ]);

        if (
          data.biometrics.name?.trim() &&
          currentUser &&
          (currentUser.name === 'User' || currentUser.name === 'Friend' || !currentUser.name)
        ) {
          const updatedUser = { ...currentUser, name: data.biometrics.name.trim() };
          setCurrentUser(updatedUser);
          AsyncStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(updatedUser)).catch(() => {});
        }
      } catch (err) {
        console.warn('[HealthContext] applyOnboardingPlan error:', err);
      }
    },
    [currentUser, userGoals]
  );

  const authValue = useMemo<AuthContextValue>(
    () => ({
      currentUser,
      isAuthenticated: !!currentUser,
      isAuthLoading,
      login,
      register,
      loginAnonymous,
      logout,
      deleteAccount,
      loginDemo,
      sendPasswordReset,
      applyOnboardingPlan,
    }),
    [
      currentUser,
      isAuthLoading,
      login,
      register,
      loginAnonymous,
      logout,
      deleteAccount,
      loginDemo,
      sendPasswordReset,
      applyOnboardingPlan,
    ]
  );

  const goalsValue = useMemo<GoalsContextValue>(
    () => ({
      userGoals: publishedGoals,
      updateGoals,
    }),
    [publishedGoals, updateGoals]
  );

  const dailyLogValue = useMemo<DailyLogContextValue>(
    () => ({
      isDailyLogHydrated:
        isLoaded &&
        (!currentUser ||
          !canSync(currentUser, currentUser.id) ||
          logsHydratedUid === currentUser.id),
      todayStr,
      selectedDate,
      setSelectedDate,
      shiftDate,
      dailyLogs,
      currentLog,
      totalConsumed,
      totalBurned,
      remainingCalories,
      totalCarbs,
      totalProtein,
      totalFat,
      totalFiber,
      mealsByType,
      mealCalories,
      addMealItem,
      removeMealItem,
      updateMealQuantity,
      addWater,
      removeWaterEntry,
      updateWaterEntry,
      resetWater,
      addWorkout,
      updateWorkout,
      removeWorkout,
      upsertTrainingActivity,
      removeTrainingActivity,
      addSteps,
      removeStepEntry,
      batchUpdateDailySteps,
      logWeight,
      updateWeightEntry,
      deleteWeightEntry,
    }),
    [
      isLoaded,
      currentUser,
      logsHydratedUid,
      todayStr,
      selectedDate,
      shiftDate,
      dailyLogs,
      currentLog,
      totalConsumed,
      totalBurned,
      remainingCalories,
      totalCarbs,
      totalProtein,
      totalFat,
      totalFiber,
      mealsByType,
      mealCalories,
      addMealItem,
      removeMealItem,
      updateMealQuantity,
      addWater,
      removeWaterEntry,
      updateWaterEntry,
      resetWater,
      addWorkout,
      updateWorkout,
      removeWorkout,
      upsertTrainingActivity,
      removeTrainingActivity,
      addSteps,
      removeStepEntry,
      batchUpdateDailySteps,
      logWeight,
      updateWeightEntry,
      deleteWeightEntry,
    ]
  );

  const foodValue = useMemo<FoodContextValue>(
    () => ({
      foodDatabase,
      addCustomFood,
      deleteCustomFood,
    }),
    [foodDatabase, addCustomFood, deleteCustomFood]
  );

  return (
    <AuthContext.Provider value={authValue}>
      <GoalsContext.Provider value={goalsValue}>
        <DailyLogContext.Provider value={dailyLogValue}>
          <FoodContext.Provider value={foodValue}>{children}</FoodContext.Provider>
        </DailyLogContext.Provider>
      </GoalsContext.Provider>
    </AuthContext.Provider>
  );
};
