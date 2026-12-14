import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  KeyboardAvoidingView as NativeKeyboardAvoidingView,
  Platform,
} from 'react-native';
import { KeyboardAvoidingView as ControlledKeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { useAuth } from '@/context';
import { BouncingDotsLoader } from '@/components/common/BouncingDotsLoader';
import { fireHaptic } from '@/components/motion';
import { OnboardingHeader } from '@/features/onboarding/components/OnboardingHeader';
import {
  AuthErrorBanner,
  EMAIL_INPUT_PROPS,
  authCatchMessage,
} from '@/features/onboarding/components/AuthUI';

// Keyboard-controller moves the content with the keyboard on Android (RN's height mode resizes
// after the keyboard has finished); RN's padding mode elsewhere
const KeyboardAvoidingView =
  Platform.OS === 'android' ? ControlledKeyboardAvoidingView : NativeKeyboardAvoidingView;

interface ForgotPasswordScreenProps {
  onBack: () => void;
  onSuccess: () => void;
}

export const ForgotPasswordScreen: React.FC<ForgotPasswordScreenProps> = ({
  onBack,
  onSuccess,
}) => {
  const { sendPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSent, setIsSent] = useState(false);

  const handleSendResetEmail = async (isResend = false) => {
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setErrorMessage('Please enter your email address.');
      return;
    }

    if (isResend) {
      setResending(true);
    } else {
      setLoading(true);
    }
    setErrorMessage(null);

    try {
      const res = await sendPasswordReset(trimmedEmail);
      if (res.success) {
        setIsSent(true);
        fireHaptic('success');
      } else {
        setErrorMessage(res.error || authCatchMessage(undefined, 'reset'));
      }
    } catch (err: unknown) {
      setErrorMessage(authCatchMessage(err, 'reset'));
    } finally {
      setLoading(false);
      setResending(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.phoneFrame}>
        <OnboardingHeader
          onBack={isSent ? () => setIsSent(false) : onBack}
          testID="btn-forgot-back"
        />

        <KeyboardAvoidingView
          style={styles.flexOne}
          behavior="padding"
          keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}
        >
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={[styles.scrollContent, { paddingBottom: 100 }]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
          >
            {!isSent ? (
              /* Request Reset Link State */
              <View>
                <View style={styles.titleSection}>
                  <View style={styles.iconCircle}>
                    <Ionicons name="key-outline" size={26} color={Colors.primary} />
                  </View>
                  <Text style={styles.titleText}>Forgot password</Text>
                  <Text style={styles.subtitleText}>
                    {
                      "Enter your registered email address and we'll send you a secure link to reset your password."
                    }
                  </Text>
                </View>

                {errorMessage ? <AuthErrorBanner message={errorMessage} /> : null}

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Email address</Text>
                  <View style={styles.inputWrapper}>
                    <Ionicons
                      name="mail-outline"
                      size={20}
                      color={Colors.textMuted}
                      style={styles.inputIcon}
                    />
                    <TextInput
                      style={styles.textInput}
                      placeholder="name@example.com"
                      placeholderTextColor={Colors.textMuted}
                      value={email}
                      onChangeText={t => {
                        setEmail(t);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      {...EMAIL_INPUT_PROPS}
                      returnKeyType="done"
                      onSubmitEditing={() => handleSendResetEmail(false)}
                      testID="input-forgot-email"
                      accessibilityLabel="Email Address"
                    />
                  </View>
                </View>

                <Pressable
                  style={({ pressed }) => [
                    styles.submitButton,
                    pressed ? styles.pressedButton : null,
                    loading ? styles.disabledButton : null,
                  ]}
                  onPress={() => handleSendResetEmail(false)}
                  disabled={loading}
                  testID="btn-forgot-send-link"
                  accessibilityRole="button"
                  accessibilityLabel="Send password reset link"
                >
                  {loading ? (
                    <BouncingDotsLoader color={Colors.onPrimary} size={6} gap={5} />
                  ) : (
                    <View style={styles.btnContentRow}>
                      <Text style={styles.submitButtonText}>Send reset link</Text>
                      <Ionicons name="paper-plane-outline" size={18} color={Colors.onPrimary} />
                    </View>
                  )}
                </Pressable>

                <Pressable
                  style={styles.textLinkButton}
                  onPress={onBack}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Remember your password? Sign in"
                >
                  <Text style={styles.textLinkMuted}>Remember your password? </Text>
                  <Text style={styles.textLinkPrimary}>Sign in</Text>
                </Pressable>
              </View>
            ) : (
              /* Confirmation Link Sent State */
              <View style={styles.confirmationContainer}>
                <View style={[styles.iconCircle, styles.successCircle]}>
                  <Ionicons name="mail-unread-outline" size={32} color={Colors.successDark} />
                </View>

                <Text style={styles.titleText}>Check your email</Text>
                <Text style={styles.confirmationDescription}>
                  {"We've sent a password reset link to:"}
                </Text>
                <View style={styles.emailHighlightBox}>
                  <Text style={styles.emailHighlightText}>{email.trim().toLowerCase()}</Text>
                </View>
                <Text style={styles.subtitleTextCenter}>
                  Click the link inside the email to securely choose a new password, then return
                  here to log in.
                </Text>

                {errorMessage ? <AuthErrorBanner message={errorMessage} /> : null}

                <Pressable
                  style={({ pressed }) => [
                    styles.submitButton,
                    pressed ? styles.pressedButton : null,
                  ]}
                  onPress={onSuccess}
                  testID="btn-forgot-back-to-signin"
                  accessibilityRole="button"
                  accessibilityLabel="Back to sign in"
                >
                  <View style={styles.btnContentRow}>
                    <Text style={styles.submitButtonText}>Back to sign in</Text>
                    <Ionicons name="arrow-forward" size={18} color={Colors.onPrimary} />
                  </View>
                </Pressable>

                <Pressable
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    pressed ? styles.pressedSecondary : null,
                    resending ? styles.disabledButton : null,
                  ]}
                  onPress={() => handleSendResetEmail(true)}
                  disabled={resending}
                  accessibilityRole="button"
                  accessibilityLabel="Resend email link"
                >
                  {resending ? (
                    <BouncingDotsLoader color={Colors.primary} size={6} gap={5} />
                  ) : (
                    <View style={styles.btnContentRow}>
                      <Ionicons name="refresh-outline" size={18} color={Colors.primary} />
                      <Text style={styles.secondaryButtonText}>Resend email link</Text>
                    </View>
                  )}
                </Pressable>

                <Pressable
                  style={styles.textLinkButton}
                  onPress={() => setIsSent(false)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Use a different email address"
                >
                  <Text style={styles.textLinkMuted}>Wrong email address? </Text>
                  <Text style={styles.textLinkPrimary}>Change email</Text>
                </Pressable>
              </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.card,
  },
  phoneFrame: {
    flex: 1,
    maxWidth: 440,
    width: '100%',
    alignSelf: 'center',
    backgroundColor: Colors.card,
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 12 : 8,
    paddingBottom: 24,
  },
  flexOne: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 4,
    paddingTop: 24,
    paddingBottom: 40,
  },
  titleSection: {
    marginBottom: 24,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primaryLight,
    borderWidth: 1,
    borderColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  successCircle: {
    backgroundColor: Colors.successLight,
    borderColor: Colors.successLight,
    alignSelf: 'center',
    marginBottom: 16,
  },
  titleText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 26,
    color: Colors.textPrimary,
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  subtitleText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 22,
  },
  subtitleTextCenter: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 24,
  },
  confirmationContainer: {
    alignItems: 'center',
    paddingTop: 16,
  },
  confirmationDescription: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: 4,
    marginBottom: 8,
  },
  emailHighlightBox: {
    backgroundColor: Colors.surfaceLow,
    borderWidth: 1,
    borderColor: Colors.borderInset,
    borderRadius: 10,
    borderCurve: 'continuous',
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginBottom: 14,
  },
  emailHighlightText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textSecondary,
    marginBottom: 8,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceLow,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderInset,
    paddingHorizontal: 14,
    height: 52,
  },
  inputIcon: {
    marginRight: 12,
  },
  textInput: {
    flex: 1,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 15,
    color: Colors.textPrimary,
    height: '100%',
    paddingVertical: 0,
  },
  submitButton: {
    backgroundColor: Colors.primary,
    height: 52,
    borderRadius: 10,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
    shadowOpacity: 0,
    marginTop: 10,
    marginBottom: 16,
    width: '100%',
  },
  secondaryButton: {
    backgroundColor: Colors.primaryLight,
    borderWidth: 1,
    borderColor: Colors.primaryLight,
    height: 52,
    borderRadius: 10,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    width: '100%',
  },
  pressedButton: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  pressedSecondary: {
    backgroundColor: Colors.primaryLight,
    transform: [{ scale: 0.985 }],
  },
  disabledButton: {
    opacity: 0.65,
  },
  btnContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  submitButtonText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 16,
    color: Colors.onPrimary,
    letterSpacing: 0.2,
  },
  secondaryButtonText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 15,
    color: Colors.primary,
  },
  textLinkButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 44,
  },
  textLinkMuted: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  textLinkPrimary: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.primary,
  },
});
