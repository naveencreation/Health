# 07: Navigation flow

## 1. Constraints from today's app (verified)

**Bottom bar** (`src/components/navigation/BottomNavBar.tsx`): `Today · Nomzo · [Scan FAB] · Insights · Profile`.
- The bar is 64 px tall. The FAB is 52 px, centred, and raised 16 px.

**Tabs**
- Only the active tab is mounted (`App.tsx:450-477`).
- Switching tabs calls `closeModal()` (`App.tsx:319-332`), so **overlays die on a tab change**.

**Overlays and sub-screens**
- One overlay at a time (`OverlayContext`).
- Slide-in trackers render through `SlideInSubScreen` (`zIndex 200`).
- Nested sub-screens go through `useSubScreenStack`.

**Back:** one hardware-back stack, `useBackHandler(active, onBack)`. App.tsx's bottom handler sends you back to Today.

**Today header** (`src/components/navigation/Header.tsx`): a 51 px avatar ("Change avatar"), plus search and notifications.

## 2. What the module needs from navigation
1. **A home for Training** that people visit often (3–6 times a week for regular users).
2. **A live session that survives everything.** That means tab switches, opening the food scanner mid-workout to log a shake, backgrounding, and app kills.
3. **Fast resume** from anywhere.
4. **Deep links** from notifications: the rest-end notification and the workout reminder.
5. **Reachable from Today**, for calorie-first users.

## 3. Finalized Navigation Architecture: Option B (Approved)

Owner-approved navigation preserves Calorify's existing primary navigation bar and central Scan FAB unchanged while treating Training as an independent, self-contained feature module launched via Today:

| Aspect | Finalized Spec (Option B) |
|---|---|
| **BottomNavBar** | Unchanged: `Today · Nomzo · [Scan FAB] · Insights · Profile` (`BASE_BAR_HEIGHT = 64`). No Training bottom tab. |
| **Profile & Scan FAB** | Preserved in their exact existing positions and behaviour. |
| **Today entry point** | Dedicated **Gym & Training card** inside `TodayScreen` `"Body & activity"` (above the 2×2 metric grid). |
| **Opening Training** | Tapping the card opens `TrainingHub` (`ActiveModal: 'trainingHub'`) through Calorify's existing `SlideInSubScreen` pattern (`useSubScreenStack`). |
| **Internal Training nav** | Top-level Training screens include an internal section strip (`Overview · Library · Routines · History · Progress · Tools`) so users move between all Training capabilities without returning to Today. |
| **Active workout persistence** | `LiveSessionLayer` + floating `ActiveWorkoutPill` live at app level above tabs and `OverlayContext`, surviving switches across `Today`, `Nomzo`, `Insights`, `Profile`, `FoodVision`, and `TrainingHub`. |

*(Variants A and A2 were evaluated in earlier stages and removed from the finalized prototype and implementation target.)*

## 4. Live session layer (the same in every variant)

```
App root
 ├─ SafeAreaView
 │   ├─ active tab (mounted alone)
 │   ├─ OverlayHost (modals / slide-ins)        ← closed on tab change (unchanged)
 │   └─ BottomNavBar
 ├─ FirstMealWalkthrough                         (existing app-level layer)
 ├─ ActiveWorkoutPill   (new, app-level)         ← visible when a session is live AND minimised
 └─ LiveSessionLayer    (new, app-level, full-screen, zIndex above overlays)
```

**State**
- Session state lives in `TrainingSessionProvider`, above `MainApp`'s tab switch.
- The provider is **not** part of `OverlayContext`, so `closeModal()` on a tab change does not touch it.

**LiveSessionLayer**
- A full-screen slide-up sheet. It uses the same Reanimated `translateY` approach as the existing slide-ins.
- It registers `useBackHandler(isExpanded, minimise)`, so Android back **minimises** the session and never discards it.

**ActiveWorkoutPill**
- Floats 8 px above the bottom bar, centred, 44 px tall, full width minus 32 px.
- Shows: the training-colour dot, the routine name, elapsed `mm:ss`, and the rest countdown when resting.
- Tapping it expands the session.
- It is hidden while the LiveSessionLayer is expanded, during the onboarding/welcome screens, and while the camera (FoodVision) is open.
- The Today tab gets bottom padding equal to the pill height, so content isn't covered.

**Opening an overlay during a session**
- Example: the Scan FAB to log a protein shake.
- The session minimises automatically and the pill shows. Closing the scanner returns the user to where they were, and the pill is there.

**Resume after a kill**
- On launch, once hydration completes, if a draft exists for this uid, the pill appears with "Resume workout?".
- Tapping it expands the session. The overflow menu has "Discard".
- If the draft is more than 6 h old, the session opens straight into the **finish dialog**: "Finish at last completed set (hh:mm) · Keep going · Discard".

## 5. Training hub structure (Option B slide-in module + internal navigation)

```
Today ─(Gym & Training card)→ TrainingHub Slide-In Root (TrainingDashboard)
 ├─ Internal Training Nav Strip: [Overview] [Library] [Routines] [History] [Progress] [Tools]
 ├─ [Start workout] → StartSheet (bottom sheet)
 │     ├─ Today's planned workout → LiveSession
 │     ├─ My routines (list)      → LiveSession
 │     ├─ Empty workout           → LiveSession (with "Add exercises" open)
 │     ├─ Pick by muscle          → BodyMapPicker → ExercisePicker → LiveSession
 │     └─ Log a past workout      → LiveSession in backdated mode (date/time first)
 ├─ Library  → ExerciseLibrary → ExerciseDetail (Overview · History · Records)
 │                             └─ BodyMapExplorer (filter by muscle)
 ├─ Routines → RoutineList → RoutineEditor → ExercisePicker
 │            └─ Programs  → ProgramDetail → (Start program → Schedule)
 ├─ History  → HistoryList / Calendar → SessionDetail → (Repeat · Edit · Delete)
 ├─ Progress → StrengthAnalytics → ExerciseProgress (from the PR list)
 │            └─ MuscleHeatmap
 └─ ⚙ Training settings → GymProfiles → GymProfileEditor
                         ├─ Tools (Plates · Warm-up · 1RM · RPE)
                         └─ Exercise art & licences
```

- **Mechanism:** Opening `TrainingHub` from `Today` mounts `ActiveModal: 'trainingHub'` in `SlideInSubScreen`, while internal routes inside Training push/replace via `useSubScreenStack` (Back walks backward inside Training before closing the slide-in back to `Today`).
- **Sheets:** StartSheet, set-kind sheet, numeric keypad, rest-adjust and the swap sheet are bottom sheets (16 px top radius, scrim), local to their screen.

## 6. Entry points from the rest of the app

| From | Element | Goes to |
|---|---|---|
| Today | **Gym & Training card** (new; in `"Body & activity"`, above the 2×2 grid) | Shows Today's plan, Start CTA, or completed C2 summary; tapping the card body slides open `TrainingHub` |
| Today, during a live session | Card becomes `"Gym & Training · In progress"` + pulsing pill | Expands `LiveSessionLayer` |
| Step Tracker | Existing quick-workout card: `"Strength training"` preset | Opens Start (strength routes into Training module) |
| Insights | **Training section** (`workouts/week`, `volume`, `muscle heatmap`) | Opens `TrainingHub -> Progress / Muscles` |
| Nomzo chat | `propose_workout` card → **Start now** / **Save routine** | `LiveSession` / `RoutineEditor` |
| Notification: rest over | `route: 'training'` | Opens the app → expands `LiveSessionLayer` |
| Notification: workout reminder | `route: 'training'` | Opens `TrainingHub` with `StartSheet` open |
| Profile (and Training ⚙) | Training settings | Settings sub-screen (`addWorkoutKcalToBudget`, rest defaults, gyms, licences) |

**Routing changes**
- `ReminderRoute` gains `'training'`. The update to `resolveNotificationTarget` is documented in doc 11.
- `ActiveModal` gains `'trainingHub'` in `SLIDE_IN_MODALS` (`OverlayContext.tsx` / `OverlayHost.tsx`).

## 7. Back-button table (Android)

| State | Back does |
|---|---|
| Live session expanded, sheet open | Closes the sheet |
| Live session expanded | **Minimises** to floating `ActiveWorkoutPill` (never discards) |
| Training sub-screen (`ExerciseDetail`, `RoutineEditor`, pillar) | Pops one level inside `TrainingHub` stack |
| `TrainingHub` root (`TrainingDashboard`) | Closes `trainingHub` slide-in and returns to `Today` |
| Start sheet | Closes sheet |
| Rest timer running, session minimised | Ordinary app navigation between tabs/screens; timer keeps running |

## 8. Flow diagrams

### 8.1 First workout (beginner)
```
Today ─(Training card: "Start your first workout")→ Train
  → Start sheet → "Follow a program" → Programs → "Full Body Beginner" → Start program
  → Schedule picker (Mon/Wed/Fri) → Today's workout: Day A → LiveSession
  → set rows prefilled (3×10, suggested starting weight by level)
  → ✓ → rest 90 s → … → Finish → Completion → Done → Train dashboard (streak 1)
```

### 8.2 Minimise and resume
```
LiveSession ─(back / ˅ chevron)→ minimised → Pill (32:10 · Rest 0:45)
  ─(Scan FAB)→ FoodVision → log shake → close → Pill still visible
  ─(tap pill)→ LiveSession (same scroll position, same exercise)
```

### 8.3 Kill and recover
```
App killed mid-rest → relaunch → hydration → draft found (age 12 min)
  → Pill "Resume workout · Push Day · 34:52" → tap → LiveSession (rest is recomputed
    from restEndsAt; if it already passed, it shows "Rest done")
```
