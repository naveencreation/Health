# 03: Gap analysis

This doc summarises doc 02 by class. It also lists the foundation gaps in Calorify that the module exposes, and where Calorify can do better than GymMane rather than copy it.

## 1. Existing functionality: retain (RET)

| Feature | Where it lives | Why it stays as is |
|---|---|---|
| Units (kg/lb) | `src/utils/units.ts` | Training reuses them. No per-exercise units |
| Streak | `computeStreak` | Already counts any day with an activity. A finished training session writes one activity (doc 13), so the streak works with no change |
| Week start | — | Calorify's existing Monday convention |
| Onboarding | — | Unchanged in v1. An optional "training experience" step is listed as FUT |

## 2. Missing functionality: implement (IMP)

This is the core of the module, grouped by dependency layer.

1. **Domain (pure):**
   - exercise catalogue and search
   - e1RM, volume, PR detection
   - plates, warm-up and RPE calculators
   - double progression
   - muscle-set heat
   - net-MET kcal and the step-overlap calculation
2. **Data:**
   - sessions, routines, programs and schedule
   - custom exercises
   - gym profiles
   - active-session draft
3. **Sync:** separate Firestore subcollections, each with a `hasOnly` validator, added to the account-deletion purge.
4. **UI:**
   - Training dashboard
   - library and exercise detail
   - body map
   - routine builder
   - live session
   - rest timer
   - completion screen
   - history
   - strength analytics
   - programs
   - gym profiles and tools
   - attribution screen
5. **Platform:**
   - keep-awake (a new first-party dependency)
   - the rest notification channel
   - a workout reminder kind
6. **AI:** training context for Nomzo, and a `propose_workout` card.

## 3. Existing functionality: improve (IMPR)

| Area | Today | Improvement |
|---|---|---|
| Workout logging entry | Buried in the Step Tracker as a coarse form with emoji icons | Strength goes through the Training module. Keep the quick cardio and sport presets, fixed to use Ionicons, with "Strength training" routed to the new module |
| Workout calories | Hardcoded kcal per minute, with no overlap guard | A net-MET model that is overlap-aware (doc 13 §6) |
| Achievements | 11 rules | Add training rules |
| Start flow | — | One "Start" sheet with today's plan, routines, empty and past entries |
| Progression | GymMane: 5 rule kinds | One clear default (double progression) plus linear for strength programs. Suggestions are never automatic |
| e1RM | GymMane: 1-rep bug | Correct for a single rep, capped at 12 reps |
| Recovery | GymMane: opaque decay model | "Last trained N days ago" per muscle |
| Gym profiles | GymMane: manual setup | Presets |

## 4. Duplicate functionality: avoid (DUP)

GymMane features that Calorify already has:
- nutrition (foods, macros, water, supplements, fasting)
- bodyweight log
- BMI, Mifflin calories, protein and water calculators
- steps and Health Connect reading

The Training module **links** to Calorify's versions instead of reimplementing them:
- body weight comes from `useWeight` and is used for bodyweight volume and kcal
- protein remaining is shown on the completion screen

## 5. Unnecessary functionality: exclude (EXC), with reasons

| Feature | Reason |
|---|---|
| Session lock, 5 s start countdown, auto-finish | They add friction. Undo and confirmation give the same protection |
| Per-exercise units, scheduled deload weeks, DOTS/Wilks, lift balance, readiness | Advanced or niche. They clutter the logger |
| Days off | A weekly goal makes them unnecessary |
| Journal folders, moments, stickers, video export, recovery sessions, routes, gym passes, NFC, tiles, icon switching, voice coach | Outside the training core, or need native work |
| Folder sync, self-host server, MCP server | Calorify uses Firestore |
| Offline copy-paste AI | Nomzo is a real in-app coach |
| Themes, 22 languages | Calorify is light-mode and English-only |

## 6. Future enhancements (FUT)

The consolidated list is in doc 02 §13. The highest-value items to do next:
1. Strong/Hevy CSV import, for migrating users.
2. Body measurements.
3. Health Connect `ExerciseSession` write.
4. Circuits / intervals.
5. Android Live Update ongoing notification.

## 7. Where Calorify should improve on GymMane rather than copy it

1. **One energy model.** Gym sessions count toward the day's calories without double counting. GymMane has no lifting calories at all.
2. **Nutrition tie-in.** After training, the completion screen shows the protein still remaining, and Nomzo knows what you trained.
3. **Less configuration.** Sensible defaults: rest by exercise type, a weight step from your units, gym presets. Advanced options live in a "Training settings" page, not in the logger.
4. **Clean assets.** Every asset is attributed, and there is an in-app licences screen. GymMane has none.
5. **Per-record cloud sync.** Every session is its own Firestore document, so multi-device works. GymMane re-serialises one blob.
6. **Gym ergonomics.** 48 px or larger hit targets in the logger, a numeric keypad sheet instead of a fiddly ruler, the thumb zone for the main actions, and minimise/resume without losing state.

## 8. Calorify foundation gaps exposed by this module

These must be filled as part of the work, or at least planned for.

| Gap | Impact | Plan |
|---|---|---|
| No shared `Button`, `Stepper`, `SegmentedControl` or `EmptyState` | Every training screen would re-implement them inline | Add them to `src/components/common/` (doc 10). Existing screens are **not** migrated in v1 |
| No list virtualization | Catalogue of about 300 rows; history grows without bound | `FlatList` for the catalogue and history (no new dependency) |
| No persistent cross-tab layer | The live session would die on a tab switch | `TrainingSessionProvider` plus an app-level `ActiveWorkoutPill` and a full-screen session layer, mounted above the tabs |
| `DailyLog.activities` is unsuitable for rich data | Cap of 100, cloud-wins merge, 90-doc hydration | Separate subcollections. The daily log gets only one summary row per session |
| Calorie overlap is unresolved (TECHNICAL_DEBT open question #2) | Training would make it worse | Doc 13 §6 |
| No training colour token | Visual identity | A `Colors.training*` family (proposal D2) |
| Haptics wrapper exists; keep-awake does not | Screen sleeps mid-set | Add `expo-keep-awake` (Expo first-party, SDK-matched) |
| Notification reconciler cancels unknown ids once (legacy migration) | Rest notification could be cancelled | Use the `calori_rest_` prefix and exclude it from reconciler diffs |
