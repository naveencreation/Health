import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { PressableScale } from '@/components/motion/PressableScale';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';
import { usePopIn } from '@/hooks/usePopIn';
import { Layout, MotionCurves, MotionDurations } from '@/theme/motion';
import { Ionicons } from '@expo/vector-icons';
import { useHydration } from '../hooks/useHydration';
import { WaterGaugeVisualizer } from './WaterGaugeVisualizer';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { countsTowardWater, getBeverageName } from '../services/beverages';
import { DEFAULT_BEVERAGE, DEFAULT_CUP_ML } from '../services/hydrationPrefs';
import { renderBeverageIconElement } from './beverageIcons';

const CHIP_RISE_PX = 12;

/** "Daily goal achieved" pill: pops in when it appears after mount (no haptic; the gauge pulse owns it). */
const GoalPill: React.FC<{ animate: boolean; label: string; resetKey?: string }> = ({
  animate,
  label,
  resetKey,
}) => {
  const popStyle = usePopIn(animate, resetKey);
  return (
    <Animated.View style={[styles.goalAchievedPill, popStyle]}>
      <Ionicons name="checkmark-circle" size={13} color="#059669" />
      <Text style={styles.goalAchievedText}>{label}</Text>
    </Animated.View>
  );
};

export interface HeroDropletCardProps {
  currentWater?: number;
  goalWater?: number;
  cupSize?: number;
  beverageType?: string;
  isFutureDate?: boolean;
  onOpenGoalModal?: () => void;
  onOpenCupSelector?: () => void;
  onDrink?: (amount: number, beverage: string) => void;
  onDeduct?: (amount: number, beverage?: string) => void;
  style?: StyleProp<ViewStyle>;
}

export const HeroDropletCard: React.FC<HeroDropletCardProps> = ({
  currentWater: propWater,
  goalWater: propGoal,
  cupSize = DEFAULT_CUP_ML,
  beverageType = DEFAULT_BEVERAGE,
  isFutureDate = false,
  onOpenGoalModal,
  onOpenCupSelector,
  onDrink,
  onDeduct,
  style,
}) => {
  const { date, currentWaterMl, loggedTotalMl, targetWaterMl, waterEntries } = useHydration();

  const currentWater = typeof propWater === 'number' ? propWater : currentWaterMl;

  const goalWater = typeof propGoal === 'number' ? propGoal : targetWaterMl;

  const isGoalMet = currentWater >= goalWater;

  const hasMatchingBeverage = useMemo(() => {
    if (!waterEntries || waterEntries.length === 0) {
      return loggedTotalMl > 0;
    }
    const targetType = (beverageType || 'water').toLowerCase();
    return waterEntries.some(
      e => (e.beverageType || 'water').toLowerCase() === targetType && e.amountMl > 0
    );
  }, [waterEntries, beverageType, loggedTotalMl]);

  const canDeduct = hasMatchingBeverage && loggedTotalMl > 0 && !isFutureDate;

  const reduced = useReducedMotionPref();
  // Whether the goal was already met when this day came into view: only a goal met while looking
  // at the day pops in. Reset when the selected date changes, so a day already complete never pops.
  const [metBaseline, setMetBaseline] = useState({ date, met: isGoalMet });
  if (metBaseline.date !== date) setMetBaseline({ date, met: isGoalMet });
  const goalMetAtMount = metBaseline.met;
  const [chipLabel, setChipLabel] = useState<string | null>(null);
  const chipProgress = useSharedValue(1);

  // A3: a "+250 mL" chip rises 12 px and fades over 180 ms (nothing under reduced motion)
  const playChip = useCallback(
    (label: string) => {
      if (reduced) return;
      setChipLabel(label);
      chipProgress.set(0);
      chipProgress.set(
        withTiming(1, { duration: MotionDurations.standard, easing: MotionCurves.easeOut })
      );
    },
    [chipProgress, reduced]
  );

  const chipStyle = useAnimatedStyle(() => ({
    opacity: 1 - chipProgress.value,
    transform: [{ translateY: -CHIP_RISE_PX * chipProgress.value }],
  }));

  const handlePressDrink = () => {
    if (isFutureDate) return;
    playChip(`+${cupSize} mL`);
    onDrink?.(cupSize, beverageType);
  };

  const handlePressDeduct = () => {
    if (!canDeduct) return;
    onDeduct?.(cupSize, beverageType);
  };

  return (
    <Animated.View style={[styles.card, style]} layout={reduced ? undefined : Layout.reflow()}>
      <WaterGaugeVisualizer
        currentWater={currentWater}
        maxWater={goalWater}
        activeColor={Colors.water}
        onPressGoal={onOpenGoalModal}
        resetKey={date}
      />

      {/* 2. Hydration Goal Celebration Status (shown only when goal is achieved) */}
      {isGoalMet && (
        <GoalPill
          animate={!goalMetAtMount}
          resetKey={date}
          label={
            currentWater > goalWater
              ? `Goal achieved! (+${currentWater - goalWater} mL)`
              : 'Daily goal achieved! 🎉'
          }
        />
      )}

      <Animated.View style={styles.stepperTrioRow} layout={reduced ? undefined : Layout.reflow()}>
        <PressableScale
          size="small"
          haptic="light"
          style={[styles.stepperMinusBtn, !canDeduct && styles.btnDisabled]}
          onPress={handlePressDeduct}
          disabled={!canDeduct}
          accessibilityRole="button"
          accessibilityLabel={
            canDeduct
              ? `Deduct ${cupSize} mL ${getBeverageName(beverageType)}`
              : 'Deduct water button disabled'
          }
        >
          <Ionicons name="remove" size={20} color={canDeduct ? Colors.water : Colors.textMuted} />
        </PressableScale>

        <PressableScale
          size="small"
          style={styles.cupSelectorPill}
          onPress={onOpenCupSelector}
          accessibilityRole="button"
          accessibilityLabel={`Container size ${cupSize} mL, beverage ${getBeverageName(beverageType)}. Tap to change.`}
        >
          <View style={styles.cupIconBox}>
            {renderBeverageIconElement(beverageType, 18, Colors.water)}
          </View>
          <Text style={styles.cupSizeText} numberOfLines={1}>
            {cupSize} mL
          </Text>
          <Ionicons name="chevron-down" size={16} color={Colors.water} style={styles.cupChevron} />
        </PressableScale>

        <View style={styles.plusWrap}>
          {chipLabel ? (
            <Animated.View style={[styles.addChip, chipStyle]} pointerEvents="none">
              <Text style={styles.addChipText}>{chipLabel}</Text>
            </Animated.View>
          ) : null}
          <PressableScale
            size="small"
            haptic="light"
            style={[styles.stepperPlusBtn, isFutureDate && styles.btnDisabled]}
            onPress={handlePressDrink}
            disabled={isFutureDate}
            accessibilityRole="button"
            accessibilityLabel={`Add ${cupSize} mL ${getBeverageName(beverageType)}`}
          >
            <Ionicons name="add" size={20} color="#FFFFFF" />
          </PressableScale>
        </View>
      </Animated.View>
      {!countsTowardWater(beverageType) && (
        <Text style={styles.noWaterNote}>{"Doesn't count toward water"}</Text>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderCurve: 'continuous',
    paddingTop: 14,
    paddingBottom: 16,
    paddingHorizontal: 10,
    alignItems: 'center',
    marginHorizontal: 16,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
    shadowOpacity: 0,
    elevation: 0,
  },
  goalAchievedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 14,
    borderCurve: 'continuous',
    marginTop: 6,
  },
  goalAchievedText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: '#059669',
  },
  noWaterNote: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 8,
  },
  stepperTrioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(15, 23, 42, 0.05)',
    width: '100%',
  },
  stepperMinusBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#BAE6FD',
  },
  cupSelectorPill: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: '#F0F9FF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#BAE6FD',
    gap: 6,
  },
  cupIconBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  cupSizeText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  cupChevron: {
    marginLeft: -1,
  },
  stepperPlusBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: Colors.water,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plusWrap: {
    alignItems: 'center',
  },
  addChip: {
    position: 'absolute',
    bottom: 48,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.water,
    elevation: 0,
  },
  addChipText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    color: '#FFFFFF',
  },
  btnDisabled: {
    borderColor: Colors.borderInset,
    backgroundColor: Colors.surfaceLow,
    opacity: 0.45,
    shadowOpacity: 0,
    elevation: 0,
  },
});
