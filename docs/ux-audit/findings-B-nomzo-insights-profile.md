# UX audit — Group B: Nomzo, Insights, Profile

Audited 2026-12-10 on the Expo web build (localhost:8081), 375×812, owner's account, read-only. Rules: `docs/ux-audit/startux-rules.md` (source code in brackets) and `DESIGN.md`. "From code" = checked in source because the state could not be triggered live.

Data at audit time: Thu 10 Dec; food logged on 1 of 4 days this week (550 kcal); steps on 4 days; no water or weight this week; last weigh-in 87.0 kg (1 Oct); goals-form weight 95 kg; one strength session.

**66 findings: 7 High, 23 Medium, 36 Low.**

## 1. Nomzo tab

| ID | Element | Rule broken | Problem | Suggested fix | Severity |
|---|---|---|---|---|---|
| B-1 | Suggestion chips under a reply | Recognition over recall (DasZGy1oIg4); Selective attention (Dfzj-OfH1tC) | After a workout conversation the chips were all protein ("Add protein to dinner / Find a protein snack / Check my protein target"). `getContextualActions` returns the protein set whenever `proteinGap >= 20`, true most days; no workout topic exists. | Drive chips from the latest reply's card type/topic; protein gap only as fallback; don't repeat the last set. | High |
| B-2 | Workout "Start now" vs other primaries | Similarity (DYHshFcET5c); One standout action (DfXMmDpHxqs); DESIGN.md §5.5, §8.3 | Filled indigo #4F46E5 "Start now", terracotta "Start new" confirm, primaryDeep "Connect Gemini" — three primary fills in one tab. | One primary token for filled CTAs; indigo for icons/badges only. | Medium |
| B-3 | Workout card content | Credibility (DWCRzR8k5yd); Microcopy | "Full Body Quick Session (35 min)" + "~35 min" holds one exercise (Plank 3×30-45 s); "1 exercises"; copy says "how would you like to train?" then "tackle this routine". | Validate workout cards in RiaCardParser (plausible duration, min exercises for "full body"); pluralise. | Medium |
| B-4 | Timestamps + date divider | Timeline: clear timestamps (DZ5AhAgDxEv) | "Yesterday" divider, then every bubble stamped "Dec 9"; no time of day for past days. | Show time of day under bubbles; divider gives the date. | Low |
| B-5 | Today strip above an old conversation | Selective attention; Framing (DcYmwy_k2tL) | Today's numbers sit above yesterday's chat with no "Today" label; no steps/water. | Visible "Today" label, or hide on past-day chats. | Low |
| B-6 | Chips; scroll-to-latest button | Tap targets 44 px (DGqB8_ipzMj); Fitts's law | Chips 36 px tall; scroll button 40×40 and overlaps the card title. | ≥44 px; bottom offset for the floating button. | Medium |
| B-7 | History "Recent" empty state | Empty states (DZAOuqVE6zi) | With a conversation open: "No previous conversations…" — the current chat is excluded, so it looks broken. | List current chat as "Current", or explain it moves here on a new chat. | Medium |
| B-8 | History "Archived" tab | Empty-state types; Microcopy | Title stays "Recent conversations"; body copy wrong for archive; search shown on an empty list. | Neutral title, archive-specific copy, hide search when empty. | Low |
| B-9 | New-chat confirmation | Occam's razor (DgxVMgXEbxG); Parkinson's law | Confirms a non-destructive action; buttons 38 px (code). | Remove it, offer undo toast; or 44 px buttons. | Low |
| B-10 | History / confirm overlays | DESIGN.md §6 scrim; Common region | Centred cards; scrim leaves tab bar bright and tappable; elsewhere overlays are bottom sheets. | Scrim over tab bar; one pattern (bottom sheet). | Low |
| B-11 | Header icons (clock, pencil-square) | Label ambiguous icons (DAx_zCvykj4) | No labels; clock reads as reminders/time. | Label/tooltip or chat-list icon. | Low |
| B-12 | "Your nutrition coach" | Microcopy | Nomzo now builds workouts; header, connect screen and a11y label say nutrition only. | "Your health coach" / "Food and training coach". | Low |
| B-13 | AI error bubble (code) | Error state: recovery action (DWjUIQYkaOP); Peak-load (DcYmwy_k2tL) | Failures become plain red text (hardcoded `#DC2626`) with no Retry / Manage key / Wait action, against CLAUDE.md; can fall back to the raw `failure.message`. | Error card with per-code action; never raw messages; use the token. | High |
| B-14 | Key-check failure state (code) | Error state; DESIGN.md §5.5 | One line plus a `primaryBtn` whose "Try again" label is unstyled `<Text>` on a dark fill; no avatar or cause. | Use `primaryBtnText`; avatar + cause line. | Medium |
| B-15 | Streaming state (code) | Loading feedback (DFz-xl7ygrE) | "Thinking…" placeholder and "Nomzo is thinking…" can show together. | Keep one. | Low |
| B-16 | BYOK connect screen (code) | Permission request: show benefit (DWjUIQYkaOP) | No hint the key is free/needs a Google account; "Get a free key" hidden once connected. | "Free, needs a Google account" under the CTA. | Low |

## 2. Insights tab

| ID | Element | Rule broken | Problem | Suggested fix | Severity |
|---|---|---|---|---|---|
| B-17 | Hero "In your zone 0 of 4 days" + cheering mascot | Framing; Peak-end (DeCGOVNEwKR); Empty states: avoid cute (DZAOuqVE6zi) | Celebrating mascot with 0 of 4; 3 of 4 days were unlogged yet count as "not in zone"; subline is about steps. | Count logged days only or show a logging prompt; mascot pose matches result; subline on same metric. | High |
| B-18 | Week balance radar | Dashboard clarity (DgU8HBdmE6j) | 3 of 5 axes at 0% → a line. Steps 100% here but Steps details shows "Goal days 2/4" (different scoring). Training not an axis. | Bar list when <3 non-zero axes; one scoring basis; add/drop Training. | High |
| B-19 | "0 of 4 days in your zone · Same as 0 of 7 last week" | Framing; Microcopy | Compares 4 days to 7; Details says "Up 12% vs previous week" for the same week. | Same-day comparison; one comparison line on card and Details. | Medium |
| B-20 | Calories chart | Dashboard clarity; layout stability (DWjUIQYkaOP) | Mon–Wed blank with no "not logged" marker; Thu tooltip pinned over the zone band; no y-axis labels. | Mark unlogged days; tooltip on tap; 2–3 ticks. | Medium |
| B-21 | "550 kcal avg / day", tip "about 1,332 below your goal" | Framing; Credibility | Based on one still-running day (today), implying severe under-eating. | Exclude today or label "so far"; "based on 1 logged day". | High |
| B-22 | Water details tip | Microcopy accuracy | "Averaging 0.3 L a day. A glass more each day would reach your 3.3 L goal" — gap is 3.0 L (~12 glasses). `metricTip.ts:48` hardcoded. | Compute the gap; "a glass more" only when gap ≤ 250 ml. | High |
| B-23 | Weight card on Insights | Consistency; Credibility | "– kg / No weigh-ins this week" though 87.0 kg (1 Oct) exists. | Show last weight with date + nudge. | Medium |
| B-24 | Water / Weight empty states | Empty-state anatomy: primary action (DZAOuqVE6zi) | Grey dash readout + "Log water from Today…" box, no button. | In-card "Log water"/"Log weight" button; hide dash. | Medium |
| B-25 | Weight Year "Change +6.0 kg" + trend | DESIGN.md §2 delta accents; Framing | Gain away from goal shown plain black; dashed trend extrapolated from 2 points. | Rose for gain, emerald for loss; no trend under 3–4 weigh-ins. | Medium |
| B-26 | "Weigh-ins 0 /4"; Water "Goal days 0 /0" | Status labels (DWCRzR8k5yd) | Implies daily weigh-ins; "/0" denominator. | Weekly weigh-in target; no "/0". | Low |
| B-27 | Water Year goal label | DESIGN.md §5.9 | Pinned tooltip hides "GOAL"; only "3.3 L" peeks out. | Don't pin tooltips, or offset. | Low |
| B-28 | Details "In zone 0 /10" (Month), "0 /12" (Year) | Framing | Counts unlogged days and months before the account existed. | Logged days/months as denominator. | Medium |
| B-29 | Details stat tiles | Similarity (DYHshFcET5c) | "Average 550 kcal" has a unit, "Highest 550" / "Best day 9,579" don't; Month chart loses macro stacking and "YOUR ZONE". | Units everywhere; consistent encoding. | Low |
| B-30 | Mascot tip callout on Details | DESIGN.md §2 colour meaning | Same peach-terracotta callout for water and weight; repetitive copy. | Domain tint; varied, action-first copy. | Low |
| B-31 | Steps "Trending up 1% this week" | Microcopy | No comparison base; partial week vs full week. | "Up 1% vs last week (same days)". | Low |
| B-32 | Strength training card | DESIGN.md §8.3; Microcopy | Indigo not in DESIGN palette; "1 workouts this wk · 0 kg"; "Under-trained: Chest, Upper Back, Lower Back +12" after one session; faint muscle figures. | Define token or reuse; pluralise; hide 0 kg; prompt until enough data. | Medium |
| B-33 | Strength "Details" → Training Progress | Navigation consistency (DUsuLFLkRJ5) | Opens Progress (not a Details screen): "Progress" twice, 3 unlabelled header icons; checklist says "Log your first workout" / "Write down your body weight" though both exist. | Match pattern or relabel; remove duplicate title; label icons; tick done items. | Medium |
| B-34 | Date range pill | Navigation placement; Tap targets | Small chevrons, faint disabled chevron, label not tappable. | 44 px chevrons; label opens week picker. | Low |

## 3. Profile

### 3a. Profile main

| ID | Element | Rule broken | Problem | Suggested fix | Severity |
|---|---|---|---|---|---|
| B-35 | Your plan "95.0 kg now · 0.0 of 20.0 kg done" | Credibility; Goal-gradient (DasZGy1oIg4) | Latest weigh-in 87.0 kg (= 8 of 20 kg done); plan, BMR and Metabolic summary use the stale goals-form weight; empty progress bar. | Use latest weigh-in, or prompt "Update plan to 87 kg?". | High |
| B-36 | Settings gear | Universal icons; Hick's law | Opens the same Account & security screen as the row. | Real settings hub, or remove. | Medium |
| B-37 | Training settings subtitle | Jargon | "C2 calorie add-back"; inside it's "Add workout burn to Today's budget" and gym profiles are "My places". | "Rest timers, places, workout calories". | Medium |
| B-38 | "Exercise art & licences" in App list | Progressive disclosure; Selective attention | Legal credits among main settings; also duplicated under Training → Data. | One entry in an About footer. | Low |
| B-39 | Metabolic summary subtitle | Jargon | "Burn 2,353 kcal" means TDEE but reads as "burned", conflicting with Today's "Burned 175". | "Maintenance 2,353 kcal · eating 471 less". | Low |
| B-40 | Streak shown 3 times | Occam's razor; Chunking | Profile chip, Achievements row, Achievements screen. | Once; row shows "4 of 17 unlocked". | Low |
| B-41 | Your plan "Edit" vs My goals row | One standout action | Two differently named routes to one editor. | One name or one route. | Low |

### 3b. My goals

| ID | Element | Rule broken | Problem | Suggested fix | Severity |
|---|---|---|---|---|---|
| B-42 | Two save buttons | Similarity; One standout action; DESIGN.md §5.5 | Terracotta header "Save" + navy "Save goals" at bottom; header Save looks active with no changes. | One sticky terracotta Save, disabled until changed. | Medium |
| B-43 | Current Weight 95 kg | Recognition over recall; Credibility | Separate from the weigh-in log (87 kg), no hint. | Prefill from latest weigh-in, or "Last weigh-in 87.0 kg · Use this". | Medium |
| B-44 | Helper copy | Jargon; DESIGN.md §8.8 | "Trajectory destination", "Clinical stature calculation", "baseline BMR", "Macro Energy Distribution". | Plain words. | Low |
| B-45 | Goal tile colours | DESIGN.md §2 | "Build muscle" protein green; "Maintain" water blue. | Neutral or terracotta tints. | Low |
| B-46 | Formats and units | Consistency; Right input (DJhV3e-ywoa) | "1883 kcal" (no separator, 1 off 1,882); water in ml vs L elsewhere; "Fiber" vs "Fibre". | Separators; reconcile rounding; litres; one spelling. | Low |

### 3c. Metabolic summary

| ID | Element | Rule broken | Problem | Suggested fix | Severity |
|---|---|---|---|---|---|
| B-47 | BMR/TDEE tiles | Jargon; key info above the fold | Explanation below the fold. | One line under the tiles. | Low |
| B-48 | "Based on" rows vs "Adjust goals" | Error prevention | Age, Sex, Activity drive the budget but aren't tappable and My goals lacks them — activity level can't be changed. | Editable rows, or add fields to My goals. | Medium |
| B-49 | Deficit banner | Colour for feedback (DXUNs0bEYLG) | Intended deficit shown in red-terracotta warning style. | Neutral/success tint; red only when unsafe. | Low |

### 3d. Achievements

| ID | Element | Rule broken | Problem | Suggested fix | Severity |
|---|---|---|---|---|---|
| B-50 | Badge dialog | Confirmation/success (DWjUIQYkaOP) | Earned badge says "Badge unlocked", no date, no close X, only "Keep going". | "Earned on <date>", close control. | Low |
| B-51 | Order and filters | Serial position; Chips (DLhtP-dy0Qe) | Earned badges scattered; no Strength filter though 6 of 17 are strength. | Earned first; Strength chip. | Low |
| B-52 | Tiers, copy, tracks | Rewards (DZ5AhAgDxEv); DESIGN.md §8.7/8.8 | One-day "Protein Power" GOLD vs 7-day streak SILVER; "astonishing"; "0 / 10000" no separator/unit; grey tracks, low-contrast locked text. | Rebalance tiers; plain copy; "10,000 kg"; tinted tracks. | Low |

### 3e. Nomzo coach settings + Gemini key sheet

| ID | Element | Rule broken | Problem | Suggested fix | Severity |
|---|---|---|---|---|---|
| B-53 | Key card styling | DESIGN.md §8.3, §3 | Purple gradient sparkle; monospace masked key; water-blue "Active" badge. | Ionicons glyph; Urbanist; green badge. | Low |
| B-54 | Footnote "daily insights" | Microcopy accuracy | That AI path was deleted. | Remove. | Low |
| B-55 | Key sheet footer (code) | One standout action; Error prevention | When connected, the only footer button is full-width red "Disconnect key"; "Connected" uses a terracotta check. | Disconnect as a quiet row; "Verify and replace" disabled until typed; green tick. | Medium |
| B-56 | Coaching style radios | Feedback (DFz-xl7ygrE) | No confirmation of change; "glycemic response" jargon. | Toast; plainer copy. | Low |

### 3f. Reminders

| ID | Element | Rule broken | Problem | Suggested fix | Severity |
|---|---|---|---|---|---|
| B-57 | Switches | Tap targets 44 px; Fitts's law | All 7 are 40×20 px; rows not tappable. | Whole row toggles. | Medium |
| B-58 | Dependent rows | Progressive disclosure; disabled state (DJhV3e-ywoa) | Time rows look active regardless of toggle; weigh-in "Same time each day" shows no time; "Skip breakfast" no icon. | Grey/hide dependents; show time; align icons. | Low |
| B-59 | "Local notifications on this phone" | Microcopy | Shown on web, where reminders don't fire. | Platform-aware copy. | Low |

### 3g. Account & security

| ID | Element | Rule broken | Problem | Suggested fix | Severity |
|---|---|---|---|---|---|
| B-60 | Content vs title; backup claims | Microcopy; Settings | No security controls; "Cloud backup" has no last-sync; Training → Data says extras "never left this phone", contradicting backup. | Last sync + what's backed up; rename to "Account". | Medium |
| B-61 | Pro/subscription | Pricing page (DFkgzxGS-6o) | Not reachable; "Early access" is a static row. | Link it when Pro returns. | Low |

### 3h. Training settings (from Profile)

| ID | Element | Rule broken | Problem | Suggested fix | Severity |
|---|---|---|---|---|---|
| B-62 | Second settings hub | Hick's law; Jakob's law | Titled "Settings" with its own General/Training/Reminders/Data/Help/FAQs; reminders split across two screens; "Search settings or ask" ambiguous. | Title "Training settings"; merge alerts into Reminders; clarify search. | Medium |
| B-63 | General → Weight unit | Microcopy; Consistency | "Change it in your Calorify profile": old brand, and no such setting exists. | Add a units setting; fix name. | Medium |
| B-64 | Toggle styling | Similarity; DESIGN.md | Indigo track + teal thumb here, terracotta in Reminders. | One switch component. | Low |
| B-65 | Data "Hold to delete" | Colour for state (DXUNs0bEYLG) | Irreversible delete styled grey/neutral. | Danger style. | Low |
| B-66 | Training jargon | Microcopy | RPE has a hint, RIR none; "Weekly muscle set target". | RIR hint. | Low |

## Not audited

- New-chat view live (needs "Start new", which writes history) — code only.
- Card gallery cards other than the live workout card (they were checked visually earlier this session via the gallery fixture).
- Streaming / stop / AI error states (need sending a message) — code (B-13, B-15).
- BYOK connect and verify flow (key already set; changing not allowed) — code (B-14, B-16).
- Exercise art & licences screen (tap blocked while the pane was hidden).
- Training settings sub-pages: Home and extras, Help, FAQs, My places.
- Reminder time pickers (may auto-save).
- Pro/subscription (not reachable).
- Per-conversation archive/delete menu (history empty).

## Cross-page patterns

1. **Weight values disagree** — 95 kg goals form, 87 kg log, "–" on Insights; plan progress and BMR use the stale value (B-23, B-35, B-43).
2. **Missing data treated as failure, partial days as averages**, paired with celebratory mascots (B-17, B-18, B-21, B-28).
3. **Mixed comparison bases** — average vs days-on-goal, 4 vs 7 days, "Same as" vs "Up 12%" (B-18, B-19, B-31).
4. **Inconsistent primary buttons and switches** — terracotta, primaryDeep, navy, indigo; two switch styles (B-2, B-42, B-64).
5. **Indigo #4F46E5 is an undefined sixth domain colour** (B-32, B-53).
6. **Settings fragmented and duplicated** — gear = row, two reminders screens, two licences entries, second "Settings" hub, a unit setting pointing nowhere (B-36, B-38, B-62, B-63).
7. **Internal labels and jargon leak** — "C2", "Trajectory destination", BMR/TDEE, RIR, old brand "Calorify" (B-37, B-44, B-47, B-63).
8. **Controls under 44 px** — chips 36, scroll button 40, confirm buttons 38, switches 40×20 (B-6, B-9, B-57).
9. **Empty states without a direct action** (B-7, B-24).
