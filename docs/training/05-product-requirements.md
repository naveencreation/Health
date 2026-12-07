# 05: Product requirements (Training module)

## 1. Vision
Nomzo becomes a lifestyle app in which **what you eat and how you train form one daily picture**. The Training module lets a beginner start a first gym session in under 30 seconds, and lets a regular lifter log every set quickly at the gym without fumbling. Every session feeds the calorie balance and the coach.

## 2. Target users

| Persona | Needs | Design response |
|---|---|---|
| **Beginner Asha** (new to the gym, wants to tone up and lose weight) | Doesn't know which exercises to do, needs instructions, gets intimidated | Programs ("Full Body Beginner 3×/week"), body-map exploration, animated demos, plain-language steps, starting suggestions with no history |
| **Regular Ravi** (lifts 4×/week, follows PPL) | Fast logging, previous numbers in sight, rest timer, PRs, progress charts | Previous column, copy-previous, double-progression targets, rest timer with notification, strength analytics |
| **Home exerciser Meera** (dumbbells and bodyweight) | Only sees exercises she can do | Gym profile "Home – dumbbells" filters the library and the programs |
| **Calorie-first user** (uses Nomzo for food, sometimes trains) | Training should count toward the day's calories without overcounting | Net-MET kcal with step-overlap correction; Today card; Nomzo knows the training |

## 3. Goals and success metrics (post-launch)

| Goal | Metric |
|---|---|
| G1. Adoption | ≥ 25% of weekly active users open Training within 30 days of launch |
| G2. Habit | ≥ 40% of users who complete one workout complete a second within 7 days |
| G3. Logging speed | Median time per logged set ≤ 6 s (from the analytics event `set_completed`; no PII) |
| G4. Reliability | 0 lost sessions; draft-recovery success ≥ 99.5% (Crashlytics breadcrumbs) |
| G5. Correctness | No double-counted calories (unit-tested invariants, doc 15) |

## 4. Scope (v1)

All IMP and IMPR rows of doc 02 at P0, P1 and P2. Grouped:

### 4.1 Must (P0): core logging loop
- **R1. Exercise catalogue** (about 300; minimum 120 at launch, see the art plan) with search and filters by muscle, equipment and level.
- **R2. Exercise detail:** animated art (or a fallback glyph), muscles, equipment, steps, "Add to workout".
- **R3. Start a workout:** empty, from a routine, or from today's plan.
- **R4. Live session:**
  - set rows with weight × reps (or reps / time / distance by tracking type)
  - the previous column with copy
  - add, delete and undo sets
  - a complete check with haptic
  - auto rest
  - reorder, add, swap and remove exercises
  - elapsed clock
  - minimise to a pill and resume
  - discard
  - finish
- **R5. Rest timer:**
  - based on wall-clock time
  - ±15 s and skip
  - default rest per exercise type
  - a local notification when the rest ends while the app is backgrounded
- **R6. Recovery:** the draft persists on every change and on background; a resume prompt appears after kill or crash.
- **R7. Completion summary:** duration, volume, sets, exercises, PRs, muscles trained, estimated kcal, and a protein nudge.
- **R8. Calorie bridge:** one idempotent activity row per session, using the net-MET and step-overlap rules (doc 13 §6).
- **R9. PR detection:** live badge plus a summary.
- **R10. Sync:** sessions, routines, custom exercises and gym profiles sync per user (guests and demo users stay local).
- **R11. Today integration:** a Training card.
- **R12. Attribution screen** (licence obligation).

### 4.2 Should (P1): complete product
- **R13.** Routine builder: sets × rep range, target weight, rest, supersets, notes.
- **R14.** Programs (6 templates written by us) and a weekly schedule (weekday or rotation); "Today's workout".
- **R15.** Body map: male/female, front/back, selection, muscle heatmap (7/30 days), "last trained".
- **R16.** History: list, month calendar, session detail, repeat, edit, delete.
- **R17.** Strength analytics: e1RM trend per exercise, weekly volume, workouts per week against the goal, muscle distribution, PR list.
- **R18.** Double-progression target suggestions.
- **R19.** Set kinds: warm-up, drop and failure. RPE/RIR is optional.
- **R20.** Gym profiles: presets, equipment, plates, bars. Tools: plates, warm-up, 1RM, RPE.
- **R21.** Custom exercises.
- **R22.** Training settings: rest defaults, notification, RPE, weekly goal, keep-awake.
- **R23.** Nomzo: training context and the `propose_workout` card.
- **R24.** Workout reminder (registry kind).
- **R25.** Insights: Training section.

### 4.3 Could (P2)
- Linear progression, stall and deload suggestions, the RPE cap.
- Exercise notes.
- "vs last time" delta.
- Training achievements.
- Under-trained muscles list.
- Archive.

### 4.4 Out of scope
See doc 02 §11 and §13 (FUT and EXC).

## 5. Functional requirements (selected detail)

| ID | Requirement | Acceptance |
|---|---|---|
| FR-1 | Set entry ≤ 2 taps for a typical set when previous values exist | Tap "previous" (copies) → tap ✓ |
| FR-2 | Weight input supports a 0.5 kg / 1 lb resolution and the unit setting | Values are stored in kg; display in the user's unit |
| FR-3 | Rest end fires a notification within ±2 s when the app is backgrounded, and is cancelled when the rest is skipped, adjusted or the session ends | Device test (doc 15) |
| FR-4 | Killing the app at any point loses at most the last keystroke | The draft is written synchronously to state and persisted debounced at 300 ms, plus on AppState `background` |
| FR-5 | A session finished twice (retry or double-tap) creates one history entry and one activity row | Idempotency key = `sessionId` |
| FR-6 | Editing or deleting a finished session updates or removes its activity row and recalculates PRs | Reducer tests |
| FR-7 | Guests can use everything locally. Nothing syncs for `isGuest` or `demo_` | `canSync` guard tests |
| FR-8 | Library search returns results in < 50 ms for 300 exercises on a mid-range device | Pure function benchmark test |
| FR-9 | Sessions spanning midnight belong to the start date | Unit test |
| FR-10 | Future-dated sessions are impossible (clamped to today); past dates are allowed with "Log past workout" | Reducer test |
| FR-11 | Bodyweight exercises use the latest logged body weight (fallback: profile weight) for volume and kcal | Unit test |
| FR-12 | Units switch (kg ↔ lb) never alters stored values | Unit test |

## 6. Non-functional requirements

| Area | Requirement |
|---|---|
| **Performance** | Training tab TTI < 300 ms after mount. Live session set check → UI update < 16 ms (UI thread). Catalogue in a FlatList. Art decoded lazily |
| **Bundle** | Art budget ≤ 6 MB in the APK for the launch set; the rest downloads on demand (doc 11 §7) |
| **Battery** | No interval timers while backgrounded. Repaint the 1 s tick only on the visible screen |
| **Accessibility** | All targets ≥ 44 px (logger primary targets ≥ 48 px). Every control has an `accessibilityLabel`. Reduced motion stops the art animation and uses timing-only transitions. Text scales to 130% without clipping in the logger |
| **Privacy** | Training data is health data, so no values go in analytics params (only counts and booleans). Per-user scoped storage. Deletion purges every training collection |
| **Offline** | Every feature works offline. Sync is opportunistic |
| **Safety** | Nomzo workout proposals pass through parser validation (bounded sets, reps and rest; no medical claims). Beginner programs avoid max-effort singles |
| **Design** | DESIGN.md compliance: 10 px cards, hairlines, no shadows, Urbanist, Ionicons, Reanimated timing |

## 7. Dependencies and constraints
- **New first-party dependency:** `expo-keep-awake` (SDK 57-matched). This needs a native rebuild.
- **Firestore rules:** new validators for 5 collections, deployed **before** the app release.
- **Content:** about 300 instruction texts written by us; art licensing decision G-1 (doc 04).
- **Notification channel:** a new `rest_timer` channel. Channel ids are frozen once shipped.

## 8. Open product questions (for the gate)
1. Navigation variant A (5th "Train" tab) or B (no new tab)? See doc 07.
2. Training colour: Indigo, Teal or Graphite? See doc 08 and the prototype's toggle.
3. Art: CC BY-SA Workout Guide (G-1)?
4. Should Training analytics be Pro-gated beyond the existing monthly/yearly rule? **Recommendation: no.** Keep the same rule as the other reports.
5. Should the activity-multiplier overlap (doc 13 §6.6) be fixed now (changes every user's budget) or left documented? **Recommendation:** ship the session/steps overlap fix now and decide the multiplier question separately.
