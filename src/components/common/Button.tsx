import React, { useEffect } from 'react';
import { ActivityIndicator, StyleProp, StyleSheet, Text, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { PressableScale } from '@/components/motion/PressableScale';
import type { HapticKind } from '@/components/motion/haptic';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';
import { MotionCurves, MotionDurations } from '@/theme/motion';

export type ButtonVariant =
  | 'primary'
  | 'training'
  | 'trainingTint'
  | 'secondary'
  | 'ghost'
  | 'danger'
  /** Alias of 'danger' */
  | 'destructive';

export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: keyof typeof Ionicons.glyphMap;
  fullWidth?: boolean;
  disabled?: boolean;
  loading?: boolean;
  /** Haptic fired on press (primary actions only). */
  haptic?: HapticKind;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const VARIANT_STYLES: Record<ButtonVariant, { bg: string; fg: string; borderColor?: string }> = {
  primary: { bg: Colors.primary, fg: Colors.onPrimary },
  training: { bg: Colors.training, fg: Colors.onPrimary },
  trainingTint: {
    bg: Colors.trainingLight,
    fg: Colors.trainingDark,
    borderColor: Colors.trainingBorder,
  },
  secondary: {
    bg: Colors.card,
    fg: Colors.textPrimary,
    borderColor: Colors.borderSubtle,
  },
  ghost: { bg: Colors.surfaceInset, fg: Colors.textPrimary },
  danger: {
    bg: Colors.errorContainer,
    fg: Colors.onErrorContainer,
    borderColor: Colors.errorBorder,
  },
  destructive: {
    bg: Colors.errorContainer,
    fg: Colors.onErrorContainer,
    borderColor: Colors.errorBorder,
  },
};

export const Button: React.FC<ButtonProps> = ({
  label,
  onPress,
  variant = 'training',
  size = 'lg',
  icon,
  fullWidth = false,
  disabled = false,
  loading = false,
  haptic,
  accessibilityLabel,
  style,
  testID,
}) => {
  const palette = VARIANT_STYLES[variant];
  const isDisabled = disabled || loading;
  const reduced = useReducedMotionPref();
  // 0 = label showing, 1 = spinner showing. The label is never unmounted, so the button's width
  // is the same in both states.
  const busy = useSharedValue(loading ? 1 : 0);
  useEffect(() => {
    const to = loading ? 1 : 0;
    busy.value = reduced
      ? to
      : withTiming(to, { duration: MotionDurations.micro, easing: MotionCurves.easeInOut });
  }, [loading, reduced, busy]);
  const labelFade = useAnimatedStyle(() => ({ opacity: 1 - busy.value }));
  const spinnerFade = useAnimatedStyle(() => ({ opacity: busy.value }));

  return (
    <PressableScale
      size={size === 'sm' ? 'small' : 'large'}
      haptic={haptic}
      testID={testID}
      disabled={isDisabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={[
        styles.base,
        size === 'sm' ? styles.sizeSm : size === 'md' ? styles.sizeMd : styles.sizeLg,
        {
          backgroundColor: palette.bg,
          borderColor: palette.borderColor ?? 'transparent',
          borderWidth: palette.borderColor ? 1 : 0,
        },
        fullWidth && styles.fullWidth,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      <Animated.View style={[styles.content, labelFade]}>
        {icon ? <Ionicons name={icon} size={size === 'sm' ? 16 : 18} color={palette.fg} /> : null}
        <Text
          numberOfLines={1}
          style={[
            styles.label,
            size === 'sm' && styles.labelSm,
            size === 'md' && styles.labelMd,
            { color: palette.fg },
          ]}
        >
          {label}
        </Text>
      </Animated.View>
      {loading ? (
        <Animated.View style={[StyleSheet.absoluteFill, styles.spinner, spinnerFade]}>
          <ActivityIndicator size="small" color={palette.fg} />
        </Animated.View>
      ) : null}
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: ControlRadii.button,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  sizeLg: {
    minHeight: 52,
  },
  sizeMd: {
    minHeight: 48,
  },
  sizeSm: {
    minHeight: 44,
    paddingHorizontal: 12,
  },
  fullWidth: {
    width: '100%',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  spinner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.45,
  },
  label: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 16,
    lineHeight: 20,
  },
  labelMd: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 15,
  },
  labelSm: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
  },
});
