# 14: Implementation plan (12 milestones & 141-feature traceability matrix)

> Dependency-ordered production roadmap (`M1`–`M12`) to be implemented on a dedicated **`feature/training-module`** branch (leaving `refactor/untangle` & release `1.0.1` unaffected) **only after explicit owner approval of the finalized Option B prototype**, plus a complete 141-row traceability matrix reconciled with [02-feature-inventory.md](file:///D:/Code/Naveen/Personal/Health/docs/training/02-feature-inventory.md).

---

## 1. Dependency graph

```mermaid
flowchart LR
  M1["M1 Tokens, Nav & Keys"] --> M2["M2 Art & Catalogue"]
  M1 --> M3["M3 Domain Engines"]
  M1 --> M4["M4 Storage, Sync & Calorie Bridge"]
  M2 --> M5["M5 Library, Detail & Custom"]
  M3 --> M5
  M4 --> M5
  M2 --> M6["M6 Body Map & Heatmap"]
  M3 --> M6
  M5 --> M7["M7 Live Session & Complete"]
  M3 --> M7
  M4 --> M7
  M7 --> M8["M8 Rest Timer & Notifications"]
  M5 --> M9["M9 Routines & Programs"]
  M7 --> M9
  M6 --> M10["M10 Dashboard, History, Analytics & Tools"]
  M7 --> M10
  M9 --> M10
  M4 --> M11["M11 Settings & Gym Profiles"]
  M5 --> M11
  M10 --> M12["M12 Today, Insights, Nomzo AI & Gamification"]
  M8 --> M12
  M11 --> M12
```

---

## 2. Milestones (`M1`–`M12`)

### M1: Theme tokens, shared primitives, types & Option B navigation shell
- **Objective:** Cut branch `feature/training-module` from `refactor/untangle`, establish finalized Indigo (`#4F46E5`) training tokens, canonical TypeScript models (`training.types.ts`), shared `DESIGN.md` primitives, scoped storage keys, and finalized **Option B** navigation (`ActiveModal: 'trainingHub'` slide-in without altering `BottomNavBar`).
- **Dependencies:** Final prototype sign-off.
- **Files to create/modify:**
  - Modify: `src/theme/colors.ts`, `src/services/storage/keys.ts`, `App.tsx`, `src/navigation/OverlayContext.tsx`, `src/navigation/OverlayHost.tsx`
  - Create: `src/features/training/types/training.types.ts`, `src/services/training/trainingKeys.ts`, `src/components/common/{Button,Stepper,SegmentedControl,Chip,EmptyState,Skeleton,BottomSheet}.tsx`
- **Technical approach:** Add training semantic tokens (`#4F46E5` Indigo) without altering nutrition/amber tokens or `BottomNavBar` / `Header`; mount `TrainingProvider` & `TrainingSessionProvider` above tab switching (`App.tsx`).
- **Acceptance criteria:** `npx tsc --noEmit` passes; existing 175 test suites pass; `BottomNavBar` & `Profile` stay untouched; Option B `TrainingHub` placeholder slides in cleanly via `OverlayHost`.
- **Tests:** `trainingKeys.test.ts` (unit), `OverlayContext.trainingHub.test.tsx` (integration).
- **Performance & risks:** Keep `trainingHub` slide-in animation at `MotionDurations.nav` without re-rendering inactive tabs.

### M2: Exercise art pipeline, catalogue, search & CC BY-SA licences
- **Objective:** Build compact SVG tuple compiler, launch catalogue (~120 bundled + ~180 on-demand with original steps/cues), `ExerciseArt` component, `exerciseSearch.ts`, and `ExerciseLicencesScreen.tsx`.
- **Dependencies:** M1, Stage 5 art decision (`G-1`..`G-4` vs fallback).
- **Files to create/modify:**
  - Create: `scripts/compileExerciseArt.ts`, `src/features/training/data/{exerciseCatalog,exerciseManifest}.ts`, `src/features/training/services/exerciseSearch.ts`, `src/features/training/components/ExerciseArt.tsx`, `src/features/training/screens/ExerciseLicencesScreen.tsx`, `THIRD_PARTY_NOTICES.md`
  - Modify: `src/screens/main/ProfileScreen.tsx` (link About -> Exercise art & licences)
- **Technical approach:** Strip XML headers, round paths to 1 decimal place, load catalogue via dynamic `import()` on first Training visit; animate `ExerciseArt` with one Reanimated shared clock respecting `useMotionPreference()`.
- **Acceptance criteria:** 0 ms cold-start regression; bundle size increase ≤ 6 MB; `exerciseSearch` returns results in < 50 ms on 300 entries; attribution screen lists every frame author and CC BY-SA 4.0 link (`12.10` P0).
- **Tests:** `exerciseSearch.test.ts` (< 50 ms benchmark, aliases, multi-filter AND/OR), `exerciseCatalogIntegrity.test.ts` (zero empty instructions/missing muscles/broken art slugs).
- **Performance & risks:** Enforce `removeClippedSubviews` + static frame 1 inside `FlatList` rows.

### M3: Pure domain engines (`src/services/domain/trainingMath.ts` & `src/features/training/services/`)
- **Objective:** Implement all public exercise-science formulas cleanly in TypeScript with zero React or GPL dependencies.
- **Dependencies:** M1.
- **Files to create/modify:**
  - Create: `src/services/domain/trainingMath.ts`, `src/features/training/services/{prDetector,progressionEngine,plateCalculator,warmupCalculator,rpeCalculator,muscleAnalytics,trainingAnalytics}.ts`
- **Technical approach:** Implement Epley + `r === 1` guard, RTS %1RM table (capped at 12 reps), working-set volume (bwFactor 0.65 / assisted), 4 PR kinds, double + linear progression + 3-session stall deload + RPE ≥ 9.5 hold, greedy plate stock, 4-step warm-up, `120 s` compound / `90 s` isolation 4-level rest resolver, and step-overlap net-MET formula.
- **Acceptance criteria:** 100% branch coverage on all domain engines; zero boundary NaN/Infinity values.
- **Tests:** Co-located Jest unit suites for all 8 engine modules (`> 120` assertions).
- **Performance & risks:** Double-check negative assistance / 0 kg bar edge cases.

### M4: Persistence, Firestore sync, rules & Calorie Bridge
- **Objective:** Implement `TrainingProvider`, offline queue, LWW Firestore sync + security rules, account erasure hooks, and overlap-aware `DailyLog.activities` calorie bridging.
- **Dependencies:** M1, M3.
- **Files to create/modify:**
  - Create: `src/services/training/{trainingSchemas,trainingSync}.ts`, `src/features/training/context/TrainingContext.tsx`, `src/features/training/hooks/useTraining.ts`
  - Modify: `firestore.rules`, `src/services/domain/stepMetrics.ts`, `src/features/nutrition/services/nutritionAnalytics.ts`, `src/services/logs/logMutations.ts`, `src/services/storage/accountErasure.ts`, `src/services/sync/__tests__/schemas.test.ts`
- **Technical approach:** Follow [13-storage-and-sync.md](file:///D:/Code/Naveen/Personal/Health/docs/training/13-storage-and-sync.md); guard `guest`/`demo_` UIDs; compute `countedKcal = max(0, estimatedNetKcal - overlapStepsKcal)`.
- **Acceptance criteria:** `schemas.test.ts` confirms 1:1 parity between `trainingSchemas.ts` and `firestore.rules` `hasOnly` lists; deleting/editing/moving sessions updates `DailyLog.activities['training_' + id]` idempotently; guest mode never calls Firestore.
- **Tests:** `trainingSchemas.test.ts`, `trainingSync.test.ts`, `trainingMath.overlap.test.ts`, `logMutations.training.test.ts`.
- **Performance & risks:** Deploy `firestore.rules` before enabling cloud writes in beta builds.

### M5: Exercise Library, Exercise Detail & Custom Exercises
- **Objective:** Build searchable, multi-filter Exercise Library (with My Equipment filter and body-zone trigger), 3-tab Exercise Detail screen (Overview/History/Records + sticky note), and Custom Exercise CRUD.
- **Dependencies:** M2, M3, M4.
- **Files to create/modify:**
  - Create: `src/features/training/components/{ExerciseRow,ExerciseFilterSheet}.tsx`, `src/features/training/screens/{ExerciseLibraryScreen,ExerciseDetailScreen,CustomExerciseScreen}.tsx`
- **Technical approach:** FlatList `getItemLayout` (76 px), multi-select filters (`AND` across muscle/equipment/level, `OR` within group), Add-to-workout / Add-to-routine CTA bar.
- **Acceptance criteria:** Smooth 60 fps scroll over 300 items; custom exercises persist, sync, appear in search, and support archive/edit.
- **Tests:** `ExerciseLibraryScreen.test.tsx`, `ExerciseDetailScreen.test.tsx`, `CustomExerciseScreen.test.tsx`.
- **Performance & risks:** Debounce filter sheet state only if needed; keep search synchronous (< 50 ms).

### M6: Interactive Body Map & Muscle Heatmap
- **Objective:** Build interactive `BodyMap.tsx` using vendored MIT SVG paths (male/female, front/back) plus `BodyMapExplorerScreen` and `MuscleHeatmapScreen`.
- **Dependencies:** M2, M3.
- **Files to create/modify:**
  - Create: `src/features/training/data/bodyMapPaths.ts`, `src/features/training/components/BodyMap.tsx`, `src/features/training/screens/{BodyMapExplorerScreen,MuscleHeatmapScreen}.tsx`
- **Technical approach:** SVG `<Path onPress>` per muscle group + accessible muscle chip list fallback (Screen Reader parity); 5-step heatmap ramp (7d / 30d), `"Last trained N days ago"`, `"Under-trained this week"` cards, equipment-aware exercise suggestions.
- **Acceptance criteria:** Every one of the 15 `MuscleId` groups is tappable on both SVG and chip fallback across both sexes; exact viewBoxes match upstream `react-native-body-highlighter`.
- **Tests:** `muscleAnalytics.test.ts`, `BodyMap.test.tsx`.
- **Performance & risks:** Verify touch target sizes on small muscles (`obliques`, `trapezius`, `forearm`) alongside the accessible chip fallback.

### M7: Live Workout Session Core, Keypad, Completion & Crash Recovery
- **Objective:** Deliver the core workout logging loop (`LiveSessionScreen`, `ActiveWorkoutPill`, `StartWorkoutSheet`, `SetRow`, `NumericKeypadSheet`, `PlateStrip`, `WorkoutCompleteScreen`, draft recovery, `expo-keep-awake`).
- **Dependencies:** M3, M4, M5.
- **Files to create/modify:**
  - Modify: `package.json` (add `expo-keep-awake` matched to Expo SDK 57)
  - Create: `src/features/training/context/TrainingSessionContext.tsx`, `src/features/training/hooks/useTrainingSession.ts`, `src/features/training/components/{ActiveWorkoutPill,LiveSessionLayer,SetRow,NumericKeypadSheet,PlateStrip,ExerciseSessionCard,ExerciseStrip,KcalExplainerSheet}.tsx`, `src/features/training/screens/{LiveSessionScreen,WorkoutCompleteScreen}.tsx`, `src/features/training/modals/StartWorkoutSheet.tsx`
- **Technical approach:** Reanimated sheet layer above tabs; Android back minimises session; swipe-left set delete with `useUndoToast`; copy previous set / copy all; superset linking badges (`A1`/`A2`); backdated manual session flow; `> 6 h` recovery prompt; `WorkoutCompleteScreen` with protein remaining link and `KcalExplainerSheet`.
- **Acceptance criteria:** Logging a 3×5 workout takes ≤ 2 taps per set after prefill; draft survives force-kill and tab switches; `DailyLog` receives exactly one idempotent `WorkoutActivity`.
- **Tests:** `TrainingSessionContext.test.tsx`, `SetRow.test.tsx`, `NumericKeypadSheet.test.tsx`, `WorkoutCompleteScreen.test.tsx`.
- **Performance & risks:** Check Jest mock for `expo-keep-awake` (doc 15); guard duplicate Finish taps with ref lock.

### M8: Wall-Clock Rest Timer, Notification Channel & Workout Reminders
- **Objective:** Implement accurate wall-clock rest countdown, `-15/+15 s` + custom `RestSheet`, foreground haptic cue, background `calori_rest_${sessionId}` notification + channel, `NotificationReconciler` exclusion, and `ReminderKind: 'workout'`.
- **Dependencies:** M7.
- **Files to create/modify:**
  - Create: `src/features/training/hooks/useRestTimer.ts`, `src/features/training/components/{RestDock,RestSheet}.tsx`, `src/services/training/restNotifications.ts`
  - Modify: `src/services/notifications/{registry,routing,channels}.ts`, `src/services/notifications/engine/{planner,reconciler}.ts`
- **Technical approach:** 4-level rest resolution (`setOverride > routineExercise.restSec > exerciseOverride > 120s compound / 90s isolation`); monotonic cancel/reschedule sequence token; ignore `calori_rest_` prefix inside `NotificationReconciler`.
- **Acceptance criteria:** Timer stays accurate after 5 minutes backgrounded; `NotificationReconciler.syncSchedules` never cancels active rest notification; scheduled workout reminder routes to Training Hub.
- **Tests:** `useRestTimer.test.ts`, `restNotifications.test.ts`, `reconciler.test.ts` update, `registry.test.ts` update.
- **Performance & risks:** Android Doze exactness disclaimer + foreground fallback sound/haptic.

### M9: Routines, Templates, Weekly/Rotation Scheduler & Routine Editor
- **Objective:** Implement routine CRUD, Routine Editor (target sets/rep range/weight/custom rest/supersets/drag reorder), 6 original program templates, and weekday + rotation program scheduler with skip/move day.
- **Dependencies:** M5, M7.
- **Files to create/modify:**
  - Create: `src/features/training/data/programTemplates.ts`, `src/features/training/components/{RoutineCard,ProgramCard}.tsx`, `src/features/training/screens/{RoutinesProgramsScreen,RoutineEditorScreen,ProgramDetailScreen}.tsx`
- **Technical approach:** Prefill live sessions with `progressionEngine` targets (`Target` chip); single `ActiveProgramState` supporting `weekdays` or `rotation` schedules; archive instead of deleting historical references cleanly.
- **Acceptance criteria:** User can create/reorder/superset/archive routines, activate a template on weekdays or rotation, skip today's workout, or start tomorrow's workout cleanly.
- **Tests:** `RoutinesProgramsScreen.test.tsx`, `RoutineEditorScreen.test.tsx`, `programTemplates.test.ts`.
- **Performance & risks:** Validate routine exercises <= 40 to satisfy `firestore.rules`.

### M10: Dashboard, Workout History, Analytics & Calculators
- **Objective:** Complete Training Dashboard (`Today's plan`, weekly ring, training streak, quick-start, recent sessions), Month Calendar History, Session Detail (edit/re-save/delete), Strength Analytics, Exercise Progress charts, and 1RM / Plate / Warm-up / RPE Tools.
- **Dependencies:** M6, M7, M9.
- **Files to create/modify:**
  - Create: `src/features/training/components/MonthCalendar.tsx`, `src/features/training/screens/{TrainingDashboardScreen,WorkoutHistoryScreen,SessionDetailScreen,StrengthAnalyticsScreen,ExerciseProgressScreen,TrainingToolsScreen}.tsx`
- **Technical approach:** Reuse `TrendLineChart` / `GoalBarChart` styling with training accent; editing/deleting past sessions re-runs overlap calc and updates `DailyLog.activities`.
- **Acceptance criteria:** Empty state, loading skeleton, populated 6-week trends, and 1RM/Plate/Warm-up/RPE calculators all render cleanly at 100%–130% text scale.
- **Tests:** `WorkoutHistoryScreen.test.tsx`, `StrengthAnalyticsScreen.test.tsx`, `TrainingToolsScreen.test.tsx`.
- **Performance & risks:** Memoize weekly volume aggregation across 200+ sessions.

### M11: Training Settings & Gym Equipment Profiles
- **Objective:** Build Training Settings (default compound `120 s` / isolation `90 s` rest, Refined Option C2 `addWorkoutKcalToBudget` toggle defaulting Off for active TDEE multipliers, notifications, weight step, RPE/RIR scale, weekly goal, keep awake, body-map sex) and Gym Profiles CRUD + Presets. No extra Pro paywall restrictions are added in v1 (architecture remains Pro-extensible via existing subscription hooks).
- **Dependencies:** M4, M5.
- **Files to create/modify:**
  - Create: `src/features/training/screens/{TrainingSettingsScreen,GymProfilesScreen,GymProfileEditorScreen}.tsx`
- **Technical approach:** Presets (`Commercial gym`, `Home: dumbbells`, `Bodyweight only`), configurable plate pairs, bar weights (`20/15/10 kg`), dumbbell range, and machine stack increments; active gym drives Plate Calculator & My Equipment library toggle.
- **Acceptance criteria:** Changing compound/isolation rest defaults updates newly created exercises immediately; switching active gym updates plate calculations live.
- **Tests:** `TrainingSettingsScreen.test.tsx`, `GymProfilesScreen.test.tsx`.
- **Performance & risks:** Guarantee at least one gym profile remains active (cannot delete last profile).

### M12: Calorify Ecosystem Integration & Release Verification
- **Objective:** Wire `TrainingTodayCard`, `MovementTrackerCard` handoff + overlap rule, `InsightsScreen` Training section, Nomzo AI training context + `propose_workout` card, Gamification strength awards, and full release test pass.
- **Dependencies:** M8, M10, M11.
- **Files to create/modify:**
  - Create: `src/features/training/components/TrainingTodayCard.tsx`, `src/features/training/index.ts`
  - Modify: `src/screens/main/TodayScreen.tsx`, `src/screens/main/InsightsScreen.tsx`, `src/features/movement/components/MovementTrackerCard.tsx`, `src/services/ai/context/NutritionContextBuilder.ts`, `src/services/ai/cards/{cardRegistry,cardBuilders}.ts`, `src/features/ria/cards/RiaActionCard.tsx`, `src/features/gamification/engine/achievementRules.ts`
- **Technical approach:** Guard `<training_context>` untrusted block in Ria prompt; clamp `propose_workout` cards server/parser-side; map `"Strength training"` preset on `MovementTrackerCard` to Training module while keeping Cardio/Sports presets functional.
- **Acceptance criteria:** Full `npx tsc --noEmit` (0 errors), full Jest suite pass, lint clean, physical Android/iOS smoke checklist signed off.
- **Tests:** `NutritionContextBuilder.training.test.ts`, `cardBuilders.proposeWorkout.test.ts`, `achievementRules.training.test.ts`, `TrainingTodayCard.test.tsx`.
- **Performance & risks:** Check `TodayScreen` render time stays within baseline after adding `TrainingTodayCard`.

---

## 3. Complete 141-feature traceability matrix

Maps every numbered row (`1.1`–`12.10`) in [02-feature-inventory.md](file:///D:/Code/Naveen/Personal/Health/docs/training/02-feature-inventory.md) (**87 IMP + 9 IMPR + 4 RET + 6 DUP + 19 EXC + 16 FUT = 141 rows**; **96 in scope = 31 P0 + 46 P1 + 19 P2**).

| ID | Feature | Class | Pri | Prototype module | Production module / screen | Milestone |
|---|---|---|---|---|---|---|
| 1.1 | Exercise catalogue | IMP | P0 | `data/exercises.js` | `data/exerciseCatalog.ts` | M2 |
| 1.2 | Search (aliases, ranking) | IMP | P0 | `domain/search.js` | `services/exerciseSearch.ts` | M2 |
| 1.3 | Filters: muscle, equipment, level | IMP | P0 | `screens/trainLibrary.js` | `ExerciseLibraryScreen` + `ExerciseFilterSheet` | M5 |
| 1.4 | Filter by my gym's equipment | IMP | P1 | `screens/trainLibrary.js` | `ExerciseLibraryScreen` | M5, M11 |
| 1.5 | Body zones / pick by muscle | IMP | P1 | `screens/trainBodymap.js` | `BodyMapExplorerScreen` | M6 |
| 1.6 | Custom exercises | IMP | P1 | `screens/trainLibrary.js` | `CustomExerciseScreen` + Firestore | M4, M5 |
| 1.7 | Archive exercises | IMP | P2 | `screens/trainLibrary.js` | `CustomExerciseScreen` / `ExerciseLibraryScreen` | M5 |
| 1.8 | Exercise aliases | IMP | P1 | `domain/search.js` | `exerciseCatalog.ts` + `exerciseSearch.ts` | M2 |
| 1.9 | Translations of exercise names | FUT | — | — | Future localization | FUT |
| 1.10 | Time and cardio tracking modes | IMP | P0 | `components/setRow.js` | `training.types.ts` + `SetRow.tsx` | M1, M7 |
| 2.1 | Animated demonstration | IMP | P0 | `components/exerciseArt.js` | `ExerciseArt.tsx` | M2 |
| 2.2 | Primary and secondary muscles | IMP | P0 | `screens/trainExercise.js` | `ExerciseDetailScreen.tsx` + `BodyMap` | M5, M6 |
| 2.3 | Equipment chip | IMP | P0 | `screens/trainExercise.js` | `ExerciseDetailScreen.tsx` | M5 |
| 2.4 | Step-by-step instructions & cues | IMP | P0 | `screens/trainExercise.js` | `exerciseCatalog.ts` + `ExerciseDetailScreen` | M2, M5 |
| 2.5 | Exercise history tab | IMP | P1 | `screens/trainExercise.js` | `ExerciseDetailScreen.tsx` | M5 |
| 2.6 | PRs on the detail screen | IMP | P1 | `screens/trainExercise.js` | `ExerciseDetailScreen.tsx` | M3, M5 |
| 2.7 | e1RM trend chart | IMP | P1 | `screens/trainExercise.js` | `ExerciseDetailScreen` + `ExerciseProgressScreen` | M5, M10 |
| 2.8 | Per-exercise sticky notes | IMP | P2 | `screens/trainExercise.js` | `ExerciseDetailScreen` + `LiveSessionScreen` | M5, M7 |
| 2.9 | Own photo/GIF/video per exercise | FUT | — | — | Deferred (`expo-video`) | FUT |
| 2.10 | Weight-stack config per machine | IMP | P2 | `screens/trainSettings.js` | `GymProfileEditorScreen.tsx` | M11 |
| 2.11 | Per-exercise units | EXC | — | — | Excluded (global units only) | EXC |
| 2.12 | Add to workout or routine | IMP | P0 | `screens/trainExercise.js` | `ExerciseDetailScreen.tsx` | M5, M7 |
| 3.1 | Start sheet (Plan/Routine/Empty/Past) | IMPR | P0 | `screens/trainStart.js` | `StartWorkoutSheet.tsx` | M7 |
| 3.2 | Start from a routine (progression prefill) | IMP | P0 | `core/actions.js` | `TrainingSessionContext.tsx` | M7, M9 |
| 3.3 | Live set logging + numeric keypad sheet | IMP | P0 | `components/setRow.js`, `keypad.js` | `SetRow.tsx`, `NumericKeypadSheet.tsx` | M7 |
| 3.4 | Previous performance + copy tap/all | IMP | P0 | `components/setRow.js` | `SetRow.tsx` + `ExerciseSessionCard.tsx` | M7 |
| 3.5 | Set completion + haptic + auto-rest | IMP | P0 | `core/actions.js` | `TrainingSessionContext.tsx` | M7, M8 |
| 3.6 | Set kinds (N, W, D, F) | IMP | P1 | `components/setRow.js` | `SetRow.tsx` | M7 |
| 3.7 | RPE / RIR optional logging (6–10 @ 0.5) | IMP | P1 | `screens/trainLive.js` | `SetRow.tsx` + `NumericKeypadSheet.tsx` | M7 |
| 3.8 | Supersets (A1/A2 links, rest at round end) | IMP | P1 | `screens/trainLive.js` | `ExerciseSessionCard.tsx` + `useRestTimer` | M7, M8 |
| 3.9 | Circuits (timed rounds) | FUT | — | — | Deferred | FUT |
| 3.10 | Rest timer (wall clock, -15/+15, 4-level override) | IMP | P0 | `components/restDock.js` | `RestDock.tsx`, `RestSheet.tsx`, `useRestTimer.ts` | M8 |
| 3.11 | Rest alarm styles (channel + haptic/cue) | IMP | P1 | `core/haptics.js` | `restNotifications.ts` + `channels.ts` | M8 |
| 3.12 | Ongoing notification / Live Activity | FUT | — | — | Deferred (native) | FUT |
| 3.13 | Switch, reorder, add/remove mid-session | IMP | P0 | `screens/trainLive.js` | `LiveSessionScreen.tsx` + `ExerciseStrip.tsx` | M7 |
| 3.14 | Swap exercise for muscle alternative | IMP | P1 | `screens/trainLive.js` | `LiveSessionScreen.tsx` | M7 |
| 3.15 | Workout duration wall clock | IMP | P0 | `core/actions.js` | `TrainingSessionContext.tsx` | M7 |
| 3.16 | Pause and resume workout | IMP | P1 | `core/actions.js` | `TrainingSessionContext.tsx` | M7 |
| 3.17 | Minimise to floating pill & resume | IMP | P0 | `components/pill.js` | `ActiveWorkoutPill.tsx` + `LiveSessionLayer.tsx` | M7 |
| 3.18 | Crash/kill recovery & 6h forgotten prompt | IMP | P0 | `core/actions.js` | `TrainingSessionContext.tsx` + `trainingKeys.ts` | M4, M7 |
| 3.19 | Finish & summary screen | IMP | P0 | `screens/trainComplete.js` | `WorkoutCompleteScreen.tsx` | M7 |
| 3.20 | Discard workout confirmation | IMP | P0 | `screens/trainLive.js` | `LiveSessionScreen.tsx` | M7 |
| 3.21 | Log a past workout (backdated) | IMP | P1 | `screens/trainStart.js` | `StartWorkoutSheet.tsx` + `LiveSessionScreen.tsx` | M7 |
| 3.22 | Session & exercise notes | IMP | P2 | `screens/trainLive.js` | `LiveSessionScreen.tsx` + `ExerciseSessionCard.tsx` | M7 |
| 3.23 | Session lock | EXC | — | — | Excluded | EXC |
| 3.24 | 5-second start countdown | EXC | — | — | Excluded | EXC |
| 3.25 | Auto-advance next set (never auto-finish) | IMPR | P1 | `screens/trainLive.js` | `LiveSessionScreen.tsx` | M7 |
| 3.26 | Keep screen on (`expo-keep-awake`) | IMP | P1 | `screens/trainSettings.js` | `LiveSessionLayer.tsx` | M7 |
| 3.27 | Inline barbell plate hint row | IMP | P1 | `screens/trainLive.js` | `PlateStrip.tsx` | M7 |
| 3.28 | "Vs last time" volume race delta | IMP | P2 | `screens/trainLive.js` | `LiveSessionScreen.tsx` | M7 |
| 3.29 | Voice coach (TTS) | EXC | — | — | Excluded | EXC |
| 3.30 | One-sided (L/R) sets | FUT | — | — | Deferred | FUT |
| 3.31 | Duplicate set / swipe-delete with undo | IMP | P0 | `components/setRow.js` | `SetRow.tsx` + `useUndoToast` | M7 |
| 3.32 | Bodyweight & assisted load tracking | IMP | P1 | `domain/e1rm.js` | `trainingMath.ts` + `SetRow.tsx` | M3, M7 |
| 4.1 | Custom routines builder | IMP | P0 | `screens/trainRoutines.js` | `RoutineEditorScreen.tsx` | M9 |
| 4.2 | Routine archive (no custom colours) | IMP | P2 | `screens/trainRoutines.js` | `RoutinesProgramsScreen.tsx` | M9 |
| 4.3 | 6 Predefined original program templates | IMP | P1 | `screens/trainRoutines.js` | `programTemplates.ts` + `ProgramDetailScreen` | M9 |
| 4.4 | Weekly weekday schedule | IMP | P1 | `screens/trainRoutines.js` | `TrainingContext.tsx` + `TrainingDashboard` | M9, M10 |
| 4.5 | Rotation mode (A/B/C…) | IMP | P1 | `screens/trainRoutines.js` | `ActiveProgramState` (`kind: 'rotation'`) | M9 |
| 4.6 | Skip today / do tomorrow's workout | IMP | P2 | `screens/train.js` | `TrainingDashboardScreen.tsx` | M9, M10 |
| 4.7 | Single active program switcher | IMP | P2 | `screens/trainRoutines.js` | `RoutinesProgramsScreen.tsx` | M9 |
| 4.8 | Plan JSON import/export | FUT | — | — | Deferred | FUT |
| 4.9 | Days off (sick, travel) | EXC | — | — | Excluded (covered by weekly goal) | EXC |
| 4.10 | Weekly workout goal + ring | IMP | P1 | `screens/train.js` | `TrainingDashboardScreen.tsx` | M10 |
| 4.11 | Workout reminders (`ReminderKind: 'workout'`) | IMP | P1 | `screens/trainSettings.js` | `notifications/{registry,routing,planner}.ts` | M8 |
| 5.1 | Double progression ("Target" chip) | IMPR | P1 | `domain/progression.js` | `progressionEngine.ts` + `ExerciseSessionCard` | M3, M7 |
| 5.2 | Linear progression (`5×5`) | IMP | P2 | `domain/progression.js` | `progressionEngine.ts` | M3 |
| 5.3 | Stall detection (3 fails -> -10% suggestion) | IMP | P2 | `domain/progression.js` | `progressionEngine.ts` | M3 |
| 5.4 | Scheduled deload weeks | EXC | — | — | Excluded | EXC |
| 5.5 | RPE ≥ 9.5 progression hold | IMP | P2 | `domain/progression.js` | `progressionEngine.ts` | M3 |
| 5.6 | Suggest only (never auto-apply) | IMP | P1 | `screens/trainLive.js` | `ExerciseSessionCard.tsx` (`Apply` tap) | M7 |
| 5.7 | Calisthenics level-up ladders | FUT | — | — | Deferred | FUT |
| 6.1 | Male/female, front/back MIT body map | IMP | P1 | `components/bodyMap.js` | `BodyMap.tsx` + `bodyMapPaths.ts` | M6 |
| 6.2 | Tap muscle to select + list fallback | IMP | P1 | `screens/trainBodymap.js` | `BodyMap.tsx` + `BodyMapExplorerScreen` | M6 |
| 6.3 | Muscle heatmap (1/0.5 sets, 5-step tint, 7/30d) | IMP | P1 | `domain/muscles.js` | `muscleAnalytics.ts` + `MuscleHeatmapScreen` | M3, M6 |
| 6.4 | "Last trained N days ago" recovery indicator | IMPR | P2 | `domain/muscles.js` | `muscleAnalytics.ts` + `MuscleHeatmapScreen` | M3, M6 |
| 6.5 | Under-trained muscles (< target/3) | IMP | P2 | `domain/muscles.js` | `MuscleHeatmapScreen` + `InsightsScreen` | M6, M12 |
| 6.6 | Equipment-aware exercise recommendations | IMP | P1 | `screens/trainBodymap.js` | `BodyMapExplorerScreen.tsx` | M6 |
| 7.1 | Live + stored PR detection (4 kinds) | IMP | P0 | `domain/prs.js` | `prDetector.ts` + `SetRow.tsx` | M3, M7 |
| 7.2 | Epley + RTS %1RM (reps=1 guard, cap 12) | IMPR | P0 | `domain/e1rm.js` | `trainingMath.ts` | M3 |
| 7.3 | Working-set volume (warm-ups excluded) | IMP | P0 | `domain/volume.js` | `trainingMath.ts` | M3 |
| 7.4 | Strength trend per exercise (3/6/12m) | IMP | P1 | `screens/trainProgress.js` | `ExerciseProgressScreen.tsx` | M10 |
| 7.5 | Weekly volume & workout frequency charts | IMP | P1 | `screens/trainProgress.js` | `StrengthAnalyticsScreen.tsx` | M10 |
| 7.6 | Month calendar heatmap | IMP | P1 | `screens/trainHistory.js` | `MonthCalendar.tsx` + `WorkoutHistoryScreen` | M10 |
| 7.7 | Relative strength levels | FUT | — | — | Deferred | FUT |
| 7.8 | Lift balance ratios | EXC | — | — | Excluded | EXC |
| 7.9 | Readiness vs sleep/energy | EXC | — | — | Excluded | EXC |
| 7.10 | Monthly recap / story | FUT | — | — | Deferred | FUT |
| 7.11 | Muscle-group distribution bars | IMP | P1 | `screens/trainProgress.js` | `StrengthAnalyticsScreen.tsx` + `MuscleHeatmap` | M10 |
| 7.12 | PDF / CSV reports | FUT | — | — | Deferred | FUT |
| 8.1 | 1RM & %1RM table calculator | IMP | P1 | `screens/trainProgress.js` | `TrainingToolsScreen.tsx` | M10 |
| 8.2 | Plate calculator (stock + nearest weight) | IMP | P1 | `domain/plates.js` | `plateCalculator.ts` + `TrainingToolsScreen` | M3, M10 |
| 8.3 | Warm-up ramp calculator (40/60/80/90%) | IMP | P1 | `domain/warmup.js` | `warmupCalculator.ts` + `TrainingToolsScreen` | M3, M10 |
| 8.4 | RPE load calculator | IMP | P2 | `domain/rpe.js` | `rpeCalculator.ts` + `TrainingToolsScreen` | M3, M10 |
| 8.5 | BMI calculator | DUP | — | — | Reuse existing `domain/bmi.ts` | DUP |
| 8.6 | Calorie target calculator (Mifflin) | DUP | — | — | Reuse existing `plan.ts` | DUP |
| 8.7 | Body fat (Navy), FFMI | FUT | — | — | Deferred | FUT |
| 8.8 | DOTS / Wilks | EXC | — | — | Excluded | EXC |
| 8.9 | Protein / water calculators | DUP | — | — | Reuse existing `plan.ts` | DUP |
| 9.1 | Gym profiles (plates, bars, dumbbells) | IMP | P1 | `screens/trainSettings.js` | `GymProfilesScreen` + `GymProfileEditorScreen` | M11 |
| 9.2 | Gym profile presets | IMPR | P1 | `screens/trainSettings.js` | `GymProfileEditorScreen.tsx` | M11 |
| 9.3 | Machine stack increment per profile | IMP | P2 | `screens/trainSettings.js` | `GymProfileEditorScreen.tsx` | M11 |
| 10.1 | Net-MET strength kcal + step overlap bridge | IMP | P0 | `domain/kcal.js` | `trainingMath.ts` + `DailyLog.activities` | M3, M4 |
| 10.2 | Today screen "Training" card | IMP | P0 | `screens/existing.js` | `TrainingTodayCard.tsx` + `TodayScreen.tsx` | M12 |
| 10.3 | Insights screen "Training" section | IMP | P1 | `screens/existing.js` | `InsightsScreen.tsx` | M12 |
| 10.4 | Nomzo AI training context (7d, PRs, plan) | IMP | P1 | `screens/existing.js` | `NutritionContextBuilder.ts` | M12 |
| 10.5 | Nomzo `propose_workout` card + parser | IMP | P2 | `screens/existing.js` | `cardRegistry.ts` + `cardBuilders.ts` + `RiaActionCard` | M12 |
| 10.6 | Post-workout protein remaining hint | IMP | P2 | `screens/trainComplete.js` | `WorkoutCompleteScreen.tsx` | M7 |
| 10.7 | Strength achievements (`achievementRules.ts`) | IMPR | P2 | `screens/existing.js` | `achievementRules.ts` | M12 |
| 10.8 | Daily activity streak continuity | RET | — | `screens/existing.js` | Existing streak via `DailyLog.activities` | RET |
| 10.9 | Legacy `MovementTrackerCard` handoff & overlap | IMPR | P1 | `screens/existing.js` | `MovementTrackerCard.tsx` + `trainingMath.ts` | M12 |
| 10.10 | Health Connect write `ExerciseSessionRecord` | FUT | — | — | Deferred | FUT |
| 10.11 | Cloud sync & multi-device LWW | IMPR | P0 | `core/store.js` | `trainingSync.ts` + `firestore.rules` | M4 |
| 11.1 | Duplicate nutrition/food databases | DUP | — | — | Reuse Calorify nutrition system (Note: listed `DUP / EXC` in doc 02; counted under DUP) | DUP |
| 11.2 | Bodyweight log | DUP | — | — | Reuse Calorify weight tracker | DUP |
| 11.3 | Steps / Health Connect read | DUP | — | — | Reuse Calorify step tracker | DUP |
| 11.4 | Body measurements | FUT | — | — | Deferred | FUT |
| 11.5 | Progress photos / timeline | FUT | — | — | Deferred | FUT |
| 11.6 | Journal / notes with folders | EXC | — | — | Excluded | EXC |
| 11.7 | Moments / stickers / share cards | EXC | — | — | Excluded | EXC |
| 11.8 | Recovery sessions (sauna, cold) | EXC | — | — | Excluded | EXC |
| 11.9 | GPX/FIT routes | EXC | — | — | Excluded | EXC |
| 11.10 | CSV imports from 15 apps | FUT | — | — | Deferred | FUT |
| 11.11 | Gym passes wallet | EXC | — | — | Excluded | EXC |
| 11.12 | NFC tags / Quick Settings tiles | EXC | — | — | Excluded | EXC |
| 11.13 | Wear OS / iOS widgets / Live Activities | FUT | — | — | Deferred | FUT |
| 11.14 | Folder sync / MCP server | EXC | — | — | Excluded | EXC |
| 11.15 | Offline copy-paste AI prompts | EXC | — | — | Excluded | EXC |
| 11.16 | 22 languages | EXC | — | — | Excluded | EXC |
| 11.17 | Custom themes / fonts | EXC | — | — | Excluded | EXC |
| 11.18 | Existing onboarding continuity | RET | — | — | Existing Calorify onboarding retained | RET |
| 12.1 | Global `kg` / `lb` unit preference | RET | — | `screens/trainSettings.js` | Existing `utils/units.ts` | RET |
| 12.2 | Weight increment step (`2.5 kg` / `5 lb`) | IMP | P1 | `screens/trainSettings.js` | `TrainingSettingsScreen.tsx` | M11 |
| 12.3 | Default rest (`120 s` compound / `90 s` isolation, 4-level customization) | IMP | P0 | `screens/trainSettings.js` | `TrainingSettingsScreen.tsx` + `RestSheet` + `RoutineEditor` | M8, M9, M11 |
| 12.4 | Rest notification toggle & vibrate | IMP | P1 | `screens/trainSettings.js` | `TrainingSettingsScreen.tsx` + `restNotifications` | M8, M11 |
| 12.5 | RPE / RIR toggle & scale selector | IMP | P1 | `screens/trainSettings.js` | `TrainingSettingsScreen.tsx` | M11 |
| 12.6 | Week start day (Monday convention) | RET | — | `screens/trainHistory.js` | Existing Monday convention | RET |
| 12.7 | Weekly workout goal (default 3) | IMP | P1 | `screens/trainSettings.js` | `TrainingSettingsScreen.tsx` | M11 |
| 12.8 | Keep screen awake toggle | IMP | P1 | `screens/trainSettings.js` | `TrainingSettingsScreen.tsx` + `LiveSessionLayer` | M7, M11 |
| 12.9 | Muscle set target (10 sets default) | IMP | P2 | `domain/muscles.js` | `muscleAnalytics.ts` | M3, M6 |
| 12.10 | Attribution & licences screen | IMP | P0 | `screens/existing.js` | `ExerciseLicencesScreen.tsx` (`Profile -> About`) | M2 |

---

## 4. Matrix verification counts
- Total numbered features: **141** (`1.1`–`12.10`, zero gaps, zero duplicates).
- Dispositions: **87 IMP** + **9 IMPR** (**96 in-scope**) + **4 RET** + **6 DUP** + **19 EXC** + **16 FUT** = **141**.
- In-scope priority breakdown: **31 P0** + **46 P1** + **19 P2** = **96**.

## 5. Production Implementation Verification Status (2026-12-06)
- **Milestones M1–M12:** Implemented on branch `feature/training-module` (preserving `refactor/untangle` `5a4d4e1` untouched).
- **Approved Feature Coverage:** **96 / 96** in-scope features implemented (see [FEATURE_AUDIT.md](file:///D:/Code/Naveen/Personal/Health/docs/training/FEATURE_AUDIT.md) and [STATUS.md](file:///D:/Code/Naveen/Personal/Health/docs/training/STATUS.md)).
- **Remaining Gates:** Finalize Independent Code Review ([CODE_REVIEW.md](file:///D:/Code/Naveen/Personal/Health/docs/training/CODE_REVIEW.md)), Independent QA & Integrity Testing ([INTEGRITY_TEST_REPORT.md](file:///D:/Code/Naveen/Personal/Health/docs/training/INTEGRITY_TEST_REPORT.md)), full sequential verification (`tsc` -> full `jest` -> `eslint` -> `prettier` -> `expo export --platform android`), and physical-device/rules-deployment checklist.
