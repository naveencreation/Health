import type { AIErrorType } from '@/services/ai/types/ai.types';

/** What the error bubble's button does: re-ask, open the Gemini key sheet, or nothing. */
export type RecoveryKind = 'retry' | 'addKey';

export type ErrorRecovery = {
  kind: RecoveryKind;
  label: string;
  /** Extra line under the message for causes the user fixes outside the app. */
  hint?: string;
};

const RETRY: ErrorRecovery = { kind: 'retry', label: 'Retry' };

/**
 * The recovery action for a failed reply, by typed error code. Null means nothing to offer
 * (a daily cap or a safety stop: retrying would not help).
 */
export function recoveryForError(code: AIErrorType | undefined): ErrorRecovery | null {
  switch (code) {
    case 'NO_KEY_CONFIGURED':
      return { kind: 'addKey', label: 'Add API key' };
    case 'INVALID_KEY':
    case 'EXPIRED_OR_REVOKED_KEY':
    case 'QUOTA_EXCEEDED':
      return { kind: 'addKey', label: 'Update API key' };
    case 'NETWORK_ERROR':
    case 'TIMEOUT':
      return { kind: 'retry', label: 'Check connection', hint: 'Then tap to try again.' };
    case 'RATE_LIMIT':
    case 'MODEL_UNAVAILABLE':
    case 'SERVER_ERROR':
    case 'STREAM_INTERRUPTED':
    case 'APP_BACKGROUNDED':
    case 'MALFORMED_RESPONSE':
    case 'OUTPUT_LIMIT_REACHED':
    case 'UNKNOWN':
      return RETRY;
    default:
      return null;
  }
}
