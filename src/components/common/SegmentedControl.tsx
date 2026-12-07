import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { haptics } from '@/utils/haptics';

export interface SegmentedOption<T extends string> {
  label: string;
  value: T;
  icon?: keyof typeof Ionicons.glyphMap;
}

export interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (next: T) => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  style,
  testID,
}: SegmentedControlProps<T>): React.ReactElement {
  return (
    <View style={[styles.track, style]} accessibilityRole="tablist" testID={testID}>
      {options.map(option => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={option.label}
            onPress={() => {
              if (!active) {
                haptics.selection().catch(() => {});
                onChange(option.value);
              }
            }}
            style={[styles.pill, active && styles.pillActive]}
          >
            {option.icon ? (
              <Ionicons
                name={option.icon}
                size={16}
                color={active ? Colors.textPrimary : Colors.textSecondary}
              />
            ) : null}
            <Text
              numberOfLines={1}
              style={[styles.label, active ? styles.labelActive : styles.labelInactive]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    backgroundColor: Colors.surfaceInset,
    borderRadius: ControlRadii.segmentedTrack,
    padding: 3,
    minHeight: 44,
    borderCurve: 'continuous',
    flexDirection: 'row',
    gap: 2,
  },
  pill: {
    flex: 1,
    minHeight: 38,
    borderCurve: 'continuous',
    borderRadius: ControlRadii.segmentedThumb,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 8,
  },
  pillActive: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  label: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
  },
  labelActive: {
    color: Colors.textPrimary,
  },
  labelInactive: {
    color: Colors.textSecondary,
  },
});
