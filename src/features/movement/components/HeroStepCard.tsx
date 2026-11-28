import React, { useRef, useImperativeHandle, forwardRef } from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useMovement } from '../hooks/useMovement';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { StepGaugeVisualizer, StepGaugeVisualizerRef } from './StepGaugeVisualizer';

export interface HeroStepCardRef {
  triggerSquish: () => void;
}

export interface HeroStepCardProps {
  onOpenGoalModal?: () => void;
  style?: StyleProp<ViewStyle>;
}

export const HeroStepCard = forwardRef<HeroStepCardRef, HeroStepCardProps>(
  ({ onOpenGoalModal, style }, ref) => {
    const {
      steps: currentSteps,
      stepGoal: goalSteps,
      distanceKm,
      stepBurnKcal,
      activeMinutes,
    } = useMovement();

    const gaugeRef = useRef<StepGaugeVisualizerRef>(null);

    useImperativeHandle(ref, () => ({
      triggerSquish: () => gaugeRef.current?.triggerSquish(),
    }));

    const isGoalMet = currentSteps >= goalSteps && goalSteps > 0;
    const percentOfGoal = goalSteps > 0 ? Math.round((currentSteps / goalSteps) * 100) : 0;

    return (
      <View style={[styles.card, style]}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardEyebrow}>DAILY STEP GOAL</Text>
          {isGoalMet ? (
            <View style={styles.celebrationPill}>
              <Ionicons name="sparkles" size={12} color="#B45309" />
              <Text style={styles.celebrationText}>Goal Smashed! ({percentOfGoal}%)</Text>
            </View>
          ) : (
            <View style={styles.progressPill}>
              <Text style={styles.progressPillText}>{percentOfGoal}% of goal</Text>
            </View>
          )}
        </View>

        <StepGaugeVisualizer
          ref={gaugeRef}
          currentSteps={currentSteps}
          maxSteps={goalSteps}
          activeColor={Colors.steps}
          onPressGoal={onOpenGoalModal}
        />

        <View style={styles.divider} />

        <View style={styles.metricsBar}>
          <View style={styles.metricItem}>
            <View style={[styles.metricIconCircle, { backgroundColor: Colors.stepsTrack }]}>
              <Ionicons name="footsteps" size={15} color={Colors.steps} />
            </View>
            <Text style={styles.metricValue} numberOfLines={1}>
              {currentSteps.toLocaleString()}
            </Text>
            <Text style={styles.metricLabel}>STEPS</Text>
          </View>

          <View style={styles.verticalDivider} />

          <View style={styles.metricItem}>
            <View style={[styles.metricIconCircle, { backgroundColor: Colors.waterTrack }]}>
              <Ionicons name="time" size={15} color={Colors.water} />
            </View>
            <Text style={styles.metricValue} numberOfLines={1}>
              {activeMinutes} min
            </Text>
            <Text style={styles.metricLabel}>TIME</Text>
          </View>

          <View style={styles.verticalDivider} />

          <View style={styles.metricItem}>
            <View style={[styles.metricIconCircle, { backgroundColor: Colors.stepsLight }]}>
              <Ionicons name="flame" size={15} color={Colors.steps} />
            </View>
            <Text style={styles.metricValue} numberOfLines={1}>
              {stepBurnKcal} kcal
            </Text>
            <Text style={styles.metricLabel}>CALORIES</Text>
          </View>

          <View style={styles.verticalDivider} />

          <View style={styles.metricItem}>
            <View style={[styles.metricIconCircle, { backgroundColor: Colors.proteinLight }]}>
              <Ionicons name="navigate" size={15} color={Colors.proteinDark} />
            </View>
            <Text style={styles.metricValue} numberOfLines={1}>
              {distanceKm} km
            </Text>
            <Text style={styles.metricLabel}>DISTANCE</Text>
          </View>
        </View>
      </View>
    );
  }
);
HeroStepCard.displayName = 'HeroStepCard';

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
    paddingTop: 18,
    paddingBottom: 20,
    paddingHorizontal: 16,
    marginHorizontal: 16,
    shadowOpacity: 0,
    elevation: 0,
    marginBottom: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    marginBottom: 6,
  },
  cardEyebrow: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    color: Colors.textSecondary,
    letterSpacing: 0.8,
  },
  progressPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 14,
    borderCurve: 'continuous',
    backgroundColor: Colors.surfaceInset,
  },
  progressPillText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 11,
    color: Colors.textSlate600,
  },
  celebrationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 14,
    borderCurve: 'continuous',
    backgroundColor: Colors.carbsLight,
  },
  celebrationText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    color: Colors.carbsDark,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.surfaceInset,
    marginHorizontal: 8,
    marginTop: 8,
    marginBottom: 16,
  },
  metricsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  metricItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  metricValue: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.textPrimary,
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  metricLabel: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 10,
    color: Colors.textMuted,
    letterSpacing: 0.5,
    marginTop: 2,
    textAlign: 'center',
  },
  verticalDivider: {
    width: 1,
    height: 36,
    backgroundColor: Colors.surfaceInset,
  },
});
