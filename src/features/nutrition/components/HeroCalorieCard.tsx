import React, { useState } from 'react';
import { allowanceKcal } from '@/services/domain/nutritionMath';
import { View, Text, StyleSheet, Pressable, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useDailyLog, useGoals } from '@/context';
import { BIOMETRIC_DEFAULTS } from '@/constants/biometricDefaults';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { AnimatedSvgRing } from '@/components/common/AnimatedSvgRing';
import { AnimatedProgressBar } from '@/components/common/AnimatedProgressBar';

interface HeroCalorieCardProps {
  onEditGoal?: () => void;
}

// 25 px link + 10 px above and below = 45 px target
const HIT_SLOP_GOAL = { top: 10, bottom: 10, left: 8, right: 8 };

const HeroCalorieCardComponent: React.FC<HeroCalorieCardProps> = ({ onEditGoal }) => {
  const { totalConsumed, totalBurned, remainingCalories, totalCarbs, totalProtein, totalFat } =
    useDailyLog();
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

  const dialStrokeColor = calLeft < 0 ? Colors.caloriesDark : Colors.calories;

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
            <Pressable
              onPress={onEditGoal}
              style={({ pressed }) => [styles.editBtn, pressed ? styles.pressedBtnSubtle : null]}
              hitSlop={HIT_SLOP_GOAL}
              accessibilityRole="button"
              accessibilityLabel={`Edit calorie goal, ${budget.toLocaleString()} kcal`}
            >
              <Text style={styles.goalText}>Goal {budget.toLocaleString()} kcal</Text>
              <Ionicons name="pencil-outline" size={14} color={Colors.textSecondary} />
            </Pressable>
          ) : (
            <Text style={styles.goalText}>Goal {budget.toLocaleString()} kcal</Text>
          )}
        </View>
      </View>

      <View style={styles.slide}>
        <View style={styles.metricsBody}>
          <View style={styles.sideMetric}>
            <Text style={styles.metricLabel}>Eaten</Text>
            <Text style={styles.metricValueText} numberOfLines={1} adjustsFontSizeToFit>
              {eaten.toLocaleString()}
            </Text>
            <Text style={styles.metricUnit}>kcal</Text>
          </View>

          <View style={styles.dialContainer}>
            <AnimatedSvgRing
              size={dialSize}
              strokeWidth={strokeWidth}
              progress={progressRatio}
              strokeColor={dialStrokeColor}
              backgroundColor={Colors.caloriesTrack}
            />

            <View style={styles.dialCenterContent}>
              <Text
                style={[styles.calLeftNumber, dialSize < 140 && styles.calLeftNumberSmall]}
                numberOfLines={1}
                adjustsFontSizeToFit
                maxFontSizeMultiplier={1.2}
              >
                {Math.abs(calLeft).toLocaleString()}
              </Text>
              <Text style={styles.calLeftLabel}>{calLeft < 0 ? 'kcal over' : 'kcal left'}</Text>
            </View>
          </View>

          <View style={styles.sideMetric}>
            <Text style={styles.metricLabel}>Burned</Text>
            <Text style={styles.metricValueText} numberOfLines={1} adjustsFontSizeToFit>
              {burned.toLocaleString()}
            </Text>
            <Text style={styles.metricUnit}>kcal</Text>
          </View>
        </View>

        <View style={styles.macrosRow}>
          <View style={styles.macroItem}>
            <Text style={styles.macroName}>Carbs</Text>
            <AnimatedProgressBar
              progress={carbRatio}
              fillColor={Colors.carbs}
              height={6}
              trackColor={Colors.carbsLight}
            />
            <Text style={styles.macroRatioText}>
              <Text style={styles.macroBoldVal}>{totalCarbs}</Text> / {targetCarbs} g
            </Text>
          </View>

          <View style={styles.macroItem}>
            <Text style={styles.macroName}>Protein</Text>
            <AnimatedProgressBar
              progress={proteinRatio}
              fillColor={Colors.protein}
              height={6}
              trackColor={Colors.proteinLight}
            />
            <Text style={styles.macroRatioText}>
              <Text style={styles.macroBoldVal}>{totalProtein}</Text> / {targetProtein} g
            </Text>
          </View>

          <View style={styles.macroItem}>
            <Text style={styles.macroName}>Fat</Text>
            <AnimatedProgressBar
              progress={fatRatio}
              fillColor={Colors.fat}
              height={6}
              trackColor={Colors.fatLight}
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
  pressedBtnSubtle: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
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
    ...StyleSheet.absoluteFill,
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
