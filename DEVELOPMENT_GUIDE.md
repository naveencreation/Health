# Calorify — Development Guide

How to set up, run, test, build and change this app safely. Read [ARCHITECTURE.md](ARCHITECTURE.md) first. Before writing Expo-specific code, check the SDK 57 docs: https://docs.expo.dev/versions/v57.0.0/.

## 1. Prerequisites

- **Node and npm.** `package.json` declares no `engines` field and the repo has no `.nvmrc`; analysis was done on Node 24.
- **Android work:** Android Studio with SDK 36 and a device or emulator. Health Connect needs a real device or an emulator image that ships the Health Connect app.
- **EAS CLI,** run through `npx eas-cli` (not a dependency).
- **Firebase CLI,** only to deploy rules. It is not a dependency and no script wraps it.

## 2. Setup

```bash
npm install          # also runs scripts/patch-expo-notifications.js (postinstall)
```

- **Do not** install with `--ignore-scripts`. That skips the patch that stops `expo-notifications` from crashing Expo Go on Android.
- **Environment.** Copy `.env.example` to `.env`. `.env` and `.env.*` are gitignored; `.env.example` is tracked. Set:
  - `EXPO_PUBLIC_FIREBASE_API_KEY`, `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`, `EXPO_PUBLIC_FIREBASE_PROJECT_ID`, `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET`, `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `EXPO_PUBLIC_FIREBASE_APP_ID`
  - `EXPO_PUBLIC_GOOGLE_CLIENT_ID`, which is optional and only shows the Google-button stub in SavePlanScreen

  `EXPO_PUBLIC_*` values are bundled into the client and are not secret. Even so, don't paste real values into docs, issues or logs. `src/services/firebase.ts` falls back to a hardcoded config if the env vars are missing.
- **Native Firebase.** `app.json` sets `android.googleServicesFile: ./google-services.json`, which RN Firebase Analytics and Crashlytics need. iOS has no `googleServicesFile` configured (TD-M20).
- **Gemini.** No key is needed to build. Each user enters their own key in the app (BYOK).

## 3. Running

| Command | What it does |
|---|---|
| `npm start` | Expo dev server (`a` = Android, `w` = web) |
| `npm run start:mcp` | The same, with the Expo MCP server (`EXPO_UNSTABLE_MCP_SERVER=1`) |
| `npm run android` | `expo run:android`: generates `android/` (CNG) and builds a debug app |
| `npm run android:release` | `android:clean` (cmd.exe syntax, **Windows only**) + release variant |
| `npm run web` | Web build, rendered in a 480 px phone frame |

**Expo Go vs dev build**

| Feature | Expo Go | Dev or release build |
|---|---|---|
| RN Firebase Analytics and Crashlytics | no-op (lazy require) | ✓ |
| Health Connect | ✗ (possible startup crash, P-1) | ✓ (Android) |
| Notification channels | skipped | ✓ |
| Local notifications | warn-only (patched) | ✓ |

The `development` EAS profile sets `developmentClient: true`, but `expo-dev-client` is not installed (TD-M20). Use `npm run android` for local native builds.

## 4. Testing

**Always typecheck first** (AGENTS.md). Run the tests only when it passes. A rules-emulator suite is roadmap task RM-00b (the emulator needs a new dev dependency, so it needs approval); until then `src/services/sync/__tests__/schemas.test.ts` is the only rules check (it parses `firestore.rules`).

```bash
npx tsc --noEmit
npm test                                                           # all suites
npx jest src/services/ai/cards/__tests__/RiaCardParser.test.ts     # one file
npx jest -t "duplicate"                                            # tests whose name matches
```

- **Current state (2026-11-28):** `tsc` passes. `npx jest --silent`: 174 suites, 1245 tests, all pass. If jest-expo cannot find `@react-native/jest-preset`, run `npm install` (or `npm ci`).
- `jest.config.js` forces `NODE_ENV=test`. A global `NODE_ENV=production`, which is common on Windows, would otherwise make React drop `act` and break Testing Library.
- **Global mocks** in `jest.setup.js`:
  - Reanimated, a hand-written mock. If a component needs an API it lacks (for example `createAnimatedComponent`, `useAnimatedProps`, `Extrapolation`, `useReducedMotion`), add it there.
  - AsyncStorage
  - `firebase/firestore`
  - `@/services/firebase` (`auth.currentUser.uid === 'test_user_123'`)
- `firebase/storage` maps to `src/__mocks__/firebaseStorageMock.js`.
- **Where to put tests:** in a co-located `__tests__/` folder next to the code.

  | Type of code | Test with |
  |---|---|
  | Pure services (`services/domain`, `services/logs`, `services/sync`, `features/*/services`, the notification engine, AI cards and validators) | plain unit tests |
  | Hooks and components | `@testing-library/react-native` |
- **What new or changed code should cover:**
  - every formula change in `*Analytics.ts`, `services/domain/*` or `RiaCardParser.ts`
  - every new log mutation (a reducer in `logMutations.ts`, with a test in `services/logs/__tests__`)
  - every new `HealthContext` auth or sync path (`HealthContext.authSync.test.tsx` shows how to mock Firestore locally; the shared mock lacks `writeBatch`, `deleteField`, `orderBy` and `limit`)
  - every Firestore shape change: `schemas.test.ts` fails if a written key is not in the rules' `hasOnly` list. There is still no rules emulator suite
- Behavioural test matrices per screen live in `Scenarios/`. Use them for manual QA.

## 5. Lint and format

```bash
npm run lint           # expo lint (flat config, eslint.config.js)
npm run format:check   # Prettier: single quotes, 100 cols, es5 trailing commas, arrowParens avoid
npm run format         # write
```

- Lint currently reports 272 problems (0 errors, 272 warnings). Keep errors at 0.
- `eslint.config.js` downgrades six react-hooks compiler rules to warnings, including `rules-of-hooks`. Don't add new violations.
- Ignored paths: `dist`, `android`, `ios`, `scratch`, `.expo`.

## 6. Building and releasing

| Profile (`eas.json`) | Output |
|---|---|
| `development` | dev client (needs `expo-dev-client`, not installed) |
| `preview` | internal APK: `npx eas-cli build -p android --profile preview` (append `--local` for a local build) |
| `production` | AAB for the Play Store |

- **Native changes** (`app.json` plugins or permissions, new native modules) need a new native build. A JS reload is not enough.
- **Rules are deployed separately from the app.** `firebase.json` points at `firestore.rules` and `storage.rules`. Deploy them with the Firebase CLI (for example `firebase deploy --only firestore:rules,storage`), and do it **before** shipping an app version that writes new fields. Deploy in two steps: rules first (accept old and new shapes), then the app.
- **Don't edit `android/` or `ios/` by hand.** They are gitignored and regenerated by prebuild (CNG); put native changes in `app.json` plugins.

## 7. Change recipes

### Add a field to a synced document (DailyLog, UserGoals root, custom food, chat)
1. Add it to the type in `src/types/index.ts` (or `src/services/ai/types/ai.types.ts`).
2. Add it to the matching `toFirestore` and `fromFirestore` functions in `src/services/sync/schemas.ts`. This is the only place that decides which keys are written; it runs the payload through `sanitizeForFirestore` (Firestore rejects `undefined`; use `deleteField()` to clear a stored value).
3. Add it to the matching `hasOnly` allowlist, with a range check, in `firestore.rules`. `schemas.test.ts` fails when `schemas.ts` writes a key the rules do not list. Deploy the rules before the app.
4. For a `DailyLog` field, decide how the hydration merge treats it in `src/services/sync/mergeCloudLogs.ts`. By default the cloud value wins for a date with no unsent local edits.
5. If a mutation sets it, do that in a pure reducer in `src/services/logs/logMutations.ts` (applied through `commitLogs`), and add a test.
6. If it is a list, cap it on the client to the rules' limit.

### Add a modal or a tracker sub-screen
1. Add a member to the `ActiveModal` union in `src/navigation/types.ts`. For a full-screen slide-in, also add its type to `SLIDE_IN_MODALS`.
2. Render it in `src/navigation/OverlayHost.tsx`: an RN `Modal` for sheets, or a row in `SLIDE_IN_SCREENS` (rendered with `SlideInSubScreen`) for full-screen screens.
3. Open it from the leaf component with `useOverlay().openModal({ type: '…' })`; do not pass openers down as props. Only one overlay can be open at a time.
4. Android back: the overlay is closed through the back stack in `OverlayContext`. Sheets and sub-screens inside it register with `useBackHandler(active, onBack)` (return `false` to fall through); nested sub-screens use `useSubScreenStack`. Handlers run newest first.

### Add a Ria card type
1. Add the type to `RiaCard` in `src/services/ai/types/ai.types.ts`.
2. Write the builder, with its clamps and safety floors (use `services/domain/plan.ts` and `nutritionMath.ts`, never a local copy), in `src/services/ai/cards/cardBuilders.ts`.
3. Add one row to `RIA_CARD_SPECS` in `src/services/ai/cards/cardRegistry.ts` (action name, card type, prompt title and example, builder). The parser lookup and the system prompt both read that table, so there is no regex or prompt text to edit by hand.
4. Add a view in `src/features/ria/cards/` and wire it into `RiaActionCard`. A test checks the view table against the registry.
5. If confirming the card writes data, add its transition in `src/features/ria/services/cardTransitions.ts` and the handler in `useRiaChat`.

Add tests in `src/services/ai/cards/__tests__/`. Safety rules may only get stricter.

### Add a reminder type
1. Add a `ReminderKind` and a row in `REMINDERS` in `src/services/notifications/registry.ts`: group, tap route, priority, default on/off, fixed or default time, copy. A new group needs an entry in `REMINDER_CHANNELS` (Android channel ids and colours must not change once shipped). A new tap route needs a `ReminderRoute` and a target in `routing.ts`; the route table is exhaustive, so the compiler flags a missing one.
2. Add the user-facing settings field to `NotificationSettings` (`types.ts`), `DEFAULT_NOTIFICATION_SETTINGS` (`defaults.ts`) and `settingsNormalizer.ts`.
3. Add the generation rule in `engine/planner.ts`, with a deterministic id `calori_<type>_<date>[_slot]`, and extend `planner.test` / `reconciler.test`.
4. Channels are created from the registry in `channels.ts`; no per-type edit is needed there.

Import notification APIs only from `expoNotifications.ts`. Always pass the uid to `NotificationStorage`: without it, settings go to the `_default` record, which signed-in users never read (TD-M32).

### Add a per-user setting
Use `ScopedStorage` (`src/services/storage/scopedStorage.ts`) and declare the base key in `src/services/storage/keys.ts` (`ScopedBases`), so `userKeys` and `eraseUserLocalData` know about it. Never rename an existing key string; migrate it (`getRawWithLegacy` moves a legacy global value to the scoped key once). Don't add a new global `@calori_*` key, because global keys leak between accounts on a shared device. A new SecureStore key may contain only `[A-Za-z0-9._-]`; hex-encode or sanitize any dynamic part, the way `firebase.ts` and `SecureKeyStorage.ts` do. `SecureKeyStorage` derives its key from `auth.currentUser` at call time, so call `removeApiKey` before anything that signs out (TD-H6).

### Add a feature module
Create `src/features/<domain>/` with an `index.ts` barrel. Put pure maths in `services/` and give it tests; a rule shared by several domains belongs in `src/services/domain/`. The hook in `hooks/` reads `@/context` slice hooks. Import siblings by relative path, never from `@/components`. Features may import `services/*`; `services/*` must not import `features/*`.

### Add an Insights metric
Add the id to `InsightMetric` (`src/services/insights/metricSeries.types.ts`), a `MetricInfo` entry (title, colour, formatters, empty copy, goal rule) to `src/services/insights/metricRegistry.ts`, and its series builder in `src/features/insights/services/metricSeries.ts`. The overview, detail screen and tooltips read the registry.

### Add an onboarding step
Add the id to `OnboardingStep` (`onboarding.types.ts`) and a `StepDef` row to `ONBOARDING_STEPS` in `src/features/onboarding/services/onboardingSteps.ts` (next, back, progress, draft step); render it in `OnboardingWizardScreen`. Resume and Android back read the table.

## 8. UI rules (summary of DESIGN.md)

- Use tokens from `src/theme/*`, imported by subpath: `@/theme/colors` → `Colors`, `@/theme/typography` → `Typography`/`Fonts`, `@/theme/icons`, `@/theme/controls`, `@/theme/motion`. There is no barrel and no `spacing` module.
- Urbanist for all UI text and numbers; Kurale only for the "Calorify" wordmark. The app is light mode only.
- Cards: 10 px radius, `borderCurve: 'continuous'`, a 1 px hairline border, no shadows. Set `elevation: 0` on rounded views on Android.
- Colour meaning: calories `#F47551` (`Colors.primary`), protein green (`Colors.protein`, reserved), steps `Colors.steps` (`#F97316`), water `Colors.water`, weight `Colors.weight`. Never use `#000000`.
- Ionicons for standard actions. Use `expo-image` for images, `Pressable` for touch targets, and `useSafeAreaInsets` for safe areas.
- Motion: Reanimated only. Use `withTiming` for press feedback, durations from `MotionDurations` and curves from `MotionCurves`. Import `Easing` from `react-native-reanimated`. Respect reduced motion.

## 9. Pre-merge checklist

- [ ] Traced the existing implementation and its dependencies before changing it (see CLAUDE.md).
- [ ] `npx tsc --noEmit` passes, then `npm test` passes.
- [ ] No new lint errors; Prettier is clean.
- [ ] Synced shape changes are mirrored in `schemas.ts` and `firestore.rules` (`schemas.test.ts` passes) and the rules are deployed.
- [ ] No new global storage keys (add keys to `storage/keys.ts`) and no direct `expo-notifications` root import.
- [ ] No secrets or real config values in code, docs or logs.
- [ ] UI follows DESIGN.md tokens and rules.
- [ ] Docs updated (ARCHITECTURE, BUSINESS_LOGIC, DATA_FLOW, TECHNICAL_DEBT) if behaviour changed.

There is no CI. These checks are manual (TD-L3).
