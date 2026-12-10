# UX audit — summary (2026-12-10)

Rules: 120 paraphrased rules from 31 @startuxdesign posts (`startux-rules.md`) plus the app's own `DESIGN.md`. Audited live on the Expo web build at 375×812 (read-only) and from code where a state needed a commit.

| Group | File | Findings | High | Medium | Low |
|---|---|---|---|---|---|
| A — Today, meal logging, Water, Steps, Weight, BMI | `findings-A-today-trackers.md` | 76 | 7 (6 distinct) | 33 | 36 |
| B — Nomzo, Insights, Profile | `findings-B-nomzo-insights-profile.md` | 66 | 7 | 23 | 36 |
| C — Training, app onboarding & auth | `findings-C-training-onboarding.md` | 102 | 18 | 44 | 40 |
| **Total** | | **244** | **32** | **100** | **112** |

Spot-checked against code: C-20 (`Chip.tsx:50` selected only for neutral tone), B-22 (`metricTip.ts` hard-coded "A glass more"), A-50 (Steps gear calls Android-only `openHealthSettings`).

## Root causes (fix these and many findings close at once)

1. **Weight has three sources of truth** — goals-form 95 kg, last log 87 kg, Insights "–". Breaks the Weight hero, weigh-in prefill, Profile plan progress, BMR, Training Progress (A-12, A-59, A-60, A-68, B-23, B-35, B-43, C-62).
2. **Missing data counted as failure / partial days as averages** — Insights hero, radar, calorie tip, "in zone" counts, Training streaks and "needs focus" after one session (B-17, B-18, B-19, B-21, B-28, C-12, C-15, C-66).
3. **`Chip` selected state invisible for non-neutral tones** — active gym, past-workout presets, program days (C-20, C-22, C-40).
4. **Colour meaning is diluted** — green add buttons, green/blue on BMI, steps, notifications, goal tiles; indigo as an undefined domain colour; several primary button colours (A-10, A-23, A-28, A-53, B-2, B-32, B-42, C-5, C-17, C-79, C-82).
5. **Tap targets under 44 px**, worst where taps write data (meal stepper 22 px, steps "−1k" 32 px, switches 40×20) (A-2, A-55, B-57, C-50).
6. **Jargon and internal labels** — "C2 calorie add-back", "Trajectory destination", BMR/TDEE, RIR, MET, "Calorify" (B-37, B-44, A-74, C-60, C-71).
7. **Duplicated routes and settings** — two Settings hubs, gear = row, two reminders screens, training profile vs app profile, many Training entry points (B-36, B-62, C-9, C-10, C-76).
8. **Unit and format drift** — kcal/cal, mL/ml, 3,300/3300, macro order, meal order (A-6, A-27, A-34, A-44).
9. **Cardio treated as strength** — 30-min run shows 1 min, ~6 kcal, 0 kg, quad sets (C-56, C-58, C-60).
10. **Accessibility tree leaks** under overlays and collapsed grids (A-19, A-39).

## Top 15 to fix first

| # | ID | Fault | Why first |
|---|---|---|---|
| 1 | A-59 / B-35 / C-62 | Weight shows 95 kg everywhere though last weigh-in is 87 kg | Wrong numbers on 4 screens + plan progress |
| 2 | C-20 / C-40 | Selected chips invisible in Training | One-line fix, unblocks several screens |
| 3 | C-47 | Finishing drops filled-but-unticked sets | Silent data loss |
| 4 | A-40 | Beer/wine count 100% toward water | Health-misleading |
| 5 | B-22 / B-21 | Water tip "a glass more" when 3 L short; calorie average from one partial day | Wrong advice |
| 6 | B-17 / B-18 | Cheering mascot on "0 of 4 days"; radar of zeros | First impression of Insights |
| 7 | C-78 / C-89 / C-91 | Onboarding: back to "Create account" after sign-up; "Skip" exits; progress 100% early | New-user funnel |
| 8 | B-13 | Nomzo AI errors are plain red text with no recovery action | Breaks CLAUDE.md contract |
| 9 | A-2 | 22 px meal stepper writes synced data on each tap | Mis-tap edits real data |
| 10 | C-68 | Gym tools grid collapses, text wraps letter by letter | Visibly broken |
| 11 | A-50 | Steps gear does nothing; no way to edit step goal there | Dead control |
| 12 | A-11 | BMI tile opens Weight tracker with no BMI | Dead end |
| 13 | C-56 | 30-min run recorded as 1 min / 6 kcal / quad sets | Wrong data |
| 14 | A-1 / C-7 / C-8 | Gym card ignores selected date; "Aga…"; "Train again" means two things | Today entry confusion |
| 15 | B-1 | Same protein chips after every Nomzo reply | Recognition over recall |

Quick wins (copy/token only): B-37 "C2", A-6 kcal/cal, B-44 / A-74 jargon, C-55 "1 exercises", C-71 / B-63 "Calorify", A-23 green calorie icon, C-14 / C-57 pluralisation and wrapping.

## Not covered

Barcode/AI photo results, live workout (code only), circuit/recovery/superset flows, several Training sub-screens (Recovery, Circuits, Journal, Medals, Measurements, Recap, Compare), Pro screen, reminder time pickers. Device-only checks: C-77, C-89, sheet animation timing.
