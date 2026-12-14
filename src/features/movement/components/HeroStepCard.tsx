import React, { useRef, useState, useImperativeHandle, forwardRef } from 'react';
import Animated from 'react-native-reanimated';
import { usePopIn } from '@/hooks/usePopIn';
import { View, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useDailyLog } from '@/context';
import { useMovement } from '../hooks/useMovement';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { fmtInt } from '@/utils/format';
import { NumberRoll } from '@/components/motion/NumberRoll';
import { StepGaugeVisualizer, StepGaugeVisualizerRef } from './StepGaugeVisualizer';

const formatOfGoal = (n: number) => `${n}% of goal`;

/** "Goal Smashed!" pill: pops in when the goal is reached after mount (no haptic; the gauge pulse owns it). */
const GoalPill: React.FC<{ animate: boolean; percent: number; resetKey?: string }> = ({
  animate,
  percent,
  resetKey,
}) => {
  const popStyle = usePopIn(animate, resetKey);
  return (
    <Animated.View style={[styles.celebrationPill, popStyle]}>
      <Ionicons name="sparkles" size={12} color="#B45309" />
      <Text style={styles.celebrationText}>Goal Smashed! ({percent}%)</Text>
    </Animated.View>
  );
};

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

    const { selectedDate } = useDailyLog();
    const gaugeRef = useRef<StepGaugeVisualizerRef>(null);

    useImperativeHandle(ref, () => ({
      triggerSquish: () => gaugeRef.current?.triggerSquish(),
    }));

    const isGoalMet = currentSteps >= goalSteps && goalSteps > 0;
    // Whether the goal was already met when this day came into view; reset on a date change so a
    // day that is already complete never pops its pill
    const [metBaseline, setMetBaseline] = useState({ date: selectedDate, met: isGoalMet });
    if (metBaseline.date !== selectedDate) setMetBaseline({ date: selectedDate, met: isGoalMet });
    const goalMetAtMount = metBaseline.met;
    const percentOfGoal = goalSteps > 0 ? Math.round((currentSteps / goalSteps) * 100) : 0;

    return (
      <View style={[styles.card, style]}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardEyebrow}>DAILY STEP GOAL</Text>
          {isGoalMet ? (
            <GoalPill animate={!goalMetAtMount} percent={percentOfGoal} resetKey={selectedDate} />
          ) : (
            <View style={styles.progressPill}>
              <NumberRoll
                value={percentOfGoal}
                format={formatOfGoal}
                style={styles.progressPillText}
              />
            </View>
          )}
        </View>

        <StepGaugeVisualizer
          ref={gaugeRef}
          currentSteps={currentSteps}
          maxSteps={goalSteps}
          activeColor={Colors.steps}
          onPressGoal={onOpenGoalModal}
          resetKey={selectedDate}
        />

        <View style={styles.divider} />

        <View style={styles.metricsBar}>
          <View style={styles.metricItem}>
            <View style={[styles.metricIconCircle, { backgroundColor: Colors.stepsLight }]}>
              <Ionicons name="time" size={15} color={Colors.steps} />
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
              {fmtInt(stepBurnKcal)} kcal
            </Text>
            <Text style={styles.metricLabel}>CALORIES</Text>
          </View>

          <View style={styles.verticalDivider} />

          <View style={styles.metricItem}>
            <View style={[styles.metricIconCircle, { backgroundColor: Colors.stepsTrack }]}>
              <Ionicons name="navigate" size={15} color={Colors.steps} />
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
