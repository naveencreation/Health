import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { StyleSheet, View, Text, Modal, Pressable } from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';
import { ProfileButton, dialogCard, sheetStyles } from '@/components/profile/ProfileUI';

export interface ConfirmationModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  confirmStyle?: 'destructive' | 'primary';
  iconName?: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  iconBgColor?: string;
  isLoading?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
  /** Extra content between the message and the buttons (e.g. a password field) */
  children?: React.ReactNode;
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = props => {
  const { visible } = props;
  const reduced = useReducedMotionPref();
  // The dialog keeps the props it last had while open until its exit finishes
  const lastPropsRef = useRef(props);
  useLayoutEffect(() => {
    if (visible) lastPropsRef.current = props;
  });
  const shown = visible ? props : lastPropsRef.current;

  const [mounted, setMounted] = useState(visible);
  // Adjusted while rendering so the open's first frame already has the Modal mounted
  if (visible && !mounted) setMounted(true);
  const progress = useSharedValue(0);
  const visibleRef = useRef(visible);
  useEffect(() => {
    visibleRef.current = visible;
  }, [visible]);
  const finishExit = useCallback(() => {
    if (!visibleRef.current) setMounted(false);
  }, []);

  useLayoutEffect(() => {
    if (visible) {
      progress.value = withTiming(1, {
        duration: MotionDurations.emphasized,
        easing: MotionCurves.decelerate,
      });
      return;
    }
    progress.value = withTiming(
      0,
      { duration: MotionDurations.micro, easing: MotionCurves.easeIn },
      finished => {
        if (finished) runOnJS(finishExit)();
      }
    );
  }, [visible, progress, finishExit]);

  const scrimStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const cardStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: reduced ? 1 : 0.98 + 0.02 * progress.value }],
  }));

  if (!mounted) return null;

  const {
    title,
    message,
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    confirmStyle = 'primary',
    iconName = 'help-circle-outline',
    iconColor,
    iconBgColor,
    isLoading = false,
    onConfirm,
    onCancel,
    children,
  } = shown;
  const isDestructive = confirmStyle === 'destructive';
  const dismiss = () => {
    if (visible && !isLoading) onCancel();
  };

  return (
    <Modal visible transparent animationType="none" onRequestClose={dismiss}>
      <View
        style={[sheetStyles.centeredScrim, styles.transparent]}
        pointerEvents={visible ? 'auto' : 'none'}
      >
        <Animated.View style={[styles.scrim, scrimStyle]} pointerEvents="none" />
        <Pressable
          style={sheetStyles.backdrop}
          onPress={dismiss}
          accessibilityRole="button"
          accessibilityLabel="Dismiss confirmation"
        />

        <Animated.View style={[dialogCard, styles.card, cardStyle]} accessibilityViewIsModal>
          <View
            style={[
              styles.iconCircle,
              {
                backgroundColor:
                  iconBgColor || (isDestructive ? Colors.errorLight : Colors.primaryLight),
              },
            ]}
          >
            <Ionicons
              name={iconName}
              size={26}
              color={iconColor || (isDestructive ? Colors.dangerDark : Colors.primary)}
            />
          </View>

          <Text style={[sheetStyles.dialogTitle, styles.title]} accessibilityRole="header">
            {title}
          </Text>
          <Text style={sheetStyles.dialogMessage}>{message}</Text>
          {children ? <View style={styles.extra}>{children}</View> : null}

          <View style={styles.actions}>
            <ProfileButton
              label={confirmText}
              variant={isDestructive ? 'danger' : 'primary'}
              onPress={onConfirm}
              loading={isLoading}
            />
            <ProfileButton label={cancelText} onPress={onCancel} disabled={isLoading} />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  transparent: { backgroundColor: 'transparent' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: Colors.overlayScrim },
  card: { alignItems: 'center' },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  title: { marginTop: 16 },
  extra: { alignSelf: 'stretch', marginTop: 16 },
  actions: { alignSelf: 'stretch', gap: 10, marginTop: 20 },
});
