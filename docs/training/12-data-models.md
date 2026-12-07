# 12: Data models & training algorithms

> All domain models are pure TypeScript interfaces aligned with Calorify's existing `src/types/index.ts` conventions (dates as local `YYYY-MM-DD`, timestamps as ISO-8601 strings, weights stored internally in **kg** regardless of display unit `kg` / `lbs`).

---

## 1. Core TypeScript interfaces (`src/features/training/types/training.types.ts`)

### 1.1 Exercise catalogue & taxonomy
```typescript
export type TrackingType =
  | 'weight_reps'
  | 'bodyweight_reps'
  | 'assisted'
  | 'duration'
  | 'distance_duration';

export type EquipmentType =
  | 'Barbell'
  | 'Dumbbell'
  | 'Cable'
  | 'Machine'
  | 'Kettlebell'
  | 'Band'
  | 'Bodyweight'
  | 'Cardio'
  | 'Other';

export type ExerciseLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export type MuscleId =
  | 'chest'
  | 'upper-back'
  | 'lower-back'
  | 'deltoids'
  | 'trapezius'
  | 'biceps'
  | 'triceps'
  | 'forearm'
  | 'abs'
  | 'obliques'
  | 'quadriceps'
  | 'hamstring'
  | 'gluteal'
  | 'adductors'
  | 'calves';

export interface ExerciseDefinition {
  id: string;                 // e.g., 'bench-press' or 'cex_17335...'
  slug: string;               // matches art folder or 'custom'
  name: string;
  exerciseType: TrackingType;
  equipment: EquipmentType;
  primaryMuscle: MuscleId;
  secondaryMuscles: MuscleId[];
  level: ExerciseLevel;
  isCompound: boolean;        // drives 120s vs 90s global rest fallback
  defaultRestSec?: number;    // optional catalogue override
  met: number;                // 2024 Compendium of Physical Activities gross MET
  aliases: string[];
  steps: string[];            // 3-5 original plain-language steps
  cues: string[];             // 1-2 form cues
  bwFactor?: number;          // fraction of bodyweight moved (default 0.65 for push/pull bw)
  isCustom?: boolean;
  archived?: boolean;
  updatedAt?: string;         // ISO timestamp for custom exercises
}
```

### 1.2 Workout sets, sessions & live draft
```typescript
export type SetKind = 'N' | 'W' | 'D' | 'F'; // Normal, Warm-up, Drop, Failure

export interface WorkoutSet {
  id: string;
  kind: SetKind;
  weightKg?: number;          // added load for bodyweight_reps; assistance for assisted
  reps?: number;
  durationSec?: number;       // duration / distance_duration
  distanceKm?: number;        // distance_duration
  rpe?: number;               // 6.0 - 10.0 in 0.5 steps (RIR = 10 - RPE)
  done: boolean;
  completedAt?: string;       // ISO timestamp (used for >6h recovery "last completed set")
  restOverrideSec?: number;
}

export interface SessionExercise {
  uid: string;                // unique instance ID in this session (allows duplicate exercises)
  exerciseId: string;
  name: string;
  primaryMuscle: MuscleId;
  exerciseType: TrackingType;
  restSec: number;            // resolved default for this exercise in this session
  repMin?: number;
  repMax?: number;
  supersetGroup?: string | null; // e.g., 'A', 'B'
  notes?: string;
  swappedFromExerciseId?: string;
  sets: WorkoutSet[];
}

export type SessionFeeling = 'easy' | 'okay' | 'hard';

export interface WorkoutSession {
  id: string;                 // idempotency key: bridges to DailyLog.activities as `training_${id}`
  date: string;               // local YYYY-MM-DD of startedAt (FR-9 cross-midnight rule)
  name: string;
  routineId?: string | null;
  startedAt: string;          // ISO string
  endedAt: string;            // ISO string
  durationSec: number;
  exercises: SessionExercise[];
  totalVolumeKg: number;      // cached working-set volume
  completedSets: number;
  estimatedGrossKcal: number;
  estimatedNetKcal: number;
  overlapStepsKcal: number;   // computed step overlap inside [startedAt, endedAt]
  countedKcal: number;        // max(0, estimatedNetKcal - overlapStepsKcal)
  prCount: number;
  feeling?: SessionFeeling;
  note?: string;
  backdated?: boolean;
  updatedAt: string;
}

export interface LiveWorkoutDraft {
  id: string;
  name: string;
  routineId?: string | null;
  startedAtMs: number;
  runningSinceMs: number | null;
  elapsedBeforeSec: number;
  paused: boolean;
  backdated: boolean;
  backdatedDate?: string;     // YYYY-MM-DD
  backdatedTime?: string;     // HH:mm
  activeExerciseIndex: number;
  exercises: SessionExercise[];
  restEndsAtMs: number | null;
  restDurationSec: number;
  restExerciseName?: string;
  restSetLabel?: string;
  lastDoneAtMs: number | null;
  sessionNote?: string;
  updatedAtMs: number;
}
```

### 1.3 Routines, programs, gym profiles & settings
```typescript
export interface RoutineExercise {
  exerciseId: string;
  sets: number;
  repMin: number;
  repMax: number;
  targetWeightKg?: number;
  restSec?: number;           // per-routine override (overrides global & exercise default)
  supersetGroup?: string | null;
}

export interface Routine {
  id: string;
  name: string;
  archived: boolean;
  exercises: RoutineExercise[];
  lastDoneAt?: string;
  updatedAt: string;
}

export interface TrainingProgramDay {
  label: string;
  routineId?: string;
  exercises: string[];
}

export interface TrainingProgram {
  id: string;
  name: string;
  goal: string;
  daysPerWeek: number;
  level: ExerciseLevel;
  equipmentLabel: string;
  weeks: number;
  progressionMode: 'double' | 'linear';
  days: TrainingProgramDay[];
}

export interface ActiveProgramState {
  programId: string;
  scheduleKind: 'weekdays' | 'rotation';
  weekdays: number[];         // 0=Sun..6=Sat
  rotationIndex: number;
  weekNumber: number;
  startedAt: string;
}

export interface GymProfile {
  id: string;
  name: string;
  preset: 'Commercial gym' | 'Home: dumbbells' | 'Bodyweight only' | 'Custom';
  equipment: EquipmentType[];
  barKg: number;              // 20 | 15 | 10
  availableBarsKg: number[];
  platesPairs: Record<string, number>; // e.g., { '25': 4, '20': 4, ... }
  dumbbellMinKg: number;
  dumbbellMaxKg: number;
  dumbbellStepKg: number;
  machineStepKg: number;
  updatedAt: string;
}

export interface TrainingSettings {
  defaultRestCompoundSec: number;   // default 120 (user-confirmed)
  defaultRestIsolationSec: number;  // default 90 (user-confirmed)
  restNotificationEnabled: boolean;
  vibrateAtRestEnd: boolean;
  weightStepKg: number;             // default 2.5 (lb display uses 5 lb)
  rpeMode: 'off' | 'rpe' | 'rir';
  weeklyWorkoutGoal: number;        // 1..7, default 3
  keepScreenOn: boolean;
  bodyMapSex: 'male' | 'female';
  addWorkoutKcalToBudget: boolean;  // Refined Option C2: defaults false for Moderate+ TDEE multipliers
}

export interface ExerciseUserOverride {
  restSec?: number;                 // per-exercise custom rest
  note?: string;                    // sticky per-exercise note
}
```

---

## 2. Body-map slug mapping (`react-native-body-highlighter`)

MIT path data from `react-native-body-highlighter` (`bodyFront.ts`, `bodyBack.ts`, `bodyFemaleFront.ts`, `bodyFemaleBack.ts`) is vendored directly with `LICENSE` and `SvgMaleWrapper`/`SvgFemaleWrapper` viewBoxes (`0 0 724 1448`, `724 0 724 1448`, `-50 -40 734 1538`, `756 0 774 1448`).

| Canonical `MuscleId` | Highlighter `slug` | Side(s) | Weekly default target (sets) |
|---|---|---|---|
| `chest` | `chest` | Front | 10 |
| `upper-back` (includes Lats) | `upper-back` | Back | 10 |
| `lower-back` | `lower-back` | Back | 6 |
| `deltoids` | `deltoids` | Front + Back | 10 |
| `trapezius` | `trapezius` | Front + Back | 6 |
| `biceps` | `biceps` | Front | 8 |
| `triceps` | `triceps` | Front + Back | 8 |
| `forearm` | `forearm` | Front + Back | 6 |
| `abs` | `abs` | Front | 8 |
| `obliques` | `obliques` | Front | 6 |
| `quadriceps` | `quadriceps` | Front | 10 |
| `hamstring` | `hamstring` | Back | 8 |
| `gluteal` | `gluteal` | Back | 8 |
| `adductors` | `adductors` | Front + Back | 6 |
| `calves` | `calves` | Front + Back | 8 |

Non-selectable silhouette slugs (`head`, `hair`, `neck`, `hands`, `feet`, `knees`, `ankles`) render in base `#E2E8F0` / `#CBD5E1` with `pointerEvents="none"`.

---

## 3. Independently implemented training algorithms

All formulas below are pure TypeScript functions implemented independently from public exercise-science literature (zero GPL code copied or translated).

### 3.1 Estimated 1-Rep Maximum (`e1RM`)
- **Formula (without RPE):** **Epley (1985)**, correcting the single-rep edge case:
  $$\text{e1RM}(w, r) = \begin{cases} w & r = 1 \\ w \cdot \left(1 + \frac{\min(r, 12)}{30}\right) & r \ge 2 \end{cases}$$
- **Formula (with RPE 6.5–10.0, reps 1–12):** **Reactive Training Systems (Tuchscherer) %1RM table**:
  $$\text{e1RM}(w, r, \text{RPE}) = \frac{w}{\text{RTS}(r, \text{RPE}) / 100}$$
- **Caps:** `r` capped at `12` (formula reliability degrades rapidly above 12 reps); invalid/zero inputs return `0`.

### 3.2 RPE & RIR conversion and target load
- **RIR:** $\text{RIR} = 10 - \text{RPE}$ (half-point steps from `RPE 6.0` / `RIR 4.0` to `RPE 10.0` / `RIR 0.0`).
- **RPE load calculator:** $\text{load} = \text{roundStep}(\text{e1RM} \cdot \text{RTS}(r_{\text{target}}, \text{RPE}_{\text{target}}) / 100,\ \text{stepKg})$.

### 3.3 Training volume
- Warm-up sets (`kind === 'W'`) are **excluded** from volume, e1RM, and PRs.
- Working-set volume:
  - `weight_reps`: $w \times r$
  - `bodyweight_reps`: $(\text{bodyWeightKg} \times \text{bwFactor} + w_{\text{added}}) \times r$, where `bwFactor` defaults to `0.65` and `bodyWeightKg` comes from latest logged weight or `userGoals.currentWeightKg` (FR-11).
  - `assisted`: $\max(0, \text{bodyWeightKg} - w_{\text{assist}}) \times r$.

### 3.4 Personal records (`prDetector.ts`)
Evaluated per completed working set against prior completed sessions (strictly excluding the current session ID when editing history):
1. **Heaviest weight:** $w > \max w_{\text{prior}}$
2. **Best e1RM:** $\text{e1RM}(w, r, \text{RPE}) > \max \text{e1RM}_{\text{prior}}$
3. **Best single-set volume:** $\text{setVol} > \max \text{setVol}_{\text{prior}}$
4. **Rep ladder:** For $w \ge 0.80 \times \max w_{\text{prior}}$, $r > \max r_{\text{prior}}(w)$ when prior reps at $w$ exist.

### 3.5 Progressive overload (`progressionEngine.ts`)
- **Double progression (default):**
  - If all working sets in the last session met `repMax` and `lastRpe < 9.5`: suggest `lastWeight + weightStepKg` at `repMin`.
  - Else if `lastRpe >= 9.5`: hold `lastWeight` (RPE cap).
  - Else: suggest `lastWeight` at `min(repMax, avgReps + 1)`.
- **Linear progression (`5×5`):** If all sets met `repMin`, suggest `+weightStepKg`; otherwise hold.
- **Stall detection (P2):** 3 consecutive sessions with no weight or rep increase → suggest optional `−10%` deload rounded down by at least one `weightStepKg`.
- Suggestions are **never auto-applied**; user taps `Apply` on the `Target` chip.

### 3.6 Muscle volume & heatmap (`muscleAnalytics.ts`)
- Each completed working set credits **`+1.0`** to `primaryMuscle` and **`+0.5`** to each `secondaryMuscle`.
- **Heatmap 5-step ramp:** `0` sets (`14%` tint), `< 35%` target (`32%`), `< 70%` (`55%`), `< 100%` (`78%`), `>= 100%` (`100%` training fill).
- **Recovery indicator:** `"Last trained N days ago"` (or `"Today"`), derived from latest completed session touching that muscle.
- **Under-trained flag:** muscles with sets `< target / 3` over the selected 7-day or 30-day window.

### 3.7 Warm-up calculator (`warmupCalculator.ts`)
- Public 4-step ramp: `40% × 10`, `60% × 5`, `80% × 3`, `90% × 1` of working weight, each rounded to the nearest loadable barbell weight (minimum `barKg`).

### 3.8 Plate calculator (`plateCalculator.ts`)
- Greedy decomposition of `(targetKg - barKg) / 2` over descending plate sizes constrained by `gym.platesPairs`.
- When exact target cannot be loaded with available pairs, returns `exact: false` alongside `nearestLowerKg` and `nearestHigherKg`.

### 3.9 Rest timer resolution (`resolveDefaultRestSec`)
4-level user-customizable precedence (first non-null wins):
1. `set.restOverrideSec` (live workout set override / `±15 s` dock adjustment)
2. `routineExercise.restSec` (per-routine exercise setting)
3. `exerciseUserOverride.restSec` (per-exercise custom rest)
4. `exercise.defaultRestSec ?? (exercise.isCompound ? settings.defaultRestCompoundSec : settings.defaultRestIsolationSec)` (**120 s compound / 90 s isolation** by default).

### 3.10 Workout calorie estimation (`trainingMath.ts`)
- Uses **2024 Compendium of Physical Activities** net METs ($\text{MET}_{\text{net}} = \text{MET}_{\text{gross}} - 1.0$) with a strength-training duty factor (`0.85`) accounting for rest intervals:
  $$\text{kcal}_{\text{net}} = \text{round}((\text{MET}_{\text{gross}} - 1.0) \times \text{bodyWeightKg} \times \text{hours} \times 0.85)$$
- Step-overlap deduction is defined in [13-storage-and-sync.md](file:///D:/Code/Naveen/Personal/Health/docs/training/13-storage-and-sync.md) §6.
