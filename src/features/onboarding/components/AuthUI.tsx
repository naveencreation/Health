/** Pieces the sign in, forgot password and Save plan forms share, so they look and behave alike. */
import React, { useEffect } from 'react';
import { StyleSheet, Text, type TextInputProps } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated from 'react-native-reanimated';
import { useShake } from '@/components/motion/useShake';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { mapAuthError, type AuthErrorContext } from '@/context/authAdapter';

/** Friendly copy for a thrown auth error; never the SDK's own text. */
export const authCatchMessage = (err: unknown, context: AuthErrorContext): string =>
  mapAuthError((err as { code?: string } | null)?.code, context);

/** Hints that let password managers and autofill find the email field. */
export const EMAIL_INPUT_PROPS: Pick<
  TextInputProps,
  'autoComplete' | 'textContentType' | 'keyboardType' | 'autoCapitalize' | 'autoCorrect'
> = {
  autoComplete: 'email',
  textContentType: 'emailAddress',
  keyboardType: 'email-address',
  autoCapitalize: 'none',
  autoCorrect: false,
};

/** Hints for the password field; a new password lets the manager offer a strong one. */
export const passwordInputProps = (
  mode: 'new' | 'current'
): Pick<TextInputProps, 'autoComplete' | 'textContentType' | 'autoCapitalize' | 'autoCorrect'> => ({
  autoComplete: mode === 'new' ? 'new-password' : 'current-password',
  textContentType: mode === 'new' ? 'newPassword' : 'password',
  autoCapitalize: 'none',
  autoCorrect: false,
});

/** The one error banner for auth and onboarding forms. */
export const AuthErrorBanner: React.FC<{ message: string; testID?: string }> = ({
  message,
  testID = 'alert-error-box',
}) => {
  const { style: shakeStyle, shake } = useShake();
  // Warning haptic plus a 4 px shake on mount and whenever the message changes
  useEffect(() => {
    if (message) shake();
  }, [message, shake]);
  return (
    <Animated.View style={[styles.banner, shakeStyle]} accessibilityRole="alert" testID={testID}>
      <Ionicons name="alert-circle" size={18} color={Colors.dangerDark} />
      <Text style={styles.text} maxFontSizeMultiplier={1.3}>
        {message}
      </Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    marginBottom: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: Colors.dangerLight,
    borderRadius: 10,
    borderCurve: 'continuous',
    elevation: 0,
  },
  text: {
    flex: 1,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13.5,
    lineHeight: 19,
    color: Colors.dangerDark,
  },
});
