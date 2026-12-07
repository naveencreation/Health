# 02: GymMane feature inventory compared with Calorify

## Legend

**Class**

| Code | Meaning |
|---|---|
| RET | Calorify already has it; keep it |
| IMP | Missing; implement |
| IMPR | Exists in Calorify; improve it |
| DUP | Duplicate of Calorify functionality; avoid |
| EXC | Exclude (the reason is given in the row) |
| FUT | Future enhancement (listed in §13) |

**Priority**

| Code | Meaning |
|---|---|
| P0 | Core loop (log a workout) |
| P1 | Complete product |
| P2 | Polish and depth |
| — | Not applicable |

**Complexity:** S (≤ 1 day), M (2–4 days), L (≥ 1 week).

GymMane paths are relative to the repo root. "Calorify" means `refactor/untangle` @ `5a4d4e1`.

---

## 1. Exercise library

| # | Feature | GymMane implementation | Calorify status | Proposed implementation | Class | Pri | Cx | Dependencies |
|---|---|---|---|---|---|---|---|---|
| 1.1 | Exercise catalogue | 515 entries in a Dart const (`lib/catalog/exercise_catalog.dart`), partly ExerciseDB text | None | Our own catalogue of about 300 exercises, matched to the Workout Guide art. Names, muscles and equipment are facts. **Instructions written by us** | IMP | P0 | L | Licence (doc 04), content writing |
| 1.2 | Search | Substring match plus aliases (`exercise_match.dart`: tokens, stop words, synonyms, plurals) | Food search only (`FoodLogModal`) | A pure `exerciseSearch.ts` with normalised tokens, aliases and ranking (prefix > token > alias) | IMP | P0 | M | 1.1 |
| 1.3 | Filters: muscle, equipment, level | Chip filters (`exercises_screen.dart`) | None | Chips plus a filter sheet. Multi-select, with an AND across groups and an OR within a group | IMP | P0 | S | 1.1 |
| 1.4 | Filter by my gym's equipment | `GymPlace.equipment` hides unavailable exercises | None | A "My equipment" toggle driven by the gym profile (9.1) | IMP | P1 | S | 9.1 |
| 1.5 | Body zones / pick by muscle | Body map → suggested picks (`train_screen.dart`) | None | Body map selector on the library and on Start (see §6) | IMP | P1 | M | 6.1 |
| 1.6 | Custom exercises | `customExercises` | None (custom *foods* exist) | Create, edit and archive custom exercises; synced like custom foods | IMP | P1 | M | Sync (doc 13) |
| 1.7 | Archive exercises | `archived` set | — | Archive a custom exercise; hide a built-in one | IMP | P2 | S | 1.6 |
| 1.8 | Exercise aliases and merge redirects | 225 aliases, 169 redirects | — | Aliases in the catalogue for search. Redirects are not needed (no legacy ids) | IMP (aliases) | P1 | S | 1.1 |
| 1.9 | Translations of exercise names | es/it/pt/vi/zh | The app is English-only | Not now | FUT | — | M | i18n |
| 1.10 | Time and cardio modes | `mode: cardio/time` | — | `trackingType`: weight_reps / reps / duration / distance_duration / assisted (matches Workout Guide's `exerciseType`) | IMP | P0 | S | 1.1 |

## 2. Exercise details

| # | Feature | GymMane implementation | Calorify status | Proposed implementation | Class | Pri | Cx | Dependencies |
|---|---|---|---|---|---|---|---|---|
| 2.1 | Animated demonstration | SVG path frames, ping-pong cross-fade (`widgets/exercise_art.dart`) | — | `ExerciseArt` component: react-native-svg `<Path>` frames with a Reanimated opacity cross-fade. Respects reduced motion (falls back to frame 1) | IMP | P0 | M | Assets (doc 04) |
| 2.2 | Primary and secondary muscles | Fields plus a mini body map | — | Chips plus a mini body map highlighting primary (strong) and secondary (light) | IMP | P0 | S | 6.1 |
| 2.3 | Equipment | Field | — | Chip | IMP | P0 | S | — |
| 2.4 | Step-by-step instructions | 3–5 steps (partly ExerciseDB) | — | Numbered steps plus 1–2 "form cues", our own text | IMP | P0 | L (content) | 1.1 |
| 2.5 | Exercise history | `exercise_history_sheet.dart` | — | History tab: sessions with their sets; best set per session | IMP | P1 | S | 4.x |
| 2.6 | PRs on the detail screen | Rep ladder, best e1RM | — | Records tab: best weight, e1RM, volume, best reps at each weight | IMP | P1 | M | 7.1 |
| 2.7 | e1RM trend chart | `TrendChart` | Generic `TrendLineChart` | Reuse `TrendLineChart` with the training colour | IMP | P1 | S | 7.x |
| 2.8 | Per-exercise notes | `GymNote` (exercise notes) | — | A sticky note per exercise, shown in the live session | IMP | P2 | S | — |
| 2.9 | Own photo, GIF or video per exercise | `exerciseMedia` with video_player | — | Excluded: needs a video dependency and storage size; low value against the art | FUT | — | M | expo-video |
| 2.10 | Weight-stack config per machine | `weightStacks` | — | Machine increments in the gym profile (9.3) | IMP | P2 | S | 9.1 |
| 2.11 | Per-exercise units | `exerciseUnits` | Global units (`utils/units.ts`) | Global units only; per-exercise units are rarely used | EXC | — | — | Rarely used; confusing |
| 2.12 | Add to workout or routine | Buttons | — | "Add to workout" (live session) and "Add to routine" | IMP | P0 | S | 3.x |

## 3. Workouts and the live session

| # | Feature | GymMane implementation | Calorify status | Proposed implementation | Class | Pri | Cx | Dependencies |
|---|---|---|---|---|---|---|---|---|
| 3.1 | Start an empty workout | Start sheet | Coarse "Workout" form (`MovementTrackerCard`) | Start sheet: Today's plan / a routine / an empty workout / log a past workout | IMPR | P0 | M | Nav (doc 07) |
| 3.2 | Start from a routine | Yes | — | Yes. Planned sets are prefilled from progression (5.x) | IMP | P0 | M | 4.1 |
| 3.3 | Live set logging (weight × reps) | Stepper cells plus a ruler picker | — | Set row with large numeric fields, ± steppers, and a tap to open a numeric keypad sheet with steps and a recent-values row | IMP | P0 | L | — |
| 3.4 | Previous performance | "Previous" column; tap to copy | — | "Previous" column; tap to copy one set; a "copy all" action | IMP | P0 | S | history |
| 3.5 | Set completion | Tick → rest auto-starts | — | Check button (48 px) → haptic success → rest auto-starts | IMP | P0 | S | 3.10 |
| 3.6 | Set kinds | normal, warmup, drop, failure, restPause, cluster | — | normal, warm-up, drop, failure. Rest-pause and cluster go to FUT (niche) | IMP | P1 | S | — |
| 3.7 | RPE / RIR | Optional RPE cell; RIR = 10 − RPE | — | Optional, off by default. Profile setting chooses the RPE or RIR scale; a 6–10 picker in 0.5 steps | IMP | P1 | S | — |
| 3.8 | Supersets | `linkedNext` chain; rest after the round | — | Link or unlink adjacent exercises; letter badges A1/A2; rest after the last exercise of the round | IMP | P1 | M | — |
| 3.9 | Circuits (timed work/rest rounds) | `circuit_screen.dart` | — | Deferred. Interval timers are a separate mode | FUT | — | L | — |
| 3.10 | Rest timer | Wall clock + alarm notification, 5-level priority | — | Wall clock (`restEndsAt`); a one-off local notification; −15/+15 s; skip; per-exercise default. Priority: set override > routine exercise rest > exercise default > global 90 s | IMP | P0 | M | Notifications |
| 3.11 | Rest alarm styles | loud / quiet / vibrate plus a custom sound | Haptics wrapper | Notification on a dedicated channel; vibrate and sound follow the channel. In-app: haptic plus a visual cue. No custom sounds | IMP (reduced) | P1 | S | — |
| 3.12 | Ongoing notification (Live Update) | Android 16 promoted ongoing plus iOS Live Activity | — | Not in v1 (needs native code); the scheduled rest notification covers the key case | FUT | — | L | native module |
| 3.13 | Switch, reorder, add or remove exercises mid-session | Yes, drag reorder | — | Exercise list sheet: drag to reorder, swap, add, remove | IMP | P0 | M | — |
| 3.14 | Swap an exercise for an alternative | `swappedFrom`, `alts` | — | Swap sheet suggesting the same primary muscle plus available equipment | IMP | P1 | S | 1.1 |
| 3.15 | Workout duration clock | Elapsed from the wall clock | — | `startedAt` plus paused intervals | IMP | P0 | S | — |
| 3.16 | Pause and resume | `livePaused` | — | Pause freezes elapsed time and rest | IMP | P1 | S | — |
| 3.17 | Minimise and resume | — (separate route) | — | Minimise to a floating pill; the live screen returns on tap; survives tab switches | IMP | P0 | M | Nav (doc 07) |
| 3.18 | Crash/kill recovery | Saved in the state blob; the 6 h forgotten rule | — | Draft persisted per user on each change and on background. Resume prompt on launch; more than 6 h → "Finish at last set or discard?" | IMP | P0 | M | Storage |
| 3.19 | Finish and summary | Finish → `LoggedSession` | — | Completion screen (see §5 of doc 09): duration, volume, sets, PRs, muscles, kcal | IMP | P0 | M | 7.x, calorie bridge |
| 3.20 | Discard workout | Yes | — | Yes, with confirmation | IMP | P0 | S | — |
| 3.21 | Log a past workout (backdated) | Manual log mode | Coarse workout form | "Log past workout" with date and time pickers; no rest timer | IMP | P1 | S | — |
| 3.22 | Session notes | `note` | — | Note on the session and on each exercise | IMP | P2 | S | — |
| 3.23 | Session lock | Prevents edits | — | Excluded: careful hit areas and undo give the same protection | EXC | — | — | Low value |
| 3.24 | 5-second start countdown | Yes | — | Excluded: adds friction | EXC | — | — | — |
| 3.25 | Auto-advance and auto-finish | 0.9 s / 1.5 s | — | Auto-scroll to the next set; never auto-finish. The user confirms "Finish" | IMPR | P1 | S | — |
| 3.26 | Keep the screen on | `screen_awake` | — | Keep awake while the live session is in the foreground | IMP | P1 | S | **expo-keep-awake** (new) |
| 3.27 | Plate hint row (barbell) | Plates per side | — | Inline "per side: 20 + 5 + 1.25" under barbell sets; tap opens the plate calculator | IMP | P1 | S | 8.2 |
| 3.28 | "Race" against the last session | Volume difference % | — | A small "vs last time" volume delta in the session header | IMP | P2 | S | history |
| 3.29 | Voice coach (TTS) | Native TTS | — | Excluded (native code; low value) | EXC | — | — | — |
| 3.30 | One-sided (L/R) sets | `left/right`, side rest | — | Deferred | FUT | — | M | — |
| 3.31 | Duplicate a set (swipe) and delete with undo | Swipe gestures | `useUndoToast` | "Add set" copies the last set; swipe-left to delete with undo toast | IMP | P0 | S | — |
| 3.32 | Bodyweight / assisted load | `assistedOn`, bodyweight share | — | Bodyweight sets record reps (+ added load). "Assisted" records negative assistance; volume uses the logged body weight | IMP | P1 | M | weight log |

## 4. Routines, programs and schedule

| # | Feature | GymMane implementation | Calorify status | Proposed implementation | Class | Pri | Cx | Dependencies |
|---|---|---|---|---|---|---|---|---|
| 4.1 | Custom routines | `Routine` with planned sets | — | Routine builder: exercises, sets × reps range, target weight, rest, supersets, notes | IMP | P0 | L | 1.x |
| 4.2 | Routine groups, colours, archive | Yes | — | Archive only; no colours (the design uses domain colours) | IMP (reduced) | P2 | S | — |
| 4.3 | Predefined programs | 13 templates | — | Program templates written by us (structure is not copyrightable): Full Body 3×, Upper/Lower 4×, PPL 6×, 5×5 Beginner Strength, Bodyweight Basics, Dumbbell Only. Calisthenics ladders → FUT | IMP | P1 | M | 4.1 |
| 4.4 | Weekly schedule | weekday → routines | — | Assign routines to weekdays; Training dashboard shows "Today's workout" | IMP | P1 | M | 4.1 |
| 4.5 | Rotation mode (A/B/C…) | Rotation with rest steps | — | Programs advance by "next day in sequence" (rotation) *or* by weekday. One model: `schedule.kind: 'weekdays' or 'rotation'` | IMP | P1 | M | 4.4 |
| 4.6 | Move a day / skip | `planMoves` | — | "Skip today" and "do tomorrow's" from the dashboard | IMP | P2 | S | 4.4 |
| 4.7 | Saved plans (switch whole plans) | `SavedPlan` | — | One active program at a time; others remain as routines | IMP (reduced) | P2 | S | — |
| 4.8 | Plan import/export JSON | Multi-language keys | — | Not now | FUT | — | M | — |
| 4.9 | Days off (sick, travel) | `daysOff` | Streak has no off days | Training streak counts weeks (4.10); off days are not needed | EXC | — | — | Covered by a weekly goal |
| 4.10 | Weekly goal (workouts/week) | `weeklyGoal` = 4 | — | Weekly workout target (default 3); a weekly ring on the dashboard | IMP | P1 | S | — |
| 4.11 | Training reminders | `train_reminder` | Reminder registry (meals, water, weight, steps, streak) | New `ReminderKind: 'workout'` at the scheduled-day time, using the registry recipe | IMP | P1 | M | notifications |

## 5. Progression

| # | Feature | GymMane implementation | Calorify status | Proposed implementation | Class | Pri | Cx | Dependencies |
|---|---|---|---|---|---|---|---|---|
| 5.1 | Next-set suggestion | 5 rule kinds | — | **Double progression** (rep range → weight step) as the single default rule; per-exercise weight step; shown as a "Target" chip | IMPR (simpler) | P1 | M | history |
| 5.2 | Linear / AMRAP / volume rules | Yes | — | Linear for 5×5-type programs; AMRAP and volume → FUT | IMP (linear) | P2 | S | 5.1 |
| 5.3 | Stall detection and deload | 3 fails → −10% | — | Stall = 3 sessions without progress → suggest a −10% deload (never automatic) | IMP | P2 | S | 5.1 |
| 5.4 | Scheduled deload weeks | every N weeks | — | Excluded (advanced; manual is enough) | EXC | — | — | — |
| 5.5 | RPE cap | Hold weight if RPE > cap | — | If the last session's RPE ≥ 9.5 on a working set, the suggestion holds the weight | IMP | P2 | S | 3.7 |
| 5.6 | Auto-apply vs suggest | `autoProgress` off | — | Suggestions only; tap to apply | IMP | P1 | S | — |
| 5.7 | Calisthenics level-up ladders | 13 chains | — | Deferred | FUT | — | M | — |

## 6. Body map and muscles

| # | Feature | GymMane implementation | Calorify status | Proposed implementation | Class | Pri | Cx | Dependencies |
|---|---|---|---|---|---|---|---|---|
| 6.1 | Male/female, front/back body map | SVG paths of unknown origin | — | `BodyMap` component using **MIT body-highlighter paths (vendored with notice)**; sex follows profile `sex` (with an override) | IMP | P1 | M | Licence |
| 6.2 | Tap a muscle to select | Path.contains hit test | — | `Pressable` per SVG path (react-native-svg `onPress`) plus an accessible list fallback | IMP | P1 | M | 6.1 |
| 6.3 | Muscle heatmap (weekly sets) | primary 1 / secondary 0.5 against a 12-set goal | — | Same model (well established), 5-step training-colour ramp; period 7/30 days | IMP | P1 | M | 7.x |
| 6.4 | Recovery / fatigue model | Exponential decay per muscle | — | "Last trained N days ago" per muscle (simple, explainable); the decay model → FUT | IMPR (simpler) | P2 | S | — |
| 6.5 | Untrained / neglected muscles | Fewer than target/3 | — | "Under-trained this week" list on Insights | IMP | P2 | S | 6.3 |
| 6.6 | Exercise recommendations from the map | Suggested picks | — | Selected muscle → ranked exercises (equipment-aware, beginner first for new users) | IMP | P1 | S | 1.x |

## 7. Records and analytics

| # | Feature | GymMane implementation | Calorify status | Proposed implementation | Class | Pri | Cx | Dependencies |
|---|---|---|---|---|---|---|---|---|
| 7.1 | PR detection | e1RM / weight / volume / rep ladder | — | PR types: heaviest weight, best e1RM, best set volume, most reps at a weight (ladder). Detected live and stored on the session | IMP | P0 | M | — |
| 7.2 | e1RM formula | Epley + RTS table (1-rep bug) | — | **Epley** with `reps === 1 → weight`; RPE-adjusted via the RTS table (a public table, cited) when RPE is present; capped at 12 reps | IMPR | P0 | S | — |
| 7.3 | Volume | Working sets only | — | Same (warm-ups excluded); bodyweight volume uses the logged weight × share | IMP | P0 | S | — |
| 7.4 | Strength trend per exercise | TrendChart | Generic charts | Best e1RM per session, line chart, 3/6/12 months | IMP | P1 | M | Insights charts |
| 7.5 | Weekly volume and frequency | VolumeChart | GoalBarChart | Weekly volume bars plus workouts/week against the goal | IMP | P1 | S | — |
| 7.6 | Calendar heatmap | Heatmap / Year | `TopDateStrip` (week) | Month calendar with training-day dots (history) | IMP | P1 | S | — |
| 7.7 | Relative strength levels | Per-sex ratio thresholds | — | Deferred: the thresholds come from community tables of unclear provenance | FUT | — | M | — |
| 7.8 | Lift balance | Target ratios | — | Excluded (niche) | EXC | — | — | — |
| 7.9 | Readiness vs sleep/energy | Correlation | — | Excluded (no sleep data) | EXC | — | — | — |
| 7.10 | Monthly recap / story | `recap_screen.dart` | — | Deferred | FUT | — | M | — |
| 7.11 | Muscle distribution | Sets per muscle | `RadarChart` (5 axes) | Muscle-group distribution bars (sets per group) plus the body heatmap | IMP | P1 | S | 6.3 |
| 7.12 | PDF / CSV reports | Custom PDF writer, CSV | — | CSV export → FUT | FUT | — | M | — |

## 8. Tools and calculators

| # | Feature | GymMane implementation | Calorify status | Proposed implementation | Class | Pri | Cx | Dependencies |
|---|---|---|---|---|---|---|---|---|
| 8.1 | 1RM calculator | Epley / RTS | — | Weight × reps (+ RPE) → e1RM and a %1RM table | IMP | P1 | S | 7.2 |
| 8.2 | Plate calculator | Greedy with plate stock | — | Greedy with the gym profile's plates (pairs available) and bar; shows the closest loadable weight when exact is impossible | IMP | P1 | S | 9.1 |
| 8.3 | Warm-up calculator | 40/60/80/90 % | — | Same public scheme (40%×10, 60%×5, 80%×3, 90%×1), rounded to loadable; one tap adds them as warm-up sets | IMP | P1 | S | 8.2 |
| 8.4 | RPE load calculator | RTS table | — | Target reps @ RPE → weight from the e1RM | IMP | P2 | S | 7.2 |
| 8.5 | BMI | WHO cut-offs | **Exists** (`domain/bmi.ts`) | Reuse; not added to tools | DUP | — | — | — |
| 8.6 | Calories (Mifflin) | Yes | **Exists** (`plan.ts`) | — | DUP | — | — | — |
| 8.7 | Body fat (Navy), FFMI | Yes | — | Deferred (needs measurements) | FUT | — | S | measures |
| 8.8 | DOTS / Wilks | Yes | — | Excluded (powerlifting niche) | EXC | — | — | — |
| 8.9 | Protein / water | Yes | **Exists** (plan protein; water goal) | — | DUP | — | — | — |

## 9. Gym and equipment profiles

| # | Feature | GymMane implementation | Calorify status | Proposed implementation | Class | Pri | Cx | Dependencies |
|---|---|---|---|---|---|---|---|---|
| 9.1 | Gym profiles (places) | `GymPlace` | — | Gym profiles: name, equipment set, plates (pairs), bars, dumbbell range; one active | IMP | P1 | M | — |
| 9.2 | Presets | — | — | Presets: "Commercial gym", "Home – dumbbells", "Bodyweight only" | IMPR | P1 | S | 9.1 |
| 9.3 | Machine stacks | `weightStacks` | — | Increment per machine type in the profile | IMP | P2 | S | 9.1 |

## 10. Integration with Calorify (new value GymMane does not have)

| # | Feature | GymMane implementation | Calorify status | Proposed implementation | Class | Pri | Cx | Dependencies |
|---|---|---|---|---|---|---|---|---|
| 10.1 | Calories from strength sessions | None (cardio only) | Coarse kcal/min presets | Net-MET kcal written once into `DailyLog.activities` with overlap-aware accounting (doc 13 §6) | IMP | P0 | M | Calorie model |
| 10.2 | Today integration | — | Today has no workouts | "Training" card on Today: today's plan / quick start / last workout | IMP | P0 | M | Nav |
| 10.3 | Insights integration | — | Calories, steps, water, weight | "Training" section: workouts/week, volume, muscle balance | IMP | P1 | M | — |
| 10.4 | Nomzo (AI coach) context | Copy-paste offline prompts | Context has no workouts | Add a training summary to `NutritionContextBuilder` (last 7 days, PRs, today's plan) | IMP | P1 | S | AI |
| 10.5 | Nomzo workout card | — | 8 card types | `propose_workout` card → "Start" or "Save as routine" (through RiaCardParser validation) | IMP | P2 | M | 10.4 |
| 10.6 | Protein suggestion after training | — | Protein goal | Completion screen: a hint linking to today's protein remaining | IMP | P2 | S | — |
| 10.7 | Achievements | 20 awards | 11 rules (`first_workout_logged`) | Add training rules: first strength workout, 10/50/100 workouts, first PR, 10 t volume | IMPR | P2 | S | gamification |
| 10.8 | Streak | Day streak / goal streak | Streak counts any activity | Unchanged; a completed training session already writes an activity | RET | — | — | — |
| 10.9 | Legacy quick-workout presets | — | `MovementTrackerCard` | Keep for cardio and sport presets; recolour and fix icons; point "Strength training" to the new module; apply the overlap rule (doc 13 §6.5) | IMPR | P1 | S | 10.1 |
| 10.10 | Health Connect: write workouts | Writes `ExerciseSessionRecord` | Reads steps only | Deferred (new permission and native rebuild); useful later | FUT | — | M | HC permission |
| 10.11 | Cloud sync and multi-device | Folder zip sync | Firestore | Firestore subcollections (doc 13) | IMPR | P0 | L | rules deploy |

## 11. Platform and app extras

| # | Feature | GymMane implementation | Class | Reason |
|---|---|---|---|---|
| 11.1 | Nutrition (foods TSV, photos, macros, fasting, supplements, meal plans) | `nutrition_*` | DUP / EXC | Calorify *is* the nutrition app. GymMane's food data and photos have no stated provenance |
| 11.2 | Bodyweight log | `bodyweight` | DUP | Calorify weight tracker |
| 11.3 | Steps / Health Connect read | `health_steps` | DUP | Calorify steps |
| 11.4 | Body measurements | `measures` | FUT | Valuable, but a separate tracker project |
| 11.5 | Progress photos / timeline / compare | `timeline_*` | FUT | Storage and privacy design needed |
| 11.6 | Journal / notes with folders | `notes_*` | EXC | Session and exercise notes are enough |
| 11.7 | Moments / stickers / share cards / video export | — | EXC (share card → FUT) | Off-core |
| 11.8 | Recovery sessions (sauna, cold, breathing) | `recovery_*` | EXC | Off-core |
| 11.9 | GPX/FIT routes, Strava FIT export | `route_*`, `fit_export` | EXC | Off-core; cardio GPS is not a goal |
| 11.10 | CSV imports from 15 apps | `workout_import` | FUT | Strong/Hevy import is worth doing after v1 |
| 11.11 | Gym passes (QR/barcode wallet) | `gym_pass_*` | EXC | Off-core |
| 11.12 | NFC tags, Quick Settings tiles, app-icon switching | — | EXC | Native extras |
| 11.13 | Wear OS app, iOS widgets, Live Activities | `lib/wear`, `ios/GymManeWidgets` | FUT | Native targets |
| 11.14 | Folder sync / self-host server / MCP server | `packages/sync`, `server`, `mcp` | EXC | Calorify uses Firestore |
| 11.15 | Offline copy-paste AI | `meal_ai`, `ai_plan_screen` | EXC | Nomzo is a real in-app coach |
| 11.16 | 22 languages | `l10n` | EXC (for now) | Calorify is English-only |
| 11.17 | Themes, text size, high refresh | settings | EXC | Calorify is light-only, with system text scaling |
| 11.18 | Onboarding | Generic | RET | Calorify's onboarding exists; add an optional "Training experience" step later (FUT) |

## 12. Settings (training)

| # | Feature | GymMane implementation | Proposed implementation | Class | Pri |
|---|---|---|---|---|---|
| 12.1 | Units kg/lb | Yes | Reuse Calorify units | RET | — |
| 12.2 | Weight step | kg 2.5 / lb 5 | Default from units; per-exercise override | IMP | P1 |
| 12.3 | Default rest | 90 s | 120 s (compound), 90 s (isolation) defaults from the catalogue; customizable globally, per exercise, per routine, and in live sessions | IMP | P0 |
| 12.4 | Rest notification on/off, vibrate | Alarm styles | On/off plus vibrate | IMP | P1 |
| 12.5 | RPE/RIR logging | Off | Off; scale choice | IMP | P1 |
| 12.6 | Week start | Mon/Sat/Sun | Reuse the app convention (Monday) | RET | — |
| 12.7 | Weekly goal | 4 | 3 | IMP | P1 |
| 12.8 | Keep screen on | On | On | IMP | P1 |
| 12.9 | Muscle set goal | 12 | 10 per group (fixed in v1) | IMP | P2 |
| 12.10 | Attribution / licences screen | **None** (a gap) | Profile → About → "Exercise art & licences" | IMP | P0 |

## 13. Future enhancements (consolidated)

| Feature | Notes |
|---|---|
| Circuits / interval timers | Includes timed work/rest rounds |
| Rest-pause and cluster sets | Niche set kinds |
| One-sided L/R sets | Per-side reps and side rest |
| Android Live Update / iOS Live Activity | Needs native code |
| Calisthenics ladders | Progression chains |
| Relative strength levels | Needs thresholds with clear provenance |
| Monthly recap | Story-style summary |
| CSV export and import (Strong/Hevy) | — |
| Body measurements | Separate tracker project |
| Progress photos | Needs storage and privacy design |
| Wear OS / widgets | Native targets |
| Per-exercise media | Needs a video dependency |
| Health Connect ExerciseSession write | New permission and native rebuild |
| Fatigue/recovery decay model | Replaces "last trained N days ago" |
| Translations | Exercise names and UI |
| Training-experience onboarding step | Optional onboarding addition |
| AMRAP and volume progression | Additional progression rules |

## 14. Counts

Counted by script over the numbered rows in this document. There are 141 rows. A row marked "X / Y" is counted under its first class.

| Class | Count |
|---|---|
| IMP | 87 |
| IMPR | 9 |
| EXC | 19 |
| FUT | 16 |
| DUP | 6 |
| RET | 4 |

The IMP and IMPR rows (96 in total) are the full product scope. By priority:

| Priority | Count |
|---|---|
| P0 | 31 (includes 12.10 licence obligation) |
| P1 | 46 |
| P2 | 19 |

The recommended order is in doc 14.
