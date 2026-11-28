import {
  GEMINI_API_KEY_STORAGE_KEY,
  GlobalKeys,
  LegacyKeys,
  ScopedBases,
  geminiApiKeyStorageKey,
  getUserCustomFoodsKey,
  getUserGoalsKey,
  getUserLogsKey,
  logoutKeys,
  notificationSettingsKey,
  riaChatKey,
  riaConversationsKey,
  riaSummaryKey,
  riaUserFactsKey,
  scopedKey,
  userKeys,
} from '../keys';

// These strings exist on users' devices. If a test here fails you are renaming a persisted key:
// add a one-time migration instead.
describe('storage key registry pins existing strings', () => {
  it('global keys', () => {
    expect(GlobalKeys).toEqual({
      auth: '@calori_auth_v1',
      dailyLogsMirror: '@calori_daily_logs_v1',
      userGoalsMirror: '@calori_user_goals_v1',
      customFoodsMirror: '@calori_custom_foods_v1',
      onboardingDraft: 'onboarding_draft_v1',
      notifMigratedFlag: '@calori_notif_migrated_v2',
      notificationSettingsV1: '@calori_notification_settings_v1',
    });
  });

  it('legacy keys', () => {
    expect(LegacyKeys.userGoalsUnsuffixed).toBe('@calori_user_goals');
    expect(LegacyKeys.dailyLogsUnsuffixed).toBe('@calori_daily_logs');
    expect(LegacyKeys.waterCupPref).toBe('@calori_water_cup_pref');
    expect(LegacyKeys.customCupPresets).toBe('@calori_custom_cup_presets');
    expect(LegacyKeys.hcBackfillCompleted).toBe('@calori_hc_backfill_completed_v1');
    expect(LegacyKeys.aiDailyUsage('2026-01-02')).toBe('@calori_ai_daily_usage_2026-01-02');
    expect(LegacyKeys.riaDailyInsightPrefix('a b')).toBe('@calori_ria_daily_insight_a%20b_');
    expect(LegacyKeys.aiScansPrefix).toBe('@calori_ai_scans_');
    expect(LegacyKeys.aiScansSuffix('a.b')).toBe('_a_b');
  });

  it('per-user builders', () => {
    expect(getUserLogsKey('u1')).toBe('@calori_daily_logs_u1');
    expect(getUserGoalsKey('u1')).toBe('@calori_user_goals_u1');
    expect(getUserCustomFoodsKey('u1')).toBe('@calori_custom_foods_u1');
    expect(riaChatKey('u1')).toBe('@calori_ria_chat_u1');
    expect(riaSummaryKey('u1')).toBe('@calori_ria_summary_u1');
    expect(riaConversationsKey('u1')).toBe('@calori_ria_conversations_u1');
    expect(riaUserFactsKey('u1')).toBe('@calori_ria_user_facts_u1');
    expect(riaChatKey()).toBe('@calori_ria_chat_guest');
    expect(notificationSettingsKey('u1')).toBe('@calori_notif_settings_v2_u1');
    expect(notificationSettingsKey('  ')).toBe('@calori_notif_settings_v2_default');
    expect(notificationSettingsKey()).toBe('@calori_notif_settings_v2_default');
  });

  it('secure store key keeps its string and sanitises with dots allowed', () => {
    expect(GEMINI_API_KEY_STORAGE_KEY).toBe('calorify_gemini_byok_api_key_v1');
    expect(geminiApiKeyStorageKey('u.1@x')).toBe('calorify_gemini_byok_api_key_v1_u.1_x');
  });

  it('scoped keys', () => {
    expect(scopedKey(ScopedBases.pendingLogDates, 'u1')).toBe('@calori_u1_pending_log_dates_v1');
    expect(scopedKey(ScopedBases.pendingGoals, 'u1')).toBe('@calori_u1_pending_goals_v1');
    expect(scopedKey(ScopedBases.firstMealWalkthrough)).toBe(
      '@calori_guest_first_meal_walkthrough_v1'
    );
    expect(scopedKey(ScopedBases.unlockedAchievements, 'u1')).toBe(
      '@calori_u1_unlocked_achievements_v1'
    );
    expect(scopedKey(ScopedBases.subscriptionEntitlement, 'u1')).toBe(
      '@calori_u1_subscription_entitlement_v1'
    );
    expect(scopedKey(ScopedBases.waterCupPref, 'u1')).toBe('@calori_u1_water_cup_pref');
    expect(scopedKey(ScopedBases.customCupPresets, 'u1')).toBe('@calori_u1_custom_cup_presets');
    expect(scopedKey(ScopedBases.hcBackfillCompleted, 'u1')).toBe(
      '@calori_u1_hc_backfill_completed_v1'
    );
    expect(scopedKey(ScopedBases.aiDailyUsage('2026-01-02'), 'u.1')).toBe(
      '@calori_u_1_ai_daily_usage_2026-01-02'
    );
  });

  it('userKeys and logoutKeys list what erasure must remove', () => {
    expect(userKeys('u1')).toEqual([
      '@calori_daily_logs_u1',
      '@calori_user_goals_u1',
      '@calori_custom_foods_u1',
      '@calori_ria_chat_u1',
      '@calori_ria_summary_u1',
      '@calori_ria_conversations_u1',
      '@calori_ria_user_facts_u1',
      '@calori_notif_settings_v2_u1',
    ]);
    expect(logoutKeys('u1')).toEqual(
      expect.arrayContaining([
        '@calori_auth_v1',
        '@calori_daily_logs_v1',
        '@calori_user_goals_v1',
        '@calori_daily_logs',
        '@calori_user_goals',
        '@calori_daily_logs_u1',
        '@calori_user_goals_u1',
        '@calori_custom_foods_u1',
      ])
    );
    expect(logoutKeys()).not.toContain('@calori_daily_logs_undefined');
  });
});
