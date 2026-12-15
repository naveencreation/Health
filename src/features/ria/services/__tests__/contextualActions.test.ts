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

  describe('variety', () => {
    const card = (type: string, data: object = {}) => ({ card: { type, data } as never });

    it('follows a meal-ideas card, not a word the reply mentions in passing', () => {
      const result = getContextualActions(
        [
          msg('user', 'What should I eat for breakfast?'),
          msg(
            'ria',
            'A few ideas. If you get hungry later, a snack works too.',
            card('suggestion')
          ),
        ],
        ctx({ currentHour: 8 })
      );
      expect(result[0].id.startsWith('meal_ideas')).toBe(true);
      expect(labels(result)).not.toContain('Show a protein snack');
    });

    it('follows a logged meal with what comes next, even when the reply mentions exercise', () => {
      const result = getContextualActions(
        [
          msg('user', 'I had 2 dosa'),
          msg(
            'ria',
            'Logged. That keeps you fuelled for your exercise.',
            card('meal', { state: 'logged' })
          ),
        ],
        ctx()
      );
      expect(result[0].id.startsWith('meal_logged')).toBe(true);
      expect(labels(result)).not.toContain('Fuel this workout');
    });

    it('weighs the user question over words in the reply', () => {
      const result = getContextualActions(
        [
          msg('user', 'What can I have for dinner?'),
          msg('ria', 'Dal, roti and salad. It also helps your protein.'),
        ],
        ctx({ currentHour: 19 })
      );
      expect(result[0].id.startsWith('meal_ideas')).toBe(true);
    });

    it('never offers a follow-up the user already asked', () => {
      const result = getContextualActions(
        [
          msg('user', 'Build me a workout'),
          msg('ria', 'Here you go.', card('workout')),
          msg('user', 'What should I eat before and after this workout?'),
          msg('ria', 'A banana before.', card('workout')),
        ],
        ctx()
      );
      expect(labels(result)).not.toContain('Fuel this workout');
    });

    it('does not open consecutive replies on the same topic with the same chip', () => {
      const first = [msg('user', 'Build me a workout'), msg('ria', 'Here.', card('workout'))];
      const second = [...first, msg('user', 'thanks'), msg('ria', 'Another.', card('workout'))];
      const a = getContextualActions(first, ctx());
      const b = getContextualActions(second, ctx());
      expect(b[0].label).not.toBe(a[0].label);
    });

    it('offers logging the first meal when nothing is logged yet', () => {
      const result = getContextualActions(
        [msg('user', 'ok'), msg('ria', 'Sure.')],
        ctx({ mealsLoggedToday: 0, currentHour: 8 })
      );
      expect(labels(result)).toContain('Log my first meal');
    });

    it('drops the fixed biryani and water filler from the day chips', () => {
      const result = getContextualActions([msg('user', 'ok'), msg('ria', 'Sure.')], ctx());
      expect(labels(result)).not.toContain('Fit biryani into today');
      expect(labels(result)).not.toContain('Check my water goal');
    });
  });
});
