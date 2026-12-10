# UX audit — Group C: Training module and app onboarding

Audited 2026-12-10 on the Expo web build (localhost:8081), 375×812, owner's account, read-only (the Training intro was replayed and closed with Skip, which re-set the already-true `onboardingDone`). Screens behind a commit (live session, rest dock, keypad, workout complete) and app onboarding/auth were audited from code. Rule codes refer to `docs/ux-audit/startux-rules.md`.

**102 findings: 18 High, 44 Medium, 40 Low.** (Sections 1–6 Training: 14 H / 33 M / 30 L. Section 7 onboarding & auth: 4 H / 11 M / 10 L.)

## 1. Training intro (3-step modal)

| ID | Element | Rule broken | Problem | Suggested fix | Severity |
|---|---|---|---|---|---|
| C-1 | Places and goal choices | Zeigarnik (Dfzj-OfH1tC); Error recovery (DWjUIQYkaOP) | Every tap saves immediately (`setActiveGymId` l.158, `updateSettings` l.198); Skip/back don't undo; hardware back on step 1 calls `finish()`. Replaying the intro can silently change the active gym. | Keep choices local; commit on "Start training"; Skip discards. | High |
| C-2 | "Where do you train?" list | Recognition over recall; Jakob's law | Only the three seed gyms (l.152); user's own/renamed places never appear; labels differ from elsewhere ("Commercial gym" vs "Commercial Gym", "Home with dumbbells" vs "Home · Dumbbells"). | List real `gymProfiles` by saved name + "Add another place". | Medium |
| C-3 | Goal ring "4 days a week" | Goal-gradient; Framing | Ring fills as goal/7, so 7 days looks like the full target — nudges beginners to overtrain; no hint of 2–4 days (doc 16 §2.1). | Drop/unfill the ring; "Most people start with 2–3 days." | Medium |
| C-4 | "Start training →" | Microcopy | Only closes the intro to the Overview. | "Done"/"Go to Training", or open the Start sheet. | Low |
| C-5 | CTA colour | Similarity; DESIGN.md | Continue is dark slate; other Training primaries are indigo. | `training` button variant. | Low |
| C-6 | Illustration ink, back chevron | DESIGN.md no pure black, icon scale | `INK = '#090814'`; 22 px chevron (prohibited size). | `Colors.textPrimary`; 20/24 px. | Low |

## 2. Today entry card, Overview, Start workout sheet

| ID | Element | Rule broken | Problem | Suggested fix | Severity |
|---|---|---|---|---|---|
| C-7 | Today Gym & Training quick button | Microcopy; Label ambiguous controls | "Aga…" — `LabelMorph numberOfLines={1}` in a `minWidth: 76` pill; "Again" doesn't say it opens the Start sheet. | "Train again", content-sized; or icon + a11y label. | High |
| C-8 | Today card vs Overview "Train again" | Jakob's law; Feedback | Today card opens the Start sheet; Overview hero "Train again" immediately starts a timed workout with no sheet or confirm (`TrainingDashboardScreen.tsx:340-346`). | Both open the Start sheet with the suggestion highlighted. | High |
| C-9 | Overview for newcomers | Hick's / Miller's law; Dashboard clarity (DgU8HBdmE6j) | ~17 tap targets; Library and Routines tiles ~2.5 screens down. | Under 3 sessions: hero + "Pick a plan" + "Browse exercises"; grid under the hero. | High |
| C-10 | Header icons (calendar/person/gear) | Label ambiguous icons; Navigation placement | Unlabelled; calendar opens History (dup of a tile); person opens a Training profile duplicating app Profile; repeated on every root tab. | Settings only, or labels. | Medium |
| C-11 | Header titles | Hierarchy | Truncate at 375 px: "Gym & Tra…", "Exercise li…", "Workout hi…", "Routines & …". | Fewer icons or shorter titles. | Medium |
| C-12 | Streak badge "🔥 0 wk" | Status labels | "0 wk" on a training day; Progress says "1-day streak"; Strength says "0 wk Goal streak". | One streak: "Week streak: 0 (goal 4)". | Medium |
| C-13 | "VOLUME 0 · SETS 3 · PRS 0" | Dashboard metrics | Cardio-only week reads as failure. | Minutes/sessions for cardio; hide zeros. | Low |
| C-14 | Heatmap "1 sessions" | Microcopy | Not pluralised. | Pluralise. | Low |
| C-15 | Muscle snapshot (7d) | Contrast; Selective attention | Very pale figures; "Needs focus: Chest" after one run. | Raise contrast; hide until ≥3 sessions. | Medium |
| C-16 | "Recommended" carousel | Credibility | Just alphabetical. | Base on gym + focus, or "Browse exercises". | Medium |
| C-17 | Green check / delta | DESIGN.md green reserved | Green done check; green "↑1" in History. | Indigo check; neutral delta. | Low |
| C-18 | Start sheet options | Hick's law; One standout action | Four equal rows; no recommended start. | Highlight one; "Log a past workout" as a link. | Medium |
| C-19 | Start sheet empty routines | Empty states | "…or build one." has no link. | Link to the routine editor. | Low |
| C-20 | Start sheet gym chips | Chip states (DLhtP-dy0Qe) | Active gym not marked — `Chip` applies `selected` only to `tone="neutral"` (`Chip.tsx:50`). | Map `selected` to `trainingSolid`. | High |
| C-21 | Gym chips overlap | Proximity | Wrapped "Bodyweight Only" overlaps the date line. | Bottom margin. | Medium |
| C-22 | "Log a past workout" mode | Microcopy; Recognition | "OR START FROM" above one mode-toggle row; Today/Yesterday and time presets show no selection (Chip bug). | Segmented date control; marked presets; "When was it?". | Medium |

## 3. Exercise library, body map, detail, custom exercise

| ID | Element | Rule broken | Problem | Suggested fix | Severity |
|---|---|---|---|---|---|
| C-23 | Exercise counts | Consistency; Search feedback | Chest: 14 (list), 48 ("By area"), "30 exercises" (Pick by muscle); "By area" ignores My gym. | Same filters for every count. | High |
| C-24 | "My gym" for Bodyweight Only | Search accuracy | Includes Swimming, SkiErg, Active Hang (needs a bar) — seed lists Cardio and "Bar 20 kg". | Fix seed; tag bar-dependent moves. | Medium |
| C-25 | Filter chip row | Search and filter | "Filters · 1" and "✕ My gym" duplicate; "Clear fil…" clipped. | One indicator; Clear visible. | Medium |
| C-26 | Filters sheet groups | Chunking; Microcopy | "Show" mixes filter/sort/source/state; "No kit" vs "Bodyweight" overlap; CTA isn't an action; no reset. | Split Filter/Sort; "Show 137 exercises"; Reset. | Medium |
| C-27 | Search-bar icons | Label ambiguous icons | Body figure and + unlabelled. | Labels/tooltips. | Low |
| C-28 | Pick by muscle | Fitts's law; Tap targets | ~170 px figure, tiny muscles; selection lost on return. | Bigger figure, muscle chips, carry selection back. | Medium |
| C-29 | Male/Female, Front/Back toggles | Similarity | Two styles side by side; sex toggle in 3 places. | One segmented style; sex in Settings only. | Low |
| C-30 | Exercise detail header | Hierarchy | Header says "Exercise"; name below image. | Name in header. | Low |
| C-31 | "How to" collapsed | Key info above fold | Instructions collapsed by default. | Expand for never-logged exercises. | Medium |
| C-32 | Notes, Rest timer | Feedback | No save feedback; rest shown "120 s" / "2:00" / "Compound (120s)"; push-up notes placeholder about a seat pin. | Saved toast; m:ss; equipment-aware placeholder. | Low |
| C-33 | "Hide exercise" | Consistent terms | Library calls it "Archived". | One word. | Low |
| C-34 | Custom exercise muscle | Recognition; Chunking | Two chip rows both with "Chest" (second unlabelled); Chest + Dumbbell preselected. | Label sub-muscle row; nothing preselected. | Medium |
| C-35 | "Compound (120s) / Isolation (90s)" | Jargon | Lifter jargon; different time format. | "Big lifts (2:00)", "Small lifts (1:30)". | Low |
| C-36 | Back without saving | Error recovery; Consistency | Only the routine editor asks "Discard changes?"; custom exercise and Edit gym drop forms silently (verified on Edit gym). | Reuse the discard sheet. | Medium |

## 4. Routines & plans, routine editor, program detail

| ID | Element | Rule broken | Problem | Suggested fix | Severity |
|---|---|---|---|---|---|
| C-37 | Routines & plans order | Empty states (first use); Hierarchy | With 0 routines: 7 "Rest day" rows first (including today, a training day), "No routines yet" after. | No routines → lead with "Pick a ready-made plan" + "New routine". | High |
| C-38 | Naming | Jakob's law; Microcopy | plans / programmes / programs / weekly plan / split days. | "Plan" and "Routine" only. | Medium |
| C-39 | Ready-made plan cards | Chunking; Recognition | Frequency twice ("3 days" + "3d/wk"); "3-to-6 day" vs 3d/wk; not sorted by place; "hypertrophy". | Drop dup; sort by gym fit; plain words. | Medium |
| C-40 | Program detail Fixed days chips | Chip states | Mon/Wed/Fri preselected (l.111-117) but all 7 look identical (Chip bug). | Fix Chip selected state. | High |
| C-41 | Program detail gym mismatch | Error prevention; Peak-load | Full Body Beginner needs Lat Pulldown, Leg Press, Barbell Row, DB Bench while the place is Bodyweight Only — no warning (doc 16 §3). | Show needed equipment vs place, with swap/switch. | High |
| C-42 | Program detail actions | Hick's law; One standout action | Five competing actions incl. "Save split days as routines" and three "Start day". | Activate primary; rest in overflow. | Medium |
| C-43 | Prescriptions | Microcopy accuracy | "Plank 3 × 8–12"; "Day 1: Day A"; unexplained "Double progression". | Timed targets; clean names; one-line explanation. | Medium |
| C-44 | Routine editor Save | Four core states (DJhV3e-ywoa) | Enabled with no name and 0 exercises. | Disable with a reason. | Medium |
| C-45 | Routine editor controls | Label ambiguous | "M T W T F S S"; unexplained "Body map ›"; "Exercises (0/40)". | Mo/Tu…; subtitle; cap only near limit. | Low |
| C-46 | "Add exercises" picker | Jakob's law; Search | Different picker: no thumbnails, no filters, ignores My gym; lower-case muscles. | Reuse the library list. | Medium |

## 5. Live session, rest dock, keypad, workout complete (from code)

| ID | Element | Rule broken | Problem | Suggested fix | Severity |
|---|---|---|---|---|---|
| C-47 | Finish with unticked sets | Loss aversion; Peak-load | Filled-but-unticked sets are dropped ("They won't be saved", `LiveSessionScreen.tsx:770`); only Finish / Keep going. | Primary "Mark filled sets done and finish". | High |
| C-48 | Exercise card density | Hick's law; Selective attention | ~25 handlers; >12 controls visible mid-set. | Rare actions into ⋯. | Medium |
| C-49 | Gesture conflicts | Fitts's law; Error prevention | Three horizontal swipes in one area: change exercise, delete set, skip rest. | One horizontal gesture per region; undo. | High |
| C-50 | Set row targets | Tap targets; DESIGN.md | Tick 34 px; set-kind badge 28×28 with 4 px slop. | 44 px hit areas. | Medium |
| C-51 | Rest dock typography | Typography | Labels 10/10.5/11.5 px (below 11 px min, off-token); three numbers compete with countdown. | Token sizes; drop "Elapsed". | Low |
| C-52 | Keypad recents / step chips | Tap targets | `minHeight: 32`. | 44. | Low |
| C-53 | Workout complete headline | Peak-end rule | "Another one in the bank" even for the first-ever workout. | First-workout headline. | Medium |
| C-54 | Energy card | Jargon; Chunking | kcal shown twice + "(your TDEE multiplier covers regular training)". | Once, plain language. | Medium |
| C-55 | Nomzo workout card | Microcopy | "1 exercises" (`RiaWorkoutCardView.tsx:76`); card shows time once — the duplicate comes from the reply text. | Pluralise; strip duration from bubble text. | Low |

## 6. History, session detail, analytics, heatmap, tools, settings, places, training profile

| ID | Element | Rule broken | Problem | Suggested fix | Severity |
|---|---|---|---|---|---|
| C-56 | Cardio session data | Credibility; Peak-load | 3 × Running 600 s (30 min) shows "1 min", "~6 kcal", Volume "0 kg"; heatmap counts "Quads 3/10 sets". | Use set durations; cardio kcal from duration; exclude cardio from kg volume and working sets. | High |
| C-57 | Session stat tiles | Layout | "EXERCISES" breaks as "EXERCISE / S". | Smaller label or 2×2. | Low |
| C-58 | "BW × 600 sec" | Jargon | BW for a run; raw seconds, mixed "s"/"sec". | "10:00"; no BW for cardio. | Low |
| C-59 | Duplicated actions | Occam's razor | Repeat/Delete on page and in ⋯; three edit routes. | One location per action. | Low |
| C-60 | "How workout calories are estimated" | Jargon; Human help (DZ5AhAgDxEv) | "0.85 duty × MET", "READ_STEPS", "direct calorimetry", "−0 kcal", "Net strength burn" for a run; says "Calorify"; title truncates. | Plain two-row explanation; fix brand. | Medium |
| C-61 | Progress root | Miller's law; Dashboard; Zeigarnik | ~5 screens, ~15 modules; "Fill these in" checklist at bottom; "Progress" twice. | Checklist first for new users; collapse; drop H1. | Medium |
| C-62 | Progress weight tile | Consistency; Credibility | "87 kg · Thu 1 Oct" vs Today's 95.0 kg. | One latest-weight source. | High |
| C-63 | Radar "Last 30 days" | Empty states | Chart drawn above "Train a few days to see your balance". | Empty state only. | Low |
| C-64 | Muscle map switch | Chunking | "Week / 30D / Recovery / Untrained" mixes range and mode; faint tiers. | Split control; contrast. | Low |
| C-65 | "Nothing is sent anywhere" | Honest microcopy | Bodyweight syncs via the daily log. | "Training logs stay on this phone". | Low |
| C-66 | "Volume and frequency" → "Strength progress" | Recognition; Consistency | Title mismatch; "e1RM" vs "Est. 1RM"; 15 under-trained muscles after one session. | Match titles; plain words; data threshold. | Medium |
| C-67 | Heatmap "Needs focus" chips | DESIGN.md colour meaning | Honey yellow = carbs colour. | Warning token or indigo outline. | Low |
| C-68 | Gym tools grid | Layout; Typography | First 5 tiles collapse to narrow columns, text wraps letter by letter ("BM / I", "Calo / ries"). Likely `StaggerIn` wrapper makes `width: '48%'` resolve against itself (`TrainingToolsScreen.tsx:81-97,130`). | Width on the wrapper, or explicit columns. | High |
| C-69 | BMI/Calories/Protein/Water calculators | Occam's razor; Consistency | Duplicate numbers the app already shows. | Remove or link to app values. | Low |
| C-70 | Training "Settings" | Settings (DUsuLFLkRJ5) | Not titled Training settings; "Training" row inside; one-row "Home and extras"; "Search settings or ask"; FAQ "jump set". | Retitle, flatten, plain copy. | Medium |
| C-71 | General › Weight unit | Microcopy; Error recovery | "Change it in your Calorify profile": no link, old brand. | Link to Profile › Units; "Nomzo". | Low |
| C-72 | Settings › Training | Jargon | RPE (6-10), RIR (0-4), Compound lifts, Weekly muscle set target unexplained; wrapped stepper labels. | Plain explanations; full-row labels. | Low |
| C-73 | Switches (web) | DESIGN.md colour | Teal thumb on indigo track — RN-web ignores `thumbColor`. | Pass `activeThumbColor`. | Low |
| C-74 | My places | Microcopy; Error prevention | "Bodyweight Only" lists "Bar 20 kg"; repeated type tag; red Delete on every card; Title Case; place / gym profile / active gym / edit gym. | One noun "Place"; Delete in editor; sentence case. | Medium |
| C-75 | Edit gym plates | Accuracy | "1.3 kg pairs" for stored 1.25 (l.29). | Show 1.25. | Low |
| C-76 | Training profile | Occam's razor; Consistency | Duplicates name/age/height with own "Edit profile"; chip row overflows; unclear "HISTORY 1", "1/12 MONTHS"; Settings 3 routes, Tools 2. | Drop duplicates; label stats. | Medium |
| C-77 | Back responsiveness | Doherty threshold | Second back tap within ~2 s ignored during the slide (maybe the hidden pane) — device check. | Accept back during transition. | Low |

## 7. App onboarding, Welcome, auth (from code)

### Welcome and auth

| ID | Element | Rule broken | Problem | Suggested fix | Severity |
|---|---|---|---|---|---|
| C-78 | Back from Early Access to Save plan | Peak-load; Jakob's law | Account exists after Save plan, but `paywall` has `canGoBack: true`; back re-shows "Create account" → second sign-up possible. | `canGoBack: false`, or show "Plan saved". | High |
| C-79 | Auth CTA colour/casing | Similarity; DESIGN.md | Slate CTAs on Welcome/onboarding vs terracotta on Sign In/Forgot; Title vs sentence case. | One style, sentence case. | Medium |
| C-80 | Error banners | Colour for feedback; DESIGN.md | Three treatments (terracotta, raw `#DC2626`, `dangerDark`). | One shared `danger` banner. | Medium |
| C-81 | Sign In raw hex | DESIGN.md tokens | ~16 hard-coded colours. | `Colors.*`. | Medium |
| C-82 | Forgot Password success | DESIGN.md green reserved | Uses `proteinLight`, `fiberBorder`, `fiber`. | `success*` tokens. | Medium |
| C-83 | Email/password autofill | Right input type | `autoComplete="off"` on Android; no hints on Save plan. | Autocomplete hints. | Medium |
| C-84 | Save plan sign-in mode | Error recovery | After `email-already-in-use` flips to sign-in with no "Forgot password?". | Add the link. | Medium |
| C-85 | "Create account" disabled | Four core states | Opacity 0.4 only; no email-format hint. | Shared disabled style; inline hint. | Low |
| C-86 | Auth error fallbacks | Error state | Raw Firebase `err.message` can show. | Always map to friendly copy. | Low |
| C-87 | Sign In small targets | Tap targets | Clear-email ~34 px, eye ~36 px; "Forgot Password?" no min height. | 44×44. | Low |
| C-88 | Wizard background | DESIGN.md tokens | Hard-coded `'#FAF9F6'`. | `Colors.background`. | Low |

### Plan setup steps

| ID | Element | Rule broken | Problem | Suggested fix | Severity |
|---|---|---|---|---|---|
| C-89 | Header "Skip" on 9 steps | Microcopy | Announced "Skip this step" but runs `onOnboardingEnd` + `onLoginSuccess`: dead tap signed out, exits with no plan signed in — device check. | Advance with defaults, or remove. | High |
| C-90 | "Understand what I eat" goal | Framing | Promises "No targets, just insights", then PlanReveal/Save plan show kcal and macro targets. | Branch copy on `goalIntent`. | High |
| C-91 | Progress bar, last section | Goal-gradient; Zeigarnik | `sectionProgress={1.0}` hard-coded; bar shows 100% on four screens before account creation. | Real fractions. | High |
| C-92 | Progress jumps on branches | Goal-gradient | Fixed fractions jump when steps are skipped; uneven segments (4/4/2/4). | Compute from projected path. | Medium |
| C-93 | Flow length | Miller's / Parkinson's law; Occam | 15 screens, 12 before the account wall; Struggles and Food style only change copy; Early Access is a no-decision interstitial. | Target ~10 screens. | Medium |
| C-94 | Photo-logging promises | Honest microcopy | "Snap your plate…", "Each reminder opens the camera" — only Early Access says photo analysis needs a Gemini key. | Qualify the claims. | Medium |
| C-95 | Name Skip → "friend" | Microcopy | Skip stores "friend" and registers the account with it. | Empty name, ask later. | Medium |
| C-96 | Meal reminder times | Permission request | Default times shown as the user's schedule, not editable, scheduled on "Turn on". | Editable or labelled defaults. | Medium |
| C-97 | "Mifflin-St Jeor estimate" | Human language | Formula name in fine print. | Plain explanation. | Low |
| C-98 | "Pace" row for maintainers | Selective attention | "Pace · No change, to maintain · 0". | Hide. | Low |
| C-99 | Target-weight wheel | Right input type | Current weight in 0.1 kg, target in whole units. | Tenths or consistent rounding. | Low |
| C-100 | Wheel rows | Tap targets | `itemHeight = 40`; age is a 90-value wheel with no typing. | 44 px; tap-to-type. | Low |
| C-101 | Section labels | Recognition | Height/weight/activity announced "Section 2 of 4: Your goal". | Re-map sections. | Low |
| C-102 | First-meal tip "Got it" | Tap targets; Fitts's law | 32 px button inside a pressable tip that opens Nomzo. | Two explicit 44 px buttons. | Low |

## Not audited

- Live session, rest dock, keypad, workout complete — code only; circuit, recovery and superset flows not reviewed.
- Exercise progress screen — needs an exercise logged twice.
- Not opened (time): Recovery (BETA), Timed circuits, Journal/Notes, Gym pass, Medals, Moments/Timeline, Measurements, Monthly recap, Compare, Exercise licences, individual calculators, Settings › Reminders and alarm / Data / Help.
- App onboarding, Welcome, sign-in/up — code only (user stays signed in). C-77 and C-89 need a device check.

## Cross-page patterns

1. **`Chip` selected state invisible with `tone="training"`** (`Chip.tsx:50`) — hides the active gym, backdate presets, program days, and likely more (C-20, C-22, C-40).
2. **Too many entry points and duplicate routes** — Settings ×3, History and Tools ×2, training profile duplicates app profile, ~17 targets on Overview, ~15 modules on Progress (C-9, C-10, C-59, C-61, C-76).
3. **Vocabulary drift** — plans/programmes/programs/split days; places/gym profiles; Hide/Archived; e1RM/Est. 1RM; week vs day streaks; Calorify/Nomzo.
4. **Numbers disagree** — chest 14/30/48; weight 87 vs 95; 1 min vs 30 min; 0 wk vs 1-day (C-12, C-23, C-56, C-62).
5. **No equipment awareness at decision points** (C-24, C-39, C-41, C-46).
6. **Jargon** — RPE/RIR, e1RM, MET, BMR/TDEE, READ_STEPS, compound/isolation, double progression, hypertrophy, BW, Mifflin-St Jeor.
7. **Cardio treated as strength** (C-56, C-58, C-60).
8. **No unsaved-changes guard outside the routine editor** (C-36).
9. **Green used outside protein** (C-17, C-73, C-82).
10. **Titles truncate on 375 px** because of three header icons (C-7, C-11, C-60).
