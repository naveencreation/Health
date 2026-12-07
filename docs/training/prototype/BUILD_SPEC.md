# Prototype build contract (for the builders)

You are building a **high-fidelity, interactive HTML/CSS/JS prototype** of the Calorify / Nomzo **Training module**. It is a design artefact for the product owner to click through. It is **not** production code, and **nothing under `src/` may be touched.**

## Read first (mandatory)
1. `docs/training/08-design-specification.md`: tokens, component specs, motion, haptics (simulate haptics with a tiny CSS "tick" flash and a console log).
2. `docs/training/09-screen-inventory.md`: **every screen and state you must build.**
3. `docs/training/07-navigation-flow.md`: nav variants A / A2 / B, the live layer, the pill and back behaviour.
4. `docs/training/06-user-journeys.md`: flows to make clickable.
5. `DESIGN.md` (repo root): the app's design system. Follow it exactly. The look must match the real app.
6. For reference on the real app's look, read these RN source files (do not edit them):
   - `src/screens/main/TodayScreen.tsx`
   - `src/components/navigation/BottomNavBar.tsx`
   - `src/components/navigation/Header.tsx`
   - `src/components/today/TodayMetricGrid.tsx` (find it with Glob)
   - `src/theme/colors.ts`, `src/theme/typography.ts`

## Hard technical constraints
- **It must work by double-clicking `index.html` (`file://`).** That means:
  - **No ES modules** (`type="module"` fails on file://).
  - **No `fetch`/XHR** for local files.
  - Use classic `<script src>` files that attach to one global namespace, `window.P`.
- No build step is required to *open* it. You may write Node scripts under `prototype/tools/` that generate data `.js` files, and you must run them and commit their output files into `prototype/`.
- No external network: no CDNs, no Google Fonts. Everything is local.
- **Fonts:** `assets/fonts/Urbanist_400Regular.ttf` … `Urbanist_800ExtraBold.ttf` via `@font-face`. **Icons:** `assets/fonts/Ionicons.ttf` plus the glyph map `assets/vendor/ionicons-glyphmap.json`, converted by a tools script into `js/data/ionicons.js` (`P.ICON = {name: codepoint}`). Render with `<i class="ion" data-i="barbell-outline"></i>` or a helper `P.icon(name, size)`.
- **Art:** `assets/art/<slug>/frame-{1,2,3}.svg` (Workout Guide, CC BY-SA 4.0; one `<path>` each, viewBox 512).
  - A tools script extracts the `d` attribute of each frame into `js/data/art.js` (`P.ART = {slug: [d1,d2,d3]}`).
  - Render as inline SVG with `fill` = the ink colour (`#1E293B`).
  - Animate with a CSS keyframe ping-pong cross-fade over 1.56 s (72% hold, 28% fade).
  - `prefers-reduced-motion` and the debug toggle "Reduced motion" give a static frame 1.
  - `assets/art/manifest.subset.json` has the names, muscles and equipment of these 42 exercises.
- **Body map:** `assets/vendor/body-highlighter/{bodyFront,bodyBack,bodyFemaleFront,bodyFemaleBack}.ts` (MIT). A tools script converts them into `js/data/bodymap.js` (`P.BODY = {male:{front:[{slug, left:[d], right:[d], common?:[d]}], back:[…]}, female:{…}}`). Inspect the TS shape first and keep every path. viewBox: read it from the upstream repo's `components/` SVG wrapper files in `D:/Code/Naveen/Personal/_reference/HichamELBSI_react-native-body-highlighter/components/` (do not guess).
- **Frame:** the page background is `#F4F1EA`. A centred **390 × 844 phone frame** (radius 44, 10 px Slate 900 bezel) holds the app. The **debug panel** sits to the right of the phone on desktop (collapsible).
- Vanilla JS plus CSS only. No frameworks.
- Keep files small and organised; one screen per file.

## Directory layout (fixed)
```
prototype/
  index.html                 loads css + scripts in order
  css/tokens.css             CSS custom properties (all colours/radii/type from DESIGN.md + training tokens)
  css/base.css               reset, phone frame, typography classes, layout helpers
  css/components.css         buttons, chips, cards, sheets, steppers, keypad, set rows, toasts, skeleton...
  js/core/p.js               namespace, tiny helpers: h()/html templating, $, on() delegation, fmt (kg/lb, mm:ss, t)
  js/core/store.js           app state + sample data access + localStorage persistence (key "nomzoTrainingProto")
  js/core/router.js          tabs + per-tab sub-screen stack + sheets + live layer + back()
  js/core/ui.js              shared UI builders (card, button, chip, segmented, stepper, emptyState, skeleton, sheet, toast, confirm)
  js/core/haptics.js         P.haptic(kind): visual tick + console
  js/data/ionicons.js        generated
  js/data/art.js             generated
  js/data/bodymap.js         generated
  js/data/exercises.js       42 exercises (from manifest.subset.json + our OWN instructions/cues)
  js/data/sample.js          sample user, gym profile, routines, programs, 6 weeks of history, food log numbers
  js/domain/*.js             pure functions: e1rm, plates, warmup, rpe, volume, prs, progression, muscles, kcal
  js/components/*.js         exerciseArt, bodyMap, setRow, keypad, restDock, pill, charts (svg bars/line/ring)
  js/screens/*.js            one file per screen id (doc 09), each registers P.screens['id'] = {title, render(params), mount(root, params)}
  js/debug.js                debug panel
  tools/*.js                 generators (node)
```

## Global API contract (Builder 1 creates this; Builders 2 and 3 use it and must not break it)
- `P.store`:
  - `get()` returns the state object
  - `set(mutator)` applies a mutation, persists and re-renders
  - `reset()`
  - the state includes `{ settings, profile, gyms, routines, programs, activeProgram, history[], live|null, today:{eatenKcal, budgetKcal, cardioBurnKcal, steps, stepsSource, ...}, debug:{art:'wg', forceState:null, offline:false, restSpeed:1, reducedMotion:false} }`
- `P.router`:
  - `tab(id)`
  - `hubSection(screenId, params)` switches across top-level Training hub sections (`Overview`, `Library`, `Routines`, `History`, `Progress`, `Tools`) keeping `train` as the slide-in root under `Today`
  - `push(screenId, params)` pushes onto the current stack
  - `back()` handles dialogs, sheets, `LiveSession` minimisation, Training sub-screens, and closing the Option B `TrainingHub` slide-in back to `Today`
  - `sheet(renderFn|screenId, params)` and `closeSheet()`
  - `openLive()` and `minimiseLive()`
  - `current()`
- `P.screens[id]` has `render(params)`, which returns an HTML string, and an optional `mount(rootEl, params)`, which attaches listeners and timers. It must return a cleanup function if it starts timers.
- `P.ui.*` builders return HTML strings. Use event delegation with `data-action` attributes, which the router and `P.on` handle.
- `P.domain.*` is pure and unit-testable from the console: `P.domain.e1rm(100,5)`, `P.domain.plates(102.5,{bar:20,plates:{25:4,…}})`.
- Units: state is stored in **kg**. Display through `P.fmt.w(kg)` using `settings.units`.
- `P.haptic('success'|'selection'|'warning'|'impactLight'|'impactMedium'|'error')`.
- **Re-render model:** `P.store.set()` re-renders the visible screen, the pill and the live layer (keeping their scroll positions). Inputs that are being typed into must not lose focus. Use the keypad sheet for numbers (no native inputs for weight/reps), so this is simple.

## Finalized Navigation (Option B) & Accent Colour (Indigo `#4F46E5`)
- **BottomNavBar (unchanged):** `Today · Nomzo · [Scan FAB] · Insights · Profile`.
- **Training Entry:** Dedicated **Gym & Training card** inside `Today` (`Body & activity` section) opens the full `TrainingHub` via Calorify's slide-in navigation pattern, with internal top section pills (`Overview · Library · Routines · History · Progress · Tools`).
- **Training Colour:** Locked to Indigo (`#4F46E5`) CSS variables in `tokens.css`.
- **Calorie Model (Refined Option C2):** Profile `activityLevel: 'moderate'` (`1.55× TDEE`) defaults `addWorkoutKcalToBudget` to `false` (`Off`) with Measured vs Estimated tags and Health Connect step overlap deduction.

**Scan FAB:** 52 px lime `#CDE26D` circle with a 3 px white halo, raised 16 px, camera icon. In the prototype it opens a `"Scan meal (existing feature)"` sheet and auto-minimises any live session so the floating pill remains preserved.

## Debug panel (right side, collapsible)
- Hardware Back (`nav:back`) & `Open Training Hub` triggers
- Calorie C2 TDEE toggle (`Moderate 1.55× · Add-back Off` vs `Sedentary 1.2× · Add-back On`) & `Steps: Health Connect / Manual`
- Art source (`Workout Guide` / `Glyph fallback`) & `Reduced motion`
- Force screen state (`normal` / `empty` / `loading` / `error`) + `Offline` + `Rest speed ×1 / ×10`
- Simulations (`App kill & relaunch`, `>6h old draft`, `New user (empty)`, `Reset sample data`) + `Jump to screen…`

**Buttons**
- "Simulate app kill & relaunch": reload with the live draft kept, which shows the resume behaviour
- "Simulate >6h old draft"
- "New user (empty)"
- "Reset sample data"
- "Jump to screen…" (a list of every screen id)

## Content rules
- **Exercise instructions and form cues must be written fresh by you**, in plain language: 3–5 steps plus 1–2 cues. **Do not copy or paraphrase** text from free-exercise-db, ExerciseDB, Everkinetic, GymMane or any website.
- Program templates use generic names only ("Full Body Beginner", "Upper / Lower", "Push · Pull · Legs", "Beginner Strength 5×5", "Bodyweight Basics", "Dumbbell Only"). No brand names.
- Copy tone follows doc 08 §7. Banned words: Elevate, Seamless, Unleash, Next-Gen.
- Sample data must be realistic. Body weight is 72 kg. Six weeks of PPL-ish history shows sensible progression (bench 55 → 62.5 kg). The Today calorie numbers (budget 2,050, eaten 1,240, steps 6,420) are consistent with the kcal rules in doc 13 §6.

## Quality bar
- Pixel care: 10 px radius cards, 1 px `rgba(15,23,42,0.06)` borders, **no shadows** except floating elements (pill, popovers, toasts), Urbanist everywhere, Ionicons only, tabular numbers.
- Every tappable element is ≥ 44 px (≥ 48 for set ✓ and keypad keys).
- No console errors. Test by opening `index.html` in a browser (with Claude-in-Chrome tools if available; otherwise reason carefully).
- When done, list what you built, what you verified and anything incomplete. Be honest about gaps.
