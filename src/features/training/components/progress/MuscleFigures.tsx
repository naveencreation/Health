import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { BodyMap } from '../BodyMap';
import { MuscleId } from '../../types/training.types';

/** Front and back body maps side by side, painted by heat tier (0..4). */
export const MuscleFigures: React.FC<{
  tiers: Partial<Record<MuscleId, 0 | 1 | 2 | 3 | 4>>;
  sex?: 'male' | 'female';
  height?: number;
  onSelect?: (m: MuscleId) => void;
  testID?: string;
}> = ({ tiers, sex = 'male', height = 230, onSelect, testID }) => (
  <View style={styles.row} testID={testID}>
    {(['front', 'back'] as const).map(side => (
      <BodyMap
        key={side}
        sex={sex}
        side={side}
        mode="heat"
        heatTiers={tiers}
        height={height}
        onToggleMuscle={onSelect}
      />
    ))}
  </View>
);

export const HeatLegend: React.FC<{ low: string; high: string }> = ({ low, high }) => (
  <View style={styles.legend} accessible accessibilityLabel={`${low} to ${high}`}>
    <Text style={styles.legendText}>{low}</Text>
    {[
      Colors.trainingHeat0,
      Colors.trainingBorder,
      Colors.trainingHeat2,
      Colors.trainingSecondary,
      Colors.training,
    ].map(c => (
      <View key={c} style={[styles.swatch, { backgroundColor: c }]} />
    ))}
    <Text style={styles.legendText}>{high}</Text>
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  legend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  legendText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 11,
    color: Colors.textSecondary,
    marginHorizontal: 4,
  },
  swatch: { width: 22, height: 10, borderRadius: 3 },
});
