import React from 'react';
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, Text, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { MotionDurations } from '@/theme/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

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
  accessibilityLabel,
  style,
  testID,
}) => {
  const palette = VARIANT_STYLES[variant];
  const isDisabled = disabled || loading;
  const scale = useSharedValue(1);
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <AnimatedPressable
      onPressIn={() => {
        scale.value = withTiming(0.96, { duration: MotionDurations.instant });
      }}
      onPressOut={() => {
        scale.value = withTiming(1, { duration: MotionDurations.instant });
      }}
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
        pressStyle,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.fg} />
      ) : (
        <>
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
        </>
      )}
    </AnimatedPressable>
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
