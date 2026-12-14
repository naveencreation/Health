# 01: Codebase analysis (Calorify and GymMane)

Sources:
- Calorify: `D:\Code\Naveen\Personal\Health` @ `5a4d4e1` (branch `refactor/untangle`).
- GymMane: `naveencreation/GymMane` @ `main`. It is byte-identical to upstream `InlitX/GymMane` (GitHub compare: 0 ahead, 0 behind). The local clone is in `D:\Code\Naveen\Personal\_reference\naveencreation_GymMane`.

Everything here was verified in source unless marked *[inference]*.

---

## Part A: Calorify

### A1. Stack and structure
- **Platform:** Expo SDK 57, React Native 0.86 (New Architecture), React 19.2, TypeScript 6 strict, path alias `@/*`.
- **UI libraries:** Reanimated 4.5, react-native-svg, expo-image, Ionicons.
- **Firebase:**
  - The JS SDK 12 handles Auth, Firestore and Storage (`src/services/firebase.ts`).
  - `@react-native-firebase` is used only for Analytics and Crashlytics (`src/services/monitoring.ts`).
- **Source layout:**
  - Domain features live in `src/features/<domain>/` (hydration, movement, weight, nutrition, onboarding, gamification, subscription, insights, health, ria).
  - Pure rules live in `src/services/domain/`.
  - Tab shells are in `src/screens/`; shared UI is in `src/components/`.
- **Dependency rules** (CLAUDE.md):
  - `services/*` never imports `features/*`.
  - Screens read state only through the `@/context` slice hooks.
  - The import graph has 0 cycles.

### A2. Navigation (no router)
- **Tabs:** `App.tsx:43` keeps `activeTab: 'today'|'ria'|'analytics'|'profile'` in state and mounts only the active tab (`:450-477`).
  - `BottomNavBar.tsx` lays out Today · Nomzo · **[camera FAB]** · Insights · Profile. The bar is `BASE_BAR_HEIGHT = 64`.
  - Scroll offsets are kept in refs (`:47-55`).
- **Overlays:** `src/navigation/OverlayContext.tsx` plus `OverlayHost.tsx`.
  - There are 10 `ActiveModal` members (`types.ts:3-13`), and only one overlay can be open at a time.
  - Slide-in trackers (`SLIDE_IN_MODALS`: waterTracker, weightTracker, stepTracker, goals) render through `SlideInSubScreen` with `zIndex 200`.
- **Back handling:** one `hardwareBackPress` listener calls registered handlers newest-first (`OverlayContext.tsx:63-72`). Screens register with `useBackHandler(active, onBack)`.
- **Tab switches close overlays.** `handleTabChange` calls `closeModal()` (`App.tsx:319-332`). **Consequence for training:** a live workout must not be held in overlay state.
- **Nested sub-screens:** `useSubScreenStack` (`src/navigation/useSubScreenStack.ts:28-89`), used by Water, Weight, Analytics and Profile.
- **Floating elements:** there is no persistent cross-screen floating element. The closest precedent is `FirstMealWalkthrough`, mounted at app level after the SafeAreaView (`App.tsx:491`) and positioned against `BASE_BAR_HEIGHT`.
- **Toasts:** in-screen undo toasts use `useUndoToast` (4500 ms).

### A3. Today dashboard
`TodayScreen.tsx:72-103` stacks:
1. `Header`
2. `TopDateStrip`
3. `HeroCalorieCard` (eaten / burned / remaining)
4. `MealSection`
5. `TodayMetricGrid`: a "Body & activity" 2×2 grid of Steps, Water, Weight and BMI tiles (`TodayMetricGrid.tsx:107-219`). Each tile calls `openModal({type:'…Tracker'})`.

### A4. State, persistence and sync
**The store**
- `HealthProvider` (`src/context/HealthContext.tsx`, about 1.5k lines) owns auth, goals and logs.
- Every log mutation is a pure reducer in `src/services/logs/logMutations.ts`, applied through `commitLogs`.
- Consumers read the `useAuth`, `useGoals`, `useDailyLog` and `useFoodData` slices from `@/context`.

**Local persistence**
- The whole logs map goes to AsyncStorage `@calori_daily_logs_${uid}`.
- Per-user settings go through `ScopedStorage` (`@calori_${uid|guest}_${key}`, `src/services/storage/scopedStorage.ts`).
- All key strings are in `src/services/storage/keys.ts`. Account deletion erases the `userKeys` list (`:115-126`) and the scoped prefix (`accountErasure.ts:27-36`).
- **Logout does not clear ScopedStorage** (DATA_FLOW §4.2).

**Cloud sync: daily logs**
- `LogSync` waits 1 s after the last edit, then sends the changed dates to `users/{uid}/dailyLogs/{date}` with `merge:true`.
- Writes happen only when `canSync` allows (`src/services/sync/canSync.ts:7-14`: signed in, not a guest, not `demo_`) and after hydration has finished.
- `mergeCloudLogs` decides the merge. Meals and **activities take the cloud list when it is non-empty** (`mergeCloudLogs.ts:49-52`). Only the 90 most recent docs are read (TD-C1).

**The pattern to copy for a separate collection: custom foods**
- State plus a ref (`HealthContext.tsx:212-216`) and a local persist (`:734`).
- Writes are an immediate `setDoc` guarded by `canSync` (`:1020-1048`); deletes use `deleteDoc` (`:1051-1068`).
- Hydration reads with `getDocs` and replaces local data when the result is non-empty (`:424-436`).
- Account deletion purges the subcollection list at `:1297`: `['dailyLogs','customFoods','chatHistory']`.

**Rules**
- `firestore.rules` validates every document with `keys().hasOnly([...])` plus caps.
- `DailyLog.activities` is capped at 100 items (`:115`), but the item contents are **not** validated.
- `src/services/sync/schemas.ts` is the only place that decides which keys reach Firestore. `schemas.test.ts` parses the rules' `hasOnly` lists and checks they agree.

### A5. Existing workout tracking
- **Type:** `WorkoutActivity {id, name, durationMinutes, caloriesBurned, loggedAt}` (`src/types/index.ts:44-50`), stored in `DailyLog.activities`.
- **Reducers:** `addWorkout`, `updateWorkout` and `removeWorkout` (`logMutations.ts:325-372`). They do not clamp future dates; this is deliberate, per the header comment. The store versions always use `selectedDate` (`HealthContext.tsx:921-943`).
- **The only UI:** `MovementTrackerCard` (`src/features/movement/components/MovementTrackerCard.tsx`).
  - 8 presets with a hardcoded kcal/min (`:26-35`).
  - Emoji icons (`:39-56`), which breaks the Ionicons rule.
  - A local RN `Modal` form (`:368-470`).
  - It is mounted **only** inside `StepTrackerScreen` (`:157`). So workout logging is reached through Today → Steps → Step Tracker → "+ Workout". Nothing on Today, Insights or Nomzo shows workouts.
- **Other consumers of `activities`:**
  - the streak (`computeStreak`, `HealthContext.tsx:120-145`)
  - the reminder planner's streak skip (`planner.ts:155`)
  - the `first_workout_logged` achievement (`achievementRules.ts:175-192`)
  - the sample-data purge (`schemas.ts:31-40`)

### A6. Calorie model
**Plan**
- BMR is Mifflin-St Jeor (`src/services/domain/plan.ts`, `calculateBmr`).
- TDEE = BMR × `ACTIVITY_MULTIPLIERS` (sedentary 1.2 / light 1.375 / moderate 1.55 / very 1.725, `plan.ts:69-74`). The onboarding activity answer reaches the plan through `toBiometricsInput` (`onboardingAnswers.ts:100-110`); the default is moderate.
- The budget is TDEE adjusted for the goal and pace, then raised to the calorie floor (`plan.ts:222-236`).

**Daily burn**
- `dayBurnKcal(log) = Σ activities.caloriesBurned + round(steps × 0.04)` (`src/services/domain/stepMetrics.ts:42-49`).
- Remaining = budget − eaten + burned (`nutritionMath.ts:113-120`). In other words, logged activity "earns back" calories **on top of** a budget that already includes an activity multiplier.

**No overlap guards**
- Nothing prevents a logged walk and its own steps from both counting. The analysis and the fix are in doc 13 §6.
- `nutritionAnalytics.ts:36-41` computes burned from activities only, which is inconsistent with the rest.

**Steps**
- Health Connect step records are bucketed into one `StepLogEntry` per local hour, with `startTime`/`endTime` and the id `hc_<date>_<hh>` (`src/services/domain/stepSessions.ts`).
- Manual steps live in one `manual` entry with no time window.

### A7. Health Connect
- Reached only from `src/features/health/` and only on Android. It is called only from `StepTrackerScreen`.
- It reads steps only. The manifest declares only `health.READ_STEPS` (`app.json:29`).

### A8. Nomzo (Ria) AI coach
**Calling the model**
- The user supplies their own Gemini key. The UI goes through the `AIService` facade, and only `providers/GeminiProvider.ts` touches the network.
- User text goes through `AIInputValidator`.

**Cards**
- The model emits `ria_action` JSON. `RiaCardParser` clamps it and applies the safety floors.
- The card table is `cardRegistry.ts` (8 rows), with builders in `cardBuilders.ts` and views in `src/features/ria/cards/RiaActionCard.tsx`.

**Context**
- `NutritionContextBuilder` (`:22-115`) includes steps but **no workouts and no burn**. The only workout-related fact is `workoutTiming`, which is extracted by regex.

### A9. Notifications and haptics
**Reminders**
- `registry.ts` is the one `ReminderKind` table.
- `planner.ts` is pure; `reconciler.ts` diffs only ids that start with `calori_`.

**One-off notifications**
- `NotificationService.scheduleNotification({triggerSeconds,…})` exists (`notificationService.ts:73-107`), and `cancelScheduledNotificationAsync` is in the adapter.
- `runLegacyMigrationIfNeeded` cancels every non-`calori_` notification once.
- `cancelAllAndReset` (logout/delete) cancels everything.

**Haptics:** `src/utils/haptics.ts` wraps expo-haptics (selection, impact ×5, success, warning, error, global toggle). It is used in about 35 files.

### A10. Insights (Analytics tab)
**Structure**
- Weekly paging. One `buildMetricSeries` per metric: calories, steps, water, weight (`metricRegistry.ts:34-76`).
- A summary card, then four category cards (Eating, Hydration, Activity, Body) built from `InsightSectionHeader`, `CalorieWeekSection`, `GoalWeekSection` and `WeekBarChart` in `report/`. `InsightCategoryDetail` (Week, Month, Year) slides in for detail. Pure helpers: `calorieTakeaway`, `goalTakeaway`, `macroShares`, `categoryHighlights`, `workoutCount` in `services/insights/`.

**Charts available**
- In `InsightCharts.tsx`: `GoalBarChart`, `TrendLineChart`, `StackedMacroChart`, `WaterAreaChart`, `ChartTooltipCard`.
- In `report/`: `CalorieWeekSection`, `GoalWeekSection`, `WeekBarChart`, `ChartTypeToggle`, `ReportFrame` (timeframe tabs plus the Pro gate).
- In `common/`: `RadialGauge`, `AnimatedSvgRing`, `AnimatedProgressBar`.

**Lists:** there is no FlashList. The only `FlatList` is in `FoodLogModal`; everything else is ScrollView plus map (TD-M16).

### A11. Gamification and Pro
- **Achievements:** 11 rules (`achievementRules.ts`), evaluated when `AchievementCenterScreen` mounts and persisted per user.
- **Pro:** `EARLY_ACCESS = true` (`paymentService.ts:8`), so everyone is Pro. The Pro gate covers only monthly and yearly report timeframes.

### A12. Design system
`DESIGN.md` defines the "Architectural Modernist" look:
- Linen canvas `#FAF9F6` and white cards.
- **10 px continuous radius, 1 px whisper border, no shadows.**
- Urbanist only (Kurale only for the wordmark). Ionicons only.
- Reanimated `withTiming` press feedback (scale 0.96).

Domain colours:
- terracotta for calories and burn
- green for protein only
- tangerine for steps
- sky for water
- rose for weight

Not in the design system yet:
- **no training colour**
- **no shared Button, Stepper, SegmentedControl or EmptyState** (they are built inline each time)
- `WheelPicker` exists in onboarding

### A13. Dependencies relevant to training

| Status | Packages |
|---|---|
| Present | expo-haptics, expo-notifications, react-native-svg, Reanimated 4 + worklets, expo-image, expo-file-system, expo-secure-store, react-native-keyboard-controller, react-native-health-connect, zustand (installed but unused) |
| Absent | expo-keep-awake, expo-av/video, lottie, flash-list, expo-sqlite, expo-task-manager / background-fetch, expo-linear-gradient |

### A14. Testing standard
- **Order:** `npx tsc --noEmit`, then Jest. Jest currently runs 175 suites and 1270 tests (2026-12-06).
- **Lint:** 0 errors.
- **Placement:** tests sit in co-located `__tests__/` folders.
- **Required coverage:** pure `services/` modules must be unit-tested, and any formula change needs a test.
- **Mocks:** the shared Firestore mock lacks `writeBatch`, `deleteField`, `orderBy` and `limit`.

### A15. Calorify limitations that matter for training
1. Workouts are buried and coarse. There are no sets, reps or exercise identity, and the kcal/min values are guessed.
2. There is no double-count guard between steps and workouts, and none between logged activity and the activity multiplier.
3. `DailyLog.activities` is not the right place for rich sessions:
   - its 100-item cap applies
   - the merge takes the cloud list
   - only 90 docs hydrate
4. Overlays don't survive tab switches.
5. There is no keep-awake, no virtualized lists, and no generic chart primitives beyond the Insights set.

---

## Part B: GymMane

### B1. Stack and architecture
**Platform**
- Flutter/Dart, Android first, plus iOS, web (self-hosted), Wear OS and iOS widgets.
- GPL-3.0-only plus an ADDITIONAL_TERMS §7(b) attribution term.

**State**
- One `FitState` ChangeNotifier: `abstract class FitCore` (`lib/state/fit_core.dart`) plus 20 `part` mixins:
  - training: Workout, Stats, Routines, Library, Tools, Circuit, Places, Recovery
  - logging and records: Measures, Timeline, Notes, Moments, Nutrition, Steps, Health
  - app: Awards, Report, Settings, GymPass
- There is no state package.

**Navigation**
- A string `fit.route` drives a switch in `lib/app/app_shell.dart` (`_screen()`, about lines 693-757).
- `pushRoute` keeps a back stack.
- The phone bottom bar has Home · Progress · **[Start]** · Exercises · Profile. Long-pressing Start opens `showStartSheet`.

**Storage**
- All state is **one JSON string in SharedPreferences under `gymmane_v1`** (`lib/services/local_store.dart`).
- The save is debounced 400 ms, but is immediate when a session starts or the app is backgrounded.
- Each finished workout's JSON is cached (Expando), so a save does not re-encode the whole history.
- Media files go in app documents. Backups are a zip.

### B2. Screens
There are 41 top-level files plus 9 nutrition sheets. The training-relevant ones:

| Screen | What it does |
|---|---|
| home_screen | Weekday strip, today's plan, week, routines, recommendations |
| start_sheet | Start today's or a planned routine, pick exercises, focus, or log a past workout |
| train_screen | Tap muscles on the body map → suggested picks → start |
| session_screen | Live logger (see B5) |
| workout_view_screen | Logged workout, read-only, with an edit option |
| history_screen | Past workouts |
| progress_screen | Volume, records, heatmap, muscle map, recovery, muscle goals, bodyweight |
| trend_screen | Trend chart for one metric |
| recap_screen | Monthly recap |
| exercises_screen | Library with search and filters (muscle, equipment, level, archived), body zones, custom exercises |
| exercise_detail_screen | Animated art, steps, history, goals, notes, weight stack, progression rule, media |
| routines_screen | Routines, weekly plan, rotation, day moves, plan import |
| routine_edit_screen | Edit a routine: planned sets, rest, supersets, jump sets, alternates, ladders |
| circuit_screen | Circuit builder and player |
| places_screen | Gym equipment profiles |
| tools_screen | 12 calculators |
| tool_detail_screen | One calculator |
| awards_screen | Awards |

Out of scope for training: notes/journal, measures, timeline/compare/moments (photos), recovery sessions, routes (GPX), gym passes, sticker/share, nutrition (9 sheets), onboarding, settings, about. Details are in doc 02.

### B3. Data models (`lib/models`)
**Exercise and logged workouts**
- `Exercise{id,name,primary,secondary[],equipment,difficulty,art,steps[],mode('',cardio,time),aliases[],kind('',sport,calisthenics)}`.
- `SetKind {normal, warmup, drop, failure, restPause, cluster}`.
- `LoggedSet{reps,left?,right?,note,weight,kind,rpe?,sec?,km?}`. RIR = 10 − RPE. Warm-up sets are excluded from stats.
- `LoggedExercise{id,name,primary,sets,incline?,kcal?}`.
- `LoggedSession{date,durationSec,exercises,routineId?,name?,hrAvg?,hrMax?,sleep?,energy?,stars?,strain?,deload}`.

**Live session**
- `SessionSet{reps,repsR?,goal?,note,rest?,weight,done,half,rpe?,sec?,km?,kind}`.
- `SessionExercise{…,linkedNext (superset),jumpNext,swappedFrom?}`.

**Planning**
- `Routine{id,name,group,color,archived,exerciseIds,plan: Map<exId,List<PlannedSet>>,rest,chained,jumped,ladders,alts,exerciseNotes}`.
- `PlannedSet{reps?,repsMax?,weightKg?,kind,sec?,km?}`.
- `ProgressRule{kind: manual|linear|double|volume|amrap, low=8, high=12, sets=3, maxSets=5, fails=3, deloadPct=10, maxRpe=0}`.
- `Circuit{steps[{exerciseId,work,rest}],rounds,roundRest}`.

**Gym**
- `GymPlace{equipment set, plates Map<kg,pairs>, bar?, dumbbells[]}`.

**Records**
- PRs are **computed, not stored**: `PrKind {weight,distance,time,reps}`.

### B4. Exercise catalogue
- **515 exercises** in `lib/catalog/exercise_catalog.dart` (320 KB Dart const; I parsed and counted them).
- **Primary muscles:** 14.
- **Equipment:** Bodyweight 165, Dumbbell 72, Barbell 65, Machine 55, Cable 44, Band 29, Kettlebell 26, Other 23, Rings 19, Weighted 17.
- **Difficulty:** Beginner 281, Intermediate 174, Advanced 60.
- **Steps:** 3–5 per exercise.
- **Other catalogue files:** 225 alias keys, 169 merge redirects, 372 openGym/ExerciseDB numeric id mappings, Garmin FIT categories, and translations for 5 languages.
- **Programs:** 13 templates (`lib/catalog/program_templates.dart`): Full Body, Push Pull Legs, Arnold Split, Upper Lower, ABCD, ABCDE, StrongLifts 5×5, Starting Strength, Recommended Routine, No Kit, and three calisthenics progressions.
- **Provenance problem:** 188 of the 206 seven-character ids, and 782 of their 928 instruction lines, match **ExerciseDB v1** word for word, with no attribution. See doc 04.

### B5. The live session (the heart of the app)
**Set row**
- Shows reps (or L/R reps), weight, time or distance.
- Each cell is a stepper: ±1 rep, ±1 weight step, ±15 s or ±60 s. Tapping a value opens a **ruler picker** with snapping and haptic ticks.
- Limits: 100 reps, 700 kg.

**Previous performance:** a "previous" column shows the same set index from last time. Tapping it copies the values.

**Gestures**
- Swipe right duplicates the set; swipe left deletes it. Both offer undo.
- Long-press opens the set-kind sheet.
- An RPE cell shows when RPE logging is enabled.
- Rest can be overridden per set.
- Barbell exercises show a plates-per-side hint.

**Supersets and order**
- `linkedNext` chains exercises, and the session moves through the chain in turn.
- The rest starts only after a whole round of the chain.
- The order can be dragged.

**Session controls**
- A session lock prevents accidental edits.
- A 5-second start countdown.
- Auto-advance runs 0.9 s after a set, or 3.5 s if waiting for an RPE entry.
- The session auto-finishes 1.5 s after the last set.
- "Race" compares volume with the last session of the same routine.

### B6. Rest timer
**Counting**
- It uses the **wall clock**: it stores `restEndsAt`, and remaining = ceil((endsAt − now)/1000).
- A 1 s ticker only repaints.
- Pausing freezes the remaining time (`restFrozen`).

**Which rest applies** (first match wins):
1. the per-set override
2. the mini rest (20 s), for rest-pause or cluster sets
3. the change-exercise rest (0 = off)
4. the routine's rest for that exercise
5. the exercise's own rest
6. the global default, 90 s

**Background**
- It schedules an alarm-clock-mode notification (id 1001) and asks for the exact-alarm permission.
- A generation counter prevents races between schedules.
- On returning to the foreground, `syncRest()` closes or resumes the timer.

**Alarm styles:** loud (alarm channel plus full-screen intent), quiet (vibrate pattern `[0,350,180,350,180,600]`), or vibrate only.

**Controls:** adjust clamped to 5–600 s; +15 s and skip are also available from the notification.

**Ongoing notification:** on Android 16 a promoted "Live Update" with segmented progress. On iOS a Live Activity.

### B7. Persistence and recovery
- The live session is saved inside the state blob (`live`, `liveStart`, `liveElapsed`, `livePaused`).
- Elapsed = `elapsedBefore + (now − runningSince)`.
- If the app is relaunched and the session has been running for more than 6 h, it is treated as forgotten: it gets +3 h of elapsed time and is paused.
- Otherwise the app reopens straight into the session.
- "End at last set" (`lastDoneAt`) handles a forgotten finish. `continueSession` undoes a finish.

### B8. Progression
- **Defaults:** 3×10 at 20 kg when there is no history.
- **Weight step:** kg steps 0.5–5 (default 2.5); lb steps 1–10 (default 5). Machines with a stack snap to it.

**Rules by progression kind**

| Kind | Rule |
|---|---|
| Linear | All target reps hit → add one step. Otherwise hold. After the stall limit → deload. |
| Double / volume | If every set reached the top of the range: volume kind adds a set (up to `maxSets`); otherwise add one step and reset to `low` reps. If not at the top yet: +1 rep per set. |
| AMRAP | Open set hit target → +1 step. Open set reached ≥ 2× target → +2 steps. |

**Limits and deloads**
- RPE cap: if any set went over `maxRpe`, the weight is repeated instead of raised.
- Deload weight = round(w × (100−pct)/100 / grid) × grid, and always at least one step lower.
- Scheduled deload weeks (every 4/5/6/8 weeks) keep half the sets and use ×0.9 weight.

**Calisthenics ladders:** reaching 3×8 twice in a row suggests the next exercise on the ladder.

### B9. Records and analytics
**PRs**
- A set counts as a record if it beats the previous best on any of:
  - e1RM
  - heaviest weight
  - best single-set volume
  - a new rep/weight combination on the "ladder" (only when weight ≥ 80% of the best)
- Assisted exercises score on the least assistance.

**e1RM**
- Epley, `w × (1 + r/30)`.
- When RPE is logged (reps 1–12, RPE 6–10), an RTS percentage table is used instead.
- Bug: a single rep returns 1.033× the weight.

**Volume and muscle sets**
- Volume counts working sets only.
- Sets per muscle: +1 for the primary and +0.5 for each secondary, against a goal of 12 per muscle per week.
- Heat = clamp(sets / (goal × days/7)).

**Fatigue and recovery**
- dose × e^(−h/τ), with per-muscle recovery hours from 36 to 72.

**Other analytics:** calendar heatmap, relative strength (e1RM ÷ bodyweight, with per-sex thresholds), lift balance ratios, readiness, race.

**Calories:** estimated **only for walking and running**, using ACSM VO₂ equations. There is no MET model for lifting.

### B10. Tools
12 calculators:
- **1RM**
- **BMI** and **Calories:** both duplicate Calorify
- **Body fat** (US Navy) and **FFMI**
- **Plates:** greedy, limited by the gym's plate stock. Default kg plates 25/20/15/10/5/2.5/1.25; bars 20/15/10.
- **Warm-up:** 40%×10, 60%×5, 80%×3, 90%×1
- **RPE load**, **DOTS**, **Wilks**, **Protein**, **Water**

### B11. Art and body map
**Exercise art**
- 473 `.txt` files in `assets/art/`, 27 MB in total.
- Each line is one SVG path `d` string, one frame per line, on a 512×512 canvas. 388 files have 3 frames and 85 have 2.
- They are rendered by a CustomPainter, tinted with the theme colour, in a **ping-pong loop over 1.56 s: 72% hold, then a 28% cross-fade**.
- Users can replace the art with their own photo, GIF or video.

**Body map**
- Hard-coded SVG path strings, male (116 KB) and female (160 KB), front and back in one 535×462 viewBox.
- 14 fill regions and 13 hit regions. Hit testing uses `Path.contains`.
- **The source is not stated.**

### B12. Out-of-scope subsystems found
- Platform: folder-based device sync (Syncthing/Nextcloud zip merge), a self-host Dart server, a read-only MCP server, a Wear OS app (Bluetooth RFCOMM link), iOS widgets and Live Activity, NFC tags, Quick Settings tiles.
- Data: GPX/FIT routes, FIT export for Strava, CSV import from about 15 apps, PDF reports.
- Extras: a voice coach, gym passes, a nutrition module with a 561-food TSV and photos (provenance not stated), and offline "AI" that works by copying prompts out and pasting replies back.

### B13. GymMane limitations and weaknesses
1. **Licensing and provenance gaps:** ExerciseDB text without attribution, a body map and about 88 art files with no stated source, and no in-app attribution screen.
2. **Monolithic state:** one 20-mixin notifier and one JSON blob. Every save re-serialises the whole state (cached per workout), and there is no per-record sync.
3. **Calories:** no lifting calories, so a gym session never adds to energy balance.
4. **Settings overload:** 40 or more settings, with power-user defaults. Its onboarding is generic.
5. **e1RM bug:** a single rep returns 1.033× the weight instead of the weight itself.
6. **Unbounded scope:** nutrition, routes, passes and so on dilute the training UX. Several features are hidden behind long-presses.
