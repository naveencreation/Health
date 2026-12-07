# 06: User journeys

Each journey has four parts:
- **Normal flow:** the steps.
- **Alternative flows:** marked *Alt*.
- **Empty states:** marked *Empty*.
- **Edge cases:** marked *Edge*.

Screen names follow doc 09. Navigation follows variant A2 (doc 07). In variant B, "Train tab" means "Training hub slide-in".

---

## J1. A beginner starts their first workout
**Normal**
1. Today → Training card ("New to training? Start with a simple plan").
2. Train dashboard empty state → **Follow a beginner program**.
3. Programs → "Full Body Beginner (3×/week)" → **Start program**.
4. Schedule sheet: pick 3 days (Mon/Wed/Fri suggested) → Save.
5. The dashboard shows "Today: Full Body A" → **Start**.
6. LiveSession opens with 5 exercises. Set rows are prefilled with the target reps. The weight starts **empty** with a hint ("Pick a weight you can lift 10 times with good form"). Bodyweight exercises need no weight.
7. The user taps an exercise name → a mini demo plays (art plus 3 steps).
8. Enter weight, ✓ → rest 90 s starts → the next set row is highlighted.
9. After the last set → **Finish** → Completion: duration, sets, "Great first workout", kcal, protein hint → **Done**.

**Alt**
- J1a. Today isn't a scheduled day → the dashboard shows "Next: Wed · Full Body B" plus a **Start anyway** button.
- J1b. The user skips programs → **Empty workout** → J3.
- J1c. The user is a guest → everything works and nothing syncs. A one-time hint in Completion: "Sign in to back up your workouts".

**Empty:** no gym profile yet → the program picker asks "Where do you train?" (Gym / Home with dumbbells / No equipment) and creates a gym profile from a preset.

**Edge**
- The user leaves mid-session → J10.
- No body weight logged → bodyweight volume uses the profile weight (from goals). The kcal estimate uses the profile weight.

## J2. Choosing exercises from the body map
**Normal**
1. Start → **Pick by muscle** (or Library → body icon).
2. BodyMap (front). Tap **Chest** (highlights) → tap the flip to back → tap **Triceps**.
3. The bottom panel shows "2 muscles · 18 exercises" → **Show exercises**.
4. The exercise list is ranked: equipment you have first, then beginner first for new users.
5. Multi-select 3 → **Add 3 to workout** → LiveSession.

**Alt**
- J2a. The user toggles male/female (defaults from profile sex; the override is remembered).
- J2b. The user taps a selected muscle again to deselect it.
- J2c. Accessibility: a "List" toggle shows muscles as a checklist (screen-reader path).

**Empty:** selected muscles plus the equipment filter give 0 results → "No exercises for this equipment. **Show all equipment**".

**Edge:** a tiny region (forearm) → its hit area is padded to ≥ 44 px, using a transparent stroke on the SVG path.

## J3. Searching for an exercise
**Normal:** Library → type "inc db" → results include "Incline Dumbbell Press" (token/abbreviation aliases) → tap → ExerciseDetail.

**Alt**
- Filters: Equipment = Dumbbell, Level = Beginner. Chips show active filters with ×.
- Recent searches and recently used exercises show at the top when the query is empty.

**Empty:** no match → "No exercise called 'xyz'. **Create custom exercise**" (prefilled name).

**Edge**
- Diacritics and case are ignored.
- A 1-character query shows recents only.
- Search runs in < 50 ms (FR-8).

## J4. Creating a custom routine
**Normal**
1. Train → Routines → **New routine**. Name it "Push Day".
2. **Add exercises** (picker with multi-select) → 4 added.
3. Per exercise: set the sets (3), rep range (8–12), rest (auto: 120 s compound / 90 s isolation; editable), and an optional target weight.
4. Long-press drag to reorder. Select 2 exercises → **Link as superset**.
5. **Save** → the routine card shows "4 exercises · ~45 min".

**Alt**
- Duplicate an existing routine. Create a routine from a finished session ("Save as routine" in SessionDetail).

**Empty:** routines list empty → "Build your own, or start from a program".

**Edge**
- Saving with 0 exercises is disabled.
- The same exercise twice is allowed (for example, a back-off set block).
- Editing a routine during a live session from that routine affects only future sessions.

## J5. Following a predefined program
**Normal**
1. Programs → "Push · Pull · Legs (6 days)" → ProgramDetail shows the days and their exercises.
2. **Customise** (swap exercises, change sets) → **Start program**.
3. Choose the schedule: weekdays or "in order, whenever I train" (rotation).
4. The dashboard shows Today's day and the upcoming week strip.

**Alt**
- Switch program → confirm: "Your current program's routines stay in My routines".
- Skip today → the rotation doesn't advance; weekday mode marks the day skipped.

**Edge:** starting a program mid-week → the first session is the next scheduled day; offer to "Start Day 1 now".

## J6. Starting and completing a gym session
**Normal:** Start → routine → LiveSession → log every set (J7) → **Finish** → confirmation if any sets are unchecked ("3 sets not completed: Finish anyway / Keep going") → Completion → Done.

**Alt**
- Finish with no completed sets → "Nothing logged: discard this workout?".
- Edit the start/end time on Completion if the user forgot to finish (default suggestion: the last completed set + 2 min).

**Edge**
- The session crosses midnight → it belongs to the start date (FR-9).
- Finish is tapped twice → idempotent (FR-5).

## J7. Logging sets, reps and weights
**Normal**
1. The set row shows: `Set 1 | Previous 60×10 | [ 60 ] kg | [ 10 ] reps | ✓`.
2. Tap **Previous** → copies 60×10 into the fields → tap ✓ → haptic success, the row turns training-tint, rest starts.
3. Tap the weight field → **numeric keypad sheet**:
   - large digits, ± step buttons (2.5 kg)
   - a recent-values row
   - a "per side" plate preview for barbell
   - **Done**
4. **Add set** copies the last set's values.

**Alt**
- Set kind: tap the set number → sheet with Warm-up / Working / Drop / Failure (+ RPE when enabled).
- RPE: when enabled, after ✓ a 6–10 chip row slides in under the row (optional, auto-dismisses).
- Bodyweight exercise: reps only (+ optional "+ kg").
- Duration exercise: a `mm:ss` field with a ▶ stopwatch button.

**Empty:** no previous data → the Previous column shows "—". The target chip shows the routine target ("8–12").

**Edge**
- Weight 0 with weight_reps → allowed (empty bar); volume counts 0.
- Reps > 100 or weight > 700 kg → clamped with an inline warning.
- Unit lb → stored as kg (FR-2).

## J8. Switching between exercises
**Normal:** a horizontal **exercise strip** at the top (chips with progress dots) → tap a chip to jump. Or scroll the vertical list. The current exercise card is expanded and the others are collapsed into summaries.

**Alt**
- Exercise menu (⋯): Swap · Reorder · Remove · Notes · Rest default · View demo.
- Swap → a sheet of alternatives (same primary muscle and available equipment).

**Edge**
- Removing an exercise that has completed sets → confirmation.
- Swap keeps the completed sets under the old exercise. Only uncompleted sets move.

## J9. Taking rest between sets
**Normal**
- ✓ → a rest bar appears docked above the bottom actions: `Rest 1:30 ▮▮▮▮▯ −15 +15 Skip`. It counts down.
- At 0 → haptic (warning pattern) plus the bar flashes "Rest done", then auto-collapses after 5 s.

**Alt**
- The app is backgrounded → a notification fires at 0 ("Rest over: Bench Press, set 3 of 4"). Tapping it opens the session.
- Superset → rest starts only after the last exercise in the round.

**Edge**
- Adjust below 5 s → clamps to 5 s. Above 600 s → clamps.
- Skip / adjust / finish → the scheduled notification is cancelled or rescheduled.
- The device was asleep → the time remaining is recomputed from `restEndsAt` on resume.
- Notification permission denied → in-app only, plus a one-time hint in Training settings.

## J10. Minimising and resuming an active workout
See doc 07 §8.2–8.3.

**Edge**
- Opening the food scanner auto-minimises the session.
- Signing out during a live session → confirm "Your workout in progress will be saved on this device", then the draft stays scoped to the uid. It is not visible to the next user.
- Deleting the account → the draft is erased.

## J11. Reviewing workout history
**Normal**
1. Train → History: month calendar (training days dotted) plus a list grouped by week. Each row shows: "Push Day · Tue 3 Dec · 52 min · 9.4 t · 2 PRs".
2. Tap a row → SessionDetail: exercises with their sets, PR badges, muscles, kcal.

**Alt:** Repeat (starts a new session with the same exercises and last values as Previous) · Save as routine · Edit (fix a weight; recomputes PRs and kcal) · Delete (removes the activity row too; undo toast).

**Empty:** "Your workouts will show up here" plus a Start button.

**Edge:** an edit that changes the date moves the activity row to the new date (one write each to the old and new daily logs).

## J12. Tracking strength improvements
**Normal**
1. Train → Progress → "Top lifts" list (best e1RM, change over 30 days).
2. Tap "Bench Press" → ExerciseProgress: an e1RM line (3M/6M/1Y), best sets, the rep-record table, and recent sessions.

**Empty:** fewer than 2 sessions for an exercise → "Log this exercise twice to see a trend".

**Edge:** a unit switch rescales the axis labels only.

## J13. Reviewing muscle training distribution
**Normal:** Progress → **Muscles**: body heatmap (front/back) for the last 7 days (toggle 30), with a bar list of sets per muscle group against the target (10/week). Tap a muscle → "Chest: 12 sets this week · last trained 2 days ago · top exercises".

**Alt:** Insights tab → Training section → a muscle balance card links here.

**Empty:** a grey body (with the training tint at 0) and the note "Complete a workout to see which muscles you trained".

## J14. Managing gym equipment
**Normal**
1. Training settings → Gym profiles → "My Gym" (from the preset).
2. Edit the equipment checklist (Barbell, Dumbbells, Cable, Machines, Kettlebell, Bands, Pull-up bar, Bench).
3. Set the plates (pairs available per size), the bar weight (20/15/10) and the dumbbell range (2–40 kg, step 2).
4. The active profile filters the library ("My equipment" toggle on by default) and feeds the plate calculator.

**Alt:** multiple profiles (Gym / Home / Travel) → switch from the Start sheet header.

**Edge**
- An exercise in a routine isn't available in the active profile → a warning chip plus a Swap suggestion.
- The plate calculator can't hit the target exactly → it shows the nearest lower and higher loadable weights.

## J15. Receiving workout recommendations from Nomzo
**Normal**
1. Nomzo chat: "I only have 30 minutes and dumbbells today."
2. Nomzo replies with text plus a **workout card**: "30-min Dumbbell Full Body · 5 exercises · 3×10–12".
3. Card actions: **Start now** → LiveSession · **Save as routine** · **Swap an exercise**.
4. After a workout, Nomzo knows it ("You trained legs yesterday; today is a good day for upper body").

**Alt:** "What should I eat after training?" → Nomzo uses the session kcal and today's protein remaining.

**Edge**
- The card names an exercise not in the catalogue → the parser maps it by alias, or drops it.
- Sets, reps and rest are clamped by the parser (1–10 sets, 1–50 reps, 15–600 s rest).
- Duration cap: 120 min.
- No medical claims.
- No BYOK key → the existing BYOK setup flow (unchanged).
