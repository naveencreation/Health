/** The one-sentence reading at the top of Insights. Pure: no React. */

export type ReflectionPeriod = 'week' | 'month' | 'year';
export type ReflectionHabit = 'steps' | 'water' | 'calories' | 'training';

export interface HabitStat {
  /** Share of logged buckets that met the goal, 0-1; null when nothing was logged */
  ratio: number | null;
  /** Logged buckets behind the ratio */
  logged: number;
}

export interface ReflectionInput {
  period: ReflectionPeriod;
  habits: Record<ReflectionHabit, HabitStat>;
  /** False when viewing an older period, so the month copy reads in the past tense. Default true. */
  isCurrent?: boolean;
  /** Offline: the reading is of the last saved overview, so the body is in the past tense. */
  saved?: boolean;
}

export interface Reflection {
  headline: string;
  body: string;
}

/** Tie-break order, strongest claim first */
const PRIORITY: ReflectionHabit[] = ['steps', 'water', 'calories', 'training'];

const HABIT_NAME: Record<ReflectionHabit, string> = {
  steps: 'Movement',
  water: 'Hydration',
  calories: 'Eating in your zone',
  training: 'Training',
};

/** Fewer logged buckets than this across all habits is not enough to say anything. */
const MIN_LOGGED_BUCKETS = 2;

export function buildPeriodReflection({
  period,
  habits,
  isCurrent = true,
  saved = false,
}: ReflectionInput): Reflection {
  const totalLogged = PRIORITY.reduce((sum, h) => sum + Math.max(0, habits[h].logged), 0);
  if (totalLogged < MIN_LOGGED_BUCKETS) {
    return {
      headline: `Every ${period} is a fresh start.`,
      body: 'Log a few days to see which habits are working for you.',
    };
  }
  let best: ReflectionHabit | null = null;
  for (const h of PRIORITY) {
    const r = habits[h].ratio;
    if (r === null || habits[h].logged <= 0) continue;
    if (best === null || r > (habits[best].ratio as number)) best = h;
  }
  if (best === null) {
    return {
      headline: `Every ${period} is a fresh start.`,
      body: 'Log a few days to see which habits are working for you.',
    };
  }
  const ratio = habits[best].ratio as number;
  if (period === 'month') {
    return {
      headline: ratio >= 0.3 ? 'Good things grow with time.' : 'Every month is a fresh start.',
      body: saved
        ? `${HABIT_NAME[best]} was your most consistent recorded habit in your last saved overview.`
        : isCurrent
          ? `${HABIT_NAME[best]} has been your most consistent recorded habit this month.`
          : `${HABIT_NAME[best]} was your most consistent recorded habit that month.`,
    };
  }
  if (period === 'year') {
    return {
      headline: ratio >= 0.3 ? "Look how far you've come." : 'Every year is a fresh start.',
      body: `${HABIT_NAME[best]} became a more consistent part of your recorded routine as the year progressed.`,
    };
  }
  const headline =
    ratio >= 0.7
      ? `A strong, steady ${period}.`
      : ratio >= 0.3
        ? 'Small steps, meaningful progress.'
        : `Every ${period} is a fresh start.`;
  return {
    headline,
    body: saved
      ? `${HABIT_NAME[best]} was your strongest recorded habit in your last saved overview.`
      : `${HABIT_NAME[best]} is your strongest recorded habit. Keep building consistency, one day at a time.`,
  };
}

/** Habits that are logged day by day, so "days logged" means something for each. */
export type CoverageHabit = 'steps' | 'water' | 'calories';

export interface PartialReflectionInput {
  /** Days of the period that are over */
  elapsed: number;
  /** Elapsed days on which each habit has a record */
  loggedDays: Record<CoverageHabit, number>;
}

export interface PartialReflection {
  headline: string;
  body: string;
  /** What the coach card says next to it */
  coach: { headline: string; body: string };
}

const COVERAGE_ORDER: CoverageHabit[] = ['steps', 'water', 'calories'];
/** "recorded movement every day" */
const RECORDED: Record<CoverageHabit, string> = {
  steps: 'recorded movement',
  water: 'recorded your water',
  calories: 'recorded your food',
};
/** "More food and water entries" */
const ENTRIES: Record<CoverageHabit, string> = {
  steps: 'movement',
  water: 'water',
  calories: 'food',
};
/** "Explore your recorded movement" */
const COACH_NOUN: Record<CoverageHabit, string> = {
  steps: 'movement',
  water: 'hydration',
  calories: 'meals',
};

const joinWords = (words: string[]): string =>
  words.length <= 1
    ? (words[0] ?? '')
    : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;

/**
 * The reading for a period with records but little food or water logged. It names the habit
 * logged most often and the habits logged on fewer than half of the elapsed days.
 */
export function buildPartialReflection({
  elapsed,
  loggedDays,
}: PartialReflectionInput): PartialReflection {
  const headline = 'Every entry adds a little clarity.';
  let best: CoverageHabit | null = null;
  for (const h of COVERAGE_ORDER) {
    if (loggedDays[h] <= 0) continue;
    if (best === null || loggedDays[h] > loggedDays[best]) best = h;
  }
  const weak = (['calories', 'water', 'steps'] as CoverageHabit[]).filter(
    h => h !== best && loggedDays[h] * 2 < elapsed
  );
  if (best === null || elapsed <= 0) {
    return {
      headline,
      body: 'A few more entries will help complete the picture.',
      coach: {
        headline: 'Start with what you know.',
        body: 'Explore your recorded habits and find a small way to make logging easier.',
      },
    };
  }
  const when =
    loggedDays[best] >= elapsed
      ? 'every day'
      : loggedDays[best] * 2 >= elapsed
        ? 'on most days'
        : `on ${loggedDays[best]} of ${elapsed} days`;
  const first = `You've ${RECORDED[best]} ${when}.`;
  const second =
    weak.length > 0
      ? `More ${joinWords(weak.map(h => ENTRIES[h]))} entries will help complete the picture.`
      : 'More entries will help complete the picture.';
  return {
    headline,
    body: `${first} ${second}`,
    coach: {
      headline: 'Start with what you know.',
      body: `Explore your recorded ${COACH_NOUN[best]} and find a small way to make logging easier.`,
    },
  };
}
