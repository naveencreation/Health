# Training module — STATUS (master tracker)

> Read this first if you are picking the work up. It is the single source of truth for phase, decisions, verified file state, and next actions.

## Current phase
**Stage 7: Review, fix, art rework and UI/UX pass (2026-12-07, Opus review / Sonnet build).** This supersedes the Stage 6 claims below. An independent review found defects that the Stage 6 gate had missed, and all of them are now fixed with tests.

**Correctness fixes**
| ID | Defect | Fix |
|---|---|---|
| C1 | Starting any workout silently wiped the live draft | `startDraft` returns a conflict. `useStartWorkout` shows a sheet: Resume · Finish & start · Discard & start. The Ria card is disabled after it starts |
| H1 | Add-burn default compared against `'light'` | Now compares against `'lightly_active'` |
| H2 | Backdated `endedAt` was set to now, so kcal came out at about 0 | `endedAt = start + duration` |
| H3 | `set(merge:true)` never cleared removed fields | Full-document `set` |
| H4 | Double-tap Finish, and rotation advancing for any session | `finishingRef` guard. The rotation advances only for the scheduled routine |
| Guest race | Guest training data was wiped on register | Migration runs in the auth listener before `currentUser` changes |

**Other fixes**
- Notification overlays now minimise the live layer first.
- Cloud sync is debounced and pulls incrementally by `updatedAt`. It no longer syncs on every keystroke.
- The add-burn toggle applies from today onward.
- AI workout exercises are resolved through an injected catalogue.
- Services no longer import features. Shared types moved to `src/types/training.ts`.
- `training_*` rows in the Movement card are read-only and link to the session.
- Empty finishes are not saved.
- Rest expiry works while minimised.
- Step overlap covers both days of a workout that crosses midnight and uses the same 0.04 kcal/step factor.
- Logout clears synced training data.
- kg/lb conversions no longer drift.
- `BottomSheet` ignores taps while it is closing.
- Week buckets are DST-safe.
- UI caps match the rules (40 exercises, 30 machine steps).

**Exercise art**
- Lines are now readable: a same-colour stroke boost scaled to the rendered size.
- A frame is skipped only when its line weight is at least 1.35× the others.
- True 1.56 s cross-fade in a single `Svg`.
- Thumbnails are bundled synchronously, so the glyph no longer flashes.
- Art data went from 19.66 MB to 9.6 MB raw, and the Android Hermes bundle from 21 MB to 17.6 MB.

**UI/UX, every screen**
- **Live session:** single-line 52 px set rows; the keypad's first key replaces the value; the rest dock sits above a fixed action bar; the timer is local to the dock; ⋯ menus, confirms and undo; inset-aware pill.
- **Shared:** a keyboard-aware `BottomSheet`.
- **Hub:** keeps sub-screen state; deduplicated navigation; `sessionDetail` deep link.
- **Formatting:** human dates and durations everywhere.
- **Strength analytics:** the 6M/1Y range bug is fixed.
- **History:** a week-grouped `SectionList`.
- **Completion:** kcal is shown in terracotta.
- **Design-system alignment:** tokens, `borderCurve`, 44 px targets, and correct back labels.

**Verification (sequential)**
- `tsc`: 0 errors.
- Jest: see the commit message for the final count.
- Lint: 0 errors and 155 warnings. Generated art files are now eslint-ignored, and test files allow `jest.mock` hoisting.
- `expo export --platform android`: 17.6 MB.

**Still open**
- Physical-device QA: keyboard inside sheets, the live-session layout at 360 px, the art animation, and the Doze rest notification.
- `firestore.rules` deploy. The owner will run it.
- Two-device sync.

**Stage 6 (superseded)**
**Stage 6 Complete — Implementation, Code Review, Integrity QA & Sequential Release-Gate Verification Passed (2026-12-07):**
- **96 / 96 approved features complete** in production code (see `FEATURE_AUDIT.md`): **302 / 302** Workout Guide entries authored with original instructions/cues; prototype visual & interactive parity applied across `TodayScreen`/`TrainingTodayCard`, `TrainingHubScreen` top tab strip, `TrainingDashboardScreen`, `StartWorkoutSheet`, `LiveSessionScreen` + `NumericKeypadSheet` + `SetRow`, `RoutinesProgramsScreen`, `WorkoutCompleteScreen`, `SessionDetailScreen`, `StrengthAnalyticsScreen`, `MuscleHeatmapScreen`, `TrainingToolsScreen`, `RiaWorkoutCardView`, and `AnalyticsScreen` Insights card.
- **Sync, Lifecycle & Review Closures:** `syncBarrier` (`isTrainingSyncBlocked` + `beginTrainingSync`) guards across collection writes and live draft writes, per-`uid` write & flush mutexes, unmount/logout/erasure timer cleanup, `firestore.rules` 1:1 field & length parity (`120`-char gym profile cap, `150`-char routine/session/exercise caps, `86400s` duration cap), `0` Critical / `0` High Code Review findings remaining (`CODE_REVIEW.md`), and all `D-01`–`D-05` + priority `D-06` QA defects resolved (`INTEGRITY_TEST_REPORT.md`).
- **Final Sequential Verification (Post-Final-Edit):**
  1. `npx tsc --noEmit`: **0 errors**
  2. `npx jest --runInBand --detectOpenHandles`: **218 / 218 suites passed, 1,417 / 1,417 tests passed, 1 / 1 snapshot passed, 0 open handles**
  3. `npx eslint` (training & modified app files): **0 errors** (`149` non-blocking warnings)
  4. `npx prettier --check` (handwritten training & modified files): **All matched files use Prettier code style!**
  5. `npx expo export --platform android`: **Exited 0** (`1,813` modules, `21MB` Android Hermes bundle)

### Continuation / Release-Gate Checklist
- [ ] Physical-Device QA & Rules Deploy (external to Jest/Metro): deploy updated `firestore.rules`, verify two physical devices editing offline and reconnecting in both orders, verify rest notifications under Android Doze, verify `expo-keep-awake` / >6h session recovery, and smoke-test live sessions + Scan FAB camera handoff on physical Android hardware.
- [x] Validate logout/erasure integration and local queue/draft writes against `syncBarrier` (automated multi-account/erasure & concurrent queue suites passing with 0 open handles).
- [x] Audit and classify every one of the 96 approved features against code and milestones (`FEATURE_AUDIT.md`: 96 / 96 Complete).
- [x] Implement remaining gaps and align production UI/UX views and interactions with `docs/training/prototype/index.html` and screenshots.
- [x] Complete independent Code Review (`docs/training/CODE_REVIEW.md`) + fix loop.
- [x] Complete independent QA & Integrity Testing (`docs/training/INTEGRITY_TEST_REPORT.md`) + fix/retest loop.
- [x] Run TypeScript, full Jest, ESLint, Prettier, and Android export sequentially on the final clean working tree.

---
### Historical Status Log (Archived Below)
**Exercise details (2026-12-06):** History now displays the best completed working set per session, and records show best set volume and reps by recorded weight. ExerciseDetailScreen suite passed (2 tests) after TypeScript. Historical bodyweight is not stored on sessions, so these remain partial pending accurate bodyweight history and bodyweight-only record review.

**Parallel implementation latest (2026-12-06):** Catalogue: 183 curated of 302, 119 fallback; full metadata and content review remain. Named machine increments are configurable and selected per exercise/gym for live keypad and progression, with global fallback (3 targeted suites, 9 tests passed after TypeScript). Custom edit navigation passed its integration test. Cloud lifecycle issues remain open; changed Firestore rules have not been deployed. Earlier progress notes below are historical where superseded.

**Parallel implementation update (2026-12-06):** 153 catalogue exercises now have individually written content; 149 use fallback text and require review. Built-in hide/show and custom edit/archive/restore are wired through existing user-scoped stores, with focused search and screen checks passing; cloud lifecycle acceptance remains open. Workout completion now shows protein remaining and links to today’s food log (4 targeted tests). Shared TypeScript passed; gym editor/schema tests passed (8), and custom visibility/search/navigation regression suites passed. Named machine increments are saved but not yet connected to exercise logging.

**Parallel implementation (2026-12-06):** Custom exercise edit and archive/restore are wired through the existing save path and archived library filter; built-in hiding and lifecycle acceptance remain open. Gym editor now saves dumbbell range, available preset bars and named machine increments; integration of named increments into live logging remains open. 1RM optional RPE and RPE target-load calculators implemented. Shared TypeScript passed; custom lifecycle/library/hub suites passed (4 tests), gym editor/schema suites passed (7 tests), and calculator suite passed (3 tests). Firestore rules changed locally and are not deployed.

**Catalogue continuation, third batch (2026-12-06):** Added nine exercise-specific entries for rows, pulldowns, weighted pull-up, shrug and good morning. 73 of 302 entries are curated; 229 use fallback text. TypeScript passed followed by the catalogue suite (4 tests passed). Features 1.1 and 2.4 remain partially implemented.

**Catalogue continuation, second batch (2026-12-06):** Added specific instructions for decline bench press, weighted push-up, Arnold press, front raise, rear-delt fly, reverse pec deck, hack squat, standing calf raise and seated calf raise. 64 of 302 entries are curated; 238 use fallback text. TypeScript passed followed by the catalogue suite (4 tests passed). Features 1.1 and 2.4 remain partially implemented.

**Catalogue continuation (2026-12-06):** Added movement-specific instructions for machine chest press, pec deck, seated dumbbell press, cable lateral raise, one-arm dumbbell row, assisted pull-up, seated leg curl, step-up and cable curl. 55 of 302 entries are curated; 247 still use generic fallback instructions. `npx tsc --noEmit` passed followed by the catalogue integrity suite (4 tests passed). Features 1.1 and 2.4 remain partially implemented.

**Catalogue implementation in progress (2026-12-06):** Added original movement-specific steps and cues for incline bench press, seated cable row, walking lunge and side plank. 46 of 302 manifest entries now have curated content; 256 still use generic fallback instructions, and metadata review remains outstanding. `npx tsc --noEmit` passed, followed by the targeted catalogue integrity suite (3 tests passed). Features 1.1 and 2.4 remain partially implemented. Release blockers below remain open.

**Release blockers:** Verify logout and account-erasure integration with in-flight Firestore operations; prevent and test concurrent local queue and draft writes during logout/erasure; complete real multi-device sync testing; investigate the Jest open-handle warning. These remain open until tested and resolved before release verification.
### Continuation checklist
- [ ] Device QA: two devices editing the same session offline and reconnecting in both orders; workout add-back and moved/deleted sessions after sync; rest notifications after backgrounding and Doze; account switch, logout and erasure during pending sync on real devices.
- [ ] Validate logout/erasure integration and local queue/draft writes against the new sync barrier; its unit tests do not establish full lifecycle safety.
- [ ] Sync and isolation acceptance: queue concurrency unit tests pass; delayed provider pulls, account switches, logout/erasure, and real multi-device behavior still require tests and review.
- [ ] Audit and classify every one of the 96 approved features against code and milestones.
- [ ] Implement gaps and compare every production view and interaction with the approved prototype.
- [ ] Exercise the complete workout, history, and analytics flow.
- [ ] Run TypeScript, full Jest, ESLint, formatting, and Android export sequentially on the final tree.
- [ ] Update the feature matrix and handover with evidence and any device-only QA remaining.

**Daily-log reconciliation update:** Cloud/local sessions are now reconciled to training activity rows after both training and daily-log hydration. Unit tests cover downloaded, moved and deleted workouts, add-back changes and idempotence. TypeScript and 58 focused health/sync/reconciliation tests passed. Additional tests cover local account erasure isolation, a keyed account switch and a delayed cloud pull. Preset profiles and initial metadata use epoch timestamps so they do not defeat existing cloud values on a new device. Logout/erasure while a Firestore operation is in flight is not yet proven safe; do not regard sync acceptance as complete.

**Latest sync continuation:** Training providers are now keyed to the signed-in scope so account switches remount their state. Cloud sync is single-flight per provider, discards a pull if a local mutation occurred during it, and checks Firestore timestamps in a transaction. Queue operations carry unique identifiers so a replacement cannot be removed by an earlier flush. `npx tsc --noEmit` passed and `trainingSync.test.ts` passed (7 tests). These changes still need provider-level account-switch, delayed-pull, logout/erasure and multi-device integration tests; queue persistence and cloud-to-daily-log reconciliation remain under review. The full feature and prototype audit, end-to-end check and final sequential verification remain outstanding.

**Audit in progress (Codex continuation):** The M12 integrations listed below are present in the working tree, so the earlier M12 checklist is stale. Their completeness has not yet been established against the 96-feature matrix or prototype. TypeScript passed after correcting the optional session hook. The first full Jest run had 200 passing and 5 failing suites; Today, AI registry and AI hook failures were fixed and passed targeted reruns; a disabled workout reminder fixture was corrected, and a fresh full run is in progress. The requested scoped ESLint run reported 0 errors and 94 warnings. Android export succeeded before subsequent edits and must be repeated. Offline sync concurrency and hydration are under review; queue retention and concurrent enqueue protections were added, but overlapping sync/pull and account-switch races still need investigation. Do not consider any milestone fully verified based solely on this tracker.

**Stage 6 Production Implementation — Milestones M1–M11 Implemented & Verified on `feature/training-module` (Paused at M12 per User Instruction).**
- Branch `feature/training-module` created cleanly from `refactor/untangle` (`5a4d4e1`), leaving release `1.0.1` unaffected.
- **Completed & Verified Milestones (`M1`–`M11`):** Tokens/keys/Option B `SlideInSubScreen` host (`M1`), `302` Workout Guide SVG exercise compilation (`5.57 MB` gzip) + `THIRD_PARTY_NOTICES.md` + search & catalogues (`M2`), pure math/PR/progression/plate/warm-up/analytics services (`M3`), Firestore `hasOnly` rules + sync + Option C2 `DailyLog` bridge (`M4`), Exercise Library/Detail/Custom + Body Map Explorer/Heatmap (`M5`–`M6`), Live Workout Session + crash recovery + Wall-Clock Rest Timer + notifications + `WorkoutCompleteScreen` (`M7`–`M8`), Routines & 6 Program Templates + Weekday/Rotation scheduler (`M9`), Dashboard/History/SessionDetail/Analytics/Calculators + 18-route `TrainingHubScreen` (`M10`), Training Settings/Gym Profiles + `ProfileScreen` links (`M11`).
- **Remaining:** `M12` (Calorify ecosystem integration: `TrainingTodayCard` on `TodayScreen`, root providers + `ActiveWorkoutPill` + `LiveSessionLayer` + `'training'` notification route in `App.tsx`, `AnalyticsScreen` summary, `MovementTrackerCard` Strength handoff, Nomzo AI `<training_context>` + `propose_workout`, strength achievements) and final full-repo verification + bundle build check.
- **No git commit, push, merge, Firestore rules deploy, or publish performed.**

## Working rules (from the user)
- **Docs:** everything is written under `docs/training/`. The prototype is in `docs/training/prototype/`.
- **References:** reference clones live outside the repo, in `D:\Code\Naveen\Personal\_reference\`:
  - `naveencreation_GymMane`
  - `yuhonas_free-exercise-db`
  - `everkinetic_data`
  - `bryllim_workout-guide`
  - `HichamELBSI_react-native-body-highlighter`
  - `AlexMollard_Open-Exercise-Art`
- **No GPL code:** no GymMane code is copied or translated. GymMane is GPL-3.0-only plus §7(b) attribution and is written in Dart.
- **Local prototype:** everything under `docs/training/prototype/` must work locally via `file://` (`index.html`) with no external network calls.
- **Approved Production Target:** Branch **`feature/training-module`** (preserving `refactor/untangle` and Nomzo 1.0.1 untouched), started **only after explicit approval of the finalized Option B prototype**.

## Deliverables (verified on disk)

| # | File | State | Notes |
|---|---|---|---|
| 01 | `01-codebase-analysis.md` | done | Verified present (24.5 KB) |
| 02 | `02-feature-inventory.md` | done | Verified 141 rows (96 in IMP+IMPR scope: 31 P0, 46 P1, 19 P2); rest default aligned to 120 s / 90 s |
| 03 | `03-gap-analysis.md` | done | Verified present |
| 04 | `04-licensing-analysis.md` | done | Verified present |
| 05 | `05-product-requirements.md` | done | Verified present |
| 06 | `06-user-journeys.md` | done | Verified present |
| 07 | `07-navigation-flow.md` | done | Finalized Option B architecture, internal Training navigation, `LiveSessionLayer`, Android back table |
| 08 | `08-design-specification.md` | done | Finalized Indigo `#4F46E5` accent, `DESIGN.md` component & motion specs |
| 09 | `09-screen-inventory.md` | done | Updated for Option B slide-in hub & C2 calorie labeling across 21 + 5 screens |
| 10 | `10-component-inventory.md` | done | Updated for Option B (`OverlayContext` `trainingHub`, zero BottomNav/Header bar changes) |
| P | `prototype/index.html` (+ `css/`, `js/`, `tools/`, `screenshots/`) | done | Finalized Option B + Indigo `#4F46E5` + Option C2 `file://` prototype (`26` views, internal Training nav, `32` verified screenshots across `390×844`, `360×780`, `428×926`, desktop) |
| 11 | `11-technical-architecture.md` | done | Module structure, provider tree, rest alarms, <= 6 MB art pipeline, Nomzo AI & gamification hooks |
| 12 | `12-data-models.md` | done | TypeScript interfaces, MIT body-map slug mapping, 9 pure training math/progression/rest/calorie formulas |
| 13 | `13-storage-and-sync.md` | done | Offline storage keys, Firestore subcollections + `hasOnly` rules, LWW sync, `DailyLog` bridge, step-overlap algorithm |
| 14 | `14-implementation-plan.md` | done | 12 dependency-ordered milestones (`M1`–`M12`) + complete 141-row feature traceability matrix |
| 15 | `15-testing-strategy.md` | done | `tsc` -> Jest -> lint -> bundle pipeline, domain unit specs, schema parity, Jest mock gaps, physical-device QA |

## Key research findings (verified in source)

**GymMane basics**
- Flutter, one `ChangeNotifier`, and one JSON blob in SharedPreferences.
- 515 exercises, 13 programs, 6 set kinds, 5 progression rules, 12 calculators.
- Rest timer uses wall-clock time plus an alarm notification.

**GymMane licensing**
- Exercise text is partly unattributed **ExerciseDB** content (188 IDs and 782 instruction lines verbatim). **Do not use.**
- Body map and ~88 art files have **no stated source**. **Do not use.**

**Clean asset sources (verified in `prototype/assets/`)**
- **Art:** Workout Guide, 42-exercise subset × 3 SVG frames (`frame-1..3.svg`), CC BY-SA 4.0 (`ATTRIBUTION.md`, `LICENSE-ASSETS`, `manifest.subset.json` with per-frame attribution). Upstream repo has 302 exercises.
- **Body map:** `react-native-body-highlighter` paths (`bodyFront.ts`, `bodyBack.ts`, `bodyFemaleFront.ts`, `bodyFemaleBack.ts`), MIT (`LICENSE` present). Exact SVG `viewBox` verified from upstream `SvgMaleWrapper.tsx` / `SvgFemaleWrapper.tsx`.
- **Fonts & Icons:** Urbanist (5 weights) & Ionicons `.ttf` + `ionicons-glyphmap.json` present locally.
- **Exercise text:** `free-exercise-db` is tainted (scraped images/text). We author our own original instructions and cues.

**Calorie double counting (verified in Calorify source)**
- `src/services/domain/stepMetrics.ts` (`dayBurnKcal`) adds `workoutBurnKcal + stepBurnKcal` with no time-window overlap check.
- `src/features/nutrition/services/nutritionAnalytics.ts` (`extractLogNutrition`) sums `activities` only and omits `steps`.
- On top of that, `src/services/domain/plan.ts` already includes an activity multiplier (`1.2`–`1.725`). Resolution & owner option documented in `13-storage-and-sync.md` §6.

## Decisions locked (Approved by Owner 2026-12-06)
- **D1. Navigation — Option B:** Preserve Calorify's bottom bar (`Today · Nomzo · [Scan FAB] · Insights · Profile`) unchanged. Today hosts a dedicated **Gym & Training card** that opens the Training Hub via `SlideInSubScreen`, with internal section navigation inside Training and Android Back walking cleanly back inside Training before returning to Today.
- **D2. Training colour — Indigo (`#4F46E5`):** Single locked training accent across buttons, progress fills, body map, and active workout pill.
- **D3. Session storage:** Dedicated per-user Firestore subcollections (`workoutSessions`, `routines`, `customExercises`, `gymProfiles`, `trainingMeta/state`); completed sessions write one idempotent summary row into `DailyLog.activities`.
- **D4. Calories — Refined Option C2:** Preserve `plan.ts` TDEE multipliers (`1.2`–`1.725`); deduct Health Connect step overlaps inside session windows; expose configurable `"Add workout burn to Today's kcal"` (default **Off** when TDEE multiplier covers regular training, **On** for sedentary/light); distinguish measured (`Health Connect`) vs estimated expenditure across Today, Insights, and Training.
- **D5. Live session & `expo-keep-awake`:** Owned by `TrainingSessionProvider` above tab switches; persistent floating pill survives tab switches & Scan FAB; SDK 57 `expo-keep-awake` approved (active only when live workout is expanded).
- **D6. Assets & Attribution:** Workout Guide CC BY-SA 4.0 illustrations (`~120` core bundled + `~180` on-demand within `<= 6 MB` budget) + equipment glyph fallback + MIT body-map paths + original instructions authored by us; no third-party unknown/GPL assets.
- **D7. Default rest timer:** Standardized to **120 s compound / 90 s isolation**, customizable globally, per exercise, per routine, and during an active workout (`−15/+15 s`, custom rest adjust).
- **D8. Feature scope & Git branch:** Approved **96** `IMP+IMPR` features with zero v1 Pro paywall (monetization-extensible); production work executes on dedicated branch **`feature/training-module`** only after final prototype sign-off.

## Blockers
None in automated codebase/verification (physical two-device cloud QA and Firebase `firestore.rules` deployment remain pre-beta deployment steps).

## Risks
- CC BY-SA 4.0 ShareAlike obligations on Workout Guide art (mitigated by in-app attribution screen, `THIRD_PARTY_NOTICES.md`, unencrypted assets, and optional public adapted-art repo).
- Bundle size of 302 × 3 SVG frames (≤ 6 MB launch budget + lazy `exerciseArtExtra` chunking verified on export).
- Background rest timer delivery under Android Doze (requires physical-device validation).
- Existing activity-multiplier overlap in daily calorie budget (mitigated by Refined Option C2 default-Off for active multipliers + C2 step-overlap subtraction).

## Next actions
1. Finalize Independent Code Review (`docs/training/CODE_REVIEW.md`) and resolve all Critical/High (and actionable Medium/Low) findings.
2. Execute Independent QA & Integrity Testing (`docs/training/INTEGRITY_TEST_REPORT.md`) across all 26 prototype-equivalent routes and end-to-end journeys.
3. Run final sequential verification (`npx tsc --noEmit` -> full `npx jest` -> `npx eslint` -> `npx prettier --check` -> `npx expo export --platform android`) without committing, pushing, or deploying rules.

## Log
- **2026-12-06 (Claude Code):** Research completed (Calorify integration, GymMane screens and licensing, GymMane services and algorithms). Reference repos cloned. Docs `01`–`10` and `prototype/BUILD_SPEC.md` + `prototype/assets/` prepared. Interrupted before prototype code or docs `11`–`15` were written.
- **2026-12-06 (Antigravity handover):** Audited disk state, corrected inaccurate `done` statuses for docs `11`–`15` and prototype, aligned nav variants (`A`/`A2`/`B`), standardized rest defaults (`120 s` compound / `90 s` isolation) per user instruction, reconciled `02-feature-inventory.md` priority counts (`31 + 46 + 19 = 96`).
- **2026-12-06 (Antigravity Stages 2–4 & Stage 5 preparation):** Built complete local `file://` prototype in `docs/training/prototype/` (`26` views, 42 exercises × 3 SVG frames, MIT male/female body map, 1,357 Ionicons glyphs, Urbanist typography, debug switcher), passed domain/smoke suite & 2-pass headless Chrome inspection across `390×844` / `360×780` / `428×926` / desktop (`31` screenshots, `0` console errors), authored docs `11`–`15`, verified zero tracked production files touched.
- **2026-12-06 (Antigravity Final Prototype Refinement):** Locked prototype and docs (`07`–`15`, `BUILD_SPEC.md`, `STATUS.md`) to owner-approved **Option B**, **Indigo `#4F46E5`**, and **Refined Option C2**, removed A/A2 & Teal/Graphite selectors, added internal Training navigation strip & non-replaying slide transitions, re-ran `verify-domain.js` and headless Chrome browser tests (`32` screenshots, `0` errors). Awaiting final owner prototype review before creating `feature/training-module`.
