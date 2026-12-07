# 04: Licensing analysis

> This is not legal advice. It records what each source's own files say (verified in the local clones under `D:\Code\Naveen\Personal\_reference\` on 2026-12-06), what that means for a **closed-source app distributed through app stores** (Calorify / Nomzo), and the decisions that need the owner's sign-off.

## 1. Calorify's distribution model
- Proprietary, closed-source source code.
- Distributed as a signed APK on the PhonePe Indus Appstore, and possibly Google Play later.
- Free today ("Pro" is free under early access). Paid tiers are possible later, so treat it as **commercial**.

That rules out:
- copying any GPL or AGPL **code** into Calorify;
- any content whose terms forbid commercial use;
- content of unknown origin.

## 2. GymMane

| Item | Licence / status | Evidence | Verdict |
|---|---|---|---|
| Source code (Dart) | **GPL-3.0-only** plus a §7(b) term: derived works must show "Based on GymMane by InlitX" in their legal notices | `LICENSE`, `ADDITIONAL_TERMS.md` | **Do not copy or translate.** A TypeScript translation would still be a derived work, and Calorify would then have to be released under GPL-3.0. We re-implement **behaviour** from our own understanding and from public formulas (Epley, Mifflin, ACSM, the RTS RPE chart, Compendium METs). Ideas, features, UX patterns and formulas are not protected by copyright |
| Exercise names, muscles, equipment | Facts | — | Facts are free to use, but we build our catalogue from Workout Guide's manifest anyway (§3.1), not from GymMane's |
| Exercise instruction text | **Not stated by GymMane.** 782 of the 928 lines in its 7-character-id entries match **ExerciseDB v1** word for word. ExerciseDB is an AGPL-3.0 repo with no separate data licence, and it now has its own Terms of Use | Comparison against `bootstrapping-lab/exercisedb-api/src/data/exercises.json` (research agent, 2026-12-06) | **Do not use.** Unattributed and of unclear licence |
| Exercise art: Workout Guide frames | CC BY-SA 4.0 | `CREDITS.md` | Usable, but **take it from the upstream source** (§3.2), not from GymMane's re-encoded copy |
| Exercise art: Everkinetic-traced files (about 85–88) | CC BY-SA 4.0 | `CREDITS.md` | Same: take it from upstream |
| Exercise art: about 88 three-frame files | **Origin not stated** | No credit in CREDITS or README. The issue template asks contributors for CC BY-SA, but these files have no individual record | **Do not use** |
| Body map SVG paths (male/female) | **Not stated** | `lib/catalog/body_svg*.dart` has no header | **Do not use** |
| Food database and 561 photos | **Not stated** | — | Not needed (it duplicates Calorify), so **do not use** |
| Badges (40 webp) | **Not stated** | — | Do not use |
| Audio (`rest_over.wav`) | **Not stated** | — | Do not use. Calorify uses the system notification sound |
| Fonts | SIL OFL | `assets/fonts/*-OFL.txt` | Not needed. Calorify already ships Urbanist |

**Result: nothing from the GymMane repository itself is used.** GymMane remains a functional reference only. Because no GymMane material is included, the §7(b) attribution obligation does not apply. We may still choose to credit it as inspiration; that is optional.

## 3. Candidate replacement sources

### 3.1 Exercise metadata: Workout Guide manifest (recommended)
- **Repo:** `bryllim/workout-guide`.
- **Licences** (`LICENSES.md`):
  - code and docs are **MIT**;
  - artwork in `packages/workout-guide/assets` is **CC BY-SA 4.0** (`LICENSE-ASSETS`, © 2026 Bryl Lim, "except where ATTRIBUTION.md identifies an upstream source").
- **Manifest** (`packages/workout-guide/manifest.json`), 302 entries with these fields: `id, slug, name, exerciseType, equipment, primaryMuscle, secondaryMuscles, isStretch, frames[3], attribution`.
  - exerciseType: weight_reps 136, bodyweight_reps 114, duration 39, distance_duration 10, assisted 3
- **Every frame carries its own attribution record:** creator, licence, and for Everkinetic-derived frames the source URL plus "changes".
- **The manifest has no instruction text.**
- **Use:**
  - the names, muscles and equipment are facts;
  - the manifest's structure is MIT;
  - we import the per-frame attribution records verbatim into our attribution screen.

### 3.2 Exercise art: Workout Guide frames (recommended, with conditions)
- 302 exercises × 3 SVG frames on a 512×512 canvas, 906 SVGs in total, 24.7 MB raw (average 27.9 KB per frame). There is one `<path>` per frame with `fill-rule="evenodd"`, so they can be recoloured with `fill`.
- **Licence:** CC BY-SA 4.0 (with Everkinetic as upstream for 76 traced first-pose frames).
- **Our adaptations:**
  - recolour to the Calorify ink;
  - reduce path precision (size);
  - animate by cross-fading.

  Under CC BY-SA, **adapted artwork must itself be licensed CC BY-SA 4.0** (ShareAlike), with credit, a link to the licence, and a note that changes were made.
- **Does ShareAlike reach Calorify's code? No.**
  - ShareAlike applies to the *adapted material* (the art), not to the software that displays it. CC treats the app as a collection that contains the work, not as an adaptation of it.
  - Our code stays proprietary.
  - The adapted SVG files we ship must be offered under CC BY-SA 4.0.
- **Obligations:**
  1. An in-app attribution screen (Profile → About → "Exercise art & licences") that lists:
     - "Exercise illustrations from Workout Guide by Bryl Lim, based in part on Everkinetic by Greg Priday, licensed CC BY-SA 4.0. Changes: recoloured, path precision reduced, animated."
     - the licence links.
  2. Keep `docs/training/ATTRIBUTION.md` (during implementation, a repo-level `THIRD_PARTY_NOTICES.md`) with the per-frame records from the manifest.
  3. Don't apply DRM or technical measures that restrict the art. An APK is fine; just don't encrypt the asset files.
  4. *(Recommended)* Publish the adapted art set, for example in a public repo or on the hosting site, so recipients can obtain the adapted files. This is cheap and removes doubt.
- **Risk:** low to moderate. CC BY-SA in a proprietary app is common practice when the attribution is correct. **Owner decision required (G-1).**

### 3.3 Everkinetic data
- **Repo:** `everkinetic/data`.
- **Licence:** `LICENSE.md` is CC BY-SA 4.0 International; `package.json` says `"license": "CC-BY-SA-4.0"`.
- **Content:** 293 exercises, each with `title, primary, secondary, equipment, steps[]`, plus `dist/svg` (537 SVGs).
- Its step text is CC BY-SA, so it is usable, but **adapting it puts our instruction text under ShareAlike**.
- Only 8 of its exercise names match Workout Guide slugs, so its value as text is limited.
- **Use:** art comes via Workout Guide. Text: not used (see §4).

### 3.4 free-exercise-db (yuhonas): **rejected**
- `LICENSE.md` is the Unlicense (public-domain dedication). 880 exercises, with instructions and 2 JPGs each.
- **Provenance problem:**
  - Its README says the data was restructured from `wrkout/exercises.json`.
  - That repo's `CONTRIBUTING.md` (quoted in wrkout/exercises.json issue #305, 2024–2025) says: "these [images] have been scraped off the internet, therefore I do not own the copyright … and would advise against using them in commercial projects."
  - A reverse image search in the same thread points to bodybuilding.com.
  - The instruction text is very likely the same origin.
- A public-domain dedication by someone who doesn't hold the rights is not valid. **Rejected for images and text.**

### 3.5 Open Exercise Art (AlexMollard): **not recommended for v1**
- **Licences:** artwork and catalogue are CC BY-SA 4.0 (`LICENSE-ARTWORK.md`); the conversion tools are GPL-3.0. 562 single-frame stills.
- **Provenance** (`PROVENANCE.md`):
  - The drawings were **generated with an AI image tool** and reviewed by the author.
  - It says Everkinetic and Workout Guide poses "were used as reference during replacement work".
  - It states it offers the collection "without asserting … rights the licensor does not hold".
- Copyright in AI-generated images is uncertain, and they were derived from reference images.
- They are also stills only, with no animation.
- **Not recommended for v1.** It could be a fallback for exercises Workout Guide lacks, but only with owner sign-off.

### 3.6 Body map: react-native-body-highlighter (recommended)
- **Repo:** `HichamELBSI/react-native-body-highlighter`.
- **Licence:** `LICENSE` is **MIT**, © 2022 ELABBASSI Hicham; `package.json` also says `"license": "MIT"`.
- **Assets:** `assets/bodyFront.ts`, `bodyBack.ts`, `bodyFemaleFront.ts`, `bodyFemaleBack.ts`, about 100 KB in total. They hold SVG path strings per `slug` with left/right sides.
  - Back slugs: adductors, ankles, calves, deltoids, feet, forearm, gluteal, hair, hamstring, hands, head, lower-back, neck, trapezius, triceps, upper-back.
  - Front slugs: abs, adductors, ankles, biceps, calves, chest, deltoids, feet, forearm, hair, hands, head, knees, neck, obliques, quadriceps, tibialis, trapezius, triceps.
- **Use:** **vendor the path data** (no npm dependency; we render it with our existing react-native-svg) and keep the MIT notice in `THIRD_PARTY_NOTICES.md` and on the attribution screen.
  - Our muscle taxonomy maps onto these slugs (doc 12 §2).
  - "Lats" are not a separate region; they come under `upper-back`, which is acceptable.
- The upstream origin of the path artwork is not stated beyond the MIT licence held by the author.
- **Risk:** low. Alternative: commission or draw our own body map later.

### 3.7 Formulas and reference values (facts, free to use; cite them)

| Item | Source to cite in code comments |
|---|---|
| Epley e1RM | Epley (1985) |
| RPE/percentage chart | Reactive Training Systems (Tuchscherer). The numbers are a factual table. We transcribe it ourselves, cite it, and cap it at 12 reps |
| Mifflin-St Jeor | Already in Calorify |
| ACSM walking and running VO₂ equations | ACSM Guidelines |
| MET values for resistance training and other activities | **Compendium of Physical Activities (2024 update)** by Herrmann, Ainsworth et al. MET numbers are facts. We cite the activity codes. Exact codes and values must be checked against the published tables during implementation (task in doc 14) |
| Plate maths, warm-up percentages (40/60/80/90) | Common practice, not protectable |

### 3.8 Program templates
Program structures are ideas and methods, not protected expression. "5×5", "Push/Pull/Legs" and "Upper/Lower" are generic training templates. **We write our own templates**, with our own exercise choices and copy, and do **not** use branded program names (for example "StrongLifts 5×5" or "Starting Strength" are trademarks or brands).
- Allowed: "Beginner Strength 5×5", "Push · Pull · Legs".

### 3.9 Exercise instruction text: **we write our own**
**No clean, commercial-safe, unencumbered instruction corpus exists.**
- free-exercise-db is tainted.
- ExerciseDB is unclear and tainted.
- Everkinetic is ShareAlike and covers only 8 overlapping exercises.
- wger is CC BY-SA, with mixed quality and contributor-sourced text.

So Calorify will author original instructions for each catalogue exercise: 3–5 numbered steps plus 1–2 form cues. They will be written fresh from movement knowledge, **not paraphrased from any of the sources above**.
- Implementation task: about 300 exercises. Opus drafts and reviews; a human spot-checks the top 60.
- Ownership: Calorify owns this text outright.

## 4. Summary: what we can reuse

| Category | Items |
|---|---|
| **Reuse freely** | Formulas and MET values (cited); exercise names, muscles and equipment (facts); Workout Guide manifest structure (MIT); body-map path data (MIT, notice required) |
| **Reuse with conditions (CC BY-SA 4.0)** | Workout Guide art (with its Everkinetic upstream): attribution screen, licence link, change note, adapted art offered under CC BY-SA, no DRM. **Owner decision G-1** |
| **Do not use** | All GymMane code and repo assets; ExerciseDB text; free-exercise-db text and images; any art or body map without a stated source; Open Exercise Art (AI-generated; fallback only with sign-off) |
| **Independently implemented** | All code; the exercise catalogue's instruction text; program templates; the strength-standards UI if ever built (thresholds would need a clean source) |

## 5. Decisions for the owner (at the gate)

| ID | Decision | Recommendation |
|---|---|---|
| G-1 | Accept CC BY-SA 4.0 art in the app, with an in-app attribution screen and the adapted art offered under the same licence? | **Yes.** Alternative: commission original art, roughly 300 × 3 frames, which is costly and slow. Interim fallback: equipment glyph icons (already in the prototype) |
| G-2 | Vendor the MIT body-map paths? | **Yes**, with the MIT notice |
| G-3 | Author our own instruction text for about 300 exercises? | **Yes.** This is the only clean option |
| G-4 | Publish the adapted art set (public repo or hosting)? | **Yes.** Cheap compliance insurance |

## 6. Attribution text (draft for the in-app screen)

> **Exercise illustrations.** Adapted from *Workout Guide* by Bryl Lim (github.com/bryllim/workout-guide), which builds on *Everkinetic* by Greg Priday (github.com/everkinetic/data). Licensed under CC BY-SA 4.0 (creativecommons.org/licenses/by-sa/4.0). Changes: recoloured, path precision reduced, animated between frames. Our adapted illustrations are available under the same licence.
>
> **Body map.** Based on path data from *react-native-body-highlighter* by ELABBASSI Hicham, MIT License.
>
> **Exercise instructions and programs.** © Nomzo.
