# 001 — Animate the calendar panel accessibly

- **Status:** TODO
- **Commit:** f84c9e7 (calendar implementation also includes uncommitted working-tree changes)
- **Severity:** MEDIUM
- **Categories:** accessibility, physicality, cohesion, interruptibility
- **Estimated scope:** shared calendar component and its focused tests

## Problem

In `src/components/dashboard/TopDateStrip.tsx`, the top-aligned calendar currently uses the platform's default modal slide:

```tsx
<Modal visible={isCalendarOpen} transparent={true} animationType="slide"
  onRequestClose={() => setIsCalendarOpen(false)}>
```

Its direction and timing are platform controlled, and the component does not explicitly respond to reduced-motion preferences. Closing currently unmounts it immediately through `setIsCalendarOpen(false)`.

## Target

Use React Native Reanimated, already installed, to animate the panel from its measured height above the screen to `translateY: 0` in 280 ms with `MotionCurves.easeOut`. Animate its backdrop opacity from 0 to 1 over the same duration. On dismissal animate the panel back to negative measured height and the backdrop to 0 over 200 ms using `MotionCurves.easeOut`, then unmount. Animate only transform and opacity; keep the entire panel interactive as soon as it opens.

When the system requests reduced motion, show and hide the panel without translation and use a 100 ms opacity transition for the backdrop. Query `AccessibilityInfo.isReduceMotionEnabled()` and subscribe to `reduceMotionChanged`; remove the subscription on unmount. Do not delay opening while waiting for the query: default to reduced motion until the preference is known. Preserve focus and dismissal behavior.

## Repo conventions

Use `MotionDurations.sheet` (280 ms), `MotionDurations.emphasized` (200 ms), `MotionDurations.instant` (100 ms), and `MotionCurves.easeOut` from `src/theme/motion.ts`. `src/components/common/SlideInSubScreen.tsx` demonstrates Reanimated timing, completion callbacks, and reduced-motion handling.

## Steps

1. In `TopDateStrip.tsx`, replace the native modal slide with `animationType="none"`; retain `transparent`, `onRequestClose`, and safe-area handling. Keep modal visibility true until the close animation completes.
2. Measure the panel with `onLayout`; initialize its vertical position offscreen above by its measured height, without displaying it in the final position first. Drive translation and scrim opacity with shared values and `withTiming` on the UI thread. Keep the backdrop press target separate from the animated panel so taps inside the panel never dismiss it.
3. Route close button, backdrop, Android back, date selection, and Jump to Today through one dismissal function. Apply date changes immediately, then dismiss. Use a generation/ref guard and completion `finished` flag so an interrupted or restarted close cannot unmount a newly opened panel. Ignore repeated dismissal requests while closing.
4. Add the reduced-motion preference handling specified above. On preference changes during a transition, retarget from current values; never leave an invisible modal intercepting touches.
5. Update the focused calendar tests to cover close paths, reduced-motion behavior, and a close interrupted by reopening. Mock Reanimated timing and accessibility as appropriate without weakening existing date tests.

## Boundaries

- Preserve calendar layout, date calculations, metric colors, available dates, and all existing navigation behavior. Do not add dependencies.
- Preserve unrelated working-tree edits. If the current calendar differs materially from the quoted implementation, inspect and adapt rather than overwrite user changes.

## Verification

- Run `npx tsc --noEmit`; only if it succeeds, run `npx jest src/components/dashboard/__tests__/TopDateStrip.test.tsx --runInBand`.
- On web and a native device, open and close from the month selector, close button, backdrop, Android back, date selection, and Jump to Today. Confirm the panel travels from the top and the scrim fades, with no jump on close or rapid reopen.
- Inspect a slowed recording frame by frame: there should be no initial flash at the final position, and no invisible overlay after close. Enable reduced motion and confirm there is no translation while the scrim remains legible and dismissal stays responsive.
- Done when every close path works, screen reader focus returns to the month selector, all tests pass, and both motion modes feel responsive on a device.
