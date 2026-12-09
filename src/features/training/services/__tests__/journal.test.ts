import {
  filterByKind,
  groupByDay,
  isValidLinkUrl,
  noteBody,
  noteTitle,
  pinnedFor,
  scopeNotes,
  sortNotes,
} from '../journal';
import type { TrainingNote } from '../trainingLocal';

const n = (
  id: string,
  date: string,
  ts: number,
  extra: Partial<TrainingNote> = {}
): TrainingNote => ({
  id,
  kind: 'note',
  text: `Title ${id}\nBody ${id}`,
  date,
  exerciseId: null,
  folderId: null,
  pin: false,
  links: [],
  ts,
  ...extra,
});

describe('journal', () => {
  it('splits title and body', () => {
    expect(noteTitle(n('a', '2026-11-01', 1))).toBe('Title a');
    expect(noteBody(n('a', '2026-11-01', 1))).toBe('Body a');
  });
  it('sorts newest day first, then newest created', () => {
    const s = sortNotes([
      n('a', '2026-11-01', 1),
      n('b', '2026-11-02', 1),
      n('c', '2026-11-02', 2),
    ]);
    expect(s.map(x => x.id)).toEqual(['c', 'b', 'a']);
  });
  it('scopes by exercise and folder, filters by kind and groups by day', () => {
    const list = [
      n('a', '2026-11-01', 1, { exerciseId: 'bench' }),
      n('b', '2026-11-01', 2, { folderId: 'f', kind: 'win' }),
      n('c', '2026-11-02', 3),
    ];
    expect(scopeNotes(list, { exerciseId: 'bench' }).map(x => x.id)).toEqual(['a']);
    expect(scopeNotes(list, { folderId: 'f' }).map(x => x.id)).toEqual(['b']);
    expect(filterByKind(list, 'win')).toHaveLength(1);
    expect(groupByDay(sortNotes(list)).map(g => [g.date, g.notes.length])).toEqual([
      ['2026-11-02', 1],
      ['2026-11-01', 2],
    ]);
  });
  it('validates links and finds pinned notes', () => {
    expect(isValidLinkUrl('https://example.com/a')).toBe(true);
    expect(isValidLinkUrl('example')).toBe(false);
    expect(
      pinnedFor(
        [
          n('a', '2026-11-01', 1, { exerciseId: 'row', pin: true }),
          n('b', '2026-11-01', 2, { exerciseId: 'row' }),
        ],
        'row'
      ).map(x => x.id)
    ).toEqual(['a']);
  });
});

import { dayHeading, shortDate } from '../journal';
describe('day labels', () => {
  it('names today, yesterday and other days', () => {
    expect(shortDate('2026-11-04')).toBe('4 Nov');
    expect(dayHeading('2026-11-17', '2026-11-17')).toBe('TODAY');
    expect(dayHeading('2026-11-16', '2026-11-17')).toBe('YESTERDAY');
    expect(dayHeading('2026-11-01', '2026-11-17')).toBe('1 NOV');
    expect(dayHeading('2026-10-31', '2026-11-01')).toBe('YESTERDAY');
  });
});
