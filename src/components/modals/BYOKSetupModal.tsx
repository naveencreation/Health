import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  Pressable,
  TextInput,
  ActivityIndicator,
  Linking,
  Platform,
  useWindowDimensions,
  KeyboardAvoidingView as NativeKeyboardAvoidingView,
  ScrollView,
} from 'react-native';
import { KeyboardAvoidingView as ControlledKeyboardAvoidingView } from 'react-native-keyboard-controller';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { AIService, ValidationResult } from '@/services/ai';
import { ConfirmationModal } from '@/components/common/ConfirmationModal';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { usePresence } from '@/components/motion/usePresence';
import { PressableScale, fireHaptic, useShake } from '@/components/motion';
import {
  ProfileButton,
  SettingsRow,
  SettingsSection,
  SheetHeader,
  SheetNotice,
  profileCard,
  sheetStyles,
  sheetSurface,
} from '@/components/profile/ProfileUI';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMotionPreference } from '@/hooks/useMotionPreference';

// Keyboard-controller moves the sheet with the keyboard on Android; RN's padding mode elsewhere
const SheetKeyboardAvoidingView =
  Platform.OS === 'android' ? ControlledKeyboardAvoidingView : NativeKeyboardAvoidingView;

interface BYOKSetupModalProps {
  visible: boolean;
  onClose: () => void;
  initialView?: 'instructions';
  onKeyConfigured?: () => void;
  /** Offered once a key is connected, e.g. to return to the camera. */
  onTakePhoto?: () => void;
}

export const BYOKSetupModal: React.FC<BYOKSetupModalProps> = ({
  visible,
  onClose,
  initialView,
  onKeyConfigured,
  onTakePhoto,
}) => {
  const insets = useSafeAreaInsets();
  const reducedMotion = useMotionPreference();
  const [showInstructions, setShowInstructions] = useState(initialView === 'instructions');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [maskedKey, setMaskedKey] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [testNotice, setTestNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [guideError, setGuideError] = useState<string | null>(null);
  // Alert.alert has no buttons on web, so disconnect confirms in-app on every platform
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const { style: shakeStyle, shake } = useShake();

  // The scrim fades while the sheet slides (a Modal slide would carry the dark scrim up with it)
  const { height: windowHeight } = useWindowDimensions();
  const { mounted } = usePresence(visible, MotionDurations.emphasized);
  const progress = useSharedValue(0);
  const sheetHeight = useSharedValue(windowHeight);
  useEffect(() => {
    progress.value = withTiming(visible ? 1 : 0, {
      duration: reducedMotion
        ? MotionDurations.micro
        : visible
          ? MotionDurations.sheet
          : MotionDurations.emphasized,
      easing: visible ? MotionCurves.decelerate : MotionCurves.easeIn,
    });
  }, [visible, reducedMotion, progress]);
  const scrimStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const sheetMotionStyle = useAnimatedStyle(() => ({
    opacity: reducedMotion ? progress.value : 1,
    transform: [{ translateY: reducedMotion ? 0 : (1 - progress.value) * sheetHeight.value }],
  }));

  // A typed key must not linger in state after the sheet closes
  const handleClose = () => {
    setApiKeyInput('');
    setShowKey(false);
    setConfirmDisconnect(false);
    onClose();
  };

  useEffect(() => {
    if (visible) {
      checkCurrentStatus();
      setShowInstructions(initialView === 'instructions');
      setValidationError(null);
      setSuccessMessage(null);
      setTestNotice(null);
      setGuideError(null);
    }
  }, [visible, initialView]);

  const checkCurrentStatus = async () => {
    try {
      const configured = await AIService.isKeyConfigured();
      const masked = configured ? await AIService.getMaskedKey() : '';
      setIsConnected(configured);
      setMaskedKey(masked);
    } catch {
      setValidationError('Could not check the Gemini key. Please close and reopen this screen.');
    }
  };

  const handlePaste = async () => {
    try {
      const text = await Clipboard.getStringAsync();
      const cleaned = AIService.sanitizeKey(text);
      if (cleaned.trim()) {
        setApiKeyInput(cleaned);
        setValidationError(null);
        setSuccessMessage(null);
      } else {
        setValidationError('No key found to paste. Copy your key and try again.');
      }
    } catch {
      setValidationError('Could not access your clipboard. Try pasting your key manually.');
    }
  };

  const handleValidateAndConnect = async () => {
    const keyToValidate = AIService.sanitizeKey(apiKeyInput);
    if (!keyToValidate) {
      setValidationError('Please enter or paste your Gemini API key.');
      shake();
      return;
    }

    setApiKeyInput(keyToValidate);
    setIsValidating(true);
    setValidationError(null);
    setSuccessMessage(null);

    try {
      const result: ValidationResult = await AIService.validateAndSaveKey(keyToValidate);

      if (result.isValid) {
        setIsConnected(true);
        const masked = await AIService.getMaskedKey();
        setMaskedKey(masked);
        setApiKeyInput('');
        setShowKey(false);
        setTestNotice(null);
        setSuccessMessage('Key verified and saved.');
        fireHaptic('success');
        if (onKeyConfigured) onKeyConfigured();
      } else {
        setValidationError(
          result.error?.message || 'Could not validate key. Please check and try again.'
        );
        shake();
      }
    } catch (err: any) {
      setValidationError(err?.message || 'An unexpected error occurred during validation.');
      shake();
    } finally {
      setIsValidating(false);
    }
  };

  const handleTestExistingConnection = async () => {
    setIsTesting(true);
    setTestNotice(null);
    setSuccessMessage(null);
    try {
      const result = await AIService.testStoredKey();
      if (result.isValid) {
        setTestNotice({ kind: 'ok', text: 'Connection test successful.' });
        fireHaptic('success');
      } else {
        setTestNotice({
          kind: 'error',
          text: result.error?.message || 'Connection test failed. Check your key and try again.',
        });
        shake();
      }
    } catch (err: any) {
      setTestNotice({
        kind: 'error',
        text: err?.message || 'Connection test failed. Please try again.',
      });
      shake();
    } finally {
      setIsTesting(false);
    }
  };

  const handleDisconnect = () => setConfirmDisconnect(true);

  const handleConfirmDisconnect = async () => {
    await AIService.disconnectKey();
    setConfirmDisconnect(false);
    setIsConnected(false);
    setMaskedKey('');
    setApiKeyInput('');
    setSuccessMessage(null);
    setTestNotice(null);
    setValidationError(null);
    if (onKeyConfigured) onKeyConfigured();
  };

  const openGuideLink = async (url: string, destination: string) => {
    setGuideError(null);
    try {
      await Linking.openURL(url);
    } catch {
      setGuideError(`Could not open ${destination}. Please try again.`);
    }
  };

  const handleOpenGoogleAIStudio = () =>
    openGuideLink('https://aistudio.google.com/apikey', 'Google AI Studio');

  const typed = apiKeyInput.trim().length > 0;

  return (
    <Modal visible={mounted} animationType="none" transparent onRequestClose={handleClose}>
      <View style={styles.root}>
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.scrimFill, scrimStyle]}
        />
        <Pressable
          style={sheetStyles.backdrop}
          onPress={handleClose}
          accessibilityRole="button"
          accessibilityLabel="Dismiss AI Setup Sheet"
        />

        <SheetKeyboardAvoidingView behavior="padding" style={styles.keyboard}>
          <Animated.View
            style={[sheetSurface, styles.sheet, sheetMotionStyle]}
            onLayout={e => {
              sheetHeight.value = e.nativeEvent.layout.height;
            }}
            accessibilityViewIsModal
          >
            <View style={sheetStyles.handle} />
            {showInstructions ? (
              <>
                <SheetHeader
                  title="Get a Gemini key"
                  subtitle="Follow the steps or watch Google’s guide"
                  onClose={handleClose}
                  allowTitleWrap
                  subtitleStyle={styles.sheetSubtitle}
                />
                <ScrollView
                  style={styles.scroll}
                  contentContainerStyle={sheetStyles.body}
                  showsVerticalScrollIndicator={false}
                >
                  <View style={styles.guideStep}>
                    <Text style={styles.guideNumber}>1</Text>
                    <Text style={styles.guideText}>
                      Open Google AI Studio and sign in to your Google account.
                    </Text>
                  </View>
                  <View style={styles.guideStep}>
                    <Text style={styles.guideNumber}>2</Text>
                    <Text style={styles.guideText}>
                      Copy an existing key, or choose Create API key to make a new one. Keep it
                      private.
                    </Text>
                  </View>
                  <View style={styles.guideStep}>
                    <Text style={styles.guideNumber}>3</Text>
                    <Text style={styles.guideText}>
                      Return to Nomzo and paste the key to connect.
                    </Text>
                  </View>
                  <Pressable
                    style={({ pressed }) => [styles.videoGuide, pressed && styles.pressed]}
                    onPress={() =>
                      openGuideLink(
                        'https://www.youtube.com/watch?v=JdKcFCLotZY',
                        'the video guide'
                      )
                    }
                    accessibilityRole="link"
                    accessibilityLabel="Watch Google's Gemini API key video guide on YouTube"
                  >
                    <View style={styles.videoPlay}>
                      <Ionicons name="play" size={18} color={Colors.primaryDeep} />
                    </View>
                    <View style={styles.videoCopy}>
                      <Text style={styles.videoTitle}>Watch the video guide</Text>
                      <Text style={styles.videoSubtitle}>
                        A short tutorial from Google Cloud · Opens YouTube
                      </Text>
                    </View>
                    <Ionicons name="open-outline" size={18} color={Colors.textSlate600} />
                  </Pressable>
                  {guideError ? <SheetNotice kind="error" text={guideError} /> : null}
                  <ProfileButton
                    label="Open Google AI Studio"
                    onPress={handleOpenGoogleAIStudio}
                    maxFontSizeMultiplier={0}
                    accessibilityLabel="Open Google AI Studio to create a Gemini API key"
                  />
                </ScrollView>
                <View
                  style={[
                    sheetStyles.footer,
                    { paddingBottom: (Platform.OS === 'ios' ? 32 : 20) + insets.bottom },
                  ]}
                >
                  <ProfileButton
                    label="I have a key"
                    variant="primary"
                    style={styles.verifyButton}
                    maxFontSizeMultiplier={0}
                    onPress={() => setShowInstructions(false)}
                  />
                </View>
              </>
            ) : (
              <>
                <SheetHeader
                  title={isConnected ? 'Gemini key' : 'Connect Gemini'}
                  subtitle={
                    isConnected
                      ? 'Manage your Gemini connection'
                      : 'Your own key powers Nomzo and food photos'
                  }
                  onClose={handleClose}
                  allowTitleWrap
                  subtitleStyle={styles.sheetSubtitle}
                />

                <ScrollView
                  style={styles.scroll}
                  contentContainerStyle={sheetStyles.body}
                  keyboardShouldPersistTaps="handled"
                  keyboardDismissMode="on-drag"
                  showsVerticalScrollIndicator={false}
                >
                  {isConnected ? (
                    <View>
                      <SettingsSection title="Status">
                        <SettingsRow
                          icon="checkmark"
                          iconColor={Colors.successDark}
                          iconBackground={Colors.successLight}
                          title="Key saved"
                          subtitle={maskedKey ? `Key ${maskedKey}` : 'Key saved on this device'}
                        />
                        <SettingsRow
                          icon="refresh-outline"
                          title="Test connection"
                          subtitle="Sends one small request to Google"
                          onPress={handleTestExistingConnection}
                          disabled={isValidating || isTesting}
                          trailing={
                            isTesting ? (
                              <ActivityIndicator size="small" color={Colors.primary} />
                            ) : undefined
                          }
                        />
                        <SettingsRow
                          icon="close-circle-outline"
                          iconColor={Colors.dangerDark}
                          iconBackground={Colors.errorLight}
                          title="Disconnect key"
                          subtitle="Nomzo and food photos stop until you connect again"
                          onPress={handleDisconnect}
                          disabled={isValidating || isTesting}
                          destructive
                        />
                      </SettingsSection>
                      {testNotice ? (
                        <SheetNotice kind={testNotice.kind} text={testNotice.text} />
                      ) : null}
                      {successMessage ? <SheetNotice kind="ok" text={successMessage} /> : null}
                    </View>
                  ) : null}

                  <View>
                    <Text style={styles.label}>
                      {isConnected ? 'Replace key' : 'Gemini API key'}
                    </Text>
                    <Animated.View style={[profileCard, styles.inputCard, shakeStyle]}>
                      <Ionicons name="key-outline" size={18} color={Colors.textSecondary} />
                      <TextInput
                        style={[styles.input, typed && !showKey && styles.maskedInput]}
                        placeholder={isConnected ? 'Paste a new key' : 'Paste your key'}
                        placeholderTextColor={Colors.textSlate600}
                        value={apiKeyInput}
                        onChangeText={text => {
                          setApiKeyInput(text);
                          setValidationError(null);
                          setSuccessMessage(null);
                        }}
                        secureTextEntry={!showKey}
                        autoCapitalize="none"
                        autoCorrect={false}
                        editable={!isValidating && !isTesting}
                        accessibilityLabel={
                          isConnected ? 'Replace Gemini API key' : 'Gemini API key'
                        }
                      />
                      {typed ? (
                        <Pressable
                          style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
                          onPress={() => setShowKey(!showKey)}
                          accessibilityRole="button"
                          accessibilityLabel={showKey ? 'Hide key' : 'Show key'}
                        >
                          <Ionicons
                            name={showKey ? 'eye-off-outline' : 'eye-outline'}
                            size={18}
                            color={Colors.textSlate700}
                          />
                        </Pressable>
                      ) : (
                        <PressableScale
                          size="small"
                          haptic="light"
                          style={styles.chip}
                          onPress={handlePaste}
                          accessibilityRole="button"
                          accessibilityLabel="Paste key from clipboard"
                        >
                          <Ionicons
                            name="clipboard-outline"
                            size={16}
                            color={Colors.textSlate700}
                          />
                          <Text style={styles.chipText}>Paste</Text>
                        </PressableScale>
                      )}
                    </Animated.View>
                    {validationError ? <SheetNotice kind="error" text={validationError} /> : null}
                    {!isConnected ? (
                      <View style={styles.privacy}>
                        <Ionicons
                          name="shield-checkmark-outline"
                          size={16}
                          color={Colors.textSecondary}
                          style={styles.privacyIcon}
                        />
                        <Text style={styles.privacyText}>
                          {Platform.OS === 'web'
                            ? 'Stored only in this browser. It goes straight to Google, never to us.'
                            : 'Stored encrypted on this phone only. It goes straight to Google, never to us.'}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {!isConnected ? (
                    <SettingsSection title="Need a key?">
                      <SettingsRow
                        icon="help-circle-outline"
                        title="How to get a key"
                        subtitle="See the steps to create and copy your key"
                        onPress={() => {
                          setGuideError(null);
                          setShowInstructions(true);
                        }}
                        trailing={
                          <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
                        }
                      />
                    </SettingsSection>
                  ) : null}
                </ScrollView>

                <View
                  style={[
                    sheetStyles.footer,
                    { paddingBottom: (Platform.OS === 'ios' ? 32 : 20) + insets.bottom },
                  ]}
                >
                  {!typed && !isConnected ? (
                    <Text style={styles.footerHint}>Paste your key to continue.</Text>
                  ) : null}
                  {isConnected && !typed && onTakePhoto ? (
                    <ProfileButton
                      label="Take a photo now"
                      variant="primary"
                      testID="btn-byok-take-photo"
                      maxFontSizeMultiplier={0}
                      style={styles.verifyButton}
                      disabled={isTesting || isValidating}
                      onPress={() => {
                        handleClose();
                        onTakePhoto();
                      }}
                    />
                  ) : null}
                  {isConnected && !typed && !onTakePhoto ? (
                    <ProfileButton
                      label="Done"
                      variant="primary"
                      style={styles.verifyButton}
                      maxFontSizeMultiplier={0}
                      disabled={isTesting || isValidating}
                      onPress={handleClose}
                    />
                  ) : null}
                  {!isConnected || typed ? (
                    <ProfileButton
                      label={isConnected ? 'Verify and replace' : 'Verify and connect'}
                      variant="primary"
                      style={styles.verifyButton}
                      disabledStyle={styles.verifyButtonDisabled}
                      disabledTextColor={Colors.textSlate600}
                      maxFontSizeMultiplier={0}
                      onPress={handleValidateAndConnect}
                      disabled={!typed || isTesting}
                      loading={isValidating}
                    />
                  ) : null}
                </View>
              </>
            )}
          </Animated.View>
        </SheetKeyboardAvoidingView>
      </View>
      <ConfirmationModal
        visible={confirmDisconnect}
        title="Disconnect Gemini key?"
        message="Nomzo and food photo analysis stop working until you connect a key again."
        confirmText="Disconnect"
        confirmStyle="destructive"
        iconName="key-outline"
        onConfirm={handleConfirmDisconnect}
        onCancel={() => setConfirmDisconnect(false)}
      />
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  scrimFill: { backgroundColor: Colors.overlayScrim },
  keyboard: { width: '100%', maxWidth: 480, alignSelf: 'center', maxHeight: '90%' },
  sheet: { maxHeight: '100%' },
  scroll: { flexGrow: 0 },
  label: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.textSecondary,
    marginHorizontal: 4,
    marginBottom: 8,
  },
  videoGuide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    backgroundColor: Colors.card,
    marginBottom: 16,
    minHeight: 64,
  },
  videoPlay: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryLight,
  },
  videoCopy: { flex: 1, gap: 3 },
  videoTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
  videoSubtitle: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.textSlate600,
  },
  guideStep: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 16 },
  guideNumber: {
    width: 26,
    height: 26,
    textAlign: 'center',
    overflow: 'hidden',
    borderRadius: 13,
    lineHeight: 26,
    backgroundColor: Colors.primaryLight,
    color: Colors.primaryDeep,
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
  },
  guideText: {
    flex: 1,
    color: Colors.textSlate700,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 15,
    lineHeight: 22,
  },
  verifyButton: { backgroundColor: Colors.primaryDeep, borderColor: Colors.primaryDeep },
  verifyButtonDisabled: {
    backgroundColor: Colors.surfaceContainer,
    borderColor: Colors.borderMedium,
    opacity: 1,
  },
  sheetSubtitle: { fontSize: 14, lineHeight: 20, color: Colors.textSlate600 },
  inputCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingLeft: 14,
    paddingRight: 6,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  maskedInput: {
    fontFamily: Platform.select({ web: 'Arial', ios: 'System', android: 'sans-serif' }),
    fontSize: 17,
    letterSpacing: 1.5,
  },
  iconBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  chip: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.surfaceContainer,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  chipText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: Colors.textSlate700 },
  pressed: { opacity: 0.85 },
  privacy: { flexDirection: 'row', gap: 6, marginTop: 8, marginHorizontal: 4 },
  privacyIcon: { marginTop: 2 },
  privacyText: {
    flex: 1,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 14,
    lineHeight: 20,
    color: Colors.textSlate600,
  },
  footerHint: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 14,
    lineHeight: 20,
    color: Colors.textSlate600,
    marginBottom: 8,
    textAlign: 'center',
  },
});
