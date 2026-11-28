# Calorify — Data Flow

This document covers how data moves between the UI, `HealthProvider`, device storage and Google/Firebase services. Every sequence is traced from code in `src/context/HealthContext.tsx` and the modules it composes (`src/services/logs`, `src/services/sync`, `src/services/storage`, `src/context/authAdapter.ts`) unless another file is named. Updated 2026-11-28 after the untangle refactor. Issue IDs (TD-…) refer to [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md).

Participants used in the diagrams:

| Short name | Meaning |
|---|---|
| UI | Screens and components |
| HP | `HealthProvider` |
| AS | AsyncStorage |
| SS | SecureStore |
| FA | Firebase Auth |
| FS | Firestore |
| ST | Cloud Storage |
| GM | Gemini API |

## 1. Cold start

```mermaid
sequenceDiagram
  autonumber
  participant App as App.tsx
  participant HP as HealthProvider
  participant AS as AsyncStorage
  participant SS as SecureStore
  participant FA as Firebase Auth
  participant FS as Firestore
  App->>App: hold splash, load fonts
  HP->>HP: pruneOldLocalPhotos(30)
  HP->>AS: read @calori_auth_v1
  alt cached user and auth not resolved yet
    HP->>HP: setCurrentUser(cached) (optimistic), isAuthLoading=false
  end
  HP->>AS: read goals (user key, or v1 for guests)
  HP->>AS: read custom foods (user key, or _v1 for guests)
  HP->>AS: read logs (user key, then v1), clean mock data, ensure today
  HP->>HP: isLoaded = true
  FA->>SS: restore session (fb_auth_<hex> keys)
  FA-->>HP: onAuthStateChanged(user | null)
  alt Firebase user
    HP->>HP: userObj {id,email,name} (a legacy anonymous session is treated as a guest)
    HP->>AS: write @calori_auth_v1
    opt hydratedUidRef !== uid
      HP->>FS: fetchAndHydrateUserData(uid) (see §3)
    end
  else null and cached user not a guest
    HP->>HP: currentUser = null (logs stay in memory)
  end
  App->>App: content mounts at 600 ms, loading screen ≥950 ms, 300 ms fade
  App->>App: Welcome/onboarding if unauthenticated, else tabs
  App->>App: syncNotifications()
```

## 2. Logging a change → local save → cloud sync

```mermaid
sequenceDiagram
  autonumber
  participant UI
  participant HP as HealthProvider
  participant AS as AsyncStorage
  participant FS as Firestore
  UI->>HP: useDailyLog().addMealItem(meal, food, qty)
  HP->>HP: logMutations.addMeal(logs, args, today) (clamps the date, builds the item), applied by commitLogs → setDailyLogs + dailyLogsRef
  HP->>HP: Monitoring.logEvent('meal_logged')
  Note over HP: logs effect fires on dailyLogs change
  HP->>AS: setItem(@calori_daily_logs_${uid} or _v1, whole map)
  HP->>HP: clear and restart 1000 ms debounce
  Note over HP: LogSync (services/sync/logSync.ts) fires the timer. It writes only when canSync<br/>allows it: not logging out, not hydrating, a Firebase uid, not guest or demo_,<br/>hydration finished for that uid
  HP->>HP: dates = {selectedDate} ∪ {d : serializeLog(log[d]) ≠ last-synced snapshot} ∪ pending dates (persisted, pending_log_dates_v1)
  loop each date
    HP->>HP: dailyLogToFirestore(log, date) in schemas.ts (sanitizeForFirestore; deleteField() clears a removed weightKg)
    HP->>FS: setDoc(users/{uid}/dailyLogs/{date}, payload, {merge:true})
    alt accepted by rules (hasOnly + caps)
      HP->>HP: snapshot[date] = serialized log, pending date cleared
    else rejected or offline
      HP->>HP: __DEV__ log only, the date stays pending and is retried
    end
  end
```

The goals sync follows the same pattern:
- `updateGoals`, `logWeight`, `updateWeightEntry`, `deleteWeightEntry`, `applyOnboardingPlan` and the streak effect write AsyncStorage immediately.
- After a 1000 ms debounce, it calls `setDoc(users/{uid}, {updatedAt, goals, weight?, weightUnit?, startWeightKg?, heightCm?}, {merge:true})`.
- The goals write waits for hydration (TD-M3 fixed). Goals the user edits while hydrating win over the cloud copy and upload once hydration ends (`goalsEditedByUser`, `pending_goals_v1`).

Custom foods are not debounced. `setDoc` or `deleteDoc` on `users/{uid}/customFoods/{id}` is issued from inside the state updater.

## 3. Cloud hydration merge

`fetchAndHydrateUserData(uid)` in `HealthContext.tsx`, with the merge in `src/services/sync/mergeCloudLogs.ts` (`cloudLogsFromDocs`, `mergeCloudLogs`):

```mermaid
flowchart TD
  A[isHydratingRef = true] --> B[Load the user-scoped logs and goals cache from AS]
  B --> C[getDoc users/uid]
  C -->|has goals| D[goals = DEFAULT_GOALS + cloud goals + root fallbacks<br/>write to state and the user + v1 goals keys]
  C --> E[query dailyLogs orderBy date desc limit 90]
  E -->|query fails| E2[getDoc dailyLogs/today]
  E --> F[skip future ids, clean mock docs and rewrite them to the cloud]
  F --> G{date exists locally?}
  G -->|no| H[take the cloud log]
  G -->|yes, with unsent local edits| I0[keep the local log]
  G -->|yes| I["merge:<br/>meals = cloud if non-empty, else local<br/>activities = cloud if non-empty, else local<br/>waterMl = max(cloud, local)<br/>waterEntries = longer list, ties go to cloud<br/>steps = max<br/>weightKg, weightEntries, stepEntries = cloud (spread)"]
  H --> J[ensure today exists]
  I0 --> J
  I --> J
  J --> K[setDailyLogs + AS user key + AS v1 key]
  K --> L[getDocs customFoods. If non-empty, replace local]
  L --> M[SecureKeyStorage.restoreFromFirestore. Migrates a legacy key, then deletes the cloud field]
  M --> N[hydratedUidRef = uid, isHydratingRef = false]
```

Consequences (TD-C1, partly resolved):
- Dates with unsent local edits keep the local log (the pending dates are persisted). Other dates still take the cloud meal and activity lists when non-empty.
- Deleted water can come back through `max`.
- Weight deletes now stick: the schema writes `deleteField()` (TD-M5 fixed).
- Only the 90 most recent documents are read, not 90 days.
- If hydration throws, nothing syncs until the next restart. After hydration, the merged state (and `dailyLogsRef.current`) is persisted and queued.

## 4. Authentication flows

### 4.1 Sign-up (the reachable path goes through onboarding)

```mermaid
sequenceDiagram
  autonumber
  participant W as WelcomeScreen
  participant OW as OnboardingWizard
  participant SP as SavePlanScreen
  participant HP as HealthProvider
  participant FA as Firebase Auth
  participant FS as Firestore
  participant AS as AsyncStorage
  W->>OW: start onboarding (draft saved as onboarding_draft_v1)
  OW->>SP: save_plan step
  SP->>HP: register({name,email,password,age,weight,weightUnit,goal,…})
  HP->>FA: createUserWithEmailAndPassword + updateProfile
  FA-->>HP: onAuthStateChanged (may start a parallel hydration)
  HP->>HP: updateGoals (name only; a guest keeps the goals they had)
  HP->>FS: registerProfileToFirestore → setDoc users/{uid} (checked against the rules by schemas.test.ts) + dailyLogs/{today}
  HP-->>SP: AuthResult {uid} or {error, code}
  OW->>W: onComplete(plan)
  W->>HP: applyOnboardingPlan(plan). The only goals writer (planToGoals); the plan is re-applied at finish
  HP->>AS: goals and logs keys (user key and the _v1 mirror)
  W->>W: onLoginSuccess → tabs
```

`SignUpScreen` and the onboarding migration module were deleted. `App.tsx` opens the auth modal only in `'signin'` mode. A guest who registers carries their logs and goals over to the new uid.

### 4.2 Sign-in, guest, sign-out, delete

| Flow | Steps |
|---|---|
| Sign-in | `SignInScreen` → `login(email.trim(), pw)` → FA `signInWithEmailAndPassword` → set the user and `@calori_auth_v1` → `await fetchAndHydrateUserData`. Returns `AuthResult` (`{uid}` or `{error, code}` from `authAdapter.mapAuthError`). The auth listener hydrates as well (TD-M2) |
| Demo guest | "Explore as Guest" → `loginDemo()` → `demo_user_1 {isGuest:true}` in AS only. Data goes to the `_v1` keys. Nothing syncs to the cloud |
| Guest | `loginAnonymous()` → a local `guest_${ts}` user `{isGuest:true}`; no Firebase anonymous session. Nothing syncs (`canSync`) |
| Sign-out | `AccountScreen` → `logout()` → `onSignOut` → `App.handleSignOutCompleted` |
| `logout(force?)` | `LogSync.flush()` with a 5 s timeout; if edits could not reach the cloud it returns `false` and stays signed in, unless forced. Then set `isLoggingOutRef`, clear `hydratedUidRef`, `SecureKeyStorage.invalidateCache()`, `NotificationScheduler.cancelAllAndReset(uid)`, `signOut`, reset state, and `multiRemove(logoutKeys(uid))` (the auth key, the `_v1` mirrors, the legacy unsuffixed mirrors, and this user's logs, goals and custom foods; a forced logout with unsynced edits keeps the user's logs key). Ria memory and scoped settings stay on the device (TD-H5 to TD-H7 open product question) |
| `deleteAccount(password)` | Reauthenticate first (password required for email users) → `removeApiKey(uid)` → delete local meal photos → batch-delete `dailyLogs`, `customFoods`, `chatHistory` → delete `users/{uid}` → `deleteAllUserPhotos` (Storage) → `deleteUser` → `eraseUserLocalData(uid)` (logs, goals, foods, Ria memory, scoped settings, reminders) → `NotificationScheduler.cancelAllAndReset` → `eraseDeviceSessionMirrors()`. If `deleteUser` fails the cloud data is already gone; reauthenticating first makes that rare |

## 5. Ria chat turn

```mermaid
sequenceDiagram
  autonumber
  participant UI as useRiaChat (RiaChatModal)
  participant AIS as AIService
  participant SKS as SecureKeyStorage
  participant FL as FastLoopMemoryExtractor
  participant CMM as ConversationMemoryManager
  participant GP as GeminiProvider
  participant GM as Gemini API
  participant P as RiaCardParser
  participant HP as HealthProvider
  UI->>AIS: streamChat(prompt, history, context, onChunk, signal, uid)
  AIS->>SKS: getApiKey() (none → NO_KEY_CONFIGURED)
  AIS->>FL: loadFacts + extractFactsFromText(prompt)
  FL-->>AIS: updatedFacts (saved locally only; the cloud write was dropped, TD-H3)
  AIS->>CMM: loadSummary(uid)
  AIS->>GP: streamChat(key, prompt, history, enrichedContext, onChunk, signal, summary)
  GP->>GP: AIInputValidator, AIRateLimiter (3 s, 10/min, 1200/day), TokenBudgetManager
  GP->>GP: NutritionContextBuilder (goals, today's log, facts, MetabolicAdaptiveEngine TDEE, ria_action contract)
  GP->>GM: POST :streamGenerateContent?alt=sse (x-goog-api-key)
  GM-->>GP: SSE chunks
  GP-->>UI: onChunk(accumulatedText) (re-render per chunk, TD-M16)
  GP-->>AIS: completed text
  opt history.length ≥ 10
    AIS-)GP: background generateConversationSummary(history[0..6])
    AIS-)CMM: saveSummary → AS + FS chatHistory/summary (cloud write only when cloudUidFor(uid) is a real, non-guest, non-anonymous uid)
  end
  UI->>P: parse(text). Strip ria_action blocks (an unterminated fence too), look up cardRegistry, build, clamp, Atwater check, duplicate check
  P-->>UI: visible text + RiaCard
  UI->>CMM: saveHistory (AS ≤30 msgs, FS chatHistory/recent)
  UI->>HP: user confirms card (cardTransitions) → addMealItem / addWater / logWeight / updateGoals (plan changes pass validatePlanChange)
```

Errors pass through `AIErrorMapper`, which returns typed codes (invalid key, quota, rate limit, network, non-food photo, …). The UI shows a recovery action for each code.

## 6. AI food photo

```mermaid
sequenceDiagram
  autonumber
  participant UI as FoodVisionModal
  participant IP as expo-image-picker / camera
  participant AIS as AIService
  participant GP as GeminiProvider
  participant GM as Gemini API
  participant MPS as mealPhotoService
  participant ST as Cloud Storage
  participant HP as HealthProvider
  UI->>IP: capture or pick (base64)
  UI->>AIS: analyzeFoodImage(base64, mime)
  AIS->>GP: analyzeFoodImage(key, …)
  GP->>GP: EdgeImagePreprocessor.processBase64 (size ≤2 MB, no resize)
  GP->>GM: POST :generateContent (image + JSON schema prompt)
  GM-->>GP: JSON
  GP->>GP: AIOutputValidator + Atwater consistency
  GP-->>UI: FoodVisionResult (items, kcal, macros, confidence)
  UI->>MPS: saveMealPhotoLocally(uri, mealId)
  UI->>MPS: uploadMealPhoto(uid, mealId, base64)
  MPS->>ST: users/{uid}/meals/{mealId}.jpg (<1 MB, else rejected)
  Note over UI: download URL discarded, imageUrl = local path (TD-H18)
  UI->>HP: addMealItem(meal, food{id: mealId, imageUrl: local}, qty, mealId). The meal keeps the caller's id, so photo id = meal id; isMealPhotoStillUsed guards photo deletion
```

## 7. Notification sync

```mermaid
sequenceDiagram
  autonumber
  participant App as App.tsx
  participant NS as NotificationScheduler
  participant NST as notificationStorage
  participant PL as planner
  participant RC as reconciler
  participant EN as expoNotifications adapter
  participant OS as OS scheduler
  App->>NS: syncSchedules({...buildSyncOptions(todayLog, goals, uid), reason})
  Note over App: inputs come from today's log (loggedMealSlots, water, weight, activity, steps), not the selected date (TD-H12 fixed)
  NS->>NST: loadSettings(uid) → settingsNormalizer (@calori_notif_settings_v2_uid), unless options.settings is passed. updateSettings reschedules from the last context itself
  NS->>PL: planNotifications(settings, state, now)
  PL-->>NS: desired list (deterministic ids, quiet hours, 30 min collision priority, cap 60)
  NS->>RC: NotificationReconciler.reconcile(planned)
  RC->>EN: getAllScheduledNotificationsAsync
  RC->>RC: diff by id and fireAt (±60 s), under a mutex
  RC->>EN: cancel the stale ids, schedule the new ones (channel from the registry)
  EN->>OS: schedule / cancel
```

Triggers:
- any change to the dependent data or auth state
- the app returning to the foreground
- `handleConfirmSignOut`, which cancels everything

## 8. Health Connect steps

```mermaid
sequenceDiagram
  autonumber
  participant STS as StepTrackerScreen
  participant HS as healthService
  participant HC as Health Connect
  participant AS as AsyncStorage
  participant HP as HealthProvider
  STS->>HS: stepSync.syncSteps('connect' | 'resume', target) (typed StepSyncOutcome; Android only)
  HS->>HS: hasStepsPermission() (getSdkStatus, initialize, getGrantedPermissions)
  alt not granted
    STS->>STS: show the Connect card
  else granted
    opt per-user hc_backfill_completed_v1 not set (ScopedBases.hcBackfillCompleted)
      HS->>HC: getStepsForDate(−1 … −7) in parallel
      HS->>AS: mark the backfill done (even on failure, TD-M10)
      HS->>HP: batchUpdateDailySteps(days with steps > 0)
    end
    HS->>HC: syncRolling48Hours (today, yesterday)
    HS->>HP: target.applyUpdates → batchUpdateDailySteps. Keeps manual entries, replaces Health Connect ones (TD-H8 fixed)
  end
  Note over STS,HP: the logs are read through getLogs() after the awaits, so a stale closure cannot be used
```

## 9. Barcode lookup

`BarcodeScannerModal` (expo-camera) → `useBarcodeScanner` → `barcodeService` (all under `src/features/nutrition/`) → Open Food Facts API v2 → a typed `BarcodeLookup` result (product or an error code; `barcodeTypes.ts` normalizes the product to a `FoodItem`) → `ScannedProductCard` → `addMealItem`, with the serving from the portion policy (`portion.ts`). Choosing "enter manually" reopens `foodLog` with `prefillBarcode`; that prefill is never saved as a custom food (deferred: it needs `FoodItem.barcode` and a rules deploy).

## 10. Storage inventory

### 10.1 AsyncStorage

| Key | Owner | Scope | Cleared on logout/delete? |
|---|---|---|---|
| `@calori_auth_v1` | HealthContext (`GlobalKeys.auth`) | global | yes |
| `@calori_daily_logs_v1`, `@calori_user_goals_v1` | HealthContext (`GlobalKeys.dailyLogsMirror`, `userGoalsMirror`) | global (guest data **and** a mirror of the signed-in user's data, TD-H29) | yes |
| `@calori_custom_foods_v1` | `customFoodsStorage` (`GlobalKeys.customFoodsMirror`) | global (read for guests; guest foods are merged, no longer lost) | yes |
| `@calori_daily_logs_${uid}`, `@calori_user_goals_${uid}`, `@calori_custom_foods_${uid}` | HealthContext (`getUserLogsKey` etc.) | per user | yes (logout, delete) |
| `@calori_user_goals_guest`, `@calori_custom_foods_guest` | HealthContext | guest | no |
| `@calori_daily_logs`, `@calori_user_goals` (legacy, unsuffixed) | no longer written (`LegacyKeys`) | **unscoped** | yes (erased) |
| `@calori_${uid\|guest}_pending_log_dates_v1`, `_pending_goals_v1` | `LogSync`, goals sync (`ScopedBases`) | per user | yes (delete, by prefix) |
| `@calori_${uid\|guest}_water_cup_pref`, `_custom_cup_presets`, `_hc_backfill_completed_v1`, `_ai_daily_usage_${localDate}` | `hydrationPrefs`, `healthService`, `AIRateLimiter` via ScopedStorage (`ScopedBases`); the old device-global keys (`LegacyKeys`) are moved once to the first user that reads them | per user | yes (delete, by prefix) |
| `@calori_${uid\|guest}_first_meal_walkthrough_v1` | `firstMealWalkthrough` | per user | yes (delete, by prefix) |
| unlocked achievements, subscription entitlement | `AchievementEvaluator`, `PaymentService` (`ScopedBases.unlockedAchievements`, `subscriptionEntitlement`) | registered as ScopedStorage bases; whether every caller passes the uid was not re-checked (TD-M6) | no |
| `@calori_ria_chat_${u}`, `@calori_ria_summary_${u}`, `@calori_ria_conversations_${u}` | ConversationMemoryManager (`keys.ts` builders) | per user | yes on account deletion; **no** on logout |
| `@calori_ria_user_facts_${u}` | FastLoopMemoryExtractor | per user (allergies, diet; local only) | yes on account deletion; **no** on logout |
| `@calori_ria_daily_insight_${uid}_${date}`, `@calori_ai_scans_${date}_${uid}` | removed features (`LegacyKeys`) | per user | erased on deletion only |
| `@calori_notif_settings_v2_${uid\|default}` | notificationStorage (`notificationSettingsKey`) | per user | yes on account deletion and `cancelAllAndReset` |
| `@calori_notif_migrated_v2` | notificationStorage (`GlobalKeys`) | unscoped | no |
| `onboarding_draft_v1` | onboardingDraft (`GlobalKeys.onboardingDraft`) | **unscoped** | no |

All key strings are declared in `src/services/storage/keys.ts`. `userKeys(uid)` lists the per-user keys, `logoutKeys(uid)` those removed on logout, and `eraseUserLocalData(uid)` (`accountErasure.ts`) erases the lot on account deletion, including ScopedStorage keys by prefix.

### 10.2 SecureStore

| Key | Owner |
|---|---|
| `fb_auth_<hex(key)>` | `src/services/firebase.ts` (Firebase Auth persistence). Hex encoding satisfies SecureStore's `[A-Za-z0-9._-]` rule |
| `calorify_gemini_byok_api_key_v1_${uid\|guest}` | `SecureKeyStorage` (`localStorage` on web) |

### 10.3 File system
`documentDirectory/meals/*`: local meal photos, pruned after 30 days (`mealPhotoService.pruneOldLocalPhotos`).

### 10.4 Firestore (`firestore.rules`)

| Path | Writer | Allowed shape |
|---|---|---|
| `users/{uid}` | goals sync (`userGoalsToFirestore`), `register` (`registerProfileToFirestore`), `SecureKeyStorage` (delete field) | `hasOnly`: id, name, email, age, weight, weightUnit, goal, gender, heightCm, startWeightKg, avatarUrl, createdAt, updatedAt, goals (map ≤35 keys), geminiKeyObfuscated. Ranges are checked. `id` is immutable; `createdAt` is immutable once set |
| `users/{uid}/dailyLogs/{YYYY-MM-DD}` | `LogSync` (`dailyLogToFirestore`) | The 9 `DailyLog` keys. `date == docId`; waterMl 0–30000; steps 0–250000; weightKg 0–500; list caps (meals 200, activities 100, waterEntries 200, weightEntries 100, stepEntries 200). List contents are not validated |
| `users/{uid}/customFoods/{id}` | `addCustomFood` / `deleteCustomFood` (`customFoodToFirestore`) | 21-key allowlist; required name/kcal/macros; `id == foodId` on create |
| `users/{uid}/chatHistory/recent` | ConversationMemoryManager | messages ≤30, updatedAt |
| `users/{uid}/chatHistory/summary` | ConversationMemoryManager | text ≤2000, lastSummarizedIndex int, updatedAt |
| `users/{uid}/riaMemory/facts` | none (the write was dropped; facts are local only) | No rule, default deny (TD-H3 fixed by not writing) |
| everything else | — | default deny |

### 10.5 Cloud Storage (`storage.rules`)
- `users/{uid}/meals/{id}` and `users/{uid}/avatars/{id}`: the owner can read, write and delete. Writes must be under 1 MB and of type image/jpeg, png or webp.
- No client code writes `avatars/`.
- Everything else is denied.

### 10.6 Outbound network calls

| Destination | From | Auth |
|---|---|---|
| Firebase Auth, Firestore, Storage | JS SDK | Firebase ID token |
| Firebase Analytics, Crashlytics | RN Firebase (native builds only) | app config |
| `generativelanguage.googleapis.com/v1beta/models/{model}:streamGenerateContent` / `:generateContent` | `GeminiProvider` | header `x-goog-api-key` = the user's BYOK key |
| Open Food Facts v2 product API | `features/nutrition/services/barcodeService.ts` | none |
