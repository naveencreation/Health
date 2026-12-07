# 10: Component inventory

Each component has one of these statuses:
- **REUSE:** use the existing component as is.
- **EXTEND:** add an optional prop to the existing component, without changing its default behaviour.
- **NEW-SHARED:** a new component in `src/components/common/`, usable app-wide.
- **NEW-FEATURE:** a new component in `src/features/training/components/`.

Existing component paths were verified in the research (doc 01).

## 1. Existing components to reuse

| Component | Path | Use in training | Status |
|---|---|---|---|
| `SlideInSubScreen` | `src/components/...` (barrel) | Every hub sub-screen | REUSE |
| `useSubScreenStack` | `src/navigation/useSubScreenStack.ts` | Hub navigation | REUSE |
| `useBackHandler` | `OverlayContext.tsx:147` | Live layer, sheets | REUSE |
| `ConfirmationModal` | barrel | Discard, delete, finish with unchecked sets | REUSE |
| `TimePickerModal` | barrel | Backdated start time, edit times | REUSE |
| `AnimatedProgressBar` | `components/common` | Session progress, muscle bars | REUSE |
| `AnimatedSvgRing` | `components/common` | Weekly ring, expanded rest ring | REUSE |
| `SubScreenHeader`, `HeaderIconButton`, `SettingsSection`, `SettingsRow`, `SheetHeader`, `sheetStyles`, `SheetNotice` | `ProfileUI.tsx` | Settings, gym editor, sheet headers, notices | REUSE |
| `EntryActionPopover` | barrel | Set row ⋯ / history row actions | EXTEND (add a `training` look to `ENTRY_POPOVER_LOOKS`) |
| `TrendLineChart`, `GoalBarChart`, `StatTiles`, `ChartTooltipCard` | `InsightCharts.tsx` | e1RM trend, workouts/week, volume, completion tiles | REUSE (pass training colours). If a colour is hard-coded per metric, EXTEND with a `color` prop |
| `MetricCard` | `components/report` | Insights Training section | REUSE |
| `ChartTypeToggle` | `components/report` | Bars vs line | REUSE |
| `PressableScale` | `components/report` | Tappable cards | REUSE |
| `useUndoToast` | `src/hooks/useUndoToast.ts` | Set and exercise delete undo | REUSE |
| `WheelPicker` | `features/onboarding/components` | Rest duration picker (mm:ss) | REUSE (import by relative path rule: cross-feature import through `@/features/onboarding`) |
| `haptics` | `src/utils/haptics.ts` | Everywhere (doc 08 §6) | REUSE |
| `OverlayContext` & `OverlayHost` | `src/navigation/` | Option B `trainingHub` slide-in root | EXTEND (`ActiveModal` gains `'trainingHub'` in `SLIDE_IN_MODALS`) |
| `RiaActionCard` | `features/ria/cards` | `propose_workout` view | EXTEND (one switch case) |

## 2. New shared primitives (NEW-SHARED, `src/components/common/`)

These fill the gaps doc 03 §8 found. They are built once and used by training first. Existing screens are **not** migrated in this project.

| Component | Purpose | Props (sketch) |
|---|---|---|
| `Button` | Primary, secondary, ghost, destructive, following DESIGN.md §5.5 | `variant, size ('md' 48 / 'lg' 52), label, icon?, color? (domain), onPress, disabled, loading, accessibilityLabel` |
| `Stepper` | `[−] value [+]` with long-press repeat and haptic selection | `value, onChange, step, min, max, format?, size ('md' 40 / 'lg' 48), accessibilityLabel` |
| `SegmentedControl` | DESIGN.md §5.4 track and pill | `options, value, onChange` |
| `Chip` | Filter, selectable and info chips | `label, selected?, onPress?, onRemove?, tone ('neutral' / domain), icon?` |
| `EmptyState` | Icon circle, title, body and action | `icon, title, body, actionLabel?, onAction?, tone` |
| `Skeleton` | Shimmer block | `width, height, radius` |
| `BottomSheet` | DESIGN.md §5.6 sheet (scrim, 16 px top radius, handle, back handler, keyboard-aware) | `visible, onClose, title?, children, snap?` |

## 3. New feature components (NEW-FEATURE, `src/features/training/components/`)

| Component | Screens | Notes |
|---|---|---|
| `TrainingTodayCard` | today | 5 states (doc 09 §A). Exported from `@/features/training` and imported by `TodayScreen` |
| `ActiveWorkoutPill` | app-level | Reads `useTrainingSession()` |
| `LiveSessionLayer` | app-level | Hosts `LiveSessionScreen`, expand/minimise animation |
| `ExerciseArt` | library, detail, session, picker | Frames, cross-fade, reduced motion, fallback glyph, lazy load |
| `ExerciseRow` | library, picker | Thumbnail, name, meta, selection checkbox |
| `BodyMap` | bodymap, muscles, detail, dashboard | `mode: 'select'/'heat'/'highlight'`, `sex`, `side`, `values`, `onToggle` |
| `MuscleChips` | detail, dashboard, complete | — |
| `SetRow` | live, session edit | Doc 08 §4.1 |
| `SetKindBadge` | set row | W / D / F / number |
| `NumericKeypadSheet` | live, routine editor, tools | Doc 08 §4.2 |
| `PlateStrip` | keypad, plate tool, set hint | Coloured plate pills |
| `RestDock`, `RestSheet` | live | Wall-clock countdown |
| `ExerciseSessionCard` | live | Collapsed and expanded |
| `ExerciseStrip` | live | Chips with progress, superset brackets |
| `TargetChip` | live, routine | Progression target plus apply |
| `SupersetBracket` | live, routine editor | — |
| `RoutineCard`, `ProgramCard` | routines | — |
| `WeekRing`, `WeekDotStrip` | dashboard | — |
| `SessionSummaryRow` | dashboard, history | — |
| `MonthCalendar` | history | Training dots |
| `PrBadge`, `PrList` | complete, session, progress | — |
| `MuscleBars` | progress, muscles | — |
| `KcalExplainerSheet` | complete, session | Shows MET, minutes, kg, step overlap |
| `GymEquipmentGrid`, `PlatePairsEditor` | gymEdit | — |
| `WorkoutProposalCard` | nomzo (`features/ria/cards`) | Lives in the ria feature, uses training hooks |

## 4. Dependency check
- **No new UI library.** Everything uses React Native, Reanimated, react-native-svg and Ionicons.
- **The only new native dependency is `expo-keep-awake`**, used by `LiveSessionLayer` while it is expanded and the setting is on.
