# 16. Gym plan scenarios: a study before designing the flow

Status: study, 2026-12-10. Nothing here is built yet. This document is the reference for designing how Training decides **what a user trains today**: splits, rest, equipment and what happens when life gets in the way.

The training rules below are mainstream, widely taught guidance (for example in ACSM's resistance training position stands and the hypertrophy and strength literature summarised by coaches). They are defaults for an app, not medical advice. Section 11 lists what the app already does, so the design can reuse it.

---

## 1. The questions a plan has to answer

Every day the app opens, it needs answers to five questions:

| # | Question | Where the answer comes from |
|---|---|---|
| 1 | **Do I train today, or rest?** | Days per week + what was trained recently |
| 2 | **Which muscles?** | The split and where the user is in its cycle |
| 3 | **With what equipment?** | Where they train (gym, home dumbbells, bodyweight) |
| 4 | **Which exercises, how many sets and reps?** | Experience, goal, session length, history |
| 5 | **What changes next time?** | Progression: add reps, then weight; back off when stuck |

Today the app answers 3 silently, 4 and 5 well, and 1 and 2 only for people who set up a program.

---

## 2. Training principles the app should follow

### 2.1 Frequency
- Each muscle grows best when trained **about twice a week**. Once a week works but is slower.
- Beginners recover fast from small doses, so **full body 2–3 times a week** is the standard starting point.

### 2.2 Weekly volume (hard sets per muscle per week)
| Level | Sets per muscle per week | Notes |
|---|---|---|
| New (0–6 months) | 6–10 | Technique first; most progress comes from learning the lifts |
| Some experience (6–24 months) | 10–16 | Typical "intermediate" range |
| Experienced (2+ years) | 12–20 | Higher only with good recovery |

A "hard set" is a working set taken close to failure (about 1–3 reps left). Warm-up sets don't count.

### 2.3 Reps, load and rest between sets
| Goal | Reps per set | Rest between sets | Typical exercises |
|---|---|---|---|
| Strength | 3–6 | 2–4 min | Big compound lifts (squat, bench, deadlift, press, row) |
| Muscle (hypertrophy) | 6–12 (up to 15–20 on small muscles) | 1–2 min (2–3 on compounds) | Compounds + isolation |
| General fitness / fat loss | 8–15 | 45–90 s | Mixed; circuits allowed |
| Bodyweight | reps to near failure, or timed holds | 45–90 s | Push-ups, rows, squats, lunges, planks |

### 2.4 Recovery between sessions
- The same muscle needs **about 48–72 hours** before it is trained hard again. Big lower-body and back sessions sit at the longer end.
- **Training on consecutive days is fine** as long as the *muscles* differ (upper today, lower tomorrow).
- Most people should cap at **3 hard days in a row**, then rest.
- Light activity (walking, mobility, easy cardio) on rest days helps and does not break recovery.

### 2.5 Progression
- **Double progression** for most lifts: stay at a weight until all sets reach the top of the rep range, then add the smallest jump (2.5 kg / 5 lb; 1–2 kg for small dumbbell lifts) and drop back to the bottom of the range.
- **Linear** for beginners on big lifts: add weight every session while reps hold.
- **Stalls:** after about 3 sessions with no progress, reduce the weight by about 10% and build back.
- **Deload:** every 4–8 weeks, or after a stall streak, do a lighter week (about half the sets, or 10–20% less weight).

### 2.6 Session length
| Length | Exercises | Working sets | Suits |
|---|---|---|---|
| Short, ~30 min | 3–4 | 9–12 | Busy days, beginners, bodyweight |
| Normal, ~45 min | 4–5 | 12–16 | Most sessions |
| Long, ~60 min | 5–7 | 16–22 | Experienced, upper/lower and PPL days |

Rule of thumb: about **3 minutes per working set** (set + rest), plus 5–10 minutes of warm-up.

### 2.7 Session structure
1. **Warm-up** (5–10 min): light cardio, plus 1–3 ramp-up sets on the first big lift.
2. **Main compound** first, while fresh (squat, bench, deadlift, row, press).
3. **Secondary compound** (a different pattern or angle).
4. **Accessories / isolation** (curls, raises, calf work).
5. **Core or finisher** last (optional).

---

## 3. Movement patterns: the key to equipment swaps

A plan should be written as **movement patterns**, not fixed exercises. Each pattern has options for every equipment level, so one plan works in any place.

| Pattern | Commercial gym | Home dumbbells | Bodyweight |
|---|---|---|---|
| Squat | Back squat, leg press, hack squat | Goblet squat | Bodyweight squat, split squat |
| Hinge | Deadlift, Romanian deadlift, hip thrust | Dumbbell RDL, dumbbell hip thrust | Glute bridge, single-leg RDL |
| Lunge / single leg | Walking lunge, Bulgarian split squat | Dumbbell lunge, Bulgarian split squat | Reverse lunge, step-up |
| Horizontal push | Bench press, chest press machine | Dumbbell bench / floor press | Push-up (incline → standard → decline) |
| Vertical push | Overhead press, shoulder press machine | Dumbbell shoulder press | Pike push-up |
| Horizontal pull | Barbell row, cable row | One-arm dumbbell row | Inverted row (table or bar) |
| Vertical pull | Pull-up, lat pulldown | — (substitute a row variant) | Pull-up, chin-up, negatives |
| Arms | Cable curls and pushdowns | Dumbbell curls, overhead extension | Chin-up, diamond push-up, dip |
| Shoulders (isolation) | Cable / machine lateral raise | Dumbbell lateral raise | Pike hold, band if available |
| Calves | Calf raise machine | Dumbbell calf raise | Single-leg calf raise |
| Core | Cable crunch, hanging leg raise | Russian twist, weighted plank | Plank, dead bug, leg raise |
| Carry / conditioning | Sled, farmer carry | Farmer carry | Burpees, mountain climbers |

When the user changes place, **every exercise in today's plan swaps to the same pattern** at the new equipment level. Nothing else about the plan changes.

---

## 4. Split templates

A **split** is how the week is divided. Each template below lists who it suits, the cycle, which muscles each day hits and a suggested calendar.

### 4.1 Full body (2–3 days a week)
- **Suits:** new lifters, people with 2–3 days, anyone short on time.
- **Cycle:** A → B (→ C). Every session hits legs, push, pull and core.
- **Per session:** 1 squat or hinge, 1 push, 1 pull, 1 accessory or core. 3 sets each.
- **Frequency per muscle:** 2–3× a week.
- **Calendar (3 days):** Mon A · Wed B · Fri A, then next week Mon B · Wed A · Fri B.
- **Rest:** always at least one day between sessions.

### 4.2 Upper / Lower (3–4 days a week)
- **Suits:** some experience, 4 days (or 3 days rotating).
- **Cycle:** Upper A → Lower A → Upper B → Lower B.
- **Upper:** chest, back, shoulders, arms. **Lower:** quads, hamstrings, glutes, calves, core.
- **Frequency per muscle:** 2× a week on 4 days.
- **Calendar (4 days):** Mon Upper · Tue Lower · Thu Upper · Fri Lower.
- **Calendar (3 days):** rotation continues week to week (U L U, then L U L).

### 4.3 Push / Pull / Legs (3 or 6 days a week)
- **Suits:** some experience or experienced; 3 days (1× per muscle) or 6 days (2×).
- **Push:** chest, shoulders, triceps. **Pull:** back, biceps, rear delts. **Legs:** quads, hamstrings, glutes, calves (+ core).
- **Calendar (3 days):** Mon Push · Wed Pull · Fri Legs.
- **Calendar (6 days):** Push · Pull · Legs · Push · Pull · Legs · rest.
- **Watch:** 6 days is demanding; only for experienced users.

### 4.4 Hybrid: Upper / Lower + Push / Pull / Legs (5 days a week)
- **Suits:** experienced users with 5 days.
- **Cycle:** Upper · Lower · rest · Push · Pull · Legs · rest.

### 4.5 Body-part split ("bro split", 5 days a week)
- **Cycle:** Chest · Back · Shoulders · Arms · Legs.
- **Frequency per muscle:** 1× a week. Popular but less efficient for most people.
- **App stance:** support it when the user picks it, but never recommend it by default.

### 4.6 Home dumbbell (2–4 days a week)
- Full body or upper/lower, using the dumbbell column of section 3.
- Progression leans on reps and tempo once dumbbells max out (fixed sets at home).

### 4.7 Bodyweight (2–4 days a week)
- Full body each session. Progress by harder variations (incline → standard → decline push-up) rather than load.

### 4.8 Free choice ("I'll decide each time")
- No cycle. The user picks muscles every session.
- The app should still protect recovery: flag muscles trained hard in the last 48 hours and suggest ones that are rested.

---

## 5. Recommendation matrix: which split to suggest

| Days a week | New | Some experience | Experienced |
|---|---|---|---|
| 1–2 | Full body | Full body | Full body |
| 3 | Full body | Full body or Upper/Lower (rotating) | Push/Pull/Legs or Full body |
| 4 | Full body (3) + optional cardio day, or Upper/Lower | Upper/Lower | Upper/Lower |
| 5 | Upper/Lower + cardio day | Upper/Lower + 1 extra, or Hybrid | Hybrid (UL + PPL) |
| 6–7 | Cap at 4 strength days + cardio/rest | Push/Pull/Legs ×2 (warn) | Push/Pull/Legs ×2 |

Equipment does not change the split, only the exercises (section 3). A home-dumbbell user with 3 days still gets full body.

**Never recommend** more than 4 strength days to someone who said they're new, even if they asked for 6. Offer the extra days as cardio or active rest.

---

## 6. Fixed week vs rotation

| | Fixed week | Rotation |
|---|---|---|
| How it works | Each workout is tied to a weekday (Mon = Upper) | Workouts follow in order, whenever the user trains |
| Missed day | That workout is skipped this week | Nothing is lost; the next workout waits |
| Good for | People with a regular schedule | Shift workers, students, irregular weeks |
| Rest days | Set by the calendar | Set by recovery rules (section 7) |

**Recommended default: rotation.** Most people don't train on fixed days, and rotation never "punishes" a missed day. Fixed week stays available in settings.

---

## 7. Daily decision rules (what the Overview shows)

The Overview's main card needs exactly one answer per day. Proposed order of checks:

1. **A workout is in progress** → "Resume".
2. **Already trained today** → "Done for today" (with "Train again" as a secondary action).
3. **Has a split (rotation):**
   - Find the **next workout** in the cycle.
   - If its main muscles were trained hard **less than 48 h ago**, or the user has trained **3 days in a row**, or this week's goal is **already met** → **Rest day**: "Rest day · Next: Legs" with "Train anyway".
   - Otherwise → **Today: Pull · Back & biceps**, with Start.
4. **Has a split (fixed week):** today's weekday entry, or "Rest day · Next: <next weekday's workout>".
5. **Free choice:** "Suggested for today", built from the muscles that are most rested (longest since trained), with recovering muscles excluded.
6. **No history and no split:** first-workout card (already built).

"Train anyway" on a rest day always works. The app suggests; it never blocks.

### 7.1 Muscle recovery status (for chips and the body map)
| Status | Rule | Display |
|---|---|---|
| Recovering | Trained with ≥ 3 hard sets less than 48 h ago | Amber dot, "Recovering", not pre-selected |
| Ready | 48 h or more since trained, or light work only | Normal |
| Due | Not trained for 7+ days | Small "Due" tag, pre-selected first in free choice |

---

## 8. Scenarios (personas)

Each scenario lists the situation, what the app should do, and what exists today.

| # | Situation | What the app should do | Today |
|---|---|---|---|
| S1 | **New lifter, gym, 3 days.** Answers New / Commercial gym / 3 days. | Recommend Full body (rotation). Overview: "Today: Full body A". Start goes straight to the workout preview with 4 beginner exercises. | First-workout card exists; no ongoing split. |
| S2 | **New lifter, home dumbbells, 2 days.** | Full body, dumbbell exercises only. Rest day on non-training days is normal, not a warning. | Place filter exists but is hidden. |
| S3 | **Some experience, gym, 4 days, Upper/Lower.** Trains Mon and Tue, skips Wed, comes back Thu. | Rotation: Thu shows the next workout (Upper B). No "missed" guilt. | Works only if the user activated the Upper/Lower program. |
| S4 | **Experienced, PPL ×2, 6 days.** Trains 4 days in a row. | After 3 in a row, show Rest day with "Train anyway"; if they continue, keep the cycle. | No consecutive-day rule. |
| S5 | **Free choice user** trains chest Monday, opens the app Tuesday and picks chest again. | Chest chip shows "Recovering"; still selectable. Suggestion offers back or legs. | No recovery awareness. |
| S6 | **Travelling for a week** (hotel gym with dumbbells only). | Change "Training at" to Home dumbbells for the trip. Same split, exercises swap by pattern. Switch back after. | Changing place is buried in settings. |
| S7 | **Wants arms today**, off-plan, while on PPL. | "Choose exercises" still works. The off-plan session doesn't advance the rotation; tomorrow still shows the planned workout. | Rotation already ignores freestyle sessions. |
| S8 | **Returns after 3+ weeks off.** | Welcome-back note; first sessions at about 70–80% of previous weights; resume the cycle where it stopped. | No return-from-break handling. |
| S9 | **Trains twice in one day** (morning strength, evening cardio). | Second session allowed; cardio never counts as a strength day for rest rules. | Hero shows "Done for today"; "Train again" exists. |
| S10 | **Changes split** (Full body → Upper/Lower after 3 months). | Settings → Split. Start the new cycle at its first workout; keep history and progression per exercise. | Switching programs exists. |
| S11 | **Sore or injured** (e.g. shoulder). | Option to exclude a body area for a period. Exercises using it are swapped or hidden. | Not supported. Lower priority. |
| S12 | **Week goal already met** (3/3 by Thursday). | Show "Goal reached · Rest or light cardio"; "Train anyway" available. | Not handled. |
| S13 | **Skipped intro** (no experience, place or split). | Treat as some experience, commercial gym, free choice. Gently offer "Set up your plan" on the Overview once they've logged 2 workouts. | Partly (experience null = not beginner). |
| S14 | **Backdates a past workout.** | It counts for recovery and rotation as if done on that date. | Backdating exists; rotation ignores backdated sessions. Needs a decision. |
| S15 | **Cardio-only day** (run, bike). | Not a strength day; doesn't move the split; doesn't make muscles "Recovering". | Cardio flow exists. |

---

## 9. Edge cases to settle in the design

1. **Week boundary:** goals and "days in a row" use the Mon–Sun week already used by "This week".
2. **Late-night sessions:** a session started at 23:30 belongs to the day it started.
3. **Partial sessions:** a workout finished with under half its sets done still counts as done for rotation, but recovery uses the sets actually done.
4. **Deleted sessions:** removing a session should undo its effect on rotation if it was the latest.
5. **Very short history:** with fewer than 2 sessions, don't show "Due" tags; everything is "Ready".
6. **Program finished** (8 weeks): suggest repeating with heavier start weights or moving up a level.
7. **Equipment missing for a pattern** (vertical pull at home with no bar): substitute the nearest pattern (row variant) and say so on the card.

---

## 10. What the user is asked, and when

Keep onboarding short. Every question must change what the app does.

| Question | Asked in | Default if skipped |
|---|---|---|
| How much have you lifted before? | Intro (built) | Some experience |
| Where do you train? | Intro (built) | Commercial gym |
| How many days a week? | Intro (built) | 3 |
| How do you like to split your training? | **Intro (new)**, pre-selected from section 5 | Free choice |
| How long are your sessions? | Later, in settings (default Normal ~45 min) | Normal |
| Main goal (muscle, strength, general fitness) | Later; reuse the main app goal if it exists | Muscle |

---

## 11. What the app already has (reuse, don't rebuild)

| Capability | Where | Notes |
|---|---|---|
| 6 program templates | `src/features/training/data/programTemplates.ts` | Full Body Beginner (3d), Upper/Lower (4d), Push·Pull·Legs (3d), Beginner Strength 5×5 (3d), Bodyweight Basics (3d), Dumbbell Only (3d). Each has days of exercises, level, weeks and progression mode. |
| Fixed week and rotation schedules | `services/schedule.ts` | `resolveScheduledProgramDay`, `resolveTomorrowProgramDay`, `shouldAdvanceRotation` (freestyle and backdated sessions don't advance). |
| Rest-day and planned heroes | `screens/TrainingDashboardScreen.tsx` | States: resume, done, planned, rest, focus, first. |
| Progression engine | `services/progressionEngine.ts` | linear / double / volume / amrap rules, deload after 3 stalls at 10%, default 3 sets × 8–12. |
| Places and equipment | Gym profiles + `activeGym` | Exercise pools already filter by the active place. |
| Focus guess | `services/sessionBuilder.ts` `suggestFocus` | Rotates push → pull → legs from the last session only. Replaced by section 7 rules. |
| Muscle stats | `services/muscleAnalytics.ts` `computeMuscleStats` | Basis for recovery status (section 7.1). |
| Weekly goal | Training settings `weeklyWorkoutGoal` | Used by "This week" and the intro. |

### Gaps this study identifies
1. No split question; most users never get a cycle or rest days.
2. Recovery status per muscle doesn't exist.
3. "Training at" place is invisible in the workout flow.
4. Programs are fixed exercise lists, not movement patterns, so they don't adapt to equipment (only the separate Dumbbell and Bodyweight programs do).
5. No rules for consecutive days, a met weekly goal, or returning after a break.
6. No session-length setting.

---

## 12. Open questions for the design step

1. Should picking a split **activate a program** (reusing the existing templates as-is), or should we generate the plan from **patterns + split** (section 3 + 4) so equipment swaps work everywhere? The first is faster; the second is the right long-term model.
2. Rotation as the default for everyone, with fixed week as an option? (Recommended: yes.)
3. Rest-day rules: soft suggestion only ("Train anyway" always shown)? (Recommended: yes.)
4. Do backdated sessions count for recovery and rotation? (Recommended: recovery yes, rotation yes if it matches the planned workout.)
5. Should "Recovering" muscles be hidden from suggestions or only marked? (Recommended: marked, not hidden.)
6. Is the body-area exclusion (injury, S11) in scope for this round? (Recommended: later.)
