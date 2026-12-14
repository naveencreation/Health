import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Pressable, StyleProp, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useHydration } from '../hooks/useHydration';
import { WaterGaugeVisualizer } from './WaterGaugeVisualizer';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { countsTowardWater, getBeverageName } from '../services/beverages';
import { DEFAULT_BEVERAGE, DEFAULT_CUP_ML } from '../services/hydrationPrefs';
import { renderBeverageIconElement } from './beverageIcons';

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
  const { currentWaterMl, loggedTotalMl, targetWaterMl, waterEntries } = useHydration();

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

  const handlePressDrink = () => {
    if (isFutureDate) return;
    onDrink?.(cupSize, beverageType);
  };

  const handlePressDeduct = () => {
    if (!canDeduct) return;
    onDeduct?.(cupSize, beverageType);
  };

  return (
    <View style={[styles.card, style]}>
      <WaterGaugeVisualizer
        currentWater={currentWater}
        maxWater={goalWater}
        activeColor={Colors.water}
        onPressGoal={onOpenGoalModal}
      />

      {/* 2. Hydration Goal Celebration Status (shown only when goal is achieved) */}
      {isGoalMet && (
        <View style={styles.goalAchievedPill}>
          <Ionicons name="checkmark-circle" size={13} color={Colors.successDark} />
          <Text style={styles.goalAchievedText}>
            {currentWater > goalWater
              ? `Goal achieved! (+${currentWater - goalWater} mL)`
              : 'Daily goal achieved! 🎉'}
          </Text>
        </View>
      )}

      <View style={styles.stepperTrioRow}>
        <Pressable
          style={({ pressed }) => [
            styles.stepperMinusBtn,
            !canDeduct && styles.btnDisabled,
            pressed && canDeduct && styles.btnPressed,
          ]}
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
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.cupSelectorPill, pressed && styles.btnPressed]}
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
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.stepperPlusBtn,
            isFutureDate && styles.btnDisabled,
            pressed && !isFutureDate && styles.btnPressed,
          ]}
          onPress={handlePressDrink}
          disabled={isFutureDate}
          accessibilityRole="button"
          accessibilityLabel={`Add ${cupSize} mL ${getBeverageName(beverageType)}`}
        >
          <Ionicons name="add" size={20} color={Colors.textInverse} />
        </Pressable>
      </View>
      {!countsTowardWater(beverageType) && (
        <Text style={styles.noWaterNote}>{"Doesn't count toward water"}</Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    paddingTop: 14,
    paddingBottom: 16,
    paddingHorizontal: 10,
    alignItems: 'center',
    marginHorizontal: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowOpacity: 0,
    elevation: 0,
  },
  goalAchievedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.successLight,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 14,
    borderCurve: 'continuous',
    marginTop: 6,
  },
  goalAchievedText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.successDark,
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
    borderTopColor: Colors.border,
    width: '100%',
  },
  stepperMinusBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Colors.waterBorder,
  },
  cupSelectorPill: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: Colors.waterLight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Colors.waterBorder,
    gap: 6,
  },
  cupIconBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  cupSizeText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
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
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  btnDisabled: {
    borderColor: Colors.borderInset,
    backgroundColor: Colors.surfaceLow,
    opacity: 0.45,
    shadowOpacity: 0,
    elevation: 0,
  },
});
