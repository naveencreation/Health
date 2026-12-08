/** Duration a past workout is created with; the user adjusts it afterwards. */
export const DEFAULT_BACKDATED_DURATION_SEC = 45 * 60;

const QUARTER_MS = 15 * 60_000;

/** Default start time ("HH:mm") for a past workout: an hour ago, rounded down to 15 minutes. */
export function defaultBackdatedTime(nowMs: number = Date.now()): string {
  const d = new Date(Math.floor((nowMs - 60 * 60_000) / QUARTER_MS) * QUARTER_MS);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** A past workout must have ended by now: start is capped at now minus its duration. */
export function clampBackdatedStartMs(
  startMs: number,
  durationSec: number = DEFAULT_BACKDATED_DURATION_SEC,
  nowMs: number = Date.now()
): number {
  return Math.min(startMs, nowMs - durationSec * 1000);
}
