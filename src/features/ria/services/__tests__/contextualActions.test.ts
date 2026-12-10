import {
  getContextualActions,
  FALLBACK_ACTIONS,
  type SuggestionContext,
} from '../contextualActions';
import type { ChatMessage } from '@/services/ai/types/ai.types';

const ctx = (over: Partial<SuggestionContext> = {}): SuggestionContext => ({
  remainingCalories: 900,
  totalProtein: 20,
  targetProtein: 120,
  currentHour: 14,
  ...over,
});

const msg = (
  sender: 'user' | 'ria',
  text: string,
  extra: Partial<ChatMessage> = {}
): ChatMessage => ({
  id: `${sender}_${text}_${Math.random()}`,
  sender,
  text,
  timestamp: '2026-12-10T10:00:00.000Z',
  ...extra,
});

const labels = (list: { label: string }[]) => list.map(a => a.label);

describe('getContextualActions', () => {
  it('uses the starters before the user has said anything', () => {
    expect(getContextualActions([msg('ria', 'Hi')], ctx())).toBe(FALLBACK_ACTIONS);
  });

  it('follows a workout reply instead of defaulting to protein', () => {
    const result = getContextualActions(
      [msg('user', 'Build me a leg workout'), msg('ria', 'Here is a leg session with squats.')],
      ctx()
    );
    expect(result).toHaveLength(3);
    expect(result[0].id.startsWith('workout')).toBe(true);
    expect(labels(result).join(' ')).not.toMatch(/protein/i);
  });

  it('uses the reply card type as the topic', () => {
    const result = getContextualActions(
      [msg('user', 'hello'), msg('ria', 'Logged', { card: { type: 'water', data: {} } as never })],
      ctx()
    );
    expect(result[0].id.startsWith('water')).toBe(true);
  });

  it('does not return the same set for consecutive replies without a topic', () => {
    const first = [msg('user', 'ok'), msg('ria', 'Sure.')];
    const second = [...first, msg('user', 'thanks'), msg('ria', 'Anytime.')];
    const a = labels(getContextualActions(first, ctx()));
    const b = labels(getContextualActions(second, ctx()));
    expect(a).toHaveLength(3);
    expect(b).not.toEqual(a);
  });

  it('keeps the protein gap as one option, not the whole set', () => {
    const result = getContextualActions(
      [msg('user', 'ok'), msg('ria', 'Sure.')],
      ctx({ currentHour: 19 })
    );
    expect(labels(result).filter(l => /protein/i.test(l)).length).toBeLessThanOrEqual(1);
  });

  it('reflects the time of day', () => {
    const morning = labels(
      getContextualActions([msg('user', 'ok'), msg('ria', 'Sure.')], ctx({ currentHour: 8 }))
    );
    expect(morning).toContain('Plan my breakfast');
  });
});
