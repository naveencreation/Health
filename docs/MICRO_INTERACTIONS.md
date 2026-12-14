# Micro-interactions: catalogue and app audit

Micro-interactions are the small, single-purpose responses to one action: a press that gives, a
number that rolls when it changes, a ring that fills when you log, a tick that draws, a light
vibration on a toggle. This file lists every type that suits Calorify, which ones the app already
has components for, and (in the audit section) where each one belongs, screen by screen.

Rules that apply to all of them come from `docs/training/prototype-v2/MOTION.md` and DESIGN.md §7:
calm and physical, timing curves not springs, transform and opacity only (plus SVG stroke), one
haptic per key moment, a reduced-motion fallback for every one, and nothing animates just to
decorate. Tokens live in `src/theme/motion.ts`; components in `src/components/motion/`.

## 1. Catalogue

### Already built (`src/components/motion`, spec IDs from MOTION.md)

| ID | Type | Component | Use it for | Haptic |
|---|---|---|---|---|
| M1 | Press feedback | `PressableScale` | every tappable card, button, chip, icon button (0.97 small, 0.985 large) | `selection` on primary actions only |
| M2 | Value roll | `NumberRoll` | a number that changes while you watch (water total, kcal left, steps, weight) | none |
| M3 | Count-up | `CountUp` | a hero number on first view | none |
| M4 / M5 | Ruler / wheel picker | `RulerPicker`, `WheelPicker` | picking weight, height, age, amounts | `selection` per detent, `warning` at a limit |
| M6 | Stepper | press + `NumberRoll` | − / + controls | `light` per step, `warning` at a limit |
| M7 | Tick | `TickRing` | marking something done | `medium` |
| M9 | Progress fill | `ProgressRing`, `ProgressFill`, `useCompletionPulse` | rings and bars moving to a new value; one glow when 100% is reached | `success` at 100% |
| M10 | Hold to confirm | `HoldToConfirm` | destructive or final actions | `heavy` |
| M11 | Swipe row | `SwipeRow` | delete or edit a history entry | `selection` at threshold, `heavy` on commit |
| M13 | Toast + undo | existing toasts / `useUndoToast` | after a quick log or delete | none |
| M16 | Label morph | `LabelMorph` | a button label that changes state (Start → Resume) | none |
| M17 | Celebrate | `Confetti`, glow pulse | goal reached (medium), big milestone (large, rare) | `success` |
| M18 | Headline reveal | `HeadlineReveal` | a hero headline on first view | none |
| M19 | Stagger in | `StaggerIn` | cards on a screen's first mount (max 6) | none |
| M21 | Chart draw | (pattern) | bars grow / lines draw on first view | none |
| M22 | Streak bump | `StreakFlame` | streak count goes up | `success` |

### App-wide types the training spec does not cover

| ID | Type | Behaviour | Haptic | Reduced motion |
|---|---|---|---|---|
| A1 | Segmented indicator slide | The selected pill slides to the new tab over 180 ms `easeInOut` instead of jumping | `selection` | Instant |
| A2 | Tab content cross-fade | Content under a segmented control or period change fades 140 ms | none | Instant |
| A3 | Quick-add pop | A "+250 mL"-type button: press, value rolls (M2), the fill moves (M9), a small "+250" chip floats up 12 px and fades | `light` | Value swap only |
| A4 | Toggle / switch | Thumb slides 140 ms, track colour cross-fades | `selection` | Instant |
| A5 | Selection check | Choosing an option (radio, card option, chip) fills its check and border over 140 ms | `selection` | Instant |
| A6 | Input focus and error | Border animates to the focus colour 140 ms; invalid input shakes 4 px over 140 ms and shows the message | `warning` on error | No shake, message only |
| A7 | Expand / collapse | Accordion height over 200 ms `accordion`, chevron rotates 90° | none | Instant |
| A8 | Date strip selection | Selected day pill moves / fades to the new day over 180 ms; strip scrolls to it | `selection` | Instant |
| A9 | Skeleton to content | Skeleton pulses; content fades in 180 ms when ready (no jump) | none | Instant |
| A10 | Save confirmation | A save button morphs to a check for 600 ms, then the sheet closes | `success` | Check only |
| A11 | Sheet / modal | Slides up 280 ms `decelerate`, scrim fades 180 ms, dismiss 200 ms `easeIn` | `medium` when its action commits | Fade |
| A12 | Nav tab change | Active tab icon swaps outline → filled with a 0.9 → 1 scale over 140 ms | `selection` | Swap only |
| A13 | Badge pop | Notification dot or count appears with a 0.6 → 1 scale over 180 ms | none | Fade |
| A14 | Long-press reveal | Long-press opens the entry action popover; the row scales to 0.985 while held | `medium` on open | Opacity |
| A15 | Pull to refresh | Native refresh control tinted with the brand colour | `light` when it triggers | Native |
| A16 | Chat typing / stream | Three-dot typing indicator; streamed text fades in by chunk | none | Static dots |

## 2. Audit findings (2026-12-14)

The audit was read-only and covered every screen except Training, which already uses the motion layer.

What it found overall:
- Outside Training, no feature imports `@/components/motion`.
- About 100 Pressables swap a static `pressed && {opacity, scale}` style instead of animating, and some have no press feedback at all.
- Values change without rolling, goals are reached with no acknowledgement, and errors have no haptic.

Most of these repeat, so they are fixed once in shared components (§3) and then wired screen by screen (§4).

### Shared gaps (solved once)

| # | Gap | Fix | Covers |
|---|---|---|---|
| S1 | About 6 different press styles, several with none | Build `ProfileButton`, `Button`, `Chip`, `OverviewCard`, `DarkButton`, Ria `SmallButton` and the header icon buttons on `PressableScale` | Most M1 rows on every screen |
| S2 | Segmented controls jump | `SegmentedControl` gets a sliding thumb (A1), and the hand-rolled tab sets move to it: Insights overview and detail, habit filter, report timeframe, kg/lb, cm/ft, Ria Recent/Archived, achievements, MealSwitcher | A1 everywhere |
| S3 | Period and timeframe changes swap content instantly | `PeriodCrossFade` wrapper keyed by period | Insights overview and the 4 detail pages |
| S4 | The water and steps gauge uses a spring, its number jumps, and the goal gets no acknowledgement | `RadialGauge`: timing fill, `NumberRoll` readout, `useCompletionPulse` | Water and Steps heroes |
| S5 | Three steppers are hand-built; the goal editors are silent at their limits | `Stepper` gets a custom step ladder; used in MealCard, FoodDetail, PortionStepper, water entry, water goal and step goal | M6 everywhere |
| S6 | Errors have no haptic or shake | `useShake` hook plus `warning` in `AuthErrorBanner` and field errors | Auth, SavePlan, Goals, BYOK |
| S7 | Saves have no confirmation | `success` haptic on every commit (goals, water and step goals, weigh-in, Ria cards, BYOK, food logs) | A10 |
| S8 | Some deletes have no undo | Undo toast for workout remove, quick workout log and barcode add | M13 |
| S9 | Three reduced-motion hooks disagree (the async one starts `true`) | `useMotionPreference` delegates to `useReducedMotionPref` | All hand-rolled animations |
| S10 | Some haptics are `await`ed before state changes, so the UI lags | Fire and forget (`fireHaptic`) | Detail period, paywall, Pro card |
| S11 | `NumberRoll` can't auto-fit its text | Add `numberOfLines` / `adjustsFontSizeToFit` passthrough | Calorie dial, Eaten/Burned |
| S12 | Progress components bypass the tokens; 100% of a calorie budget must not celebrate | `ProgressRing` / `ProgressFill` get `pulse={false}`; the pulse ignores date changes | Calorie dial, meals, macros |

### P1 by screen (clear wins: an action without feedback, a value that jumps, a goal without acknowledgement)

| Screen | Element | Micro-interaction |
|---|---|---|
| Today | Calorie hero "kcal left" | M2 roll |
| Today | Protein bar reaching target; water bar reaching 100% | M9 pulse + `success` (protein only, not carbs or fat or calories) |
| Today | Water "+250 mL" | A3: press, value and percent roll, glass level animates, "+250" floats up |
| Today | Meal card −/+ servings | M6 stepper |
| Log food | Undo toast animates only the first time (bug) | M13 shared toast |
| Log food | Row quick-add "+", "Add to meal", "Log all" | `light` / `success` haptics, M1 |
| Log food / Snap / Barcode | MealSwitcher has no press feedback; the pill jumps | A1 |
| Log food / Barcode | Portion stepper | M6 |
| Snap and log | "Added" screen is static, with no haptic in the whole flow | Check pop + `success` |
| Barcode | Add closes silently to Today | M13 toast on Today |
| Food details | No press feedback on any button; servings stepper | M1, M6 |
| Water and Steps | Gauge number, arc, goal reached | S4 |
| Water | "+" add cup | A3 |
| Water | Entry edit stepper, daily goal stepper | M6 |
| Steps | Step number above the ±1k buttons | M2 |
| Steps | Workout remove and quick workout log have no undo | M13 |
| Steps | Manual Health Connect sync finishes silently | `success` haptic |
| Steps | Step goal stepper | M6 |
| Weight | Current weight number; Log weight hero number | M2 |
| Weight | ±0.1 / ±1 buttons | M1 + `light`, `warning` at the limit |
| Weight | Save weigh-in | `success` haptic |
| Weight | "Goal reached" flips on | M17 medium (pulse + `success`) |
| Insights | Cards have no press feedback | M1 (OverviewCard, DarkButton) |
| Insights | Period / timeframe change, overview and detail | A2 (S3) |
| Insights | Month calendar day tap: no haptic, no selected state | A5 |
| Profile | ProfileButton (used across the app) | M1 |
| Goals | Save shows no confirmation; invalid save gives no feedback | A10 + M16; A6 |
| Nomzo chat | "kcal left" / protein strip after a card logs | M2 |
| Nomzo chat | Thinking indicator is a static dot | A16 bouncing dots |
| Nomzo cards | Confirm → done state: no haptic, instant swap | A10 `success` + A2 |
| BYOK | Connect success or failure | A10 / A6 |
| Onboarding | Progress bar jumps per step | M9 |
| Onboarding | Plan reveal kcal | M3 count-up |
| Auth / Save plan | Error banner | A6 (S6) |
| Shared | `Button` uses its own off-spec scale and ignores reduced motion | M1 (S1) |

### P2 (nice to have)

These are recorded in the audit reports and are not part of this pass unless a shared fix above covers them:
- chart draw-in on first view (M21) for Insights and the tracker reports
- bar and point selection fades
- the sheet rebuilds (A11) for water, weight and notifications
- an A7 accordion for the reminders, FAQ and "edit from label" sections
- hold-to-delete on the account
- confetti on badge unlock
- date strip pill cross-fade (A8)
- nav-tab icon pop (A12)
- input focus border animation
- `LabelMorph` on changing CTA labels

Deliberately not done:
- no per-row stagger in long lists
- no celebration when the calorie budget reaches 100% (it is a ceiling, not a goal)
- no pulsing "live" dots (that would be decoration)
- MealCard delete keeps its confirm dialog; replacing it is a product choice

## 3. Smoothness audit (2026-12-14)

The micro-interactions above say *what* moves. This section is about *how smoothly* it moves.

### Measured (web dev build, rAF frame deltas)

- While an animation runs, frames hold 16.7 ms (p95 about 16.8 ms), so the animations themselves are smooth.
- Each action starts with **one long frame of 50–100 ms**: the React render and commit for that action.
  - Tab switch: about 66 ms
  - Insights period change: about 66 ms
  - Back from a tracker: up to 100 ms
  - Meal expand: 66 ms
  - Date change: 50–70 ms
- A dev build inflates these 2–4×. On Android the animation runs on the UI thread but still starts only after the commit, so the cure is the same: do less React work at the moment an animation starts.

### Root causes (from the code audit of every area)

| # | Cause | Where | Fix |
|---|---|---|---|
| R1 | New content paints, then an effect resets it to the start state: a one-frame flash, and fast retriggers restart from 0 | NumberRoll, CrossFade, LabelMorph, Countdown, ScreenTransitionContainer, ExercisePager, RiaReplyBubble, the training intro | Start transitions before the first paint (computed during render, or `useLayoutEffect` / `entering`); retarget from the current value |
| R2 | NumberRoll restarts on every change and its rolling layout differs from its resting layout | Stepper hold, pickers, the Today calorie hero | Rate-limit, `animate` prop, digit columns overlaid on an invisible sizer |
| R3 | React work lands at the moment an animation starts | Unmemoized OverlayContext; MainApp subscribed to logs; `isScrolled` state in TodayScreen; full screens mounted during slides; Ria streaming re-renders every message | Split and memoize contexts, stable callbacks, defer heavy children until a slide finishes |
| R4 | Layout properties animated per frame | Progress bars (`width%`), the date-strip calendar (`height`), MealCard accordion, LabelMorph width, BuildingPlan and demo bars, the calorie slider | translateX or scaleX inside a clipping track; overlays |
| R5 | JS timers and loops driving visuals | CountUp rAF setState, BuildingPlan ticker, rest bar, phase ring, setTimeout-ended exits | UI-thread `withTiming` from an end time; completion callbacks |
| R6 | No exit phase: things pop out while their neighbours animate | Undo toasts, entry popover, celebration dialog, step history, set keypad, rest dock, chat overlays, the nav around Food details, one slide-in replacing another | `usePresence` / `useFrozenWhileClosing`; keep mounted behind `visible` |
| R7 | State is reset in an effect after paint, so reopened screens show stale content for a frame | Snap (with a phantom success haptic), Log food, Barcode, goal and cup modals, the Food details remove | Reset on close, or derive state during render |
| R8 | Heights change without a transition | Goal pills, undo rows, the Log food chip row, the rest dock, LogWeight keyboard compaction, period switches | Token `Layout.reflow()` on single containers (never on long lists) |
| R9 | Keyboard handling uses RN KeyboardAvoidingView `height` on Android (it jumps after the keyboard settles) | Sheets, auth, Goals, BYOK, Ria | react-native-keyboard-controller (already installed) |
| R10 | Per-item animation at list scale | Onboarding wheel (300–750 worklets per frame), exercise library, month calendar | Animate only the visible window; cheap press feedback in lists |
| R11 | Literal durations and default easing | Many screens | Tokens plus preset builders in `src/theme/motion.ts` |

### Not fixable in this pass

SwipeRow and ExercisePager follow the finger through PanResponder on the JS thread. The proper fix, react-native-gesture-handler, is not installed and needs a native rebuild.

### After the fixes (same probe, same dev build, 2026-12-15)

The worst frame when each action starts:

| Action | Before | After |
|---|---|---|
| Date change | 50–71 ms | 17–33 ms |
| Open or back from a tracker | 33–100 ms | 33 ms |
| Tab → Insights | 66 ms | 33 ms |
| Insights → Month / previous period | 66 ms | 50 / 33 ms |
| Insights → Week | 66 ms | 67 ms |
| Tab → Profile | 49 ms | 17 ms (no stall) |
| Tab → Today | 66 ms | 33 ms |

Most actions now drop at most one frame. Insights → Week is still one long frame; the next step there is deferring the week sections.

Open items:
- swipe-follow on SwipeRow and ExercisePager (needs react-native-gesture-handler and a native rebuild)
- a BottomSheet `onClosed` callback (some screens still use timers sized to the exit)
- Nomzo stream-end row swap
- device verification on Android
