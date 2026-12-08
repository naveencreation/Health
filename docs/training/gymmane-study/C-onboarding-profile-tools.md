# GymMane study C: onboarding, profile, settings, measures, notes, places, gym pass, tools, routes, Strava, about, help, nutrition, watch/widgets

Read-only UX/product study of the open-source Flutter app GymMane (GPLv3, art CC BY-SA). Nothing here is copied code; behaviour is described in our own words, with short UI labels quoted for accuracy (resolved from `lib/l10n/app_en.arb`). Source root used: `lib/screens/`, `lib/state/`, `lib/models/`, `lib/services/`, `lib/widgets/`.

General app conventions that apply to every screen below:
- Weights are stored internally in kg and distances in km; every screen converts for display when units = lb (distance then shows miles). Body lengths (cm vs in) have their own switch that defaults to the weight unit's partner (lb implies in) until the user overrides it.
- Dark UI with soft raised cards (about 20 to 26 px radius), small uppercase tertiary-grey section labels with wide letter spacing, round icon buttons, a big primary pill button (labels are UPPERCASE, e.g. "NEXT", "SAVE", "DONE"), stepper controls (minus, value, plus, tap value to type or open a ruler), segmented toggles, tiny switches. Bottom sheets are the default for pickers and editors.
- Header pattern for sub-screens: round back chevron, title, small grey subtitle under it, optional action buttons at right.
- Entrance animation: rows "rise" in sequence.
- Default display name when nothing is set is the author's handle ("InlitX"); we should substitute our own placeholder.

---

## 1. Onboarding (first run)

1. Name, file, screenshots: Onboarding, `lib/screens/onboarding_screen.dart`. No screenshot of onboarding in the repo (store images 01 to 10 show other screens). The watch/phone-less welcome uses `assets/img/runner.png` (a runner illustration).
2. Purpose: collect the minimum to personalise the app (name, photo, units, body numbers, weekly goal, where the user trains) in a swipeable pager. Entry: shown instead of the app whenever `onboarded` is false (fresh install or after "Delete all my data"). Exit: "GET STARTED" on the last page or "Skip" at any time; both call the same finish routine, then the home screen loads.
3. Layout (phone): top bar and bottom bar are persistent; the middle is a horizontal PageView (swipe or buttons).
   - Top bar: a row of thin progress segments (3 px high, one per page, filled in the primary text colour up to the current page, otherwise a dim raised colour), then a "Skip" text link at the right (grey, small).
   - Bottom bar: a round back arrow button (appears from page 2 on, animates in), then a full-width primary button. Button label: "NEXT" on most pages; on the photo page it reads "LATER" while no photo has been chosen (becomes "NEXT" once there is one); on the last page it reads "GET STARTED".
   - Each content page (except welcome) uses the same template: optional hero graphic (about 30% of height, max 250 px) centred, then a small uppercase step kicker "STEP {i} OF {n}", a 30 px extra-bold title, a grey explanation line ("why we ask"), then the control block. Content is vertically centred and scrolls if short.
   - Wide screens (desktop/web): the whole flow sits in a centred rounded panel (max 1080 x 660); each page splits into text on the left (40 px title) and a translucent rounded card with the controls on the right; "NEXT" becomes a 240 px wide button right-aligned. Our phone prototype can ignore this.
   - Background: radial warm glow (top-right, ember tint) and a faint brass glow (bottom-left) plus the "dots" background pattern.
   Pages in order (index: content):
   - 0 Welcome: runner image (196 px), kicker "WELCOME TO", wordmark "GymMane" (44 px), blurb "Everything stays on your phone. No account, no internet, nothing to pay." (web variant: "Everything stays on your own server. No account, no cloud, nothing to pay."). Then one grouped card of three promise rows with icon, bold title, grey subline: "Free forever" / "No subscription, no ads, nothing locked behind a paywall."; "Fully offline" / "No account, no servers. Your training never leaves this phone." (web variant "Your server, your rules" / "No accounts and no third-party cloud. Your data lives where you run it."); "Your data is yours" / "Export it to CSV whenever you like, and delete it all in one tap." No step kicker on this page.
   - 1 Name (STEP 1): title "What should we call you?", why "Only used to greet you. It never leaves the phone." Hero: a circle avatar that shows a user icon until typing starts, then fills with the accent colour and the first letter uppercased (animated swap), with a live greeting under it "Hi, {name}" (shows "Hi, …" at 35% opacity while empty). Control: one card row with a user-circle icon and a text field, hint "Your name", words auto-capitalised, keyboard "done" key advances to the next page.
   - 2 Photo (STEP 2): title "Put a face to your profile", why "Optional. It stays on your phone and you can change it any time from your profile." Hero only (no other controls): a 104 px circular avatar placeholder with a small round camera badge at its bottom-right and a link-coloured caption "Add a photo" (becomes "Change photo" once set). Tap opens a photo-source sheet (camera or gallery), image is downsized to 512 x 512 at 80% quality and stored on the profile.
   - 3 Units (STEP 3): title "Kilos or pounds?", why "For weights, measurements and distances. You can change it anytime in Settings." Hero: a huge rolling number "100 kg" or "225 lb" (the unit word in ember colour) that animates when switched. Control: two big tiles side by side (118 px high, 20 px radius), each with the unit in 30 px bold, a sample line underneath ("60 kg · 175 cm · 5 km" vs "135 lb · 5′9″ · 3 mi") and a check-circle that fades in on the selected one (selected tile gets an ember outline). Default selection: kg.
   - 4 Body (STEP 4): title "A few numbers", why "They feed the calculators. You can change them any time in Settings." Hero: a line-art human body silhouette (male or female art swaps with a fade/scale when sex changes) coloured with the accent. Control: one grouped card with four rows: SEX (segmented "Male" / "Female"), AGE (value + chevron, taps open a ruler picker 10 to 90 step 1), HEIGHT (ruler picker; metric 100 to 250 cm step 1; imperial uses feet/inches 40 to 96 in), WEIGHT (ruler; metric 30 to 250 kg step 0.5, imperial 66 to 550 lb step 1). Defaults: male, 28, 175 cm, 75 kg.
   - 5 Goal (STEP 5): title "How often do you train?", why "Sets your weekly goal ring. Be honest, not ambitious." Hero: a ring split into 7 arc segments that light up one by one up to the chosen count, with the number in the centre and the caption "SESSIONS A WEEK" (pluralised: "1 session a week" with the number stripped). Control: a pill-shaped container with seven numbered circles 1 to 7; tapping n sets the goal to n and lights circles 1..n. Default 4. (The profile sheet later allows up to 14 via stepper.)
   - 6 Place (STEP 6): title "Where do you train?", why "Pick every place you train. We'll only suggest what you can do in each one." Hero: three small rounded squares (barbell, house, tree icons for Gym, Home, Outdoors) that light ember when selected, and a rolling number underneath with caption "EXERCISES YOU CAN DO" (total library size when nothing picked, otherwise the count of exercises that fit the union of picked places' gear, bodyweight always included). Control: a grouped card of three rows (Gym, Home, Outdoors), each with icon, name, and "{n} exercises" (the count for that preset), and a check-circle when on. Selecting a row reveals a section below it, "WHAT DO YOU HAVE THERE?" (prefixed with the place name when more than one place is selected), a wrap of pill chips for equipment: Dumbbell, Barbell, Machine, Cable, Band, Kettlebell, Rings, Weighted (Bodyweight is implicit and hidden). Chips toggle the gear for that place. Preset starting gear: Gym = every equipment type; Home = Bodyweight, Dumbbell, Kettlebell, Band, Weighted; Outdoors = Bodyweight, Band. Selecting nothing is allowed.
   - 7 Speed (only on slow devices, STEP 7 of 7): title "Make it run smooth", why "Your phone seems to be working hard. Turn these off and everything will flow better: try them and watch the preview." Two toggle rows in a "speed panel": "Blur effects" / "Frosted glass behind sheets and bars" and "Animations" / "Screens and sheets that slide in", footer "You can change it anytime in Settings › General › Performance." This page appears only if the device is flagged low-end (a device check, or a frame-timing probe of the first 45 frames where over 25% of frames exceed 24 ms). Total steps shown becomes 7 instead of 6.
4. States: no empty/populated distinction; it always starts blank. Back arrow hidden on page 0. Keyboard is dismissed on every page change and before finishing.
5. Interactions: swipe or NEXT/back arrow to move (340 ms ease-out slide); Skip jumps straight to finishing without validation; tapping a value row opens a ruler sheet; unit tiles, goal circles, place rows and equipment chips toggle immediately with animation; name field submit moves forward.
6. Business rules and what it creates (finish routine):
   - If a name was typed, it is trimmed and saved to the profile (otherwise the default placeholder name stays). Sex, age, height, weight, unit and goal were written live as the user changed them (so Skip keeps defaults: male, 28, 175 cm, 75 kg, goal 4, kg, activity factor 1.55).
   - For each selected place preset in the order Gym, Home, Outdoors, a "place" is created with the preset's localised name and the chosen gear plus Bodyweight. The first created one becomes the active place (the exercise library then hides exercises that need gear not available there; custom exercises always show).
   - If the slow-device page was shown: performance level is set to "balanced" if blur stayed on, otherwise "lite"; blur flag and "calm motion" are set accordingly (calm motion = animations toggled off); the "asked about low-end" flag is stored so it never asks again.
   - Finally the onboarded flag is set, the first award ("First step" medal) is granted, and state is persisted immediately.
   - Changing the body numbers also re-seeds every calculator in Tools (calories, BMI, body fat, DOTS, FFMI, protein, water) with the profile values.
   - No routines or plan are created during onboarding; the home screen starts empty.

---

## 2. Profile (tab)

1. Name, file, screenshots: Profile, `lib/screens/profile_screen.dart`; `docs/screenshots/mock/12-profile.png` (and `docs/screenshots/12-profile.png`). The edit sheet (`showProfileSheet`) lives in settings_screen.dart and has no screenshot.
2. Purpose: the user's identity page and trophy case. Entry: bottom nav, rightmost tab (user icon in a round highlight). Exits: gear icon (Settings), Edit profile pill (profile sheet), "See all" on each section, pull-down gesture to the monthly recap.
3. Layout top to bottom (single scroll, a pinned collapsing header):
   - Header (cover): full-width banner image (the user's cover photo, tap to change it; if none, a plain dark gradient), fading to the page colour at the bottom. A round gear icon (white on translucent dark) top-right opens Settings. Bottom-left, overlapping: round avatar photo (circle with border; initials or user icon if none). Bottom-right of the header: a small pill "Edit profile" with a pencil icon. A thin grabber bar sits centred at the bottom of the header (hint that the page can be pulled down).
   - Under the header: display name (24 px extra-bold) with an optional verified-style seal icon coloured by the chosen badge (gold, blue or green), then "@username" in grey (handle is the typed username or the lower-cased name stripped to letters and digits).
   - On scroll the header collapses to a compact bar: small avatar, name (15.5 px) and badge.
   - A horizontally scrolling row of stat pills: barbell + "{n} Workouts" (total sessions logged), timer + total time trained (e.g. "2 days"), trend-up + total weight lifted (e.g. "390 t"), medal + level (e.g. "Lv. n", only when gamification is on), scales + current body weight in the display unit.
   - Section "Medals" (only if "Medals and levels" is on in Settings): a raised card holding a shelf of medals (about 4 visible, 54 px each, with a coloured dot on new ones), caption "Medals {count}" and a "See all" button that opens the awards screen. Screenshot shows "First step", "First workout", "First routine", "First record", count 13.
   - Section "PHOTOS {n}" (snapshots): a fan of up to 4 stacked tilted photo cards (newest first; the screenshot shows 3 plus an empty ghost frame). Empty state is a single "Add a photo" button with a camera icon. "See all" opens the photo timeline (moments). Adding: opens a photo-source sheet (camera or gallery); gallery allows adding several.
   - Section "Gym pass" (only if the Gym pass switch is on): a card with count when more than 1 pass; body is either the empty dashed card ("Add pass" / "Keep your gym's code here and get in without the card") or a swipeable carousel of the saved passes (QR/barcode shown). "See all" opens the Gym pass screen (section 9).
   - Section "History {sessions}": a year summary card: three stat columns, "{n} WORKOUTS", lifted weight (value + unit), "{n}/12" labelled MONTHS; below, a 12-bar mini chart (one bar per month Jan to Dec of this year, month initials under it; tapping a month with workouts jumps to the History screen filtered to that month) and a line "Best month · {Month}" when there is data. "See all" opens History (only if at least one session).
   - Bottom padding leaves room for the floating bottom nav.
4. States: new user shows 0 workouts, empty photo and pass prompts, no best month line; medals card still shows locked/first medals. Gamification off removes the medals section and the level pill. Pass switch off removes the pass section. Desktop widths lay the sections out in a grid; ignore for phone.
5. Interactions:
   - Tap the cover opens photo picker for the banner (max 1600 x 900).
   - Pull down hard on the profile (when scrolled to top): the content slides down, the user's name tiles faintly in the background, and a "traveller" chip following the finger reads "Pull for your {Month} recap" and flips to "Release" when armed; releasing past the threshold opens the monthly Recap screen for the most recent month (see recap_screen, out of scope).
   - "Edit profile" opens the Edit Profile sheet (section 3.1). Gear opens Settings.
6. Business rules: Level and medals come from the awards engine (13 medals in the screenshot; first medal "First step" is granted the moment onboarding finishes). "Total time trained" and "lifted" are formatted with span helpers (minutes/hours/days; kg/t). Year chart counts sessions per calendar month of the current year; "months trained" = months with at least one session.

### 2.1 Edit profile sheet (`showProfileSheet`, in settings_screen.dart)

1. No screenshot. Entry: Profile > "Edit profile". Exit: "DONE".
2. Layout: a tall bottom sheet. Top: banner preview with the avatar overlapping, tap banner or avatar to change; small "Remove photo" and "Remove cover" chips appear when a photo/cover exists. Title "Your profile", subtitle "Autofills the calculators". Group card 1: NAME text field (saves live), Username field with a leading "@" (hint is the generated handle; only letters, digits, underscore and dot are kept), "Badge" row with three dots (gold, blue, green; the selected one is larger and opaque; tapping the selected dot clears the badge). Group card 2: SEX segmented Male/Female; AGE stepper (minus/plus by 1, tap value for a ruler), HEIGHT stepper (1 cm or 1 in-step; ruler), WEIGHT stepper (0.5 kg or 1 lb), WEEKLY GOAL stepper "{n}×" (1 to 14). Then ACTIVITY label with four pills: Sedentary (x1.2), Light (x1.375), Moderate (x1.55, default), Active (x1.725). "DONE" primary button.
3. Rules and clamps: age 10 to 90, height 100 to 250 cm, weight 30 to 250 kg, weekly goal 1 to 14. The activity factor feeds the TDEE/calorie calculator. Any change re-seeds the calculators from the profile. Age is stored as birth year so it ages on its own.

---

## 3. Settings

Entry points: Profile gear icon; Home may also have a shortcut. Route name `preferences`; each category is its own sub-route `preferences/{id}`; "About" is a separate About screen. Back chevron on the home page returns to the profile/previous.

### 3.1 Settings home (category list)

1. File: `settings_screen.dart` (`_SettingsHome`); screenshot `docs/screenshots/mock/08-settings.png` (also `08-settings.png`).
2. Layout: back circle, big title "Settings", a rounded search field with a magnifier, placeholder "Search settings or ask". Below, three groups, each with a small uppercase heading, containing full-width rounded rows (icon in a circle, label, chevron):
   - "YOUR APP": General, Training, Reminders & alarm.
   - "HOME AND EXTRAS": Home, (Widgets: only on mobile, not shown in the screenshot), Beta.
   - "DATA AND HELP": Data & backup, Support, About GymMane.
3. Search behaviour: typing (or just focusing the field) swaps the list for results. Results are (a) every settings row whose label or category title contains the typed text (accent-insensitive), each shown with the category name and icon; tapping jumps to that category and flashes/highlights the matching row; (b) help questions matching all typed words (see section 14). With an empty query but the field focused, the "Common questions" list is shown (superset, rep range, rest day, lb for one exercise, rest per exercise, import, move to new phone, Home order, custom exercise, steps, slow phone). "Nothing matches that. Try another word" appears for no hits.
4. Desktop: two panes (400 px list at left, selected category content at right). Phone: drill-down.
5. Every sub-page is a "SheetPage": eyebrow "SETTINGS", the category title, back button, then rise-in cards. Defaults below are the factory values.

### 3.2 General

Card of rows (label, control, hint where given):
- Theme: choice sheet, "Auto" (follows phone), "Dark" (default), "AMOLED black", "Light". Hint under the picker: "Follows your phone".
- Language: row shows current language name, tap opens a language sheet (about 20+ languages; default is the device language, falls back to English).
- Units: segmented kg / lb (default kg). lb also switches distance to miles and default length unit to inches.
- Body measurements: segmented cm / in (default follows Units).
- Week starts on: choice of Monday (default), Saturday, Sunday. Affects the week strip, weekly goal, streak weeks and calendars.
- Streak by weekly goal: switch (default off). See streak rules below.
- Activity calendar: choice "12 weeks" (default) or "12 months"; hint "12 months shows the whole year. Swipe it sideways to go back, all the way to your first workout."
- Days and months on the activity map: switch (default on).
- Background: row shows current name (Dots default, None, Grid, Your photo); opens a sheet: four pattern tiles, a "HOW DARK" segmented control (Soft 0.4, Medium 0.55 default, Strong 0.72), a "Choose a photo" / "Change photo" button and "Remove photo" link, hint "It sits behind everything, dimmed so the app stays readable.", "DONE".
- App icon (Android only): row with a small icon preview; sheet with Colours (Light, Sand, Graphite, Sage, Night) and Designs (Material, Medal, Glass, Stopwatch, Marble, Original), note "Your home screen may take a few seconds to show the change."
- Performance: row shows current level (Saver / Balanced / Maximum / Custom). Sheet: three level cards ("Saver": no blur and calmer motion; "Balanced": blur and animations without draining the battery; "Maximum": finer blur everywhere), then "Fine-tuning" switches: Blur effects, Fine blur (only when blur on), Screen at {hz} Hz (only on high-refresh phones), Reduce motion, Compatible graphics (restarts the app after a confirm "Restart GymMane?"). Default level balanced, high refresh on.
- Text size: choice Small, Normal (default), Large; hint "On top of your phone's text size".
- Features with AI: switch (default on) that hides/shows AI-assisted features (e.g. nutrition AI paste flows).
- Below the card, a live "Look showcase" preview that demonstrates theme/background changes.

Streak rules (used by Home and Profile):
- A "trained day" is any day with at least one logged session or a manual check-in ("I trained, just didn't log it").
- Default mode (streak by planned days): count consecutive trained days back from today (if today is not trained yet, start from yesterday). A day without training breaks the streak unless it is a rest day: a day marked off (Illness, Travel, Injury, Rest), or, when a weekly plan exists and no rotation is active, a weekday not in the plan. With a rotating plan, up to 2 consecutive untrained days are tolerated.
- Streak by weekly goal mode: the streak counts trained days over consecutive weeks; a past week breaks it only if its trained days are below the weekly goal minus the days marked off that week (min 0); the first (oldest) week is exempt; the current week always counts.
- Weekly goal = profile value 1 to 14 (default 4; 0 or less is treated as 4). Weekly progress = trained days this week (sessions or check-ins) divided by goal, capped 100%.

### 3.3 Training

Group "REST" (subheading):
- Rest timer: stepper in 15 s steps, default 90 s (0 = "Off", max 600 s); tap the value for a ruler (0 to 600, 5 s step). Hint "Between sets, unless the exercise has its own". Exercises can override (setting per exercise, 15 to 600 s; cardio defaults to 0).
- Rest-pause and cluster rest: stepper 5 s steps, default 20 s (0 = Off, max 180), hint "Before rest-pause or cluster sets".
- Rest between exercises: default Off (0); plus from Off jumps to the current rest value; steps of 15, max 900; hint "After the last set, before the next exercise".
- Rest between sides: default Off; plus from Off jumps to 15 s; steps of 5, max 300; hint "Per-side exercises: the first ✓ ends one side".

Group "WHILE YOU TRAIN":
- Log effort per set: choice Off (default), RPE, RIR; hint explains RPE 10 means nothing left, 8 means two reps spare, RIR counts reps left; when a set has effort, estimated 1RM uses the RPE chart.
- Weight step: choice of the +/- button increment; kg options 0.5, 1, 1.25, 2, 2.5 (default), 5; lb options 1, 2.5, 5 (default), 10. Hint "What the − and + buttons add".
- Auto progression: Off (default), Add weight, Add reps. Hint: when starting a workout the next step is pre-filled for each exercise; with Add reps one rep per set is added up to 12, then weight goes up and reps restart at 8; each exercise can still be tuned on its own page.
- Deload week: Never (default), Every 4/5/6/8 weeks. Hint: an easier week every few weeks, half the sets and 10% less weight, not counted for progression. Row subtitle shows "Deload week" when this is the week, otherwise "Next week" / "In {n} weeks" / "This week". Setting it anchors the cycle at today's week (Monday-based).
- Move on automatically: switch, default on ("Moves on after the last set").
- Chain timed sets: switch, default off ("After the rest, the next timed set starts on its own").
- Countdown before starting: switch, default on ("3, 2, 1 before the first set").
- Keep the screen on while training: switch, default on.
- Sleep and energy: switch, default on ("Ask when you finish a workout" = post-workout check-in of sleep and energy).
- Tune sets per muscle: switch, default on ("After a routine, rate each muscle and the sets adjust").
- Workout voice (Beta tag): switch, default off. Turning it on opens a "How the voice works" sheet (tells rest time and what is next when a set is ticked, counts 3-2-1 at end of rest, uses the phone voice over music, "Try the voice" button).
- NFC sticker (only if the phone has NFC): row "On/Off"; sheet "One sticker for every day of the week" (opens today's workout; says rest day on rest days; write once; "Write a sticker" with NTAG213/215/216; "Use the sticker" switch).
- Quick Settings tiles (Android only): sheet with "Today's workout" and "Gym pass" tile add buttons.

Group "ROUTINES":
- Small body map on routines (default on, "Muscles each routine works").
- Several routines a day (default off, "More than one routine on the same weekday").
- Suggest the next step (default on, "Suggests the harder version").

Group "How it looks":
- Workout layout: Cards (default; one exercise at a time) or List (whole workout on one screen, set by set).
- Exercise demo while training: Large (default), Small, Hidden.
- Demo animation (only if demo is not hidden): Loop (default) or 10 seconds (plays about 10 s then stops on start pose; tap to replay).
- Link row "My places" opens the Places screen (section 7).

### 3.4 Reminders & alarm

- Training reminder (hidden on web): row shows the time or "Off" (default none). Tap opens a sheet:
  - Title "Training reminder".
  - Segmented "Fixed time" / "Smart".
  - Fixed: an "Exact time" button (opens the system time picker) plus an hour stepper and minute stepper (hour +/-1, minute +/-15), a readout of the formatted clock, and the hint "A nudge at this time, only on the days your routine is planned." Default time 19:00.
  - Smart: shows the learned habit text (the usual start time in 15-minute buckets, ember coloured) or "Log a few more sessions and it will learn your days." Hint "It uses the days and the time you actually train, and stays quiet on a day you already trained." Rule: usual weekdays are those with at least 60% of the busiest weekday's session count (needs a weekday with 2+ sessions; max 6 days); usual time is the median start time of recent sessions rounded down to 15 minutes (needs 3+ sessions).
  - "Haven't trained yet? Remind me again": segmented No (default), +1 h, +2 h, +3 h. Hint "Just once, and only if you haven't logged a workout that day." (not scheduled if it would pass midnight).
  - "SAVE" (also asks for the notification/exact-alarm permission) and an "Never" text link that turns the reminder off.
  - Scheduling rules: notifications are scheduled for up to the next 28 days (max 14 slots); skipped on days not in the weekly plan (all days if rotating or smart has no habit), skipped on days marked off or rotation rest days; if you already trained today, today is skipped; notification copy "Time to train" / "Your routine is waiting."; follow-up "There's still time to train today."
- Notification sounds (Android): row shows Normal or Custom; sheet to pick per group (Workouts; Food, supplements and fasting; Photos and measurements) among Normal, Silent, From phone (opens system sounds, "Another file…").
- Alarm sound (not web): row shows the file name or "Default"; sheet: play current, choose a sound (own file up to 15 s; errors "That sound is longer than 15 seconds"), reset to default.
- When rest ends: choice "Always ring" (alarm volume even on silent), "Follow silent mode" (default; notification volume, vibrates when muted), "Vibrate only".
- Light at the end of rest: switch, default off (screen edges glow when rest is over).
- Notice sound: switch, default on (soft chime with each in-app toast).
- A warning banner (tap to open system settings) appears when notification permission is denied: "Notifications are off" / "The rest alarm won't go off with the screen locked" / "TURN ON".
- Other reminders configured elsewhere: measurement reminder (Measurements screen), progress-photo reminder (photos), supplement reminders (Nutrition).
- Below, an "Alerts showcase" preview.

### 3.5 Home

- Home cards panel: a reorderable list titled "Home cards" with the hint "What you switch on shows up in Home" and "Hold and drag to change the order of Home." Sections (kHomeBlocks): Week checks (weekday strip), Steps, This week (stats), Routines, Activity (heatmap), Suggested (recommended), Shortcuts (folders), Nutrition, Recovery, Routes. Each has a switch (steps asks for Health Connect permission), and some have extra toggles ("Today's focus", "Recommended on home", "Routines on home", "This week on home").
- Health data (only if steps/Health Connect is available): row with a count of enabled health cards.
- Medals and levels: switch, default on.
- Gym pass: switch, default on ("Your gym card in your profile").
- Below, a "Home extras showcase" preview.

### 3.6 Widgets (mobile only)

- Link rows with hints: "Add activity widget" (Your map of trained days), "Add stats widget" (Streak, volume and sessions this week), "Add muscle map widget" (The muscles you have worked), "Today done or not" (At a glance: did you train today?), "Add week widget" (Your week's plan, day by day), and on Android "Add sets per muscle widget" (Your sets this week for each muscle, as a list). Tapping asks the launcher to pin the widget (or says "Add it from your launcher's widget menu").
- Android only: "See-through background" switch (default off; lets the wallpaper show through; on Samsung One UI 7+ it shows blurred) with an "Opacity" slider (default 35%) once on.
- "Widget showcase" preview below.

### 3.7 Beta

Three switches with a BETA tag: Nutrition (default off; "Meals, water and supplements"), Routes (default on; "Runs, rides and hikes from GPX or FIT files"), Recovery (default off; "Sauna, cold and breathing, kept apart from your lifting"). Below: an "ABOUT NUTRITION" explainer with four icon rows ("Part of your training", "No scanning, ever", "Everything on your phone: more than 500 foods with photos", "Still in beta") and a "Suggest an idea" link to the GitHub issues page.

### 3.8 Data & backup

- On web with a connected server, a Server card appears first.
- "Import from another app" card: opens a sheet "Which apps it reads": Hevy (workout_data.csv), Strong (strong.csv), Lyfta (LyftaExport.csv), Liftosaur, JEFIT, StrongLifts (.csv), FitNotes (.fitnotes), openGym (.json/.zip), Garmin (.fit/.zip), GPX (OpenTracks, Strava, Komoot; only if Routes on), any CSV with date, exercise, reps and weight; buttons "Choose file", "Paste a workout from Hevy", link "Need another app? Ask for it". If the file does not state units it asks "Which unit is that file in?" (kg/lb). Result toasts: "Imported {n} sessions", "Imported {n} weigh-ins", "Nothing new to import".
- Link group (rows with icons): Import a route (only if Routes on), Export workouts (CSV) (toast "Nothing to export yet: log a session first" if empty; file gymmane-workouts-{date}.csv), Report (opens report sheet), Export backup (ZIP) (file gymmane-backup-{date}.zip via share sheet), Import backup (confirm "This replaces your current data, media included", then picks a .zip or older .json; result "Backup imported" or "Couldn't read that backup"), Auto backup (where supported), Wear OS watch (where available), Export to Strava (beta), then two danger rows: "Delete workouts only" and "Delete all my data".
- Report sheet: choose range (7D, 30D, 90D, 1Y, or choose dates; detailed reports capped at N days) and kind (Summary, Training "for your coach", Nutrition "for your nutritionist", Everything), then Share PDF, Export CSV (pick which CSVs) or Copy as Markdown.
- Auto backup sheet: mode Off (default), After each workout, Once a day, Once a week, When you leave the app; "Choose folder" (a folder on the phone to share with Nextcloud/Syncthing); "Copies to keep"; "Sync now" (merges changes from other devices, never deletes); status "Last backup {when}".
- Delete workouts only: confirm "Delete {n} workouts?" body "Your history, records and medals go. Routines, exercises, photos, measurements, nutrition and settings stay. Export a backup first..." confirm "Delete workouts"; toast "Workouts deleted".
- Delete all my data: confirm "Delete everything?" body "Sessions, records, routines, notes and profile. This cannot be undone..." confirm "Delete everything"; toast "All data deleted"; app returns to onboarding.

### 3.9 Support

Four link rows with hints: Report a bug (on GitHub), Request a feature, Star on GitHub, Buy me a coffee (Ko-fi). Then a centred illustration (cat), title "Thanks for being here" with a heart, and body "GymMane is free and always will be, with no ads and nothing hidden." plus the coffee/star ask.

### 3.10 About GymMane

See section 13.

---

## 4. Measurements (body measures)

1. File `lib/screens/measures_screen.dart`; screenshot: none for this screen (`11-body.png` shows the Progress "Body" tab, which links here).
2. Purpose: log circumferences, body fat and blood pressure over time. Entry: from the Progress/Body area (route `measures`). Exit: back.
3. Layout: header "MEASUREMENTS" with subtitle "{n} readings" ("Nothing logged" when zero); intro "Neck to calf: watch your body change, not just the bar."; a reminder block; a list of measurement rows (built-in then custom); a final "New measurement" button.
   - Reminder block (label "REMIND ME · DAYS" in the code, shown as "Remind me to measure · days"): a segmented row of "Never" (default), 7, 14, 30 and "Custom" (opens a number prompt, default suggestion 21; range 1 to 365). When set, a status line shows "In {n} days", "Tomorrow", "Today" or "Time to measure" (accent coloured when due). Due date = last measurement day + interval; a local notification is scheduled for it.
   - Built-in measurement keys in order: Neck, Shoulders, Chest, Arm, Forearm, Waist, Abdomen, Hips, Thigh, Calf, Body fat (%), Blood pressure (mmHg). Arm, Forearm, Thigh, Calf can be logged "each side".
   - Each row card: small uppercase name, the latest value in 26 px with its unit (cm or in, % or mmHg), a delta chip versus the previous reading (up/down arrow with the difference, coloured), and a mini sparkline when there are 2+ readings. No data shows "Not logged yet".
4. Tap a row: bottom sheet "measure sheet":
   - Title is the measure name; a keyboard icon allows typing the value; custom measures also get a pencil to rename.
   - For limb measures a segmented "One value" / "Each side" switch (choice is remembered per measure); each side shows two tiles (Left, Right) and you pick which one the ruler edits.
   - A big rolling number with the unit, a horizontal ruler to dial the value, and a note field "Note (optional)". Body fat uses 0.5 % steps (range 3 to 60, default 20); length uses 0.5 cm (or 0.25 in) steps with per-measure ranges and starting points (neck 15 to 80, default 38; shoulders 25 to 200, 115; chest 40 to 200, 100; arm 10 to 80, 34; forearm 10 to 60, 28; waist 30 to 200, 84; abdomen 30 to 200, 88; hips 40 to 200, 98; thigh 20 to 120, 56; calf 15 to 80, 38 cm). Typed values are capped at 400 cm / 100 %.
   - Blood pressure shows three tiles: Systolic (60 to 250, default 120), Diastolic (30 to 160, default 80), and an optional "+ Pulse" (30 to 220, default 70).
   - "SAVE" button; below, "HISTORY" list (date and time, value, note, delete button per entry).
   - Custom measures also show "Delete this measurement" (confirm "Delete {name}? Every value you logged for it goes too.").
5. "New measurement" sheet: title "New measurement", subtitle "Anything you want to follow: wrist, resting pulse, body water…", name field (hint "Wrist, resting pulse…", max 40), two kind cards "Length" (in cm or inches, like the rest) and "Other" (with your own unit), and for Other a unit field (hint "mm, bpm, kg…", max 8). "SAVE" then opens its value sheet. Custom "other" measures are free numbers from 0 to 100 (typed up to 99999).

---

## 5. Notes (Journal)

1. Files `lib/screens/notes_screen.dart`, `note_edit_screen.dart`, widgets `note_kit.dart`, `note_folder.dart`; screenshot `docs/screenshots/mock/09-notes.png`.
2. Purpose: free-form journal of cues, plans, wins and niggles, optionally tied to an exercise, with photos/videos and links. Entry: from Home/Progress/exercise pages (also scoped from an exercise's page). Exit: back chevron.
3. Layout of the notes list (screenshot): header "JOURNAL" (or the exercise name uppercased when scoped to one exercise; or the folder name inside a folder) with subtitle "{n} notes" (monthly count "{n} notes this month" in calendar mode); right-side actions: a white round "+" (label "ADD NOTE") and a round calendar icon (toggles Calendar vs All notes view; when a folder is open it becomes a "more options" menu). Under it a dashed "New folder +" bar (visible when no folders exist; otherwise a horizontal strip of folder cards, each showing the latest note title, the note count and last date, plus a "New folder" tile). Then filter chips "All", "Note {n}", "Win {n}", "Niggle {n}" (and Plan) with counts. Then notes grouped by day: a day heading (e.g. "TODAY" / "NOV 15" in bold caps) with the full date in grey and a hairline rule; below each, note cards.
   - Note card: dog-eared corner (a folded corner at top-right tinted by kind), a faint kind-coloured gradient, small exercise thumbnail (line art) when linked, the kind label with icon (WIN green with check, NOTE blue with pencil, NIGGLE red with warning, PLAN with a plan icon), the exercise name in grey, a pin icon if "Show during workouts" is on, title (first line of the text, 16 px bold), body preview (rest of the text, grey), photo strip thumbnails, link chips, and the date.
   - Calendar mode: a month calendar with prev/next month arrows and kind-coloured dots on days that have notes; tapping a day selects it and lists that day's notes under the grid with "Note on this day" button; long press or double-tap opens a day sheet. Empty day text: "Nothing written on this day". Desktop shows calendar left, notes right.
4. States: empty ("Nothing written down yet" / "Cues, plans for next time, how a session felt. With photos or video if you want."), scoped-exercise empty ("No notes on this exercise yet."), populated.
5. Interactions: tap a card opens a viewer sheet (full text, photos, links, edit button). "+" opens the editor pre-filled with the scoped exercise, today (or selected calendar day) and folder. Folder card tap opens the folder; its "..." menu offers Edit folder (name and colour) and Delete (confirm "Delete the folder?" "Notes are kept: they just leave the folder.").
6. Business rules: note kinds (Note, Plan, Win, Niggle); notes sort by note date then creation time; a note's title is its first line; pinned notes (only available when an exercise is chosen) are shown inside the workout screen for that exercise every time.

### 5.1 Note editor (`note_edit_screen.dart`)
Header "New note" or "Edit note" with back button and (when editing) a Delete icon (confirm "Delete note" "The note and anything attached to it go for good."). Sections: TYPE (four-kind picker), NOTE (multi-line text, 4 to 10 lines, max 3000 chars with counter, placeholder "Cues, setup, how it felt…"), then rows: DATE (date picker, default today), EXERCISE (opens a searchable exercise picker sheet, "No exercise" is the default and general option), folder row ("Folder": "No folder" or a folder), and, when an exercise is set, a switch "Show during workouts". PHOTOS & VIDEO: grid of attachments (tap to view fullscreen, remove via "Remove attachment") plus an "Attach" tile. LINKS: list of links (name + web address, validated: no spaces, must be http/https; invalid shows "That address doesn't look right") with "Add link". "SAVE" is enabled only when the text is not blank. Unsaved new media is deleted if you leave without saving.

---

## 7. Places (My places)

1. File `lib/screens/places_screen.dart`; state `places_state.dart`; screenshot `docs/screenshots/mock/10-places.png`.
2. Purpose: describe the kit available at each location so the exercise library and suggestions only show what is doable, and to store the real plate and dumbbell inventory for loading maths. Entry: Settings > Training > "My places" link row (also reachable from the library place filter). Exit: back to settings.
3. Layout (screenshot): header "MY PLACES" with subtitle "Training at {name}" (or "Anywhere" if none is active); intro "Say what you have in each place and the library only shows what you can actually do there."; one card per place; a "New place" button at the bottom.
   - Place card: a round selector at left (filled with a check when active, empty ring otherwise), the place name (17 px bold), subline "You're here · {n} exercises here" or "{n} exercises here · tap to train here", a pencil (rename) and a trash (delete) icon. Active card has a bright outline. Below: label "WHAT IS THERE" and a wrap of equipment chips (toggle pills with a plus or check): Barbell, Dumbbell, Cable, Machine, Bodyweight (always on, locked), Weighted, Band, Kettlebell, Rings, Other. If Barbell is on, a row "Plates and bar" with value "Everything available" or "{n} sizes"; if Dumbbell is on, a row "Dumbbells" with "Everything available" or "{n} sizes".
   - Empty state: card "Train wherever you are" / "A place is a list of the kit you have there. Pick one to start and edit it later." with three quick buttons Gym, Home, Outdoors that create the preset (with its gear) and make it active.
4. Interactions: tap card or selector makes it the active place (tap the active one again to go back to "anywhere", i.e. no filter); "New place" prompts for a name (hint "Home, gym, the park…") and makes it active; pencil renames; trash confirms "Delete place" "Only the place goes. Your exercises and sessions stay."; gear chips toggle immediately; "Plates and bar" sheet: BAR WEIGHT stepper (changes by the plate step; clamped 1 to 60 kg), then PAIRS per plate size with steppers (plate sizes kg: 25, 20, 15, 10, 5, 2.5, 1.25; lb: 45, 35, 25, 10, 5, 2.5; pairs clamp 1 to 20; 0 removes the size), an "Everything available" link that clears the stock; "Dumbbells" sheet: chips of available sizes (kg: 1, 2, 2.5, 3, 4, 5, 6, 7, 7.5, 8, 9, 10, 12, 12.5, 14, 15, 16, 17.5, 18, 20, 22, 22.5, 24, 25, 26, 27.5, 28, 30, 32, 32.5, 34, 35, 36, 37.5, 40, 42.5, 45, 47.5, 50; lb: 5, 8, 10, 12, 15, 20 up to 100) plus "Another weight" (number prompt), hint "The weight of one dumbbell. Progression and the + and − buttons will only land on these here.", and "Everything available" to clear.
5. Business rules: exercises show in a place if their equipment is in the place's gear (Bodyweight always) or they are user-made custom exercises; when an exercise does not fit, the app can offer up to N alternatives with the same primary muscle (favourites first, then bodyweight, then the rest). An empty plate stock means "everything"; with stock, plate maths only uses owned pairs. The plate calculator uses the active place's bar weight if set.

---

## 9. Gym pass

1. File `lib/screens/gym_pass_screen.dart`, widget `gym_pass_card.dart`, `lib/models/gym_pass.dart`; no screenshot in the repo.
2. Purpose: store the gym membership barcode/QR to show at the door. Entry: Profile "Gym pass" section ("See all" or tapping the carousel), or the Quick Settings tile / NFC. Exit: back.
3. Screen layout: SheetPage with eyebrow "PROFILE", title "Gym pass", a top-right "Add pass" button. Each pass is a card with the format label in small caps ("QR", "Code 128", "EAN-13", "Code 39", "Photo"…), the rendered code on a light panel, the gym name and member name ("Member": defaults to the profile name), a "..." menu. Footer note with a lock icon: "Stays on your phone only. Nothing is uploaded." Empty state: dashed card with QR icon "Add pass" / "Keep your gym's code here and get in without the card".
4. Show view (tap a pass): a full-screen high-contrast view (brightness is raised and screen kept awake) with the gym name (22 px), member name, the large code and the hint "Hold it to the reader. Brightness goes up on its own." Tap anywhere to close. Using a pass remembers it as the "last used" so it is the first card next time; multiple passes show a dot pager.
5. Add pass sheet (title "Add pass", subtitle "Stays on your phone only..."): four options with icon, title, hint: "Take a photo of the code" (With your phone's camera), "From a photo or screenshot" (For example, a screenshot from your gym's app), "Type the number" (For barcodes: the number printed under it), "Save a picture of the code" (For codes the app can't read: it shows your photo at full brightness; then crops with "Crop the code" / "Drag the corners so only the code is inside"). Scanning shows "Reading the code…"; failure toast "No QR code in that picture. Try a sharper one or type the number." with an action "Save the photo".
6. Editor sheet fields: "Gym name" (default "My gym"), "Code" (numeric styling for barcodes), "Code type" chips (QR, Code 128, EAN-13, Code 39; other formats like EAN-8, UPC-A, ITF, DataMatrix, PDF417, Aztec are recognised from scans; Photo for pictures), a colour picker (dot swatches, default cycles by pass count) and, when editing, a switch "Use for the Quick Settings tile" (qsPassUse). "SAVE" is enabled only if the number is valid for the type ("That number doesn't fit this code type" otherwise).
7. Menu on each card: Show at the door, Edit pass, Move up, Move down (when applicable), Delete (instant with an "Undo" toast "Pass deleted"). 

---

## 10. Tools (calculators)

### 10.1 Tools list (`tools_screen.dart`)
1. File `lib/screens/tools_screen.dart`; art `widgets/tool_art.dart`; no screenshot. Entry: Home shortcut / Progress / Library menu (route `tools`). Header "TOOLS", subtitle "12 calculators for your training" (the About page says 10 calculators; the list actually has 12 entries). Phone: 2-column grid of cards; each card has a small line-art illustration, name (14.5 px) and one-line description. Desktop: grouped list (Strength, Body, Nutrition) with a detail pane on the right.
2. Tools in list order (id, name, description): 1RM "Estimated one-rep max"; BMI "Body mass index"; Calories "Calories & macros"; Body Fat "Body fat percentage"; FFMI "How much muscle for your height"; Plates "Barbell plate calculator"; Warm-up "Ramp-up sets"; RPE load "Weight for the effort you want"; Strength level "Your strength for your bodyweight" (DOTS); Wilks "The classic powerlifting score"; Protein "How much protein a day"; Water "How much to drink a day". Tapping a card opens the detail screen (route `tools-detail`).

### 10.2 Tool detail (`tool_detail_screen.dart`)
Common layout: header with the tool title and back; a RESULT card (small caps "RESULT", result in 40 px extra-bold, a grey hint line under it); then the input card, a list of rows "LABEL ... stepper". All steppers: minus, value, plus; tap the value to type a number; the +/- change by a fixed step. Inputs persist while the app runs (they are re-seeded from the profile when the profile changes) and are not saved as history. Weight steppers move by the user's weight step setting (or 0.5 kg / 1 lb for body weights). "bump" values are clamped as given.

1. 1RM calculator (title "1RM Calculator"; hint "Estimated 1-rep max (Epley formula)"):
   - Inputs: WEIGHT LIFTED (default 100 kg; min 0), REPS PERFORMED (default 5; 1 to 20), PERCENTAGE (default 75; 30 to 100).
   - Output: estimated 1RM = weight x (1 + reps / 30), rounded to 0.1, shown with unit. Extra card "{pct} of your max": the load at that percentage, rounded to the nearest loadable weight (with the default bar and plates) or to 2.5 kg / 5 lb if at or below the bar, with a mini plates-per-side summary; tapping opens the plate sheet for that weight.
2. BMI (hint category word):
   - Inputs: HEIGHT (default 175 cm; 100 to 250), WEIGHT (default 75 kg; 30 to 250).
   - Output: weight(kg) / height(m)^2 rounded to 0.1, and category: under 18.5 "Underweight", under 25 "Normal", under 30 "Overweight", else "Obese".
3. Calories & macros (title "Calories & Macros"; hint "Estimated daily maintenance"):
   - Inputs: SEX segmented, AGE (default 28; 10 to 90), HEIGHT, WEIGHT, ACTIVITY LEVEL pills Sedentary 1.2, Light 1.375, Moderate 1.55 (default), Active 1.725.
   - Output: Mifflin-St Jeor BMR (10 x kg + 6.25 x cm - 5 x age, plus 5 for male or minus 161 for female) multiplied by the activity factor, rounded, shown as "{n} kcal". A three-card macro row splits it 30% protein (4 kcal/g), 40% carbs (4 kcal/g), 30% fat (9 kcal/g), shown in grams under PROTEIN, CARBS, FAT.
4. Body fat % (hint "US Navy method estimate"):
   - Inputs: SEX, HEIGHT, "Neck (below the Adam's apple)" (default 38 cm; 20 to 60), girth "Abdomen (at the navel)" for male or "Waist (narrowest point)" for female (default 84; 40 to 200), and for female "Hip (widest point)" (default 95; 40 to 200). Girths default from the user's latest logged Measurements (neck, abdomen or waist, hips).
   - Output: US Navy formula. Male: 495 / (1.0324 - 0.19077 log10(abdomen - neck) + 0.15456 log10(height)) - 450. Female: 495 / (1.29579 - 0.35004 log10(waist + hip - neck) + 0.221 log10(height)) - 450. Clamped 3 to 50, shown as a percent with one decimal.
5. FFMI ("How much muscle for your height"):
   - Inputs: SEX, HEIGHT, WEIGHT (30 to 300), BODY FAT (default 15%; 3 to 60, step 0.5).
   - Output: lean mass = weight x (1 - bf/100) (shown as "Lean mass: ..."); FFMI = lean / height(m)^2 + 6.1 x (1.8 - height(m)), one decimal. Level label (score + 3 for female): under 18 Below average, under 20 Average, under 22 Above average, under 25 Excellent, else Exceptional. Explanation note below.
6. Plate calculator (title "Plate Calculator"; hint "Total barbell weight"):
   - Inputs: TARGET WEIGHT stepper (default 100 kg); BAR WEIGHT chips: 20 / 15 / 10 kg (or 45 / 35 / 15 lb) and "Custom" (own value; stored; default bar 20 kg or 45 lb; or the active place's bar).
   - Output list "PER SIDE": rows "{plate} kg ... x {n} per side", or "Just the bar." when target is at or below the bar. Greedy algorithm: per-side load = (target - bar) / 2, take the largest plates first with floor division; plates kg 25, 20, 15, 10, 5, 2.5, 1.25 (lb 45, 35, 25, 10, 5, 2.5); with an active place that has plate stock, only owned sizes and counts are used. If the target cannot be hit exactly a line "Closest you can load: {w}" appears in brass colour. The same plate sheet opens from workouts via a plate hint "25 · 10×2 · 2.5" shown under barbell sets.
7. Warm-up sets (title "Warm-up Sets"; hint "Working weight target"):
   - Input: WORKING WEIGHT (default 100 kg).
   - Output: four ramp sets: 40% x 10 reps, 60% x 5, 80% x 3, 90% x 1, each weight rounded to the nearest 2.5 kg (5 lb), listed "40% · 10 reps ... 40 kg".
8. RPE load (title "Load by RPE"; hint "For {reps} reps at RPE {rpe}"):
   - Section "A set you just did": WEIGHT LIFTED (100), REPS PERFORMED (5; 1 to 12), Effort (RPE) (8; 6 to 10, step 0.5).
   - Section "What you want to do": reps (3; 1 to 12), Effort (RPE) (9; 6 to 10, step 0.5).
   - Output: the 1RM is first estimated from the first set using an RPE percentage chart (a 2D table of reps 1 to 12 against RPE 6 to 10 in half steps, e.g. 1 rep at RPE 10 = 100%, 5 reps at RPE 8 = about 0.81 or so); outside the chart it falls back to the Epley share 1 / (1 + reps/30). Result = 1RM x chart share for the target reps and RPE, rounded to 2.5 kg / 5 lb. Note shows "Estimated 1RM: {value}" and "RPE 10 means you couldn't do one more; 8 means you had two left."
9. Strength level, DOTS (title "Strength level (DOTS)"):
   - Inputs: SEX, bodyweight (default from profile; 30 to 250), "Your best lifts": SQUAT (default 140), BENCH PRESS (100), DEADLIFT (180). First time opened these seed from the user's best logged 1RM for the squat, bench and deadlift exercises when available.
   - Output: total = sum of the three; score = total x 500 / (a + b·bw + c·bw² + d·bw³ + e·bw⁴) with sex-specific coefficients and bodyweight clamped to 40 to 210 kg (male) or 40 to 150 kg (female). Level by score: under 250 Beginner, under 325 Intermediate, under 400 Advanced, under 475 Very advanced, else Elite. Note shows "Total: {value}" and an explanation.
10. Wilks: same inputs and level bands as DOTS; uses the 5th-degree Wilks polynomial with bodyweight clamped (male 40 to 201.9; female 26.51 to 154.53 kg); note says DOTS replaced it in 2020 but many meets still use it.
11. Protein (hint "Grams a day, spread over your meals"):
   - Inputs: Goal segmented Lose / Hold (default) / Gain, WEIGHT (default from profile).
   - Output range in grams per kg of bodyweight: Lose 1.8 to 2.2, Hold 1.4 to 1.8, Gain 1.6 to 2.2; both ends rounded to the nearest 5 g, shown "{low}-{high} g".
12. Water (hint "Litres a day, food included"):
   - Inputs: WEIGHT, "Training a day" minutes (default 60; 0 to 300; step 15).
   - Output: (weight x 35 ml + minutes x 12 ml) / 1000, one decimal, litres. Note: about 35 ml per kg plus extra per minute of training.

---

## 11. Routes (beta)

1. File `lib/screens/routes_screen.dart`; no screenshot. Purpose: list GPS activities imported from GPX/FIT (run, ride, hike) with a map, splits and bests. Enabled by Settings > Beta > Routes (default on). Entry: Home "Routes" card or Settings. Exit: back.
2. Layout: header "Routes" with a BETA tag, back; action row: "Open sticker" (shows a shareable sticker of the latest route, label from `stickerOpen`) and "Import a route"; then, if there are routes: a month summary card (month name, three cells: DISTANCE, TIME, number of routes this month; units km or mi following the weight unit), a "Bests" section (rows for 1 km, 5 km, 10 km and 21 km best times with date, taken from running sessions only, excluding rides and miles), and "Recent" list of route rows (title, date, star rating if set, distance and pace at right). Tapping a row opens the workout view for that session. Empty state text: "Import a run, ride or hike from Strava, Garmin, Komoot or your watch (GPX or FIT) and it shows up here with its map, splits and bests." with an "Import a route" button.
3. Import: file picker for GPX/FIT; toasts "Route added" / "{n} routes added", "No route in that file", "Those routes were already here". Route styles (Normal, 3D, LED) and line colour exist in the detail view.
4. Home has a small "Routes peek" card showing the latest 3 routes.

---

## 12. Export to Strava (beta)

1. File `lib/screens/strava_sheet.dart`; no screenshot. Entry: Settings > Data & backup > "Export to Strava (beta)". A bottom sheet titled "Strava" with a BETA pill.
2. Layout: intro "Pick a workout to take it to Strava. You get a .fit file: upload it in a browser at strava.com/upload/select and it shows up as a Weight Training with your sets." Then a month calendar (prev/next arrows, month and year, weekday initials starting on the user's week start day); days with workouts are bold and tappable; below the calendar the workouts of the selected day appear as rows (long date, "{n} sets · {m} min"). Empty: "No workouts to export yet." Defaults to the day of the latest session.
3. Interaction: tapping a workout row creates `GymMane {date}.fit` and opens the system share sheet with the hint text. Weights are written in the user's display unit.

---

## 13. About

1. File `lib/screens/about_screen.dart`; no screenshot. Entry: Settings > About GymMane (also embedded in the desktop settings pane). Version string in code: 2.7.0.
2. Layout: header "ABOUT"; hero with the runner image, "GymMane" (33 px), version chip "Version 2.7.0"; promise rows (same three as welcome: Free forever, Fully offline, Your data is yours); label "WHAT'S INSIDE" with three rows: "{n} exercises" (every one with an animation and step-by-step instructions), "10 calculators" (1RM, plates, BMI, calories, body fat, FFMI, warm-up, RPE load, DOTS and Wilks, with published formulas), "Honest maths" (volume, records and streaks come from your own sets). Closing line "Built by lifters, for lifters." Link cards: "MADE WITH LOVE BY InlitX" (GitHub profile), "SOURCE CODE InlitX/GymMane" (repo), "BUY ME A COFFEE ko-fi.com/inlitx". Links open in the browser.

---

## 14. Help topics (searchable FAQ inside Settings search)

1. File `lib/screens/help_topics.dart`. Not a standalone screen: Q&A items surfaced in Settings search results ("Questions") and, when the field is focused with no text, the list "Common questions". Each result shows the question, the answer text and a "Show me" button when it can lead somewhere (open a settings row or jump to a screen).
2. Matching: every typed word (2+ letters, accent-insensitive) must appear in the question or answer.
3. Topics and what "Show me" does (answers paraphrased): How do I make a superset? (link two exercises in the routine editor; tap link again for jump set; goes to Routines). Rep range like 8-12 (long-press reps in routine editor; Routines). Mark a rest, sick or travel day (long-press the day in the Home week strip; Home). lb for one exercise (exercise "..." menu during workout). Bring workouts from Hevy/Strong etc. (Settings > Data & backup > Import from another app; opens that row). Move data to a new phone (export backup, import there). App slow (Settings > General > Performance > Saver). Why did the streak break (planned day without a workout breaks it; mark day off or enable Streak by weekly goal). Each exercise its own rest (exercise settings). Log left and right separately (exercise settings > Each side). Dumbbells one or both (turn on pair setting; volume counts both). Timed set past the time ("keep counting"). Compare with last workout (the race pill in a session). How many plates (Plate tool and Places). Change Home order (Settings > Home > Order of sections). Create my own exercise (Exercises > new). Auto warm-up sets (exercise settings, or Warm-up tool). Keep gym card (Gym pass switch). Steps not showing (Health Connect, Android 14+; Android only). Start workout by tapping phone (NFC sticker; only where NFC exists). Make Nutrition cleaner (Customize button; only if Nutrition on). Forgot to end my fast ("Adjust"; only if Nutrition on).

---

## 15. Nutrition (beta, brief)

1. Files `lib/screens/nutrition_screen.dart` plus parts `lib/screens/nutrition/{cards,meals,food,plans,prep,settings,fasting,supp_progress,ai}.dart` (about 10k lines); screenshots `docs/screenshots/13-nutrition.png`, `docs/screenshots/14-nutrition-day.png`, `docs/screenshots/store/en/10-nutrition.jpg`. Off by default; enable in Settings > Beta > Nutrition. Entry: Home "Nutrition" folder/card. Exit: back.
2. Header: back, title "Nutrition" with a BETA badge, subtitle "Today" (or the date); two round icons at right: sliders ("Customize" trackers sheet) and a target icon ("Daily goals"). Under it a 7-day week strip (initials M..S then day numbers; today bold white pill; dotted or ringed days have data).
3. Hero card (13-nutrition screenshot): big donut ring with "Remaining {n}" and "of {goal} kcal" in the centre, "Eaten" at left (e.g. 2045) and "Burned" at right (e.g. 298) (burned only counts if "Add burned calories" is on in goals); beneath, three horizontal progress bars with "eaten/goal g" for Carbs, Protein, Fat. Over-goal shows "over".
4. Below: a search field "What did you eat?" with a "+" button (opens the Add food sheet); a horizontal shelf of favourite/recent foods as photo tiles (Salmon, Egg, Chicken Breast, Rice in the screenshot); two folder cards "Favourites" (hint "Tap ☆ on a food") and "Saved meals" (hint "Create my dish"); meal tabs "Breakfast, Lunch, Dinner, Snacks" with a dot where something was logged (users can add custom meals/slots; Ramadan mode renames breakfast and dinner to Suhoor and Iftar).
5. Day detail (14 screenshot): a meal card with a plate image made of the foods' cut-out photos, kcal total (e.g. 499 kcal, "2 foods"), macro pills P/C/F in grams, a "..." menu, the entries (photo, name, grams and P/C/F, kcal), and a large "Add to dinner" button with a lightning quick-add button. Then two tiles side by side: WATER (a bottle that fills; "1.5 / 2.75 L"; "Tap the glass: + 250 ml"; "..." for options: glass size, custom amount) and PROTEIN (a shaker; "137 / 147 g"; "Tap to pick your shake"). Then a SUPPLEMENTS card of "+ Creatine", "+ Vitamin D", "+ Omega-3"… chips that log a dose (editable with schedule/reminder, sticker photo, archive); then the Fasting card (start fast, ring, plans like 16:8, Ramadan mode with suhoor/iftar times and make-up days), meal prep batches, meal plans (weekly plan editor and "log today"), bodyweight and week averages, quality cards (protein quality, amino radar, fat types, fibre, sugar/sodium, iron/potassium), all individually switchable via "Customize".
6. Add food flow: bottom sheet with search, category chips, 500+ bundled foods with photos, recipes/dishes, create custom food (name and values), copy-to-AI helper that builds a prompt and pastes back the JSON result ("Features with AI" must be on; no network call from the app). Logging sheet: amount dial in g/ml (or oz/fl oz in lb mode, portion presets like unit, slice, scoop, tbsp, tsp, cup, glass), live "left after" kcal, meal picker, quick chips.
7. Goals sheet ("Daily goals"): calories, protein, carbs, fat, water, sugar and sodium limits, iron/potassium, goal weight, "Training days" vs rest days with different goals, "Add burned calories" switch, and "Calculate from my profile" (calories from the profile TDEE, 1.8 g protein and 35 ml water per kg).
8. Rules worth noting: weekly summary counts "on target" when calories are within 10% of goal and protein at least 90%; a day can be copied as Markdown (food only or everything); no barcode scanning by design ("No scanning, ever").

---

## 16. Home-screen widgets and Wear OS (brief)

- Android home-screen widgets (added from Settings > Widgets or the launcher): Activity (trained-day map), Stats (streak, volume, sessions this week), Muscle map (muscles worked), Today (done or not), Week (weekly plan day by day), Sets per muscle (list; Android only). Optional see-through glass background with opacity 0 to 100 (default 35). Widgets refresh when theme, language, week start, streak mode or day-off changes.
- Quick Settings tiles (Android): "Today's workout" and "Gym pass".
- NFC sticker: writes a tag that opens today's planned workout (or the rest-day notice).
- Wear OS beta watch app (`WEAR.md`, screenshots `docs/screenshots/watch-home.png`, `watch-rest.png`): same Flutter app with a wrist layout: today's routine, log sets with the rotating crown, a rest timer screen (screenshot: small round face showing time, "1/4 · pause icon 00:03", exercise name "Barbell Bench Press", a card "Rest" with big "2:30" and three buttons "-15", "Skip", "+15"), a tile and a complication. Works standalone; syncs over Bluetooth with the phone (Settings > Data & backup > Wear OS watch > "Sync with the watch", "Sync now"). The watch receives routines, weekly plan, settings and history; notes, photos and nutrition stay on the phone; workouts done on the watch return on next sync. Installed by sideloading over wireless adb (installer scripts); not on Play Store.

---

## Flow map

- First launch: Onboarding (Welcome, Name, Photo, Units, Body, Goal, Place[, Speed]) then Home (empty). Skip at any step lands on Home with defaults. The place step creates places visible in Settings > Training > My places and the library place filter; unit/body/goal answers appear in Profile and Settings > General and pre-fill every Tools calculator.
- Home / bottom nav: Home, Progress, [Start/Session], Library/Train, Profile. Profile is the hub for identity: gear opens Settings; Medals "See all" opens Awards; Photos "See all" opens Moments; Gym pass "See all" opens Gym pass screen (Add pass flow: scan, photo, type, picture then editor sheet; Show view full-screen); History "See all" and month bars open History; pulling the profile down opens the monthly Recap.
- Settings (from Profile gear): search bar (settings rows and Help answers) and nine categories. General (theme, language, units, week start, streak mode, background, app icon, performance, text size, AI), Training (rest defaults, effort, weight step, auto progression, deload, countdown etc.; links to My places), Reminders & alarm (training reminder sheet, sounds), Home (home card order/toggles, gamification, gym pass switches), Widgets, Beta (Nutrition, Routes, Recovery switches that add entry points on Home), Data & backup (import, export, report, backup, auto backup, watch, Strava export, delete), Support, About.
- Settings > Data & backup > Import a route and Routes screen, Strava export sheet (from History data), Report sheet; Delete all data returns to Onboarding.
- Tools (from Home or Progress menu) lists 12 calculators; the Plate tool and the 1RM "x% of your max" card share the plate sheet that also opens from inside a workout (plate hint under barbell sets) and reads bar/plate stock from the active place; Body fat reads Measurements; DOTS reads the user's best squat/bench/deadlift from history; Calories/BMI/FFMI/Protein/Water read the profile.
- Measurements (from Progress/Body): rows open a value sheet; its reminder schedules a notification; body fat and weight feed the Body Fat tool and Progress charts.
- Notes/Journal: reachable from Home/Progress and from an exercise page (scoped to that exercise); a note with "Show during workouts" appears inside the session screen for that exercise; note editor opens from the "+" or from the calendar day.
- Places: chosen active place filters Library and Session suggestions; its plate stock/bar drive the plate calculator and the dumbbell stock drives +/- stepping and auto-progression for dumbbell exercises.
- Reminders: training reminder (Settings > Reminders) depends on the weekly plan, days off and trained-today; day-off marking is done from Home (long press a day) via the day-off sheet (options "I trained, just didn't log it", Illness, Travel, Injury, Rest) and affects streak, reminder and widgets.
- Nutrition: enabled in Settings > Beta; appears on Home; shares units (lb switches to oz) and week start with the rest of the app.

---

## Things not fully determined

- Onboarding has no screenshot in the repo; the layout above is from code only. The exact visuals of the speed panel and the language list were not inspected.
- Most Settings sub-pages (General, Training, etc.) have no screenshot; only the category list screenshot exists. Control types are from code.
- The RPE chart is a fixed table in code (reps 1 to 12 by RPE in half steps from 10 down to 6); only its endpoints were noted, not every value.
- Nutrition sub-files (about 9.6k lines) were only skimmed for structure and strings; field-level validation of food editors, supplement scheduling, AI paste format and fasting rules were not read in detail.
- Awards/medals, History, Recap, Moments screens are out of scope and only referenced.
- Exact colours and fonts were not catalogued (dark theme with ember/terracotta accent, brass secondary); see screenshots for the look.
- The Settings category "Widgets" is hidden on non-mobile; exact language count was not counted (the app ships roughly 20+ locales via generated localisation files).
