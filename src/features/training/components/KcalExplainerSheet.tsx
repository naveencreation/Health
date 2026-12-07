import React from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { BottomSheet } from '@/components/common/BottomSheet';
import { WorkoutSession } from '../types/training.types';

export interface KcalExplainerSheetProps {
  visible: boolean;
  session: WorkoutSession;
  addWorkoutKcalToBudget: boolean;
  onToggleAddToBudget?: (val: boolean) => void;
  onClose: () => void;
}

export const KcalExplainerSheet: React.FC<KcalExplainerSheetProps> = ({
  visible,
  session,
  addWorkoutKcalToBudget,
  onToggleAddToBudget,
  onClose,
}) => {
  const bmrDeduction = Math.max(0, session.estimatedGrossKcal - session.estimatedNetKcal);

  return (
    <BottomSheet visible={visible} onClose={onClose} title="How workout calories are estimated">
      <View style={styles.breakdownCard}>
        <Row
          label="Estimated gross burn (0.85 duty × MET)"
          value={`${session.estimatedGrossKcal} kcal`}
        />
        <Row label="− Resting BMR already in TDEE" value={`−${bmrDeduction} kcal`} />
        <Row label="= Estimated net strength burn" value={`${session.estimatedNetKcal} kcal`} />
        <Row
          label="− Overlap with Health Connect steps"
          value={`−${session.overlapStepsKcal} kcal`}
        />
        <View style={styles.divider} />
        <Row
          label={
            addWorkoutKcalToBudget ? 'Added to today’s budget' : 'Net active estimate (not added)'
          }
          value={`${session.countedKcal} kcal`}
          highlight
        />
      </View>

      <Text style={styles.disclaimer}>
        Calorify reads Health Connect step counts and hourly step windows (READ_STEPS) rather than
        direct calorimetry. Step-derived estimates overlapping your workout window are deducted so
        activity isn’t counted twice.
      </Text>

      <Text style={styles.disclaimer}>
        Your daily calorie budget uses your TDEE activity multiplier. Keeping add-back Off prevents
        double-counting when your multiplier already reflects regular training.
      </Text>

      {onToggleAddToBudget ? (
        <View style={styles.toggleRow}>
          <View style={styles.toggleCopy}>
            <Text style={styles.toggleTitle}>Add workout calories to budget</Text>
            <Text style={styles.toggleSub}>Can be changed anytime in Training Settings</Text>
          </View>
          <Switch
            value={addWorkoutKcalToBudget}
            onValueChange={onToggleAddToBudget}
            trackColor={{ false: Colors.border, true: Colors.training }}
            thumbColor={Colors.onPrimary}
          />
        </View>
      ) : null}
    </BottomSheet>
  );
};

const Row: React.FC<{ label: string; value: string; highlight?: boolean }> = ({
  label,
  value,
  highlight,
}) => (
  <View style={styles.line}>
    <Text style={[styles.lineLabel, highlight && styles.lineLabelBold]}>{label}</Text>
    <Text style={[styles.lineValue, highlight && styles.lineValueBold]}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  breakdownCard: {
    backgroundColor: Colors.surfaceContainer,
    borderRadius: ControlRadii.card,
    padding: 14,
    gap: 8,
    marginBottom: 12,
  },
  line: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  lineLabel: {
    flex: 1,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  lineLabelBold: {
    fontFamily: Fonts.urbanist.bold,
    color: Colors.textPrimary,
  },
  lineValue: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  lineValueBold: {
    fontFamily: Fonts.urbanist.bold,
    color: Colors.training,
    fontSize: 15,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: 2,
  },
  disclaimer: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.textSecondary,
    marginBottom: 10,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  toggleCopy: {
    flex: 1,
  },
  toggleTitle: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  toggleSub: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    color: Colors.textMuted,
  },
});
