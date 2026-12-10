import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, StyleProp, ViewStyle } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useWeight } from '../hooks/useWeight';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { fmtSignedDelta } from '@/utils/format';
import { kgToDisplay } from '@/utils/units';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import { MotionCurves, MotionDurations } from '@/theme/motion';

export interface HeroWeightCardProps {
  onOpenUpdateModal?: () => void;
  style?: StyleProp<ViewStyle>;
}

const MIN_VISIBLE_PROGRESS_PCT = 4;

export const HeroWeightCard: React.FC<HeroWeightCardProps> = ({ onOpenUpdateModal, style }) => {
  const {
    unit,
    lastWeighInLabel,
    hasDelta,
    deltaKg,
    deltaSinceLabel,
    displayCurrentWeight: displayCurrent,
    displayStartWeight: displayStart,
    displayTargetWeight: displayGoal,
    isLoss,
    isGain,
    progressPercent,
  } = useWeight();

  // A sliver stays visible once any progress has been made
  const progressPct = progressPercent > 0 ? Math.max(MIN_VISIBLE_PROGRESS_PCT, progressPercent) : 0;

  const reducedMotion = useMotionPreference();
  const progressSV = useSharedValue(0);

  useEffect(() => {
    progressSV.value = reducedMotion
      ? progressPct
      : withTiming(progressPct, {
          duration: MotionDurations.standard,
          easing: MotionCurves.easeOut,
        });
  }, [progressPct, progressSV, reducedMotion]);

  const animatedBarStyle = useAnimatedStyle(() => ({
    width: `${progressSV.value}%`,
  }));

  return (
    <View style={[styles.card, style]}>
      <Text style={styles.cardTitle}>Current weight</Text>
      <Text style={styles.subtitle}>
        {lastWeighInLabel
          ? `Last weigh-in ${lastWeighInLabel}`
          : 'From your profile. Log a weigh-in to track it.'}
      </Text>

      <View style={styles.metricRow}>
        <View style={styles.weightTextGroup}>
          <Text style={styles.weightValueText}>{displayCurrent}</Text>
          <Text style={styles.weightUnitText}>{unit}</Text>
        </View>

        {hasDelta ? (
          <View style={styles.deltaBadge}>
            <View
              style={[
                styles.deltaIconCircle,
                isLoss && styles.deltaIconCircleLoss,
                isGain && styles.deltaIconCircleGain,
              ]}
            >
              <Ionicons name={isGain ? 'chevron-up' : 'chevron-down'} size={12} color="#FFFFFF" />
            </View>
            <View>
              <Text
                style={[
                  styles.deltaText,
                  isLoss && styles.deltaTextLoss,
                  isGain && styles.deltaTextGain,
                ]}
              >
                {fmtSignedDelta(kgToDisplay(deltaKg, unit), unit)}
              </Text>
              <Text style={styles.deltaCaption}>{deltaSinceLabel}</Text>
            </View>
          </View>
        ) : null}
      </View>

      <View
        style={styles.progressTrack}
        accessibilityRole="progressbar"
        accessibilityLabel="Progress to goal weight"
        accessibilityValue={{ min: 0, max: 100, now: progressPercent }}
      >
        <Animated.View style={[styles.progressFill, animatedBarStyle]} />
      </View>

      <View style={styles.footerRow}>
        <Text style={styles.footerLabel}>
          Starting:{' '}
          <Text style={styles.footerValue}>
            {displayStart} {unit}
          </Text>
        </Text>
        <Text style={styles.footerLabel}>
          Goal:{' '}
          <Text style={styles.footerValue}>
            {displayGoal} {unit}
          </Text>
        </Text>
      </View>

      <Pressable
        style={({ pressed }) => [styles.updateButton, pressed && styles.updateButtonPressed]}
        onPress={onOpenUpdateModal}
        accessibilityRole="button"
        accessibilityLabel="Log weigh-in"
      >
        <Text style={styles.updateButtonText}>Log weigh-in</Text>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderCurve: 'continuous',
    padding: 20,
    marginHorizontal: 16,
    marginTop: 14,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
    shadowOpacity: 0,
    elevation: 0,
  },
  cardTitle: {
    fontSize: 17,
    fontFamily: Fonts.urbanist.bold,
    color: '#0F172A',
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 13,
    fontFamily: Fonts.urbanist.medium,
    color: Colors.textSecondary,
    marginBottom: 6,
  },
  deltaCaption: {
    fontSize: 11,
    fontFamily: Fonts.urbanist.medium,
    color: Colors.textSecondary,
  },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  weightTextGroup: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  weightValueText: {
    fontSize: 36,
    fontFamily: Fonts.urbanist.bold,
    color: '#0F172A',
    letterSpacing: -0.6,
  },
  weightUnitText: {
    fontSize: 16,
    fontFamily: Fonts.urbanist.medium,
    color: '#64748B',
    marginLeft: 4,
  },
  deltaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
    gap: 6,
  },
  deltaBadgeLoss: {},
  deltaBadgeGain: {},
  deltaIconCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#10B981', // Emerald 500
    alignItems: 'center',
    justifyContent: 'center',
  },
  deltaIconCircleLoss: {
    backgroundColor: '#10B981',
  },
  deltaIconCircleGain: {
    backgroundColor: Colors.weight,
  },
  deltaText: {
    fontSize: 13,
    fontFamily: Fonts.urbanist.semiBold,
    color: '#10B981',
  },
  deltaTextLoss: {
    color: '#10B981',
  },
  deltaTextGain: {
    color: Colors.weight,
  },
  progressTrack: {
    height: 14,
    borderRadius: 7,
    backgroundColor: Colors.weightTrack,
    overflow: 'hidden',
    marginTop: 16,
    width: '100%',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.weight,
    borderRadius: 7,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  footerLabel: {
    fontSize: 13,
    fontFamily: Fonts.urbanist.medium,
    color: '#64748B',
  },
  footerValue: {
    color: '#0F172A',
    fontFamily: Fonts.urbanist.medium,
  },
  updateButton: {
    backgroundColor: Colors.weight,
    height: 52,
    borderRadius: 10,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    shadowOpacity: 0,
    elevation: 0,
  },
  updateButtonPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }],
  },
  updateButtonText: {
    fontSize: 16,
    fontFamily: Fonts.urbanist.bold,
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
});
