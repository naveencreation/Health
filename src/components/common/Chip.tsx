import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';

export type ChipTone =
  'neutral' | 'training' | 'trainingSolid' | 'primary' | 'protein' | 'warn' | 'error' | 'muted';

export interface ChipProps {
  label: string;
  selected?: boolean;
  tone?: ChipTone;
  icon?: keyof typeof Ionicons.glyphMap;
  removable?: boolean;
  hitTarget?: boolean;
  onPress?: () => void;
  accessibilityRole?: 'button' | 'checkbox';
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const TONE_MAP: Record<ChipTone, { bg: string; border: string; fg: string }> = {
  neutral: { bg: Colors.card, border: Colors.borderSubtle, fg: Colors.textPrimary },
  training: { bg: Colors.trainingLight, border: Colors.trainingBorder, fg: Colors.trainingDark },
  trainingSolid: { bg: Colors.training, border: Colors.training, fg: Colors.onPrimary },
  primary: { bg: Colors.primaryLight, border: Colors.primaryMuted, fg: Colors.primaryDeep },
  protein: { bg: Colors.proteinLight, border: Colors.proteinBorder, fg: Colors.proteinDark },
  warn: { bg: Colors.warningLight, border: Colors.warningBorder, fg: Colors.warningDark },
  error: { bg: Colors.errorContainer, border: Colors.errorBorder, fg: Colors.onErrorContainer },
  muted: { bg: Colors.surfaceInset, border: Colors.border, fg: Colors.textSecondary },
};

/** Selected state per tone: always a solid fill so it is distinct from the tinted rest state. */
const SELECTED_TONE_MAP: Record<ChipTone, { bg: string; border: string; fg: string }> = {
  neutral: { bg: Colors.trainingLight, border: Colors.trainingBorder, fg: Colors.trainingDark },
  training: { bg: Colors.training, border: Colors.training, fg: Colors.onPrimary },
  trainingSolid: { bg: Colors.training, border: Colors.training, fg: Colors.onPrimary },
  primary: { bg: Colors.primary, border: Colors.primary, fg: Colors.onPrimary },
  protein: { bg: Colors.proteinDark, border: Colors.proteinDark, fg: Colors.onPrimary },
  warn: { bg: Colors.warningDark, border: Colors.warningDark, fg: Colors.onPrimary },
  error: { bg: Colors.error, border: Colors.error, fg: Colors.onPrimary },
  muted: { bg: Colors.textSecondary, border: Colors.textSecondary, fg: Colors.onPrimary },
};

/** Visual pill stays ~34 px; hitSlop lifts the touch target to 44 px without growing layouts. */
const CHIP_HIT_SLOP = { top: 5, bottom: 5, left: 4, right: 4 };

export const Chip: React.FC<ChipProps> = ({
  label,
  selected = false,
  tone = 'neutral',
  icon,
  removable = false,
  hitTarget = false,
  onPress,
  accessibilityRole = 'button',
  style,
  testID,
}) => {
  const palette = selected ? SELECTED_TONE_MAP[tone] : TONE_MAP[tone];
  const radius = onPress ? ControlRadii.chip : ControlRadii.pill;

  const content = (
    <>
      {icon ? <Ionicons name={icon} size={16} color={palette.fg} /> : null}
      <Text numberOfLines={1} style={[styles.label, { color: palette.fg }]}>
        {label}
      </Text>
      {removable ? <Ionicons name="close" size={14} color={palette.fg} /> : null}
    </>
  );

  if (!onPress) {
    return (
      <View
        testID={testID}
        style={[
          styles.base,
          {
            backgroundColor: palette.bg,
            borderColor: palette.border,
            borderRadius: radius,
          },
          style,
        ]}
      >
        {content}
      </View>
    );
  }

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={label}
      hitSlop={hitTarget ? undefined : CHIP_HIT_SLOP}
      accessibilityState={accessibilityRole === 'checkbox' ? { checked: selected } : { selected }}
      style={({ pressed }) => [
        styles.base,
        hitTarget && styles.hitTarget,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderRadius: radius,
        },
        pressed && styles.pressed,
        style,
      ]}
    >
      {content}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 34,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderWidth: 1,
    borderCurve: 'continuous',
  },
  hitTarget: {
    minHeight: 44,
    paddingHorizontal: 12,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
  label: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
  },
});
