# 15: Testing & verification strategy (Training module)

> Extends Calorify's existing baseline (**175 suites / 1,253 tests**, `0` lint errors, per `CLAUDE.md`) and enforces `AGENTS.md` verification ordering.

---

## 1. Mandatory CI / developer command pipeline

Per `AGENTS.md` and `CLAUDE.md`, checks MUST run in this strict order before merging any milestone (`M1`–`M12`):

1. **Type check first (mandatory gate):**
   ```powershell
   npx tsc --noEmit
   ```
   *Do not execute Jest if `tsc --noEmit` exits non-zero.*
2. **Co-located Jest unit & integration suites:**
   ```powershell
   npx jest
   ```
3. **Lint & formatting:**
   ```powershell
   npm run lint
   npm run format:check
   ```
4. **Bundle & asset budget check (at M2 & M12):**
   ```powershell
   npx expo export --platform android
   ```
   Verify asset delta stays within `<= 6 MB` and zero missing attribution manifest entries.

---

## 2. Unit test specifications (`src/services/domain/` & `src/features/training/services/`)

All domain engines are pure TypeScript functions tested in co-located `__tests__/` folders:

| Suite path | Minimum test matrix & invariants |
|---|---|
| `src/services/domain/__tests__/trainingMath.test.ts` | • `e1RM`: `reps === 1` returns `weightKg` exactly (never Epley `1.033x`); `reps >= 13` clamps to `12`; RTS RPE `6.5`–`10.0` half-steps; zero/negative input returns `0`.<br>• `volume`: excludes `'W'` warm-up sets; includes `'N'`, `'D'`, `'F'`; `bodyweight_reps` uses `bodyWeightKg * bwFactor + addedKg`; `assisted` clamps `max(0, bodyWeightKg - assistKg)`.<br>• `resolveDefaultRestSec`: 4-level precedence (`setOverride > routineExercise.restSec > exerciseOverride > 120s compound / 90s isolation`).<br>• **Step overlap (`computeStepOverlapKcal`):** partial hour Health Connect overlap (30 min of 60 min bucket -> 50% deduction), multi-bucket spanning session, cross-midnight session strictly stamped to `startedAt` local `YYYY-MM-DD`, synthetic/manual step entries produce `0` speculative deduction, `countedKcal >= 0`, `dayBurnKcal === extractLogNutrition.burnedCalories`. |
| `src/features/training/services/__tests__/prDetector.test.ts` | Detects all 4 PR types (heaviest weight, best e1RM, best set volume, rep ladder `>= 80% maxWeight`), excludes warm-ups (`'W'`), excludes self session ID when editing history, avoids phantom first-session celebrations when baseline rule applies or marks `prCount` accurately. |
| `src/features/training/services/__tests__/progressionEngine.test.ts` | Double progression: increment when all working sets hit `repMax` and `lastRpe < 9.5`; hold weight at `lastRpe >= 9.5`; step reps `+1` mid-range; linear `5x5` rule; stall detection (`3` non-improving sessions -> `-10%` deload suggestion, rounded by step); **never mutates logged sets automatically**. |
| `src/features/training/services/__tests__/plateCalculator.test.ts` | Greedy decomposition respects limited `platesPairs` inventory (`25, 20, 15, 10, 5, 2.5, 1.25`), `barKg` (`20/15/10`), returns `exact: false` + `nearestLowerKg` / `nearestHigherKg` when unavailable. |
| `src/features/training/services/__tests__/warmupCalculator.test.ts` | Produces `40%×10`, `60%×5`, `80%×3`, `90%×1`, deduplicates identical low weights near bar floor, skips warm-up when working weight equals bar weight. |
| `src/features/training/services/__tests__/rpeCalculator.test.ts` | Converts `RPE 6.0–10.0` <-> `RIR 4.0–0.0`, rounds target loads cleanly to profile step size. |
| `src/features/training/services/__tests__/muscleAnalytics.test.ts` | Credits `+1.0` primary and `+0.5` secondary per working set, excludes warm-ups, classifies 5 heatmap ramp buckets, calculates `"Last trained N days ago"`, identifies under-trained groups (`< target / 3`). |
| `src/features/training/services/__tests__/exerciseSearch.test.ts` | Prefix beats token beats alias rank (`"inc db"` -> Incline Dumbbell Press); abbreviation expansion (`db`, `bb`, `rdl`, `ohp`); AND across groups / OR within group; custom exercises mixed cleanly; **benchmark assertion: search over 300 exercises executes in `< 50 ms`**. |
| `src/features/training/data/__tests__/exerciseCatalogIntegrity.test.ts` | Validates all catalogue items have valid `MuscleId`, non-empty original `steps` and `cues`, valid `met > 1.0`, valid art slug or fallback, and complete CC BY-SA author attribution records when WG art is referenced. |

---

## 3. Sync, security rules & integration tests

1. **Firestore rule parity (`src/services/sync/__tests__/schemas.test.ts` + `trainingSchemas.test.ts`):**
   - Parse `firestore.rules` `hasOnly([...])` arrays for `workoutSessions`, `routines`, `customExercises`, `gymProfiles`, and `trainingMeta` and fail tests if any field produced by `trainingSchemas.ts` (`*ToFirestore`) is missing from `firestore.rules`.
   - Assert `sanitizeForFirestore()` strips all `undefined` properties before write.
2. **Lifecycle & state integration tests:**
   - `TrainingSessionContext.test.tsx`:
     - Tab switching across `Today`, `Nomzo`, `Insights`, and `Profile` does NOT discard active session (`ActiveWorkoutPill` remains mounted above `BottomNavBar`).
     - Under Option B, Back button inside `TrainingHub` pops internal screens before closing `trainingHub` back to `Today`; Back while `LiveSession` is expanded minimises to the pill without discarding.
     - Opening `FoodVision` auto-minimises an expanded live session and restores pill on close.
     - Force-kill draft reload with `now - lastDoneAtMs > 6 h` surfaces recovery prompt and honors `"Finish at last set"`.
     - Finishing session twice (double-tap) creates only one `WorkoutSession` and one idempotent `DailyLog.activities['training_' + id]`.
     - **Option C2:** `addWorkoutKcalToBudget` defaults `false` for Moderate/Active TDEE multipliers and `true` for Sedentary/Light; `Today` and `Insights` report identical daily burn figures and distinguish measured Health Connect steps from estimated workout burn.
   - `TrainingSync.test.ts`:
     - Guest and `demo_` UIDs perform `0` Firestore calls.
     - Offline delete writes soft-delete tombstone and prevents stale device resurrection.
     - LWW merges newer remote `updatedAt` without clobbering newer local sibling documents.
     - `eraseUserLocalData(uid)` clears all `training_*` keys including `training_live_draft`.
   - `NotificationReconciler.test.ts` update:
     - Running `syncSchedules` never cancels active `calori_rest_${sessionId}` notifications.
   - `cardBuilders.proposeWorkout.test.ts` & `NutritionContextBuilder.training.test.ts`:
     - Clamps malformed AI JSON (`> 8` exercises, `> 50` reps, unknown IDs via alias fallback, injects `<training_context>` safely).

---

## 4. Jest environment mock requirements

Per `CLAUDE.md`, Calorify's shared Jest environment has specific mock constraints to account for cleanly inside training test suites:
- **`firebase/firestore` mock gaps:** The shared mock does not provide `writeBatch`, `deleteField`, `orderBy`, or `limit`. Training sync modules (`trainingSync.ts`) should accept injected Firestore adapters (`TrainingSyncAdapter`) or mock those methods explicitly inside `trainingSync.__tests__/`.
- **`expo-keep-awake` (introduced at M7):** Add a Jest mock (`useKeepAwake: jest.fn()`, `activateKeepAwakeAsync: jest.fn()`, `deactivateKeepAwake: jest.fn()`) when `expo-keep-awake` is installed so component tests rendering `LiveSessionLayer` run in Node Jest.
- **`expo-notifications` & `expo-haptics`:** Reuse Calorify's existing mock helpers so `RestDock` / `useRestTimer` tests assert scheduled notification trigger timestamps and cancellation IDs deterministically using `jest.useFakeTimers()`.

---

## 5. Physical-device QA checklist (pre-release)

Because Jest + simulators cannot verify OS power management, Health Connect IPC, or real touch feel:
- [ ] **Android Doze & background rest alarm:** Start 90 s rest timer, lock screen, verify `rest_timer` channel notification fires within expected OS tolerance and UI catches up immediately upon unlock (`syncRestFromClock`).
- [ ] **Health Connect step overlap:** Walk ~500 steps on-device inside the same hour as a 45-min logged dumbbell session, verify `overlapStepsKcal` deduction matches Health Connect hourly bucket proportions in `KcalExplainerSheet`.
- [ ] **Android hardware Back behavior:** Pressing Back inside `NumericKeypadSheet` closes only the sheet; pressing Back inside expanded `LiveSessionScreen` **minimises** to `ActiveWorkoutPill` (never discards).
- [ ] **One-handed operation & keypad ergonomics:** Log a full 4-exercise Push session (12 sets) one-handed on a ~360 dp phone width (`−/+` steppers, custom keypad, rest dock `−15/+15 s`).
- [ ] **Accessibility & text scaling:** Enable TalkBack / VoiceOver and `130%` system font size across `TrainingDashboard`, `LiveSessionScreen`, `BodyMapExplorer` (verifying muscle chip fallback), and `BottomNavBar` (confirming zero clipped labels).
- [ ] **Cold start latency:** Profile app launch before/after M2 dynamic `import()` catalogue chunk to verify `0 ms` regression on Today screen startup.
