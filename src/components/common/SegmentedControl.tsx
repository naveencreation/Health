import React, { useEffect, useState } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { SegmentThumb } from '@/components/motion/SegmentThumb';
import { fireHaptic } from '@/components/motion/haptic';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';
import { MotionDurations } from '@/theme/motion';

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

const TRACK_PADDING = 3;
const SEGMENT_GAP = 2;

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  style,
  testID,
}: SegmentedControlProps<T>): React.ReactElement {
  const reduced = useReducedMotionPref();
  // The label colours follow the thumb: they switch halfway through its slide, not at frame 0
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (reduced) return;
    const t = setTimeout(() => setShown(value), MotionDurations.standard / 2);
    return () => clearTimeout(t);
  }, [value, reduced]);

  return (
    <View style={[styles.track, style]} accessibilityRole="tablist" testID={testID}>
      <SegmentThumb
        index={Math.max(
          0,
          options.findIndex(o => o.value === value)
        )}
        count={options.length}
        inset={TRACK_PADDING}
        gap={SEGMENT_GAP}
        style={styles.thumb}
      />
      {options.map(option => {
        const active = option.value === value;
        const lit = option.value === (reduced ? value : shown);
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={option.label}
            onPress={() => {
              if (!active) {
                fireHaptic('selection');
                onChange(option.value);
              }
            }}
            style={styles.pill}
          >
            {option.icon ? (
              <Ionicons
                name={option.icon}
                size={16}
                color={lit ? Colors.textPrimary : Colors.textSecondary}
              />
            ) : null}
            <Text
              numberOfLines={1}
              style={[styles.label, lit ? styles.labelActive : styles.labelInactive]}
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
    padding: TRACK_PADDING,
    minHeight: 44,
    position: 'relative',
    borderCurve: 'continuous',
    flexDirection: 'row',
    gap: SEGMENT_GAP,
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
  thumb: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderCurve: 'continuous',
    borderRadius: ControlRadii.segmentedThumb,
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
