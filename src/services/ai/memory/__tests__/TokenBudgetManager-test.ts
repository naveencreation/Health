import { TokenBudgetManager } from '../TokenBudgetManager';
import { ChatMessage } from '../../types/ai.types';

function message(id: string, text: string, isError = false): ChatMessage {
  return { id, sender: 'user', text, timestamp: '2026-09-23T00:00:00Z', isError };
}

describe('TokenBudgetManager.fitWithinBudget', () => {
  test('fits a small history without trimming', () => {
    const result = TokenBudgetManager.fitWithinBudget(
      'system',
      '',
      [message('1', 'hello')],
      'input'
    );
    expect(result).toHaveLength(1);
  });

  test('filters out error messages before trimming', () => {
    const result = TokenBudgetManager.fitWithinBudget(
      'system',
      '',
      [message('1', 'ignored', true), message('2', 'kept')],
      'input'
    );
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('2');
  });

  test('trims oldest messages when history exceeds the budget', () => {
    const history = Array.from({ length: 50 }, (_, i) => message(`${i}`, 'x'.repeat(1000)));
    const result = TokenBudgetManager.fitWithinBudget('system', '', history, 'input');

    expect(result.length).toBeLessThan(50);
    // Oldest messages were shifted off the front.
    expect(result[0].id).not.toBe('0');
  });
});
