# 11: Technical architecture (Training module)

> Grounded in Calorify codebase (`refactor/untangle` @ `5a4d4e1`), `ARCHITECTURE.md`, `CLAUDE.md`, `DESIGN.md`, and the verified interactive prototype under `docs/training/prototype/`.

---

## 1. Architectural principles & constraints

1. **Zero cycles, strict layering (`CLAUDE.md`):**
   - `src/features/training/` may import `@/services/*`, `@/theme/*`, `@/utils/*`, `@/components/*`, and slice hooks from `@/context` (`useAuth`, `useGoals`, `useDailyLog`).
   - `src/services/*` MUST NOT import `src/features/*`. Any shared rule needed by `HealthContext`, `RiaCardParser`, `stepMetrics`, or `notifications` lives in `src/services/domain/` or `src/services/training/`.
   - Inside `src/features/training/`, sibling modules import via relative paths (`../services/...`), never via `@/components`.
2. **Keep `HealthContext.tsx` slim:**
   - `HealthProvider` (`src/context/HealthContext.tsx`, ~1.5k lines) remains the owner of nutrition, hydration, steps, weight, and `DailyLog.activities`.
   - Detailed training state (routines, workout sessions, gym profiles, custom exercises, active program) lives in a dedicated `TrainingProvider`, and ephemeral live-workout state lives in `TrainingSessionProvider`.
   - Completed workouts bridge to `HealthProvider` via a single idempotent summary write (`addOrUpdateTrainingActivity` keyed by `training_${sessionId}`).
3. **Routerless navigation preservation:**
   - Calorify uses state-driven tabs in `App.tsx` + `OverlayContext` (`src/navigation/OverlayContext.tsx`).
   - Because `handleTabChange` calls `closeModal()`, **the live workout session MUST NOT live inside `OverlayContext`**. Instead, `TrainingSessionProvider` wraps `MainApp` above the tab switcher, and `LiveSessionLayer` + `ActiveWorkoutPill` mount at app level beside `FirstMealWalkthrough`.

---

## 2. Module & directory structure

```
src/
  services/
    domain/
      trainingMath.ts          # Pure shared formulas (e1RM, volume, net-MET kcal, step overlap)
      stepMetrics.ts           # Updated dayBurnKcal with overlap-aware workout burn
    training/                  # Pure, React-free persistence/sync/catalog helpers
      trainingKeys.ts          # ScopedStorage / AsyncStorage key builders (registered in storage/keys.ts)
      trainingSchemas.ts       # Firestore toFirestore/fromFirestore + sanitizeForFirestore
      trainingSync.ts          # Queue/retry sync for workoutSessions, routines, customExercises, gymProfiles
    notifications/
      registry.ts              # Adds ReminderKind 'workout' + ReminderRoute 'training'
      routing.ts               # Maps 'training' route to Train tab / Start / LiveSession
      channels.ts              # Adds 'rest_timer' Android notification channel
      engine/reconciler.ts     # Excludes 'calori_rest_' one-off rest alarms from reminder diffs
    ai/
      cards/cardRegistry.ts    # Adds 'propose_workout' card spec
      cards/cardBuilders.ts    # Validates/clamps workout proposal sets, reps, rest, exercises
      context/NutritionContextBuilder.ts  # Injects 7-day training summary & protein timing context

  components/common/           # NEW-SHARED primitives (DESIGN.md compliant)
    Button.tsx
    Stepper.tsx
    SegmentedControl.tsx
    Chip.tsx
    EmptyState.tsx
    Skeleton.tsx
    BottomSheet.tsx

  features/training/
    index.ts                   # Public exports only (Today card, Live layer, Pill, Hub, hooks)
    types/
      training.types.ts        # Canonical TypeScript interfaces (doc 12)
    data/
      exerciseCatalog.ts       # Core bundled catalogue (~120 launch exercises) + lazy index
      exerciseManifest.ts      # Metadata + per-frame CC BY-SA attribution records
      programTemplates.ts      # 6 original generic templates (no trademarks)
      bodyMapPaths.ts          # Vendored MIT paths + viewBoxes from react-native-body-highlighter
    services/                  # Pure TypeScript domain engines (100% unit-tested)
      exerciseSearch.ts
      prDetector.ts
      progressionEngine.ts
      plateCalculator.ts
      warmupCalculator.ts
      rpeCalculator.ts
      muscleAnalytics.ts
      trainingAnalytics.ts
    context/
      TrainingContext.tsx      # Routines, sessions, programs, gyms, custom exercises, settings, cloud sync
      TrainingSessionContext.tsx # Active workout draft, wall-clock rest timer, pause/minimise/recovery
    hooks/
      useTraining.ts
      useTrainingSession.ts
      useRestTimer.ts
      useTrainingAnalytics.ts
    components/
      TrainingTodayCard.tsx
      ActiveWorkoutPill.tsx
      LiveSessionLayer.tsx
      ExerciseArt.tsx
      ExerciseRow.tsx
      BodyMap.tsx
      SetRow.tsx
      NumericKeypadSheet.tsx
      PlateStrip.tsx
      RestDock.tsx
      RestSheet.tsx
      ExerciseSessionCard.tsx
      ExerciseStrip.tsx
      RoutineCard.tsx
      ProgramCard.tsx
      MonthCalendar.tsx
      KcalExplainerSheet.tsx
      ...
    screens/
      TrainingDashboardScreen.tsx
      ExerciseLibraryScreen.tsx
      ExerciseDetailScreen.tsx
      BodyMapExplorerScreen.tsx
      LiveSessionScreen.tsx
      WorkoutCompleteScreen.tsx
      RoutinesProgramsScreen.tsx
      RoutineEditorScreen.tsx
      ProgramDetailScreen.tsx
      WorkoutHistoryScreen.tsx
      SessionDetailScreen.tsx
      StrengthAnalyticsScreen.tsx
      ExerciseProgressScreen.tsx
      MuscleHeatmapScreen.tsx
      TrainingSettingsScreen.tsx
      GymProfilesScreen.tsx
      GymProfileEditorScreen.tsx
      TrainingToolsScreen.tsx
      CustomExerciseScreen.tsx
      ExerciseLicencesScreen.tsx
    modals/
      StartWorkoutSheet.tsx
```

---

## 3. Provider tree & runtime layers

```mermaid
graph TD
  Root["App.tsx"] --> EB["ErrorBoundary"]
  EB --> SAP["SafeAreaProvider"]
  SAP --> HP["HealthProvider (@/context slices)"]
  HP --> TP["TrainingProvider (history, routines, gyms, programs)"]
  TP --> TSP["TrainingSessionProvider (live draft, rest timer)"]
  TSP --> OP["OverlayProvider (ActiveModal + hardware BackStack)"]
  OP --> Main["MainApp"]
  Main --> Tabs["Active Tab: Today · Nomzo · [Scan FAB] · Insights · Profile (Option B)"]
  Main --> OH["OverlayHost (FoodLog, FoodVision, Trackers, TrainingHub slide-in)"]
  Main --> Pill["ActiveWorkoutPill (when live && minimized)"]
  Main --> Live["LiveSessionLayer (Reanimated translateY, zIndex > overlays)"]
```

### Live-session interaction with overlays & tabs
1. **Tab switches:** `handleTabChange` closes `OverlayContext` modals (`closeModal()`). `TrainingSessionProvider` is untouched, so `ActiveWorkoutPill` remains anchored 8 px above `BottomNavBar`.
2. **Opening FoodVision / Scan FAB mid-workout:** If `live && !live.minimized`, `openModal({ type: 'foodVision' })` calls `minimiseSession()` first so the camera opens cleanly and the pill hides while the camera modal is visible; closing the scanner reveals the pill again.
3. **Android back button (`useBackHandler`):**
   - `LiveSessionLayer` registers `useBackHandler(isExpanded, minimiseSession)` — pressing Android Back **minimises** the active workout, never discards it.
   - Local bottom sheets inside `LiveSessionScreen` register higher on the `BackStack` so Back closes the sheet before minimising the session.
   - Sub-screens inside the Training hub use `useSubScreenStack` + `SlideInSubScreen`, matching `ProfileScreen` and `WaterTrackerScreen`.

---

## 4. Finalized navigation architecture (Option B — Approved)

- **Preserved BottomNavBar:** `Today · Nomzo · [Scan FAB] · Insights · Profile` remains completely unchanged; no Training bottom tab is added and `Header` avatar behaviour is preserved.
- **Today Entry & Slide-In Hub:** `TodayScreen` renders `TrainingTodayCard` under *Body & activity*. Tapping the card opens `ActiveModal: 'trainingHub'` inside `OverlayHost` via `SlideInSubScreen`.
- **Internal Training Navigation:** Top-level Training screens (`Dashboard`, `Library`, `Routines`, `History`, `Progress`, `Tools`) share an internal horizontal section switcher backed by `useSubScreenStack` so users navigate freely within the Training module without returning to `Today`.
- **Live Session Independence:** `LiveSessionLayer` and `ActiveWorkoutPill` mount above `OverlayHost` and tabs, ensuring tab switches and Scan FAB overlays never interrupt an active workout.
- **Back Navigation:** Hardware Back closes open bottom sheets → pops internal Training stack / minimises active session → closes `trainingHub` slide-in back to `Today`.

---

## 5. Rest timer & notification architecture

1. **Wall-clock countdown:**
   - `TrainingSessionProvider` stores `restEndsAt: number | null` (epoch ms) and `restDurationSec: number`.
   - Foreground display uses a 500 ms interval **only while `LiveSessionLayer` or `ActiveWorkoutPill` is mounted in `AppState === 'active'`**; remaining seconds = `Math.max(0, Math.ceil((restEndsAt - Date.now()) / 1000))`.
   - Backgrounding clears the JS interval immediately (0 battery drain while backgrounded).
   - On `AppState` transition back to `'active'`, `syncRestFromClock()` recomputes remaining time; if `restEndsAt <= Date.now()`, it marks rest complete cleanly.
2. **Background local notification:**
   - When rest starts, `RestNotificationService.scheduleRestEnd(restEndsAt, exerciseName, setLabel)` schedules a one-off notification via `src/services/notifications/expoNotifications.ts` with deterministic ID `calori_rest_${sessionId}` and `channelId: 'rest_timer'`.
   - Skipping, adjusting `±15 s`, pausing, or finishing the workout cancels/reschedules `calori_rest_${sessionId}` using a monotonic generation counter to prevent async race conditions.
   - `NotificationReconciler` (`src/services/notifications/engine/reconciler.ts`) filters `isReminderId(id)` (`calori_<kind>_...`), and `calori_rest_` is explicitly ignored by reminder reconciliation so `syncSchedules` never cancels an active rest alarm.
3. **Screen keep-awake:**
   - `LiveSessionLayer` activates `useKeepAwake('calorify-live-workout')` from **`expo-keep-awake`** (the single new first-party Expo dependency, SDK 57 matched) only while `isExpanded && settings.keepAwake` is true.

---

## 6. Performance, bundle size & asset loading

1. **Bundle size budget (≤ 6 MB art target):**
   - Full Workout Guide raw SVGs total 24.7 MB (302 × 3 frames).
   - **Optimization strategy:**
     - Strip SVG XML headers and reduce path coordinate precision to 1 decimal place (`svgo` / build-time generator), converting each exercise into a compact TypeScript tuple `[d1, d2, d3]`, which compresses ~60–65% (~8.5 MB raw, ~2.8 MB gzipped in Hermes/Android APK).
     - Bundle the **core ~120 exercises** (including the 42 verified launch exercises) directly in JS chunks loaded lazily via dynamic `import()` when opening `Training` or `ExerciseLibrary`, keeping cold startup TTI impact at **0 ms**.
     - Remaining ~180 niche exercises fetch SVG frame paths on demand (cached to `FileSystem.documentDirectory/exercise_art/`) with immediate equipment-glyph fallback while offline or loading.
2. **Exercise animation performance:**
   - `ExerciseArt` renders 3 `<Path>` layers inside a single `<Svg viewBox="0 0 512 512">` using `Animated.createAnimatedComponent(G)` (or opacity `Animated.View` wrappers) driven by a single Reanimated `useSharedValue` clock (`1.56 s` ping-pong, 72% hold / 28% cross-fade, running on UI thread worklets).
   - Under `useMotionPreference()` (reduced motion), only frame 1 renders statically with zero animation loop.
   - Inside `FlatList` rows (`ExerciseLibraryScreen`), rows render static frame 1 (no simultaneous 30-row animations) and use `memo`, `getItemLayout` (fixed 76 px row height), `initialNumToRender={12}`, `windowSize={7}`, and `removeClippedSubviews`.
3. **Search latency (< 50 ms for 300 exercises):**
   - Pre-normalized search index built once lazily on first search (`name`, `aliases`, `equipment`, `primaryMuscle`, token abbreviation map `db → dumbbell`, `rdl → romanian deadlift`, etc.).
   - Pure array scan over 300 pre-normalized items completes in < 2 ms in Hermes.

---

## 7. Nomzo AI & existing subsystem hooks

1. **`NutritionContextBuilder.ts`:**
   - Receives an optional `trainingSummary` block from `useTraining()` / `TrainingContext` (last 7 days session names, total kcal burned, recent PRs, today's planned workout) wrapped inside `<training_context>` untrusted-data tags.
2. **`cardRegistry.ts` & `RiaCardParser.ts`:**
   - Adds `propose_workout` card (`RiaWorkoutProposalCard`) with strict parser clamps: 1–8 exercises, 1–10 sets, 1–50 reps, 15–600 s rest, max 120 min duration, alias mapping against `exerciseCatalog`, and zero medical claims.
   - `RiaActionCard.tsx` adds `case 'workout_proposal'` rendering `RiaWorkoutProposalCardView` with **Start now** (calls `TrainingSessionProvider.startFromProposal`) and **Save as routine** (calls `TrainingProvider.saveRoutine`).
3. **Gamification (`achievementRules.ts`):**
   - Adds optional `trainingStats` to `GamificationEvaluationInput` for strength milestones (`first_strength_session`, `workouts_10`, `workouts_50`, `workouts_100`, `first_pr`, `volume_10t`), while preserving `first_workout_logged` compatibility via `DailyLog.activities`.
4. **Error handling:**
   - Cloud sync failures never block local workout logging. Sync errors surface a non-blocking status chip (`"Not backed up yet"`) in `WorkoutHistoryScreen` and retry automatically on next connectivity/foreground cycle.
