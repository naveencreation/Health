import {
  DEMO_USER,
  mapAuthError,
  mapReauthError,
  resetToSignedOut,
  toAuthUser,
  toGuestUser,
} from '../authAdapter';

describe('toAuthUser', () => {
  test('uses the display name, then the email prefix, then "User"', () => {
    expect(toAuthUser({ uid: 'u1', email: 'a@b.com', displayName: 'Asha' })).toEqual({
      id: 'u1',
      email: 'a@b.com',
      name: 'Asha',
    });
    expect(toAuthUser({ uid: 'u1', email: 'asha@b.com' }).name).toBe('asha');
    expect(toAuthUser({ uid: 'u1' }).name).toBe('User');
  });

  test('falls back to the typed email right after sign-in', () => {
    expect(toAuthUser({ uid: 'u1', email: null }, { fallbackEmail: 'x@y.com' })).toMatchObject({
      email: 'x@y.com',
      name: 'x',
    });
  });

  test('an anonymous Firebase user is a local-only guest', () => {
    expect(toAuthUser({ uid: 'g', isAnonymous: true }, { guestName: 'Sam' })).toEqual({
      id: 'g',
      email: '',
      name: 'Sam',
      isGuest: true,
    });
    expect(toAuthUser({ uid: 'g', isAnonymous: true }).name).toBe('Friend');
  });

  test('guest and demo users never look like real accounts', () => {
    expect(toGuestUser('guest_1').isGuest).toBe(true);
    expect(DEMO_USER.id.startsWith('demo_')).toBe(true);
    expect(DEMO_USER.isGuest).toBe(true);
  });
});

describe('mapAuthError', () => {
  test('login messages', () => {
    expect(mapAuthError('auth/wrong-password', 'login')).toBe('Invalid email or password');
    expect(mapAuthError('auth/user-not-found', 'login')).toBe('Invalid email or password');
    expect(mapAuthError('auth/invalid-email', 'login')).toBe('Please enter a valid email address');
    expect(mapAuthError('auth/too-many-requests', 'login')).toBe(
      'Too many attempts. Please try again later.'
    );
    expect(mapAuthError('auth/network-request-failed', 'login')).toMatch(/^Network error/);
    expect(mapAuthError('auth/other', 'login', 'raw sdk text')).toBe('raw sdk text');
    expect(mapAuthError('auth/other', 'login')).toBe('Login failed. Please try again.');
  });

  test('register messages', () => {
    expect(mapAuthError('auth/email-already-in-use', 'register')).toBe(
      'This email is already registered. Please sign in.'
    );
    expect(mapAuthError('auth/weak-password', 'register')).toBe(
      'Password must be at least 6 characters.'
    );
    expect(mapAuthError('auth/invalid-email', 'register')).toBe(
      'Please enter a valid email address.'
    );
    expect(mapAuthError(undefined, 'register')).toBe('Registration failed. Please try again.');
  });

  test('delete and re-auth messages', () => {
    expect(mapAuthError('auth/requires-recent-login', 'delete', 'ignored')).toMatch(/sign out/);
    expect(mapAuthError('auth/x', 'delete')).toBe('Failed to delete account. Please try again.');
    expect(mapReauthError('auth/wrong-password')).toBe('Incorrect password.');
    expect(mapReauthError('auth/invalid-credential')).toBe('Incorrect password.');
    expect(mapReauthError('auth/network-request-failed')).toMatch(/^Could not verify/);
  });
});

describe('resetToSignedOut', () => {
  test('describes an empty signed-out store for today', () => {
    const s = resetToSignedOut('2026-06-10');
    expect(s.selectedDate).toBe('2026-06-10');
    expect(Object.keys(s.dailyLogs)).toEqual(['2026-06-10']);
    expect(s.dailyLogs['2026-06-10'].meals).toEqual([]);
    expect(s.customFoods).toEqual([]);
    expect(s.userGoals.name).toBe('User');
  });
});
