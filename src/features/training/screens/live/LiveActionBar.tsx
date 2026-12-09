import React from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/common/Button';
import { PressableScale } from '@/components/motion/PressableScale';
import { Colors } from '@/theme/colors';

export interface LiveActionBarProps {
  /** Contextual primary label: "Set done", "Next exercise" or "Finish session". */
  completeLabel: string;
  /** Screen-reader label for the primary button, e.g. "Complete set 2". */
  completeA11yLabel?: string;
  disabled?: boolean;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onComplete: () => void;
  onLayout?: (e: LayoutChangeEvent) => void;
}

/**
 * Sticky bottom row: previous exercise, the primary button and next exercise. The rest panel
 * lives in the page, so this bar never moves when a rest starts.
 */
export const LiveActionBar: React.FC<LiveActionBarProps> = ({
  completeLabel,
  completeA11yLabel,
  disabled,
  canPrev,
  canNext,
  onPrev,
  onNext,
  onComplete,
  onLayout,
}) => {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}
      onLayout={onLayout}
      testID="live-action-bar"
    >
      <PressableScale
        onPress={onPrev}
        disabled={!canPrev}
        style={[styles.round, !canPrev && styles.roundOff]}
        accessibilityRole="button"
        accessibilityLabel="Previous exercise"
        accessibilityState={{ disabled: !canPrev }}
        testID="prev-exercise-btn"
      >
        <Ionicons name="chevron-back" size={22} color={Colors.textPrimary} />
      </PressableScale>
      <View style={styles.primary}>
        <Button
          variant="training"
          size="lg"
          label={completeLabel}
          accessibilityLabel={completeA11yLabel}
          onPress={onComplete}
          disabled={disabled}
          testID="complete-next-set-btn"
        />
      </View>
      <PressableScale
        onPress={onNext}
        disabled={!canNext}
        style={[styles.round, !canNext && styles.roundOff]}
        accessibilityRole="button"
        accessibilityLabel="Next exercise"
        accessibilityState={{ disabled: !canNext }}
        testID="next-exercise-btn"
      >
        <Ionicons name="chevron-forward" size={22} color={Colors.textPrimary} />
      </PressableScale>
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: Colors.background,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  primary: {
    flex: 1,
  },
  round: {
    width: 48,
    height: 48,
    borderRadius: 24,
    elevation: 0,
    backgroundColor: Colors.surfaceInset,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundOff: {
    opacity: 0.4,
  },
});
