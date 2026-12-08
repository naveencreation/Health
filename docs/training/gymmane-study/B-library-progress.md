# GymMane study B: routines, library, history, progress, recap, awards, moments, share

Source: GymMane (Flutter, GPLv3, art CC BY-SA), read-only study. Nothing copied; structure and behaviour only. UI labels are quoted English strings from `lib/l10n/app_en.arb`. Visuals in the reference are dark-theme, rounded "soft cards", Phosphor icons, Urbanist-like type, terracotta/ember accent, sage green for "good", brass/orange for "warn".

Screenshots seen: `docs/screenshots/mock/07-routines.png`, `06-library.png`, `02-progress.png`, `05-history.png` (note: despite its name this one is actually the *exercise detail* screen, scrolled to Goal / Next / How to / History / Notes / Similar). `mock/11-body.png` and `desk-progress.png` were not opened (11-body is Measures, out of scope).

Global conventions used by almost every screen
- Header = `ScreenHeader` / `SheetPage`: round back button, big title, optional small eyebrow/subtitle, round icon actions on the right.
- Section label = tiny all-caps tertiary text with wide letter spacing (e.g. "YOUR ROUTINES", "EXERCISES · 5").
- Cards = `SoftCard` (large radius ~22, raised surface, no border). Lists inside a card are separated by hairline dividers.
- Sheets = bottom sheets with a title (`SheetTitle`, optional subtitle), `OptionGroup` rows (icon + label + optional right-hand detail, `danger` rows in red, check mark for selected), `PrimaryButton` ("DONE"/"SAVE") and `GhostButton` (outline).
- Confirmations = `askConfirm` dialog (title, body, confirm label, `danger` styling). Undo = a "notch toast" at top with an action label "Undo".
- Weight/volume/distance always go through user unit settings (kg/lb, km/mi). Volume tonnes shown as "t".
- Dates are local; weeks start on a user-chosen weekday (`weekStartDay`), and all weekday rows/calendars rotate accordingly.

---------------------------------------------------------------------------
## 1. Routines (weekly plan + routine folders)

- File: `lib/screens/routines_screen.dart` (+ `widgets/routine_folder.dart`, `state/routines_state.dart`, `catalog/program_templates.dart`)
- Screenshot: `docs/screenshots/mock/07-routines.png`
- Purpose: define which routine is on which weekday (or a rotating sequence) and manage the list of routines, grouped in folders.
- Entry: Train/Home "plan" tap and "Weekly plan" links (`fit.goRoutines()`); today-card long menu item "Weekly plan"/"Rotation". Exit: back arrow (`backFromRoutines`), tap a routine folder (opens editor), start a workout (goes to session).

### Layout, top to bottom
1. Header: back button, title "Routines" (size 22), right actions: round download icon ("Import routines" -> plan import sheet) and, only if at least one active routine exists, round share icon ("Share my week" -> share menu).
2. Row: small all-caps label "WEEKLY PLAN" (switches to "ROTATION" when in rotation mode, cross-fades) + a 2-option segmented toggle "Fixed week" / "Rotation".
3. Plan card (animated swap with slight horizontal slide between modes):
   - Fixed week: a card with 7 day rows, ordered from the user's week start. Each row: weekday short name left (e.g. "Mon"), right side shows the assigned routine title(s) joined with " + ", or greyed "Rest day"; chevron right. Today is highlighted; a small marker shows when that day's plan was moved ("moved" days). Screenshot shows Mon Push, Tue Push, Wed Pull, Thu Rest, Fri Legs, Sat/Sun Rest.
   - Below the card (only if routines exist): horizontal scroll row of "plan chips": one chip per saved plan (name; active one filled with accent) and a trailing "+ New plan" chip. Tapping the active chip opens its menu; tapping another chip switches the whole week to that saved plan (haptic tick).
   - Rotation: see section "Rotation card".
4. Label "YOUR ROUTINES".
5. If none: text "No routines yet. Create one and add your exercises."
   Else: for each group (named folder) a bordered card: header row (folder icon-ish name, count, caret that rotates, "..." button) and, when expanded, a grid of routine folders; then the ungrouped routines as a grid; then (if any archived) a collapsible "Archived" header with count and caret that reveals archived routines.
   Routine grid: columns = floor(width/250) clamped 2..4 (two on phone), 12 px gap.
6. Action buttons stacked at the bottom: primary "NEW ROUTINE" (creates a blank routine and opens the editor), ghost "Ready-made plans" (stack icon -> templates sheet), ghost "Import routines", and, only if AI is enabled, ghost "Routine with AI" (sparkle).
- Desktop variant: two columns (plan + buttons left, routines right).

### Routine folder tile (the visual from the screenshot)
- A tab-shaped "folder" with 1-2 coloured "paper" lines peeking from behind a front card. Colour = one of 6 pastel hues (peach, violet, sage, sky, sand, pink) chosen by the routine's colour index or, by default, derived from its id.
- Front card: routine title with a chevron (tap = open editor), a round "more" button (vertical dots) top-right, small caption `group · N exercises` (if the routine was done recently the caption becomes e.g. "Done today" / "Done yesterday" / "N days ago" instead of group), and a tiny muscle body figure (front/back) showing worked muscles (if the "mini body" setting is on and the routine has exercises).
- Below the folder: a text button "Start workout" with play icon when the routine has exercises; otherwise "Add exercises" with plus (opens editor).
- Tap folder = open editor; tap menu button = routine menu.

### Interactions and sheets
- Day row tap -> "Set {Weekday}" sheet. Rest day option (moon icon, selected when empty) plus every routine (grouped order, with the group name as the right detail). Single-select closes the sheet. When the user has "multi plan" enabled the hint reads "Tap every routine for this day. They go in the order you add them." and rows toggle (several routines per day). If the day was moved this week, an extra first row "Back to the weekly plan" (undo icon, detail = what the plan says).
- Share icon -> sheet with "Share my week" ("All your routines and the day each one is on."), "Plan as PDF" ("A clean sheet with your week and every routine, ready to print or send."), then label "SHARE ROUTINE" and one row per routine (`group · N exercises`).
- "+ New plan" -> sheet "New plan" ("Changes to the week are saved in the selected plan"): "Save this week" (keep current week as a plan you can come back to) or "Start an empty week" (current week stays saved as a plan); then a text prompt "Plan name".
- Active plan chip menu: "Rename", "Delete plan" (confirm: "Delete plan" / "Your logged days stay as they are.").
- "Ready-made plans" sheet ("Classic programmes, built from your own library. You can change anything afterwards."): one card per template with stack icon, name, one-line blurb, and "N days". Tap adds the template's days as new routines and toast "N routines added" (subtitle = template name, green). 12 templates exist:
  - Full Body (3 days Mon/Wed/Fri: squat, bench, row, OHP, RDL, plank; "Three full-body days a week. The one to start with.")
  - Push Pull Legs (Push 5 ex., Pull 5, Legs 5; "Three or six days a week")
  - Arnold Split ("Chest and back, shoulders and arms, legs. The classic six-day split.")
  - Upper Lower ("four days a week")
  - ABCD Split, ABCDE Split (4 / 5 days, one muscle group focus)
  - StrongLifts 5x5 (Workout A squat/bench/row 5 sets, B squat/OHP/deadlift 1 set)
  - Starting Strength (A and B alternating, squat every session)
  - Recommended Routine (r/bodyweightfitness full body x3)
  - No Kit ("Nothing but a bar to hang from and the floor.": Home A push-up/pull-up/squat/plank, Home B dips/chin-up/lunge/leg raise)
  - Three calisthenics progressions (one-arm push-up, pull-up, pistol squat; 5 levels with warm-up, ladders of progressively harder exercises).
  Template shape: template -> days -> exercises (name, sets, optional rep range, time, rest, superset flag, note) plus optional `ladders` (ordered exercise progressions) and a suggested weekday.
- Routine "..." menu (sheet titled with routine name, subtitle "N exercises"): Edit, Start workout (if has exercises), Share routine, Export as PDF (if has exercises), Duplicate routine, Reorder routines (if group has more than one), Archive routine / Restore (toast "Routine archived" with Undo), Delete (confirm "Delete this routine?", body = name).
- Group "..." menu: Move group up/down, Reorder routines (sheet "Reorder routines" - "Drag to change the order they show in." with drag handles), Rename group (prompt, hint "Push / Pull / Legs, 5×5..."), "Remove group, keep routines", "Delete group and routines" (confirm: `Delete "{name}"?` body "{N routines} will be deleted. Your workout history is kept.").
- Tapping the group header toggles collapse (state remembered).

### Rotation mode ("Rotation" tab) - cyclic plan instead of weekdays
- Intro text: empty -> "Add your routines in the order you'll do them: A, B, C..."; else "Next up is whatever follows your last workout, whatever the day."
- Progress strip of small segments (done = green, current = accent, rest = muted) and "{done} of {total} done this round".
- Reorderable list of steps (drag handle). Routine step row: letter badge (A, B, C...) or check mark when done this round, routine title, caption "Next · N exercises", mini body figure. Rest step row: bed icon, "Rest day", caption "Today"/"Next" + "Moves on by itself the next day".
- Footer rows: "+ Add routines" (multi-select sheet "Add routines" - "They go in the order you tap them.", DONE), "Add a rest day" (bed icon, only once there are routines), divider, "Start a new round" (counter-clockwise arrow).
- Step menus: routine step -> Make it the next one, Start workout, Edit, "Add again" (duplicate step), Remove from rotation. Rest step -> "Skip this rest day" (if it is next) or "Make it the next one", "Remove from rotation".
- Today-card plan menu (used from Home): "Skip to the next one" (rotation) or "Move to another day" ("Just this once; your weekly plan stays the same."; list Tomorrow + next 6 days each with the routine already there or "Rest day"; toast "Workout moved" with Undo), Edit, Weekly plan.

### Business rules
- Weekly plan maps weekday -> list of routine ids; days without entry are rest days. Rest days are excluded from streak breaking (unless a "loose rotation": 2 free days allowed).
- Saved plans: a snapshot of the week; switching plans swaps the week. Deleting a plan never deletes logged workouts.
- Routine colour, group (folder name), archived flag, and per-exercise settings live on the routine.

---------------------------------------------------------------------------
## 2. Routine editor

- File: `lib/screens/routine_edit_screen.dart`
- Screenshot: none.
- Entry: tap routine folder, routine menu "Edit", exercise detail "Add to routine", "NEW ROUTINE" (autofocuses the name). Exit: back chevron (`closeRoutineEdit`), "START WORKOUT" button, delete.
- Purpose: name a routine, set its colour/schedule/group, build an ordered list of exercises with per-exercise planned sets, supersets and rest, by searching the library inline.

### Layout (single scrolling page; the list of exercises to add is part of the same scroll)
1. Top row: back chevron; big editable title text field (placeholder "Routine name", 22 px bold, autosaves on every keystroke); icons (only if the routine has exercises: share, duplicate); trash icon (opens a bottom confirm with red "DELETE" and "CANCEL").
2. Colour dots row: the 6 folder hues, selected one ringed.
3. Label "SCHEDULE": 7 round weekday initials (M T W...) that toggle whether this routine is on that weekday.
4. Group card ("Group" + current group name or "No group", chevron) -> sheet "Group" (subtitle "A group is a folder to sort your routines. The exercises stay with the routine."): No group, existing groups, "+ New group" (dialog with hint "Push / Pull / Legs, 5×5...").
5. "Body Map" collapsible row (caret rotates 90 degrees): reveals a body figure heat-coloured by the muscles this routine works (weighted by sets).
6. Label "EXERCISES · {n}". If empty: "Add exercises from the list below."
7. Reorderable list of chosen exercises. Each row (card):
   - drag handle (six dots), 44 px exercise thumbnail (long press = preview), exercise name (tap opens the plan sheet), small tags (superset link, "repeat" x2, ladder), stepper "N sets" (- / +), compact planned-set summary line (e.g. warm-up count + first 4 sets "8-10 x 60" ... "...", unit appended), chain/link button between rows, trash button.
   - Swipe right-to-left deletes with a red trash background; toast "Removed from the routine" (subtitle exercise name) + Undo.
   - A vertical rail on the left joins exercises that are chained (superset: no rest between, straight to the next one; toast "Superset"). Tapping the link again makes it a "Jump set" (toast "Jump set": rest after each chained exercise too, then move on) and again unchains. Labels: "Chain with the next one" / "Make it a jump set" / "Unchain from the next one".
8. Search bar "Add exercises" + horizontally scrolling filter chips: "Filters" (with count), "Favourites", "In your routines" (only if some exist), "No kit", "Created by you" (only if some), then one chip per muscle (14 muscles: chest, back, trapezius, lower back, shoulders, biceps, triceps, forearm, abdomen, obliques, quads, glutes, hamstrings, calves).
9. Library rows (pickable): thumbnail, name, equipment, right-side round control: plus when not in the routine, filled check when in it, or a count number if the same exercise was added several times. Tap toggles membership (adds at end); long press opens a preview sheet with an add/remove button. Empty search: "Clear filters" and "NEW EXERCISE" pills; below results a link "Not here? Create "{query}"" opens the create-exercise sheet pre-filled and auto-adds the result.
10. Floating bottom bar that slides in as soon as the routine has an exercise it did not start with (or any change): ghost "SAVE" (2/5 width) and primary "START WORKOUT" (3/5). (Everything is autosaved; "SAVE" simply exits.)

### Per-exercise plan sheet (tap exercise name; title = exercise name, star to favourite)
- Intro: "Choose the type, reps and weight of each set. Leave the weight on Auto to start from your last session." (variants for reps-only, time, cardio: "Choose the distance and time of each set. Auto starts from your last session.")
- "Routine note" ghost button (pin icon) -> text dialog "Cues, setup, how it felt..."; existing note is shown under it.
- Table header REPS / WEIGHT (kg|lb) (or TIME, or DISTANCE + TIME). One row per planned set: a set-type bubble (number; tapping chooses warm-up / normal / failure etc.; warm-ups shown as "W" and not counted), steppers for reps (tap to type via ruler; long-press to set a range like 8-12, "Reps up to", "Remove range"), weight stepper (0 = "Auto" i.e. follow progression/last session), x remove-set button.
- "+ ADD SET", "WARM-UP" (adds a ramp-up), "Clear plan" when a plan exists.
- Rows: rest timer for this routine ("Same as the exercise" or "Only here · tap to undo"; stepper 0-600 s in 15 s taps, Off at 0), "Weight progression" toggle row, "Each side" switch (left/right), "Backups" row (pick up to a max number of alternative exercises: "If the machine is taken, swap in one tap."), "Ladder" row (progression ladder: "Step {n} of {total}" / "Next: {name}" / "None yet. Tap to build one."), "Add again" (duplicate the exercise at the end: toast "Added again at the end - Drag it to where you do it").
- DONE.

### Business rules
- Sets per exercise default to a count; planned sets override it. Weight "Auto" means: use progression/last session.
- Chaining stores `linkedNext`/`jumpNext` flags per slot; same exercise can appear multiple times (separate slots).
- Library filters here share the global exercise-filter state (same as the Library screen).

---------------------------------------------------------------------------
## 3. Exercise library

- File: `lib/screens/exercises_screen.dart` (+ `state/library_state.dart`, `catalog/exercise_catalog.dart`)
- Screenshots: `docs/screenshots/mock/06-library.png`, `docs/screenshots/store/en/05-library.jpg`
- Purpose: browse/search/filter ~470 built-in + custom exercises; entry to detail and to creation.
- Entry: bottom tab "dumbbell" (Library). Exit: tap a row -> exercise detail; "+" -> create sheet.

### Layout
1. Header: big title "Exercises", subtitle "{n} exercises in your library" (469 in the shot), round "+" button top-right ("NEW EXERCISE").
2. Search field "Search exercises" (full width pill). When the list is scrolled down it *folds*: the search field shrinks to a round search icon in the header, a round filter (sliders) button with a small count badge appears, and a blurred header band keeps it readable. Tapping the search icon scrolls to top and focuses the field.
3. Chips row (horizontal): "By area" (becomes the chosen zone or muscle name when set; opens body-zone sheet), "Filters" (+ " · N" when N sheet filters active), one removable chip per active filter (type, "No kit", equipment, level, "Created by you", "In your routines", "Archived", place name) with an x, "Favourites" (+ " · count"; screenshot shows "Favourites · 2"), and "Clear filters" when anything is on.
4. List grouped by primary muscle: sticky-looking section header "CHEST 47" (muscle name caps + count). Each group is one rounded card; rows have 52 px art thumbnail (line illustration), name, caption "Equipment · Level" (e.g. "Barbell · Intermediate"), star toggle (filled accent when favourite; pop animation). Rows separated by inset hairlines. Wide screens use a multi-column grid (up to 4).
5. Floating "Back to top" round button (arrow-up) after scrolling ~900 px.

### States
- Empty result: search icon (or star icon when favourites-only with none), "No exercises found" + "Try a different search or clear your filters." + "Clear filters" pill; for favourites: "No favourites yet" + "Tap the star on an exercise to keep it here."
- Archived exercises are hidden unless the "Archived" filter is on (the filter is exclusive: archived list vs normal list).

### Filtering/sorting rules
- Text search (name + aliases, accent-folded). Filters AND together: favourites, muscle (matches primary or secondary), zone (Chest, Back = back/trapezius/lower back, Shoulders, Arms = biceps/triceps/forearm, Core = abdomen/obliques, Legs = quads/glutes/hamstrings/calves), level (Beginner/Intermediate/Advanced), equipment (Bodyweight, Dumbbell, Barbell, Machine, Cable, Band, Kettlebell, Rings, Weighted), type (strength, calisthenics, cardio, stretch, sport), "No kit", "Created by you", "In your routines", place (equipment available at a saved place).
- Sort: grouped by primary muscle in the catalogue's muscle order; within a group catalogue order. With a muscle/zone filter, exact primary matches come first, then secondary hits (also grouped).

### Sheets
- Filters sheet ("Filters"): chip groups TYPE, EQUIPMENT (No kit + the list), LEVEL, "Show" (Created by you / In your routines / "Archived - N", each only when relevant), PLACE ("Anywhere", places, "New place" or "+"); primary button reads "{n} exercises in your library" (live count) and text link "Clear filters".
- "By area" sheet: title "By area"; single-muscle zones (Chest, Shoulders) as tappable cards; multi-muscle zones as a header ("BACK" + "All - count" link) followed by muscle cards (each card shows muscle name and "N exercises"). Single selection.
- Create/Edit exercise sheet ("NEW EXERCISE" / "Edit exercise"; subtitle "Only the name is required. The rest helps, but you can add it later."): name (required; red "Give it a name" + shake), "Log by" 3 tiles (Reps & weight / Time / Distance & time), MUSCLE (zone chips then muscle chips), EQUIPMENT (common 6 + "New" custom gear + "+N more"), collapsible "ADVANCED" (SECONDARY muscles multi-select, LEVEL segmented, TYPE chips with a hint "Cardio doesn't add to your weekly sets per muscle", "How to (optional)" one step per line, "Also called (optional)" aliases separated by commas), "DEMO" media picker ("Add media" - "Image, GIF or video"; video shows "Video selected" with Change/remove), primary "ADD EXERCISE" / "Save changes". "Duplicate" pre-fills as "{name} (copy)".

---------------------------------------------------------------------------
## 4. Exercise detail

- File: `lib/screens/exercise_detail_screen.dart`
- Screenshot: `docs/screenshots/mock/05-history.png` (lower half of the page)
- Entry: tap library row, PR rows, similar rows, recap tiles, search results. Exit: back chevron.

### Layout
1. Top bar: back chevron; right side small round icons: Delete (custom exercises only), Edit (pencil; custom only), Merge (git-merge; only when it has history), Duplicate (copy), Archive/Restore, favourite star.
2. Media block: big exercise art / GIF / video (tap = full preview player with step scrubber). If the user attached media: "Back to the default art" and "Change" buttons; else "Add media".
3. Name (big), optional "Also: alias, alias" line, meta trio PRIMARY / SECONDARY (editable pencil -> sheet "Tap the other muscles this exercise works." with "Reset to default") / EQUIPMENT.
4. Archived banner (if archived): "Archived. It stays out of lists and suggestions; your history is kept." + "Restore".
5. "No {gear} at {place}" warning card when the active place lacks the equipment, with "WHAT YOU CAN DO HERE" alternatives.
6. Stretches only: "Start now" / "Add to the workout" row.
7. "Add to routine" row ("Not in any routine yet" / "In N routines") -> sheet (New routine, or pick a routine; "Already in it").
8. PERSONAL RECORD card (only when history exists): big record value (weight, reps, distance or time depending on exercise), detail "1RM est. {w}" (or "Best set" / "Least assistance" for assisted machines), relative strength line "Your estimated 1RM is {x}x your body weight", two mini cells "Best set" (weight x reps + date) and "Best workout" (total volume or total reps + date), and a small trend sparkline of estimated 1RM (weight exercises, needs >2 sessions) or best reps (rep-only) - tap opens the history sheet.
9. Goal card: "Set a goal" row with target icon and plus when none; with a goal shows "GOAL", target, "{value} to go" or "Goal reached", progress bar and "N days left · date" / "Past the date". Goal sheet: TARGET WEIGHT or TARGET REPS stepper, "DEADLINE" date picker ("No deadline", clear x), SAVE, "Remove goal".
10. NEXT card (screenshot: "NEXT - lighter: 4 workouts in a row without every rep - 82.5 kg × 8"): the progression engine's suggested target with the reason line (see rules).
11. "How to" fold (collapsible, caret): numbered steps; edit pencil; for custom exercises without steps "No steps yet. Write your own so you remember how you do it." + "Write the steps".
12. HISTORY heading with "See all" pill (screenshot): last 5 sessions as rows: date left ("Nov 17"), sets summary ("4 sets"), right big top weight ("92.5 kg") and "2.6 t volume" (or time/distance for those modes; effort suffix "· RPE" if logged). "See all" opens the history sheet.
13. Notes row ("Notes", "1 note" / "No notes on this exercise yet.") -> Notes screen filtered to the exercise.
14. "Settings for this exercise" row (shows current rest + progression/log-by values) -> sheet containing: Log by, Reps only/Time only ("Log this exercise without weight."), Each side, Keep counting (timers), Bar or sled weight (used by plate calculator), "Suggest in quick workouts", "Count your body weight" (+ "Share of body weight" %), "Assisted machine" ("The weight helps you, so less is better: your records and suggestions go down."), "Pair of dumbbells" ("Log the weight of one. Volume counts both."), "Start with warm-up sets", Rest timer, Progression (opens progression sheet), Weight stack.
15. "Stopwatch" section for timed exercises; "SIMILAR" fold: 4 other exercises with the same primary muscle (thumbnail, name, equipment, chevron).

### Business rules (the core of the app's "progress" maths)
- Estimated 1RM per set = weight x (1 + reps/30) (Epley); if the set has an RPE and reps <= 12 it uses an RPE-percentage table instead (weight / pct). Warm-up sets never count.
- Exercise volume = sum over working sets of reps x weight; left+right reps for sided sets; doubled for "pair of dumbbells"; optionally adds body weight share for bodyweight exercises.
- Personal record kind: weight (by est. 1RM, shown as best weight) -> else distance -> time -> reps, first that has a positive value. Assisted machines: record = least assistance; score = (body weight - assist) x (1 + reps/30).
- A set is flagged a PR (trophy badge in history) when its score beats the previous best for that exercise (score = 1RM / km / seconds / reps); also counts heavier weight, or higher weight x reps, or a new point on the rep-ladder (rep-max front); warm-ups and zero sets never.
- Best workout = highest total volume (or total reps for rep-only) in one session.
- NEXT target comes from the exercise's progression rule: kinds Manual, Linear (add weight after all reps hit), Double (reps range low..high, then weight), Volume (add sets), AMRAP. Reasons shown: "lighter: N workouts in a row without every rep" (deload after N failed sessions, default 3, -10%), "same weight, one more rep", "one more set", "last set: as many as you can", "same weight until you hit every rep", "same weight: last time went past {RPE cap}".

---------------------------------------------------------------------------
## 5. Exercise history sheet (bottom sheet) and Trend screen

### History sheet
- File `widgets/exercise_history_sheet.dart`; opened from exercise detail "See all", PR rows, Strength card chart.
- Content: range chips 30D / 90D / 1Y / All, big chart (est. 1RM or best reps) with a toggle for "% bodyweight" vs units (only if body weight known), "HISTORY · N sessions" list of sessions (date, sets summary, per-set notes "Set 3 · note"), "+N more" paging, "Best weight by reps" table (up to 5 rungs: N reps -> best kg, only strictly heavier rungs), "PERSONAL RECORD" with "Best workout", "Full view" button -> Trend screen. Empty: "No sessions logged yet. Train this exercise to build history."

### Trend screen (full-screen chart)
- File `lib/screens/trend_screen.dart`, entered from chart taps (exercise strength card, bodyweight sheet, measures). Fade + slight slide-up page transition.
- Series chips at top (only when more than one series): per exercise: est. 1RM, Heaviest set (or Least assistance), Most reps, Volume (or Total reps), Sets; timed: Time + Sets; cardio: Time + Distance. Series with fewer than 2 points are hidden.
- Big readout: focused value (last point by default, or the touched point) with unit; delta over the range in green (if better) or grey, and range label ("30D") or touched date ("Today"/"Yesterday"/date).
- Chart: smooth line + soft area, dashed straight trend (least-squares) line, horizontal grid lines with value labels at right, 3-4 date ticks, dot per point; drag/tap shows crosshair and haptic ticks; draw-in reveal animation.
- Range segmented control: 30D / 90D / 1Y / All (7D/90D variants exist elsewhere); picks the smallest range with at least 3 points when the chosen one is too sparse.
- Sentence: "Steady over this period" / "Up about {v} a week|month" / "Down about {v} a week|month" (monthly when range >= 90 days or span > 45 days; "flat" if the fitted change over the span is below 2% of the mean) or "Log it a couple more times in this period to see a trend."
- Summary card rows: Trend ("+x/wk" or "Steady"), "Change in this period", "Best" (min for lower-is-better; "Highest"/"Lowest" for unjudged series like body weight), "Average", "Entries". Hint "The dashed line is your trend. Drag across the chart to see each day."
- "History" list (max 120 rows, newest first): date, value, change vs previous point (green when better); tapping a row highlights it on the chart.
- Wide layouts: chart left, list right.

---------------------------------------------------------------------------
## 6. History (monthly log)

- File: `lib/screens/history_screen.dart`
- Screenshot: none (the file named 05-history in mock is the exercise detail).
- Entry: Progress header "History" button; Profile. Exit: back.
- Layout: SheetPage title "History", eyebrow "Profile".
  1. Month card: left/right caret arrows ("Previous month"/"Next month"; next disabled on the current month), month + year title, 4 stat cells: WORKOUTS (with up/down delta vs previous month, small arrow + number), TIME (e.g. "5h 20" or "45m"), SETS, VOLUME; a month calendar grid under it (weekday initials starting at the user's week start; trained days filled; today ringed; future days inert; tap a past day -> Day sheet).
  2. Label "N WORKOUTS" (plural: "1 WORKOUT").
  3. Workout cards, newest first. Each: left date block (weekday short caps + big day number), heading (session name or derived: main lifts / single exercise name), meta line "N exercises · N sets · volume", trophy chip with PR count (accent) if records were set, meta row (minutes, heart rate "heart avg · max {bpm}"), optional route map thumbnail for GPS sessions, up to 4 exercise lines "3x  Exercise name  [PR badge]  top set", and "+N more". Tap opens the full workout view.
- Empty month: calendar icon, "No workouts this month", "Swipe sideways or use the arrows to see other months."
- Gesture: horizontal swipe (velocity > 300) changes month (RTL aware; cannot go past the current month).
- Desktop: month card left (420 px), cards in 2 columns right.

### Day sheet (from calendar/heatmap day taps)
- Sheet with long date. No data: "Rest day, nothing logged." (+ "LOG A WORKOUT" button unless a session is active or the date is in the future, which backfills a workout for that day).
- With data: stat tiles EXERCISES, SETS, VOLUME, TIME (tap time to edit: "Workout length" ruler), hint "Tap an exercise or the time to fix it."; per session: header with name (pencil to rename "Workout name": "e.g. Legs, Push, Full body"), check-in pill (sleep/energy stars or cardio stars/strain), "More options" menu and "Full view"; menu: CONTINUE (reopen as in progress; confirm), "Share on a photo" (sticker editor), "Copy as text", "Workout length", "Delete workout" (confirm "This workout and all its sets will be removed from your history."). Exercise rows (name, PR badge with the record sets, set summary, kcal "≈ N active" for cardio, per-set notes) -> edit sheet (steppers per set for reps/weight/time/distance, "+ ADD SET", remove set x, "Drop exercise" with confirm "Delete this entry?"). Cardio cards show active kcal with incline stepper and "Use my value"/"Back to the estimate" (ACSM formula note).

---------------------------------------------------------------------------
## 7. Progress (main analytics tab)

- File: `lib/screens/progress_screen.dart` (3.3k lines, plus `widgets/muscle_radar.dart`, `health_cards.dart`, `state/stats_state.dart`)
- Screenshots: `docs/screenshots/mock/02-progress.png`, `docs/screenshots/store/en/04-progress.jpg`, `docs/screenshots/desk-progress.png`
- Entry: bottom tab "chart". Sub-navigation to History, Report sheet, Share sheet, Timeline, Measures, Exercise history/Trend, Day sheet.

### Layout, top to bottom (cards appear conditionally)
1. Header: title "Progress" (large); right pill-group with three actions separated by dividers: History (clock-counter icon, only when sessions exist), Report (document icon; opens the report/PDF sheet), "Share" (accent export icon + text).
2. First-run card (only with zero sessions, shown at top; with sessions and gaps it is shown at the bottom): "Fill these in and the rest of the page fills itself" / "Every number here comes from what you log. Nothing is sent anywhere." with 4 checklist rows (done = filled check, else dashed circle + chevron): "Log your first workout", "Write down your body weight", "Take your measurements", "Take your first progress photo" (each routes to that flow).
3. Hero row of two square tiles:
   - "VOLUME · 30D": big volume number + unit ("98.4 t"), trend badge (green up arrow "16%" or accent down arrow) = % change of last 30 days vs the 30 days before (hidden when no prior data), sparkline of cumulative volume (12 samples over 30 days) with end dot and min/max axis ticks.
   - "WEIGHT": latest body weight ("81.4 kg"), date caption ("Nov 17"), sparkline of weigh-ins; empty: "—" + "Add yours" (tap = log sheet). Tap tile opens the Bodyweight sheet.
4. CONSISTENCY card: label + heat-colour swatch trio with caret (opens "Heat colour" sheet: ember/green/blue/grey ramps, "Only changes how the grid and the body are painted."), heat grid: 12 weeks (84 days) as columns of weekday rows with month labels over the columns (a year view variant exists as a setting), cell level 0-4; each tap opens the Day sheet. Footer: flame icon + "{n}-day streak" left, "{done} of {goal} this week" right (screenshot: "4-day streak", "2 of 4 this week").
   - Heat level rule: day inactive = 0; checked-in/no-load day = 1; otherwise rank of that day's total volume among all lifted days in the window mapped to 1..4 (percentile-like).
   - Streak rule: consecutive trained or check-in days up to today (if today has none, start from yesterday); planned rest days (days not in weekly plan) and declared days-off (sick/travel/injury/rest) do not break it; in rotation mode up to 2 idle days are tolerated. Optional "weekly goal" mode: streak counts days in consecutive weeks that met the weekly target (target 1-14, default 4).
5. Totals 2x2 grid: SESSIONS (64), SETS (640), TIME (60 h; shows minutes under an hour), LIFTED (390 t; units scale kg -> t, "k lb" for pounds).
6. MUSCLE MAP card: segmented control Week / 30D / Recovery / Untrained and a right link ("Goals" for Week/30D opens muscle goal sheet; "Adjust" for Recovery opens recovery sheet). Body figure (front+back) colour-coded; tap a muscle to read "N sets · P% of target". 
   - Week/30D: heat = sets / target (target = weekly goal per muscle x days/7, default 12 sets a week, preset 6/10/12/16/20, max 40, per-muscle overrides). Sets credit primary muscle fully, secondary muscles half; cardio, sport and stretch exercises excluded. Legend "Untouched ... Full volume". Caption: "Log a session and your body starts lighting up here." / "Tap a muscle to see what it got." / "Falling behind: {up to 3 muscles}" (a muscle is behind when under one third of target). A collapsible "Sets per muscle" list shows "{n} of {total} muscles on target" and per-muscle bars "x / target".
   - Recovery: shows "Body {pct}% recovered", "Everything is recovered. Good day to train anything." or "Still recovering: a, b, c". Fatigue model: each session adds a dose per muscle (primary full, secondary half) scaled by set effort (RPE, reps, load vs top 1RM), decaying exponentially with a muscle-specific time constant (default ~48 h/3, longer for bigger doses, user "recovery speed" setting); recovery = 1 - fatigue/full. Tapping a muscle: name, % value, a bar with zones "Fatigued" (<50%, red) / "Recovering" (<80%, amber) / "Ready" (green) and text "Recovering in {time} · Ready in {time}" (hours under 48 h, otherwise days) or "Ready to train it again". Explainer: "Tap a muscle to see how recovered it is. Recent sets weigh more, and harder ones (by RPE) more still".
   - Untrained: heat by days since last trained (legend "Recent" ... "Long ago", bins 1/5/9/15 days), "Not trained yet" / "Trained today|yesterday|N days ago", caption "Every muscle got work this week. Nice." or "Waiting the longest: a · b · c" (3 muscles untouched >= 7 days).
7. MuscleRadarCard (needs sessions): title "LAST 30 DAYS", "See which areas need more work": radar of 12 muscle groups (chest, shoulders, trapezius, back, triceps, biceps, forearm, abdomen, quads, calves, hamstrings, glutes) with a mini body icon at each axis; values = sets relative to the top muscle; tap an axis for "{muscle} · N sets"; footer "Train a few days to see your balance" / "Good balance so far" / "Needs more: a, b" (axes below half of the top one).
8. THIS WEEK card (with sessions): label, "{n} sets" total, 7 bars Monday-first (heights relative to the max day, today highlighted, numbers above), weekday initials below; then up to 3 insight lines, each with an icon and optional chevron to the exercise:
   - load (gauge): "{pct} % more sets than your usual week. Watch your recovery." (this week >= 12 sets and >= 1.5x the average of >=3 previous weeks)
   - muscle (clock): "{muscle}: {days} days untouched." (trained at least twice in 8 weeks but not for > 13 days; picks the longest gap)
   - balance (scales): "You push more than you pull: {a} sets against {b} in four weeks." or the pull version (>= 20 sets total and one side >= 1.6x the other)
   - up (trend): "{name}: {pct} % stronger than last month." (best est. 1RM in the last 28 days vs the 28-90 day window, > 3% gain)
9. STRENGTH · EST. 1RM card (needs tracked exercises): exercise name pill with caret (picker sheet "STRENGTH · EST. 1RM" listing tracked exercises with "N sessions"), big current est. 1RM ("102.5 kg"), delta chip vs first of the last 24 sessions (up/down arrow), relative strength row "{value}x your bodyweight" with a 5-segment level meter and a DOTS-style level name, sparkline chart (tap -> Trend screen), footer "first date ... N sessions ... last date". Empty: "Log an exercise twice and its strength curve shows up here."
10. Strength balance card (needs >= 3 of the five key lifts in the last 120 days): "STRENGTH BALANCE", info toggle ("Compares your estimated 1RMs from the last 4 months against classic proportions: squat 100%, deadlift 120%, bench 75%, row 52%, overhead press 45%. A lift far below the rest is usually a weak spot worth more work."). Headline "Your main lifts are in balance" or "{lift} is lagging: about {gap} to catch up" (lagging when score < 0.9 of the proportion implied by the median lift). One row per lift with a bar centred on 100% ("Behind" / "Ahead" axis labels), "In balance" if 0.95-1.05, else "-X kg" / "+X kg".
11. Sleep and energy card (needs rated workouts): "SLEEP AND ENERGY"; headline e.g. "On short-sleep days you lift {n}% less" / "Sleep barely changes your lifts" / "Keep rating your workouts"; hint "Compares each estimated 1RM with your best of the previous 90 days."; "Average of the last 30 days" with Sleep and Energy stars (1-5 words).
12. PERSONAL RECORDS card (trophy icon, count): ranked list (top 3 get brass/silver/terracotta numbered medals); each row: thumbnail, exercise, detail ("1RM est. ..." or "Best set"), big record value (e.g. weight); sorted by kind (weight first) then by est. 1RM desc; shows first few then "+N" expander that reveals everything plus a search field "Search exercises". Tap a row -> exercise history sheet.
13. TIMELINE card (when photos exist): history icon, "TIMELINE", next-photo reminder ("Photo due: grab it today" / "Next photo in N days"), before/after thumbnails with a dotted track of photo dates, "N days apart"; hide-photos eye toggle (blurs thumbs). Empty copy: "Same pose, same spot, same light. In a year you will not believe it." Tap -> Timeline.
14. MEASUREMENTS card (when measures exist): "MEASUREMENTS", up to 6 chips (name + latest value; pressure shows sys/dia), empty copy "Neck to calf: watch your body change, not just the bar." Tap -> Measures screen.
15. Health card (Health Connect metrics: resting HR, average HR, HRV, blood oxygen, breathing rate, blood pressure, body temperature, sleep, distance, floors, elevation, active calories; groups Heart/Vitals/Sleep/Activity; "From Health Connect · last 30 days", "See all · N", "On the card" chooser) - only if metrics are enabled.
16. Setup card again at the bottom if some of the 4 checklist steps are missing.

### Bodyweight sheet (tap the Weight tile)
- Title "Bodyweight" (+ latest date), big rolling number + unit, "{change} in this period", range segmented 30D / 90D / 1Y / All, sparkline (tap opens Trend screen), "Goal weight" row (editable; "Goal reached" / "{w} to lose" / "{w} to gain"), pace card, "Weekly average" chart (last 8 weeks) with list "Week of {date}", "HISTORY" list (30 newest with date, note, weight, delete icon), primary "LOG BODYWEIGHT".
- Pace card: slope of weigh-ins over the last 21 days (needs >= 3 entries spanning >= 7 days), shown as "+/- x kg/wk"; status vs aim: "On pace" (green), "Faster than the range you set", "Slower than the range you set", "Going the other way", "Moving more than a hold allows", or "Tap to set what you aim for". Aim sheet "What are you aiming for?" (subtitle "The card tells you if your weekly rate fits it"): Lose (0.5 to 1% of weight a week), Hold (within 0.25% a week), Gain (0.25 to 0.5%), Automatic (from your weight goal). Footnote: "Trend of your weigh-ins from the last 3 weeks, so one salty dinner can't fool it."
- Log sheet ("LOG BODYWEIGHT", "Track your weight over time"): big value, ruler 25-300 kg (60-660 lb), optional note "Add a note: how you feel, what you are trying... (optional)", SAVE.

---------------------------------------------------------------------------
## 8. Timeline (progress photos + body-map history)

- File: `lib/screens/timeline_screen.dart`; no screenshot.
- Entry: Progress timeline card, measures. Exit: back (`backFromTimeline`).
- Header "TIMELINE" with subtitle "{n photos}" (or "{n} sessions logged" in muscle-map mode). Segmented toggle "Photos" / "Muscle map".
- Photos mode: empty hero ("Your first photo starts the clock" - "Same pose, same spot, same light. In a year you will not believe it." with 3 ghost pose tiles: front, side, back). With photos: hero band comparing first and latest entry (before/after thumbs, arrow, "N days apart", weight delta "+x kg") and a "COMPARE" button; a single entry shows "Your next photo will show the before and after here." Reminder interval picker "REMIND ME · DAYS" with chips Never / 15 / 30 / 60 / 90 / Custom (+ status "Photo due: grab it today" / "Next photo in N days"). Entry rows on a vertical rail (dashed connector with "Nd" gap labels): date, "Day {n}" since the first entry, weight if logged, trash icon (confirm "Delete this day": "Its photos go with it, for good."), and three pose tiles front/side/back (empty tile = plus; tap shoots camera/gallery; tap photo = viewer; long press = delete that photo, confirm "{pose} photo"). Sticky bottom primary "ADD TODAY'S PHOTOS" -> sheet to pick the pose ("front photo"...).
- Muscle-map mode: caption "Built from your own sets, nothing to upload.", the interval picker as "GROUP EVERY · DAYS" (15/30/60/90/custom), legend "Untouched ... Full volume", then up to 12 windows (each of N days, going back from today, skipping empty windows, first always shown): dates "{from} – {to}", "N sessions", body figure heat-coloured by that window's muscle sets, rail with gap days. Empty: "Log a session and your muscle map starts filling in here, no photos needed."

## 9. Compare (before/after)

- File `lib/screens/compare_screen.dart`; no screenshot. Entry: Timeline hero "COMPARE"; exit back to Timeline. Needs at least 2 timeline entries.
- Header "COMPARE" with a share icon -> Share sheet preselected "Before and after". Pose segmented control (front/side/back) shown only if more than one pose exists in *both* entries. Two side-by-side photos (zoomable via a shared transformation, double tap resets), each with its date; below: "N days apart" (or "Same day") and weight delta ("+0.8 kg", accent unless 0). Two horizontal date pickers: "from" (muted) and "to" (accent) listing every entry's date as chips.
- Defaults: from = oldest, to = newest.

---------------------------------------------------------------------------
## 10. Monthly Recap ("story")

- File: `lib/screens/recap_screen.dart` (+ `widgets/share_cards.dart` `RecapCard`)
- Entry: pull-down gesture on the Profile screen ("Keep pulling to see your {month}" -> "Let go", haptic when armed, ring burst), `openRecap`. Exit: close x, or pull down at the top of page 1. No screenshot.
- Which month: current month, except during the first 7 days of a month when the previous month had sessions (then shows last month).
- Format: full-screen vertical "story" of full-bleed pages. Tap right/left halves to go next/previous, vertical drag also navigates; thin segment rail on the side; month label top-left in caps; huge ghost text ticker in the background changing per page (e.g. "Workouts", "Time", "Load", exercise name, "Records"). Entry animations are staggered counts/pops. Reduced-motion aware.
- Pages in order (conditional ones skipped):
  1. Hello: avatar with expanding rings, "Hi, {first name}", "Shall we see what you did in {month}?" + "Let's go". Empty month: "No workouts in {month} yet. Your first one opens this up." + "Close" (story ends).
  2. Workouts: kicker "This month you trained", huge animated count + word "workouts", "versus" line (arrow + "{n} more than in {prev month}" / "less than" / "Same as in ..."), a month calendar with trained days lit, lines: "N days in a row, your longest streak" (if >= 2), "A year ago: N workouts".
  3. Time: "Time under the bar", big "{h} h {m} min", versus, a mini bar per workout length, "{n} min per workout on average", "Longest session: {time}, on {date}".
  4. Volume (if > 0): "You moved", animated total volume with unit, versus, up to 14 car icons (one per 1500 kg) "Like lifting {n} cars" / "Like lifting a car", "Most of it: {exercise}, {volume}".
  5. Peak session (needs >= 3 sessions): "Your toughest session" (highest-volume session): date, name/weekday, chips Lifted / DURATION min / SETS, and up to 6 exercise tiles (tap = preview).
  6. Fresh: "First time this month" - "N new exercises", up to 6 tiles + "And N more" (only exercises never done before this month and only if the user had earlier history).
  7. Lift of the month: backdrop becomes a scrolling wall of exercise art; "Exercise of the month" (most-trained), name, chips SETS / Best (weight) / Days, and "RIGHT BEHIND IT" up to 4 runner-ups with set counts.
  8. Muscle: "Muscle of the month" (top muscle by sets, animated count of sets), body figure, "Left out this month: {muscle}" (a muscle with >= 4 sets last month and none this month).
  9. Records: "New records" up to 4 rows, or "No records this time, but {n} sets went in the bank."
  10. Medals (if gamification on and any won in the month): "Medals you won" up to 9 + "And N more".
  11. Cardio (if any): "Cardio" - total km, "{minutes} min across {n} workouts", "Your go-to: {name}".
  12. Steps (if step tracking on, >= 3 walked days): "You walked", total, "{value} a day on average", "Best day: {value}, {date}".
  13. Sleep (Health Connect, >= 3 nights): "You slept", average h/min, "a night on average", "Best night: ...".
  14. Food (nutrition beta): "Your food of the month" (most-logged food with photo, "On your plate N days") or "On your plate"; chips Protein g/day (goal), "Goal met" x/y days, Water/day, average energy; next 3 foods with day counts.
  15. Habit: "Your moment" - bar per weekday (favourite day highlighted, weekday name), "You usually start at {time}".
  16. Share: "Your month, ready to share": horizontal pager of 3 story cards 9:16 (Summary / Calendar / Exercise) with dots and a label; primary "Share" renders the card to a 1080-wide PNG and opens the share sheet; failure toast "The card could not be built".
- Rules: all stats computed on-device for the calendar month versus the previous month ("recapFor(month)"); "versus" lines only when the previous month has data.

---------------------------------------------------------------------------
## 11. Medals (Awards)

- File `lib/screens/awards_screen.dart` (+ `catalog/awards.dart`, `state/awards_state.dart`, `widgets/medal*.dart`). No screenshot.
- Entry: Profile; also pending-medal celebration overlay on unlock. Exit: back (`backFromAwards`).
- Header "Medals", eyebrow "Profile" (or "Tap the ones you want on your profile" in pick mode); pin icon button (only if something is won) toggles pick mode (turns into a check).
- Summary card: medal icon, rolling count "{won} / {total}", "EARNED", percentage.
- Section "Earned" + count, grid of medal cards (3D-looking badge art); section "Locked" + count with greyed art. Card caption: name, then win date (e.g. "Mar 3, 2026") for earned or "value / goal" (e.g. "7 / 10") for locked. In pick mode earned medals show a check circle and tap toggles whether it is shown on the profile; otherwise tap opens a medal sheet (art, name, line, progress).
- 20 medals and goals: First step (finish onboarding), First workout (1 session), First routine (1), First record (1 PR exercise), Three in a row (streak 3), Seven days (streak 7), Thirty days (30), One hundred days (100), Ten workouts, Fifty workouts, One hundred workouts, Three hundred and sixty-five (365 workouts), One tonne (1,000 kg total volume), Ten tonnes, One hundred tonnes, One hundred sets, A thousand sets, Ten hours, Fifty hours, One hundred hours (total time). Copy lines are encouraging one-liners ("Three days straight. This is how it starts.").
- Rule: medals unlock the first time value >= goal, store the unlock date, queue a celebration if gamification is on (silent otherwise). Profile shows the chosen medals; if none chosen, shows won first then locked.

## 12. Your photos (Moments)

- File `lib/screens/moments_screen.dart`; no screenshot. Entry: Profile. Exit: back.
- Header "Your photos", eyebrow "Profile" (or "{n} selected"); actions: grid/grouped toggle, camera ("Take one"); in selection mode: trash (red) and cancel x.
- Stats strip: three cells "Your photos", "This month", "Days with a photo".
- Grid of square photos, newest first; grouped mode buckets by "Today", "This week", month names (current year) or "Month Year". Tiles show date label and a note icon if a note exists.
- Interactions: tap opens fullscreen viewer (hero flight, date line, tap-to-edit caption "Add a note" -> prompt "Pump, lighting, time of day..."); long press starts multi-select (afterwards tap toggles); delete -> confirm "Delete this photo?" / "Delete N photos?" body "It goes for good."; camera/gallery picker (gallery allows multiple, images downscaled to 1440x1920).
- Empty: camera icon, "Nothing here yet", "Snap the gym, the whiteboard, a plate setup. Anything you want to remember. They stay on the phone ..." + "Take one".
- Related: `session_photos.dart` is the same photo store attached to a workout (see below).

## 13. Workout photos strip (SessionPhotos widget)
- File `lib/screens/session_photos.dart`; used inside the workout view/history card. Optionally framed as a card with camera icon, label "WORKOUT PHOTOS" and count. Empty: tilted paper-style placeholder with camera, "Add photos", "They're also kept in Your photos."; with photos: horizontal strip of thumbnails (tap = viewer) ending with an add tile. Adding saves a Moment tied to the session.

## 14. Share sheet (progress cards)

- File `lib/screens/share_sheet.dart`. Entry: Progress "Share"; Compare share icon. No screenshot.
- Bottom sheet: "What do you want to show?"; segmented kinds "Streak and consistency" (consistency heat grid, "DAY STREAK", SESSIONS, Trained, VOLUME), "Muscles worked" (LAST 7 DAYS body figure + SESSIONS / SETS / DAY STREAK), "Before and after" (only if a compare pair exists; day gap + photos); a live card preview (rendered offscreen, exported at 3x pixel ratio); note "The card is built on your phone. Nothing leaves until you pick where it goes."; primary "Share" (system share sheet with PNG, subject "GymMane").

## 15. Workout sticker editor

- File `lib/screens/sticker_screen.dart`; entry: Day sheet session menu "Share on a photo". No screenshot.
- Full-screen editor: close x, hint "Drag to move it, pinch to resize or turn it". Stage with a user photo (Gallery / Camera) or a checkerboard ("No photo") background; up to 3 draggable/pinchable/rotatable sticker layers (auto-arranged at 1/2/3 vertical positions), "Add another", per-layer delete, snap guides with haptic ticks, double tap resets rotation.
- Controls: Gallery / Camera / No photo chips; segmented "Workout" / "Streak" content; "Animated" switch (when the look moves and video export is available), "Date" switch; for GPS route sessions motion picker "Trace" / "Comet" / "3D"; colour swatches (+ custom colour picker); horizontal list of ~6+ looks (layouts: big stats, centred, panel, exercise list, grid, classic) with a play badge on animated ones. Sticker content: kicker "Workout", date, duration, volume, sets, PR line "N new records", route outline for cardio, GymMane wordmark/runner icon, optional exercise list (+N).
- Output: "SAVE" (image to gallery "Saved to your gallery" / video "Video saved to your gallery"), share (PNG or MP4), progress overlay "Making the video..." with %.

---------------------------------------------------------------------------
## Flow map

```
Home (Today)  --plan tap/menu--> Routines  --tap folder--> Routine editor --START WORKOUT--> Session screen
   |                |  \--Start workout (folder / menu)--------------------------------------> Session screen
   |                |  \--Ready-made plans / Import / AI plan--> new routines --> Routines
   |                |   \--Share week / PDF / routine--> system share
   |                \--rest-day / rotation / "Move to another day" sheets (back on Routines/Home)
Library tab --row--> Exercise detail --Add to routine--> Routine editor
      |                 |-- See all / PR chart --> History sheet --Full view--> Trend screen
      |                 |-- Settings sheet, Goal sheet, Progression sheet, Merge/Archive/Edit
      |                 |-- Similar rows --> other Exercise detail
      |                 |-- Notes row --> Notes screen (filtered)
      \--"+" / "Not here? Create" --> Create exercise sheet --> (auto-added to routine if opened from editor)
Routine editor search = same exercise filters/state as the Library screen.
Session screen --finish--> workout saved --> History / Progress update; PR toasts; medal celebration
Progress tab --History--> History (month) --card--> Workout view ; --calendar/heat day--> Day sheet --Full view--> Workout view
         |--Report--> report sheet (PDF) ; --Share--> Share sheet ; --weight tile--> Bodyweight sheet --> Trend screen
         |--Strength card chart--> Trend screen ; --PR row--> History sheet --> Exercise detail
         |--Timeline card--> Timeline --Compare--> Compare --Share--> Share sheet
         |--Measurements card--> Measures ; --Setup card steps--> start workout / weight / measures / timeline
Day sheet --Share on a photo--> Sticker editor ; --CONTINUE--> Session screen (resumed)
Profile --pull down--> Monthly Recap (story) --Share--> PNG card ; Profile --> Medals ; Profile --> Your photos ; Profile --> History
Workout view/History card --> Workout photos strip --> Your photos viewer
```

## Things not fully determined
- Pixel-exact visuals of recap story pages and share-card variants, sticker look designs, and `widgets/medal*`/medal sheet content (only code structure/strings read; no screenshots for them).
- Report sheet (`widgets/report_sheet.dart`), Progression sheet, Weight stack sheet, Muscle goals/recovery sheets and Plan import sheet were not read in detail (outside the assigned files); only their entry points/purpose are described.
- `desk-progress.png`, `store/en/04-progress.jpg`, `05-library.jpg` were not opened; descriptions come from code plus the three mock PNGs viewed.
- Full contents of the Health card configuration and the exact DOTS level names were not enumerated.
