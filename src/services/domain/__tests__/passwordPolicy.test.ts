import {
  checkNewPassword,
  hasPasswordInput,
  isExistingPasswordLongEnough,
} from '../passwordPolicy';

describe('passwordPolicy', () => {
  it('needs 8 characters and a number for a new password', () => {
    expect(checkNewPassword('abcdefg1')).toEqual({
      hasMinLength: true,
      hasNumber: true,
      isValid: true,
    });
    expect(checkNewPassword('abcdefgh')).toMatchObject({ hasNumber: false, isValid: false });
    expect(checkNewPassword('abc12')).toMatchObject({ hasMinLength: false, isValid: false });
  });

  it('accepts 6 characters for an existing account', () => {
    expect(isExistingPasswordLongEnough('12345')).toBe(false);
    expect(isExistingPasswordLongEnough('123456')).toBe(true);
  });

  it('sign-in only needs some input', () => {
    expect(hasPasswordInput('')).toBe(false);
    expect(hasPasswordInput('x')).toBe(true);
  });
});
