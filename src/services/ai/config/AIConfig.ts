/**
 * Model, token budgets, limits, timeouts and retry settings for Ria (BYOK Gemini calls).
 */

export const AI_CONFIG = {
  MODEL: 'gemini-3.5-flash-lite',
  BASE_URL: 'https://generativelanguage.googleapis.com/v1beta/models',

  // Token Budgets (Cap: 8,000 tokens for optimal latency & free-tier efficiency)
  TOKEN_BUDGET: {
    TOTAL_REQUEST_CAP: 8000,
    RESERVED_OUTPUT_CHAT: 1000,
    RESERVED_OUTPUT_VISION: 350,
    RESERVED_OUTPUT_MEAL_PHOTO: 900,
  },

  MEMORY: {
    SUMMARIZATION_THRESHOLD: 10, // Unsummarized messages that trigger a background summary
    SUMMARY_BATCH: 6, // Messages folded into the summary per background call
    SUMMARY_MAX_OUTPUT_TOKENS: 120,
    // Must equal the chat list-size cap in firestore.rules (isValidRecentChatDoc); a test checks it
    MAX_PERSISTED_MESSAGES: 30,
  },

  INPUT: {
    MIN_TEXT_LENGTH: 2,
    MAX_TEXT_LENGTH: 1500,
  },

  CARDS: {
    UNDO_WINDOW_MS: 10_000,
  },

  // Rate Limiting (Protects Google AI Studio free tier: 15 RPM / 1,500 RPD)
  RATE_LIMIT: {
    GOOGLE_FREE_DAILY_REQUESTS: 1500, // Google's ceiling, quoted in the quota error copy
    MIN_SEND_COOLDOWN_MS: 3000,
    MAX_REQUESTS_PER_MINUTE: 10, // Safety margin well below 15 RPM
    DAILY_QUOTA_SAFETY_LIMIT: 1200, // Local cap, below Google's ceiling
    DAILY_QUOTA_WARNING_THRESHOLD: 1000,
  },

  TIMEOUT: {
    CONNECTION_TIMEOUT_MS: 8000,
    TOTAL_REQUEST_TIMEOUT_MS: 25000,
  },

  RETRY: {
    MAX_ATTEMPTS: 2,
    BASE_DELAY_MS: 1000,
    MAX_DELAY_MS: 6000,
    JITTER_MIN_MS: 100,
    JITTER_MAX_MS: 400,
  },

  IMAGE: {
    MAX_DIMENSION: 1024,
    JPEG_QUALITY: 0.8,
    MAX_BASE64_BYTES: 2 * 1024 * 1024,
  },
} as const;
