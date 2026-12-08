# Training prototype v2 (GymMane flow, Calorify identity)

A side-by-side viewer. Left: GymMane's own screenshots (or a spec card where none exist). Right: our interactive phone, in Calorify light mode with the indigo training accent. The structure, order, states and interactions follow `docs/training/gymmane-study/` (mainly `A-train-session.md`); the visuals, copy of art and code are ours.

## Open it

- Served (preferred): <http://127.0.0.1:47614/prototype-v2/index.html> while the preview server is running, or from the `docs/training` folder run `python -m http.server 8000` and open <http://localhost:8000/prototype-v2/index.html>.
- Or double-click `index.html`: it also works over `file://`.

No build step. Classic `<script>` tags only, one global namespace (`window.P2`). It reuses tokens, icons, exercise art and the body map from `../prototype/` by relative path, so keep the two folders side by side. Fonts are copied into `assets/fonts/` so Firefox on `file://` also works.

Progression self-tests: open `tests.html`, or run `node js/progression.tests.js`.

The `reference/` screenshots are git-ignored (GymMane's art is CC BY-SA, their code GPLv3). If they are missing the left pane shows a placeholder instead.

## Screens

34 screens plus the Motion gallery, all built. The picker groups them; every screen has a state picker and a left pane (GymMane screenshot or a spec card).

| Group | Screens |
|---|---|
| Core flow | Home, Start sheet, Train (focus), Train (build), Live session, Rest panel, Finish |
| Library & progress | Progress, Body weight, Timeline, Compare, Weight trend, Monthly recap, Awards, Moments, Share, Library, Exercise detail, Trend, Routines, Routine editor, History, Workout, Day sheet |
| Profile & tools | Settings, Tools & calculators, Profile, Gym pass, Notes, Places, Onboarding, Circuits, Recovery, Measures |
| Design system | **Motion gallery** (every primitive M1 to M22 with a replay button) |

The state picker switches scenarios (for Home: routine planned, done, rest day, no plan with history, first run). Tapping around in the phone also moves the pickers and the left pane to the matching screen.

Clickable end to end: flow 12.A (hero / FAB / Start sheet, focus, build, session, finish, DONE) and 12.B (planned routine, session, finish, Next today, DONE with the hero in "done" state and the week strip updated).

## Folder map

```
index.html              viewer
tests.html              progression self-tests
css/app.css             phone styles (tokens come from ../prototype/css/tokens.css)
css/viewer.css          viewer chrome
css/motion.css          motion tokens, utilities, reduced-motion fallbacks
js/core.js              namespace, shims for v1 components, router, sheet stack, toast, event delegation
js/data.js              exercises, routines, simulated history (built with the real progression engine), selectors, scenarios
js/progression.js       pure progression rules (browser + node)
js/progression.tests.js self-tests
js/components/widgets.js art, mini figures, ring, bottom nav, parked pill
js/screens/*.js         home (+ sheets, Start sheet), train, session, finish
js/motion.js            P2.motion: press, NumberRoll, CountUp, fill, celebrate, stagger, label morph, chart draw, haptics + RulerPicker, WheelPicker, Stepper, TickRing, RestDrainBar, HoldToConfirm, SwipeRow
js/screens/motionGallery.js  Design system > Motion gallery
js/app.js               scenario switching, placeholder route
js/viewer.js            pickers, left pane, notes strip, scaling, route sync
```

### Adding a screen

1. Add a file in `js/screens/`, include it in `index.html` before `js/app.js`.
2. Register a route: `P2.routes.myRoute = { chrome: 'tab' | 'full', render(params) => html, after(el) }`.
3. Register sheets with `P2.sheetDefs.name = props => ({ title, sub, body, foot, cls })`, and open them with `P2.sheet.open('name', props)`.
4. Handle clicks with `data-a="action"` plus `P2.A.action = (el, ev) => {}`. Typing uses `data-i` and `P2.I`. Long press uses `data-lp`.
5. Call `P2.registerScreen({ id, group: 'core' | 'library' | 'profile', label, states, enter(stateId), ref: { imgs, spec }, notes: { copied, changed } })`. The viewer builds the picker, left pane and notes strip from it. Existing "coming next" entries live in `js/viewer.js`; replace one by registering the same id before `viewer.js` loads and removing it from that list.

## Known gaps (this pass)

Race chip, superset / jump-set chaining, stopwatch card, plate calculator, RPE / RIR column, deload-week banner, manual start-time ruler, forgot-to-finish, level-up and benchmark cards, sleep / energy check-in, tune card, session photos, routine editor, exercise detail, Weekly plan editor. Sound and voice are not simulated (haptics show as a chip, see Motion). Weight is shown in kg or lb per Settings in the set table and ruler only. The unit conversion, steps, nutrition and recovery blocks of GymMane's Home are intentionally left out.

<!-- builder:library -->
## Library, Routines and History (builder:library)

| Screen | Files | Left pane |
|---|---|---|
| Library (search, By area, Filters, grouped list, create / edit exercise) | js/screens/library.js | 06-library, store-05-library |
| Exercise detail (PR, Goal, NEXT, How to, History, Settings, Similar), history sheet, Trend | js/screens/exerciseDetail.js | 05-history (actually the detail screen) |
| Routines (fixed week / rotation, saved plans, groups, folder tiles, ready-made plans, menus) | js/screens/routines.js | 07-routines |
| Routine editor + per-set plan sheet | js/screens/routineEditor.js | spec card |
| History (month calendar), Day sheet, logged Workout view, fix-a-set sheets | js/screens/history.js | spec card |

Support: `js/data-library.js` (`P2.L`: state that resets with every scenario, back stack `L.open / L.back`, e1RM series and SVG charts, routine mutators, our eight ready-made plans) and `css/library.css`. Home was reworked in the same pass: week strip circles follow the spec (initial above a 32px circle, no routine initials), routine folder tiles show name, chevron, "..." and caption in full and open the editor.

Known gaps: drag reorder is up / down buttons; rotation is not wired into Home's hero; Notes, merge, media pick, share, PDF and import are stubs; no check-in pill (sleep / energy) on the Day sheet.

<!-- /builder:library -->

## Motion and interaction layer

Spec: [MOTION.md](MOTION.md) (tokens, haptic map, primitives M1 to M22, per-screen usage). Built in `css/motion.css` + `js/motion.js`; screens use it two ways.

**Declarative** (no JS in the screen): put `data-*` hooks in a template and `core.js` calls `P2.motion.scan()` after every render and every sheet render. The motion layer remembers the previous value per key, so a re-rendered element animates from the old value.

| Hook | Effect |
|---|---|
| (global) | M1 press on every `button`, `[data-a]`, `[role=button]` (scale 0.97 / 0.985, opacity 0.7 when reduced) |
| `data-stagger="6"` | M19 first-mount stagger of the children |
| `data-reveal` | M18 headline reveal |
| `data-count`, `data-dp` | M3 count-up on first view, NumberRoll when the value later changes |
| `data-roll="key"` | M2 NumberRoll when the value under the key changes |
| `data-fill="pct"`, `data-fill-ring` | M9 bar / ring fill from the old value, glow + success haptic at 100% |
| `data-draw`, `svg.pg-*` | M21 chart draw on first view |
| `data-morph="key"` | M16 label morph |
| `data-streak="n"` | M22 flame bump when it rises |
| `data-chips` + `data-ck` | M15 chip enter / leave |
| `data-tg` + `data-on` | check morph on a picked row |
| `data-hold` | hold-to-repeat (400 ms, 120 to 60 ms) for any `data-a` stepper button; an action that returns `false` stops it and shakes |
| `data-swipe="action"` | M11 swipe-to-delete row, then the action runs |
| `data-ruler`, `data-wheel` + `data-pick` | mounts M4 / M5; `P2.motion.pickers[name](value)` receives changes |

**Imperative**: `P2.motion.numberRoll`, `countUp`, `fill`, `celebrate(level, el)` (one large per workout, `resetSession()`), `staggerIn`, `labelMorph`, `headlineReveal`, `chartDraw`, `haptic(kind)`, `shake`/`limit`, `pulse`, and the components `RulerPicker`, `WheelPicker`, `Stepper`, `TickRing`, `RestDrainBar`, `HoldToConfirm`, `SwipeRow`.

**Where it is wired**
- Home: card stagger, streak flame + roll, This-week tiles count up, goal ring fill, heatmap draw, hero label morph (Start, Resume, Train again).
- Train: muscle chips enter / leave, "Start · N exercises" label morph, picked rows check morph, list stagger.
- Session: countdown (5-4-3-2-1, Go; respects Settings > Countdown), exercise pager with a progress strip fill, reps / weight steppers with NumberRoll and hold-to-repeat, tapping a value opens a RulerPicker sheet (step from Settings > Weight step, display units, Plates hint via `P2.openPlates`, type-it fallback), TickRing with medium haptic, one-SVG rest drain bar (light haptics in the last 3 s, heavy + flash + collapse at 0, +/-15 animates; default from Settings > Rest timer), HoldToConfirm unlock, swipe to delete a set with Undo, small celebrate when a set is a record.
- Finish: headline reveal, count-up tiles, large (record / goal) or medium confetti, records stagger.
- Progress, Trend, Body, Library, Exercise detail: chart draw on first view, count-up hero values, NumberRoll PR values, bars fill.
- Onboarding: age / height WheelPickers, bodyweight RulerPicker, step progress fill.
- Tools: every numeric input opens a RulerPicker sheet (typed fallback), steppers hold-to-repeat, NumberRoll results, a fill gauge under the 1RM percentage.
- Shell: sheets slide 280 ms and drag down to dismiss, toasts slide up 12 px (4 s), long-press on Play gives a medium haptic.

**Viewer controls**: "Reduced motion" (adds `body.reduced`, also follows the OS setting) swaps every primitive for its fade-only fallback; "Show haptics" shows a `haptic · medium` chip beside the phone whenever a haptic would fire (it also calls `navigator.vibrate` on Android Chrome). The **Motion gallery** (Design system group) demos M1 to M22 one by one.

**Known gaps**: no sound; haptics are simulated by the chip on desktop; LAST / NEXT, history and the other read-only screens only get the shared press and stagger; the exercise pager is a re-render with an animation, not a gesture swipe; the existing circuits / recovery timers keep their own transitions; the session shows lb only in the set table and ruler (LAST / NEXT and history lines stay kg).

## Licensing

GymMane is GPLv3 (code) with CC BY-SA art. Nothing here is copied from it: the layout, copy structure and behaviour were reproduced from our own written study and drawn with our own components, art and icons. GymMane screenshots appear only as `<img>` on the left pane for comparison and are not shipped (the folder is git-ignored).
