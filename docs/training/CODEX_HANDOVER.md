# Calorify / Nomzo Training Module — Handover & Current State

> **Last updated:** 2026-12-07 (Stage 6 M1–M12, Code Review, Integrity QA & Sequential Release-Gate Verification Complete)  
> **Handover status:** All **96 / 96 approved features** (Milestones **M1–M12**) are implemented in `feature/training-module`. Independent Code Review (`CODE_REVIEW.md`) and QA (`INTEGRITY_TEST_REPORT.md`) closures plus final sequential verification (`tsc` -> full `jest` 218/218 suites / 1,417/1,417 tests -> `eslint` 0 errors -> `prettier` clean -> `npx expo export --platform android` 0 errors) have passed. Ready for owner review, physical-device QA, and Firestore rules deployment.  
> **IMPORTANT GIT CONSTRAINT:** Do NOT commit, push, merge, deploy Firestore rules, or publish without explicit user authorization.

---

### Historical Handover Notes (Archived)
> **Previous release blockers (resolved in automated suite 2026-12-06):** Logout/account-erasure `syncBarrier` integration (`isTrainingSyncBlocked` + `beginTrainingSync` across `TrainingContext`, `TrainingSessionContext`, `trainingSync`, `HealthContext`), per-uid queue/storage serialization, `firestore.rules` 1:1 field parity, and timer cleanup resolving Jest open-handle warnings (`0 open handles`). Physical two-device Firestore QA and `firestore.rules` deployment remain pre-beta deployment checks.

---

## 1. Project Objective & Approved Requirements

Expand **Calorify / Nomzo** (`D:\Code\Naveen\Personal\Health`, React Native + Expo SDK 57 + TypeScript) from a nutrition tracker into a comprehensive lifestyle app with an offline-first, cloud-synced **Gym & Training** module modeled functionally on GymMane (Flutter) **without copying GPL code or unattributed ExerciseDB/unknown art**.

### Owner-Locked Decisions (2026-12-06)
1. **Navigation — Option B:**
   - Preserve existing `BottomNavBar` (`Today · Nomzo · [Scan FAB] · Insights · Profile`) untouched. Do **not** add a Training bottom tab or move Profile.
   - `TodayScreen` hosts a **Gym & Training card** opening `TrainingHubScreen` via `OverlayHost` `SlideInSubScreen` (`ActiveModal: 'trainingHub'`).
   - `TrainingHubScreen` owns internal route navigation (`Overview · Routines · Exercises · History · Progress · Tools · Settings`) + Android hardware Back walking cleanly back to `dashboard` -> `TodayScreen`.
   - Active workouts minimize to floating `ActiveWorkoutPill` and expand via full-screen `LiveSessionLayer`, surviving tab switches and Food Vision modals without interrupting the workout.
2. **Training Accent Colour:** Indigo **`#4F46E5`** (`Colors.training`, `trainingLight: '#EEF2FF'`, `trainingTrack: '#E0E7FF'`, `trainingBorder: '#C7D2FE'`, `trainingDark: '#3730A3'`).
3. **Exercise Assets & Licences:**
   - Workout Guide (**CC BY-SA 4.0**) SVG frames: `120` bundled core + `182` lazy extra (`302` total, `5.57 MB` gzip <= `6 MB` APK budget), compiled from `D:\Code\Naveen\Personal\_reference\bryllim_workout-guide`.
   - MIT `react-native-body-highlighter` male/female front/back SVG paths (`src/features/training/data/bodyMapPaths.ts`).
   - Original step-by-step instructions & cues authored in `curatedExercises.ts` / `exerciseCatalog.ts` (zero `free-exercise-db` or GymMane GPL text).
   - Root `THIRD_PARTY_NOTICES.md` + in-app `ExerciseLicencesScreen` reachable from Profile and Training Settings.
4. **Rest Timer:** Default **120 s compound / 90 s isolation**, customizable globally, per exercise override, per routine exercise, and mid-workout (`-15s/+15s`, `RestSheet`), driven strictly by wall-clock timestamps (`restEndsAtMs`) + `AppState` resume + `calori_rest_${sessionId}` notifications (`RestNotificationService`).
5. **Calorie Model — Refined Option C2:**
   - Preserve `plan.ts` TDEE multipliers (`1.2`–`1.725`).
   - Net Compendium expenditure (`MET - 1.0`) × duration hours × `0.85` duty factor, minus overlapping **Health Connect step-window estimates (`READ_STEPS` only, never claim direct calorimetry!)**.
   - Configurable `addWorkoutKcalToBudget` setting defaulting **`false` (Off)** for `moderate`+ TDEE multipliers and **`true` (On)** for `sedentary`/`light`.
   - Align `extractLogNutrition` (`nutritionAnalytics.ts`) with `dayBurnKcal` (`stepMetrics.ts`).
6. **Dependencies & Scope:**
   - Approved `expo-keep-awake` (SDK 57 compatible, active **only** while `LiveSessionLayer` is expanded and `settings.keepScreenOn` is true).
   - **96 in-scope features** (`87 IMP + 9 IMPR`) with **zero extra v1 Pro paywalls** (architecture remains extensible).
7. **Git Branching:** All work lives on dedicated branch **`feature/training-module`** cut from `refactor/untangle` (`5a4d4e1`), leaving Nomzo `1.0.1` unaffected.

---

## 2. Important Documentation & Prototype Paths

- Master rules & workflow: [CLAUDE.md](file:///D:/Code/Naveen/Personal/Health/CLAUDE.md), [AGENTS.md](file:///D:/Code/Naveen/Personal/Health/AGENTS.md), [MEMORY.md](file:///D:/Code/Naveen/Personal/Health/MEMORY.md), [ARCHITECTURE.md](file:///D:/Code/Naveen/Personal/Health/ARCHITECTURE.md), [DESIGN.md](file:///D:/Code/Naveen/Personal/Health/DESIGN.md)
- Training tracker & plans:
  - [STATUS.md](file:///D:/Code/Naveen/Personal/Health/docs/training/STATUS.md)
  - [02-feature-inventory.md](file:///D:/Code/Naveen/Personal/Health/docs/training/02-feature-inventory.md)
  - [07-navigation-flow.md](file:///D:/Code/Naveen/Personal/Health/docs/training/07-navigation-flow.md)
  - [08-design-specification.md](file:///D:/Code/Naveen/Personal/Health/docs/training/08-design-specification.md)
  - [11-technical-architecture.md](file:///D:/Code/Naveen/Personal/Health/docs/training/11-technical-architecture.md)
  - [12-data-models.md](file:///D:/Code/Naveen/Personal/Health/docs/training/12-data-models.md)
  - [13-storage-and-sync.md](file:///D:/Code/Naveen/Personal/Health/docs/training/13-storage-and-sync.md)
  - [14-implementation-plan.md](file:///D:/Code/Naveen/Personal/Health/docs/training/14-implementation-plan.md)
  - [15-testing-strategy.md](file:///D:/Code/Naveen/Personal/Health/docs/training/15-testing-strategy.md)
- Finalized Option B interactive HTML prototype:
  - [index.html](file:///D:/Code/Naveen/Personal/Health/docs/training/prototype/index.html)
  - [BUILD_SPEC.md](file:///D:/Code/Naveen/Personal/Health/docs/training/prototype/BUILD_SPEC.md)
- Reference repositories (read-only inspiration; NO GPL copying): `D:\Code\Naveen\Personal\_reference\`

---

## 3. Current Architecture & Key Technical Patterns

- **Providers (M12 connects to root `App.tsx`):**
  `SafeAreaProvider` -> `KeyboardProvider` -> `HealthProvider` -> `TrainingProvider` -> `TrainingSessionProvider` -> `OverlayProvider` -> `MainApp` (renders `BottomNavBar`, `OverlayHost`, `ActiveWorkoutPill`, `LiveSessionLayer`).
- **Storage Isolation (`src/services/storage/keys.ts` & `src/services/training/trainingKeys.ts`):**
  - Scoped keys per uid (`sessions`, `routines`, `customExercises`, `gymProfiles`, `meta`, `syncQueue`, `liveDraft`) cleaned up via `logoutKeys(uid)` and purged in `HealthContext` account deletion.
- **Firestore Cloud Sync (`firestore.rules`, `trainingSchemas.ts`, `trainingSync.ts`):**
  - 5 user subcollections (`workoutSessions`, `routines`, `customExercises`, `gymProfiles`, `trainingMeta`) with strict `hasOnly(...)` field parity between `firestore.rules` and `trainingSchemas.ts`, LWW conflict resolution, and `canSync(user)` guarding guest/`demo_` accounts (0 Firestore calls).
- **Important Repo/Jest Quirks Discovered (Do Not Repeat These Mistakes):**
  1. **Direct common UI imports:** Inside `src/features/training/`, import `@/components/common/{Button,Chip,EmptyState,SegmentedControl,Stepper,BottomSheet}` directly instead of `@/components` barrel because `@/components/index.ts` pulls in `AnimatedSvgRing.tsx` (`Animated.createAnimatedComponent(Circle)` breaks Jest tests unless mocked).
  2. **Theme token names:** Use `Colors.textPrimary`, `Colors.card`, `Colors.surfaceContainer`, `Colors.onPrimary`, `Button variant="training"`, `Chip tone="training" selected={...}`, `Stepper format={...}`, `EmptyState body={...} actions={...}`.
  3. **Utils & Context:** `toDateString()` from `@/utils/dateUtils` (not `@/utils/date`); `haptics.impactLight()` / `haptics.impactMedium()` / `haptics.selection()`; `currentUser && !currentUser.isGuest ? currentUser.id : 'guest'`; `dailyLogs[date]?.stepEntries`; `upsertTrainingActivity` requires `loggedAt`.
  4. **RTL 14 async rules:** Always `await render(...)`, `await renderHook(...)`, `await rerender(...)`, `await fireEvent...`, `await act(async () => ...)`.
  5. **ESLint CLI on Windows sandbox:** Use `npx eslint ...` directly inside the sandbox (avoid `expo lint`, which fails with `EPERM` writing `~/.expo/state.json` inside sandbox).
  6. **Generated assets:** Keep `tsconfig.json` `"exclude": ["docs"]`. Catalog IDs use WG slugs (`bench-press`, `squat`, `deadlift`, `incline-dumbbell-press`, etc.).

---

## 4. Milestone Status & Implemented Features

| Milestone | Scope | Status |
|---|---|---|
| **M1** | Indigo theme tokens (`colors.ts`), `training.types.ts`, storage keys & `logoutKeys`, `src/components/common/` UI kit, Option B `OverlayHost` `'trainingHub'` + shell | **DONE & Verified** |
| **M2** | `compileExerciseArt.js` (`302` WG SVGs, `5.57 MB` gzip <= `6 MB`), `exerciseCatalog.ts`, `curatedExercises.ts`, `exerciseSearch.ts`, `ExerciseArt.tsx`, `THIRD_PARTY_NOTICES.md`, `ExerciseLicencesScreen.tsx` | **DONE & Verified** |
| **M3** | Pure domain math (`trainingMath.ts` Epley+RTS e1RM, 4-level rest resolution, Net MET + C2 overlap), `prDetector.ts` (4 PR kinds), `progressionEngine.ts` (double, linear 5x5, stall -10% deload, RPE >= 9.5 hold), `plateCalculator.ts`, `warmupCalculator.ts`, `muscleAnalytics.ts`, `trainingAnalytics.ts` | **DONE & Verified** |
| **M4** | `firestore.rules` (5 subcollections + `hasOnly`), `trainingSchemas.ts`, `trainingSync.ts`, `logMutations.ts` (`upsertTrainingActivity`/`removeTrainingActivity`), `nutritionAnalytics.ts` (`dayBurnKcal`), `HealthContext` purge + log methods, `programTemplates.ts` (6 splits), `TrainingContext.tsx` | **DONE & Verified** |
| **M5–M6** | `compileBodyMap.js` + `bodyMapPaths.ts` (MIT), `BodyMap.tsx`, `ExerciseRow.tsx`, `ExerciseLibraryScreen.tsx`, `ExerciseDetailScreen.tsx`, `CustomExerciseScreen.tsx`, `BodyMapExplorerScreen.tsx`, `MuscleHeatmapScreen.tsx` | **DONE & Verified** |
| **M7–M8** | `supersetHelpers.ts`, `useRestTimer.ts` (`AppState` clock sync), `TrainingSessionContext.tsx` (+6h crash recovery, pause, backdated workouts, swap, reorder, duplicate/delete Undo, supersets), `restNotifications.ts` (`calori_rest_` prefix excluded from `isReminderId`), `NumericKeypadSheet.tsx`, `PlateStrip.tsx`, `SetRow.tsx`, `RestDock.tsx`/`RestSheet.tsx`, `KcalExplainerSheet.tsx`, `ExerciseStrip.tsx`, `ExerciseSessionCard.tsx`, `ActiveWorkoutPill.tsx`, `LiveSessionLayer.tsx` (`expo-keep-awake`), `StartWorkoutSheet.tsx`, `LiveSessionScreen.tsx`, `WorkoutCompleteScreen.tsx` | **DONE & Verified** |
| **M9** | `RoutineCard.tsx`, `ProgramCard.tsx`, `RoutinesProgramsScreen.tsx`, `RoutineEditorScreen.tsx`, `ProgramDetailScreen.tsx` (Weekday & Rotation scheduler) | **DONE & Verified** |
| **M10** | `MonthCalendar.tsx`, `TrainingDashboardScreen.tsx`, `WorkoutHistoryScreen.tsx`, `SessionDetailScreen.tsx` (edit + recalc + Repeat), `StrengthAnalyticsScreen.tsx` (`4W`–`1Y` + goal line), `ExerciseProgressScreen.tsx`, `TrainingToolsScreen.tsx` (2×2 mode grid, unit-aware 1RM/Plates/Warm-up/RPE), top-nav `TrainingHubScreen.tsx` | **DONE & Verified** |
| **M11** | `TrainingSettingsScreen.tsx` (120s/90s defaults, Option C2 toggle, RPE/RIR, unit-aware weight step, muscle set target, weekly goal, keep awake), `GymProfilesScreen.tsx`, `GymProfileEditorScreen.tsx` (custom bars, dumbbells, machine increments), `ProfileScreen.tsx` `'trainingSettings'` row | **DONE & Verified** |
| **M12** | Ecosystem wiring (`TrainingTodayCard` under `Body & activity` on `TodayScreen`, root providers + `ActiveWorkoutPill` + `LiveSessionLayer` + `'training'` notification route + `scheduledTrainingWeekdays` in `App.tsx`, `AnalyticsScreen` summary with mini bars/BodyMap/under-trained/PRs, `MovementTrackerCard` Strength handoff, Nomzo AI `<training_context>` with PRs/plan + `propose_workout` card + `RiaWorkoutCardView`, gamification strength achievements) | **DONE & Verified (Full Suite)** |

---

## 5. Created & Modified Files (Verified via `git status --short`)

### Modified Files
- `firestore.rules`, `package.json` (`expo-keep-awake`), `package-lock.json`, `tsconfig.json`
- `src/theme/colors.ts`, `src/components/index.ts`, `src/services/storage/keys.ts`
- `src/context/HealthContext.tsx`, `src/context/logs/types.ts`, `src/services/logs/logMutations.ts`
- `src/features/nutrition/services/nutritionAnalytics.ts`
- `src/navigation/OverlayHost.tsx`, `src/navigation/types.ts`, `src/navigation/__tests__/OverlayHost.test.tsx`
- `src/screens/main/ProfileScreen.tsx`
- `src/services/notifications/{channels,defaults,registry,routing,settingsNormalizer,types}.ts`, `src/services/notifications/engine/planner.ts`, `src/services/notifications/__tests__/{registry,routing,settingsNormalizer}.test.ts`

### Created Files
- `THIRD_PARTY_NOTICES.md`, `scripts/{compileBodyMap,compileExerciseArt}.js`, `docs/training/*`
- `src/components/common/{BottomSheet,Button,Chip,EmptyState,SegmentedControl,Skeleton,Stepper}.tsx`
- `src/services/domain/trainingMath.ts`, `src/services/domain/__tests__/trainingMath.test.ts`
- `src/services/logs/__tests__/logMutations.training.test.ts`
- `src/services/training/{restNotifications,trainingKeys,trainingSchemas,trainingSync}.ts` (+ `__tests__/{trainingKeys,trainingSchemas,trainingSync}.test.ts`)
- `src/navigation/__tests__/trainingHubOverlay.test.tsx`
- `src/features/training/index.ts`, `types/training.types.ts`, `hooks/{useRestTimer,useTraining,useTrainingSession}.ts`
- `src/features/training/context/{TrainingContext,TrainingSessionContext}.tsx`
- `src/features/training/data/{bodyMapPaths,curatedExercises,exerciseArtCore,exerciseArtExtra,exerciseCatalog,exerciseManifest,programTemplates}.ts`
- `src/features/training/services/{exerciseSearch,muscleAnalytics,plateCalculator,prDetector,progressionEngine,supersetHelpers,trainingAnalytics,warmupCalculator}.ts` + tests
- `src/features/training/components/{ActiveWorkoutPill,BodyMap,ExerciseArt,ExerciseRow,ExerciseSessionCard,ExerciseStrip,KcalExplainerSheet,LiveSessionLayer,MonthCalendar,NumericKeypadSheet,PlateStrip,ProgramCard,RestDock,RoutineCard,SetRow}.tsx` + tests
- `src/features/training/modals/StartWorkoutSheet.tsx`
- `src/features/training/screens/{BodyMapExplorer,CustomExercise,ExerciseDetail,ExerciseLibrary,ExerciseLicences,ExerciseProgress,GymProfileEditor,GymProfiles,LiveSession,MuscleHeatmap,ProgramDetail,RoutineEditor,RoutinesPrograms,SessionDetail,StrengthAnalytics,TrainingDashboard,TrainingHub,TrainingSettings,TrainingTools,WorkoutComplete,WorkoutHistory}.tsx` + tests

---

## 6. Final Release-Gate Verification & Remaining Physical-Device Work

- **Sequential Release-Gate Checks (Post-Final-Edit, 2026-12-07):**
  1. `npx tsc --noEmit` — **Passed (0 errors)**
  2. `npx jest --runInBand --detectOpenHandles` — **Passed (`218 / 218` suites, `1,417 / 1,417` tests, `1 / 1` snapshot, `0` open handles)**
  3. `npx eslint src/features/training src/services/training ... App.tsx` — **Passed (`0` errors, `149` pre-existing non-blocking warnings)**
  4. `npx prettier --check` (handwritten training & modified files) — **Passed (`All matched files use Prettier code style!`)**
  5. `npx expo export --platform android` — **Passed (`1,813` modules bundled to `_expo/static/js/android/index-54bcbf259f38aaae083c3f37c335d5b8.hbc` (`21MB`), exit `0`)**
- **Do not check in / commit / push / deploy rules.**

---

## 7. Remaining Work (Owner Review & Physical-Device QA Only)

All 12 software milestones (`M1`–`M12`) and code-level review/QA closures are complete. Only physical-device and deployment actions remain:
1. Deploy updated `firestore.rules` (including the 5 training subcollections and `120`-char gym profile constraint) to staging/production Firebase.
2. Execute physical-device QA (`INTEGRITY_TEST_REPORT.md` Section 4): two-device offline edit + LWW sync reconnect, Android Doze rest notifications (`calori_rest_<sessionId>`), `expo-keep-awake` / >6h crash recovery, and Scan FAB camera handoff during a live workout.
3. Optional fast-follow triage for low-severity prototype polish items in `INTEGRITY_TEST_REPORT.md` (`D-06`).

---

## 8. Standalone Continuation Prompt for Codex

Copy and paste the prompt below directly to Codex if picking up mid-M12:

```text
You are resuming Stage 6 implementation of the Gym & Training module in `D:\Code\Naveen\Personal\Health` on branch `feature/training-module`.

FIRST READ:
1. `AGENTS.md` (CRITICAL: read Expo SDK 57 docs if changing native APIs, and ALWAYS run `npx tsc --noEmit` with 0 errors BEFORE running `npx jest`).
2. `docs/training/CODEX_HANDOVER.md` (full verified context, created/modified files, repo/Jest quirks, and exact remaining M12 checklist).
3. `docs/training/STATUS.md` and `docs/training/14-implementation-plan.md`.

STRICT RULES:
- Preserve Navigation Option B (do NOT add a Training bottom tab or move Profile), Indigo `#4F46E5`, 120s compound / 90s isolation rest defaults, and Refined Option C2 calorie logic (Health Connect uses `READ_STEPS` only, never describe it as measured calorimetry).
- Do NOT commit, push, merge, deploy `firestore.rules`, or publish without explicit user authorization.
- In `src/features/training/`, import `@/components/common/*` directly (avoid `@/components` barrel which pulls Reanimated SVG issues in Jest), and use `Colors.textPrimary`, `Colors.card`, `Colors.surfaceContainer`, `Colors.onPrimary`, `Button variant="training"`, `toDateString` from `@/utils/dateUtils`, and `haptics.impactLight/Medium/selection`.

TASK:
1. Check `git status --short` and read `docs/training/CODEX_HANDOVER.md` to confirm which M12 items remain incomplete.
2. Complete all remaining M12 items (`TrainingTodayCard` on `TodayScreen`, `App.tsx` root providers/`ActiveWorkoutPill`/`LiveSessionLayer`/`routeNotification`, `AnalyticsScreen` Training section, `MovementTrackerCard` strength handoff, Nomzo AI `<training_context>` + `propose_workout` card + view, gamification strength achievements) with Jest unit/integration tests for each.
3. Update `docs/training/STATUS.md`, `docs/training/14-implementation-plan.md` traceability matrix, and `docs/training/CODEX_HANDOVER.md`.
4. Run full verification: `npx tsc --noEmit` -> full `npx jest` -> `npx eslint` -> `npx prettier --check` -> `npx expo export --platform android`, fix all issues, verify `refactor/untangle` is untouched, document physical-device QA checks, and present the final report without committing or pushing.
```
