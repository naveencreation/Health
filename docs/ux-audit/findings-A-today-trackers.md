# UX audit — Group A: Today tab and trackers

Audited 2026-12-10 on the Expo web build (localhost:8081), 375×812, owner's account, read-only. Rules: `docs/ux-audit/startux-rules.md` (source code in brackets) and `DESIGN.md`. "From code" = evidence from `src/`. Tap-target sizes measured from DOM boxes; `hitSlop` noted where present.

**76 findings: 7 High (6 distinct — A-69 repeats A-11), 33 Medium, 36 Low.**

## 1. Today tab

| ID | Element | Rule broken | Problem | Suggested fix | Severity |
|---|---|---|---|---|---|
| A-1 | Gym & Training card on a past date | Status labels (DWCRzR8k5yd); Jakob's law (Dfzj-OfH1tC) | On Mon 30 Nov the card still said "Done for today · nice work" + "Again". `TrainingTodayCard` uses the real today and ignores `selectedDate`; every other card follows the selected date. | Follow `selectedDate`, or use date-neutral copy and hide the quick button on other dates. | High |
| A-2 | Logged-item stepper and remove (X) | Tap targets 44 px (DGqB8_ipzMj); Fitts's law | −/+ are 22×22 px, X 26×26 (≈38/46 with hitSlop; minus/plus slop overlap). Each tap writes the synced log immediately (`updateMealQuantity`). | ≥32 px buttons with 44 px targets, spacing from X, or a tap-to-edit row editor. | High |
| A-3 | Meal-item rows | Hierarchy and scale (DX1mmJKkbHN); key info (DgU8HBdmE6j) | Names truncated ("Whole Wheat …", "Honey Chilli Po…"); serving shows bare unit ("piece", "plate") without amount. | Name on its own line or stepper only in edit; "1 piece · 40 g". | Medium |
| A-4 | Meal progress bars | DESIGN.md §2 duo rule, anti-pattern 7 | Grey track (`rgba(15,23,42,0.06)` in `MealCard.tsx`); macro bars above use domain tints. | `Colors.primaryLight` track. | Low |
| A-5 | Over-target meal (Snacks 550/253) | Colour for feedback (DXUNs0bEYLG); Status labels | Over-target only shown by a darker 4 px bar + grey "Above target"; looks normal at 217%. | Amber/red chip "+297 kcal over", overflow marker. | Medium |
| A-6 | Calorie units | Similarity (DYHshFcET5c); Microcopy | "kcal" on Calories card, "cal" on meal badges/items and "1,507 cal left" in sticky header. | "kcal" everywhere. | Medium |
| A-7 | Expanded meal macro strip | Common region (DgxVMgXEbxG) | Beige macro strip clipped at the bottom in every expanded card. | Include bottom padding in the accordion's measured height. | Low |
| A-8 | "Again" on Gym & Training | Microcopy; Tap targets | Renders "Aga…"; "Again" alone is unclear. | Wider button; "Train again" / "Log workout". | Medium |
| A-9 | Gym & Training eyebrow colour | DESIGN.md §2, anti-pattern 3 | Indigo `trainingDark` isn't in DESIGN.md's palette; only purple on Today. | Add a training colour to DESIGN.md or use slate. | Low |
| A-10 | BMI tile colour bar | DESIGN.md §2 reserved colours | Uses water blue (underweight) and protein green (normal). | Dedicated neutral→warning ramp, or labels. | Medium |
| A-11 | BMI tile tap target | Recognition over recall (DasZGy1oIg4); Jakob's law | "Opens weight tracker" — which shows no BMI value, category or explanation. | BMI section in the weight tracker, or a BMI detail sheet. | High |
| A-12 | Weight tile | Status labels; Goal-gradient (DasZGy1oIg4) | "▲ 8.0 · Goal 75.0 kg" with no reference; bar empty because start = current = 95. | "+8.0 kg since 1 Oct"; progress from first log, or hide bar until 2 entries. | Medium |
| A-13 | Week strip vs month grid | Jakob's law | Strip is a rolling 7 days ending today; grid starts Sunday; selecting 30 Nov shifts the row so the selected day jumps. | Same week start as the grid, or fixed slot for the selected day. | Low |
| A-14 | Month picker grid | Hick's law (DeCGOVNEwKR); Selective attention | 3½ of 6 December rows are disabled future dates; past-day rings have no legend and inconsistent tracks. | Show up to current week; one-line legend. | Low |
| A-15 | Week arrows; "Goal 1,882 kcal ✎" link | Tap targets 44 px | Arrows 28×28 (+8 slop = 44); edit-goal link 110×25 — the only way to change the goal from Today. | Goal link ≥44 px tall. | Low |
| A-16 | Header avatar | Navigation placement (DUsuLFLkRJ5); Jakob's law | Opens "Change avatar", not the profile. | Avatar → Profile; avatar change inside Profile. | Low |
| A-17 | First paint | Loading skeletons (DWjUIQYkaOP) | Avatar and meal thumbnails empty grey circles for seconds; cards look broken. | Slot icon placeholder, fade images in. | Low |
| A-18 | Sticky collapsed header | Similarity | "cal left" (see A-6) and a dot that means nothing. | "kcal left"; remove or give the dot meaning. | Low |
| A-19 | Hidden month grid in a11y tree | Accessibility | Collapsed grid keeps 35 date buttons in the a11y tree (also Water, Steps). | Unmount when collapsed, or hide from a11y + `pointerEvents="none"`. | Medium |

## 2. Search (magnifier) and Notifications (bell)

| ID | Element | Rule broken | Problem | Suggested fix | Severity |
|---|---|---|---|---|---|
| A-20 | Header search button | Jakob's law; Label ambiguous icons (DAx_zCvykj4) | Magnifier opens the "Log food" sheet for the current meal — not a search. | Relabel as log-food (icon `add`/`restaurant-outline`), or build real search. | Medium |
| A-21 | Notification items | Empty states: next step (DZAOuqVE6zi); Confirmation: next steps (DWjUIQYkaOP) | Cards not tappable; "Drink water to stay on track!" offers no way to log water. | Route each card via `resolveNotificationTarget`. | Medium |
| A-22 | Notification titles | DESIGN.md anti-pattern 9; One icon style | Emoji (💧🎯👟) next to an Ionicons tile — two icons, two styles. | Drop the emoji. | Low |
| A-23 | "Calorie Budget Update" icon | DESIGN.md §2 | Calorie notification uses a green pie tile. | Terracotta on `primaryLight`. | Medium |
| A-24 | Bell button | Badges (DMVYA10op1D); Coloured dots (DUsuLFLkRJ5) | Sheet shows "3 updates", 1 unread, but the bell has no dot/count. | Unread dot/count on the bell. | Medium |
| A-25 | Notifications sheet actions | Similarity; Microcopy | "Read all" pill vs grey "Clear All Notifications"; mixed casing; X on left while other sheets vary. | Standard sheet header (title, X right); consistent casing. | Low |
| A-26 | Notification copy | Microcopy; Consistency | "ml" vs "mL"; "1507 kcal … 1882 kcal" without separators. | Use `format.ts` helpers. | Low |

## 3. Meal logging

| ID | Element | Rule broken | Problem | Suggested fix | Severity |
|---|---|---|---|---|---|
| A-27 | Meal tabs in Log food | Jakob's law; Serial position | Tabs: Breakfast · Lunch · Snacks · Dinner; Today: Breakfast · Lunch · Dinner · Snacks. | One meal order (`domain/meals.ts`). | Medium |
| A-28 | One-tap "+" on result rows | Fitts's law; Colour drives the tap (DgfLkQ1m7SL); DESIGN.md §5.2 | Large filled terracotta "+" logs 1 serving instantly; easy to hit while scrolling; styled differently from the green "+" on Today. | DESIGN.md trigger style (38 px tinted); undo toast. | Medium |
| A-29 | Recent filter | Recognition over recall; Empty states | "No recent foods yet" for Breakfast though Biryani, roti and tea were logged in the last 10 days — Recent is filtered by meal slot (`FoodLogModal.tsx` ~l.475). | Recent across all meals, current slot first. | Medium |
| A-30 | Filter chip row | Hick's law; Miller's law | 9 chips mix time filters, categories and "My foods" (8th, off-screen). | Time segment (Recent / My foods / All), then categories. | Medium |
| A-31 | Search results | Search and filter: instant feedback (DgU8HBdmE6j) | "paneer" (the placeholder's own example) returns one result; no online / Open Food Facts fallback. | More paneer items; "Search more foods" row on thin results. | Medium |
| A-32 | Search state persistence | Jakob's law | Reopening Log food from another meal's "+" keeps the old query and no-match state. | Clear the query when opened from a meal "+". | Low |
| A-33 | Barcode scanner close | Peak-load (DcYmwy_k2tL); Navigation | X closes the whole Log food flow, losing meal, query and list. | X returns to the Log food sheet. | Medium |
| A-34 | Food detail macro order | Similarity | kcal · Protein · Carbs · Fat vs Carbs · Protein · Fat on Today. | One macro order app-wide. | Low |
| A-35 | Food detail fat bar | DESIGN.md §2 | Fat #E07A5F nearly matches calories #F47551 next to the kcal number. | Label/gap; kcal in slate here. | Low |
| A-36 | New food form | Input anatomy (DJhV3e-ywoa); Microcopy | Realistic placeholders look pre-filled; no "g" units; "serving" literal pre-fill; CTA disabled with no hint. | "e.g. 150" hints, "g" suffix, required marker, helper text. | Medium |
| A-37 | Terminology | Consistency | "Fibre" here, "Dietary Fiber" in My goals. | One spelling ("Fibre"). | Low |
| A-38 | Snap and log meal label | Recognition over recall; Error prevention | "Dinner · Thursday, 10 Dec" is plain text; no visible way to change meal before the photo. | Tappable meal chip. | Low |
| A-39 | Overlays in a11y tree | Accessibility | With Snap and log / Notifications / Log food open, the whole Today page stays focusable. | Mark overlays modal; hide background. | Medium |

## 4. Water tracker

| ID | Element | Rule broken | Problem | Suggested fix | Severity |
|---|---|---|---|---|---|
| A-40 | Hydration Insights vs logging | Framing; Credibility | Says herbal tea ~95% and juice ~85% hydrate, but `beverages.ts` has no hydration factor — 300 mL of beer counts 300 mL toward the goal. | Per-beverage factors (alcohol 0/negative), or remove the claim; consider moving alcohol out. | High |
| A-41 | Water gauge track | DESIGN.md anti-pattern 7 | Grey track, not `waterLight`. | Water tint. | Low |
| A-42 | History empty state | Empty states (DZAOuqVE6zi) | "Add your first glass" though water was logged before; "View All" beside it. | "No water logged today". | Low |
| A-43 | Goal edit, View All, kebabs | Tap targets 44 px | 78×20, 83×25, 28×29 px. | ≥44 px tall. | Medium |
| A-44 | Goal number format | Consistency | "/3300 mL" vs "of 3,300 mL" vs "3300 ml". | "3,300 mL" everywhere. | Low |
| A-45 | Droplet "button" | Occam's razor | Decorative "Tap to make water slosh" sits where users expect quick-add. | Non-interactive, or make it the add action. | Low |
| A-46 | Container & Beverage sheet | Hick's law; Restrained icon colour (DAx_zCvykj4) | 10 sizes + Add New, 13 beverages each a different colour; "Carbonated" vs "Soda" unexplained. | 4–5 sizes + Custom; one icon colour; merge the two. | Medium |
| A-47 | Hydration Settings toggle | DESIGN.md §2 | Teal-green switch and green bell tile. | Water blue. | Low |
| A-48 | Sheet anatomy | DESIGN.md §5.6; Consistency | Handle/X position/Done differ between three sheets. | One bottom-sheet component. | Low |
| A-49 | History date headers | Timeline (DZ5AhAgDxEv) | "Dec 2, 2026" with no daily total; differs from app date format. | "Wed, 2 Dec · 300 mL". | Low |

## 5. Steps tracker

| ID | Element | Rule broken | Problem | Suggested fix | Severity |
|---|---|---|---|---|---|
| A-50 | Settings gear | Error state: recovery (DWjUIQYkaOP); Jakob's law | Does nothing on web (`openHealthSettings` returns early off Android; on Android it opens Health Connect). No way to edit the step goal here. | Step Settings sheet (goal, units, Health Connect link) on all platforms. | High |
| A-51 | History rows | Status labels; Label ambiguous icons | "161 · 11m · 6 · 0.1" — no units, no time. | "8:10 AM · 161 steps · 11 min · 6 kcal · 0.1 km". | Medium |
| A-52 | History vs total | Credibility markers | Entries sum to 2,894 but hero says 4,385; difference unexplained. | Show the source of the rest (e.g. "Synced from Health Connect"). | Medium |
| A-53 | Stat-row icon colours | DESIGN.md §2; Similarity | Time blue / distance green at top, reversed in history; both borrow water/protein colours. | Steps orange or slate for all step metrics. | Medium |
| A-54 | Repeated numbers | Selective attention; Occam's razor | 4,385 three times; 6,000, 3.3 km, 175 kcal twice. | Drop duplicate STEPS stat; merge or refocus Movement card. | Medium |
| A-55 | Quick-adjust buttons | Tap targets; Error prevention | Unlabelled 32×32 "−" removes 1,000 synced steps in one tap; "+ Workout" 100×31. | Label "−1k", ≥44 px, undo. | Medium |
| A-56 | Workouts row | Microcopy; Colour hierarchy (DXUNs0bEYLG) | "+0 kcal" in highlight orange. | Hide or "—" when 0. | Low |
| A-57 | Auto-Sync Steps card | Permission request (DWjUIQYkaOP); Jakob's law | Names Google Fit (app uses Health Connect); shown on web where it can't work; dark slate CTA. | Hide off Android; say "Health Connect". | Medium |
| A-58 | Step gauge; kebabs | DESIGN.md anti-pattern 7; Tap targets | Grey gauge track; 24×24 kebabs. | Steps tint #FED7AA; ≥44 px. | Low |

## 6. Weight tracker, history, weigh-in sheet

| ID | Element | Rule broken | Problem | Suggested fix | Severity |
|---|---|---|---|---|---|
| A-59 | Hero card | Status labels; Credibility | "Profile weight (no entry for this date)" 95.0 kg while the latest log is 87.0 (1 Oct); "+8.0 kg" compares profile vs log; "Starting 95.0" = current so bar is empty; no visible date. | Latest logged weight as current with "Last weigh-in 1 Oct"; first log as start; profile value only if nothing logged. | High |
| A-60 | Weigh-in prefill | Error prevention; Recognition over recall | Prefills 95.0 (profile), not 87.0; one tap saves a stale value. | Prefill from the latest entry. | Medium |
| A-61 | kg/lbs toggle in weigh-in sheet (code) | Error prevention; Settings | Calls `updateGoals({ weightUnit })` immediately — changes the synced global unit even if the user cancels (`LogWeightScreen.tsx` ~l.296). | Display-only in the sheet; preference in Weight Settings. | Medium |
| A-62 | "Update" CTA | Microcopy; Similarity | "Update" opens "Log Weigh-In" / "Save Weigh-In"; History uses "+". | "Log weigh-in" everywhere. | Low |
| A-63 | History deltas | Status labels | Oldest entry (81.0, 30 Sep) shows "− 14.0 kg" green — compared to start weight without a label; odd spacing. | Label "vs start" or omit; "−14.0 kg". | Medium |
| A-64 | Weigh-in sheet | DESIGN.md §5.6 scrim; Tap targets | No scrim; chips 28 px, unit segment 27 px, note field 15 px tall; X announced "Cancel". | Scrim; 36–44 px controls; padded input. | Low |
| A-65 | Back icon | DESIGN.md §9.3 | `arrow-back` here, `chevron-back` elsewhere. | chevron-back. | Low |
| A-66 | Weight Settings | Right input type (DJhV3e-ywoa); Consistency | Start/target only via ±1/±0.1 steppers (75→68 = 7+ taps); stepper labels differ; plan note in protein green. | Tappable number for keypad; same labels; weight/neutral note colour. | Low |
| A-67 | Edit/Delete popover | DESIGN.md §1 floating overlays | Covers the delta badge; items look disabled. | Anchor below kebab; full-contrast text. | Low |
| A-68 | Goal weight edit points | Occam's razor | Target editable in 3 places with different controls; My goals "Current Weight" edits the profile weight, not the logged one. | One editor; "current" = last weigh-in. | Medium |

## 7. BMI

| ID | Element | Rule broken | Problem | Suggested fix | Severity |
|---|---|---|---|---|---|
| A-69 | BMI destination | Dashboard: show the metric behind the tile (DgU8HBdmE6j) | No BMI screen exists; the tile opens the Weight Tracker (same issue as A-11). | See A-11. | High (dup of A-11) |

## 8. Edit calorie goal (from Calories card)

| ID | Element | Rule broken | Problem | Suggested fix | Severity |
|---|---|---|---|---|---|
| A-70 | Back button label | Navigation placement; Accessibility | Announced "Back to profile" but returns to Today. | "Back", or pass the origin. | Low |
| A-71 | Entry scope | Progressive disclosure (DUsuLFLkRJ5); Hick's law | Small "Goal ✎" link opens the full My goals editor (13 inputs). | Focused calorie sheet + "Edit full plan". | Medium |
| A-72 | Two save buttons | One standout action (DfXMmDpHxqs); DESIGN.md §5.5 | Terracotta header "Save" + slate "✓ Save goals" bar. | One sticky terracotta save; unsaved-changes state. | Medium |
| A-73 | Totals disagree | Credibility | "Macro Energy Distribution 1883 kcal" above "Budget 1882". | Round to sum, or "≈". | Low |
| A-74 | Field subtitles | Microcopy; DESIGN.md §8.8 | "Trajectory destination", "Clinical stature calculation", "Movement milestone", "baseline BMR". | Plain copy. | Low |
| A-75 | Goal-type card colours | DESIGN.md §2 | Protein green and water blue tiles as decoration. | Neutral or terracotta. | Low |
| A-76 | Bottom nav on sub-screens | Selective attention | Tab bar and camera FAB stay on full-screen sub-screens; FAB overlaps content and competes with the screen's CTA. | Hide the tab bar (or at least the FAB) on sub-screens. | Low |

## Not audited

- BMI screen — doesn't exist (A-11/A-69).
- Barcode result / product page and AI photo result — need camera or upload + network; permission screen and source picker only.
- Container "Add New", Hydration "Change" goal, Weight entry "Edit" — save-or-cancel editors, not opened.
- Steps settings — gear is a no-op on web (A-50).
- Water/Weight report screens — analytics group.
- Gym & Training hub — Training group (only the Today card here).
- Timing: the pane was hidden part of the time, so sheet animations looked slow and briefly stacked; not reported, re-check on device.

## Cross-page patterns

1. **Tap targets under 44 px on secondary actions** (A-2, A-15, A-43, A-55, A-58, A-64); worst is the meal-item stepper, which writes data.
2. **Domain colours used outside their domain** (A-10, A-23, A-47, A-53, A-66, A-75).
3. **Grey progress tracks** break the DESIGN.md duo rule (A-4, A-41, A-58).
4. **Units and number formatting drift** — kcal/cal, mL/ml, 3,300/3300, date formats, "- 14.0" (A-6, A-26, A-44, A-49, A-63).
5. **Status text that doesn't match the data** — real today vs selected date, profile vs logged weight, start vs previous entry, "first"/"none" when data exists (A-1, A-12, A-29, A-42, A-52, A-59, A-63).
6. **Inconsistent overlay anatomy** — X position, handle, scrim, back icon, two saves, button vs sheet labels (A-25, A-48, A-62, A-64, A-65, A-72).
7. **Settings changed as a side effect** — unit toggle in an entry sheet, instant-write steppers (A-61, A-2).
8. **Accessibility tree leaks** — hidden month grids and background screens stay focusable (A-19, A-39).
