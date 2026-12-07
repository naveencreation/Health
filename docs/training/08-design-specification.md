# 08: Design specification (Training module)

The module must look like Calorify. **DESIGN.md is the source of truth.** This doc only adds what training needs. Everything not mentioned here follows DESIGN.md exactly:
- 10 px continuous cards, 1 px whisper border, no shadows on canvas cards
- Urbanist only, Ionicons only
- linen canvas `#FAF9F6`, Slate 900 text
- `withTiming` press feedback (scale 0.96, 80–120 ms)
- bottom sheets with a 16 px top radius

GymMane's look (dark glass, neon, ruler pickers) is deliberately **not** used.

## 1. Training colour (Approved: Indigo `#4F46E5`)

Training uses a dedicated Indigo accent family that stays visually distinct from every existing Calorify domain colour:

| Domain | Colour |
|---|---|
| Calories / burn | terracotta `#F47551` |
| Steps | tangerine `#F97316` |
| Weight | rose `#F43F5E` |
| Water | sky `#0284C7` |
| Protein | green `#67BD6E` |
| Carbs | gold `#F8D558` |
| Fibre | emerald `#059669` |

| Token | Value (Approved Indigo) |
|---|---|
| `training` (active fill) | `#4F46E5` |
| `trainingLight` (tint surface) | `#EEF2FF` |
| `trainingTrack` (container / inactive) | `#E0E7FF` |
| `trainingBorder` | `#C7D2FE` |
| `trainingDark` (text on tint) | `#3730A3` |

**Why Indigo**
- Leaves teal/emerald/cyan families completely unambiguous for water and fibre charts.
- White text on `#4F46E5` meets WCAG AA (`6.3:1`), and `#3730A3` on `#EEF2FF` is `~9:1`.
- Used flat under `DESIGN.md` progress-bar duo rules — zero purple glows or gradients.

**Use**
- Training CTAs inside the module (Start, Finish, set ✓ fill), progress fills, heatmap, charts and the active pill.
- **Calories stay terracotta everywhere**, including the "kcal" figure on Completion.
- The protein hint stays green.

**Heatmap ramp** (5 steps): 0 sets → `trainingTrack` at 40% opacity. Then 4 steps that mix `trainingTrack` → `training` at 25 / 50 / 75 / 100%.

## 2. Typography in training contexts

| Use | Token |
|---|---|
| Live-session weight/reps values | `telemetry-macro` (22 / 600). The active input is 28 / 700 |
| Rest countdown in the dock | 22 / 700, tabular. The expanded rest view uses `telemetry-hero` 42 / 700 |
| Completion hero (duration, volume) | `telemetry-card` 32 / 700 |
| Set number badge | `label-sm` 11 / 700, +0.04em |
| Exercise name in the session | `headline-sm` 18 / 700 |
| Instructions | `body-md` 14 / 500, line height 20 |

All numbers are **tabular** (`fontVariant: ['tabular-nums']`), so the countdown and weights don't jitter.

## 3. Layout and density
- Gutters are 16 px. Card gaps are 12–16 px.
- **Live session density is higher than elsewhere** (it is a working tool):
  - set rows are 52 px tall with 4 px gaps
  - the exercise card has 14 px padding
- **The thumb zone holds the primary actions.** At the bottom of the live session sits a sticky action bar: `[Add set] [ ✓ Complete set ]`. Its 52 px primary button is the training colour. The rest dock sits above it.
- **Touch targets:**
  - ≥ 44 × 44 px everywhere
  - **≥ 48 × 48 px** for set ✓, stepper ± and keypad keys (sweaty hands, gloves)
- **Safe areas:** the bottom bar gets `max(insets.bottom, 16)`. The pill clears the nav bar by 8 px.

## 4. Training-specific components (visual spec)

### 4.1 Set row
```
┌──────────────────────────────────────────────────────────────┐
│ [1]   60 × 10      [  62.5  ] kg   [  10  ] reps     ( ✓ )   │  52 px
└──────────────────────────────────────────────────────────────┘
```
- **Set badge:** 28 × 28, radius 8, on `surfaceInset`.
  - Kinds: W = warm-up (amber `#B45309` on `#FEF3C7`), D = drop (training dark on training light), F = failure (`#B91C1C` on `#FEE2E2`). Working sets show the working-set number.
- **Previous:** `body-sm`, muted, tappable (copy). Shows "—" when empty.
- **Inputs:** 72 px wide, height 40, radius 8, background `#F8FAFC`, 1 px border `borderSubtle`.
  - Focused: 1.5 px training border.
  - The value is centred.
- **✓ button:** 44 × 44 circle inside a 48 px hit area.
  - Pending: white with a 1.5 px `borderMedium` ring and a muted check.
  - Done: training fill with a white check.
- **Completed row:** background `trainingLight`, and the values switch to `trainingDark`.
- **Active row** (next to do): a 2 px training left accent.
- **PR in a row:** a trophy chip `🏆`, rendered with Ionicons `trophy` 16 px in gold `#B45309` on `#FEF3C7`.
- **Swipe left** reveals a red delete action (72 px). Undo comes via a toast.

### 4.2 Numeric keypad sheet (replaces GymMane's ruler)
- A bottom sheet with a 16 px top radius.
- Header: exercise · "Set 2 · Weight" · unit toggle chip.
- Big display: `telemetry-hero` value, with the cursor shown by a bar.
- **Step row:** `−2.5 | −1.25 | +1.25 | +2.5` (from units and the gym profile), each 48 px.
- **Keypad:** 3 × 4 keys (1–9, ., 0, ⌫), each 64 × 56, radius 10, on `surfaceInset`.
- **Recent values row:** chips of the last 3 values used for this exercise.
- **Barbell:** shows a "Per side: 20 + 5 + 1.25" plate strip, drawn as coloured plate pills.
- **Buttons:** `Next →` moves to the reps field. **Done** has the training fill.

### 4.3 Rest dock
- Docked above the action bar, 56 px tall, a white card with a hairline border, inside the scroll container's bottom inset.
- A full-width progress track (`trainingTrack`) that drains, filled in `training`.
- Layout: `Rest  1:24` · `−15` `+15` · `Skip`.
- Tapping the time expands to a sheet with a large ring countdown (`AnimatedSvgRing` style).
- At 0: the dock tint turns to `#DCFCE7` with "Rest done · Set 3 ready", then auto-hides after 5 s.

### 4.4 Active workout pill
- Width is the screen minus 32. Height 44, radius 22 (a pill is allowed: it is a floating control, not a card).
- Background Slate 900 `#0F172A`, white text. A **floating** surface, so it uses the DESIGN.md floating depth (`shadowOpacity 0.08`, radius 16; Android `elevation: 6`).
- Contents: left, a pulsing training-colour dot (static under reduced motion) and the session name. Right, "32:10" plus "· Rest 0:45" in `trainingLight`.
- **Not used:** neon or a glow.

### 4.5 Exercise art frame
- Square, a white card with a hairline border, radius 10. Art is drawn in Slate 800 (`#1E293B`) on white.
- Animation: frames hold for 72% of each step, then cross-fade for 28%, over a 1.56 s ping-pong. This timing is a well-known pattern; the code is ours.
- Reduced motion: static frame 1.
- **Fallback** (no art): `trainingLight` background plus the equipment glyph (Ionicons `barbell`, `body`, `fitness`, …) at 40 px in `trainingDark`.

### 4.6 Body map
- Drawn as SVG on white. The base silhouette is `#E2E8F0` with a `#CBD5E1` stroke.
- Muscles are drawn in `trainingTrack` and look tappable.
- **Selected:** `training` fill.
- **Heatmap:** the ramp from §1. Primary muscle on the detail screen = `training`; secondary = `trainingBorder`.
- **Front/back toggle:** a segmented control. **Sex toggle:** a chip pair.
- **Hit areas:** small regions get a transparent 8 px stroke.

### 4.7 Charts
These reuse the Insights tokens:
- gridlines `rgba(15,23,42,0.04)` dashed 4,4
- axis labels 11 px `#94A3B8`
- bar width 24–28, 6 px top radius
- tooltip pin in Slate 900

The domain colour is training. The goal line is dashed `6,5`.

### 4.8 Cards on the Training dashboard
- **Today card:** the plan name, "5 exercises · ~45 min", the muscle chips, and a primary **Start** button. It is the dashboard hero.
- **Weekly ring:** "2 of 3 workouts" ring plus a Mon–Sun dot strip.
- **Muscle snapshot:** a small front/back heatmap plus "Most trained: Chest".
- **Recent workouts:** 3 rows.
- **Upcoming:** the next 3 scheduled days.
- **Strength highlight:** the top e1RM change.
- **Quick tools row:** chips for Plates, Warm-up and 1RM.

## 5. Motion

| Interaction | Spec |
|---|---|
| Set ✓ | Check scales 0.9 → 1 (`withTiming` 140 ms, `MotionCurves.standard`), row background cross-fades to tint 180 ms, `haptics.success()` |
| Rest start | Dock slides up 200 ms; track drains linearly using the wall clock (repaint each second, plus a CSS/Reanimated linear segment between seconds) |
| Rest end | `haptics.warning()`, dock tint cross-fade 180 ms |
| Live session expand/minimise | `translateY` 280 ms (`MotionDurations.sheet`) |
| Pill appear | Fade plus translateY 8 px, 180 ms |
| PR | Trophy chip scale-in 180 ms, plus `haptics.impactMedium()` once per PR |
| Reduced motion | Every transform becomes opacity-only; art is static; the pulsing dot is static |

**No springs.** Durations come from `MotionDurations` (100 / 140 / 180 / 200 / 250 / 280).

## 6. Haptics map (`src/utils/haptics.ts`)

| Event | Haptic |
|---|---|
| Stepper ± | selection |
| Set ✓ | success |
| Set unchecked | impactLight |
| Rest end (foreground) | warning |
| PR | impactMedium |
| Delete | impactLight (plus undo) |
| Finish | success |
| Error (invalid value) | error |

## 7. Copy tone
- Calm, direct, supportive (DESIGN.md §8.8).
- Prefer: "Great first workout", "Rest done · Set 3 ready", "Log this exercise twice to see a trend".
- Avoid gym-bro language and shame wording. Never "You failed". Instead: "Didn't hit 10? That's still progress; we'll keep the weight."
- Units are always shown. Numbers use the user's locale separators.

## 8. Accessibility
- Every set row has an accessibility label: "Set 2, previous 60 kilograms for 10 reps, weight 62.5, reps 10, not completed".
- ✓ is a toggle with `accessibilityState={{checked}}`.
- The rest dock announces the remaining time once a minute, plus "Rest done" (live region, polite).
- The body map has a list alternative (J2c). Muscles are `accessibilityRole="checkbox"`.
- Contrast:
  - all training text pairs ≥ 4.5:1
  - the heatmap is never colour-only; the tap detail shows numbers
- Text scales to 130%: set rows wrap the Previous column under the set number, and the inputs keep a 48 px height.

## 9. States (each screen has all of these, shown in the prototype)
- **Loading:** skeleton blocks (`#F1F5F9`, 10 px radius, shimmer opacity 0.6 ↔ 1 over 1 s; static under reduced motion). Loading is only real for cloud history and art downloads. Local data is instant.
- **Empty:** an Ionicons glyph at 24 px in a 48 px `trainingLight` circle, plus `headline-sm` and `body-md` text, plus one primary action.
- **Error:** inline `SheetNotice` style (`errorContainer`) with a retry. Sync errors **never block** local use; they show only as a small "Not backed up yet" chip on History.
- **Offline:** "Offline · saved on this device" chip (muted).
