# Calorify — Codebase Guide

This is a practical map: where code lives, how to find things, and which files to treat with care. For the system design, see [ARCHITECTURE.md](ARCHITECTURE.md). For formulas, see [BUSINESS_LOGIC.md](BUSINESS_LOGIC.md).

## 1. Entry points

| File | Role |
|---|---|
| `index.ts` | `registerRootComponent(App)` |
| `App.tsx` | Provider tree, tab state, splash and font gating, the auth gate (`WelcomeScreen`), notification-tap routing, `syncNotifications`, the sign-out flow |
| `src/navigation/OverlayHost.tsx` | Renders every modal and tracker sub-screen from `activeModal` |
| `src/context/HealthContext.tsx` | `HealthProvider`: the app store, a thin composition over `services/logs`, `services/sync`, `services/storage` and `context/authAdapter.ts` |
| `app.json` | Expo config: plugins (RN Firebase app and crashlytics, expo-font, camera, image-picker, secure-store, splash, health-connect, notifications, build-properties), Android permissions, SDK levels |
| `firestore.rules`, `storage.rules` | Server-side validation. This is the only "backend" logic |

## 2. "Where is…?" lookup

| I need to change… | Look in |
|---|---|
| A tab's layout | `src/screens/main/{Today,Analytics,Profile}Screen.tsx`; the `ria` tab renders `src/components/modals/RiaChatModal.tsx` |
| A modal, or a full-screen tracker opened from anywhere | Add a member to the `ActiveModal` union in `src/navigation/types.ts` (and to `SLIDE_IN_MODALS` if it slides in), then render it in `src/navigation/OverlayHost.tsx`. Open it with `useOverlay().openModal`; register Android back with `useBackHandler` (`src/navigation/OverlayContext.tsx`) |
| A profile sub-screen | `src/screens/profile/*` (Account, Goals, Reminders, RiaCoach, MetabolicSummary), mounted with `SlideInSubScreen` from `ProfileScreen`; nested stacks use `src/navigation/useSubScreenStack.ts` |
| How a meal, water, weight or step entry is stored | The pure reducers in `src/services/logs/logMutations.ts` (`addMeal`, `addWater`, `logWeight`, `addSteps`, `batchUpdateDailySteps`, `updateWorkout`, …); `HealthContext.tsx` exposes them and applies them through `commitLogs` |
| What gets synced to Firestore and how | `src/services/sync/`: `canSync.ts` (the gate), `logSync.ts` (queue, debounce, flush), `schemas.ts` (the payload per shape), `mergeCloudLogs.ts` (hydration merge); the hydration effect in `HealthContext.tsx`; and `firestore.rules` |
| Daily calorie, macro, water and step targets | `src/services/domain/plan.ts` (BMR, TDEE, floors, teen rule, `planToGoals`), `src/services/domain/goalsForm.ts` (manual edit ranges), `src/services/domain/goals.ts` (`resolveGoals`, the only fallback source over `src/constants/biometricDefaults.ts`), `src/screens/profile/GoalsScreen.tsx` (the UI). `applyOnboardingPlan` in the goals slice is the only onboarding writer |
| BMI | `src/services/domain/bmi.ts` (`computeBmi`, `BMI_CATEGORIES`) |
| Calorie and macro maths, meal slots | `src/services/domain/nutritionMath.ts` (Atwater, `sumMeals`, allowance), `src/services/domain/meals.ts` (`MEALS`, `mealForHour`, `toMealType`) |
| Unit conversion and display formatting | `src/utils/units.ts` (kg/lb, cm/ft-in), `src/utils/format.ts` (`fmtInt`, compact, litres, 12 h time, day headers) |
| Storage keys | `src/services/storage/keys.ts` (registry, `userKeys`, `logoutKeys`), `accountErasure.ts` (`eraseUserLocalData`) |
| Domain calculations for charts and analytics | `src/features/<domain>/services/*Analytics.ts` |
| Report screens and chart cards | Frame: `src/components/report/ReportFrame.tsx` with `src/hooks/useReportPeriod.ts`; chart cards in `src/features/{hydration,movement,weight}/components/`; shared chart helpers in `src/components/report/` (`InsightCharts`, `InsightMetricChart`, `ChartTooltipPin`) |
| Insights metrics (names, colours, formatters, empty copy) | `src/services/insights/metricRegistry.ts`; series in `src/features/insights/services/metricSeries.ts`; period buckets in `src/services/insights/periodRange.ts`; Insights main screen (`src/screens/main/AnalyticsScreen.tsx`: Week/Month/Year tabs, reflection hero, Nutrition, Hydration, Movement, Training and Body weight cards, Nomzo coach card) built from `src/features/insights/components/*` with sage `InsightsPalette` tokens and the Gelasio `Fonts.serif` headlines; pure helpers `src/services/insights/{periodReflection,overviewChart,trainingOverview,goalDelta}.ts` and `src/features/weight/services/journeyTrack.ts`; `WeekBarChart` serves the detail page; detail page `src/screens/main/InsightCategoryDetail.tsx`; takeaway helpers `src/services/insights/{calorieTakeaway,goalTakeaway,macroShares,categoryHighlights,workoutCount}.ts` |
| Food search, custom foods and quick add | `src/features/nutrition/modals/FoodLogModal.tsx`, `services/foodSearch.ts`, `services/portion.ts` (one portion policy), `src/data/foodCatalog.ts` (popular tags and categories) |
| AI food photos | `src/features/nutrition/modals/FoodVisionModal.tsx` → `AIService.analyzeFoodImage` |
| Barcode scanning | `src/features/nutrition/modals/BarcodeScannerModal.tsx`, `hooks/useBarcodeScanner.ts`, `services/barcodeService.ts`, `services/barcodeTypes.ts` (typed `BarcodeLookup` result), `components/ScannedProductCard.tsx` |
| The Ria chat UI and state | UI: `src/components/modals/RiaChatModal.tsx`; state, send and card actions: `src/features/ria/hooks/useRiaChat.ts`; card transitions: `src/features/ria/services/cardTransitions.ts` |
| Ria's prompt and context | `src/services/ai/context/NutritionContextBuilder.ts` |
| Ria's generative cards | Registry rows: `src/services/ai/cards/cardRegistry.ts`; builders: `cardBuilders.ts`; parsing and clamps: `RiaCardParser.ts`; views in `src/features/ria/cards/*`; types in `src/services/ai/types/ai.types.ts` |
| The Gemini model, limits and token budgets | `src/services/ai/config/AIConfig.ts` |
| AI error messages and recovery actions | `src/services/ai/errors/AIErrorMapper.ts` |
| The API key UI | `src/components/modals/BYOKSetupModal.tsx`, `src/screens/profile/RiaCoachScreen.tsx` |
| Sign-out and account deletion UI | `src/screens/profile/AccountScreen.tsx` (logic in `HealthContext.tsx`) |
| What each reminder is (id, route, channel, time, copy) | `src/services/notifications/registry.ts` |
| Which reminders get scheduled | `src/services/notifications/engine/planner.ts` |
| How reminders are applied to the OS | `src/services/notifications/engine/reconciler.ts`, `expoNotifications.ts` |
| Reminder settings storage | `src/services/notifications/storage/notificationStorage.ts`, `settingsNormalizer.ts`, `defaults.ts` |
| Notification tap routing | `src/services/notifications/routing.ts` |
| Android notification channels | `src/services/notifications/channels.ts` |
| Health Connect | `src/features/health/{healthConnect,healthPermissions,healthService,stepSync}.ts` (`stepSync.syncSteps` returns typed outcomes); UI in `src/features/movement/screens/StepTrackerScreen.tsx` |
| Onboarding steps | The step table `src/features/onboarding/services/onboardingSteps.ts` (order, next, back, progress, draft step); `OnboardingWizardScreen.tsx` renders it, one screen per step |
| Onboarding draft persistence | `src/features/onboarding/services/onboardingDraft.ts` (`buildDraft`, `restoreDraft`). There is no cloud migration module any more |
| Achievements | `src/features/gamification/engine/achievementRules.ts`, `AchievementEvaluator.ts` |
| Pro, paywall and entitlement | `src/services/payments/paymentService.ts` (mock), `src/features/subscription/*` (`usePro`, `useProGate`) |
| Colours, fonts, spacing, motion | `src/theme/*` (no barrel, no `spacing` module). Import a subpath such as `@/theme/colors` (`Colors`), `@/theme/typography` (`Typography`, `Fonts`), `@/theme/motion` (`MotionDurations`, `MotionCurves`) |
| The bundled food catalog | `src/data/foodDatabase.ts` (bundled items) and `src/assets/foodImages.ts` (image map) |
| Date helpers | `src/utils/dateUtils.ts` (`toDateString`, `dateKey`, `parseDateString`, `shiftDateClamped`, `getRollingSevenDays`, month and day name tables) |
| Step kcal, km and minutes | `src/services/domain/stepMetrics.ts` (`calculateStepMetrics`, `KCAL_PER_STEP`, `dayBurnKcal`); step sessions and synthetic rows: `src/services/domain/stepSessions.ts` |
| History lists per tracker | `src/features/{hydration,weight,movement}/services/{waterHistory,weightHistory,stepHistory}.ts`; shared row popover `src/components/common/EntryActionPopover.tsx`; undo toast `src/hooks/useUndoToast.ts` |
| Beverage types | `src/features/hydration/services/beverages.ts` (`BEVERAGE_DEFINITIONS`, pure data) and icons in `src/features/hydration/components/beverageIcons.tsx`; cup and preset prefs in `services/hydrationPrefs.ts` |
| Haptics | `src/utils/haptics.ts` |
| Analytics and crash logging | `src/services/monitoring.ts` (`Monitoring.logEvent`, `recordError`, `setUserId`) |

## 3. Feature module anatomy

Every `src/features/<domain>/` follows the same shape. A folder is present only when the domain needs it.

```
features/<domain>/
  index.ts            barrel: the public surface for screens and other features
  hooks/use<Domain>.ts reads slice hooks from @/context, derives domain values
  services/*.ts       pure calculations (unit-tested in services/__tests__)
  components/         cards, gauges, history lists
  screens/            full-screen views (tracker sub-screens, history, report)
  modals/             bottom sheets and dialogs
```

| Domain | Hook | Main dashboard UI | Detail / report |
|---|---|---|---|
| nutrition | `useNutrition` | `HeroCalorieCard`, `MealSection` → `MealCard` | `FoodLogModal`, `FoodVisionModal`, `BarcodeScannerModal` |
| hydration | `useHydration`, `useHydrationPrefs` | `HeroDropletCard` | `WaterTrackerScreen`, `WaterIntakeHistoryScreen`, `WaterReportScreen` |
| movement | `useMovement` | `MovementTrackerCard` | `StepTrackerScreen`, `StepHistoryModal`, `StepReportScreen` |
| weight | `useWeight` | `HeroWeightCard` | `WeightTrackerScreen`, `LogWeightScreen`, `WeightHistoryScreen`, `WeightReportScreen` |
| health | — | `HealthConnectSyncCard` (in movement) | none (service layer only) |
| onboarding | — | `WelcomeScreen` → `OnboardingWizardScreen` | 15 step screens |
| gamification | — | none | `AchievementCenterScreen`, `CelebrationModal` |
| subscription | `usePro`, `useProGate` | `ProMembershipCard` | `ProPaywallModal` |
| ria | `useRiaChat` | none (the Ria tab is `RiaChatModal`) | `features/ria/cards/*View.tsx` |
| insights | — | — | `AnalyticsScreen` (summary card + Eating, Hydration, Activity and Body cards), `InsightCategoryDetail` |

**Import rules.** `src/components/index.ts` no longer re-exports feature components (import them from `@/features/<domain>`). A file inside a feature still imports its siblings by relative path, never from `@/components`. `features/*` may import `services/*`; `services/*` must not import `features/*`.

## 4. Naming and code conventions observed

- **Files.** Components and screens are `PascalCase.tsx`. Hooks are `useX.ts`. Services are `camelCase.ts` (`healthService.ts`), except the AI classes, which are `PascalCase.ts` (`GeminiProvider.ts`).
- **Services** are mostly static classes or singleton objects: `PaymentService`, `NotificationScheduler`, `AIService`, `SecureKeyStorage`, `Monitoring`.
- **Storage keys** use the `@calori_` prefix and are declared in `src/services/storage/keys.ts`; add a key there instead of building a string by hand. New per-user settings must use `ScopedStorage` (`@calori_${uid|guest}_${key}`).
- **IDs** are client-generated: `meal_${Date.now()}_${rand}`, `weight_${ts}_${rand4}`, `work_${Date.now()}`, `synth_${date}_${n}` (derived step sessions), `hc_step_*`, and the legacy-row ids in `logMutations.ts` (`legacy_balance`, `synth_<date>`, `weight_<date>`), and `calori_<type>_<date>[_slot]` for notifications.
- **Dates** are local `YYYY-MM-DD` strings and are compared as strings. Do not use `toISOString().split('T')[0]` for day keys; it returns the UTC date.
- **Styling** uses `StyleSheet.create` in the same file. Many files still contain raw hex values instead of `Colors.*` (see TECHNICAL_DEBT).
- **Animation** uses Reanimated only. No file imports RN `Animated`.
- **Formatting** is Prettier: single quotes, 100 columns, es5 trailing commas, `arrowParens: avoid`.

## 5. Tests layout

- Tests sit in co-located `__tests__/` folders. There are 174 test files against 303 source files.
- `jest.config.js`:
  - `preset: 'jest-expo'`
  - `setupFiles: ['./jest.setup.js']`
  - forces `NODE_ENV=test`
  - maps `firebase/storage` to `src/__mocks__/firebaseStorageMock.js`
- `jest.setup.js` hand-mocks:
  - Reanimated
  - AsyncStorage
  - `firebase/firestore`
  - `@/services/firebase` (`auth.currentUser.uid === 'test_user_123'`)

  Add any missing Reanimated API there.
- Well covered:
  - pure services: analytics, `services/domain/*`, `logMutations`, planner, reconciler, notification registry and routing, card registry and parser, duplicate checker, rate limiter, validators
  - the store: `HealthContext.authSync.test.tsx` (register, login, logout, delete order, hydration gate, 1 s debounce, guest and demo never write)
  - AI: `GeminiProvider.test.ts` (key in a header, SSE reassembly, error codes), `AIService.test.ts`, `ConversationMemoryManager`, `SecureKeyStorage`, `useRiaChat` (session, plan change)
  - `FoodLogModal`, `FoodVisionModal`, `RiaChatModal` (and its cards), `LogWeightScreen`, `WaterTrackerScreen`, `TodayScreen`
- Not covered:
  - Firestore and Storage rules at runtime (no emulator suite). `src/services/sync/__tests__/schemas.test.ts` only parses `firestore.rules` and checks that written keys are in the `hasOnly` lists
  - `NutritionContextBuilder` end to end
  - most hydration and weight UI details

See [DEVELOPMENT_GUIDE.md](DEVELOPMENT_GUIDE.md#4-testing) for how to run them.

## 6. Files that need special care

| File | Why |
|---|---|
| `src/context/HealthContext.tsx` (1,544 lines) | The store: auth, hydration, sync wiring. Small changes can break sync gating (`isHydratingRef`, `hydratedUidRef`, `isLoggingOutRef`, `canSync`) or the deletion order. `addCustomFood` and `deleteCustomFood` still run side effects inside updaters |
| `firestore.rules` | `hasOnly` allowlists. A new field on `DailyLog`, `UserGoals` (root fields), `FoodItem` (custom foods) or the chat docs must be added here and in `src/services/sync/schemas.ts`, or cloud writes fail silently |
| `src/types/index.ts` | `DailyLog`, `UserGoals` and `FoodItem` shapes are mirrored by the rules and by `src/services/sync/schemas.ts` |
| `src/services/notifications/expoNotifications.ts` + `scripts/patch-expo-notifications.js` | Prevent the Expo Go Android crash. Never import the `expo-notifications` root |
| `src/services/firebase.ts` | Auth persistence (hex SecureStore keys) and the config fallback. Do not log or copy its values |
| `src/services/ai/storage/SecureKeyStorage.ts` | BYOK key storage. The key is derived from `auth.currentUser`, so call order matters |
| `src/services/ai/cards/RiaCardParser.ts`, `cardRegistry.ts`, `src/services/domain/plan.ts` | The safety clamps and floors that stop AI output from writing unsafe or absurd values. Changes may only get stricter |
| `src/components/modals/RiaChatModal.tsx` (1,755 lines) | Rendering and wiring around `useRiaChat` (streaming state, card confirmation → store mutations, conversation management) |
| `src/features/nutrition/modals/FoodLogModal.tsx` (1,192 lines) | Search, portions, custom food, repeat-yesterday and undo |
| `src/features/movement/screens/StepTrackerScreen.tsx` | The only place Health Connect sync runs |
| `app.json` / `eas.json` | Native config. A change requires a new native build, not just a JS reload |
| `src/features/onboarding/services/onboardingSteps.ts`, `OnboardingWizardScreen.tsx` | The step table drives navigation, back, resume and the saved draft; the wizard just renders it. Back is ignored on `building_plan` |
| `src/services/storage/keys.ts` | Every persisted key string. Persisted formats must stay readable: never rename a key, migrate it |

## 7. Largest source files

| Lines | File |
|---|---|
| 1755 | `src/components/modals/RiaChatModal.tsx` |
| 1544 | `src/context/HealthContext.tsx` |
| 1310 | `src/features/weight/screens/LogWeightScreen.tsx` |
| 1192 | `src/features/nutrition/modals/FoodLogModal.tsx` |
| 1150 | `src/data/foodDatabase.ts` |
| 1008 | `src/components/report/InsightCharts.tsx` |
| 935 | `src/screens/profile/GoalsScreen.tsx` |
| 924 | `src/features/nutrition/components/HeroCalorieCard.tsx` |
| 901 | `src/components/dashboard/TopDateStrip.tsx` |
| 837 | `src/features/movement/components/MovementTrackerCard.tsx` |

About 35-40% of the chart and card files is `StyleSheet` code.

## 8. Non-code folders

| Folder | Contents | Status |
|---|---|---|
| `Scenarios/` | Behavioural test matrices per screen | Reference |
| `info/` | UX principles and method notes (`info/Methods/NOTIFICATIONS_SCENARIO_MAP.md`) | Reference |
| `MEMORY.md` | Chronological decision and root-cause log | Many paths predate the move to feature folders, and some claims are stale (see TECHNICAL_DEBT "Doc drift") |
| `IMPLEMENTATION_ROADMAP.md` | Validation dossiers, impact analysis and the prioritized fix plan (RM-…) | Current (2026-11-05, status notes updated 2026-11-28) |
