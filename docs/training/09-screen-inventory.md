# 09: Screen inventory

**How to read this.** Each entry gives:
- the screen **ID** (the prototype uses the same ID as its route name),
- **Type**: tab root / slide-in / sheet / layer,
- **Sections**, **Key interactions** and **States**.

Every screen has the four standard states: loaded, empty, loading and error. They are listed only where they are special. **P** marks the release priority. Journeys refer to doc 06.

---

## A. Integration points in existing screens

| ID | Type | What changes |
|---|---|---|
| `today` (existing) | tab root | Adds the **Gym & Training card** at the top of `"Body & activity"`, above the 2×2 grid (4 states below); opens `TrainingHub` slide-in (Option B). HeroCalorieCard reflects Option C2 (`addWorkoutKcalToBudget` toggle + Measured HC vs Estimated distinction) |
| `nomzo` (existing) | tab root | Chat gains a `propose_workout` card: title, exercise list (name · sets × reps), est. time, **Start now** / **Save as routine** |
| `insights` (existing) | tab root | Uses identical Option C2 burn formula as `Today` + adds a **Training** section after Weight: workouts/week bars vs goal, weekly volume, muscle balance mini-heatmap → opens `train.progress` inside `TrainingHub` |
| `profile` (existing) | tab root (unchanged) | Preserved in its bottom tab bar position; adds **Training settings** and **Exercise art & licences** (under About) |
| `stepTracker` (existing) | slide-in | Displays `Measured · Health Connect` vs `Estimated` source badge; quick-workout cards use Ionicons; `"Strength training"` opens `train.start` |

**Today Training card states**
- **Planned today:** "Today · Push Day · 5 exercises · ~50 min" plus a [Start] button.
- **Rest day:** "Rest day · Next: Wed · Legs", with a ghost [Start anyway] button.
- **No plan:** "Start a workout" plus [Start] and a "Follow a program" link.
- **Live:** "Workout in progress · 32:10" plus [Resume].
- **Done today:** "Done · Push Day · 52 min · 9.4 t · 310 kcal" plus a chevron.

## B. Training hub

### B1. `train` — Training dashboard (Option B `TrainingHub` slide-in root) · P0
**Sections**
1. Header: `"Gym & Training"` slide-in back button → Today, plus actions (calendar → history, ⚙ → settings), followed by the sticky internal Training nav strip (`Overview · Library · Routines · History · Progress · Tools`).
2. **Today card** (hero): the plan, muscle chips, [Start workout].
3. **This week:** ring "2 / 3 workouts", a Mon–Sun strip (dot = trained, outline = planned), and streak weeks.
4. **Quick start row:** chips Empty · Routines · By muscle · Log past.
5. **Muscle snapshot:** a small front/back heatmap (7 days) plus "Most trained · Least trained" → `train.muscles`.
6. **Recent workouts:** 3 rows → `train.session`; "See all" → `train.history`.
7. **Strength highlight:** "Bench Press e1RM 82.5 kg ↑ 4.5 kg in 30 days" → `train.exerciseProgress`.
8. **Upcoming:** the next 3 plan days.
9. **Tools row:** Plates · Warm-up · 1RM · RPE → `train.tools`.
10. Shortcut tiles: Library · Routines & programs · Progress · History.

**Empty (new user):** an illustration area (training-light circle plus `barbell` icon), "Your training lives here", and buttons [Follow a beginner program] [Start empty workout] [Browse exercises].

### B2. `train.start` — Start sheet · P0
A bottom sheet.
- **Header:** "Start a workout" plus a gym-profile chip ("My Gym ▾").
- **Rows:**
  - Today's plan (if any)
  - My routines (3 most recent, plus "All")
  - Empty workout
  - Pick by muscle
  - Log a past workout

### B3. `train.library` — Exercise library · P0
**Sections**
- **Search field** (48 px).
- **Filter chip row:** Muscle ▾ · Equipment ▾ · Level ▾ · "My equipment" toggle.
- **List:** a FlatList (`FlatList` in production) of rows: 56 px art thumb (or glyph), name, "Chest · Barbell", level dot.
- **Grouping:** a "Recent" section first when the query is empty, then A–Z.

**Key interactions**
- A body icon in the header → `train.bodymap` (selection mode).
- Selection mode (from session, routine or start) shows checkboxes and a sticky "Add N" bar.

**Empty:** "No exercise called 'x'" plus [Create custom exercise].

**Loading:** skeleton rows (art thumbnails only).

### B4. `train.exercise` — Exercise detail · P0
**Sections**
- **Hero:** the animated art (square), name, chips (primary muscle in training, secondary muscles outlined, equipment, level).
- **Segmented tabs:** Overview · History · Records.
  - **Overview:** a mini body map (primary and secondary), numbered steps, and a "Form cues" list.
  - **History:** session list with sets ("Tue 3 Dec · 60×10, 62.5×8, 62.5×8").
  - **Records:** best weight, best e1RM, best set volume, a rep-records table (1–12 reps), and an e1RM chart → `train.exerciseProgress`.
- **Sticky bottom:** [Add to workout] (live session) or [Add to routine].

**Empty:** History and Records with no data show "Log this exercise to see your history".

### B5. `train.bodymap` — Body map explorer / picker · P1
**Sections**
- A Front / Back segmented control.
- A ♀/♂ chip (defaults from the profile).
- The SVG body (fills about 60% of the height).
- Under it: the selected-muscle chips with ×.
- **Bottom panel:** "2 muscles · 18 exercises" plus [Show exercises].
- A "List" toggle switches to a checklist of 15 muscles (accessibility path).

**Modes**
- **explore:** tapping a muscle opens an info sheet: sets this week, last trained, top exercises.
- **pick:** multi-select, then go to the library filtered by those muscles.

### B6. `train.live` — Live session · P0 (full-screen layer)
**Header**
- ˅ minimise · the session name (editable) · elapsed `32:10` · ⋯ menu (Pause, Add note, Reorder, Finish, Discard).
- Under it: a thin overall progress bar (sets done / planned).

**Exercise strip:** horizontal chips, one per exercise, each with progress (e.g. "3/4"). Supersets are grouped with a bracket and A1/A2 labels.

**Exercise cards** (vertical scroll; the current one expanded)
- Name (tap → demo sheet: art plus steps) and a ⋯ menu (Swap, Notes, Rest default, Remove, Move).
- The target chip "Target 62.5 kg × 8–12" (from progression) with a ↻ apply button.
- The plate hint for barbell.
- Set rows (§4.1 in doc 08).
- "+ Add set" and a "+ Warm-up sets" link.

**Bottom**
- The **rest dock**, when resting.
- The sticky action bar: [Add exercise] (ghost) and [✓ Complete next set] (primary; it completes the active row with its current values).

**Sheets**
- keypad
- set kind / RPE
- swap
- exercise picker (library in selection mode)
- reorder (drag list)
- rest adjust

**Finish:** if sets are unchecked, a dialog; then go to `train.complete`.

**Discard:** a dialog with destructive styling.

**Special states**
- **Paused:** the elapsed clock greys out, a "Paused" chip shows, and the rest freezes.
- **Backdated mode** (Log past): no rest timer; the header shows the date and time; Finish asks for the duration.
- **Recovery prompt** (> 6 h): a modal "Finish at last set (18:42) · Keep going · Discard".

### B7. `train.complete` — Workout complete · P0
**Hero:** "Workout complete", the name, and the date.

**Stat tiles (2 × 2)**
- Duration
- Volume (t or kg)
- Sets
- **kcal**, in terracotta, with an "i" button → sheet "How we estimate" (MET, minus steps during the workout).

**Sections**
- **PRs:** a list with trophy chips ("Bench Press · 65 kg × 8 · new best e1RM 81.3 kg").
- **Muscles trained:** a mini heatmap plus chips.
- **Exercises:** a summary list (name · best set).
- **Nutrition nudge** (green): "You have 42 g protein left today" → opens the food log.
- Rate the session (optional): 3 face chips (hard / okay / easy). Stored, not shared.

**Actions:** [Done] (primary) · "Save as routine" (ghost) · "Edit times".

### B8. `train.routines` — Routines & programs · P1
- A segmented control: **My routines** | **Programs**.
- **My routines:** cards ("Push Day · 4 exercises · ~45 min · last done 3 days ago") with a ▶ start button and a ⋯ menu (Edit, Duplicate, Archive, Delete). Plus "+ New routine".
- **Programs:** cards for 6 templates: name, days/week, level, equipment, and "Active" badge. Tap → `train.program`.
- **Active program banner:** "Full Body Beginner · Week 2 · next: Day B (Wed)".

### B9. `train.routineEdit` — Routine editor · P1
**Fields**
- Name.
- Exercise cards. Each has:
  - steppers for sets, rep min, rep max and rest (± 15 s)
  - optional target weight
  - a ⋯ menu (Swap, Remove, Link with next)

**Key interactions**
- Supersets appear as a bracket.
- Long-press drag to reorder.
- "+ Add exercises" → library (select mode).
- Footer: an estimated time ("~45 min") and [Save] (disabled when there are 0 exercises).

### B10. `train.program` — Program detail · P1
**Sections**
- Hero: name, goal, days/week, level, equipment, duration in weeks.
- A day list: each day expands to show its exercises with sets × reps.
- [Customise] → copies the program into editable routines.
- [Start program] → schedule sheet.

**Schedule sheet:** a weekday multi-select (suggested days pre-ticked) or "In order, whenever I train". Then [Start].

### B11. `train.history` — History · P1
**Sections**
- A month calendar (training days have training dots; today is outlined), with ‹ › to change month.
- Below it, a list grouped by week, with week totals (sessions · volume).
- Filter chips: All · This month · Routines ▾.

**Empty:** "Your workouts will show up here" plus [Start].

**Error (sync):** a "Not backed up yet" chip on the affected rows.

### B12. `train.session` — Session detail · P1
**Sections**
- Header: name, date, duration, and [⋯] (Edit, Delete, Save as routine).
- Stat tiles: volume, sets, kcal (with a "counted in calories" note), PRs.
- Exercises with all their sets (set-kind badges, PR chips, RPE).
- Muscles.
- Notes.
- [Repeat workout] (primary).

**Edit mode:** set rows become editable; date and time pickers. Save → recomputes PRs and kcal.

### B13. `train.progress` — Strength analytics · P1
**Range control:** 4W · 3M · 6M · 1Y.

**Cards**
1. **Workouts per week** (bars vs the goal line).
2. **Weekly volume** (bars).
3. **Top lifts:** a list of the e1RM, the delta and a sparkline → `train.exerciseProgress`.
4. **Personal records:** the latest 5, then "All PRs".
5. **Muscle distribution:** horizontal bars of sets per muscle group vs target, plus "Open muscle map" → `train.muscles`.
6. **Training frequency:** a heat strip of days per week.

### B14. `train.exerciseProgress` — Exercise progress · P1
- An e1RM line chart (range control) with a tooltip pin.
- A toggle between best set, weight and volume.
- Rep-records table.
- Recent sessions.

### B15. `train.muscles` — Muscle heatmap · P1
- A 7 days / 30 days segmented control.
- Front and back body heatmap, plus a legend (0 · 1–4 · 5–9 · 10–14 · 15+ sets).
- A sorted bar list ("Chest 12 / 10 ✓", "Hamstrings 3 / 10").
- An "Under-trained this week" chip list.
- Tap a muscle → an info sheet.

### B16. `train.settings` — Training settings · P1
**Rows**
- Units (read-only; links to the app setting).
- Default rest: compound (120 s) and isolation (90 s).
- Rest notification (on/off).
- Vibrate at rest end.
- Weight step (2.5 kg).
- RPE logging (Off / RPE / RIR).
- Weekly goal (1–7).
- Keep screen on during workouts.
- Gym profiles ›
- Exercise art & licences ›

### B17. `train.gyms` — Gym profiles · P1
- A list of profiles; the active one has a check radio.
- "+ New profile" opens a preset sheet: Commercial gym · Home: dumbbells · Bodyweight only · Custom.

### B18. `train.gymEdit` — Gym profile editor · P1
**Sections**
- Name.
- **Equipment:** a checklist grid with Ionicons tiles.
- **Bars:** 20 / 15 / 10 kg toggles.
- **Plates:** a row per plate size with a pairs stepper (25, 20, 15, 10, 5, 2.5, 1.25 kg; lb set when units are lb).
- **Dumbbells:** min, max and step.
- **Machine step:** 2.5 / 5 kg.

### B19. `train.tools` — Tools · P1
- A 2 × 2 tile grid: Plate calculator · Warm-up · 1RM · RPE. Each opens a sheet.

| Tool | Inputs | Output |
|---|---|---|
| **Plates** | Target, bar | Per-side plate pills (coloured by size), "Loaded: 102.5 kg"; when exact is impossible, the nearest lower and higher loadable weights |
| **Warm-up** | Working weight, bar | 4 rows (40%×10, 60%×5, 80%×3, 90%×1) rounded to loadable; [Add to current workout] when a session is live |
| **1RM** | Weight, reps, optional RPE | e1RM plus a %1RM table (100 → 60%) with reps |
| **RPE** | e1RM (or pick an exercise), target reps and RPE | Load |

### B20. `train.customExercise` — Create custom exercise · P1
- **Fields:** name, tracking type (Weight & reps / Reps / Time / Distance & time), primary muscle (body map picker or list), secondary muscles, equipment, and notes.
- [Save].

### B21. `train.licences` — Exercise art & licences · P0 (obligation)
- The attribution texts from doc 04 §6, each source with its licence name and link (shown as text in the prototype), and the per-exercise art credit list (collapsible).

## C. Screen count
- **New screens and sheets:** 21.
- **Existing screens touched:** 5.

The prototype implements all of them, plus a debug panel for:
- the nav variant (A / A2 / B)
- the training colour
- the art source (Workout Guide / fallback glyph)
- forcing states (empty / loading / error / offline)
- simulating a kill and resume
- rest duration ×10 speed-up
