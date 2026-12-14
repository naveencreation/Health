/** Wording for the viewed period's date range in the empty and partial states. Pure: no React. */
import { MONTH_NAMES, SHORT_MONTHS, parseDateString } from '@/utils/dateUtils';
import type { ReportTimeframe } from './periodRange';

const NDASH = '–';

/**
 * A week's range as the Insights design prints it: '23 – 29 Nov 2026' (short) or
 * '7 – 13 December 2026' (long). Crossing a month or a year repeats what changes.
 */
export function weekRangeLabel(dates: readonly string[], style: 'short' | 'long'): string {
  const first = parseDateString(dates[0]);
  const last = parseDateString(dates[dates.length - 1]);
  const names = style === 'long' ? MONTH_NAMES : SHORT_MONTHS;
  const fm = names[first.getMonth()];
  const lm = names[last.getMonth()];
  if (first.getFullYear() !== last.getFullYear()) {
    return `${first.getDate()} ${fm} ${first.getFullYear()} ${NDASH} ${last.getDate()} ${lm} ${last.getFullYear()}`;
  }
  if (first.getMonth() !== last.getMonth()) {
    return `${first.getDate()} ${fm} ${NDASH} ${last.getDate()} ${lm} ${last.getFullYear()}`;
  }
  return `${first.getDate()} ${NDASH} ${last.getDate()} ${lm} ${last.getFullYear()}`;
}

/**
 * The period label of the empty-period state: the week range, 'November 2026' or '2025'.
 * `fallback` is the range label Month and Year already print.
 */
export function emptyPeriodLabel(
  timeframe: ReportTimeframe,
  dates: readonly string[],
  fallback: string
): string {
  return timeframe === 'weekly' ? weekRangeLabel(dates, 'short') : fallback;
}

/** 'within 23–29 November', 'within November 2026' or 'within 2025' (for the note under the hero). */
export function withinPhrase(
  timeframe: ReportTimeframe,
  dates: readonly string[],
  fallback: string
): string {
  if (timeframe !== 'weekly') return `within ${fallback}`;
  const first = parseDateString(dates[0]);
  const last = parseDateString(dates[dates.length - 1]);
  if (first.getFullYear() === last.getFullYear() && first.getMonth() === last.getMonth()) {
    return `within ${first.getDate()}${NDASH}${last.getDate()} ${MONTH_NAMES[last.getMonth()]}`;
  }
  if (first.getFullYear() === last.getFullYear()) {
    return `within ${first.getDate()} ${MONTH_NAMES[first.getMonth()]} ${NDASH} ${last.getDate()} ${MONTH_NAMES[last.getMonth()]}`;
  }
  return `within ${weekRangeLabel(dates, 'long')}`;
}
