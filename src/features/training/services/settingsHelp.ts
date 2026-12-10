/** Help topics shown (and searched) in Training settings. */
export interface HelpTopic {
  q: string;
  a: string;
  /** Settings category to jump to */
  cat?: string;
  common?: boolean;
}

export const HELP: HelpTopic[] = [
  {
    q: 'How do I make a superset?',
    a: 'In the routine editor, tap the link between two exercises to pair them. You alternate sets with no rest in between.',
    common: true,
  },
  {
    q: 'How do I use a rep range like 8-12?',
    a: 'Open the exercise in the routine editor and set a low and a high end.',
    common: true,
  },
  {
    q: 'How do I rest differently for one exercise?',
    a: 'Each exercise can have its own rest. Otherwise the rest times under While you train apply.',
    cat: 'training',
    common: true,
  },
  {
    q: 'How many plates do I need?',
    a: 'Use the Plate calculator in Tools, and set your bar and plates in My places.',
    common: true,
  },
  {
    q: 'Can it add warm-up sets for me?',
    a: 'Yes. Use the Warm-up calculator in Tools to see a ramp for any working weight.',
  },
  {
    q: 'How do I keep my gym card in the app?',
    a: 'Tools, Gym pass, Add pass. It stays on this phone and nothing is uploaded.',
    cat: 'training',
    common: true,
  },
  {
    q: 'Where do my notes go?',
    a: 'The Journal lives on this phone only. It is not synced, and it is erased with your account.',
    common: true,
  },
  {
    q: 'What counts as recovery?',
    a: 'Sauna, cold and breathing are logged apart from your lifting. They never touch your streak, volume or progression. Switch it on under While you train, Extras.',
    cat: 'training',
  },
  {
    q: 'Why did the weight step change?',
    a: 'The step follows your unit. Pick another under While you train, Weight step.',
    cat: 'training',
  },
  {
    q: 'What is RPE and RIR?',
    a: 'RPE is how hard a set felt on a 6 to 10 scale: 10 means nothing left, 8 means two reps spare. RIR is the number of reps you had left, from 0 to 4. Pick one under While you train, Log effort per set.',
    cat: 'training',
  },
  {
    q: 'How do I add workout calories to my food budget?',
    a: 'While you train, Calories. The change applies from today; past days keep what they counted.',
    cat: 'training',
  },
  {
    q: 'Can I run a timed circuit?',
    a: 'Yes. Tools, Timed circuits. Set the work and rest for each exercise and press play.',
    common: true,
  },
];

export const normalizeSearch = (s: string): string =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function searchHelp(query: string): HelpTopic[] {
  const words = normalizeSearch(query)
    .split(/\s+/)
    .filter(w => w.length >= 2);
  if (!words.length) return [];
  return HELP.filter(h => {
    const t = normalizeSearch(`${h.q} ${h.a}`);
    return words.every(w => t.includes(w));
  });
}
