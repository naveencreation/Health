/**
 * Pure helpers between Firebase Auth and the app's auth state. No React, no Firebase imports:
 * HealthContext hands in plain values, so these are unit-testable on their own.
 */
import type { AuthUser, DailyLog, UserGoals } from '@/types';
import { BIOMETRIC_DEFAULTS } from '@/constants/biometricDefaults';
import { emptyDailyLog } from '@/services/logs/logMutations';

/** The goals of a signed-out device (before onboarding writes a plan). */
export const DEFAULT_GOALS: UserGoals = {
  ...BIOMETRIC_DEFAULTS,
  name: 'User',
};

/** The parts of a Firebase user the app reads. */
export interface FirebaseUserLike {
  uid: string;
  email?: string | null;
  displayName?: string | null;
  isAnonymous?: boolean;
}

/**
 * The app's user for a Firebase user.
 * - An anonymous Firebase session is a local-only guest named `guestName` (default 'Friend').
 * - Otherwise the name is the display name, else the part of the email before '@', else 'User'.
 * - `fallbackEmail` is used when Firebase has no email yet (right after email sign-in).
 */
export function toAuthUser(
  fb: FirebaseUserLike,
  opts: { guestName?: string; fallbackEmail?: string } = {}
): AuthUser {
  if (fb.isAnonymous) {
    return { id: fb.uid, email: '', name: opts.guestName || 'Friend', isGuest: true };
  }
  const email = fb.email || opts.fallbackEmail || '';
  return {
    id: fb.uid,
    email,
    name: fb.displayName || email.split('@')[0] || 'User',
  };
}

/** A local-only guest (never synced to the cloud). */
export const toGuestUser = (id: string, name?: string): AuthUser => ({
  id,
  email: '',
  name: name || 'Friend',
  isGuest: true,
});

/** The local demo user. Ids starting with 'demo_' are never synced. */
export const DEMO_USER: AuthUser = {
  id: 'demo_user_1',
  email: 'akshay.rajput@example.com',
  name: 'Akshay Rajput',
  isGuest: true,
};

/** The Firebase error codes the app tells apart; anything else is 'unknown'. */
const KNOWN_AUTH_ERROR_CODES = [
  'auth/email-already-in-use',
  'auth/weak-password',
  'auth/invalid-email',
  'auth/operation-not-allowed',
  'auth/invalid-credential',
  'auth/wrong-password',
  'auth/user-not-found',
  'auth/too-many-requests',
  'auth/user-disabled',
  'auth/network-request-failed',
] as const;

export type AuthErrorCode = (typeof KNOWN_AUTH_ERROR_CODES)[number] | 'unknown';

export const toAuthErrorCode = (code: string | undefined): AuthErrorCode =>
  KNOWN_AUTH_ERROR_CODES.find(known => known === code) ?? 'unknown';

/** What register and login resolve to: the signed-in uid, or the message and code of the failure. */
export type AuthResult =
  { success: true; uid: string } | { success: false; error: string; code: AuthErrorCode };

export type AuthErrorContext = 'login' | 'register' | 'delete' | 'reset';

const NETWORK_MESSAGE = 'Network error. Please check your internet connection and try again.';

/** The message shown for a failed auth call. `message` is the SDK's own text, used as a fallback. */
export function mapAuthError(
  code: string | undefined,
  context: AuthErrorContext,
  message?: string
): string {
  if (context === 'login') {
    switch (code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'Invalid email or password';
      case 'auth/invalid-email':
        return 'Please enter a valid email address';
      case 'auth/too-many-requests':
        return 'Too many attempts. Please try again later.';
      case 'auth/user-disabled':
        return 'This account has been disabled. Please contact support.';
      case 'auth/network-request-failed':
        return NETWORK_MESSAGE;
      default:
        return message || 'Login failed. Please try again.';
    }
  }
  if (context === 'reset') {
    switch (code) {
      case 'auth/user-not-found':
        return 'No account found with this email address.';
      case 'auth/invalid-email':
        return 'Please enter a valid email address.';
      case 'auth/too-many-requests':
        return 'Too many reset attempts. Please wait a few minutes and try again.';
      case 'auth/network-request-failed':
        return NETWORK_MESSAGE;
      default:
        return message || 'Failed to send password reset email. Please try again.';
    }
  }
  if (context === 'register') {
    switch (code) {
      case 'auth/email-already-in-use':
        return 'This email is already registered. Please sign in.';
      case 'auth/weak-password':
        return 'Password must be at least 6 characters.';
      case 'auth/invalid-email':
        return 'Please enter a valid email address.';
      case 'auth/operation-not-allowed':
        return 'Email/password registration is not enabled. Please contact support.';
      case 'auth/network-request-failed':
        return NETWORK_MESSAGE;
      default:
        return message || 'Registration failed. Please try again.';
    }
  }
  if (code === 'auth/requires-recent-login') {
    return 'For your security, please sign out and sign back in before deleting your account.';
  }
  return message || 'Failed to delete account. Please try again.';
}

/** The message when re-checking the password before deleting an account fails. */
export const mapReauthError = (code: string | undefined): string =>
  code === 'auth/wrong-password' || code === 'auth/invalid-credential'
    ? 'Incorrect password.'
    : 'Could not verify your password. Check your connection and try again.';

/** What the store holds once nobody is signed in (after sign-out or account deletion). */
export interface SignedOutState {
  userGoals: UserGoals;
  dailyLogs: Record<string, DailyLog>;
  customFoods: never[];
  selectedDate: string;
}

export function resetToSignedOut(today: string): SignedOutState {
  return {
    userGoals: DEFAULT_GOALS,
    dailyLogs: { [today]: emptyDailyLog(today) },
    customFoods: [],
    selectedDate: today,
  };
}
