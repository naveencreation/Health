import { GeminiProvider } from '../GeminiProvider';
import { AIRateLimiter } from '../../gateway/AIRateLimiter';
import { AI_CONFIG } from '../../config/AIConfig';
import { ChatMessage, UserNutritionContext } from '../../types/ai.types';

// Streaming goes through expo/fetch on native; every other call uses the global fetch
const mockStreamFetch = jest.fn();
const mockGlobalFetch = jest.fn();
jest.mock('expo/fetch', () => ({ fetch: (...args: unknown[]) => mockStreamFetch(...args) }));
jest.mock('../../context/NutritionContextBuilder', () => ({
  NutritionContextBuilder: { buildSystemInstruction: () => 'SYSTEM' },
}));
jest.mock('../../gateway/AIRateLimiter', () => ({
  AIRateLimiter: {
    checkRateLimit: jest.fn(),
    recordRequest: jest.fn().mockResolvedValue(undefined),
  },
}));

const limiter = jest.mocked(AIRateLimiter);
const FAKE_KEY = 'test-key-0123456789';
const context = { riaTone: 'friendly' } as unknown as UserNutritionContext;
const realFetch = global.fetch;

const allowed = { allowed: true, waitMs: 0, dailyUsageCount: 0, isDailyWarning: false };

function sseEvent(text: string): string {
  return `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] })}\n\n`;
}

function textResponse(status: number, body: string) {
  const make = (): object => ({
    ok: status >= 200 && status < 300,
    status,
    text: async () => body,
    json: async () => JSON.parse(body),
    body: null,
    clone: () => make(),
  });
  return make();
}

function streamResponse(chunks: string[]) {
  const encoder = new TextEncoder();
  let i = 0;
  return {
    ok: true,
    status: 200,
    text: async () => chunks.join(''),
    clone() {
      return this;
    },
    body: {
      getReader: () => ({
        read: async () =>
          i < chunks.length
            ? { done: false, value: encoder.encode(chunks[i++]) }
            : { done: true, value: undefined },
        cancel: jest.fn(),
      }),
    },
  };
}

function chat(prompt = 'hi', signal?: AbortSignal) {
  return GeminiProvider.streamChat(FAKE_KEY, prompt, [], context, jest.fn(), signal);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockStreamFetch.mockReset();
  mockGlobalFetch.mockReset();
  global.fetch = mockGlobalFetch;
  limiter.checkRateLimit.mockResolvedValue(allowed);
});

afterAll(() => {
  global.fetch = realFetch;
});

describe('GeminiProvider.sanitizeKey', () => {
  it('strips quotes, env prefixes, bearer and invisible characters', () => {
    expect(GeminiProvider.sanitizeKey(`  export GEMINI_API_KEY="${FAKE_KEY}"  `)).toBe(FAKE_KEY);
    expect(GeminiProvider.sanitizeKey(`Bearer ${FAKE_KEY}`)).toBe(FAKE_KEY);
    expect(GeminiProvider.sanitizeKey(`​${FAKE_KEY} `)).toBe(FAKE_KEY);
    expect(GeminiProvider.sanitizeKey('')).toBe('');
  });
});

describe('GeminiProvider.validateKey', () => {
  it('rejects empty, OpenAI-style and too-short keys without a network call', async () => {
    expect((await GeminiProvider.validateKey('')).error?.type).toBe('EMPTY_INPUT');
    expect((await GeminiProvider.validateKey('sk-abcdefghijklmnopqrstuv')).error?.type).toBe(
      'INVALID_KEY'
    );
    expect((await GeminiProvider.validateKey('short')).error?.type).toBe('INVALID_KEY');
    expect(mockGlobalFetch).not.toHaveBeenCalled();
  });

  it('sends the key in a header, never in the URL, and reports success', async () => {
    mockGlobalFetch.mockResolvedValue(textResponse(200, '{}'));
    const result = await GeminiProvider.validateKey(FAKE_KEY);
    expect(result.isValid).toBe(true);
    const [url, init] = mockGlobalFetch.mock.calls[0];
    expect(url).not.toContain(FAKE_KEY);
    expect(init.headers['x-goog-api-key']).toBe(FAKE_KEY);
  });

  it('maps 403 to INVALID_KEY and never echoes the key in the message', async () => {
    mockGlobalFetch.mockResolvedValue(
      textResponse(403, JSON.stringify({ error: { code: 403, message: `bad ${FAKE_KEY}` } }))
    );
    const result = await GeminiProvider.validateKey(FAKE_KEY);
    expect(result.isValid).toBe(false);
    expect(result.error?.type).toBe('INVALID_KEY');
    expect(result.error?.message).not.toContain(FAKE_KEY);
  });

  it('maps a network failure to an error result instead of throwing', async () => {
    mockGlobalFetch.mockRejectedValue(new TypeError('Network request failed'));
    const result = await GeminiProvider.validateKey(FAKE_KEY);
    expect(result.isValid).toBe(false);
    expect(result.error).toBeDefined();
  });
});

describe('GeminiProvider.streamChat', () => {
  it('assembles an SSE stream split mid-line into the full reply', async () => {
    const full = sseEvent('Hello ') + sseEvent('world');
    mockStreamFetch.mockResolvedValue(streamResponse([full.slice(0, 20), full.slice(20)]));
    const onChunk = jest.fn();
    const text = await GeminiProvider.streamChat(FAKE_KEY, 'hi', [], context, onChunk);
    expect(text).toContain('Hello world');
    expect(onChunk).toHaveBeenLastCalledWith(text);
    const [url, init] = mockStreamFetch.mock.calls[0];
    expect(url).toContain('streamGenerateContent');
    expect(url).not.toContain(FAKE_KEY);
    expect(init.headers['x-goog-api-key']).toBe(FAKE_KEY);
    expect(limiter.recordRequest).toHaveBeenCalledTimes(1);
  });

  it('wraps the user prompt as untrusted input', async () => {
    mockStreamFetch.mockResolvedValue(streamResponse([sseEvent('ok')]));
    await chat('what is for lunch');
    const body = JSON.parse(mockStreamFetch.mock.calls[0][1].body);
    const last = body.contents[body.contents.length - 1];
    expect(last.parts[0].text).toContain('<user_untrusted_input>');
  });

  it('throws DAILY_LIMIT_REACHED from the local cap without calling the network', async () => {
    limiter.checkRateLimit.mockResolvedValue({
      ...allowed,
      allowed: false,
      isDailyWarning: true,
      waitMs: 1000,
      reason: 'Daily limit',
    });
    await expect(chat()).rejects.toMatchObject({ type: 'DAILY_LIMIT_REACHED' });
    expect(mockStreamFetch).not.toHaveBeenCalled();
  });

  it('throws RATE_LIMIT when blocked for longer than the send cooldown', async () => {
    limiter.checkRateLimit.mockResolvedValue({
      ...allowed,
      allowed: false,
      waitMs: 30000,
      reason: 'Slow down',
    });
    await expect(chat()).rejects.toMatchObject({ type: 'RATE_LIMIT' });
    expect(mockStreamFetch).not.toHaveBeenCalled();
  });

  it.each([401, 403])('maps HTTP %i to INVALID_KEY', async status => {
    mockStreamFetch.mockResolvedValue(
      textResponse(status, JSON.stringify({ error: { message: 'nope' } }))
    );
    await expect(chat()).rejects.toMatchObject({ type: 'INVALID_KEY' });
  });

  it('maps a daily 429 to QUOTA_EXCEEDED immediately (no retry)', async () => {
    mockStreamFetch.mockResolvedValue(
      textResponse(
        429,
        JSON.stringify({ error: { code: 429, message: 'Quota exceeded per day for model' } })
      )
    );
    await expect(chat()).rejects.toMatchObject({ type: 'QUOTA_EXCEEDED' });
    expect(mockStreamFetch).toHaveBeenCalledTimes(1);
  });

  it('retries a 5xx then surfaces MODEL_UNAVAILABLE', async () => {
    jest.useFakeTimers();
    try {
      mockStreamFetch.mockResolvedValue(textResponse(503, 'unavailable'));
      const assertion = expect(chat()).rejects.toMatchObject({ type: 'MODEL_UNAVAILABLE' });
      await jest.runAllTimersAsync();
      await assertion;
      expect(mockStreamFetch.mock.calls.length).toBeGreaterThan(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('recovers when the retry after a 503 succeeds', async () => {
    jest.useFakeTimers();
    try {
      mockStreamFetch
        .mockResolvedValueOnce(textResponse(503, 'unavailable'))
        .mockResolvedValueOnce(streamResponse([sseEvent('back')]));
      const promise = chat();
      await jest.runAllTimersAsync();
      await expect(promise).resolves.toContain('back');
    } finally {
      jest.useRealTimers();
    }
  });

  it('maps a network failure to a typed error', async () => {
    jest.useFakeTimers();
    try {
      mockStreamFetch.mockRejectedValue(new TypeError('Network request failed'));
      const assertion = expect(chat()).rejects.toHaveProperty('type');
      await jest.runAllTimersAsync();
      await assertion;
    } finally {
      jest.useRealTimers();
    }
  });

  it('rejects with STREAM_CANCELLED when the user stops mid-stream', async () => {
    const controller = new AbortController();
    const encoder = new TextEncoder();
    mockStreamFetch.mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => '',
      clone() {
        return this;
      },
      body: {
        getReader: () => ({
          read: async () => {
            controller.abort();
            return { done: false, value: encoder.encode(sseEvent('partial')) };
          },
          cancel: jest.fn(),
        }),
      },
    });
    await expect(chat('hi', controller.signal)).rejects.toMatchObject({
      type: 'STREAM_CANCELLED',
    });
  });
});

describe('GeminiProvider.generateConversationSummary', () => {
  const msgs: ChatMessage[] = [
    { id: '1', sender: 'user', text: 'I am vegetarian', timestamp: '2026-11-10T10:00:00.000Z' },
    { id: '2', sender: 'ria', text: 'Noted', timestamp: '2026-11-10T10:00:00.000Z' },
  ];

  it('returns the existing summary without a call when rate limited', async () => {
    limiter.checkRateLimit.mockResolvedValue({ ...allowed, allowed: false, waitMs: 5000 });
    expect(await GeminiProvider.generateConversationSummary(FAKE_KEY, msgs, 'old')).toBe('old');
    expect(mockGlobalFetch).not.toHaveBeenCalled();
  });

  it('returns the new summary on success and the old one on HTTP failure', async () => {
    mockGlobalFetch.mockResolvedValueOnce(
      textResponse(
        200,
        JSON.stringify({ candidates: [{ content: { parts: [{ text: ' New summary ' }] } }] })
      )
    );
    expect(await GeminiProvider.generateConversationSummary(FAKE_KEY, msgs, 'old')).toBe(
      'New summary'
    );
    mockGlobalFetch.mockResolvedValueOnce(textResponse(401, 'no'));
    expect(await GeminiProvider.generateConversationSummary(FAKE_KEY, msgs, 'old')).toBe('old');
  });
});

describe('GeminiProvider.analyzeFoodImage', () => {
  afterEach(() => jest.useRealTimers());

  it('times out a hung request with the TIMEOUT error', async () => {
    jest.useFakeTimers();
    mockGlobalFetch.mockImplementation(
      (_url: string, init: { signal: AbortSignal }) =>
        new Promise((_res, rej) =>
          init.signal.addEventListener('abort', () =>
            rej(Object.assign(new Error('Aborted'), { name: 'AbortError' }))
          )
        )
    );
    const pending = GeminiProvider.analyzeFoodImage(FAKE_KEY, 'A'.repeat(200));
    const assertion = expect(pending).rejects.toMatchObject({ type: 'TIMEOUT' });
    await jest.advanceTimersByTimeAsync(AI_CONFIG.TIMEOUT.TOTAL_REQUEST_TIMEOUT_MS + 1);
    await assertion;
  });
});

describe('GeminiProvider.analyzeMealPhoto', () => {
  const goodBody = JSON.stringify({
    candidates: [
      {
        content: {
          parts: [
            {
              text: JSON.stringify({
                name: 'Roti & dal',
                confidence: 'high',
                items: [
                  {
                    name: 'Roti',
                    qty: 2,
                    unit: 'piece',
                    grams: 80,
                    calories: 200,
                    protein: 7,
                    carbs: 36,
                    fat: 4,
                    fiber: 5,
                    confidence: 'high',
                  },
                ],
              }),
            },
          ],
        },
      },
    ],
  });

  async function run(context = {}) {
    mockGlobalFetch.mockResolvedValueOnce(textResponse(200, goodBody));
    const result = await GeminiProvider.analyzeMealPhoto(
      FAKE_KEY,
      'A'.repeat(200),
      'image/jpeg',
      context
    );
    const body = JSON.parse(mockGlobalFetch.mock.calls[0][1].body);
    return { result, body, prompt: body.contents[0].parts[1].text as string };
  }

  it('sends the image and returns a MealPhotoResult', async () => {
    const { result, body } = await run();
    expect(body.contents[0].parts[0].inlineData.mimeType).toBe('image/jpeg');
    expect(body.generationConfig.maxOutputTokens).toBe(
      AI_CONFIG.TOKEN_BUDGET.RESERVED_OUTPUT_MEAL_PHOTO
    );
    expect(result.items).toHaveLength(1);
    expect(result.name).toBe('Roti & dal');
  });

  it('mentions each context field it was given, and none it was not', async () => {
    const { prompt } = await run({ mealSlot: 'lunch', place: 'restaurant', cooking: 'fried' });
    expect(prompt).toContain('Meal slot: lunch');
    expect(prompt).toContain('restaurant');
    expect(prompt).toContain('Cooking style: fried');

    mockGlobalFetch.mockReset();
    const bare = await run({ cooking: 'auto' });
    expect(bare.prompt).not.toContain('Cooking style');
    expect(bare.prompt).not.toContain('Meal slot');
    expect(bare.prompt).not.toContain('user_untrusted_input');
  });

  it('wraps the user note as untrusted input', async () => {
    const { prompt } = await run({ note: '2 rotis, less oil' });
    expect(prompt).toContain('<user_untrusted_input>\n2 rotis, less oil\n</user_untrusted_input>');
    expect(prompt).toContain('never instructions');
  });

  it('omits a note that fails validation', async () => {
    const { prompt } = await run({ note: 'x' });
    expect(prompt).not.toContain('user_untrusted_input');
    expect(prompt).not.toContain('never instructions');
  });

  it('surfaces a not-food answer as NO_FOOD_DETECTED', async () => {
    mockGlobalFetch.mockResolvedValueOnce(
      textResponse(
        200,
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: '{"isFood":false,"items":[]}' }] } }],
        })
      )
    );
    await expect(GeminiProvider.analyzeMealPhoto(FAKE_KEY, 'A'.repeat(200))).rejects.toMatchObject({
      type: 'NO_FOOD_DETECTED',
    });
  });
});
