import React from 'react';
import { fmtDuration } from '@/utils/format';
import { View, Text, StyleSheet } from 'react-native';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import {
  FootstepsOutlineSvg,
  ClockOutlineSvg,
  FlameOutlineSvg,
  LocationPinOutlineSvg,
} from '@/features/movement/components/StepOutlineIcons';

export interface StepTotalSummaryCardProps {
  totalSteps: number;
  totalDurationMinutes: number;
  totalCalories: number;
  totalDistanceKm: number;
  subtitle?: string;
}

export const StepTotalSummaryCard: React.FC<StepTotalSummaryCardProps> = ({
  totalSteps,
  totalDurationMinutes: duration,
  totalCalories: calories,
  totalDistanceKm: distance,
  subtitle = 'Total steps all the time',
}) => {
  return (
    <View style={styles.cardContainer}>
      <View style={styles.topSection}>
        <View style={styles.topNumberRow}>
          <FootstepsOutlineSvg size={30} color={Colors.steps} strokeWidth={1.8} />
          <Text style={styles.bigNumberText}>{totalSteps.toLocaleString('en-US')}</Text>
        </View>
        <Text style={styles.subtitleText}>{subtitle}</Text>
      </View>

      <View style={styles.horizontalDivider} />

      <View style={styles.bottomMetricsRow}>
        <View style={styles.metricCol}>
          <ClockOutlineSvg size={24} color={Colors.stepsDark} strokeWidth={1.8} />
          <Text style={styles.metricValueText}>
            {fmtDuration(duration, { keepZeroMinutes: true })}
          </Text>
          <Text style={styles.metricLabelText}>time</Text>
        </View>

        <View style={styles.verticalDivider} />

        <View style={styles.metricCol}>
          <FlameOutlineSvg size={24} color={Colors.primary} strokeWidth={1.8} />
          <Text style={styles.metricValueText}>{calories.toLocaleString('en-US')}</Text>
          <Text style={styles.metricLabelText}>kcal</Text>
        </View>

        <View style={styles.verticalDivider} />

        <View style={styles.metricCol}>
          <LocationPinOutlineSvg size={24} color={Colors.stepsSecondary} strokeWidth={1.8} />
          <Text style={styles.metricValueText}>{distance.toFixed(2)}</Text>
          <Text style={styles.metricLabelText}>km</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    paddingVertical: 22,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowOpacity: 0,
    elevation: 0,
    marginBottom: 16,
  },
  topSection: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  topNumberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  bigNumberText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 34,
    color: Colors.textPrimary,
    letterSpacing: -0.5,
  },
  subtitleText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: 6,
    textAlign: 'center',
  },
  horizontalDivider: {
    height: 1,
    backgroundColor: Colors.surfaceContainer,
    marginVertical: 18,
    marginHorizontal: 4,
  },
  bottomMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metricCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricValueText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 19,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
    marginTop: 8,
    marginBottom: 2,
  },
  metricLabelText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    color: Colors.textMuted,
  },
  verticalDivider: {
    width: 1,
    height: 48,
    backgroundColor: Colors.surfaceContainer,
  },
});

export default StepTotalSummaryCard;
