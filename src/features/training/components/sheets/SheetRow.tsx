import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';

export interface SheetRowProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  detail?: string;
  destructive?: boolean;
  selected?: boolean;
  disabled?: boolean;
  onPress: () => void;
  testID?: string;
}

/** A 52 px tappable row for action sheets: icon, label, optional detail or check. */
export const SheetRow: React.FC<SheetRowProps> = ({
  icon,
  label,
  detail,
  destructive = false,
  selected = false,
  disabled = false,
  onPress,
  testID,
}) => {
  const tint = destructive ? Colors.dangerDark : Colors.textPrimary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.row, pressed && styles.pressed, disabled && styles.disabled]}
      accessibilityRole="button"
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      accessibilityState={{ disabled, selected }}
      testID={testID}
    >
      <Ionicons
        name={icon}
        size={20}
        color={destructive ? Colors.dangerDark : Colors.textSecondary}
      />
      <Text style={[styles.label, { color: tint }]} numberOfLines={1}>
        {label}
      </Text>
      <View style={styles.trailing}>
        {detail ? <Text style={styles.detail}>{detail}</Text> : null}
        {selected ? <Ionicons name="checkmark" size={20} color={Colors.training} /> : null}
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  pressed: {
    opacity: 0.7,
  },
  disabled: {
    opacity: 0.4,
  },
  label: {
    flex: 1,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 15,
  },
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detail: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
});
