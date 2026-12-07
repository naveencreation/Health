# Calorify / Nomzo Training Module — Independent Code Review

**Branch:** `feature/training-module`  
**Scope:** `src/features/training/**`, `src/services/training/**`, and Calorify core integration points (`firestore.rules`, `App.tsx`, `src/context/HealthContext.tsx`, `src/services/domain/trainingMath.ts`, `src/services/storage/accountErasure.ts`, `src/services/notifications/**`, `src/screens/main/**`, `src/components/dashboard/TodayMetricGrid.tsx`, `src/features/ria/**`, `src/services/ai/cards/**`, `src/features/gamification/engine/achievementRules.ts`, `src/features/movement/components/MovementTrackerCard.tsx`).

---

## 1. Executive Summary & Overall Verdict

**Verdict: Conditional Pass — Fix Critical & High Findings Before Merge**

The Training & Gym module is architecturally cohesive, well-modularized, and notably strong in TypeScript discipline, account isolation, Refined Option C2 calorie accounting, rest timer cascade precedence, and offline-first LWW sync barriers. Both `npx tsc --noEmit` (0 errors) and the 41 training-related Jest test suites (129 tests) pass cleanly.

However, independent inspection identified **15 concrete defects** across the codebase, including **1 Critical** runtime crash risk (a React Rules of Hooks violation in `WorkoutCompleteScreen`), **4 High** severity issues affecting deep-link routing, permanent Firestore sync queue stalls on >24h sessions / >150-char names, modal/z-index/Android `BackHandler` layering conflicts, and auth-transition unmount flashes, plus **7 Medium** and **3 Low** findings.

### Severity Summary

| Severity | Count | Summary |
|---|---:|---|
| **Critical** | 1 | Rules of Hooks violation (`useMemo` after early return) in `WorkoutCompleteScreen` |
| **High** | 4 | Dropped `initialScreen` deep-links in `OverlayHost`; unclamped `durationSec`/`name` permanently failing `firestore.rules`; `ActiveWorkoutPill` z-index + raw `BackHandler` stack inversion; `HydratedTrainingApp` returning `null` and unmounting `MainApp` on auth transitions |
| **Medium** | 7 | Unreachable workout reminders UI; `lbs` mode using `weightStepKg` and hardcoded `"kg"` strings; `useRestTimer` polling forever + 1Hz `LiveSessionScreen` tree re-renders; `bodyweight_reps`/`assisted` analytics & missing internal `!deleted` guards / deload plateau check; `syncPendingCount` drift + partial `settings` hydration; `FlatList` `getItemLayout` header offset mismatch; `SessionDetailScreen` uncontrolled `defaultValue` and missing `duration`/`distance` edit fields |
| **Low** | 3 | Ephemeral `RiaWorkoutCardView` action state across tab switches; stale initial state in `StartWorkoutSheet` (`pastDate`) / `TrainingToolsScreen` (`weightStr`); Metro single-bundle packaging note for `exerciseArtExtra.ts` + single `: any` type in `StrengthAnalyticsScreen` |

---

## 2. Findings

### Critical

#### C1. Rules of Hooks violation in `WorkoutCompleteScreen`
- **Location:** `src/features/training/screens/WorkoutCompleteScreen.tsx:76-86`
- **Mechanism:** Line `76` performs an early return (`if (!completedSummary || !session) return null;`) before line `80` invokes `const heatTiers = useMemo(() => { ... }, [musclesWorked]);`. If the component ever mounts while `completedSummary` or `session` is `null` and transitions to non-null (or vice versa), the hook call count changes between renders, triggering React's *"Rendered more hooks than during the previous render"* fatal runtime error.
- **Recommendation:** Move `heatTiers` `useMemo` (with safe empty fallback when `musclesWorked` is empty) strictly above the `if (!completedSummary || !session) return null;` guard.

---

### High

#### H1. `OverlayHost` drops `initialScreen`, breaking all deep-links into `TrainingHubScreen`
- **Location:** `src/navigation/types.ts:14`, `src/navigation/OverlayHost.tsx:25-31,111`, `src/screens/main/AnalyticsScreen.tsx:443,504`, `src/features/training/components/TrainingTodayCard.tsx:108-109`
- **Mechanism:** `OverlayModal` defines `| { type: 'trainingHub'; initialScreen?: string }`, and callers navigate directly into `'progress'`, `'muscleHeatmap'`, `'routines'`, and `'bodyMap'`. However, `OverlayHost.tsx` types `SLIDE_IN_SCREENS` with `<Screen onBack: () => void />` and renders `<Screen onBack={dismissModal} />` at line `111`, never forwarding `activeModal.initialScreen` to `TrainingHubScreen`. Every deep-link lands on `'dashboard'` instead of the requested sub-screen.
- **Recommendation:** Pass `initialScreen={activeModal.type === 'trainingHub' ? activeModal.initialScreen : undefined}` (or propagate modal params cleanly for `trainingHub`) from `OverlayHost` into `TrainingHubScreen`.

#### H2. Unclamped `durationSec` (>86400s) and `name` (>150 chars) violate `firestore.rules` and permanently jam the sync queue
- **Location:** `firestore.rules:179-180,194`, `src/features/training/context/TrainingSessionContext.tsx:38,1204-1213`, `src/services/training/trainingSync.ts:158`, `src/features/training/screens/RoutineEditorScreen.tsx:140`, `src/features/training/screens/SessionDetailScreen.tsx:113`, `src/features/training/screens/CustomExerciseScreen.tsx:64`
- **Mechanism:**
  - `firestore.rules:180` enforces `data.durationSec is number && data.durationSec >= 0 && data.durationSec <= 86400`. In `TrainingSessionContext.tsx:1204-1213`, `durSec = getElapsedSec(endMs)` has no upper cap. If a user taps "Keep going" on the 6-hour recovery prompt (`RECOVERY_THRESHOLD_MS = 6 * 60 * 60 * 1000` at line `38`) and finishes >24 hours after starting (e.g., forgotten overnight), `durSec > 86400`.
  - Similarly, `firestore.rules:179,194` require `name.size() <= 150`, while `RoutineEditorScreen.tsx:140`, `SessionDetailScreen.tsx:113`, and `CustomExerciseScreen.tsx:64` do not enforce a 150-character limit on saved names.
  - Because `flushTrainingSyncQueue` (`trainingSync.ts:158`) catches Firestore errors and leaves failing items in the queue, a rejected document (`permission-denied`) remains permanently stuck in `trainingSyncQueue` across retries.
- **Recommendation:** Clamp `durationSec` to `Math.min(86400, Math.max(0, ...))` (or prompt the user to adjust end time / cap elapsed duration) at finalization and in `workoutSessionToFirestore`, enforce `maxLength={150}` + `.slice(0, 150)` on session/routine/custom-exercise/gym-profile names, and treat non-retryable validation errors (`permission-denied`) safely in queue flushing rather than retrying forever.

#### H3. `ActiveWorkoutPill` floats over `OverlayHost` modals, and raw `BackHandler` listeners invert modal back-stack priority
- **Location:** `App.tsx:493-526`, `src/features/training/screens/TrainingHubScreen.tsx:107-113`, `src/features/training/components/LiveSessionLayer.tsx:26-40`, `src/components/common/BottomSheet.tsx:35-38`
- **Mechanism:**
  1. **Layering bug:** `App.tsx:493-526` renders `ActiveWorkoutPill` (`position: 'absolute', zIndex: 60`) as a sibling *after* `View.contentArea` (which wraps `OverlayHost` and its `zIndex: 200` `SlideInSubScreen`s) and only sets `hidden={isOpen('foodVision') || isOpen('barcodeScanner')}`. While minimized during an active workout, `ActiveWorkoutPill` draws on top of `TrainingHubScreen`, `WaterTrackerScreen`, `WeightTrackerScreen`, `StepTrackerScreen`, and `GoalsScreen`, obscuring bottom controls.
  2. **Android BackHandler inversion:** `BottomSheet.tsx:35-38` registers on `OverlayProvider`'s `useBackHandler` stack (pushed onto `OverlayProvider`'s root `BackHandler` listener). `TrainingHubScreen.tsx:107-113` and `LiveSessionLayer.tsx:26-40` attach raw `BackHandler.addEventListener('hardwareBackPress', ...)` listeners directly, which React Native invokes *last-registered first* — ahead of `OverlayProvider`'s listener. Pressing Android Back while a `BottomSheet` (e.g., `StartWorkoutSheet`, filter/routine/body-map sheets) is open inside `TrainingHubScreen` pops the underlying `TrainingHub` route instead of closing the sheet.
- **Recommendation:** Hide `ActiveWorkoutPill` whenever any `OverlayHost` modal is open (or place it inside `contentArea` below `OverlayHost`), and migrate `TrainingHubScreen` and `LiveSessionLayer` to `useBackHandler` from `OverlayContext` so modal sheets always intercept Back before underlying routes.

#### H4. `HydratedTrainingApp` unmounts `MainApp` and `AppLoadingScreen` during auth/scope transitions
- **Location:** `App.tsx:553-575`
- **Mechanism:** `<TrainingProvider key={trainingScope}>` wraps `<HydratedTrainingApp />`. Whenever `currentUser` changes (login, logout, account switch), `trainingScope` flips between `'guest'` and `uid`, remounting `TrainingProvider`. While AsyncStorage hydration completes (`!isHydrated`), `HydratedTrainingApp` (`line 555`) returns `null`, unmounting `MainApp`, `StatusBar`, `NavigationBar`, and `AppLoadingScreen` and producing a blank screen flash.
- **Recommendation:** Render `AppLoadingScreen` (or let `MainApp`'s own loading gate handle hydration state without returning `null` at the `HydratedTrainingApp` wrapper level) while `TrainingContext` hydrates.

---

### Medium

#### M1. Workout reminder backend is fully wired, but unreachable in `RemindersScreen`
- **Location:** `src/services/notifications/registry.ts:160-171`, `src/services/notifications/defaults.ts:32-35`, `src/services/notifications/channels.ts:44-49`, `src/services/notifications/engine/planner.ts:144-154`, `App.tsx:53-63,160`, `src/screens/profile/RemindersScreen.tsx`
- **Mechanism:** The notification registry, channel configuration, planner, and deep-link routing (`App.tsx:53-63,160`) implement `'workout'` reminders (`defaultEnabled: false`, `defaultTime: '18:00'`), yet `src/screens/profile/RemindersScreen.tsx` provides no switch or time picker for `settings.workout`. Users cannot discover or enable workout reminders from the UI.
- **Recommendation:** Add a Workout Reminder toggle and time picker section to `RemindersScreen.tsx` bound to `settings.workout`.

#### M2. `lbs` mode uses `weightStepKg` for live set stepping and hardcodes `"kg"` in progression, plate strip, and plate modal
- **Location:** `src/features/training/screens/LiveSessionScreen.tsx:447,695-699,884,893`, `src/features/training/screens/TrainingSettingsScreen.tsx:129-138`, `src/features/training/services/progressionEngine.ts:75,86,99,107,120,130`, `src/features/training/components/PlateStrip.tsx:26`
- **Mechanism:**
  - `TrainingSettingsScreen.tsx:129-138` lets `lbs` users configure `weightStepLb` (default `5`), but `LiveSessionScreen.tsx:447,695-699` passes `settings.weightStepKg` (`2.5`) to `ExerciseSessionCard`/`SetRow` and to `NumericKeypadSheet` whenever `machineStep === undefined`, even when `weightUnit === 'lbs'`.
  - `progressionEngine.ts` formats badge strings with hardcoded `"kg"` (lines `75,86,99,107,120,130`).
  - `PlateStrip.tsx:26` renders `Bar ${result.barKg}kg +` and `LiveSessionScreen.tsx:884,893` hardcodes `kg` in plate modal breakdown text even for `lbs` users.
- **Recommendation:** Select `settings.weightStepLb` (converted to kg when storing canonical `weightKg`, or passed as unit step in `lbs` display mode) when `weightUnit === 'lbs'`, pass `weightUnit` into `progressionEngine` suggestion labels, and format `PlateStrip` / plate modal weights in the active unit (`kg` or `lbs` plates).

#### M3. `useRestTimer` polls every 500ms indefinitely after rest ends, and 1Hz `clockTick` re-renders `LiveSessionScreen`
- **Location:** `src/features/training/hooks/useRestTimer.ts:37-50,67-68`, `src/features/training/screens/LiveSessionScreen.tsx:88-92,437-541`
- **Mechanism:**
  1. In `useRestTimer.ts:37-50`, the `useEffect` only skips scheduling `setInterval(..., 500)` when `restEndsAtMs == null && !restDoneAtMs`. Once a rest timer finishes and `restDoneAtMs` is set, the 500ms interval continues firing indefinitely until another rest starts or the session ends — long past the 5500ms `isJustFinished` window.
  2. In `LiveSessionScreen.tsx:88-92`, `clockTick` increments every 1000ms at the root screen level, re-rendering the entire list of `ExerciseSessionCard` and `SetRow` components every second (each re-evaluating `detectSetPrs`, `buildPriorExerciseBaseline`, and `suggestNextTarget`).
- **Recommendation:** Schedule a single timeout to clear `isJustFinished` after 5500ms instead of keeping a permanent 500ms interval alive when `restEndsAtMs == null`, and isolate the live elapsed timer into a leaf header component so `clockTick` does not re-render exercise cards.

#### M4. Analytics and progression helpers ignore `bodyweight_reps`/`assisted` load semantics, lack `!deleted` guards, and misdetect deloads
- **Location:** `src/features/training/services/trainingAnalytics.ts:48,78,95`, `src/features/training/screens/StrengthAnalyticsScreen.tsx:70,97-119`, `src/features/training/services/progressionEngine.ts:35-40,62-63`
- **Mechanism:**
  - `buildExerciseTrendPoints` (`trainingAnalytics.ts:95`) accumulates `volumeKg += w * r` instead of calling `calculateSetVolumeKg`, yielding `0` volume for `bodyweight_reps` exercises and mishandling `assisted` loads.
  - `StrengthAnalyticsScreen.tsx:97-119` runs `calculateE1rm(w, r, st.rpe)` across all exercises regardless of `exerciseType`, treating counterbalance weight on `assisted` movements as lifted load.
  - `buildWeeklyWorkoutBuckets`, `buildExerciseTrendPoints`, and `suggestNextTarget` do not defensively filter `!s.deleted`, relying on callers.
  - `progressionEngine.ts:62-63` triggers a deload recommendation whenever `noWeightGain && noRepGain` (`s0 <= s1 <= s2`), which can fire even if `s0.weightKg < s1.weightKg` (user already reduced weight) rather than requiring a stalled flat-load plateau.
- **Recommendation:** Use `calculateSetVolumeKg` in `buildExerciseTrendPoints`, exclude `assisted`/`bodyweight_reps`/`duration`/`distance_duration` from raw barbell e1RM rankings in `StrengthAnalyticsScreen` (and type `topExercises` without `any`), add defensive `.filter(s => !s.deleted)` inside analytics/progression helpers, and verify equal top-set load (`s0.weightKg === s1.weightKg && s1.weightKg === s2.weightKg`) before recommending a deload.

#### M5. `syncPendingCount` drifts upward on deduped/offline writes, and `trainingMetaFromFirestore` omits partial `settings` defaults
- **Location:** `src/features/training/context/TrainingContext.tsx:319,385,454`, `src/services/training/trainingSchemas.ts:164-173`
- **Mechanism:**
  - `TrainingContext.tsx:454` unconditionally increments `setSyncPendingCount(c => c + 1)` on every `queueAndSync` write even though `enqueueSyncOp` coalesces duplicate `(entity, id)` entries in the persistent queue. Across repeated offline edits, `syncPendingCount` drifts above actual queue length, and remains inflated whenever `syncWithCloud` catches an offline exception at line `319`.
  - `trainingMetaFromFirestore` (`trainingSchemas.ts:164-173`) and local meta hydration (`TrainingContext.tsx:385`) pass `settings` through without merging against `buildDefaultTrainingSettings(...)`, leaving newly introduced settings fields `undefined` if an older/partial Firestore document is synced.
- **Recommendation:** Derive `syncPendingCount` directly from the returned queue length of `enqueueSyncOp` / `flushTrainingSyncQueue`, and merge parsed `settings` with `buildDefaultTrainingSettings(...)` on both local hydration and `trainingMetaFromFirestore`.

#### M6. `ExerciseLibraryScreen` `FlatList` `getItemLayout` offset ignores `ListHeaderComponent` height
- **Location:** `src/features/training/screens/ExerciseLibraryScreen.tsx:312-316`
- **Mechanism:** `getItemLayout` returns `{ length: 84, offset: 84 * index, index }`, assuming index `0` begins at vertical offset `0`. However, `FlatList` renders `ListHeaderComponent` (search summary header plus optional `recentExercises` strip) above item `0`, creating an offset mismatch that skews scroll position calculation and window virtualization when headers/recent strips are visible.
- **Recommendation:** Remove `getItemLayout` when variable-height `ListHeaderComponent` content is present, or account accurately for measured header height / render the header outside `FlatList` if fixed item layout is kept.

#### M7. `SessionDetailScreen` edit mode uses `defaultValue` inputs and omits `durationSec`/`distanceKm` editing
- **Location:** `src/features/training/screens/SessionDetailScreen.tsx:194-196,251,260`
- **Mechanism:** In edit mode, `TextInput` fields at lines `251` and `260` use `defaultValue` instead of controlled `value`, so programmatic state resets to `exDraft` are not reflected unless keys change. Additionally, set editing only exposes weight and reps fields, making it impossible to edit `durationSec` / `distanceKm` on cardio/isometric sets and dropping `assisted` load clarity.
- **Recommendation:** Switch edit inputs to controlled `value` props and render type-appropriate fields (`durationSec`, `distanceKm`, `weightKg`/`reps`) based on `exercise.type`.

---

### Low

#### L1. `RiaWorkoutCardView` loses `'started'` and `'savedRoutine'` button states across tab navigation
- **Location:** `src/features/ria/cards/RiaWorkoutCardView.tsx:26-29`
- **Mechanism:** `handleStart` and `handleSaveRoutine` track status solely in component-local `useState` (`started`, `savedRoutine`) rather than persisting a card state transition into chat message history (unlike meal/water cards). Leaving the Nomzo tab and returning resets the card to `'Start now'` / `'Save Routine'` and permits duplicate routine saves on repeat taps.
- **Recommendation:** Persist workout card state transitions (`started` / `saved`) on the message card payload in chat history (or derive `"Saved"` by checking existing routines).

#### L2. Initializers in `StartWorkoutSheet` (`pastDate`) and `TrainingToolsScreen` (`weightStr`) can go stale
- **Location:** `src/features/training/modals/StartWorkoutSheet.tsx:120`, `src/features/training/screens/TrainingToolsScreen.tsx:51`
- **Mechanism:** `StartWorkoutSheet` initializes `pastDate` via `useState(todayStr)` once on mount and does not refresh it when `visible` becomes `true` after midnight rollover. `TrainingToolsScreen` initializes `weightStr` from `weightUnit` on mount, so if settings hydrate asynchronously afterwards, the default placeholder value (`'80'` vs `'185'`) lags behind `weightUnit`.
- **Recommendation:** Reset `pastDate` to current `todayStr` in a `useEffect` when `visible` transitions to `true`, and sync default `weightStr` if untouched when `weightUnit` changes.

#### L3. `exerciseArtExtra.ts` Metro bundling behavior and single `: any` annotation
- **Location:** `src/features/training/data/exerciseArtExtra.ts`, `src/features/training/data/exerciseCatalog.ts`, `src/features/training/screens/StrengthAnalyticsScreen.tsx:70`
- **Mechanism:** Dynamic `import('./exerciseArtExtra')` successfully defers JS module evaluation and SVG frame object allocation until a user views one of the 182 non-core exercises. However, standard Metro configurations still bundle `import()` targets inside the main JS bundle unless RAM bundles or async bundle splitting are configured, so JS bundle file size on disk still includes the extra artwork data. Separately, `StrengthAnalyticsScreen.tsx:70` contains the sole `: any` type annotation (`Record<string, any>`) in `src/features/training/**`.
- **Recommendation:** Document the Metro lazy-evaluation vs bundle-size tradeoff accurately (or configure RAM/split chunks if APK bundle size reduction is required), and replace `Record<string, any>` at `StrengthAnalyticsScreen.tsx:70` with an explicit typed interface.

---

## 3. Category-by-Category Audit Notes

### 3.1 Code Quality & Architecture
- **Verified Strengths:**
  - `npx tsc --noEmit` completes with **0 errors**.
  - Scan across `src/features/training/**/*.{ts,tsx}` and `src/services/training/*.ts` found **zero** occurrences of `as any`, `@ts-ignore`, or `@ts-expect-error`, and only **1** `: any` (`StrengthAnalyticsScreen.tsx:70`).
  - Clean separation between domain math (`src/services/domain/trainingMath.ts`), session draft engine (`TrainingSessionContext.tsx`), persistent library/sync (`TrainingContext.tsx`), and Firestore serialization (`trainingSchemas.ts`).
- **Gaps:** C1 (`WorkoutCompleteScreen` hook ordering), H1 (`OverlayHost` prop forwarding), M3 (rest timer polling / 1Hz re-renders), M7 (`SessionDetailScreen` edit inputs), L2, L3.

### 3.2 Security & Data Integrity
- **Verified Strengths:**
  - `firestore.rules` defines 1:1 `isOwner(userId)` rules and document validators (`isValidWorkoutSessionDoc`, `isValidRoutineDoc`, `isValidCustomExerciseDoc`, `isValidGymProfileDoc`, `isValidTrainingMetaDoc`) covering all 5 subcollections in `TRAINING_COLLECTIONS`.
  - Guest and demo accounts (`id: 'demo_user_1'`, `isGuest: true` in `authAdapter.ts`) are strictly gated from cloud sync by `canSync` / `isSyncableUid` (`src/services/sync/canSync.ts`).
  - `syncBarrier` (`isTrainingSyncBlocked` / `beginTrainingSync` / `pauseTrainingSync` / `resumeTrainingSync`) prevents in-flight cloud pulls/flushes from writing back to AsyncStorage after sign-out or account deletion begins.
  - `eraseUserLocalData` and `eraseDeviceSessionMirrors` (`src/services/storage/accountErasure.ts`) clear all `TrainingScopedBases` (`trainingKeys.ts`) and active workout drafts/mirrors (`logoutKeys`), and `HealthContext.deleteAccount` purges all 5 training Firestore subcollections alongside core logs.
  - `sanitizeForFirestore` strips `undefined` recursively before Firestore writes; zero PII is stored inside training entities.
- **Gaps:** H2 (`durationSec <= 86400` and `name.size() <= 150` client clamping missing, causing stuck sync queue items) and M5 (`syncPendingCount` drift / partial settings fallback).

### 3.3 Performance & Mobile UX
- **Verified Strengths:**
  - `KeepAwakeGuard` in `LiveSessionLayer.tsx:46` is tightly scoped: `useKeepAwake('calorify-live-workout')` mounts **only** when `isExpanded && draft && settings.keepScreenOn` is true.
  - `ExerciseArt.tsx` respects `useMotionPreference()` (`src/hooks/useMotionPreference.ts`, which defaults conservatively to `true` until `AccessibilityInfo.isReduceMotionEnabled()` resolves) and passes `animated={false}` in `ExerciseRow.tsx:39` so library scrolling renders single static SVG frames.
  - `ExerciseArt` asynchronously loads frames for the 182 non-core exercises via `loadExerciseArtFramesAsync` (`import('./exerciseArtExtra')`) without blocking initial render of the 120 core exercises.
- **Gaps:** H3 (`ActiveWorkoutPill` z-index covering overlays + raw `BackHandler` stack conflict), H4 (`HydratedTrainingApp` `null` flash), M3 (permanent 500ms rest interval + 1Hz `LiveSessionScreen` tree re-renders), M6 (`FlatList` `getItemLayout` offset ignoring `ListHeaderComponent`), L3 (Metro single-bundle packaging nuance).

### 3.4 Business Logic & Domain Invariants
- **Verified Strengths:**
  - **Option B Navigation & Accent:** `BottomNavBar` remains untouched (Today, Nomzo, Scan FAB, Insights, Profile); Training uses Indigo `#4F46E5` (`Colors.training`).
  - **Rest Defaults & 4-Level Precedence:** Verified in `trainingMath.ts:22-23,152-173` and `exerciseCatalog.ts:213` — 120s compound / 90s isolation defaults, with exact override cascade: `set > routine > exercise override > catalog/global default`.
  - **Refined Option C2 Calorie Math:** `trainingMath.ts` computes net MET expenditure `(grossMet - 1.0) * bodyWeightKg * shareHours * 0.85` (2024 Compendium METs), disables add-back by default for `moderate`+ activity levels (`isWorkoutAddBackDefaultOn`, `lines 296-299`), and deducts Health Connect step overlap (`computeStepOverlapKcal`, clamped `countedKcal >= 0`) so workouts never double-count steps.
  - **Health Connect Scope:** `app.json:29` declares solely `android.permission.health.READ_STEPS`, and `src/features/health/healthConnect.ts` reads only `'Steps'` records/aggregates (step-derived estimation only, never claiming measured calorimetry).
  - **PR Detection & Bodyweight Integrity:** `prDetector.ts` handles `weight`, `e1rm`, `volume`, `rep_ladder`, and `bw_reps`; `ExerciseDetailScreen.tsx` preserves historical session `bodyWeightKg` when present rather than fabricating/mutating legacy records.
  - **Catalog & Licensing:** `exerciseCatalog.ts` serves 302 curated Workout Generator entries (120 core + 182 extra) with complete CC BY-SA 4.0 attribution (`exerciseManifest.ts`, `ExerciseLicencesScreen.tsx`) and MIT Body Map attribution.
- **Gaps:** M2 (`lbs` increment and `"kg"` label inconsistencies), M4 (`bodyweight_reps`/`assisted` volume & e1RM handling in analytics, `!deleted` defensive filtering, deload plateau condition), M7 (editing `duration`/`distance` sets in session history).

### 3.5 Calorify Ecosystem Integration
- **Verified Strengths:**
  - **Today & Insights:** `TrainingTodayCard` integrates cleanly into Today; `AnalyticsScreen` renders strength summary & muscle heatmap cards (deep-link target routing impacted by H1).
  - **Achievements & Movement:** `achievementRules.ts` evaluates training streaks/milestones (`achievementRules.training.test.ts` passes); `MovementTrackerCard.tsx` respects step-only attribution alongside workout step-overlap exclusion.
  - **Nomzo / Ria AI Integration:** `NutritionContextBuilder` passes training context safely and `propose_workout` renders interactive workout proposal cards (`cardBuilders.proposeWorkout.test.ts` and `NutritionContextBuilder.training.test.ts` pass).
- **Gaps:** H1 (`OverlayHost` `initialScreen`), H3 (`ActiveWorkoutPill` overlay layering + `BackHandler`), H4 (`HydratedTrainingApp` auth transition unmount), M1 (missing `RemindersScreen` UI for `settings.workout`), L1 (`RiaWorkoutCardView` local state persistence).

---

## 4. Post-Fix Re-Review Verification (2026-12-07)

### 4.1 Updated Executive Verdict

**Verdict: Pass with Minor Follow-ups — 0 Critical / 0 High Blocking Issues Remaining**

Independent re-inspection of all modified production files confirms that the Critical crash risk (`C1`), all major High blockers (`H1`, `H3`, `H4`, and the primary `H2` session/routine/custom-exercise clamping + queue-unblocking paths), and the majority of Medium/Low items are resolved.

- **Verification Checks:** `npx tsc --noEmit` passed with **0 errors**; **39 Jest test suites (135 tests)** covering `src/features/training`, `src/services/training`, `OverlayHost.test.tsx`, and `trainingHubOverlay.test.tsx` passed cleanly. Production TypeScript scan across `src/features/training/**/*.{ts,tsx}` and `src/services/training/*.ts` confirmed **0** occurrences of `: any`, `as any`, `@ts-ignore`, or `@ts-expect-error`.
- **Remaining Findings Summary:** **12 Fixed**, **3 Partially Fixed** (`H2`, `M2`, `L1`), **0 Still Open**, **0 New Critical/High Bugs Introduced**.
  - **Residual `H2` (Low):** `GymProfileEditorScreen.tsx:108,152` and `trainingSchemas.ts:12,149` clamp `GymProfile.name` to `150` characters while `firestore.rules:221` enforces `data.name.size() <= 120`. Because `flushTrainingSyncQueue` now drops `permission-denied` items (`trainingSync.ts:177-185`), a 121–150 char gym profile name will silently drop from cloud sync instead of jamming the queue.
  - **Residual `M2` (Medium):** `TrainingSessionContext.tsx:1348-1365` computes `suggestedTargets` without passing `weightUnit` or converting `settings.weightStepLb`, and `LiveSessionScreen.tsx:444` passes `progressionHint={suggestedTargets?.[activeEx.uid]}` to `ExerciseSessionCard.tsx:125` (short-circuiting `ExerciseSessionCard`'s local `suggestNextTarget(..., weightUnit)` fallback). Consequently, `lbs` users with logged history still receive `kg` progression banners. Additionally, `TrainingToolsScreen.tsx:209` omits `weightUnit={weightUnit}` on `<PlateStrip />`.
  - **Residual `L1` (Low):** `RiaWorkoutCardView.tsx:26-32` now persists routine-saved state by checking `training.routines`, preventing duplicate routine saves; however, `started` (`line 23`) remains component-local state and resets across tab switches.

### 4.2 Status Table (All 15 Original Findings)

| ID | Orig. Sev | Status | Verification Evidence & Residual Notes |
|---|---|---|---|
| **C1** | Critical | **Fixed** | `WorkoutCompleteScreen.tsx:53-86` places `exerciseLookup`, `musclesWorked`, and `heatTiers` `useMemo` hooks unconditionally above `if (!completedSummary \|\| !session) return null;` (`line 86`). |
| **H1** | High | **Fixed** | `OverlayHost.tsx:111-117` forwards `initialScreen` to `TrainingHubScreen`; `TrainingHubScreen.tsx:73-85` validates and seeds `stack` with `initialRoute`; `OverlayContext.tsx:82-89` keeps `activeModal` populated until `finishDismiss`. |
| **H2** | High | **Partially Fixed** | **Fixed for Sessions/Routines/CustomExercises & Queue:** `TrainingSessionContext.tsx:1218,1249`, `RoutineEditorScreen.tsx:140,164`, `SessionDetailScreen.tsx:142,253`, `CustomExerciseScreen.tsx:54,106`, `trainingSchemas.ts:39,43,86,111`, and `trainingSync.ts:177-185` clamp `durationSec <= 86400` and `name <= 150` and drop non-retryable `permission-denied`/`invalid-argument` ops. **Residual (Low):** `GymProfileEditorScreen.tsx:108,152` & `trainingSchemas.ts:12,149` clamp gym names to `150`, violating `firestore.rules:221` (`<= 120`). |
| **H3** | High | **Fixed** | `App.tsx:527` passes `hidden={activeModal !== null}` to `ActiveWorkoutPill`. `TrainingHubScreen.tsx:108-111` and `LiveSessionLayer.tsx:27-37` both use `useBackHandler` from `OverlayContext` so `BottomSheet` (`BottomSheet.tsx:35-38`) intercepts Android Back first. |
| **H4** | High | **Fixed** | `App.tsx:554-572` removes `key={trainingScope}` and renders `HydratedTrainingApp` without returning `null`. `TrainingContext.tsx:165-166,350-438,705-727` handles `uid` transitions internally and gates `visible*` collections on `isHydrated`. |
| **M1** | Medium | **Fixed** | `RemindersScreen.tsx:38,51-54,115,186,213-216,231-232,249,253,451-472` exposes the Training `Workout reminder` switch and `Workout time` picker bound to `settings.workout`. |
| **M2** | Medium | **Partially Fixed** | **Fixed:** `LiveSessionScreen.tsx:246-250,689-695,869-890` uses `settings.weightStepLb` and `weightUnit` in keypad, `SetRow`, and plate modal; `PlateStrip.tsx:34,47` and `progressionEngine.ts:21,36-37` support `weightUnit`. **Residual (Medium):** `TrainingSessionContext.tsx:1348-1365` calls `suggestNextTarget` without `weightUnit` or `weightStepLb` conversion and overrides `ExerciseSessionCard.tsx:125` via `progressionHint`; `TrainingToolsScreen.tsx:209` omits `weightUnit={weightUnit}` on `<PlateStrip />`. |
| **M3** | Medium | **Fixed** | `useRestTimer.ts:37-45` uses a single `setTimeout` for the 5500ms `isJustFinished` window with no ongoing interval when `restEndsAtMs == null`. `LiveSessionScreen.tsx:303-307,1000-1024` isolates the 1Hz timer inside leaf `LiveClockBadge`. |
| **M4** | Medium | **Fixed** | `trainingAnalytics.ts:49,81,100` filters `!s.deleted` and uses `calculateSetVolumeKg`. `StrengthAnalyticsScreen.tsx:70-76,98-122` replaces `: any` with typed map and restricts e1RM leaderboard to `weight_reps` and weighted `bodyweight_reps`. `progressionEngine.ts:40,67-69` filters `!s.deleted` and requires `maxW(s0) === maxW(s1) && maxW(s1) === maxW(s2)` for deloads. |
| **M5** | Medium | **Fixed** | `TrainingContext.tsx:315-328,400,425,464-474` derives `syncPendingCount` from coalesced `enqueueSyncOp` length and reconciles from storage in `syncWithCloud`, and merges `defaultSettings` with `locMeta.settings`. `trainingSchemas.ts:15-28,193` merges `DEFAULT_TRAINING_SETTINGS` in `trainingMetaFromFirestore`. |
| **M6** | Medium | **Fixed** | `ExerciseLibraryScreen.tsx:305-349` removes `getItemLayout` from `FlatList`, eliminating the offset mismatch with variable-height `ListHeaderComponent`. |
| **M7** | Medium | **Fixed** | `SessionDetailScreen.tsx:251-346` switches all edit `TextInput`s to controlled `value` props (`rawInputs`/draft state) and renders type-specific edit fields for `duration` (`durationSec`), `distance_duration` (`distanceKm` + `durationSec`), and `assisted`. |
| **L1** | Low | **Partially Fixed** | **Fixed:** `RiaWorkoutCardView.tsx:26-32` derives `isRoutineSaved` from `training.routines` to persist `"Saved"` state and prevent duplicate saves. **Residual (Low):** `started` (`line 23`) remains local `useState` and resets to `"Start now"` across tab switches. |
| **L2** | Low | **Fixed** | `StartWorkoutSheet.tsx:124-128` resets `pastDate` via `useEffect` on `visible`. `TrainingToolsScreen.tsx:51-58` tracks `weightDirty` and updates `weightStr` when `weightUnit` hydrates/changes while untouched. |
| **L3** | Low | **Fixed** | `StrengthAnalyticsScreen.tsx:70` is explicitly typed (`0` `: any` annotations remain in production training/service code). `exerciseCatalog.ts:250-272` preserves lazy evaluation of `exerciseArtExtra` (Metro single-bundle packaging nuance documented in Section 2/3). |

### 4.3 Residual Non-Blocking Observations (No New Critical/High Bugs)
1. **Unkeyed `uid` Transition 1-Tick Meta State (`TrainingContext.tsx:361-375,738-741`):** On `uid` switch, `stateRef.current` resets synchronously and `visibleSessions`/`visibleRoutines`/`visibleCustomExercises`/`visibleGyms` immediately return `[]` while `!isHydrated`, but `setMeta(emptyMeta)` / `setGymProfiles(emptyGyms)` wait for the async `Promise.all` resolution (`lines 423-424`). Non-critical because `isHydrated` is `false` during that microtask/read and sync/reconciliation are gated.
2. **View-Mode Formatting for Cardio/Time Sets (`SessionDetailScreen.tsx:355-357`):** While edit mode (`M7`) now cleanly handles `duration` and `distance_duration`, read-only view mode still formats `duration` and `distance_duration` using the fallback `BW × <sec> sec` string and omits `distanceKm`.
3. **`ExerciseProgressScreen.tsx:33` Call Args:** Calls `buildExerciseTrendPoints(exerciseId, activeSessions, Number(monthsStr))` without passing `userGoals.currentWeightKg` or `def?.bwFactor`; its chart only reads `bestE1rmKg` and `bestWeightKg` (unaffected), though `volumeKg` on returned points uses default `70 kg` / `0.65`.

---

## 5. Final Verification & Residual Closure (2026-12-07)

All three residual items from Section 4 plus three `react-hooks/purity` ESLint findings discovered during final gating have been resolved and verified:

- **`H2` Residual (Closed):** `GymProfileEditorScreen.tsx` and `trainingSchemas.ts` now clamp `GymProfile.name` to `120` chars (`slice(0, 120)`, `maxLength={120}`), matching `firestore.rules:221`.
- **`M2` Residual (Closed):** `TrainingSessionContext.tsx` now forwards `weightUnit` and `weightStepLb` into `suggestedTargets`, and `LiveSessionScreen.tsx` respects per-exercise `machineStep` before falling back to `suggestedTargets`; `TrainingToolsScreen.tsx` passes `weightUnit` to `<PlateStrip />`.
- **`L1` Residual (Closed):** `RiaWorkoutCardView.tsx` derives `isStarted` from active `session` in `useOptionalTrainingSession()` alongside `isRoutineSaved` from live `training.routines`.
- **ESLint Purity Fixes (Closed):** Extracted `createRoutineCopy` to module scope (removing a stray duplicated `handleDuplicate` inside `.map(...)`) in `RoutinesProgramsScreen.tsx`, and replaced impure render-time `Date.now()` calls inside `useMemo` in `MuscleHeatmapScreen.tsx` and `TrainingDashboardScreen.tsx`.
- **Final Release-Gate Checks (Post-Final-Edit):**
  - `npx tsc --noEmit`: **0 errors**
  - `npx jest --runInBand --detectOpenHandles`: **218 / 218 suites passed**, **1,417 / 1,417 tests passed**, **1 / 1 snapshot passed**, **0 open handles**
  - `npx eslint` (all training & modified files): **0 errors** (`149` pre-existing warnings only)
  - `npx prettier --check` (handwritten training & modified files): **clean**
  - `npx expo export --platform android`: **exited 0** (`1,813` modules bundled to `dist/_expo/static/js/android/index-54bcbf259f38aaae083c3f37c335d5b8.hbc`, `21MB`)
