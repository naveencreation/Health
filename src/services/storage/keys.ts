/**
 * Registry of every AsyncStorage / SecureStore / localStorage key string the app uses.
 *
 * These strings exist on users' devices today. NEVER rename one without a one-time migration
 * (read the old key, write the new one) and a test change in keys.test.ts. Pure module: no imports.
 *
 * The uid is sanitised differently by different families (kept as-is so existing strings do not
 * change): scoped keys and the AI scan suffix use `[^a-zA-Z0-9_-]`, SecureStore uses
 * `[^a-zA-Z0-9._-]`, notification settings only trim, and the logs/goals/custom-foods/Ria keys use
 * the raw uid.
 */

const PREFIX = '@calori_';

/** ScopedStorage family: `@calori_<uid|guest>_<key>` */
export const sanitizeScopedUid = (uid?: string): string =>
  uid ? uid.replace(/[^a-zA-Z0-9_-]/g, '_') : 'guest';

/** SecureStore only allows alphanumerics, '.', '-' and '_' */
export const sanitizeSecureUid = (uid: string): string => uid.replace(/[^a-zA-Z0-9._-]/g, '_');

/** Base names passed to ScopedStorage (the prefix and uid are added by `scopedKey`). */
export const ScopedBases = {
  pendingLogDates: 'pending_log_dates_v1',
  pendingGoals: 'pending_goals_v1',
  firstMealWalkthrough: 'first_meal_walkthrough_v1',
  unlockedAchievements: '@calori_unlocked_achievements_v1',
  subscriptionEntitlement: '@calori_subscription_entitlement_v1',
  waterCupPref: 'water_cup_pref',
  customCupPresets: 'custom_cup_presets',
  hcBackfillCompleted: 'hc_backfill_completed_v1',
  /** Training module per-user scoped bases */
  trainingSessions: 'training_sessions_v1',
  trainingRoutines: 'training_routines_v1',
  trainingCustomExercises: 'training_custom_exercises_v1',
  trainingGymProfiles: 'training_gym_profiles_v1',
  trainingMeta: 'training_meta_v1',
  trainingSyncQueue: 'training_sync_queue_v1',
  trainingLiveDraft: 'training_live_draft_v1',
  /** Training progress, on the phone only (never synced): photo-day metadata, files live in progressMedia */
  trainingProgressPhotos: 'training_progress_photos_v1',
  trainingMoments: 'training_moments_v1',
  trainingMeasurements: 'training_measurements_v1',
  trainingMedalsSeen: 'training_medals_seen_v1',
  trainingProgressPrefs: 'training_progress_prefs_v1',
  /** Training profile extras, on the phone only (never synced) */
  trainingNotes: 'training_notes_v1',
  trainingGymPass: 'training_gym_pass_v1',
  trainingCircuits: 'training_circuits_v1',
  trainingRecovery: 'training_recovery_v1',
  trainingLocalPrefs: 'training_local_prefs_v1',
  /** One key per local day: `ai_daily_usage_<YYYY-MM-DD>` */
  aiDailyUsage: (date: string) => `ai_daily_usage_${date}`,
} as const;

export const scopedPrefix = (uid: string): string => `${PREFIX}${sanitizeScopedUid(uid)}_`;

/** e.g. scopedKey('water_cup_pref', 'user123') -> '@calori_user123_water_cup_pref' */
export function scopedKey(baseKey: string, uid?: string): string {
  const cleanBase = baseKey.startsWith(PREFIX)
    ? baseKey.slice(PREFIX.length)
    : baseKey.startsWith('@')
      ? baseKey.substring(1)
      : baseKey;
  return `${PREFIX}${sanitizeScopedUid(uid)}_${cleanBase}`;
}

export const GlobalKeys = {
  /** Last signed-in / guest session, restored on cold start (device-level by nature). */
  auth: '@calori_auth_v1',
  /** Guest / signed-in "active" mirror of the logs map (TD-H29: still read on cold start). */
  dailyLogsMirror: '@calori_daily_logs_v1',
  /** Guest / signed-in "active" mirror of the goals (still read on cold start). */
  userGoalsMirror: '@calori_user_goals_v1',
  /** Pre-uid custom foods list (still read, merged into the guest list). */
  customFoodsMirror: '@calori_custom_foods_v1',
  /** Onboarding draft: no prefix, device-level (no user exists yet). */
  onboardingDraft: 'onboarding_draft_v1',
  /** One-time notification migration flag (device-level). */
  notifMigratedFlag: '@calori_notif_migrated_v2',
  /** Legacy v1 notification settings, read once to seed the v2 settings. */
  notificationSettingsV1: '@calori_notification_settings_v1',
} as const;

export const LegacyKeys = {
  /** Unsuffixed goals mirror: written by older builds, never read. Erased on logout/deletion. */
  userGoalsUnsuffixed: '@calori_user_goals',
  /** Unsuffixed logs mirror: written by older builds, never read. Erased on logout/deletion. */
  dailyLogsUnsuffixed: '@calori_daily_logs',
  /** Device-global water cup preference (now per user; read once to migrate). */
  waterCupPref: '@calori_water_cup_pref',
  /** Device-global custom cup presets (now per user; read once to migrate). */
  customCupPresets: '@calori_custom_cup_presets',
  /** Device-global Health Connect backfill flag (now per user; read once to migrate). */
  hcBackfillCompleted: '@calori_hc_backfill_completed_v1',
  /** Device-global AI usage counter per day (now per user; read once to migrate). */
  aiDailyUsage: (date: string) => `@calori_ai_daily_usage_${date}`,
  /** Daily insight cache, raw uid embedded: `@calori_ria_daily_insight_<enc uid>_<date>` */
  riaDailyInsightPrefix: (uid: string) => `@calori_ria_daily_insight_${encodeURIComponent(uid)}_`,
  /** Daily scan limit (removed): `@calori_ai_scans_<date>_<sanitised uid>` */
  aiScansPrefix: '@calori_ai_scans_',
  aiScansSuffix: (uid: string) => `_${sanitizeScopedUid(uid)}`,
} as const;

export const getUserLogsKey = (uid: string): string => `${PREFIX}daily_logs_${uid}`;
export const getUserGoalsKey = (uid: string): string => `${PREFIX}user_goals_${uid}`;
export const getUserCustomFoodsKey = (uid: string): string => `${PREFIX}custom_foods_${uid}`;

/** Ria memory keys: raw user id, 'guest' when absent. */
export const riaChatKey = (userId?: string): string => `${PREFIX}ria_chat_${userId || 'guest'}`;
export const riaSummaryKey = (userId?: string): string =>
  `${PREFIX}ria_summary_${userId || 'guest'}`;
export const riaConversationsKey = (userId?: string): string =>
  `${PREFIX}ria_conversations_${userId || 'guest'}`;
export const riaUserFactsKey = (userId?: string): string =>
  `${PREFIX}ria_user_facts_${userId || 'guest'}`;

/** Notification settings v2: trimmed uid, 'default' when absent. */
export const NOTIFICATION_SETTINGS_V2_PREFIX = `${PREFIX}notif_settings_v2_`;
export const notificationSettingsKey = (uid?: string): string => {
  const clean = uid && uid.trim().length > 0 ? uid.trim() : 'default';
  return `${NOTIFICATION_SETTINGS_V2_PREFIX}${clean}`;
};

/** SecureStore / localStorage key for the user's Gemini key (the BYOK secret). */
export const GEMINI_API_KEY_STORAGE_KEY = 'calorify_gemini_byok_api_key_v1';
export const geminiApiKeyStorageKey = (uid: string): string =>
  `${GEMINI_API_KEY_STORAGE_KEY}_${sanitizeSecureUid(uid)}`;

/**
 * Every AsyncStorage key that belongs to one user and can be named without listing storage
 * (ScopedStorage keys are erased by prefix instead, see eraseUserLocalData).
 */
export function userKeys(uid: string): string[] {
  return [
    getUserLogsKey(uid),
    getUserGoalsKey(uid),
    getUserCustomFoodsKey(uid),
    riaChatKey(uid),
    riaSummaryKey(uid),
    riaConversationsKey(uid),
    riaUserFactsKey(uid),
    notificationSettingsKey(uid),
  ];
}

/**
 * A user's synced training data. Logout removes these only when the sync queue is empty; with
 * pending ops they stay (with the queue) so the unsynced work uploads on the next sign-in.
 */
export function trainingDataKeys(uid: string): string[] {
  return [
    ScopedBases.trainingSessions,
    ScopedBases.trainingRoutines,
    ScopedBases.trainingCustomExercises,
    ScopedBases.trainingGymProfiles,
    ScopedBases.trainingMeta,
    ScopedBases.trainingSyncQueue,
  ].map(base => scopedKey(base, uid));
}

/** Keys removed on logout (the device mirrors plus this user's logs, goals and custom foods). */
export function logoutKeys(uid?: string): string[] {
  const keys: string[] = [
    GlobalKeys.auth,
    GlobalKeys.dailyLogsMirror,
    GlobalKeys.userGoalsMirror,
    // legacy keys, no longer written
    LegacyKeys.dailyLogsUnsuffixed,
    LegacyKeys.userGoalsUnsuffixed,
  ];
  if (uid) {
    keys.push(
      getUserLogsKey(uid),
      getUserGoalsKey(uid),
      getUserCustomFoodsKey(uid),
      scopedKey(ScopedBases.trainingLiveDraft, uid)
    );
  }
  return keys;
}
