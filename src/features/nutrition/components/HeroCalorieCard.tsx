import React, { useMemo, useState } from 'react';
import { allowanceKcal } from '@/services/domain/nutritionMath';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useDailyLog, useGoals } from '@/context';
import { BIOMETRIC_DEFAULTS } from '@/constants/biometricDefaults';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { NumberRoll } from '@/components/motion/NumberRoll';
import { LabelMorph } from '@/components/motion/LabelMorph';
import { PressableScale } from '@/components/motion/PressableScale';
import { ProgressFill, ProgressRing } from '@/components/motion/ProgressRing';

interface HeroCalorieCardProps {
  onEditGoal?: () => void;
}

const formatKcal = (n: number) => n.toLocaleString();

// 25 px link + 10 px above and below = 45 px target
const HIT_SLOP_GOAL = { top: 10, bottom: 10, left: 8, right: 8 };

const HeroCalorieCardComponent: React.FC<HeroCalorieCardProps> = ({ onEditGoal }) => {
  const {
    totalConsumed,
    totalBurned,
    remainingCalories,
    totalCarbs,
    totalProtein,
    totalFat,
    selectedDate,
  } = useDailyLog();
  const { userGoals } = useGoals();

  const initialWidth =
    Dimensions.get('window').width > 480 ? 448 : Dimensions.get('window').width - 32;
  const [cardWidth, setCardWidth] = useState(initialWidth);

  const budget = userGoals.dailyCalorieBudget || BIOMETRIC_DEFAULTS.dailyCalorieBudget;
  const eaten = totalConsumed ?? 0;
  const burned = totalBurned ?? 0;
  const calLeft = remainingCalories;

  const dialSize = Math.max(120, Math.min(150, cardWidth - 40 - 140));
  const strokeWidth = 12;
  // Allowance matches the "kcal left" number: budget + burned
  const progressRatio = Math.min(1, Math.max(0, eaten / allowanceKcal(budget, burned)));

  // Stable style so NumberRoll's memo holds
  const calLeftStyle = useMemo(
    () => [styles.calLeftNumber, dialSize < 140 && styles.calLeftNumberSmall],
    [dialSize]
  );

  const dialStrokeColor = calLeft < 0 ? Colors.primaryDark : Colors.primary;

  const targetCarbs = userGoals.targetCarbs || BIOMETRIC_DEFAULTS.targetCarbs;
  const targetProtein = userGoals.targetProtein || BIOMETRIC_DEFAULTS.targetProtein;
  const targetFat = userGoals.targetFat || BIOMETRIC_DEFAULTS.targetFat;

  const carbRatio = Math.min(1, Math.max(0, (totalCarbs || 0) / targetCarbs));
  const proteinRatio = Math.min(1, Math.max(0, (totalProtein || 0) / targetProtein));
  const fatRatio = Math.min(1, Math.max(0, (totalFat || 0) / targetFat));

  return (
    <View
      style={styles.card}
      onLayout={e => {
        const w = Math.round(e.nativeEvent.layout.width);
        if (w > 0 && Math.abs(w - cardWidth) > 3) {
          setCardWidth(w);
        }
      }}
    >
      <View style={styles.cardTopHeader}>
        <View style={styles.titleRow}>
          <Text style={styles.goalTitle}>Calories</Text>
          {onEditGoal ? (
            <PressableScale
              size="small"
              onPress={onEditGoal}
              style={styles.editBtn}
              hitSlop={HIT_SLOP_GOAL}
              accessibilityRole="button"
              accessibilityLabel={`Edit calorie goal, ${budget.toLocaleString()} kcal`}
            >
              <Text style={styles.goalText}>Goal {budget.toLocaleString()} kcal</Text>
              <Ionicons name="pencil-outline" size={14} color={Colors.textSecondary} />
            </PressableScale>
          ) : (
            <Text style={styles.goalText}>Goal {budget.toLocaleString()} kcal</Text>
          )}
        </View>
      </View>

      <View style={styles.slide}>
        <View style={styles.metricsBody}>
          <View style={styles.sideMetric}>
            <Text style={styles.metricLabel}>Eaten</Text>
            <NumberRoll
              value={eaten}
              format={formatKcal}
              style={styles.metricValueText}
              numberOfLines={1}
              adjustsFontSizeToFit
            />
            <Text style={styles.metricUnit}>kcal</Text>
          </View>

          <View style={styles.dialContainer}>
            <ProgressRing
              size={dialSize}
              strokeWidth={strokeWidth}
              progress={progressRatio}
              color={dialStrokeColor}
              trackColor={Colors.primaryLight}
              pulse={false}
            >
              <View style={styles.dialCenterContent}>
                <NumberRoll
                  value={Math.abs(calLeft)}
                  format={formatKcal}
                  style={calLeftStyle}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                />
                <LabelMorph
                  label={calLeft < 0 ? 'kcal over' : 'kcal left'}
                  style={styles.calLeftLabel}
                />
              </View>
            </ProgressRing>
          </View>

          <View style={styles.sideMetric}>
            <Text style={styles.metricLabel}>Burned</Text>
            <NumberRoll
              value={burned}
              format={formatKcal}
              style={styles.metricValueText}
              numberOfLines={1}
              adjustsFontSizeToFit
            />
            <Text style={styles.metricUnit}>kcal</Text>
          </View>
        </View>

        <View style={styles.macrosRow}>
          <View style={styles.macroItem}>
            <Text style={styles.macroName}>Carbs</Text>
            <ProgressFill
              progress={carbRatio}
              height={6}
              color={Colors.carbs}
              trackColor={Colors.carbsLight}
              pulse={false}
            />
            <Text style={styles.macroRatioText}>
              <Text style={styles.macroBoldVal}>{totalCarbs}</Text> / {targetCarbs} g
            </Text>
          </View>

          <View style={styles.macroItem}>
            <Text style={styles.macroName}>Protein</Text>
            <ProgressFill
              progress={proteinRatio}
              height={6}
              color={Colors.protein}
              trackColor={Colors.proteinLight}
              resetKey={selectedDate}
            />
            <Text style={styles.macroRatioText}>
              <Text style={styles.macroBoldVal}>{totalProtein}</Text> / {targetProtein} g
            </Text>
          </View>

          <View style={styles.macroItem}>
            <Text style={styles.macroName}>Fat</Text>
            <ProgressFill
              progress={fatRatio}
              height={6}
              color={Colors.fat}
              trackColor={Colors.fatLight}
              pulse={false}
            />
            <Text style={styles.macroRatioText}>
              <Text style={styles.macroBoldVal}>{totalFat}</Text> / {targetFat} g
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginTop: 4,
    marginBottom: 24,
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    paddingTop: 20,
    paddingBottom: 20,
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
    elevation: 0,
    shadowOpacity: 0,
  },
  cardTopHeader: {
    paddingHorizontal: 20,
    marginBottom: 20,
    gap: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  goalTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 18,
    color: Colors.textPrimary,
    letterSpacing: -0.2,
  },
  goalText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  slide: {
    paddingHorizontal: 20,
  },
  metricsBody: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  sideMetric: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  metricLabel: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  metricValueText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 22,
    lineHeight: 28,
    color: Colors.textPrimary,
  },
  metricUnit: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  dialContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialCenterContent: {
    width: '100%',
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calLeftNumber: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.8,
    color: Colors.textPrimary,
  },
  calLeftNumberSmall: {
    fontSize: 28,
    lineHeight: 34,
  },
  calLeftLabel: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  macrosRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  macroItem: {
    flex: 1,
  },
  macroName: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    color: Colors.textPrimary,
    marginBottom: 8,
  },
  macroRatioText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 6,
  },
  macroBoldVal: {
    fontFamily: Fonts.urbanist.bold,
    color: Colors.textPrimary,
  },
});

export const HeroCalorieCard = React.memo(HeroCalorieCardComponent);
