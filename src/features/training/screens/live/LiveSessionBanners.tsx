import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { NumberRoll } from '@/components/motion/NumberRoll';
import { kgToDisplay, WeightUnit } from '@/utils/units';

export interface RecoveryBannerProps {
  onFinishAtLastSet: () => void;
  onKeepGoing: () => void;
  onDiscard: () => void;
}

/** Shown when a workout was left open for over six hours. */
export const RecoveryBanner: React.FC<RecoveryBannerProps> = ({
  onFinishAtLastSet,
  onKeepGoing,
  onDiscard,
}) => (
  <View style={styles.recovery} testID="recovery-banner">
    <Text style={styles.recoveryText}>
      This workout was left open for over 6 hours. Finish it at your last completed set?
    </Text>
    <View style={styles.recoveryActions}>
      <Pressable
        onPress={onFinishAtLastSet}
        style={styles.recoveryPrimary}
        accessibilityRole="button"
        accessibilityLabel="Finish at last completed set"
      >
        <Text style={styles.recoveryPrimaryText}>Finish at last set</Text>
      </Pressable>
      <Pressable
        onPress={onKeepGoing}
        style={styles.recoveryGhost}
        accessibilityRole="button"
        accessibilityLabel="Keep going"
      >
        <Text style={styles.recoveryGhostText}>Keep going</Text>
      </Pressable>
      <Pressable
        onPress={onDiscard}
        style={styles.recoveryGhost}
        accessibilityRole="button"
        accessibilityLabel="Discard workout"
      >
        <Text style={[styles.recoveryGhostText, styles.recoveryDiscardText]}>Discard</Text>
      </Pressable>
    </View>
  </View>
);

export interface VolumeDeltaBarProps {
  liveVolumeKg: number;
  previousVolumeKg: number;
  weightUnit: WeightUnit;
}

/** Session volume against the previous run of the same routine. */
export const VolumeDeltaBar: React.FC<VolumeDeltaBarProps> = ({
  liveVolumeKg,
  previousVolumeKg,
  weightUnit,
}) => {
  const up = liveVolumeKg >= previousVolumeKg;
  const diff = kgToDisplay(liveVolumeKg - previousVolumeKg, weightUnit);
  const pct =
    previousVolumeKg > 0
      ? ` (${up ? '+' : ''}${(((liveVolumeKg - previousVolumeKg) / previousVolumeKg) * 100).toFixed(1)}%)`
      : '';
  return (
    <View style={styles.delta} testID="vs-last-bar">
      <View
        style={styles.deltaVolume}
        accessible
        accessibilityLabel={`Session volume: ${kgToDisplay(liveVolumeKg, weightUnit)} ${weightUnit}`}
      >
        <Text style={styles.deltaLabel}>Session volume: </Text>
        <NumberRoll value={kgToDisplay(liveVolumeKg, weightUnit)} style={styles.deltaLabel} />
        <Text style={styles.deltaLabel}> {weightUnit}</Text>
      </View>
      <Text style={[styles.deltaDiff, !up && styles.deltaDown]}>
        {up ? '+' : ''}
        {diff} {weightUnit}
        {pct} vs last
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  recovery: {
    backgroundColor: Colors.warningLight,
    borderBottomWidth: 1,
    borderBottomColor: Colors.warningBorder,
    padding: 12,
    gap: 8,
  },
  recoveryText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    lineHeight: 20,
    color: Colors.warningDark,
  },
  recoveryActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  recoveryPrimary: {
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.warningDark,
  },
  recoveryPrimaryText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.onPrimary,
  },
  recoveryGhost: {
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.warningBorder,
  },
  recoveryGhostText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  recoveryDiscardText: {
    color: Colors.dangerDark,
  },
  delta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: Colors.trainingLight,
  },
  deltaVolume: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  deltaLabel: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.trainingDark,
  },
  deltaDiff: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    color: Colors.trainingDark,
  },
  deltaDown: {
    color: Colors.textSecondary,
  },
});
