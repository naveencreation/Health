import React from 'react';
import { StyleSheet, View, Text } from 'react-native';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { fmtInt, formatTime12h } from '@/utils/format';

export interface StepSessionSummaryProps {
  steps: number;
  durationMinutes: number;
  caloriesBurned: number;
  distanceKm: number;
  /** ISO time shown first on the detail line; omit for a day total */
  loggedAt?: string;
  /** Estimated breakdown of the daily total: the steps get a "~" */
  estimated?: boolean;
  /** Show the time on the detail line (default true); it stays in the accessibility label */
  showTime?: boolean;
}

/** One step session in words: "161 steps" over "8:10 AM · 11 min · 6 kcal · 0.1 km". */
export const StepSessionSummary: React.FC<StepSessionSummaryProps> = ({
  steps,
  durationMinutes,
  caloriesBurned,
  distanceKm,
  loggedAt,
  estimated = false,
  showTime = true,
}) => {
  const time = loggedAt ? formatTime12h(loggedAt) : '';
  const metrics = [
    `${fmtInt(durationMinutes)} min`,
    `${fmtInt(caloriesBurned)} kcal`,
    `${distanceKm.toFixed(1)} km`,
  ];
  const fullDetail = [time, ...metrics].filter(Boolean).join(' · ');
  const detail = showTime ? fullDetail : metrics.join(' · ');

  return (
    <View style={styles.wrap}>
      <View
        style={styles.stepsRow}
        accessible
        accessibilityLabel={`${fmtInt(steps)} steps${estimated ? ' (estimated breakdown)' : ''}, ${fullDetail}`}
      >
        <Text style={styles.stepsValue} numberOfLines={1}>
          {estimated ? '~' : ''}
          {fmtInt(steps)}
        </Text>
        <Text style={styles.stepsUnit}> steps</Text>
      </View>
      <Text style={styles.detail} numberOfLines={1}>
        {detail}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    justifyContent: 'center',
  },
  stepsRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  stepsValue: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 16,
    color: Colors.textPrimary,
    letterSpacing: -0.2,
  },
  stepsUnit: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  detail: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
});
