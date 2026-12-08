# GymMane study A: shell, Today, Train, live Session, finish, Recovery, Circuits, imports

Read-only UX/product study of the open-source Flutter app GymMane (GPLv3, art CC BY-SA). Nothing here is copied code: it describes structure, copy and behaviour in our own words. Quoted strings are the English UI labels from `lib/l10n/app_en.arb`. Source root below = `GymMane/` clone in the scratchpad (`lib/...` paths are relative to it). Screenshot root = `docs/screenshots/`.

Palette hint (dark default): near-black page, raised cards `#1E1E1E`/`#2B2B2B`, accent/ember is a warm sand/terracotta (`#D9A184`, brass `#B98F72`), "sage" green `#8FA377` means done/rest/ok, text white. In dark mode the "ember" primary button fill is white with dark text (see the white CONTINUE button). Light theme swaps to cream cards and a darker terracotta. Cards are large-radius (20-26 px), no hairlines on most, soft dotted page background pattern. Font is a rounded geometric sans, weights 600-800, small ALL-CAPS eyebrows with wide letter-spacing.

---------------------------------------------------------------------------

## 0. App shell and navigation

Files: `lib/main.dart`, `lib/app/app_shell.dart` (shell, nav bar, parked pill, route switch), `lib/state/fit_core.dart` (route stack), `lib/state/workout_state.dart` (session park/resume). Screenshots: `mock/01-home.png`, `mock/04-session.png` (bottom pill nav visible in 01-home).

### 0.1 Routing model
- No Navigator stack for screens. One global state object holds `route` (a string) plus a route stack. The shell renders one screen per route inside a cross-fade/slide switcher (380 ms). Sheets/dialogs are real modal bottom sheets on top.
- Main (tab) routes: `home`, `progress`, `exercises` (library), `settings` (Profile). Switching tab clears the stack. Everything else is pushed on the stack and has its own back control.
- Session related routes: `train` (body map + pick exercises), `session` (live workout), `routines`, `routine-edit`, `ai-plan`, `workout` (logged workout view), `history`, `recovery`, `exercise-detail`, etc.
- If the user has not finished onboarding, the whole shell is replaced by the onboarding screen.
- A compact blurred title bar fades in at the top when a scrolling screen is scrolled more than ~44 px (titles: long date for Home, Progress, Library, Routines, Recovery...).
- Wide screens (desktop/web) swap the bottom pill for a left sidebar and make Home a multi-column card flow; mobile spec below is the main reference.

### 0.2 Bottom navigation (floating glass pill)
- Floating rounded pill, 68 px tall, 24 px side margin, 18 px above the bottom inset, heavy blur + soft shadow. Only shown on the four tab routes (and never while the keyboard is open). Icons only, no visible labels (labels exist only for accessibility).
- Five slots left to right:
  1. Home (house icon) - "Today"
  2. Progress (line-chart-up icon)
  3. CENTER round FAB (play triangle) in an accent-gradient circle (sand to brass), 48 px, glowing shadow. NOT a tab.
  4. Library (barbell icon) - route `exercises`
  5. Profile (user-circle icon) - route `settings`
- Active tab: filled icon variant + a translucent "liquid" pill highlight behind it that slides between slots (460 ms), inactive icons 70 % opacity regular weight. Press = 0.85 scale. You can long-press an icon and drag sideways to scrub between tabs (haptic tick per tab), lifting the pill.
- FAB behaviour ("play workout"):
  - TAP: if a session is parked (paused and stepped out) it jumps back into the session. Else if today has a planned routine with exercises it starts that routine immediately (no sheet). Else it opens the Start sheet (section 2).
  - LONG-PRESS: always opens the Start sheet (so you can pick something other than today's plan).
- Android back: during a locked session it only buzzes; during an active session it asks "Discard workout?" ("Your sets from this session will be lost." buttons Keep training / Discard); on the finish screen it saves and exits; elsewhere it unwinds the route stack, tabs go home, Home exits the app.

### 0.3 Parked-session pill (minimise/resume)
- In the live session the top-left chevron-down button ("Pause and leave") pauses the clock and returns to Home; the session is "parked".
- While parked, the nav bar gains a second floating glass pill directly above it: left a tiny "PAUSED" eyebrow and the current exercise name (bold), right the frozen elapsed time and a round white play button. Tap anywhere on the pill = resume workout (unpauses and reopens the session). Pill animates in/out (slide-up + fade, 320 ms). The page content gets 68 px extra bottom padding.
- Also: tapping the FAB or "Start workout" anywhere while parked resumes instead of starting something new.

### 0.4 Global overlays on top of the shell
- Start countdown (full-screen blurred veil): see 4.12.
- Award celebration full-screen (medals) is queued 4-6 s after an award unlocks and never shows during a session.
- "Rest over" notch toast when rest hits zero while the session is open (title "Rest over", subtitle "<exercise> · Set N of M" or "All sets done").
- "Notch toast" is the app's toast: a pill that drops from the top with icon, title, optional subtitle and an optional action (e.g. "Undo") lasting ~3.2 s.
- Optional "rest glow" screen flash when rest ends.

---------------------------------------------------------------------------

## 1. Home / "Today"

File: `lib/screens/home_screen.dart`. Screenshots: `mock/01-home.png`, `store/en/01-hero.jpg`. (Both show the "done today" hero.)

Purpose: daily dashboard and one-tap path into today's workout. Entry: app launch, Home tab, back from most screens, finishing a session. Exits: hero button (start routine / focus / start sheet), "..." plan menu, week strip taps (day sheets), See all links, folders, flame pill (Progress), recommended cards (exercise detail).

### 1.1 Layout top to bottom (mobile, 20 px side padding, 116 px bottom padding)
1. Top bar: left column eyebrow "TODAY" (10.5 px, tertiary, wide spacing) over the long date ("Tuesday, Nov 17", 30 px extra-bold, shrinks to fit). Right: pill (raised bg, 100 radius) with a flame icon in accent colour and the current streak number (14 px bold). Tap = go to Progress.
2. HERO card (26 px radius, raised bg; decorative: big soft sand circle bottom-left, small circle top, translucent runner/figure illustration right at 60 % opacity). Shown only if the "today's focus" setting is on OR today's routine has exercises. Contents:
   - Eyebrow row: optional green-filled check circle (when done) or sage bed icon (rest day) + ALL-CAPS label.
   - Title (30 px extra-bold, max 2 lines, 96 px right padding so it clears the illustration).
   - Subtitle row: optional mini body silhouette (38 px tall, highlighted muscles of the routine, setting "mini body") + 13 px secondary text.
   - Buttons row: big primary button (52 px tall, play icon + label) and, when a routine is planned and not done, a 52 px round "..." button.
3. Photo nudge card (only when a progress photo is due): camera icon, "Photo due: grab it today", subline "every N days"-style interval text, chevron. Tap = Moments (photos).
4. Home blocks, in the user-configurable order (default: weekdays, steps, week, routines, activity, recommended, folders, nutrition, recovery, routes). Each block self-hides when empty/disabled. Gaps: 14 px between consecutive cards, 30 px between sections, 12 px between folders.
   a. WEEK STRIP card (22 radius): 7 columns Mon-Sun (week starts per setting). Each: 10 px weekday initial (today = bright text, others tertiary) over a 32 px circle. Circle states: done = filled with check; today not done = 2 px ring; planned session/rest/day-off = bed icon (sage) or reason icon (thermometer sick, plane travel, bandage injury, bed rest); future days at 50 % opacity.
   b. STEPS card (only if steps tracking available and enabled).
   c. "This week" section (heading style: 13 px bold tertiary, no caps): one card with three stats and a ring. Stats: VOLUME (e.g. "14.4 t", unit tonnes or "k lb"), SETS (number), PRS (number); each = 9.5 px caps label above a 23 px extra-bold number. Right: goal ring (44 px) with below it "2/4 days" ("{done}/{target} days"). Tap ring = Weekly goal sheet.
   d. "Routines" section with a "See all" pill (goes to Routines): horizontal strip of folder-style routine cards (2 visible), sorted by most recently done; each folder card shows a tinted stack of "paper" tabs, routine name with chevron, and a "..." menu (see 1.4). Hidden if no routines.
   e. "Activity" section ("ACTIVITY", See all -> Progress): heatmap card. Weeks view (last N weeks grid, weekday labels optional) or whole-year view per setting. Tap a day = Day sheet.
   f. "Recommended" ("RECOMMENDED", See all -> Library): horizontal list of up to 8 exercise tiles (132 px wide, thumbnail 88 px, two-line name). Picks are exercises for the muscles of the suggested focus.
   g. Folder trio row of "folder" tiles (title-case): Routines ("{n} routines"), Tools ("10 calculators"), Journal ("{n} notes" / "No notes"). Each folder shows a peek illustration.
   h. Optional Nutrition folder (beta badge) with detail "<kcal> · protein" or "nothing logged" copy.
   i. Optional Recovery folder ("min this week" or hint "Sauna, cold and breathing, kept apart from your lifting") and Routes folder (GPS routes); when both are enabled they sit side by side.
5. (Desktop only) "History" row of the last 3 workout cards.

### 1.2 Hero states and copy (the core logic)
Inputs: planned routine(s) for today (weekly plan or rotation), whether today's planned routines are all done, whether today is a rest day, suggested focus, whether the user has any data.
| State | Eyebrow | Title | Subtitle | Primary button | "..." |
|---|---|---|---|---|---|
| Routine planned, not done | "TODAY'S ROUTINE" | routine name | "{n} exercises" (+ " · 2 of 3 today" if several routines today, or " · 3 of 6 in the rotation") | "START WORKOUT" (accent/white fill) -> starts the routine immediately | shown |
| Routine done (all of today's planned routines logged) | check badge + "TODAY'S ROUTINE" | routine name | "Done for today · nice work" | "Train again" (muted raised button, not white) -> starts the routine again | hidden |
| Rest day (plan has nothing today but something within 7 days; or rotation rest step) | bed icon + "WEEKLY PLAN" (or "ROTATION" when rotating) | "Rest day" | "Next: <routine> · <weekday>" (rotation: "Next: X · 2 of 5 in the rotation") | "Train anyway" (muted) -> opens the Start sheet | hidden |
| No plan, has history | "TODAY'S FOCUS" | "PUSH DAY"/"PULL DAY"/"LEG DAY" | "Chest · Shoulders · Triceps" (etc.) + " · {n} exercises" | "START WORKOUT" -> opens the Train body map with the focus muscles pre-selected | none |
| No plan, no history (first run) | "TODAY'S FOCUS" | PUSH/PULL/LEG DAY | "Pick your muscles and log your first session" | "START WORKOUT" -> body map | none |
The hero is hidden entirely if "today's focus" is off and no routine exists.

### 1.3 Interactions
- Hero primary: as table. If today has a planned routine it starts at once (the 5 s countdown overlay appears if enabled; no confirmation).
- Hero "...": Today plan menu sheet. Title = routine name, subtitle "{n} exercises". Options: "Move to another day" (hint "Just this once; your weekly plan stays the same.") or, in rotation mode, "Skip to the next one"; "Edit" (opens routine editor); "WEEKLY PLAN" (or "Rotation") opens Routines. Move-to-day opens a second sheet listing the next 7 days ("Tomorrow", "Thu 19"...), each with a detail line (the routine already there or "Rest day"). Picking moves it and toasts "Workout moved" with "Undo".
- Week strip day tap: day with a session -> Day sheet (stats and logged exercises, "LOG A WORKOUT"). Today with no day-off set -> toggles a "checked in/trained" mark. A checked-in past day -> un-check. Otherwise -> Day-off sheet. Long-press on a non-session day -> Day-off sheet.
- Day-off sheet (title = long date, subtitle "Your streak and the reminder leave this day alone"): options "I trained, just didn't log it" (past/today only), "Illness", "Travel", "Injury", "Rest"; tap again to clear. Selected state shown with a tick.
- Day sheet: header long date; stat tiles EXERCISES / SETS / VOLUME / TIME; hint "Tap an exercise or the time to fix it."; per session: editable name ("Name it"), check-in pill, "..." menu (Continue, Share on a photo, Copy as text, Workout length, Delete workout) and full-view arrows (opens the logged Workout view, section 11). Empty day: "Rest day, nothing logged." Bottom ghost button "LOG A WORKOUT" (not for future days) opens the Start sheet in "log" mode for that date.
- Weekly goal ring tap -> sheet "WEEKLY GOAL": subtitle "{n} sessions logged", stepper "N sessions a week", explanation "Sets your weekly goal ring. Be honest, not ambitious.", DONE.
- Routine folder tap = open routine; "..." = Routine menu (Edit, Start workout, Share routine, Export as PDF, Duplicate routine, Order, Archive routine with undo, Delete with confirm "Delete this routine?").
- Everything else is plain navigation.

### 1.4 Business rules
- Streak (flame number): counts consecutive days that have a logged session or a manual "I trained" check-in, ending today (if today has none yet it starts from yesterday, so an unfinished today never breaks it). A gap day breaks it unless it is a "rest" day: a day marked off (sick/travel/injury/rest), or, when a weekly plan exists, a weekday with no plan. In rotation mode up to 2 consecutive missed days are tolerated. Alternative setting "streak by goal" counts weeks that reached the weekly target (minus days off) instead.
- Weekly goal: default target 4 sessions/days a week; ring % = days done (sessions or check-ins this week) / target, capped 100.
- Week stats: volume = total weight x reps of working sets this week (warm-up sets excluded); PRS = personal records set this week.
- Suggested focus: a push/pull/legs cycle. First it checks the weekday habit (what you usually train on that weekday) unless that same family was trained within the last day; otherwise the family after the one with most volume in your last session; with no history it picks by weekday number.
- Rest day detection: today has no planned routine, nothing logged today, and a routine is planned within the next 7 days.
- Several routines can be planned on one day; "done" is only true when all are logged; the next pending one becomes the hero.

---------------------------------------------------------------------------

## 2. Start sheet ("Start workout" / "Log a workout")

File: `lib/screens/start_sheet.dart`. Screenshot: none. Entry: FAB long-press, hero "Train anyway", Day sheet "LOG A WORKOUT" (with a date). Exit: any row pops the sheet and starts the chosen path; swipe-down dismisses.

Layout (modal bottom sheet, max 82 % height, scrolls):
1. Drag handle. Title "Start workout" (21 px bold), or "Log a workout" in log mode. Under it the long date (12.5 px secondary). Log mode adds hint "No timer, just fill in what you did." (no countdown, manual duration/time instead).
2. For each routine planned on that day: highlighted card (tinted accent fill, accent border, 20 radius): eyebrow "TODAY'S ROUTINE" (or "PLANNED" in log mode), routine name 18 px bold, "{n} exercises · Done yesterday"-style detail, round play button on the right. Tap = start that routine.
3. "YOUR ROUTINES" section (only routines not planned today, non-empty): simple rows (16 radius): "Group · Name" and detail "6 exercises · 3 days ago", small play icon.
4. "OR START FROM" section with two rows: list-plus icon "Pick exercises" (opens Train directly at the pick step) and person icon "Choose a focus" (opens the body map).
Rules: routines list order = routine groups then ungrouped; archived routines excluded.

---------------------------------------------------------------------------

## 3. Train (no-plan path): body map then build-your-session

File: `lib/screens/train_screen.dart` (+ `widgets/body_map.dart`, `widgets/exercise_preview.dart`). Screenshots: `mock/03-train.png`, `docs/screenshots/03-train.png`, `store/en/02-train.jpg`.

Purpose: build an ad-hoc session by muscle in two steps. Entry: hero "START WORKOUT" with no plan, Start sheet "Choose a focus"/"Pick exercises", routes `train`. Exit: close (X) back to Home; "START · N EXERCISES" begins the live session.

### 3.1 Common header
Round X button (left), centred title "Train", spacer. In step 2 the system back / the chevron returns to step 1 first; X always leaves.

### 3.2 Step 1 of 2: "CHOOSE YOUR FOCUS"
Layout:
1. Eyebrow "STEP 1 OF 2", H1 "CHOOSE YOUR FOCUS" (28 px extra-bold, shown in caps in the screenshot).
2. Body-map card (24 radius, raised): an anatomical front figure and back figure side by side (male/female art by profile sex). Tapping a muscle region toggles it; selected muscles fill solid white/bright (screenshot: chest, and rear triceps selected). 13+ selectable groups (chest, back, lower back, shoulders, biceps, triceps, forearm, trapezius, abdomen, obliques, quads, hamstrings, glutes, calves).
3. Caption "Tap the muscles you want to train, front and back." (12 px tertiary, centred).
4. Selected chips row (wraps): pill chips tinted accent with the muscle name and a small x; tap x removes. Area keeps min height so layout does not jump.
5. Primary button "CONTINUE" (white/accent when at least one muscle is chosen; muted grey when none). Disabled when empty.
6. Eyebrow "OR START WITH" and two equal cards: "Warm-up" (flame icon, "Mobility and activation, with or without kit") and "Cardio" (heartbeat icon, "Run, bike, row or skip, by distance and time"). Tap = jump straight to step 2 with a prebuilt pool.
States: opened from the hero with the suggested focus, the muscles arrive pre-selected (chips present, CONTINUE active). Opened via "Pick exercises" it starts at step 2 with nothing selected.

### 3.3 Step 2 of 2: "BUILD YOUR SESSION"
Layout (scrolls; sticky bottom bar):
1. Back chevron + eyebrow "STEP 2 OF 2" + title "BUILD YOUR SESSION" (22 px).
2. Search row: pill search field "Search any exercise…" (48 px, x to clear), a 48 px square "reset" button (counter-clockwise arrow; accent-tinted when anything is picked: tap clears all picks; when none picked: tap restores the default picks), and a 48 px "+" button (create your own exercise sheet).
3. If 2+ muscles were chosen: horizontal chip row of those muscles to filter (tap to filter one, tap again to clear).
4. If results span more than one equipment type: horizontal chips "All" + equipment names (Barbell, Dumbbell, Cable, Machine, Bodyweight...).
5. Hint line (when not searching): "We picked a session for you. Tap to add or drop any of the {n}."
6. List sections (each row = card, 16 radius, accent border when picked):
   - "SUGGESTED FOR YOU": the auto-picked exercises first.
   - "MORE OPTIONS": the rest of the matching pool.
   - "ALSO WORKS CHEST, TRICEPS" (secondary-muscle exercises) at the bottom.
   Row: 44 px thumbnail (tap = preview sheet), name (14 px semi-bold), second line = the LAST session summary for it ("90x8 · 90x8 · 92.5x6") or the muscle name if never done; right a 26 px circle that becomes a filled accent circle with check when picked. Long-press a row = exercise preview sheet with "suggestions" toggle (the "don't suggest this again" switch).
7. Sticky bottom bar (gradient blur over list): primary button "START · 6 EXERCISES" (accent), or greyed "PICK AN EXERCISE" when zero picked. Tap = begins the live session with the picked exercises in list order (suggested first).
Empty states: search with no hits: "No exercises match" + link "Create it as your own instead"; focus with nothing: "Nothing for this focus yet" / "Go back and pick a muscle with exercises in your library."

### 3.4 Default-pick algorithm (auto-built session)
- Pool = exercises whose primary OR secondary muscle matches any chosen muscle, available with the user's equipment, not archived, and not flagged "don't suggest".
- Target size 6. If the pool has 6 or fewer, take all.
- Otherwise: for each chosen muscle take the best primary-muscle exercise (rank: favourites first, then ones you have done before, then others); then fill remaining slots from the rest, preferring exercises whose primary muscle is one you chose, same ranking.
- Warm-up kind pool = a fixed list of mobility moves (jumping jacks, high knees, cat-cow, world's greatest stretch, leg swings, inchworm...), suggestion = first 6. Cardio kind pool = cardio exercises + a few extras (rope, burpee, mountain climber...), suggestion = the first one you have history for.
- Picking is only per-session; starting writes the session with each exercise's opening sets (section 4.9).

---------------------------------------------------------------------------

## 4. Live Session (the workout)

File: `lib/screens/session_screen.dart` (3.9 k lines) + `state/workout_state.dart`. Screenshots: `mock/04-session.png`, `docs/screenshots/04-session.png` (full-res), `store/en/03-rest.jpg`, `store/en/02-train.jpg`. Watch variants: `watch-home.png`, `watch-rest.png` (not covered).

Two layouts selected by a setting ("session layout"): CARDS (default, one exercise at a time with a pager) and LIST (all exercises stacked). Both share the same header bar, set row logic, rest timer, sheets. Document order below: header, progress strip, exercise header, LAST/NEXT, media, timer panel, set table, actions, bottom controls, then sheets and rules.

Entry: any start path (routine start, Train step 2, start sheet, FAB, notification/NFC/widget). The route is `session`. A "manual" variant (log a past workout) shows a different header (4.2b). Exit: Finish (to summary), step-out (parked), discard via back.

### 4.1 Start countdown overlay
When "start countdown" is on (default on, not in manual log mode): a full-screen blurred veil with eyebrow "GET READY", a huge 170 px number counting 5 to 1 (pops and fades each second with a heavy haptic), the first exercise name (20 px bold) and "Tap to start now" at the bottom. Tap anywhere = skip. The session clock starts only when it ends.

### 4.2 Header bar (top row, 12 px under status bar)
Cards layout, left to right:
- Round 44 px chevron-down button ("Pause and leave"): pauses and minimises (parked, see 0.3).
- Status dot (8 px; accent when running, grey when paused) + label "IN PROGRESS" (12 px, accent) or "PAUSED" (tertiary).
- Spacer, then live elapsed clock (18 px bold; "00:03", "1:05:12" after an hour; dimmer when paused).
- Fingerprint circle button ("Lock the screen").
- Pause/Play circle button (36 px circle; pause icon in raised circle while running; solid accent play when paused).
LOCKED state: the whole bar is replaced by a single chip "Hold to unlock" (fingerprint with a progress ring). Hold ~650 ms to unlock (haptic). Tapping twice quickly shows the toast "Screen locked - Press and hold the fingerprint at the top to unlock". In locked mode everything except the "set done" check and the exercise display is greyed to 35 % opacity and ignores touches; auto-advance to the next exercise is forced on; the Android back key only buzzes.
(4.2b) MANUAL / past-day log mode: header = step-out button, calendar-plus icon + "LOGGING · Tuesday, Nov 17" in accent, below two chips: clock "Start time" (opens ruler, 5-minute steps) and timer "Add duration" / "N min" (ruler 5-240 min). No timer, no rest timer, no pause/lock.

### 4.3 Progress strip
Tappable row (opens the Overview sheet 4.10): left "EXERCISE 1 OF 4" (12 px secondary) then " · 1280 kg" live volume in bold (hidden at 0), optional "race" chip (4.11); right a mini body silhouette (28 px, tap = "Muscles in this workout" sheet 4.13) and a list icon + "All". Below it a segmented bar: one segment per exercise (4 px tall, current one 6 px), filled green by fraction of sets done; spacing shrinks past 12 exercises.

### 4.4 Exercise header (animated pager: slides 520 ms, fade+scale, with a light haptic when the exercise changes)
Top to bottom:
1. If in a superset: small pill (link icon) "Superset" or "Jump set" in brass.
2. If the exercise appears several times in the session: eyebrow "BLOCK 2 OF 3".
3. Exercise name, 26 px bold (e.g. "Barbell Bench Press").
4. Chip row: muscle chip (accent-tinted, "Chest"); outlined "Swap" chip with arrows icon (hidden while paused or in manual mode); round stopwatch chip (timer icon; toggles an inline stopwatch card; only for rep/weight exercises).
5. Optional inline Stopwatch card (when toggled on).
6. Pinned note strip: shows the routine note or workout note for this exercise, or a dashed "Pinned note: seat, grip, machine…" prompt (shown while you have fewer than 3 history entries and no note). Tap = note editor.
7. Last-time set notes ("Last time" chip lines) if any set of the previous session had a note.
8. LAST / NEXT block (only when the exercise has history):
   - LAST row: label "LAST" (11 px tertiary caps) + summary "90x8 · 90x8 · 92.5x6 · 92.5x6" (12 px, semi-bold, set RPE tags appended as "@8" or "R2") + a tiny chevron. Tap = Exercise history sheet (4.14).
   - NEXT row: label "NEXT" in brass + suggested target in accent colour when it is an increase (else grey) e.g. "82.5 kg × 8", followed by a faint explanation after a dot "lighter: 4 workouts in a row without every rep". If it does not fit on one line the reason wraps below. See progression rules 4.15.
9. Media: exercise animation/illustration card (large 170 px tall full width, or small 104 px square beside the header, or hidden - setting "demo size"). Tap = Exercise preview sheet (bigger media, instructions, "don't suggest" toggle). It animates looping (always or 6 loops).

### 4.5 Rest / hold timer panel (appears between media and set table, animates height 320 ms)
Appears automatically when a set is completed (and a rest is configured). Replaces nothing, pushes the set table down. Cards layout "TimerPanel":
- A raised "tab" strip: left pill "−15", centre tab with label "RESTING" (letter-spaced; "SWITCH SIDES" between left/right halves of a one-sided exercise), right pill "+15".
- Below it a big rounded card: a row of ~30 vertical tick bars that drain from left (lit green = time left, shortened/dim = elapsed), under it a 3-column row: left "00:03 / ELAPSED" (the whole-session clock), centre huge countdown "2:30" with "TAP TO CHANGE" in green underneath, right "2/12 / SETS" (done/total working sets in the session).
- Interactions: tap the panel = ruler picker "Rest timer" (5-600 s, 5 s steps, hint "Swipe the timer sideways to skip the rest.", clear button "Skip rest"). −15/+15 adjust remaining time (min 5, max 600) and extend the bar. Swipe the panel sideways = skip rest. Light haptic on tap.
- When the rest finishes: haptic, beep/vibration or a full-screen alarm even if the phone is locked (setting: quiet/vibrate/sound/custom sound), optional voice coach ("Rest 90 seconds. Next: Bench press, 8 reps at 80 kg"), the "Rest over" toast and an optional screen glow. If "auto hold" is on and the next set is a timed hold it starts by itself.
- Time-based sets (planks etc.) use the same panel but label "HOLD"/"GET READY" (5 s lead-in), counting down the set length, tapping pauses ("Paused · tap to resume"); at zero it logs the set done and goes into "Extra time" counting up until stopped; two-sided holds show "Side 1 of 2" and "Switch sides".
LIST layout: the same info lives in a docked 72 px bar pinned bottom: "−15" button, centre label+time (tap to edit), "+15", and a strong "Skip" button; a green progress fill behind drains left-to-right; swipe sideways = skip. The hold variant has a pause/play button, label "HOLD · exercise", and Stop.

### 4.6 Set table card (cards layout)
Raised card (20 radius, 14 px row padding) containing:
- Header row (11 px semi-bold secondary): "#", then column titles by exercise type: normal = "REPS" and "WEIGHT (KG)" (unit follows the exercise's unit); reps-only = "REPS"; timed = "TIME" and "WEIGHT"; cardio = "DISTANCE (KM)" and "TIME"; one-sided = "REPS L" "REPS R"; with RPE logging an extra narrow column "RPE" or "RIR".
- One row per set: number badge, then steppers, then a round tick. Row background tints green (soft sage) once the set is done.
  - Set badge: 16 px number of working sets so far; warm-up shows "W"; other kinds show "3·D" (drop), "3·F" (failure), "3·RP" (rest-pause), "3·C" (cluster), coloured per kind (warm-up amber, drop blue, failure red, rest-pause brass, cluster sage). A tiny pencil mark shows if the set has a note. Tap the badge or long-press the row = Set sheet (4.8).
  - REPS stepper: [−] value [+] with 28 px square buttons; tap the number = ruler picker (0-100, type-first mode where you can type a number). Weight stepper: step = the user's weight increment (default 2.5 kg / 5 lb); tap the number = ruler (0-700 kg / 1540 lb, decimals allowed, kg/lb switch inside). Time stepper: ±15 s (±60 s for cardio minutes). Distance: ±1 step. Sided exercises show two rep steppers.
  - A small grey "goal" label under the reps (e.g. "8-12") if the routine plans a rep range for that set.
  - Tick: 28 px circle; empty = grey ring; tap = done (sage fill + white check). Half-filled ring appears for the first side of a one-sided set when side-rest is enabled (then a "Switch sides" rest, then second tap completes). A trophy badge ("PERSONAL RECORD") pops on the tick when this finished set beats your best.
  - When RPE logging is on: after ticking, the effort cell for the last done set pulses with an accent outline asking for a value; tap = ruler (RPE 1-10 in half steps; or RIR 0-9) with the hint "10 is nothing left in the tank, 8 is two reps to spare." / "0 is nothing left in the tank, 2 is two reps to spare."; "None" clears.
  - Swipe row right = duplicate set (toast "Set duplicated" + Undo); swipe left = delete set (toast "Set deleted" + Undo). Disabled when locked.
  - LIST layout adds a PREVIOUS column showing last session's same-numbered set ("80×8") as a bordered chip with an arrow; tap it = copy those numbers into the row. Timed sets in list layout show a round play button instead of the tick (starts the hold).
- Below the rows, for barbell/plate exercises: a "Per side: 20 + 5 + 2.5" plate hint line with chevron (for the next undone set's weight); tap = plate calculator sheet (bar weight, plates).
- Footer dashed actions: "+ ADD SET" (adds a copy of the last set: same reps/weight/kind), and a second one by type: "WARM-UP" (adds 3 ramp-up sets: 40 %x10, 60 %x5, 80 %x3 of the top working weight, rounded to the plate step; turns into "REMOVE WARM-UP" afterwards), or "ADD WEIGHT" for reps-only exercises. Cardio and timed exercises show no second action.
- Editing carry-over: changing reps/weight/time on a set also updates later UNDONE sets that still had the same old value (same kind), so you change once, not four times.

### 4.7 Bottom controls (cards layout)
1. Row: ghost button "+ ADD EXERCISE" (opens the Add sheet 4.9) and a 46 px note icon (opens the exercise note editor).
2. Row: round chevron-left (previous exercise; greyed on first), a wide 52 px PRIMARY button, round chevron-right (next exercise; greyed on last).
   PRIMARY button label is contextual:
   - an undone set exists and the exercise is a timed hold: "Start · 0:30" (play icon); while running "Stop · 0:18" (or "Stop · +0:05" in extra time; "Finish set now" when paused).
   - an undone set exists: "SET DONE" (ticks the first undone set).
   - all sets done and another exercise still has undone sets: "NEXT EXERCISE" (jumps to the next one with work left, wrapping around).
   - all sets done and next exists: "NEXT EXERCISE" (plain next).
   - last exercise all done: "FINISH SESSION".
3. Two quiet text links centred: "Drop exercise" (only when 2+ exercises; confirm dialog "Drop this exercise?" / "\"X\" leaves this workout. Nothing logged is lost." Cancel / Drop) | "Finish Session" (ends immediately, no confirmation).

### 4.8 Set sheet (tap set badge or long-press a row)
Bottom sheet: title "SET TYPE" (small caps), a vertical list of six radio cards each with a coloured dot, a name and a one-line explanation:
- "Working" - "A regular set. It counts toward your volume and records."
- "Warm-up" - "Light sets to get ready. They don't count toward volume or records."
- "Drop set" - "Straight after a set, lower the weight and keep going without resting."
- "To failure" - "Keep going until you can't do another clean rep. Log the reps you actually did."
- "Rest-pause" - "Rest 10 to 20 seconds after the set, then squeeze out a few more reps."
- "Cluster" - "One set split into small blocks with 15-30 seconds between them. Log the total reps."
Then a "Rest after this set" row: shows "Usual: 1:30" or "Only for this set, today", right pill "Change" (opens a ruler 5-900 s with "No timer" clear) and an undo-arrow to go back to the usual; a "Note for this set" text field (hint "Grip, pain, a cue that worked…", shows "Last time: …" if present, max 280 chars); big "DONE" button; red "Delete set" link.

### 4.9 Add exercise / Swap exercise sheets, Overview, Muscles sheets
- Add exercise sheet (from "ADD EXERCISE"): title, search field "Search exercises", section "SUGGESTED" (favourites then exercises from recent sessions, up to 12, not already in the session) or "RESULTS"; rows with 44 px thumb, name, muscle, plus icon (already added = dimmed with check); long-press = preview; bottom ghost "New exercise". Adding inserts the exercise right after the current exercise (after its superset chain) and jumps to it. Its opening sets follow 4.16.
- Swap sheet (from "Swap" chip or list menu): title "Swap Exercise", explainer "Instead of Bench press, only for today. When you finish, you can keep it in the routine." (or, if sets are already done, "The sets you already did stay logged; the new one picks up the rest."), search, optional "BACKUPS" group (the routine's saved alternatives and the original you swapped from), then "SAME MUSCLE · CHEST" list of up to 15 alternatives (ranked: fits your equipment, favourite, done before, shares secondary muscles). Rows show equipment + "Done before"; star for favourites; tap = swap; long-press/thumb = preview. Effect: if nothing done yet the exercise is replaced in place; if some sets are done the old one keeps its done sets and the new one is inserted after it carrying the remaining set count. Unavailable for paused or manual sessions.
- Overview sheet "THIS WORKOUT" (tap the progress strip): subtitle "{n} exercises · elapsed"; reorderable list (drag handle at right; haptics) where each row = number circle (green check when finished, accent when current), thumbnail, name, "3/4 sets" (+ "Block 2/3", "Now", link icon), a chain button to toggle superset with the next exercise, drag handle. Tap a row = jump to it and close. Below: option row "Light session" with a switch (detail "Saved in your history and stats, but it won't change your next targets.") and the hint "Drag the dotted handle to reorder, this is the order you train in."
- Muscles sheet "Muscles in this workout" (tap the mini body): body silhouette with planned (faint) vs done (bright) sets, then one bar per muscle "Chest ▬▬ 3/6" (secondary muscles count half). Hint "Faint is still to come, bright is done. Sets per muscle, secondary ones count half."
- List-layout per-exercise "..." menu: Swap exercise, History, Add weight / Add/Remove warm-up, "Use lb for this exercise" (per-exercise unit toggle), Stopwatch, Add note, Move up, Move down, "Chain with the next one" / "Unchain", "Make it a jump set" (explained: "Rest after each chained exercise too, then move on to the next one."), Light session, Drop exercise (danger).

### 4.10 Superset / jump set / chain behaviour
- Chaining exercises A+B (set in routine editor or from the Overview/menus) forms a superset: ticking a set on A auto-moves to B with NO rest (toast "Superset: <exercise> · Exercise 2 of 4" with a link icon); after the last exercise of the chain the rest timer starts and you return to the first one that still has sets. A chain shows a left brass border in list layout and a "Superset" pill in the pager.
- Jump set variant: rest after each chained exercise too ("Rest after each chained exercise too, then move on to the next one.").

### 4.11 Race chip
In the progress strip, if a previous session of the same routine (or one sharing at least half of the exercises) exists, a small chip shows the live volume difference as a percentage (e.g. "+6 %", tone green/red). Tap = "Against your last session" sheet: big % with "You're ahead" / "Still catching up" / "Neck and neck", Today vs Then totals and a per-exercise list; hint "Only the same sets are compared: if you have done 2, against your first 2 that day." Not shown for manual logs.

### 4.12 Auto-advance and automation rules
- Auto-advance (default ON, forced ON when locked): after you tick the last set of an exercise the pager moves to the next exercise that still has undone sets after 0.9 s (3.5 s if RPE logging is waiting for a value). After the very last set of the whole workout the app auto-finishes the session 1.5 s later (not in manual mode).
- Completing a set ticks it, records the time, starts the rest (rules in 4.15b), and updates volume, PR check and set count.
- Pause: freezes the session clock and any running rest (rest resumes with the remaining time on play). The Overview/Swap are disabled while paused.
- Screen keeps awake while a session is on (setting, default on).

### 4.13 "Forgot to finish" and light/deload sessions (inside the session)
- Deload banner (card under the progress strip, feather icon): "Light session" / "Doesn't count for progression" with a "Turn off" link; or on an automatic deload week (setting "Deload week every N weeks") title "Deload week", text "Today, half the sets and 10 % less weight" with "Train as usual" (only before any set is done, restores the full opening sets). Light sessions are saved but ignored when computing next targets.

### 4.14 Exercise history sheet (from LAST row or "History")
Title = exercise name, subtitle "HISTORY · {n} sessions". Optional trend chart with range chips (30 days / 90 days / 1 year / all) for weight exercises, personal-record ladder by rep count, then rows: date left, set summary right ("80x8 · 80x8 …", with set notes below as "Set 2 · note"), "+N more" paging button. Empty: "No sessions logged yet. Train this exercise to build history."

### 4.15 Progression / suggestions (LAST -> NEXT) in plain words
Data used: the exercise's last logged working sets (warm-ups excluded, light/deload sessions skipped). A per-exercise rule decides what NEXT means; the default rule is "Linear". Settings: "Auto progression" Off (default) / Add weight / Add reps, weight jump step default 2.5 kg (5 lb) per exercise (editable), and a per-exercise "Progression" sheet.
- The NEXT line is a suggestion shown whenever there is a history and the rule is not "Manual". Whether the next workout's sets are PREFILLED with the suggestion depends on the "Fill in the next workout" switch (global Auto progression, or per exercise). With it off, the new session starts with the previous session's exact set-by-set numbers and NEXT is only advice.
- Rules (kinds):
  1. Linear (default): if every working set last time hit the same rep target as the first set (all reps equal to or more than set 1's reps), suggest the same reps with the weight raised by one jump (so 80x8 x3 done -> 82.5 x 8). If any set missed reps: suggest the same weight and reps (hint "same weight until you hit every rep"). No explanation text is shown for a plain increase.
  2. Double progression ("More reps up to the top of the range, then more weight"): range default 8-12. If all sets reached the top of the range: weight + one jump, reps reset to the bottom (8). Otherwise: keep the weight, add ONE rep to each set (capped to the range) with hint "same weight, one more rep".
  3. Reps, sets and weight ("Volume"): like double progression but at the top of the range it first adds one SET (hint "one more set") until the max sets (default 3 base, max 5), and only then adds weight and resets to the base set count and bottom reps.
  4. Last set all-out ("AMRAP"): the final set is "as many as you can". If all earlier sets hit the target and the last reached it: weight up one jump; if the last set reached DOUBLE the target: jump two steps. Else same weight (hint "last set: as many as you can" shown on both outcomes).
  5. Manual: no suggestions.
  - Reps-only (bodyweight) exercises: if all sets hit the first set's reps, suggest +1 rep on every set, else the same.
  - Assisted machines (assistance weights): "heavier" means LESS assistance, so the weight goes down; deloads go up. Weight stack machines snap to their real stack plates.
  - Timed holds: next time target = the longest hold last time, plus the hold step (0/5/10/15 s per exercise, off by default) once every set reached that time.
- Lighter / deload: when the same load was used for N sessions in a row without hitting the target (default N = 3 misses; amrap = 1), the suggestion becomes the same reps with the weight reduced by a percentage (default 10 %, 5-30 %) rounded to the weight grid; hint "lighter: N workouts in a row without every rep". "Stall" counting stops as soon as a session hit the top of the range / all reps or the load changed.
- Effort cap: optional per-exercise "Max effort" (RPE 7-9.5 / RIR). If the last session's sets exceeded the cap, an "up" suggestion is replaced by "same weight: last time went past RPE 8" so you don't add load while grinding.
- Level-up (bodyweight ladders) is separate: see 5.5.

### 4.15b Rest durations and priority
Default rest 90 s (setting 15-600 s, 0 = off), cardio exercises default to 0. Resolution when a set is ticked (first match wins): per-set override set in the Set sheet; configured "rest between exercises" (default OFF) when this was the last set of an exercise that has another exercise after it; "mini rest" 20 s (setting) when the NEXT set is rest-pause or cluster; routine's per-exercise rest; per-exercise custom rest; global default. Side-rest (default off) gives a "Switch sides" countdown between left and right of a one-sided set. Supersets skip rest between members. The bar's total for the drain is the chosen duration; nudging adjusts it.

### 4.16 Opening sets when an exercise is added to a session
- Never done: 3 sets x 10 reps x 20 kg (reps-only: 0 weight, timed: 3 x 30 s, cardio: one set 20 min).
- Done before, no auto-progression: copy the last session's sets one-for-one (reps, weight, side reps, time, distance). Prepend ramp-up warm-up sets only when "warm-up" is enabled for that exercise (the 40/60/80 % ladder above).
- Done before with progression on: use the NEXT suggestion (4.15).
- Routine start: uses the routine's planned sets/rep range if it defines them, else the number of sets stored in the routine (default 3), padding or trimming the opener; planned warm-up sets are kept; deload week lightens everything automatically.

---------------------------------------------------------------------------

## 5. Finish and summary experience

File: same `session_screen.dart` (`_complete`), strings `finishHeadline*` come from `lib/l10n/l10n.dart` (picker) + `app_en.arb`. Screenshot: none (no image of the summary in the repo).

Entry: "FINISH SESSION" (button or link), or automatic after the final set. At that moment the session is SAVED into history immediately (duration frozen, volume/sets computed) and PRs are calculated, then the summary screen replaces the live view. Exit: DONE (clears the session, back to Home), "Keep training" (undoes the save and reopens the live session), share. Android back here = DONE. If zero sets were ticked nothing is saved and the headline cards that depend on data are skipped.

### 5.1 Layout top to bottom (24 px top padding, cards rise in with staggered motion; confetti fires once if at least one set was done and gamification is on)
1. Finish hero card (24 radius, raised, runner illustration at 45 % right, sand circle bottom-left): eyebrow "WORKOUT LOGGED"; if records, a small pill "2 new records"; headline 28 px bold (max 210 px wide); body 13 px secondary (max 230 px wide); (when no routine is attached) a "Name it" pill with a pencil (tap = text prompt "Workout name", hint "e.g. Legs, Push, Full body"; after naming the pill shows the name).
   Headline/body pick (first match): any new PR -> "New personal record" / "You lifted more than ever on an exercise. It is in your records now." (plural "on 3 exercises"); weekly goal reached (goal % >= 100) -> "Weekly goal reached" / "You hit the sessions you set out to do this week."; streak of 3 or more days -> "Streak alive" / "{n} days in a row. The hard part is not stopping."; else "Another one in the bank" / "Logged and counted. Consistency is what moves the numbers."
2. Three summary tiles in a row (16 radius): DURATION ("42:10"), SETS (counts up from 0 to N), VOLUME ("1.2 t", counts up). Only working sets count toward sets and volume.
3. "Forgot to finish?" card (only if the gap between the last ticked set and the finish time is 30 minutes or more): clock icon, "Forgot to finish?", "Your last set was at 18:42. If you stopped there, end the workout at that time so the duration is right.", button "End at 18:42" (sets duration = time of last set + 1 min and updates history).
4. One of: "VS LAST TIME" card (trend-up icon, label and a signed % like "+4%" green or grey if negative; average per-exercise change vs the last session that shared an exercise, using weight x reps, else reps, else time, else distance) or "First time logged" card with flame icon (no previous session with these exercises).
5. "New records" card (only when records exist; trophy icon, up to 5 rows "Bench press   82.5×8" in accent, "+N" if more; tap row = exercise preview). A PR is a working set that beats your best weight/reps/volume score for that exercise before this session (and beats earlier sets in this same session).
6. "NEXT STEP" level-up card (bodyweight progressions): 64 px thumbnail of the harder exercise, kicker "NEXT STEP", exercise name, "3×8 on Push-ups two workouts in a row. Ready for the next step?"; button "Swap it in Push day" (if the old exercise is in the routine) or "See how it's done"; links "Not now" (snooze 21 days) · "Keep this one" (never suggest again, toast with undo "No more step-up tips for this one"). Triggers when you did 3+ sets of 8 reps (5 for slow lifts) on the easier exercise in this AND the previous session, and it is not already in the session.
7. Cardio sessions: a "How did it go?"-style feel card (rating stars and effort). Bodyweight programs: a "Ready for Push-ups · Level 2 / Push-ups · Level 5 complete" benchmark card driven by hard-coded benchmark rules for the named built-in programs.
8. Check-in card (if enabled): "HOW DID YOU SHOW UP?" with two 5-segment bars: Sleep, Energy, each with a word label (and "Optional" until chosen); tap a segment to set, tap again to clear.
9. "Today's volume" tune card (if enabled and the workout came from a routine): "Tell me how each muscle felt and I'll adjust the sets for next time." Up to 3 muscles with 2+ sets done; each has a three-way toggle "Too little | Right | Too much"; choosing changes the routine's set count for that exercise by +1 or -1 for next time (shown as "Next time: 4 sets of Bench press" or "Stays the same next time"). Undone if you press Keep training.
10. "New in this workout" card (routine sessions where you added extra exercises): list of the extras with their sets and an "Add" button each (turns "Added" with a check) to put them into the routine.
11. Session photos strip (add/see photos linked to the workout).
12. "Next today" card when another routine is planned today: eyebrow "NEXT TODAY", routine name, "5 exercises · 2 of 2 today", big "START WORKOUT" which saves and immediately starts that routine.
13. Action row: primary "DONE" (white; becomes a muted raised button if "Next today" is shown) + 56 px round share button (opens share sheet, default a streak card).
14. Ghost buttons (stacked, 10 px apart): "SAVE CHANGES TO ROUTINE" (only for routine sessions where you changed something: opens a dialog listing each change with toggles: add/remove exercise, swap, new order, set count, reps, weight; weight DROPS are unchecked by default; Cancel / Save; toast "Routine updated"); "Keep training" (counter-clockwise arrow); "Share on a photo" (sticker editor; only when sets were done); "SAVE AS A ROUTINE" (only when the session did not come from a routine: prompts "Routine name", default the session name; saves exercise order, sets, reps/weights, chains; toast "Saved as a routine").

### 5.2 Records of what "Keep training" does
Removes the just-filed entry from history, restores streak/rotation state, undoes tune votes and level-up snoozes, and resumes the clock from the saved duration.

---------------------------------------------------------------------------

## 6. Planned-routine path inside the session (differences from ad-hoc)
- Opening sets come from the routine (4.16); each exercise carries its routine slot so a note pinned to the routine exercise shows in the NoteStrip, per-exercise routine rest applies, and the same exercise used twice shows "Block 1 of 2".
- Routines can contain chained (superset) and jump flags, alternative exercises ("Backups" in the swap sheet) and a progression ladder.
- Rotation mode: finishing a routine advances the rotation pointer (the next step becomes today's/next hero); "Keep training" rewinds it.

---------------------------------------------------------------------------

## 7. Routine progression ladder sheet

File: `lib/screens/ladder_sheet.dart`. Screenshot: none. Entry: Routine editor, on an exercise (not in the live session). Exit: DONE.
- Sheet title "Progression" with a stairs icon; hint text: "Order the steps from easiest to hardest. When you do 3 sets of 8 two sessions in a row (5 on slow ones), GymMane offers the next step." If a built-in ladder exists and you have not edited it: "Starts from the app's progression. Add, remove or reorder steps and it becomes this routine's own."
- Reorderable list of steps: numbered circle (check if already passed), thumbnail, name; the current exercise row is tinted green with caption "IN THE ROUTINE" and cannot be removed; other rows have an x and a drag handle.
- Buttons: ghost "Add step" (opens search sheet "Pick a step" listing same-muscle exercises), link "Use the app's progression" (visible once customised), primary "DONE".
- Rule: the ladder only feeds the finish-screen "NEXT STEP" card (5.1 item 6).

---------------------------------------------------------------------------

## 8. Circuits (timed work/rest intervals)

File: `lib/screens/circuit_screen.dart`. Screenshot: none. Entry: "Timed circuits" section at the bottom of Routines screen. Exit: Done / Stop.

### 8.1 Section on Routines
Eyebrow "TIMED CIRCUITS" with a small "+" when circuits exist. Empty: card "New circuit" with timer icon and "Work and rest by the clock, round after round". Else a card per circuit: name, "6 exercises · 3 rounds · 12:30", exercise names joined with dots, round accent play button (start). Tap the card = editor.

### 8.2 Circuit editor sheet (92 % height)
Title "New circuit"/"Edit circuit"; name field (hint "Name, like Core finisher", 60 chars); setting "Rounds" stepper (1-50, default 3); when rounds > 1 a row "Rest between rounds" (default 1:00, ruler; "No timer" allowed); empty hint "Add the exercises in the order you'll do them. One can go twice, like a side plank for each side."; reorderable steps list: drag handle, thumbnail, name, chips "Work 40 s" (accent) and "Rest 15 s" (sage; absent on last step), duplicate icon, x remove. Footer: ghost "Add exercise" (picker "Pick an exercise": timed exercises first, search), total line "{n} exercises · {rounds} rounds · mm:ss". Buttons "Save" (errors with toast "Add at least one exercise" if empty) and red "Delete" (confirm "Delete <name>?" / "Workouts you already did with it stay in your history."). Step defaults: work 40 s, rest 15 s (copied from the previous step when adding); work min 5 s.

### 8.3 Player (full-screen route, keeps screen awake, dims to 30 % after 4 s without touch)
- Phase list: a 5 s "Get ready" lead-in, then for each round: work, rest (skipped if 0 or after the last step), and "Rest between rounds" between rounds.
- Top: round X close button, circuit name, pill "Round 2 of 3"; a segmented dot bar per step (current accent, past 45 %).
- Big ring clock (ring fills as the phase elapses): label "WORK" (accent) / "REST" (sage) / "GET READY" (grey) / "REST BETWEEN ROUNDS"; seconds number huge (switches to m:ss at 60 s+).
- Exercise card: media (animates during work), "UP NEXT" eyebrow during rests, name, and during work "Next: <name>" or "Last one, then done".
- Controls: skip-back, big 80 px pause/play, skip-forward. Beeps/vibrations: tick in the last 3 s, "go" tone and heavy haptic at each phase change.
- Stop (X or back): pauses and confirms "Stop the circuit?" / "What you've done so far is saved to your history." (Keep going / Stop). Finishing or stopping saves a logged session named after the circuit (each completed work step logged as a timed set).
- Done view: big green check, "Circuit done", "{mm:ss} · saved to your history", circuit name, DONE.

---------------------------------------------------------------------------

## 9. Recovery (sauna, cold, contrast, breathing)

Files: `lib/screens/recovery_screen.dart`, `lib/screens/recovery_player.dart`. Screenshot: none (Home folder peek only). Entry: Home "Recovery" folder (setting "Recovery" must be on; marked Beta). Exit: back.

### 9.1 Recovery screen
1. Header with back and title "Recovery".
2. Week card: two goal blocks, HEAT (large "34 min") and COLD (smaller), each with a thin progress bar and "of 60 min this week"; tap a block = number prompt "Heat goal (minutes a week)" / "Cold goal (minutes a week)". Below it a 7-bar mini chart of minutes per day (today highlighted) with weekday initials. Optional line: "Breathing: 12 min · Longest cold: 2:30 · Longest hold: 1:45".
3. Section "Log" with a 2-column grid (4 columns wide) of kind cards, each with a small illustration, name and one line: Sauna "Time, heat and rounds", Cold plunge "Ice bath or cold shower", Contrast "Hot and cold, round after round", Breathing "Guided, to slow everything down".
4. Row "Mobility and stretching" ("Open the stretches in the library") -> opens the Library filtered to stretches.
5. Section "Latest": empty text "Nothing yet. Log a sauna, a cold plunge or a few minutes of breathing: it stays apart from your workouts." else a card of up to 30 rows: illustration, kind name, detail string (e.g. "15 min · 80 °C · 2 rounds · 4/5"), short date, trash icon (confirm "Delete this entry?"). Tap a row = edit that entry.

### 9.2 Setup sheet (sauna / cold / contrast)
Sheet with the kind art, name and description, then fields shown as selectable tiles above a horizontal ruler:
- Sauna: Minutes (1-60, default 15 or last used), Rest between rounds (0-30, default 5), Temperature (40-110 °C, optional, tile shows "Add" until enabled), Rounds (1-10, default 2).
- Cold plunge: Goal in minutes (0:30-15:00, half-minute steps, default 2:00), Temperature (0-20 °C, optional).
- Contrast: Heat (min) and Cold (min, 0:30 steps, default 3:00), Rounds (default 3).
Temperatures follow the unit setting (°C/°F). First time shows a safety tip card: "Before you start: Drink water, get out if you feel dizzy and never do intense cold alone. If you have a heart or blood pressure condition, ask your doctor first." with "Got it". A note field "How did it feel? (optional)". Buttons: primary "Start timer" and link "Log without the timer". "Log without the timer" turns the sheet into a form: "When" row (date/time picker, error "That time hasn't come yet" if in the future), 1-5 "How did it feel?" picker (Worse ... Better), "Save". Editing an existing entry opens the form directly.

### 9.3 Guided timer
Large 236 px ring, phase label in tone (HEAT accent, COLD blue, REST grey), big countdown, "Round 1 of 3", "03:20 / 30:00". Buttons: "Pause"/"Resume", "Next" (skip to the next phase), "Finish". Cold plunge is open-ended: after the goal it shows "EXTRA +0:15" counting up until Finish. Beep + vibration at each phase change and ticks for the last 3 s. Finishing (or reaching the end) saves the entry if at least 10 s; summary shows art, "Done", "Heat 15:00 · Cold 3:00 · 2 rounds", the feel picker (saved live) and DONE.

### 9.4 Breathing sheet
Pattern chips: Box (4-4-4-4), Relax (4-7-8), Even (5-5), plus Retention; length chips 2 / 5 / 10 min. A large breathing circle animates (grows on "Breathe in", holds, shrinks on "Breathe out") with the phase word and seconds left, remaining time under it; Start / Finish. Retention mode: 3 rounds of 30 deep breaths (3.2 s each), then "Breathe out and hold" with a stopwatch and a "Breathe" button to release, then 15 s "Breathe in and hold"; stores each hold time and shows "Longest hold". Safety text "Sit or lie down, never in water or while driving." Saved if at least 30 s; ends with the feel picker.

Rules: week bars and goals sum heat time (sauna + contrast heat) and cold time (cold + contrast cold). Longest cold/hold are all-time records. Recovery entries never affect streak, volume or progression.

---------------------------------------------------------------------------

## 10. Imports: plan import sheet and "Routine with AI" screen

### 10.1 Plan import sheet (file `lib/screens/plan_import_sheet.dart`, no screenshot)
Entry: user shares/opens a GymMane plan file or text from another app; Routines screen import button; paste. Exit: "Add to my routines" or dismiss.
- Title "Import Routines"; hint "Paste a routine here: one shared from GymMane, an AI answer, JSON or CSV." (without AI: "...one shared from GymMane, JSON or CSV."). If it was opened with text already, the paste box is hidden and parsing is immediate.
- Paste field (4-8 lines, sample hint text) with two chips: clipboard "Paste" and file "Choose file". Text is parsed as you type.
- Result: eyebrow "2 ROUTINES · 11 EXERCISES"; a card per parsed routine (list icon tile, name, meta "Group · Mon, Thu · 6 exercises", green badge "Already yours" if you already own the same routine); a warning "2 names were not in your library" followed by the unmatched names; optional switch "Also use its weekly schedule" (hint "The days it brings replace what you have planned on them.", pre-on when you have no weekly plan).
- Buttons: "Add to my routines" (primary); if everything is already owned: "Add as a copy" (ghost) with line "You already have these routines. You can add them again as a copy."; if only new notes: "Add missing routine notes". Toast on success "2 routines added" with "11 exercises" (or "Routine notes added"). If nothing parses: "Nothing here GymMane can import" with a "Paste" pill to reopen the field.

### 10.2 "Routine with AI" screen (route `ai-plan`; file `lib/screens/ai_plan_screen.dart`; no screenshot)
Entry: Routines screen "Routine with AI" row. Exit: back (to Routines).
- Header "Routine with AI". Intro card (22 radius): green shield icon + "FULLY OFFLINE", paragraph "GymMane never talks to an AI. You take your exercise list out, you paste it into whatever assistant you already use, and you bring its answer back in. Nothing leaves the phone on its own.", then a numbered list of three steps (numbered accent circles): 1 "Copy the request. It carries your exercise list and the format GymMane reads." 2 "Paste it into any AI and say what you want: days per week, goal, how many weeks." 3 "Paste its answer below and import it. No file needed."
- Buttons: primary "Copy for the AI" (copies a prompt text with the user's exercise library and the required format; toast "Copied"), ghost "Share as a file" (exports a .txt).
- Big paste area "Paste the AI's answer here" (8-16 lines), chips "Paste", "Choose file" and a text link "See the format" (reveals the monospace template).
- "Import" button (grey while empty). Result card (after import): "2 routines added · 11 exercises" (green outline) or "That file is not a routine we can read" / "No exercise in that file matched your library"; unmatched names list; link "Routines" to go back.
- Rule: if you have no weekly plan, the import also applies the plan's schedule; otherwise it only adds routines.

---------------------------------------------------------------------------

## 11. Logged workout view (read-only detail)

File: `lib/screens/workout_view_screen.dart`. Screenshot: none. Entry: History list, Day sheet arrows, Progress. Exit: back.
- Page header: title = session name/heading, eyebrow = long date, optional Beta badge for GPS routes; three round icon actions: copy (copies a text version, toast "Copied"), "Share on a photo" (sticker editor), pencil (opens the Day sheet to edit).
- Totals card: eyebrow VOLUME (or TIME for cardio-only), huge number (34 px, "1.2 t" or "42 min"), meta line "42 min · 5 exercises · 18 sets · ♥ 128", and a trophy pill with the number of records set.
- Optional route cards (map hero, splits, bests) for GPS sessions.
- One card per exercise: name (tap = history sheet), optional active kcal line, then a row per set: leading number (or W/D/F/RP/C tag, coloured), "80 × 8" label (cardio shows distance/time), RPE tag ("@8"/"R2"), trophy badge if it was a record, and the set note underneath.

---------------------------------------------------------------------------

## 12. Flow map (start to finish)

### 12.A No-plan path (first run or ad-hoc)
1. Open app -> Home. Hero reads "TODAY'S FOCUS / PUSH DAY / Pick your muscles and log your first session" with "START WORKOUT". (No hero routine, week strip empty.)
2. Tap START WORKOUT (or the center play FAB, which opens the Start sheet when no routine is planned; or long-press FAB for the sheet).
3. If via the sheet: pick "Choose a focus" (or "Pick exercises" to skip to step 5).
4. Train step 1 "CHOOSE YOUR FOCUS": tap muscles on the front/back body map (chips appear, e.g. Chest x, Triceps x) -> tap CONTINUE. (Or tap Warm-up / Cardio tiles.)
5. Train step 2 "BUILD YOUR SESSION": review auto-picked exercises (up to 6, "Suggested for you"), tap rows to add/drop, search/filter by muscle or equipment, "+" to create an exercise, long-press to preview. Tap "START · N EXERCISES".
6. Live session opens. If countdown on: 5-4-3-2-1 "GET READY" overlay (tap to skip). Clock starts. First exercise shown (Barbell Bench Press), LAST/NEXT line if history exists, 3 prefilled sets.
7. Adjust reps/weight with -/+ or tap the number for a ruler; optionally set type, note, warm-up.
8. Tick set 1 (tap SET DONE or the ring) -> sage row, volume and set counter update, rest panel drops in (RESTING 1:30; -15/+15; tap to change; swipe to skip). Phone beeps/vibrates when rest ends ("Rest over" toast).
9. Repeat for each set. After the last set of an exercise, the pager auto-advances (0.9 s) to the next exercise (or tap NEXT EXERCISE / the side chevrons / "All" overview to jump or reorder; Swap or Add exercise when needed).
10. Optionally: pause (clock pause icon), lock screen (fingerprint; hold to unlock), step out (chevron down -> Home with PAUSED pill; tap pill to resume).
11. After the final set the app auto-finishes in 1.5 s (or tap FINISH SESSION / "Finish Session" link at any time; no confirmation).
12. Summary: "WORKOUT LOGGED" hero with headline by PR/goal/streak, duration / sets / volume tiles, vs-last-time or first-time card, records, level-up/benchmarks, check-in (sleep/energy), tune card, photos.
13. Choose: DONE (saves, back to Home, week strip tick + streak update), share, "Share on a photo", "SAVE AS A ROUTINE" (name prompt), or "Keep training" (reopens the session).

### 12.B Planned-routine path
1. Home hero: "TODAY'S ROUTINE / Push / 6 exercises" with START WORKOUT (and "..." for Move to another day / Edit / Weekly plan).
2. Tap START WORKOUT (or tap the center FAB) -> routine starts immediately (no sheet). Countdown overlay.
3. Live session as above, but sets come from the routine plan and last-time numbers (plus next-step suggestion when progression is on), routine notes appear, chains run as supersets without rest.
4. Finish -> summary; extra: "SAVE CHANGES TO ROUTINE" if edited, tune card for sets, "New in this workout" extras, and "Next today" card with START WORKOUT if a second routine is planned.
5. DONE -> Home. Hero now "Done for today · nice work" with a muted "Train again" button; week-strip circle fills; goal ring and "This week" volume update.

### 12.C Variants
- Rest day: Home shows "Rest day" hero with "Train anyway" which opens the Start sheet.
- Log a past workout: Home week strip day -> Day sheet -> "LOG A WORKOUT" -> Start sheet ("Log a workout") -> pick routine/focus -> session in manual mode (set start time + duration, no timers) -> Finish -> summary.
- Circuit: Routines -> Timed circuits -> play -> auto-timed work/rest rounds -> saved as a session.
- Recovery: Home Recovery folder -> kind card -> setup -> Start timer or log directly.
- Import: shared plan text/file -> Import Routines sheet -> Add to my routines; or Routines -> Routine with AI -> copy request, paste answer, Import.

---------------------------------------------------------------------------

## 13. What could not be determined / caveats
- No screenshots exist for: Start sheet, summary/finish screen, circuits, recovery, ladder sheet, import sheets, AI plan, workout view, list layout, locked state. Their layouts are reconstructed from the widget code and string table.
- Exact sand/terracotta values differ by theme; dark theme tokens are noted above but final colours should come from our own palette.
- Several satellite widgets were only skimmed (stopwatch card internals, ruler picker visuals, share sheet, sticker editor, plate calculator, exercise preview sheet): behaviour summarised from call sites.
- Weekly plan editing, routine editor, Progress/History tabs, Library and Profile are out of scope for this document.
