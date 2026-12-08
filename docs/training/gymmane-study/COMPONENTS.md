# Component inventory and library matches

Every component the GymMane-style screens need (from A/B/C study docs and prototype-v2), each with the best match from the libraries the owner shortlisted on 2026-12-09.

## Read this first

- **All of these libraries are React DOM (web) components**, built on shadcn, Tailwind or CSS modules, Framer Motion and sometimes WebGL. Our app is **React Native**, so none of them can be installed into `src/`. The usable path is to treat a library component as the **design and motion reference**, then rebuild it in React Native with Reanimated 4 and react-native-svg using our tokens.
- **Licensing:**
  - *Free / open source:* Arc's free tier (MIT), Animata (MIT) and Once UI. Their code can be read and ported, keeping the licence notice.
  - *Paid (Pro):* Arc Pro and the uibrik Pro items. Don't reconstruct their source without buying them.
  - *Not checked yet:* Gauge UI, Fisher UI, Chamaac and audiocn. Check each one's licence before porting anything.
- **Libraries:**

  | Name used below | Site |
  |---|---|
  | Arc | uiarc.dev, 263 components |
  | uibrik | uibrik.com, 414 components |
  | Fisher | ui.jakobfisker.dk, 66 components |
  | Gauge | gauge-ui.dev |
  | Once | Once UI |
  | Animata | animata.design |
  | Chamaac | chamaac.com |
  | audiocn | audiocn.dev |
  | Aria Icons | icons.leularia.com |

- **Legend:** ★ = recommended pick. (Pro) = paid.

## 1. App shell and navigation

| # | Component | Used in | Best match | Alternatives |
|---|---|---|---|---|
| 1 | Floating bottom tab bar with centre Play button (tap = start, long-press = start sheet) | Shell | ★ Animata `navigation/fluid-tabs` (free) + our own Play FAB | Once `TabBar`, Arc Liquid tab bar (Pro), uibrik Morph Tab Bar (Pro) |
| 2 | Long-press menu off the Play button | Shell | ★ Animata `navigation/speed-dial` | Fisher Bloom Menu |
| 3 | Parked-session pill (minimised workout) | Shell | ★ uibrik Section Pill | Arc Dock (Pro) |
| 4 | Bottom sheet (stacked sheets) | Everywhere | ★ Arc Bottom sheet / Drawer (free) | Once `Drawer` |
| 5 | Toast with Undo | Move day, archive, keep training | ★ Arc Toast (free) | uibrik Toast, Arc Undo toast (Pro), Fisher Hold to Confirm (has undo) |
| 6 | Large-title header ("Tuesday, Nov 17") | Home | ★ uibrik Large Title Header | n/a |
| 7 | Segmented control | Ranges, units, rotation/weekly | ★ Arc Segmented control | uibrik / Once Segmented Control |
| 8 | Dropdown / "…" menu | Routine and session menus | ★ Arc Dropdown menu / Context menu | Once `Dropdown` |
| 9 | Confirm destructive action | Delete routine or workout | ★ Arc Confirm morph | Arc Hold to confirm, Arc Dialog |

## 2. Home / Today

| # | Component | Best match | Alternatives |
|---|---|---|---|
| 10 | Hero card with 5 states + big primary button | ★ Arc Button (morphs its label width) inside our card | uibrik Soft Button |
| 11 | Streak pill (flame + rolling number) | ★ Arc Animated counter inside a pill | Fisher Number Ticker |
| 12 | Week strip Mon–Sun (done / today / rest / off / future) | ★ Our own `DateStripView` (already built) | uibrik Progress Dots for the idea |
| 13 | Weekly goal ring "2/4 days" | ★ Animata `graphs/ring-chart` | Gauge UI ring, Arc Activity rings (Pro), uibrik Daily Rings (Pro) |
| 14 | Stat tiles (volume / sets / PRs) | ★ Arc Metric card + Animated counter | Once `StatTile`, uibrik KPI Tile, Chamaac Stats Cards |
| 15 | Activity heatmap | ★ Arc Activity heatmap (free) | Once `Heatmap`, uibrik Streak Calendar (Pro) |
| 16 | Routine folder cards (horizontal) | ★ uibrik Folder Peek | Arc Card stack, Arc Folder stack (Pro) |
| 17 | Recommended exercise tiles (horizontal) | ★ Arc Scroll area + Card | Arc Carousel |
| 18 | Folder tiles (Routines / Tools / Journal) | ★ uibrik Folder Peek | n/a |
| 19 | Day-off sheet options with tick | ★ Arc Radio cards | Once `RadioGroup` |
| 20 | Weekly-goal stepper | ★ Arc Number field | uibrik Stepper Button |

## 3. Train: choose focus and build session

| # | Component | Best match | Alternatives |
|---|---|---|---|
| 21 | Tappable front/back body map | ★ Our own `BodyMap` (no library has one) | n/a |
| 22 | Removable muscle chips | ★ Fisher Tags (animated move into the selected group) | Arc Tag input / Chip group, Once `Tag` |
| 23 | Exercise picker with search, add/drop | ★ Arc Search field + Multi-select | Arc Expanding search |
| 24 | "START · N EXERCISES" with a counting label | ★ Arc Button / Action swap (label morph) | n/a |

## 4. Live session

| # | Component | Best match | Alternatives |
|---|---|---|---|
| 25 | Start countdown 5-4-3-2-1 overlay | ★ Arc Countdown | Once `CountdownFx`, Animata `text/counter` |
| 26 | Elapsed clock in the header | ★ Arc Animated counter | uibrik Time Tracker (Pro) |
| 27 | "Exercise 1 of N" segmented progress strip | ★ uibrik Progress Dots | Arc Stepper, uibrik Page Indicator |
| 28 | Exercise pager (slide between exercises) | ★ Arc Carousel | Fisher Card Stack |
| 29 | **Rest panel: big countdown, drain bar, ±15, tap to change** | ★ Gauge UI linear gauge (tick drain bar) + Arc Countdown | Animata `widget/study-timer`, audiocn Level Meters (bar style) |
| 30 | Swipe to skip rest | ★ Arc Swipe actions | Arc Slide to confirm (Pro) |
| 31 | **Reps / weight −/+ steppers** | ★ Arc Number field | uibrik Stepper Button, uibrik Scrub Number (Pro), Arc Scrub input |
| 32 | **Tap number → ruler picker** | ★ **Fisher Weight Widget** (horizontal weight ruler that snaps; closest match) | Arc Ruler slider (free), Fisher Wheel Picker, Fisher Knob Slider |
| 33 | Set tick ring → done state | ★ Arc Icon morph (to a check) | uibrik Tactile Toggle, Arc Confirm morph |
| 34 | Hold to unlock the locked screen | ★ Arc Hold to confirm | uibrik / Fisher Hold to Confirm |
| 35 | Overview: reorder exercises | ★ Arc Reorderable list | Once `Sortable` |
| 36 | Swipe a set row to delete | ★ Fisher Swipeable List | Arc Swipe actions, uibrik Swipe Rows (Pro) |
| 37 | RPE / effort picker | ★ **uibrik Effort Dial** | Arc Rating, audiocn Knobs |
| 38 | Plate breakdown visual | Custom (no library match) | n/a |

## 5. Finish / summary

| # | Component | Best match | Alternatives |
|---|---|---|---|
| 39 | Confetti on finish | ★ Fisher Confetti 2 (bursts from the tapped element) | Once `CelebrationFx`, Arc Celebrate button (Pro) |
| 40 | Count-up tiles (duration, sets, volume) | ★ Arc Animated counter | Fisher Number Ticker, Animata `text/counter` |
| 41 | Headline reveal ("New personal record") | ★ Arc Text reveal / In-view title | uibrik Blur Reveal |
| 42 | Records list / vs last time | ★ Arc Timeline | Animata `list/animatedtimeline` |

## 6. Library, exercise detail, routines, history

| # | Component | Best match | Alternatives |
|---|---|---|---|
| 43 | Search + filter chips | ★ Arc Search field + Filter toolbar + Chip group | uibrik Filter Bar (Pro) |
| 44 | e1RM / volume trend line | ★ Arc Line chart (+ Sparkline in rows) | Once `LineChart` / `Sparkline` |
| 45 | PR / goal / NEXT cards | ★ Arc Metric card | Once `StatTile` |
| 46 | Exercise settings: progression rule picker | ★ Arc Radio cards | Once `RadioGroup` |
| 47 | Weekly plan day toggles | ★ Arc Toggle group | n/a |
| 48 | Routine templates cards | ★ Arc Expandable card | Arc Card |
| 49 | Routine editor reorder + supersets | ★ Arc Reorderable list | Once `Sortable` |
| 50 | History month calendar with workout dots | ★ Arc Calendar (free) | Once `Calendar` |

## 7. Progress and stats

| # | Component | Best match | Alternatives |
|---|---|---|---|
| 51 | Weekly volume bars | ★ Fisher Rounded Bar Chart | Arc Bar chart, Animata `graphs/bar-chart` |
| 52 | Muscle split donut | ★ Fisher Rounded Donut Chart | Arc Donut chart, Animata `graphs/donut-chart` |
| 53 | Balance radar | Custom SVG (no free match) | Arc Radar chart (Pro), uibrik Orbit Radar (Pro) |
| 54 | Muscle recovery map | ★ Our own `BodyMap` coloured by recovery | n/a |
| 55 | Sleep / energy card | ★ uibrik Sleep Stages (free) | Animata `widget/sleep-tracker` |
| 56 | Bodyweight line with range brush | ★ Arc Brush chart | Arc Line chart |
| 57 | BMI / body-fat band gauges (Tools too) | ★ Gauge UI (zones, needle, linear gauges) | Once `RadialGauge` / `LinearGauge`, Chamaac Gauge, Animata `graphs/gauge-chart` |
| 58 | Monthly recap story pager | ★ Arc Card stack + uibrik Progress Dots | Fisher Card Stack, Arc Slot text for the big numbers |
| 59 | Medals grid (locked / unlocked) | ★ Arc Badge + Card | uibrik Verified Badge, Arc Holo card (Pro) for unlocked |
| 60 | Share sheet | ★ uibrik Share Menu (free) | Arc Share sheet (Pro), uibrik QR Share (Pro) |
| 61 | Before/after photo compare | ★ Arc Image compare | Fisher Image Comparison, uibrik Compare Slider |

## 8. Onboarding, profile, settings, tools

| # | Component | Best match | Alternatives |
|---|---|---|---|
| 62 | Multi-step onboarding with progress | ★ Fisher Wizard Form | Arc Stepper, uibrik Interest Picker (goals), uibrik Multi-step Form (Pro) |
| 63 | Age / height / weight pickers | ★ Fisher Wheel Picker + Fisher Weight Widget | Arc Ruler slider |
| 64 | kg/lb unit toggle | ★ Arc Segmented control | Arc Billing toggle |
| 65 | Settings categories with search | ★ Once `SettingsLayout` / `Setting` | Arc Settings page (Pro) |
| 66 | Toggles | ★ Arc Switch | Fisher Apple Switch |
| 67 | Default-rest / percentage sliders | ★ Arc Slider | Fisher Value Slider, Arc Elastic slider |
| 68 | Reminder time and days | ★ Arc Time picker + Fisher Frequency Picker | Fisher Wheel Picker |
| 69 | Avatar + edit profile | ★ Arc Avatar | uibrik Avatar Upload |
| 70 | Calculator number inputs | ★ Arc Number field | Arc Scrub input |
| 71 | Notes editor | ★ Arc Textarea | Once `RichTextEditor` |
| 72 | Circuit interval player | ★ Animata `widget/study-timer` + Gauge UI dial | Arc Countdown |
| 73 | Breathing guide circle | Custom (no match) | n/a |

## 9. Icons

- Our standard stays **Ionicons** (CLAUDE.md).
- Use **Aria Icons (icons.leularia.com)** only to find icons Ionicons lacks, such as a weight plate, kettlebell or bed-rest variants. Its 1.35M icons come from many sets with different licences, so check each one.

## Not relevant here
- **Chamaac:** mostly shader backgrounds. Its Gauge and Stats Cards are covered above.
- **audiocn:** audio mixer UI. Only its Knobs and Level Meters are loose visual references, for RPE and the rest drain bar.

## Recommended core set
Arc (free tier), plus these specific pieces:
- Fisher: Weight Widget, Wheel Picker, Tags, Confetti, Wizard Form
- Gauge UI: rest drain bar and tool gauges
- uibrik: Effort Dial, Folder Peek, Sleep Stages, Share Menu
- Animata: ring-chart, fluid-tabs

This covers 65 of 73 components. The rest are ours, already built or custom: body map, week strip, plate visual, breathing circle, radar.
