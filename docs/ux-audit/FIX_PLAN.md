# UX audit — fix plan

Source: `AUDIT.md` + `findings-A/B/C-*.md` (244 findings). Fixed in phases; each phase = up to 3 Sonnet builders on disjoint files, then Opus review, `tsc` + targeted tests, local commit (no push). Final phase: full code review of the whole diff.

## Phase 1 — wrong data and broken controls (High)
- **1a Weight & BMI** — one "current weight" source (latest logged weigh-in, profile weight only as fallback) used by the Weight tracker, weigh-in prefill, Today weight/BMI tiles, Insights weight card, Profile plan card, Training Progress weight tile; BMI section in the weight tracker; weigh-in sheet fixes. IDs: A-11/A-69, A-12, A-59–A-68, B-23, B-25, B-26 (weigh-ins), B-35, B-43, C-62.
- **1b Insights honesty** — count logged days only; label partial today; water tip from the real gap; radar fallback; mascot by result; same-day comparisons; empty-state actions; chart/tooltip/units; strength card copy. IDs: B-17–B-22, B-24, B-26 (water), B-27–B-34.
- **1c Training correctness** — Chip selected state; finish with filled sets; one horizontal gesture; cardio duration/kcal/volume; tools grid; Today training card (selected date, label, "Train again" behaviour); intro commits on finish; consistent counts; routines empty state; routine Save state; discard guard. IDs: C-1, C-2, C-7, C-8, C-12, C-20, C-22, C-23, C-36, C-37, C-40, C-44, C-47, C-49, C-56, C-58, C-60, C-68, A-1, A-8, A-9.

## Phase 2 — Today, meal logging, trackers
- **2a Today + meal logging** — A-2–A-7, A-13–A-20, A-27–A-39 (A-31 partial).
- **2b Water + Steps** — A-40–A-58.
- **2c Notifications + Nomzo chat** — A-21–A-26, B-1–B-16.

## Phase 3 — Profile, settings, Training polish
- **3a Profile & app settings** — B-36–B-61, A-70–A-76.
- **3b Training settings, places, library, routines, programs** — C-3–C-6, C-10, C-11, C-13–C-19, C-21, C-24–C-35, C-38, C-39, C-42, C-43, C-45, C-46, C-63–C-67, C-69–C-76, B-62–B-66.
- **3c Live session, complete, history** — C-48, C-50–C-55, C-57, C-59, C-61.

## Phase 4 — onboarding and auth
- C-78–C-92, C-94–C-102.

## Phase 5 — final code review of the whole diff, fixes, full verification.

## Not done (product decisions — need the owner)
- **C-9** Overview newcomer redesign — owner reverted this work on 2026-12-10 and kept the current Overview.
- **C-93** Cut onboarding from 15 to ~10 screens — screens were approved one by one.
- **C-41** Equipment-aware plans — waits on the open questions in `docs/training/16-gym-plan-scenarios.md`.
- **B-62** Merge the Training "Settings" hub into app settings — restructure; only retitle/copy fixes are done.
- **A-20** Real global search — only relabelled as "Log food".
- **A-31** Online food search fallback — needs a product decision on Open Food Facts text search.
- **C-69** Remove the duplicate calculators — kept.
- **B-61** Pro/pricing page — no Pro screen exists.
- **C-77, C-89 timing** — need a device check.

## Status (2026-12-11)
Done, committed locally on feature/training-module (not pushed): f4676c6 (phase 1), 6ab9fba (2), 9340b9b (3), 5a75790 (4), 94e854c (code-review fixes).
Verification: `tsc` clean; jest 288 suites / 1973 tests pass; eslint 0 errors on changed files; web smoke check of Today, weight/BMI tiles, Weight tracker.

Still open (beyond the owner-decision list above):
- A-13 week starts on a fixed weekday (needs a dateUtils decision), A-48 one shared bottom-sheet, A-71 focus the calorie field, A-76 tab bar on sub-screens (no overlap found in code — device check).
- B-40 "N of 17 unlocked", B-46 water goal in litres, B-60 last-sync time.
- C-15 muscle-figure contrast, C-28 carry muscle selection back, C-55 duration in the bubble text, C-76 duplicate name/age/height in the Training profile.
- C-85 disabled-button style + email hint, C-98 Pace row for maintainers, C-99/C-100 wheel rounding, 44 px rows and tap-to-type age, C-102 first-meal tip buttons.
- Device checks: C-77, C-89, rest/back timing; full-suite render benchmarks can time out under load (pass alone).
