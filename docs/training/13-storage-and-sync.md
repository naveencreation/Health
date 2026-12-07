# 13: Storage, sync & calorie integration

> Reconciles offline-first training persistence, Firestore schema & security rules, multi-device conflict resolution, account erasure, and Calorify's existing calorie math (`refactor/untangle` @ `5a4d4e1`).
> Zero production files are changed until Stage 5 approval.

---

## 1. Offline-first local storage (`src/services/storage/`)

### 1.1 Scoped AsyncStorage keys (`trainingKeys.ts` -> registered in `keys.ts`)
All user training data uses Calorify's existing `ScopedBases` and `scopedKey(baseKey, uid)` convention (`@calori_${sanitizeScopedUid(uid)}_${cleanBase}`) so multi-account switching and `eraseUserLocalData(uid)` remain isolated.

| Base key (`ScopedBases`) | Contents | Cleared on Logout? | Cleared on Account Erasure? |
|---|---|---|---|
| `training_sessions` | Array/map of `WorkoutSession` | Yes (`logoutKeys`) | Yes (`userKeys`) |
| `training_routines` | Array of `Routine` | Yes (`logoutKeys`) | Yes (`userKeys`) |
| `training_custom_exercises` | Array of custom `ExerciseDefinition` | Yes (`logoutKeys`) | Yes (`userKeys`) |
| `training_gym_profiles` | Array of `GymProfile` + `activeGymId` | Yes (`logoutKeys`) | Yes (`userKeys`) |
| `training_meta` | `{ settings: TrainingSettings, activeProgram: ActiveProgramState \| null, exerciseOverrides: Record<string, ExerciseUserOverride>, activeGymId: string }` | Yes (`logoutKeys`) | Yes (`userKeys`) |
| `training_sync_queue` | Pending Firestore outbox (`{ collection, id, op: 'upsert' \| 'delete', updatedAt }[]`) | Retained until flushed OR cleared if user signs out cleanly without pending account link | Yes (`userKeys`) |
| `training_live_draft` | Single `LiveWorkoutDraft` (strictly local, never synced to cloud) | **Preserved** only while active account matches UID; cleared on switch/logout to avoid cross-user bleed | Yes (`userKeys`) |

### 1.2 Crash/kill persistence & > 6-hour recovery
- Every mutation in `TrainingSessionProvider` (add set, edit weight/reps, toggle check, add/swap exercise, pause/resume, start/adjust rest) schedules an immediate debounced write (≤ 150 ms) to `training_live_draft`, plus an immediate flush on `AppState` `'background'` / `'inactive'`.
- On launch, `TrainingSessionProvider` hydrates `training_live_draft`:
  - If `now - (draft.lastDoneAtMs ?? draft.startedAtMs) > 6 * 3600 * 1000`, surface the **> 6-hour recovery banner/prompt**: *"Unfinished workout from [time] — Continue, Finish at last completed set (`lastDoneAtMs`), or Discard?"*.
  - Tapping **Finish at last set** stamps `endedAt = new Date(draft.lastDoneAtMs ?? draft.startedAtMs).toISOString()` so forgot-to-end overnight sessions do not inflate duration or MET kcal estimates.

---

## 2. Firestore subcollections & security rules

### 2.1 Why dedicated subcollections instead of `DailyLog.activities`
Inspecting `firestore.rules`, `src/services/sync/mergeCloudLogs.ts`, and `src/services/sync/schemas.ts` reveals three hard blockers against storing full training sessions inside `dailyLogs/{date}`:
1. `firestore.rules` enforces array/size caps on `dailyLogs` fields (`activities` capped at 100 items, doc sizes constrained) — nested set arrays across 8 exercises × 5 sets would bloat `dailyLogs` rapidly.
2. `mergeCloudLogs.ts` hydrates only the most recent **90 days** of `dailyLogs`, whereas PR history, strength charts (3/6/12 months), and rep ladders need multi-year lookup.
3. `dailyLogs` merges `activities` at whole-day granularity rather than per-session `updatedAt`.

Therefore:
- **Detailed training records** live in dedicated per-user subcollections under `users/{userId}`:
  - `users/{userId}/workoutSessions/{sessionId}`
  - `users/{userId}/routines/{routineId}`
  - `users/{userId}/customExercises/{exerciseId}`
  - `users/{userId}/gymProfiles/{profileId}`
  - `users/{userId}/trainingMeta/state`
- **Nutrition & streak bridge** writes **at most one idempotent summary `WorkoutActivity`** (`id: 'training_' + session.id`) per completed workout into `DailyLog.activities`.

### 2.2 Proposed `firestore.rules` additions (to be deployed alongside Stage 6)
Matches Calorify's strict `isOwner(userId)` + `keys().hasOnly([...])` validator pattern in `firestore.rules`:

```javascript
match /users/{userId}/workoutSessions/{sessionId} {
  allow read, delete: if isOwner(userId);
  allow create, update: if isOwner(userId)
    && request.resource.data.keys().hasOnly([
      'id', 'date', 'name', 'routineId', 'startedAt', 'endedAt',
      'durationSec', 'exercises', 'totalVolumeKg', 'completedSets',
      'estimatedGrossKcal', 'estimatedNetKcal', 'overlapStepsKcal',
      'countedKcal', 'prCount', 'feeling', 'note', 'backdated',
      'deleted', 'updatedAt'
    ])
    && request.resource.data.id is string
    && request.resource.data.date is string
    && request.resource.data.name is string
    && request.resource.data.durationSec is number
    && request.resource.data.exercises is list
    && request.resource.data.exercises.size() <= 40
    && request.resource.data.updatedAt is string;
}

match /users/{userId}/routines/{routineId} {
  allow read, delete: if isOwner(userId);
  allow create, update: if isOwner(userId)
    && request.resource.data.keys().hasOnly([
      'id', 'name', 'archived', 'exercises', 'lastDoneAt', 'deleted', 'updatedAt'
    ])
    && request.resource.data.exercises is list
    && request.resource.data.exercises.size() <= 40
    && request.resource.data.updatedAt is string;
}

match /users/{userId}/customExercises/{exerciseId} {
  allow read, delete: if isOwner(userId);
  allow create, update: if isOwner(userId)
    && request.resource.data.keys().hasOnly([
      'id', 'slug', 'name', 'exerciseType', 'equipment',
      'primaryMuscle', 'secondaryMuscles', 'level', 'isCompound',
      'defaultRestSec', 'met', 'aliases', 'steps', 'cues',
      'bwFactor', 'isCustom', 'archived', 'deleted', 'updatedAt'
    ])
    && request.resource.data.updatedAt is string;
}

match /users/{userId}/gymProfiles/{profileId} {
  allow read, delete: if isOwner(userId);
  allow create, update: if isOwner(userId)
    && request.resource.data.keys().hasOnly([
      'id', 'name', 'preset', 'equipment', 'barKg',
      'availableBarsKg', 'platesPairs', 'dumbbellMinKg',
      'dumbbellMaxKg', 'dumbbellStepKg', 'machineStepKg',
      'deleted', 'updatedAt'
    ])
    && request.resource.data.updatedAt is string;
}

match /users/{userId}/trainingMeta/state {
  allow read, delete: if isOwner(userId);
  allow create, update: if isOwner(userId)
    && request.resource.data.keys().hasOnly([
      'settings', 'activeProgram', 'exerciseOverrides', 'activeGymId', 'updatedAt'
    ])
    && request.resource.data.updatedAt is string;
}
```

### 2.3 Firestore schema serializers (`src/services/training/trainingSchemas.ts`)
Every subcollection above gets a matching `*ToFirestore()` and `*FromFirestore()` serializer stripping `undefined` values via `sanitizeForFirestore()` (reusing `src/services/sync/schemas.ts`), checked against `firestore.rules` `hasOnly([...])` lists by extending `schemas.test.ts`.

---

## 3. Sync engine & multi-device conflict resolution

### 3.1 Guest & demo account guard
- Consistent with Calorify auth: if `uid` is null/empty (logged out / guest) or `uid.startsWith('demo_')`, **zero Firestore reads or writes occur**. All training features run 100% locally via `ScopedStorage`.

### 3.2 Offline queue & multi-device LWW conflict resolution
- **Soft-delete tombstones:** Deleting a session, routine, custom exercise, or gym profile writes `{ deleted: true, updatedAt: nowISO }` to the sync outbox rather than immediately dropping identity, preventing resurrected ghosts from an offline second device.
- **Per-document LWW:** On app foreground / login hydrate, pull changes where `updatedAt > lastSyncCursor`, compare `remote.updatedAt` vs `local.updatedAt` (ISO-8601 lexicographical / epoch comparison):
  - Newer `updatedAt` wins per document ID (never bulk-overwriting arrays across sessions).
  - If `local` was modified offline while `remote` was untouched, flush local outbox (`SET` / tombstone `SET`).
- **`training_live_draft`:** Intentionally **not synced** mid-workout to avoid two phones fighting over second-by-second rest countdowns and partial checkboxes.

---

## 4. Account switching & erasure (`eraseUserLocalData`)

- Update `logoutKeys(uid)` and `userKeys(uid)` in `src/services/storage/keys.ts` so:
  - Signing out resets in-memory `TrainingProvider` and `TrainingSessionProvider` state immediately and removes scoped keys listed in `logoutKeys(uid)` (plus `training_live_draft` so the next account cannot resume another user's workout).
  - Account deletion runs `eraseUserLocalData(uid)` (`src/services/storage/accountErasure.ts`) and adds cloud batch-deletion for `workoutSessions`, `routines`, `customExercises`, `gymProfiles`, and `trainingMeta` alongside `dailyLogs`, `customFoods`, and `chatHistory`.

---

## 5. `DailyLog.activities` idempotent bridge

1. **Idempotent key:** Every completed `WorkoutSession` writes exactly one `WorkoutActivity` into `DailyLog.activities` (via `logMutations.ts` helper `upsertTrainingActivity(log, activity)`):
   - `id = 'training_' + session.id`
   - `type = 'Strength Training'` (or routine/session name summary)
   - `durationMinutes = Math.round(session.durationSec / 60)`
   - `caloriesBurned = session.countedKcal`
   - `timestamp = session.startedAt`
2. **Cross-midnight attribution rule (FR-9):**
   - A session started at `23:40` on `2026-12-06` and finished at `00:35` on `2026-12-07` belongs strictly to `date = '2026-12-06'` (`startedAt` local `YYYY-MM-DD`).
3. **Edit / backdate / delete propagation:**
   - **Edit session (sets/weight/notes/times):** Recomputes `countedKcal` and updates `DailyLog[session.date].activities` matching `id === 'training_' + session.id`.
   - **Move backdated date (`oldDate -> newDate`):** Removes `training_${session.id}` from `oldDate` and upserts into `newDate`.
   - **Delete session:** Removes `training_${session.id}` from `DailyLog[session.date].activities`, preserving food logs, water logs, and non-training activities untouched.

---

## 6. Calorie integration & step-overlap algorithm (reconciled with existing code)

### 6.1 Audited discrepancies in existing Calorify code
1. `src/services/domain/stepMetrics.ts`: `dayBurnKcal(log)` unconditionally returns `workoutBurnKcal(log) + stepBurnKcal(log?.steps || 0)`, using `KCAL_PER_STEP = 0.04`. If a user walks 500 steps between barbell sets inside a 60-minute Health Connect bucket, adding both sums counts those steps twice unless overlapped steps are deducted.
2. `src/features/nutrition/services/nutritionAnalytics.ts`: `extractLogNutrition(log)` sums only `log.activities` into `burnedCalories` and omits `stepBurnKcal(log.steps)`, causing Today and Nutrition Analytics to show different burned numbers.
3. `src/services/domain/plan.ts`: Daily calorie targets include TDEE activity multipliers (`1.2`–`1.725`).

### 6.2 Exact net-MET formula (`src/services/domain/trainingMath.ts`)
- Basal resting 1.0 MET is already included in Calorify's BMR/TDEE baseline; strength training therefore counts **net MET** ($\text{MET}_{\text{gross}} - 1.0$) with a **`0.85` active-set/rest duty factor**:
  $$\text{estimatedNetKcal} = \text{round}\!\left(\sum_{e \in \text{exercises}} \max(0, \text{met}_e - 1.0) \cdot w_{\text{kg}} \cdot h_e \cdot 0.85\right)$$
- Where $h_e$ is exercise time share proportional to completed sets of the session duration (excluding paused intervals). Exercises with 0 completed sets contribute 0 kcal.

### 6.3 Step-overlap subtraction against hourly `StepLogEntry` buckets (`src/services/domain/stepSessions.ts`)
- For each `StepLogEntry` in `DailyLog.stepLogs` where `entry.source === 'health_connect'` and `entry.startTime` / `entry.endTime` are valid ISO strings:
  - Compute window intersection `[max(sessionStart, bucketStart), min(sessionEnd, bucketEnd)]` in ms.
  - Let $\text{fraction} = \frac{\max(0,\ \text{overlapMs})}{\text{bucketDurationMs}}$.
  - Let $\text{bucketKcal} = \text{entry.caloriesBurned} \text{ if } > 0 \text{ else } \text{entry.steps} \times 0.04$.
  - Sum $\text{overlapStepsKcal} = \text{round}\!\left(\sum \text{bucketKcal} \times \text{fraction}\right)$.
- For `synthetic` (`id: synth_...`) or `manual` step entries lacking reliable `[startTime, endTime]` bounds:
  - No speculative hourly deduction (`overlapStepsKcal = 0`), with `KcalExplainerSheet` noting that manual/synthetic steps lack hourly timestamps.

### 6.4 Final counted workout kcal & transparency sheet
$$\text{countedKcal} = \max\!\left(0,\ \text{estimatedNetKcal} - \text{overlapStepsKcal}\right)$$
- `KcalExplainerSheet` displays **Strength effort (net MET)** − **Overlapping steps deducted** = **Added to daily budget**.

### 6.5 Legacy quick-workout presets (`MovementTrackerCard`) & `plan.ts` policy (Refined Option C2)
- **Align `extractLogNutrition(log)` with `dayBurnKcal(log)`:** Update `extractLogNutrition` (via shared helper in `stepMetrics.ts`) so daily burn totals across `Today` and `Insights` share one canonical calculation.
- **`MovementTrackerCard` legacy strength preset:** Card remains for Cardio/Sports quick-logging (`Cycling`, `Swimming`, `Sports`), while its `"Strength training"` tile routes into the Training module. Any timestamped activity uses the shared `computeStepOverlapKcal()` helper in `trainingMath.ts`.
- **Refined Option C2 policy (Approved):**
  1. Preserve Calorify's existing `plan.ts` TDEE multipliers (`1.2`–`1.725`) for backward compatibility.
  2. Prevent double-counting across Health Connect hourly buckets, manual/synthetic steps, workout sessions, and TDEE activity multipliers.
  3. Expose a configurable Training setting **`addWorkoutKcalToBudget`** (*"Add workout burn to Today's kcal"*), **defaulting to `Off` (`false`)** when the user's TDEE activity multiplier already accounts for regular exercise (`moderate` / `active` / `very_active`), and `On` (`true`) for sedentary/light users.
  4. Distinguish **measured** values (`Health Connect` step buckets) from **estimated** expenditures (net-MET workout burn and manual `0.04 × steps`) across `Today`, `WorkoutComplete`, `SessionDetail`, `Insights`, and `KcalExplainerSheet`.
