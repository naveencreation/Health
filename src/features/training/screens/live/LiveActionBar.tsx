import React from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/common/Button';
import { Colors } from '@/theme/colors';

export interface LiveActionBarProps {
  completeLabel: string;
  disabled?: boolean;
  onAddSet: () => void;
  onComplete: () => void;
  onLayout?: (e: LayoutChangeEvent) => void;
}

/**
 * Sticky bottom bar: `[Add set] [✓ Complete set]`. The rest dock sits above it, so the bar never
 * moves when a rest starts.
 */
export const LiveActionBar: React.FC<LiveActionBarProps> = ({
  completeLabel,
  disabled,
  onAddSet,
  onComplete,
  onLayout,
}) => {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 16) }]}
      onLayout={onLayout}
      testID="live-action-bar"
    >
      <View style={styles.secondary}>
        <Button
          variant="trainingTint"
          size="lg"
          icon="add"
          label="Add set"
          onPress={onAddSet}
          testID="add-set-btn"
        />
      </View>
      <View style={styles.primary}>
        <Button
          variant="training"
          size="lg"
          icon="checkmark"
          label={completeLabel}
          onPress={onComplete}
          disabled={disabled}
          testID="complete-next-set-btn"
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: Colors.card,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  secondary: {
    flex: 2,
  },
  primary: {
    flex: 3,
  },
});
