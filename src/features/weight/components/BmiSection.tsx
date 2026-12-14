import React from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { BMIGaugeCard } from './BMIGaugeCard';
import { useWeight } from '../hooks/useWeight';

export interface BmiSectionProps {
  /** Gauge without its card (the BMI screen) */
  embedded?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** The BMI behind the Today tile: value, category, scale, what it means and the height used. */
export const BmiSection: React.FC<BmiSectionProps> = ({ embedded = false, style }) => {
  const { bmi, heightCm, currentWeightKg, displayCurrentWeight, unit, lastWeighInLabel } =
    useWeight();

  if (bmi === null || !heightCm) {
    return (
      <View style={[styles.emptyCard, style]} testID="bmi-section-empty">
        <Text style={styles.title}>BMI</Text>
        <Text style={styles.note}>
          Add your height in My goals to see your BMI. It is worked out from your height and your
          latest weight.
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.wrap, style]} testID="bmi-section">
      <BMIGaugeCard
        weightKg={currentWeightKg}
        heightCm={heightCm}
        embedded={embedded}
        style={styles.gauge}
      />
      <Text style={styles.note}>
        BMI compares weight with height. It is a rough screening guide and does not tell muscle from
        fat.
      </Text>
      <Text style={styles.meta}>
        Based on {displayCurrentWeight} {unit}
        {lastWeighInLabel ? ` (weighed ${lastWeighInLabel})` : ' (profile weight)'} and a height of{' '}
        {Math.round(heightCm)} cm.
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    marginHorizontal: 16,
    marginTop: 14,
  },
  gauge: {
    marginBottom: 10,
  },
  emptyCard: {
    marginHorizontal: 16,
    marginTop: 14,
    padding: 20,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
    elevation: 0,
  },
  title: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 17,
    color: Colors.textPrimary,
    letterSpacing: -0.2,
    marginBottom: 6,
  },
  note: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.textSecondary,
  },
  meta: {
    marginTop: 6,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    lineHeight: 16,
    color: Colors.textSecondary,
  },
});
