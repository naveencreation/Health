import React, { useState, useEffect } from 'react';
import { sumMeals } from '@/services/domain/nutritionMath';
import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolate,
} from 'react-native-reanimated';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { MotionDurations, MotionCurves, Enter, Exit, Layout } from '@/theme/motion';
import { LoggedMealItem, MealType } from '@/types';
import { fmtInt } from '@/utils/format';
import { useNutrition } from '../hooks/useNutrition';
import { NumberRoll } from '@/components/motion/NumberRoll';
import { PressableScale } from '@/components/motion/PressableScale';
import { ProgressFill } from '@/components/motion/ProgressRing';
import { fireHaptic } from '@/components/motion/haptic';
import { useShake } from '@/components/motion/useShake';
import { ConfirmationModal } from '@/components/common/ConfirmationModal';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';
import { formatLoggedServing } from '../services/portion';

interface MealCardProps {
  mealType: MealType;
  title: string;
  recommendedCals: number;
  imageSource?: any;
  iconFallback: string;
  items: LoggedMealItem[];
  /** Selected day; the open/closed state goes back to open when it changes. */
  date?: string;
  onAddPress: (mealType: MealType) => void;
  onOpenFood?: (itemId: string) => void;
}

const HIT_SLOP_8 = { top: 8, bottom: 8, left: 8, right: 8 };
// 36 px visual circle + 4 px each side = 44 px target
const HIT_SLOP_4 = { top: 4, bottom: 4, left: 4, right: 4 };

/** Servings ladder: 0.5 is the floor, 0.5 -> 1 -> 2 up, down by 1 back to 0.5. */
const nextQuantity = (q: number) => (q === 0.5 ? 1 : Math.round((q + 1) * 10) / 10);
const prevQuantity = (q: number) => (q > 1 ? Math.round((q - 1) * 10) / 10 : 0.5);

interface QuantityStepperProps {
  name: string;
  quantity: number;
  onChange: (next: number) => void;
}

/** Servings -/+ inside the food row: press scale, rolling value, light haptic, shake at the floor. */
const QuantityStepper: React.FC<QuantityStepperProps> = ({ name, quantity, onChange }) => {
  const { style: shakeStyle, shake } = useShake();
  const atFloor = quantity <= 0.5;
  return (
    <Animated.View style={[styles.stepperCapsule, shakeStyle]}>
      <View style={styles.stepperPill} pointerEvents="none" />
      {/* 0.5 is the floor; removing an item is only done through the X */}
      <PressableScale
        size="small"
        style={[styles.stepperBtn, atFloor ? styles.stepperBtnDisabled : null]}
        onPress={() => {
          if (atFloor) {
            shake();
            return;
          }
          fireHaptic('light');
          onChange(prevQuantity(quantity));
        }}
        accessibilityRole="button"
        accessibilityLabel={`Decrease ${name} quantity`}
        accessibilityState={{ disabled: atFloor }}
      >
        <Ionicons name="remove" size={18} color={Colors.textSlate600} />
      </PressableScale>

      <NumberRoll value={quantity} style={styles.stepperQty} />

      <PressableScale
        size="small"
        style={styles.stepperBtn}
        onPress={() => {
          fireHaptic('light');
          onChange(nextQuantity(quantity));
        }}
        accessibilityRole="button"
        accessibilityLabel={`Increase ${name} quantity`}
      >
        <Ionicons name="add" size={18} color={Colors.textSlate600} />
      </PressableScale>
    </Animated.View>
  );
};

const MealCardComponent: React.FC<MealCardProps> = ({
  mealType,
  title,
  recommendedCals,
  imageSource,
  iconFallback,
  items,
  date,
  onAddPress,
  onOpenFood,
}) => {
  const { removeMealItem, updateMealQuantity } = useNutrition();
  const [pendingDelete, setPendingDelete] = useState<LoggedMealItem | null>(null);
  const [isExpanded, setIsExpanded] = useState(true);
  const [imgError, setImgError] = useState(false);
  // The item list is not animated on the first render (tab return, first paint)
  const [ready, setReady] = useState(false);
  const [prevDate, setPrevDate] = useState(date);
  const expandAnim = useSharedValue(1);
  const reducedMotion = useReducedMotionPref();

  useEffect(() => setReady(true), []);

  // A different day starts open again (the card is no longer remounted per day)
  if (prevDate !== date) {
    setPrevDate(date);
    if (!isExpanded) setIsExpanded(true);
  }

  const resolvedImageSource = imageSource ?? null;

  const handleToggleExpand = () => {
    setIsExpanded(previous => !previous);
  };

  useEffect(() => {
    const target = isExpanded ? 1 : 0;
    expandAnim.value = reducedMotion
      ? target
      : withTiming(target, {
          duration: MotionDurations.emphasized,
          easing: MotionCurves.accordion,
        });
  }, [isExpanded, reducedMotion, expandAnim]);

  useEffect(() => {
    if (items.length > 0) return;
    expandAnim.value = 1;
    setIsExpanded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length === 0]);

  const chevronAnimatedStyle = useAnimatedStyle(() => {
    const rotation = interpolate(expandAnim.value, [0, 1], [0, 180]);
    return {
      transform: [{ rotate: `${rotation}deg` }],
    };
  });

  const mealTotals = sumMeals(items, 1);
  const totalMealCals = mealTotals.calories;
  const hasItems = items.length > 0;

  const { protein: totalProtein, carbs: totalCarbs, fat: totalFat } = mealTotals;

  const targetCals = recommendedCals;
  const mealProgress = Math.min(1, Math.max(0, totalMealCals / targetCals));
  const isOverBudget = totalMealCals > targetCals;

  return (
    <Animated.View
      style={[styles.card, hasItems ? styles.cardActive : null]}
      layout={reducedMotion ? undefined : Layout.reflow()}
    >
      <View style={styles.headerRow}>
        <PressableScale
          size="large"
          style={styles.headerLeft}
          onPress={() => {
            if (hasItems) {
              handleToggleExpand();
            } else {
              onAddPress(mealType);
            }
          }}
          accessibilityRole="button"
          accessibilityState={{ expanded: hasItems ? isExpanded : undefined }}
          accessibilityLabel={`${title}, ${hasItems ? (isExpanded ? 'collapse details' : 'expand details') : 'add food to ' + title}`}
        >
          <View style={styles.thumbnailCircle}>
            {/* The slot emoji sits behind the photo so the circle is never empty while it loads */}
            <Text style={styles.fallbackEmoji}>{iconFallback}</Text>
            {!imgError && resolvedImageSource ? (
              <Image
                source={resolvedImageSource}
                style={[StyleSheet.absoluteFill, styles.thumbnailImg]}
                contentFit="cover"
                cachePolicy="memory-disk"
                transition={typeof resolvedImageSource === 'number' ? 0 : 150}
                onError={() => setImgError(true)}
              />
            ) : null}
          </View>

          <View style={styles.textContainer}>
            <View style={styles.titleRow}>
              <Text style={styles.mealTitle}>{title}</Text>
              {hasItems ? (
                <Animated.View style={[styles.chevronPill, chevronAnimatedStyle]}>
                  <Ionicons name="chevron-down" size={13} color={Colors.textSlate600} />
                </Animated.View>
              ) : null}
            </View>

            <Text style={styles.recommendedText}>
              {hasItems
                ? `${fmtInt(totalMealCals)} / ${fmtInt(targetCals)} kcal${isOverBudget ? '' : ` • ${fmtInt(targetCals - totalMealCals)} left`}`
                : `Target: ${fmtInt(targetCals)} kcal • Tap to log`}
            </Text>

            <ProgressFill
              progress={mealProgress}
              color={isOverBudget ? Colors.warning : Colors.primary}
              height={4}
              trackColor={Colors.primaryLight}
              pulse={false}
              style={styles.mealProgress}
            />
            {isOverBudget ? (
              <Animated.View
                style={styles.overChip}
                entering={reducedMotion ? undefined : Enter.fade()}
                exiting={reducedMotion ? undefined : Exit.fade()}
              >
                <Text style={styles.overChipText}>
                  +{fmtInt(totalMealCals - targetCals)} kcal over
                </Text>
              </Animated.View>
            ) : null}
          </View>

          {hasItems ? (
            <View style={styles.calorieBadge}>
              <Text style={styles.calorieNumber}>{fmtInt(totalMealCals)}</Text>
              <Text style={styles.calorieUnit}>kcal</Text>
            </View>
          ) : null}
        </PressableScale>

        <PressableScale
          size="small"
          haptic="selection"
          style={styles.addButtonCircle}
          onPress={() => onAddPress(mealType)}
          hitSlop={HIT_SLOP_8}
          accessibilityRole="button"
          accessibilityLabel={`Add food to ${title}`}
        >
          <Ionicons name="add" size={20} color={Colors.primaryDark} />
        </PressableScale>
      </View>

      {hasItems && isExpanded ? (
        // Collapsing fades the list out and the cards below glide up (card `layout`), so no
        // height is measured or animated per frame and the first frame has the right height
        <Animated.View
          style={styles.itemsInner}
          entering={ready && !reducedMotion ? Enter.fade(MotionDurations.emphasized) : undefined}
          exiting={reducedMotion ? undefined : Exit.fade(MotionDurations.emphasized)}
        >
          {items.map((item, index) => {
            const isLast = index === items.length - 1;
            return (
              <View key={item.id} style={[styles.foodRow, !isLast ? styles.foodRowBorder : null]}>
                <PressableScale
                  size="large"
                  style={styles.foodTopLine}
                  onPress={() => onOpenFood?.(item.id)}
                  disabled={!onOpenFood}
                  accessibilityRole="button"
                  accessibilityLabel={`View ${item.name} details`}
                >
                  <Text style={styles.foodName} numberOfLines={2}>
                    {item.name}
                  </Text>
                  <Text style={styles.foodCalories}>
                    {fmtInt(item.calories)} <Text style={styles.foodCaloriesUnit}>kcal</Text>
                  </Text>
                </PressableScale>

                <View style={styles.foodBottomLine}>
                  <Text style={styles.foodServing} numberOfLines={1}>
                    {formatLoggedServing(item.quantity, item.servingUnit)}
                  </Text>

                  <View style={styles.foodActions}>
                    <QuantityStepper
                      name={item.name}
                      quantity={item.quantity}
                      onChange={next => updateMealQuantity(item.id, next)}
                    />

                    <PressableScale
                      size="small"
                      style={styles.deleteBtn}
                      hitSlop={HIT_SLOP_4}
                      onPress={() => setPendingDelete(item)}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${item.name}`}
                    >
                      <Ionicons name="close" size={16} color={Colors.textMuted} />
                    </PressableScale>
                  </View>
                </View>
              </View>
            );
          })}

          <View style={styles.macroSummaryBar}>
            <View style={styles.macroSummaryPill}>
              <View style={[styles.macroDot, styles.macroDotCarbs]} />
              <Text style={styles.macroSummaryText}>{totalCarbs}g Carbs</Text>
            </View>

            <Text style={styles.macroSummaryDivider}>•</Text>

            <View style={styles.macroSummaryPill}>
              <View style={[styles.macroDot, styles.macroDotProtein]} />
              <Text style={styles.macroSummaryText}>{totalProtein}g Protein</Text>
            </View>

            <Text style={styles.macroSummaryDivider}>•</Text>

            <View style={styles.macroSummaryPill}>
              <View style={[styles.macroDot, styles.macroDotFat]} />
              <Text style={styles.macroSummaryText}>{totalFat}g Fat</Text>
            </View>
          </View>
        </Animated.View>
      ) : null}

      <ConfirmationModal
        visible={pendingDelete !== null}
        title="Remove food?"
        message={
          pendingDelete
            ? `${pendingDelete.name} (${pendingDelete.calories} kcal) will be removed from ${title}.`
            : ''
        }
        confirmText="Remove"
        cancelText="Keep"
        confirmStyle="destructive"
        iconName="trash-outline"
        onConfirm={() => {
          if (pendingDelete) removeMealItem(pendingDelete.id);
          setPendingDelete(null);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
    borderRadius: 10,
    borderCurve: 'continuous',
    marginHorizontal: 16,
    marginBottom: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    elevation: 0,
    shadowOpacity: 0,
  },
  cardActive: {
    borderColor: Colors.borderSubtle,
    elevation: 0,
    shadowOpacity: 0,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  thumbnailCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderCurve: 'continuous',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginRight: 12,
    backgroundColor: Colors.surfaceLow,
    borderColor: Colors.borderWhisper,
  },
  thumbnailImg: {
    width: '100%',
    height: '100%',
  },
  fallbackEmoji: {
    fontSize: 22,
  },
  textContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  mealTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  chevronPill: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderCurve: 'continuous',
    backgroundColor: Colors.surfaceInset,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recommendedText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  progressBarTrack: {
    height: 3.5,
    backgroundColor: Colors.primaryLight,
    borderRadius: 2,
    borderCurve: 'continuous',
    marginTop: 6,
    maxWidth: 160,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 2,
    borderCurve: 'continuous',
  },
  progressBarFillNormal: {
    backgroundColor: Colors.primary,
  },
  progressBarFillOver: {
    backgroundColor: Colors.primaryDark,
  },
  mealProgress: {
    marginTop: 4,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  overChip: {
    alignSelf: 'flex-start',
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderCurve: 'continuous',
    backgroundColor: Colors.warningLight,
  },
  overChipText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    color: Colors.warningDark,
  },
  calorieBadge: {
    alignItems: 'flex-end',
    marginLeft: 8,
  },
  calorieNumber: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 18,
    color: Colors.textPrimary,
    lineHeight: 22,
  },
  calorieUnit: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 11,
    color: Colors.textMuted,
  },
  addButtonCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderCurve: 'continuous',
    backgroundColor: Colors.primaryLight,
    borderWidth: 1,
    borderColor: Colors.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
    shadowOpacity: 0,
  },
  stepperBtnDisabled: {
    opacity: 0.35,
  },
  itemsInner: {
    paddingTop: 16,
    paddingBottom: 4,
  },
  foodRow: {
    paddingVertical: 10,
    paddingHorizontal: 2,
  },
  foodTopLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  foodBottomLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  foodRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.surfaceLow,
  },
  foodName: {
    flex: 1,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  foodServing: {
    flex: 1,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  foodActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    flexShrink: 0,
  },
  // 44 px tall hit row; the 36 px tinted pill sits centred behind the buttons
  stepperCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
  },
  stepperPill: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 4,
    bottom: 4,
    backgroundColor: Colors.surfaceInset,
    borderRadius: 10,
    borderCurve: 'continuous',
  },
  stepperBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperQty: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.textPrimary,
    minWidth: 28,
    textAlign: 'center',
    includeFontPadding: false,
  },
  foodCalories: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    color: Colors.textPrimary,
    textAlign: 'right',
  },
  foodCaloriesUnit: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  deleteBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderCurve: 'continuous',
    backgroundColor: Colors.surfaceInset,
    alignItems: 'center',
    justifyContent: 'center',
  },
  macroSummaryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background,
    borderRadius: 10,
    borderCurve: 'continuous',
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginTop: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
    flexWrap: 'wrap',
  },
  macroSummaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  macroDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  macroDotCarbs: {
    backgroundColor: Colors.carbs,
  },
  macroDotProtein: {
    backgroundColor: Colors.protein,
  },
  macroDotFat: {
    backgroundColor: Colors.fat,
  },
  macroSummaryText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 11,
    color: Colors.textSlate700,
  },
  macroSummaryDivider: {
    fontSize: 10,
    color: Colors.textLight,
  },
});

export const MealCard = React.memo(MealCardComponent);
