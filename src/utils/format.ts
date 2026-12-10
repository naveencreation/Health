/**
 * Display formatting shared across screens: integers, compact thousands, litres, 12-hour
 * clock times and day headers. Pure: no React.
 */
import { FULL_DAY_NAMES, SHORT_MONTHS, parseDateString, toDateString } from './dateUtils';

/** 12,345 */
export const fmtInt = (n: number): string => Math.round(n).toLocaleString();

/**
 * 45m, 1h 5m. A whole hour is "1h" by default, or "1h 0m" with `keepZeroMinutes`.
 */
export const fmtDuration = (mins: number, opts: { keepZeroMinutes?: boolean } = {}): string => {
  if (mins <= 0) return '0m';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  return m > 0 || opts.keepZeroMinutes ? `${h}h ${m}m` : `${h}h`;
};

/** 1.2k (one decimal, trailing zero trimmed) */
export const fmtK = (n: number): string => `${+(n / 1000).toFixed(1)}k`;

/**
 * Compact count: 12k from 10,000, 1.2k from `kFrom` (default 1,000), plain below that.
 * Pass kFrom = 10000 to keep 1,000-9,999 as full numbers.
 */
export const fmtCompact = (n: number, kFrom = 1000): string => {
  if (n >= 10000) return `${Math.round(n / 1000)}k`;
  if (n >= kFrom) return fmtK(n);
  return fmtInt(n);
};

/** Litres from millilitres with up to `digits` decimals, trailing zeros trimmed (2.50 -> 2.5). */
export const fmtLitres = (ml: number, digits = 1): string => `${+(ml / 1000).toFixed(digits)}`;

/**
 * "8:05 AM" in local time. Accepts an ISO string or a Date; returns `fallback` for empty or
 * unparseable input.
 */
export const formatTime12h = (input?: string | Date | null, fallback = ''): string => {
  if (!input) return fallback;
  const d = input instanceof Date ? input : new Date(input);
  if (isNaN(d.getTime())) return fallback;
  const hours = d.getHours();
  const minutes = d.getMinutes();
  return `${hours % 12 || 12}:${minutes < 10 ? '0' + minutes : minutes} ${hours >= 12 ? 'PM' : 'AM'}`;
};

/**
 * Day header for a YYYY-MM-DD key: "Today, Oct 2, 2026", "Yesterday, Oct 1, 2026", else
 * "Oct 2, 2026" (or "Friday, Oct 2, 2026" with `weekday`). Returns the input on failure.
 */
export const formatDayHeader = (dateStr: string, opts: { weekday?: boolean } = {}): string => {
  try {
    const d = parseDateString(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const formatted = `${SHORT_MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
    const key = toDateString(d);
    const yesterday = new Date();
    yesterday.setHours(12, 0, 0, 0);
    yesterday.setDate(yesterday.getDate() - 1);
    if (key === toDateString()) return `Today, ${formatted}`;
    if (key === toDateString(yesterday)) return `Yesterday, ${formatted}`;
    return opts.weekday ? `${FULL_DAY_NAMES[d.getDay()]}, ${formatted}` : formatted;
  } catch {
    return dateStr;
  }
};

/** 'high' → 'High'. */
export const capitalize = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);

/** A signed change such as "−14.0 kg" or "+0.5 kg" (a real minus sign, no space after it). */
export const fmtSignedDelta = (value: number, unit: string, digits = 1): string => {
  const abs = Math.abs(value);
  if (+abs.toFixed(digits) === 0) return `${(0).toFixed(digits)} ${unit}`;
  return `${value < 0 ? '−' : '+'}${abs.toFixed(digits)} ${unit}`;
};

/** "1 Oct" for a YYYY-MM-DD key. Returns the input on failure. */
export const fmtShortDate = (dateStr: string): string => {
  const d = parseDateString(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]}`;
};
