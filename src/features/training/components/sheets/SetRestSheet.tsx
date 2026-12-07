import React from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';
import { Chip } from '@/components/common/Chip';
import { Stepper } from '@/components/common/Stepper';
import { formatRestClock } from '../../services/trainingFormat';

const PRESETS = [30, 60, 90, 120, 150, 180];

export interface SetRestSheetProps {
  visible: boolean;
  setNumber: number;
  sec: number;
  hasOverride: boolean;
  onChangeSec: (sec: number) => void;
  onApply: () => void;
  onClear: () => void;
  onClose: () => void;
}

/** Rest override for one set. */
export const SetRestSheet: React.FC<SetRestSheetProps> = ({
  visible,
  setNumber,
  sec,
  hasOverride,
  onChangeSec,
  onApply,
  onClear,
  onClose,
}) => (
  <BottomSheet
    visible={visible}
    onClose={onClose}
    title={`Rest · Set ${setNumber}`}
    testID="set-rest-sheet"
  >
    <View style={styles.body}>
      <View style={styles.chips}>
        {PRESETS.map(p => (
          <Chip
            key={p}
            label={formatRestClock(p)}
            tone="training"
            selected={sec === p}
            onPress={() => onChangeSec(p)}
          />
        ))}
      </View>
      <Stepper
        value={sec}
        min={15}
        max={600}
        step={15}
        format={formatRestClock}
        accessibilityLabel="Rest for this set in seconds"
        onChange={onChangeSec}
      />
      <Button
        variant="training"
        label="Apply to this set"
        onPress={onApply}
        testID="set-rest-apply-btn"
      />
      {hasOverride ? (
        <Button variant="secondary" label="Use exercise default" onPress={onClear} />
      ) : null}
    </View>
  </BottomSheet>
);

const styles = StyleSheet.create({
  body: {
    gap: 12,
    paddingBottom: 8,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
