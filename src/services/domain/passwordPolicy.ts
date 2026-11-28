/** Password rules shared by sign-in, sign-up and the onboarding Save plan form. Pure: no React. */

export const NEW_PASSWORD_MIN_LENGTH = 8;
/** Save plan's sign-in mode: an existing account may predate the 8-character rule. */
export const EXISTING_PASSWORD_MIN_LENGTH = 6;

export interface NewPasswordCheck {
  hasMinLength: boolean;
  hasNumber: boolean;
  isValid: boolean;
}

/** The rules a password must meet when creating an account. */
export function checkNewPassword(password: string): NewPasswordCheck {
  const hasMinLength = password.length >= NEW_PASSWORD_MIN_LENGTH;
  const hasNumber = /\d/.test(password);
  return { hasMinLength, hasNumber, isValid: hasMinLength && hasNumber };
}

/** Whether a password for an existing account is long enough to submit. */
export function isExistingPasswordLongEnough(password: string): boolean {
  return password.length >= EXISTING_PASSWORD_MIN_LENGTH;
}

/** Sign-in only needs something typed; Firebase decides whether it is right. */
export function hasPasswordInput(password: string): boolean {
  return password.length > 0;
}

export const MISSING_CREDENTIALS_MESSAGE = 'Please enter both email and password.';
