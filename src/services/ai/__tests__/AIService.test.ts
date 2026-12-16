import { AIService } from '../AIService';
import { SecureKeyStorage } from '../storage/SecureKeyStorage';
import { GeminiProvider } from '../providers/GeminiProvider';
import { ConversationMemoryManager } from '../memory/ConversationMemoryManager';
import { FastLoopMemoryExtractor } from '../memory/FastLoopMemoryExtractor';
import { ChatMessage, UserNutritionContext } from '../types/ai.types';

jest.mock('../storage/SecureKeyStorage');
jest.mock('../providers/GeminiProvider');
jest.mock('../memory/ConversationMemoryManager');
jest.mock('../memory/FastLoopMemoryExtractor');

const keys = jest.mocked(SecureKeyStorage);
const gemini = jest.mocked(GeminiProvider);
const memory = jest.mocked(ConversationMemoryManager);
const facts = jest.mocked(FastLoopMemoryExtractor);

const FAKE_KEY = 'test-key-0123456789';
const context = {} as unknown as UserNutritionContext;

function history(n: number): ChatMessage[] {
  return Array.from({ length: n }, (_, i) => ({
    id: String(i),
    sender: i % 2 === 0 ? ('user' as const) : ('ria' as const),
    text: `m${i}`,
    timestamp: '2026-11-10T10:00:00.000Z',
  }));
}

beforeEach(() => {
  jest.resetAllMocks();
  gemini.sanitizeKey.mockImplementation(k => k.trim());
  facts.loadFacts.mockResolvedValue({});
  facts.extractFactsFromText.mockReturnValue({ updatedFacts: {}, newlyDiscovered: [] });
  facts.saveFacts.mockResolvedValue(undefined);
  memory.loadSummary.mockResolvedValue(null);
  gemini.streamChat.mockResolvedValue('reply');
});

describe('AIService key handling', () => {
  it('saves the sanitized key only when validation succeeds', async () => {
    gemini.validateKey.mockResolvedValue({ isValid: true });
    await AIService.validateAndSaveKey(`  ${FAKE_KEY} `);
    expect(gemini.validateKey).toHaveBeenCalledWith(FAKE_KEY);
    expect(keys.saveApiKey).toHaveBeenCalledWith(FAKE_KEY);
  });

  it('does not save a key that fails validation', async () => {
    gemini.validateKey.mockResolvedValue({
      isValid: false,
      error: { type: 'INVALID_KEY', message: 'bad', retryable: false },
    } as never);
    const result = await AIService.validateAndSaveKey(FAKE_KEY);
    expect(result.isValid).toBe(false);
    expect(keys.saveApiKey).not.toHaveBeenCalled();
  });

  it('testStoredKey reports NO_KEY_CONFIGURED when nothing is stored', async () => {
    keys.getApiKey.mockResolvedValue(null);
    const result = await AIService.testStoredKey();
    expect(result.isValid).toBe(false);
    expect(result.error?.type).toBe('NO_KEY_CONFIGURED');
    expect(gemini.validateKey).not.toHaveBeenCalled();
  });

  it('testStoredKey re-validates the stored key without saving it', async () => {
    keys.getApiKey.mockResolvedValue(FAKE_KEY);
    gemini.validateKey.mockResolvedValue({ isValid: true });
    expect((await AIService.testStoredKey()).isValid).toBe(true);
    expect(gemini.validateKey).toHaveBeenCalledWith(FAKE_KEY);
    expect(keys.saveApiKey).not.toHaveBeenCalled();
  });

  it('testStoredKey passes a failing result through', async () => {
    keys.getApiKey.mockResolvedValue(FAKE_KEY);
    gemini.validateKey.mockResolvedValue({
      isValid: false,
      error: { type: 'INVALID_KEY', message: 'bad', retryable: false },
    } as never);
    expect((await AIService.testStoredKey()).error?.type).toBe('INVALID_KEY');
  });

  it('disconnectKey removes the stored key', async () => {
    await AIService.disconnectKey();
    expect(keys.removeApiKey).toHaveBeenCalled();
  });
});

describe('AIService.streamChat', () => {
  it('throws NO_KEY_CONFIGURED without calling the provider', async () => {
    keys.getApiKey.mockResolvedValue(null);
    await expect(AIService.streamChat('hi', [], context, jest.fn())).rejects.toMatchObject({
      type: 'NO_KEY_CONFIGURED',
    });
    expect(gemini.streamChat).not.toHaveBeenCalled();
  });

  it('streams with the stored key and returns the reply', async () => {
    keys.getApiKey.mockResolvedValue(FAKE_KEY);
    const onChunk = jest.fn();
    const signal = new AbortController().signal;
    const out = await AIService.streamChat('hi', [], context, onChunk, signal, 'u1');
    expect(out).toBe('reply');
    expect(gemini.streamChat.mock.calls[0][0]).toBe(FAKE_KEY);
    expect(gemini.streamChat.mock.calls[0][5]).toBe(signal);
  });

  it('saves newly discovered user facts', async () => {
    keys.getApiKey.mockResolvedValue(FAKE_KEY);
    const updatedFacts = { dietaryPattern: 'vegan' as const };
    facts.extractFactsFromText.mockReturnValue({
      updatedFacts,
      newlyDiscovered: ['dietaryPattern'],
    });
    await AIService.streamChat('I am vegan', [], context, jest.fn(), undefined, 'u1');
    expect(facts.saveFacts).toHaveBeenCalledWith(updatedFacts, 'u1');
  });

  it('sends only turns after the summarized index when a summary exists', async () => {
    keys.getApiKey.mockResolvedValue(FAKE_KEY);
    memory.loadSummary.mockResolvedValue({
      text: 'summary',
      lastSummarizedIndex: 4,
      updatedAt: '',
    });
    await AIService.streamChat('hi', history(6), context, jest.fn());
    const sent = gemini.streamChat.mock.calls[0][2];
    expect(sent.map(m => m.id)).toEqual(['4', '5']);
    expect(gemini.streamChat.mock.calls[0][6]).toBe('summary');
  });

  it('does not summarize a short history', async () => {
    keys.getApiKey.mockResolvedValue(FAKE_KEY);
    await AIService.streamChat('hi', history(4), context, jest.fn());
    expect(gemini.generateConversationSummary).not.toHaveBeenCalled();
  });

  it('summarizes in the background once enough turns pile up and stores the result', async () => {
    keys.getApiKey.mockResolvedValue(FAKE_KEY);
    gemini.generateConversationSummary.mockResolvedValue('fresh summary');
    await AIService.streamChat('hi', history(12), context, jest.fn(), undefined, 'u1');
    await new Promise(res => setImmediate(res));
    expect(gemini.generateConversationSummary).toHaveBeenCalled();
    expect(memory.saveSummary).toHaveBeenCalledWith(
      expect.objectContaining({ text: 'fresh summary' }),
      'u1'
    );
  });

  it('does not store a summary that came back unchanged (call skipped or failed)', async () => {
    keys.getApiKey.mockResolvedValue(FAKE_KEY);
    gemini.generateConversationSummary.mockResolvedValue('');
    await AIService.streamChat('hi', history(12), context, jest.fn());
    await new Promise(res => setImmediate(res));
    expect(memory.saveSummary).not.toHaveBeenCalled();
  });

  it('propagates provider errors (including a user stop) to the caller', async () => {
    keys.getApiKey.mockResolvedValue(FAKE_KEY);
    gemini.streamChat.mockRejectedValue({ type: 'STREAM_CANCELLED' });
    await expect(AIService.streamChat('hi', [], context, jest.fn())).rejects.toMatchObject({
      type: 'STREAM_CANCELLED',
    });
  });
});

describe('AIService.analyzeFoodImage', () => {
  it('requires a key', async () => {
    keys.getApiKey.mockResolvedValue(null);
    await expect(AIService.analyzeFoodImage('abc')).rejects.toMatchObject({
      type: 'NO_KEY_CONFIGURED',
    });
  });

  it('delegates with the stored key and a default mime type', async () => {
    keys.getApiKey.mockResolvedValue(FAKE_KEY);
    await AIService.analyzeFoodImage('abc');
    expect(gemini.analyzeFoodImage).toHaveBeenCalledWith(FAKE_KEY, 'abc', 'image/jpeg');
  });
});

describe('AIService.analyzeMealPhoto', () => {
  it('requires a key', async () => {
    keys.getApiKey.mockResolvedValue(null);
    await expect(AIService.analyzeMealPhoto('abc')).rejects.toMatchObject({
      type: 'NO_KEY_CONFIGURED',
    });
    expect(gemini.analyzeMealPhoto).not.toHaveBeenCalled();
  });

  it('delegates with the stored key, mime type and context', async () => {
    keys.getApiKey.mockResolvedValue(FAKE_KEY);
    await AIService.analyzeMealPhoto('abc', 'image/png', { place: 'homemade' });
    expect(gemini.analyzeMealPhoto).toHaveBeenCalledWith(FAKE_KEY, 'abc', 'image/png', {
      place: 'homemade',
    });
  });
});
