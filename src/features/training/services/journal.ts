import { Colors } from '@/theme/colors';
import type { NoteKind, TrainingNote } from './trainingLocal';

export const NOTE_KINDS: Record<
  NoteKind,
  {
    label: string;
    icon: 'pencil' | 'map-outline' | 'checkmark-circle' | 'warning';
    color: string;
    tint: string;
  }
> = {
  note: { label: 'Note', icon: 'pencil', color: Colors.training, tint: Colors.trainingLight },
  plan: {
    label: 'Plan',
    icon: 'map-outline',
    color: Colors.warningDark,
    tint: Colors.warningLight,
  },
  win: {
    label: 'Win',
    icon: 'checkmark-circle',
    color: Colors.success,
    tint: Colors.trainingWinTint,
  },
  niggle: { label: 'Niggle', icon: 'warning', color: Colors.dangerDark, tint: Colors.errorLight },
};
export const FOLDER_COLORS = [
  Colors.training,
  Colors.success,
  Colors.primary,
  Colors.trainingSky,
  Colors.warningDark,
];
export const NOTE_MAX = 3000;

export const noteTitle = (n: Pick<TrainingNote, 'text'>): string => n.text.split('\n')[0].trim();
export const noteBody = (n: Pick<TrainingNote, 'text'>): string =>
  n.text.split('\n').slice(1).join(' ').trim();

/** Newest day first, then newest created. */
export function sortNotes(list: TrainingNote[]): TrainingNote[] {
  return [...list].sort((a, b) => (a.date === b.date ? b.ts - a.ts : a.date < b.date ? 1 : -1));
}

export interface NoteScope {
  exerciseId?: string;
  folderId?: string;
}
export const scopeNotes = (notes: TrainingNote[], scope: NoteScope): TrainingNote[] =>
  sortNotes(
    notes.filter(
      n =>
        (!scope.exerciseId || n.exerciseId === scope.exerciseId) &&
        (!scope.folderId || n.folderId === scope.folderId)
    )
  );

export const filterByKind = (notes: TrainingNote[], kind: NoteKind | 'all'): TrainingNote[] =>
  kind === 'all' ? notes : notes.filter(n => n.kind === kind);

/** Consecutive notes of one day grouped under that day (input must be sorted). */
export function groupByDay(notes: TrainingNote[]): { date: string; notes: TrainingNote[] }[] {
  const out: { date: string; notes: TrainingNote[] }[] = [];
  for (const n of notes) {
    const last = out[out.length - 1];
    if (last && last.date === n.date) last.notes.push(n);
    else out.push({ date: n.date, notes: [n] });
  }
  return out;
}

export const isValidLinkUrl = (url: string): boolean =>
  /^https?:\/\/[^\s]+\.[^\s]+$/i.test(url.trim());

/** Pinned notes to show during a workout for one exercise. */
export const pinnedFor = (notes: TrainingNote[], exerciseId: string): TrainingNote[] =>
  sortNotes(notes.filter(n => n.pin && n.exerciseId === exerciseId));

const SHORT_MON = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
/** "14 Nov" for a YYYY-MM-DD key (no timezone maths). */
export const shortDate = (date: string): string =>
  `${Number(date.slice(8, 10))} ${SHORT_MON[Number(date.slice(5, 7)) - 1] ?? ''}`;

/** TODAY, YESTERDAY or "14 NOV" for a day header. */
export function dayHeading(date: string, today: string): string {
  if (date === today) return 'TODAY';
  const t = new Date(
    Number(today.slice(0, 4)),
    Number(today.slice(5, 7)) - 1,
    Number(today.slice(8, 10)) - 1
  );
  const y = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  return date === y ? 'YESTERDAY' : shortDate(date).toUpperCase();
}
