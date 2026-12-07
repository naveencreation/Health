# Third-Party Notices & Open-Source Licences

## 1. Exercise Illustrations & Pose Animations (`Workout Guide` / `Everkinetic`)
- **Source:** [bryllim/workout-guide](https://github.com/bryllim/workout-guide) (by [Bryl Lim](https://bryllim.com)), adapting foundational vector artwork from [Everkinetic](https://github.com/everkinetic/data).
- **Licence:** Creative Commons Attribution-ShareAlike 4.0 International ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)).
- **Adaptations in Calorify / Nomzo:**
  - Stripped XML wrapper headers, converted paths to relative commands on a coarse coordinate grid (1 unit; thumbnails use whole units and drop sub-10-unit specks and hatching), cropped each exercise to a square viewBox around its kept frames, and left out any frame whose lines are at least 1.35x heavier than the others so animations do not pulse. Line weight is boosted at render time (a same-colour round-joined stroke in `ExerciseArt`) and the remaining 2-3 poses are cross-faded in Monochrome Slate `#1E293B`.
  - Complete per-exercise and upstream source URLs (for all 302 animations) are preserved in [`src/features/training/data/exerciseManifest.ts`](src/features/training/data/exerciseManifest.ts) and displayed inside **Profile → About → Exercise art & licences**.
  - Pursuant to CC BY-SA 4.0 ShareAlike, the adapted SVG path dataset (`src/features/training/data/exerciseArt{Thumbs,Frames}.ts` & `exerciseManifest.ts`) remains cleanly separated and unencrypted.

## 2. Interactive Body Map Anatomy SVG Paths (`react-native-body-highlighter`)
- **Source:** [HichamELBSI/react-native-body-highlighter](https://github.com/HichamELBSI/react-native-body-highlighter).
- **Licence:** MIT License (reproduced in [`docs/training/prototype/assets/vendor/body-highlighter/LICENSE`](docs/training/prototype/assets/vendor/body-highlighter/LICENSE)).
- **Adaptations in Calorify / Nomzo:** Vendored male/female front/back muscle polygons and anatomical silhouettes (`src/features/training/data/bodyMapPaths.ts`) recoloured to Calorify's Slate `#E2E8F0` / Indigo `#4F46E5` palette.

## 3. UI Typography & Iconography
- **Urbanist Font:** SIL Open Font License 1.1 (`@expo-google-fonts/urbanist`).
- **Ionicons:** MIT License (`@expo/vector-icons`).
