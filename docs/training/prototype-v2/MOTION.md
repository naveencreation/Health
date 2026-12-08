# Motion and interaction layer

One shared layer of motion, haptics and tactile inputs. Every training screen uses it, so the app feels physical, rewards progress and reads at a glance. It is defined once here, built once in the prototype (`js/motion.js` + `css/motion.css`), and later ported to React Native as `src/components/motion/*` (Reanimated `withTiming` + `src/utils/haptics.ts`).

## Principles
1. **Touch answers at once.** The press response starts within one frame. Nothing waits on an animation before acting.
2. **Physical, not bouncy.** Small scale and short travel. Press feedback uses timing curves, not springs (CLAUDE.md).
3. **Motion explains cause and effect.** A number rolls because it changed. A ring fills because you did something. Nothing animates just to decorate.
4. **Pair every key moment with a haptic.** Mid-workout you feel the phone more than you look at it.
5. **Reward progress, at three sizes.** Small wins get a small reaction. At most one big celebration per workout.
6. **Respect reduced motion.** Every primitive has a fade-only fallback. Haptics stay unless system haptics are off.
7. **Animate only transform and opacity**, plus SVG stroke for rings, so it stays cheap on mid-range Android.

## Tokens

### Durations
The existing tokens from `src/theme/motion.ts` stay as they are:

| Token | ms |
|---|---|
| instant | 100 |
| micro | 140 |
| standard | 180 |
| emphasized | 200 |
| screen | 250 |
| sheet | 280 |

New tokens:

| Token | ms | Use |
|---|---|---|
| `roll` | 360 | digit roll when a value changes |
| `count` | 700 | count-up from 0 on first view |
| `fill` | 600 | ring and bar fill to a new value |
| `draw` | 500 | chart line or bar draw on first view |
| `celebrate` | 900 | confetti and big reveal |
| `hold` | 650 | hold-to-confirm fill |

### Curves
- **Existing:** `easeOut`, `easeInOut`, `easeIn`, `decelerate` (0.16, 1, 0.3, 1), `accordion`.
- **Rule:** entering and filling use `decelerate`; leaving uses `easeIn`; state changes use `easeInOut`; drains and holds use linear.

### Press scale
- 0.97 for small controls: steppers, tick, chips, icon buttons.
- 0.985 for cards and large buttons.

### Haptics (map to `src/utils/haptics.ts`)

| Haptic | When |
|---|---|
| `selection` | ruler or wheel detent, chip toggle, segmented change |
| `light` | stepper step, countdown number, rest last-3-seconds tick |
| `medium` | set ticked, exercise advanced, sheet commit |
| `heavy` | rest finished, hold-to-confirm done, delete |
| `success` | PR, weekly goal reached, workout finished |
| `warning` | value hit a limit (bounce), invalid input |

## Primitives

| ID | Primitive | Behaviour | Haptic | Reduced motion |
|---|---|---|---|---|
| M1 | **Press** | Scale to press value over 100 ms `easeOut`, back over 140 ms | `selection` on primary actions only | Opacity 0.7 instead of scale |
| M2 | **NumberRoll** | Each changed digit rolls up (increase) or down (decrease) over 360 ms `decelerate`. Tabular numerals; width never jumps | none | Instant swap |
| M3 | **CountUp** | 0 → value over 700 ms `decelerate`, once per first appearance | none | Show the final value |
| M4 | **RulerPicker** | Horizontal ruler with a fixed centre indicator. Drag with momentum and snap to the step (e.g. 2.5 kg, 1 rep) in 180 ms. Value above it uses NumberRoll. Steps come from the exercise / place plates | `selection` each detent; `warning` at min/max | Snap without momentum |
| M5 | **WheelPicker** | Vertical version of M4 (age, height, time) | `selection` each detent | Same |
| M6 | **Stepper −/+** | M1 press plus NumberRoll. Hold repeats after 400 ms, starting every 120 ms and speeding up to 60 ms. Hitting a limit does a 4 px shake over 140 ms | `light` per step; `warning` at a limit | No shake |
| M7 | **TickRing** | The circle stroke fills over 220 ms, the check draws over 180 ms, and the row tint cross-fades over 180 ms. Then the rest panel expands (M8) | `medium` | Instant fill, then fade |
| M8 | **RestPanel** | Height expands over 280 ms. A tick bar drains linearly, one tick per second. ±15 resizes the bar over 180 ms. The last 3 seconds pulse the time (scale 1.04). At 0 the bar flashes accent and collapses over 200 ms. Swiping it sideways skips | `light` in the last 3 s; `heavy` at 0 | No pulse; fade in and out |
| M9 | **ProgressFill** | Rings and bars animate from the old to the new value over 600 ms `decelerate`. Reaching 100% gives one soft glow pulse | `success` at 100% | Jump to the value |
| M10 | **HoldToConfirm** | Fills linearly over 650 ms while held. Releasing early drains back over 180 ms | `heavy` on complete | Same, no drain animation |
| M11 | **SwipeRow** | Follows the finger and reveals the action. Past 40% it locks to commit. Commit slides out over 200 ms, collapses over 180 ms, then shows an undo toast | `selection` at the threshold; `heavy` on commit | Commit with a fade |
| M12 | **Sheet** | Slides in over 280 ms `decelerate`; the scrim fades over 180 ms. Dismiss takes 200 ms `easeIn`. It can be dragged down to dismiss | `medium` when a sheet action commits | Fade |
| M13 | **Toast** | Slides up 12 px and fades over 180 ms; auto-hides after 4 s; Undo restores | none | Fade |
| M14 | **Pager / push** | Sub-screens slide over 250 ms. The exercise pager slides 320 ms with a cross-fade, and the "Exercise n of N" strip segment fills (M9) | `medium` on auto-advance | Cross-fade |
| M15 | **ChipMove** | A picked chip moves into the selected row over 200 ms with a check morph; removing it reverses | `selection` | Fade |
| M16 | **LabelMorph** | When a label changes, the old one fades out and the new one in while the width animates (e.g. "Start · 3" to "Start · 4 exercises"), over 180 ms | none | Instant |
| M17 | **Celebrate** | **Small** (a set beats the record): PR chip pops 0.9 → 1 over 180 ms. **Medium** (exercise PR, goal ring complete): glow pulse + CountUp. **Large** (finish with a PR or weekly goal): one confetti burst from the headline over 900 ms. At most one Large per workout | small: `success` (light); medium: `success`; large: `success` + `heavy` | Static badge, no confetti |
| M18 | **HeadlineReveal** | Each line fades up 8 px over 240 ms, staggered 60 ms | none | Fade only |
| M19 | **StaggerIn** | On a screen's first mount, cards rise 8 px and fade over 200 ms, staggered 40 ms, max 6 items | none | None |
| M20 | **Countdown** | 5-4-3-2-1: each number scales 1.2 → 1 and fades over 300 ms; "Go" ends it | `light` each number; `medium` on Go | Numbers swap |
| M21 | **ChartDraw** | On first view, bars grow over 400 ms (staggered 20 ms) and lines draw their stroke over 500 ms | none | Draw instantly |
| M22 | **StreakFlame** | When the streak goes up, the flame scales 1 → 1.15 → 1 over 300 ms and the number uses NumberRoll | `success` (light) | Number swap only |

## Where each primitive is used

| Screen | Primitives |
|---|---|
| Shell | M1 on all controls, M12 sheets, M13 toasts, M14 navigation, Play FAB M1 + long-press `medium` |
| Home | M19 cards, M22 streak, M9 goal ring, M3 This-week tiles, M21 heatmap, M16 hero label (Start → Resume → Train again) |
| Train | M15 muscle chips, M16 "Start · N exercises", M19 the picked list |
| Session | M20 countdown, M14 pager, M6 steppers, M4 ruler on tapping a value, M7 tick, M8 rest, M10 unlock, M11 delete set, M17 small on a set PR, M9 progress strip |
| Finish | M18 headline, M3 tiles, M17 large or medium, M19 records |
| Library / detail | M21 trend line, M2 PR values, M12 settings sheet |
| Progress | M21 every chart on first view, M9 rings, M3 hero tiles |
| Onboarding | M5 age/height, M4 bodyweight, M14 step pager, M9 the step progress bar |
| Tools | M4/M6 inputs, M9 gauge needle and fill, M2 results |

## Prototype implementation (this pass)
- **`css/motion.css`:** tokens as CSS custom properties, plus classes for M1, M13, M18, M19, M21. `@media (prefers-reduced-motion)` and a viewer toggle (`body.reduced`) switch to the fallbacks.
- **`js/motion.js`:**
  - `P2.motion` with `press(el)`, `numberRoll(el, value, fmt)`, `countUp(el, to, fmt)`, `fill(ringOrBar, pct)`, `celebrate(level, originEl)`, `staggerIn(container)`, `labelMorph(btn, text)`, `haptic(kind)`
  - components: `RulerPicker`, `WheelPicker`, `Stepper`, `TickRing`, `HoldToConfirm`, `SwipeRow`
- **Haptics on the web:** `haptic(kind)` calls `navigator.vibrate` where supported (Android Chrome) and shows a small "haptic · medium" chip in the viewer, so reviewers can see when a haptic would fire.
- **Viewer controls:** a "Reduced motion" toggle, a "Show haptics" toggle, and a "Motion gallery" screen that demos every primitive M1–M22 on its own.

## React Native port (later, after the prototype is approved)
- **Components:** `src/components/motion/` holding `PressableScale`, `NumberRoll`, `CountUp`, `RulerPicker`, `WheelPicker`, `Stepper`, `TickRing`, `RestDrainBar`, `HoldToConfirm`, `SwipeRow`, `Confetti`, `ProgressRing`.
- **Tokens:** added to `src/theme/motion.ts`.
- **Reduced motion:** one shared hook.
- **Haptics:** through `src/utils/haptics.ts`.
- **Tests:** a test for each component's value logic (snap, limits, hold-repeat acceleration).
