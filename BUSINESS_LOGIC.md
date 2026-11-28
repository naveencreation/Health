# Calorify — Business Logic

Every rule below comes from the current code (refreshed 2026-11-28 after the untangle refactor), with its file path. Where the code holds several conflicting implementations of the same rule, all of them are listed and the conflict is flagged. **The code does not record which one is intended**, so the open product questions are collected in [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md#open-product-questions).

## 1. Core domain model (`src/types/index.ts`)

| Entity | Key fields | Stored |
|---|---|---|
| `DailyLog` (9 keys) | `date`, `meals[]`, `waterMl`, `steps`, `activities[]`, `waterEntries?[]`, `weightKg?`, `weightEntries?[]`, `stepEntries?[]` | AsyncStorage map keyed by date; Firestore `users/{uid}/dailyLogs/{date}` |
| `LoggedMealItem` | `id`, `foodId`, `name`, `mealType` (`breakfast \| lunch \| dinner \| snacks`), `quantity`, `calories`, `carbs`, `protein`, `fat`, `fiber`, `servingUnit`, `imageUrl?`, `loggedAt` | inside `DailyLog.meals` |
| `UserGoals` (22 keys) | `dailyCalorieBudget`, `targetProtein/Carbs/Fat/Fiber`, `waterGoalMl`, `dailyStepGoal`, `currentWeightKg`, `targetWeightKg`, `startWeightKg`, `heightCm`, `age`, `gender`, `goal`, `weightUnit`, `streakDays`, `avatarUrl`, `name`, … | AsyncStorage; Firestore `users/{uid}.goals` (a map) plus a few root fields |
| `FoodItem` | `id`, `name`, `category`, `servingUnit`, `defaultServingSize`, `calories`, `carbs`, `protein`, `fat`, `fiber`, `icon`, `imageUrl?` | bundled catalog (`src/data/foodDatabase.ts`, with `src/data/foodCatalog.ts` for popular tags and categories) plus `customFoods` |
| `AuthUser` | `id`, `email`, `name`, `isGuest?` | `@calori_auth_v1` |

Nutrient values on a `FoodItem` are **per serving**. A logged item stores the values already multiplied by `quantity`, rounded: calories to the nearest integer, macros to 0.1 g (`scaleNutrition` in `src/services/domain/nutritionMath.ts`, used by `buildMealItem` in `src/services/logs/logMutations.ts` and when a quantity is edited).

## 2. Calorie plan

### 2.1 Defaults (`src/constants/biometricDefaults.ts`)
`BIOMETRIC_DEFAULTS` is a frozen object, and `resolveGoals(userGoals)` (`src/services/domain/goals.ts`) is the only place that applies it as a fallback:

| Field | Default |
|---|---|
| Calories | 2213 kcal |
| Protein / carbs / fat / fiber | 90 / 110 / 70 / 30 g |
| Water | 2500 ml |
| Steps | 10000 |
| Weight / target / start | 68 / 65 / 68 kg |
| Height, age, sex | 175 cm, 24, male |
| Goal, unit | maintain, kg |
| Streak | 1 |

> The conflicting per-component fallbacks (2000/2350/2500 kcal, 6000 steps, other macros) were replaced by `resolveGoals` (TD-M8). Some inline numbers may remain; use the constant.

### 2.2 The plan (`src/services/domain/plan.ts`, moved from `onboardingCalculator.ts`) — the one engine
1. **Age policy.**
   - Under 13: blocked ("designed for users aged 13 and older").
   - 13–17: a *lose* goal is forced to *maintain* (`evaluateAgePolicy`; a teen's gain goal is not forced, TD-H27).
   - 18 and over: normal.
2. **Input clamps.** Age 13–100, weight 30–300 kg (`WEIGHT_KG_RANGE`), height 100–250 cm (`HEIGHT_CM_RANGE`); missing values fall back to `BIOMETRIC_DEFAULTS`. An unspecified sex uses `PLAN_GENDER_FALLBACK` (`prefer_not_to_say`). A lose goal whose target is at or above the current weight becomes maintain.
3. **BMR (Mifflin-St Jeor).** `10·kg + 6.25·cm − 5·age`, then add +5 (male), −161 (female) or −78 (other).
4. **TDEE.** BMR × activity multiplier:

   | Activity | Multiplier |
   |---|---|
   | sedentary | 1.2 |
   | lightly_active | 1.375 |
   | moderately_active | 1.55 (also the default) |
   | very_active | 1.725 |

5. **Goal and pace adjustment.**

   | Goal | gentle | steady | faster |
   |---|---|---|---|
   | `lose_weight` (deficit from TDEE) | −10% | −20% | −25% |
   | `gain_muscle` (surplus added) | +150 kcal | +300 kcal | +450 kcal |

6. **Safety floor** (`calorieFloor`). 1200 kcal (female), 1500 (male), 1350 (other), **1600 for ages 13–17**. The budget is `max(floor, budget)`, and `isAtSafeFloor` is reported.
7. **Macros.**
   - Protein = kg × 1.8 g, or × 2.2 for `gain_muscle`.
   - Fat = 28% of kcal ÷ 9.
   - Carbs = the remaining kcal ÷ 4.
   - Fiber = 14 g per 1000 kcal.
8. **Water** (`waterTargetMl`). `max(2000, round(kg × 35 / 100) × 100)` ml.
9. **Steps by activity** (`STEP_GOALS`). 6000 / 8000 / 10000 / 12000 (default 10000).
10. **ETA to the target weight.**
    - With a real deficit: weekly kg = deficit × 7 / 7700.
    - Otherwise, a pace rate of 0.15 / 0.25 / 0.35 kg per week.
    - At least 1 week.
11. **Healthy minimum weight** (`minSafeTargetKg`). BMI 18.5 × height².

`planToGoals` turns a plan into `UserGoals`. The wizard ends with `HealthProvider.applyOnboardingPlan`, the only goals writer for onboarding; `register` now sets only the name. Constants `KCAL_PER_KG` (7700), the teen age range and the activity labels are in the same module.

### 2.3 Other consumers of the plan engine
There is one BMR/TDEE implementation. `calculateCalibratedGoals` (the ×1.375 register path) was deleted (TD-H11, TD-M9).

| Location | Use |
|---|---|
| `src/services/ai/context/MetabolicAdaptiveEngine.ts` | Standard TDEE = `calculateBmr` + `calculateTdee` with the user's activity level (`resolveGoals` defaults). Observed TDEE uses the last 14 days. The AI floor treats any non-female profile with the male floor (1500), so it is never looser than `RiaCardParser` |
| `src/services/ai/cards/cardBuilders.ts` (plan-change card) | `calorieFloor` and `isAdult` from `plan.ts`; minors are rejected |
| `src/screens/profile/GoalsScreen.tsx` | Manual edits validated by `validateGoalsForm` (`services/domain/goalsForm.ts`): ranges, the calorie floor and the minimum safe target weight. Water range 500–6000 ml (`WATER_GOAL_RANGE_ML`) |

### 2.4 Daily totals (`HealthContext.tsx`, using `src/services/domain/nutritionMath.ts` and `stepMetrics.ts`)
- `totalConsumed` = `sumMeals` (Σ meal calories, and the same for each macro, one rounding).
- `totalBurned` = `dayBurnKcal` = Σ activity calories + `round(steps × KCAL_PER_STEP)` (0.04).
- `remainingCalories` = `remainingKcal(budget, eaten, burned)` = `dailyCalorieBudget − consumed + burned`, so exercise and steps earn calories back (`allowanceKcal`).
- `mealsByType` uses `toMealType`, which maps the legacy `'snack'` to `'snacks'`.
- The meal shares come from `MEALS` in `src/services/domain/meals.ts`: breakfast 25%, lunch 35%, snacks 12%, dinner 28% of the allowance (`mealTarget`).
- `mealForHour`: 04–10:59 breakfast, 11–15:59 lunch, 16–18:59 snacks, otherwise dinner. FoodVision and Ria cards share it (a night photo is dinner).

## 3. Logging rules

| Action | Rule |
|---|---|
| Any meal, water or weight log | The target date is `min(selectedDate, today)` (`clampToToday` in `logMutations.ts`); future dates are clamped for meals, water, `addSteps`, `updateMealQuantity` and `logWeight`. **Not clamped:** `addWorkout`, `batchUpdateDailySteps`, `updateWeightEntry`'s new date |
| `addMealItem(meal, food, qty, id?)` | id `meal_${Date.now()}_${rand5}`, or the caller's id (the meal photo is stored under it). `loggedAt` is now for today, or local noon of the day for a past day. Emits the `meal_logged` analytics event |
| Water | `addWater(ml, beverage)`. A positive amount adds an entry at the front of the list. A **negative** amount deducts from entries of the same beverage, newest first. `waterMl` is floored at 0, and entries are cleared at 0. Every drink counts 1:1 (no hydration factors) |
| Water entry edit/delete | Real entries are edited in place, and `waterMl` becomes the sum of entries. Special ids: `synth_*` rows are synthetic, and `legacy_balance` (`WATER_BALANCE_ID`) is the difference between `waterMl` and the sum of entries; both are shown in the history and editable through `logMutations.ts` |
| Steps (manual) | `addSteps(n)` adds to `steps` and creates **no** `stepEntries` |
| Steps (Health Connect) | `batchUpdateDailySteps` (called from `features/health/stepSync.ts`) sets `steps` and replaces the Health Connect `stepEntries` for each date it is given; manual entries are kept. A day with a total but no records is split into derived `synth_<date>_<n>` sessions (`services/domain/stepSessions.ts`) that can be deleted |
| Weight | `logWeight(kg, date, note)` rounds to 0.1 kg. id `weight_${ts}_${rand4}`. `loggedAt` is now, or 08:00 local for a past day. Entries are sorted newest first, and `log.weightKg` always mirrors the newest entry. A legacy `weight_<date>` row is editable and deletable. `goals.currentWeightKg` updates only when this is the latest weigh-in (an older date does not change it), and `startWeightKg` when it is empty |
| Weight delete | Recomputes `currentWeightKg` from the remaining entries (`goalsAfterWeightEdit`). Fallback: `startWeightKg`, then the default. When the last entry of a day goes, the sync writes `deleteField()` for `weightKg` |
| Custom food | Name trimmed and cut to 150 chars; kcal 0–15000; macros 0–1000; fiber 0–500; icon ≤30; imageUrl ≤2000. Saved to the cloud only for a non-guest, non-`demo_` user whose uid matches |
| Undo | Add and delete toasts give a 4500 ms Undo through `useUndoToast` (`src/hooks/useUndoToast.ts`). Which deletes still have none was not re-audited (TD-M27) |

## 4. Streak (`computeStreak`, `HealthContext.tsx`)
- Derived with `useMemo` from the logs, not stored as a source; `userGoals.streakDays` still carries the result and syncs to `users/{uid}`.
- A day is "active" if it has at least one meal, `waterMl > 0`, a weigh-in or a workout. **Steps alone do not count** (Health Connect syncs them without the user acting).
- Walks back from today until the first inactive day; an empty today does not break the streak until the day is over. It returns 0 when nothing is logged, and there is no 30-day cap, so `streak_100_days` is reachable.
- The streak reminder is planned only when `streakDays > 0` and the user has logged nothing today.

## 5. Weight and BMI
- BMI = kg / m², rounded to 0.1, from `computeBmi` in `src/services/domain/bmi.ts`. It returns `null` without a height (no invented height). `BMI_CATEGORIES` is the one band table (name, range label, colour, span); `getBmiCategory` picks a band. Normal is 18.5–24.9 and the gauge scale runs 15–42.
- lbs ↔ kg uses `LBS_PER_KG = 2.20462` in `src/utils/units.ts` (`kgToDisplay`, `displayToKg`, one rounding: display to 0.1). Onboarding's `WeightSelectionScreen` returns the value **in the selected unit**, and the wizard stores it as kg (TD-H10, not re-verified).

## 6. Movement
`src/services/domain/stepMetrics.ts` is the one owner (`calculateStepMetrics`, `stepBurnKcal`, `stepDistanceKm`, `stepActiveMinutes`, `dayBurnKcal`):
- kcal = steps × `KCAL_PER_STEP` (0.04)
- km = steps × `KM_PER_STEP` (0.00076)
- minutes = steps / `STEPS_PER_MIN` (100), at least 1 when a duration is not given

The report screens show 0 minutes for 0 steps.

## 7. Health Connect sync (`src/features/health/healthService.ts`)
- **Permission:** READ_STEPS only.
- **Tier 1, backfill.** Days −1 to −7 are read once per user (per-user `hc_backfill_completed_v1`; the old device-global flag moves to the first user that reads it). The flag is set even if every read failed.
- **Tier 2, rolling 48 h.** Today is always pushed, even when it is 0. Yesterday is pushed only if the new value is higher.
- **Tier 3.** When a past date with 0 steps is viewed, that single day is fetched, once per date per mount.
- **When it runs:** only on `StepTrackerScreen` mount and Connect (TD-M10), through `syncSteps` in `src/features/health/stepSync.ts` (Android only; typed outcomes such as `no_permission`, `unavailable`, `unsupported`, `error`).

## 8. Ria AI coach

### 8.1 Limits (`src/services/ai/config/AIConfig.ts`)

| Limit | Value |
|---|---|
| Model | `gemini-3.5-flash-lite` (configurable; its validity is unverified) |
| Send cooldown | 3 s |
| Requests per minute | 10 |
| Daily soft limit | 1200, warning at 1000. Counted per user and local date (`ai_daily_usage_<date>` via ScopedStorage; resynced at midnight by `AIRateLimiter.syncDailyCount`) |
| Retries | 2, on 429/500/503, with jittered backoff up to 6 s |
| Input text | ≤1500 chars, ≤5 repeated characters in a row |
| History | sliding window of 6 turns; 30 messages persisted; summary ≤60 words |
| Images | ≤2 MB base64. Size-checked only, not resized (`EdgeImagePreprocessor`) |

### 8.2 Memory
- **Fast loop.** `FastLoopMemoryExtractor` regex-extracts facts from each prompt (allergies, dislikes, fasting windows, diet style). They are saved locally only. The `users/{uid}/riaMemory/facts` cloud write was dropped (it had no rule, TD-H3).
- **Summary.** When history has 10 or more messages, the oldest 6 are summarized in the background into `chatHistory/summary`.
- **Adaptive TDEE (`MetabolicAdaptiveEngine`).**
  - Uses the last 14 days. Needs at least 4 days with ≥500 kcal logged, and at least 2 weight points.
  - Observed TDEE = average intake − (Δkg × 7700 / days).
  - Confidence is "high" with at least 8 valid days spanning at least 7 days.
  - The clinical floor is 1200 (female) / 1500 (any other profile, the stricter one).

### 8.3 Generative cards (`src/services/ai/cards/`: `RiaCardParser.ts`, `cardRegistry.ts`, `cardBuilders.ts`)
The model emits fenced ` ```ria_action ` (or `json:ria_action`) blocks. The parser removes them from the visible text (an unterminated fence too), finds the action in the registry (8 actions) and its builder validates the card. The prompt's card section is generated from the registry:
- **Meal card.**
  - Each item: qty 0.1–20; kcal 5–3000; carbs ≤300, protein ≤200, fat ≤200.
  - **Atwater check** (`reconcileAtwater`, `ATWATER_TOLERANCE_PERCENT` = 18): if `|kcal − (4C + 4P + 9F)| / kcal > 18%`, kcal is replaced by the Atwater value. If there are no macros, kcal is split 50/25/25 across C/P/F.
  - A 10-minute duplicate warning comes from `RiaDuplicateChecker`.
  - The meal slot is chosen by local hour with `mealForHour` (04–11 breakfast, 11–16 lunch, 16–19 snacks, otherwise dinner). The duplicate check also works for snacks.
- **Plan-change card.** Minors are rejected. Calorie floor `calorieFloor` (1200 female, 1500 otherwise), and a change of no more than ±15% from the current plan. `validatePlanChange` then applies the Goals ranges and macro ranges, so it is only ever stricter than the parser.
- **Other cards:** water, weight, suggestion, plate distribution, macro visualizer, day review. Each has its own clamps.
- **Confirming a card** calls the store: `addMealItem` (per item, with `item.qty` as quantity), `addWater`, `logWeight`, `updateGoals`.

> Known inconsistency: the meal card *displays* Σ `item.kcal`, but logging multiplies each item by `qty` (TD-H1).

## 9. Notifications (`src/services/notifications/`)

### 9.1 Defaults (`defaults.ts`)

| Setting | Default |
|---|---|
| Master switch | on |
| Quiet hours | 22:00–07:00 |
| Meals | on; breakfast 08:30, lunch 13:00, dinner 19:30; `skipsBreakfast` false |
| Water | on, every 120 min |
| Steps | on |
| Streak | on |
| Weight | **off**, 07:30 |

Defaults are derived from the registry (`registry.ts`: `REMINDERS`, `groupDefaultEnabled`). Settings are stored per user at `@calori_notif_settings_v2_${uid}` and normalised by `settingsNormalizer.ts`. Without a uid they fall back to `_default`.

### 9.2 Planner rules (`engine/planner.ts`)

| Reminder | Window | Skip when | Priority |
|---|---|---|---|
| Meals (breakfast/lunch/dinner) | 7 days | that meal is already logged today; breakfast is skipped entirely if `skipsBreakfast` | 3 |
| Weight | 7 days at `weight.time` | weight already logged today | 2.5 |
| Steps | 7 days at 17:30 | (step-goal logic) | 2 |
| Streak | today and tomorrow at 21:00 | `streakDays == 0`, or anything logged today (meal, water, weigh-in, workout) | 4 |
| Water | today and tomorrow, 09:00–21:00 every interval, at most 8 per day | past slots | 1 |

- Every candidate inside quiet hours is dropped.
- **Collisions.** Within 30 min of each other, the higher priority wins.
- The plan is sorted and **capped at 60**.
- IDs are deterministic: `calori_<type>_<date>[_slot]`.
- The reconciler (`engine/reconciler.ts`, mutex-protected) cancels or schedules only entries whose ID is new or whose `fireAt` moved by more than 60 s.
- **Channels:** meals, water, streak, steps, weight (`REMINDER_CHANNELS` in the registry, created by `channels.ts`). Channels are skipped in Expo Go.
- The planner skips a meal reminder for any slot already logged today (`loggedMealSlots`, not just lunch).

## 10. Gamification (`src/features/gamification/engine/achievementRules.ts`)

| ID | Title | Unlocks when |
|---|---|---|
| `first_meal_log` | First Step | any meal logged |
| `streak_3_days` | 3-Day Ignition | streak ≥ 3 |
| `streak_7_days` | Week of Dedication | streak ≥ 7 |
| `streak_30_days` | Habit Master | streak ≥ 30 |
| `streak_100_days` | Century Club | streak ≥ 100 (reachable now that `computeStreak` has no cap) |
| `water_target_reached` | Hydro Pioneer | any day with water ≥ goal (fallback 2000) |
| `water_master_3` | Hydro Flow | 3 or more days with water ≥ goal |
| `steps_10k_daily` | 10K Milestone | any day with 10,000 or more steps |
| `first_workout_logged` | Active Spark | any activity logged |
| `calorie_budget_balanced` | Precision Eater | any day within ±10% of the budget (fallback 2000) |
| `protein_goal_met` | Protein Power | any day with protein ≥ target (fallback 120) |

Rules are evaluated only when `AchievementCenterScreen` opens. The streak input is `userGoals.streakDays`. Unlocks persist under `ScopedBases.unlockedAchievements` (`@calori_unlocked_achievements_v1`); whether it is truly per user depends on the caller passing the uid (TD-M6, not re-checked).

## 11. Subscription (`src/services/payments/paymentService.ts`)

- **Plans:**

  | Plan | Price |
  |---|---|
  | Annual | $29.99, 7-day trial label |
  | Monthly | $4.99 |
  | Lifetime | $79.99 |

- **Billing is a mock.** `purchase` stores an entitlement in AsyncStorage (`@calori_subscription_entitlement_v1`, device-global) and always succeeds. `restore` reads it back, and `revoke` removes it.
- **What Pro unlocks:** the monthly and yearly timeframes on Analytics and the reports, which otherwise open `ProPaywallModal`. The gate is `useProGate` (`src/features/subscription/hooks/useProGate.ts`), shared by the report screens.

## 12. Food sources

| Source | Logic |
|---|---|
| Bundled catalog | `src/data/foodDatabase.ts` (64 items when last counted, 2026-11-05: breads 6, curries 3, fruits 36 (16 of them are nuts and seeds), rice 10, snacks 2, south_indian 7). Popular tags and categories come from `src/data/foodCatalog.ts`; search is `features/nutrition/services/foodSearch.ts` |
| Barcode | Open Food Facts v2 (`features/nutrition/services/barcodeService.ts`, typed `BarcodeLookup`). The portion policy (`portion.ts`) logs a scanned product per serving: the label's gram weight, or 100 g when it has none (TD-H19). A scan is logged but not saved as a custom food |
| AI vision | `AIService.analyzeFoodImage`, then the Atwater-checked result is shown with a "Verified" badge on every result. There is no scan limit any more (`scanLimitService` was deleted). A photo estimate is one serving (the whole plate) |

## 13. Auth and account rules
- **Email/password**: `login`, `register`. Sign-up through onboarding requires at least 8 characters with a digit. The SignUp screen shows extra strength indicators but doesn't enforce them.
- **Guest modes:**
  - `loginDemo`: local `demo_user_1` with `isGuest`; no Firebase call.
  - `loginAnonymous`: a local `guest_${ts}` id with `isGuest`; no Firebase call.
- **Data scope.** One rule, `canSync` (`src/services/sync/canSync.ts`): guests, `demo_` users and sessions without a Firebase uid never sync. AI cloud backups use `cloudUidFor`, which also skips anonymous sessions. A guest who creates an account carries their data over.
- **Password policy** is one module, `src/services/domain/passwordPolicy.ts`; password reset goes through `useAuth().sendPasswordReset`.
- **Delete account** reauthenticates first, then runs in this order: the BYOK key (`removeApiKey`), local meal photos, Firestore subcollections (`dailyLogs`, `customFoods`, `chatHistory`), the user doc, Storage photos, `deleteUser`, then `eraseUserLocalData` and reminder cancellation. The order matters; see TD-H5 and TD-H6.
