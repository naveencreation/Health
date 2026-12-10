import { recoveryForError } from '../errorRecovery';

describe('recoveryForError', () => {
  it('sends key problems to the key sheet', () => {
    expect(recoveryForError('NO_KEY_CONFIGURED')).toMatchObject({
      kind: 'addKey',
      label: 'Add API key',
    });
    expect(recoveryForError('INVALID_KEY')?.kind).toBe('addKey');
    expect(recoveryForError('QUOTA_EXCEEDED')?.kind).toBe('addKey');
  });

  it('offers a connection check that retries for network failures', () => {
    expect(recoveryForError('NETWORK_ERROR')).toMatchObject({
      kind: 'retry',
      label: 'Check connection',
    });
    expect(recoveryForError('TIMEOUT')?.kind).toBe('retry');
  });

  it('offers plain retry for transient failures', () => {
    for (const code of ['RATE_LIMIT', 'SERVER_ERROR', 'MODEL_UNAVAILABLE', 'UNKNOWN'] as const) {
      expect(recoveryForError(code)).toMatchObject({ kind: 'retry', label: 'Retry' });
    }
  });

  it('offers nothing when retrying cannot help', () => {
    expect(recoveryForError('DAILY_LIMIT_REACHED')).toBeNull();
    expect(recoveryForError('CLINICAL_SAFETY_INTERCEPT')).toBeNull();
    expect(recoveryForError(undefined)).toBeNull();
  });
});
