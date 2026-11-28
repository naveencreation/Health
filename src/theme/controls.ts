/**
 * Radius, size and hit-zone tokens for buttons, chips, pills, inputs and circular controls
 * (DESIGN.md).
 *
 * RADIUS VOCABULARY:
 * - Status / metadata pills = 14px
 * - Selectable/filter chips = 10px
 * - Segmented track = 12px
 * - Segmented active thumb = 8–10px
 * - Normal canvas card = 10px
 * - Primary / secondary buttons = 10px
 * - Form inputs = 10px
 */

export const ControlHeights = {
  /** Full-width primary & secondary action buttons */
  button: 52,
  /** Compact modal or in-card action buttons */
  buttonCompact: 42,
  /** Standard single-line form text inputs */
  input: 52,
  /** Compact inline table / modal search inputs */
  inputCompact: 44,
  /** Selectable filter / category chip */
  chip: 36,
  /** Status / metadata badge pill */
  pill: 26,
  /** Segmented toggle track */
  segmentedTrack: 40,
  /** Segmented inner active pill */
  segmentedTab: 34,
} as const;

export const ControlRadii = {
  /** Status / metadata pills (strictly 14px per DESIGN.md) */
  pill: 14,
  statusPill: 14,
  metadataPill: 14,

  /** Selectable filter / category chips (strictly 10px per DESIGN.md) */
  chip: 10,
  filterChip: 10,
  selectableChip: 10,

  /** Segmented track container (strictly 12px per DESIGN.md) */
  segmentedTrack: 12,

  /** Segmented active thumb pill (strictly 8–10px per DESIGN.md) */
  segmentedThumb: 8,
  segmentedTab: 8,

  /** Normal canvas card (strictly 10px continuous squircle per DESIGN.md) */
  card: 10,

  /** Standard buttons & form inputs */
  button: 10,
  input: 10,
  control: 10,

  /** Circular controls (width / 2 or 999) */
  circle: 999,
} as const;
