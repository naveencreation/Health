import React, { useState, useEffect } from 'react';
import { sumMeals } from '@/services/domain/nutritionMath';
import { View, Text, StyleSheet, Pressable } from 'react-native';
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
import { MotionDurations, MotionCurves } from '@/theme/motion';
import { LoggedMealItem, MealType } from '@/types';
import { fmtInt } from '@/utils/format';
import { useNutrition } from '../hooks/useNutrition';
import { AnimatedProgressBar } from '@/components/common/AnimatedProgressBar';
import { ConfirmationModal } from '@/components/common/ConfirmationModal';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import { formatLoggedServing } from '../services/portion';

interface MealCardProps {
  mealType: MealType;
  title: string;
  recommendedCals: number;
  imageSource?: any;
  iconFallback: string;
  items: LoggedMealItem[];
  onAddPress: (mealType: MealType) => void;
  onOpenFood?: (itemId: string) => void;
}

const HIT_SLOP_8 = { top: 8, bottom: 8, left: 8, right: 8 };
// 36 px visual circle + 4 px each side = 44 px target
const HIT_SLOP_4 = { top: 4, bottom: 4, left: 4, right: 4 };

const MealCardComponent: React.FC<MealCardProps> = ({
  mealType,
  title,
  recommendedCals,
  imageSource,
  iconFallback,
  items,
  onAddPress,
  onOpenFood,
}) => {
  const { removeMealItem, updateMealQuantity } = useNutrition();
  const [pendingDelete, setPendingDelete] = useState<LoggedMealItem | null>(null);
  const [isExpanded, setIsExpanded] = useState(true);
  const [imgError, setImgError] = useState(false);
  const [contentHeight, setContentHeight] = useState<number>(0);
  const expandAnim = useSharedValue(1);
  const reducedMotion = useMotionPreference();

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
    expandAnim.value = 1;
    setIsExpanded(true);
    if (items.length === 0) setContentHeight(0);
  }, [items.length === 0]);

  const chevronAnimatedStyle = useAnimatedStyle(() => {
    const rotation = interpolate(expandAnim.value, [0, 1], [0, 180]);
    return {
      transform: [{ rotate: `${rotation}deg` }],
    };
  });

  const collapseContainerStyle = useAnimatedStyle(() => ({
    overflow: 'hidden',
    height: interpolate(expandAnim.value, [0, 1], [0, contentHeight]),
    opacity: interpolate(expandAnim.value, [0, 0.2, 1], [0, 0.5, 1]),
  }));

  const contentInnerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(expandAnim.value, [0, 0.35, 1], [0, 0.6, 1]),
    transform: [
      {
        translateY: interpolate(expandAnim.value, [0, 1], [-8, 0]),
      },
    ],
  }));

  const mealTotals = sumMeals(items, 1);
  const totalMealCals = mealTotals.calories;
  const hasItems = items.length > 0;

  const { protein: totalProtein, carbs: totalCarbs, fat: totalFat } = mealTotals;

  const targetCals = recommendedCals;
  const mealProgress = Math.min(1, Math.max(0, totalMealCals / targetCals));
  const isOverBudget = totalMealCals > targetCals;

  return (
    <View style={[styles.card, hasItems ? styles.cardActive : null]}>
      <View style={styles.headerRow}>
        <Pressable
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

            <AnimatedProgressBar
              progress={mealProgress}
              fillColor={isOverBudget ? Colors.warning : Colors.primary}
              height={4}
              trackColor={Colors.primaryLight}
              style={{ marginTop: 4 }}
            />
            {isOverBudget ? (
              <View style={styles.overChip}>
                <Text style={styles.overChipText}>
                  +{fmtInt(totalMealCals - targetCals)} kcal over
                </Text>
              </View>
            ) : null}
          </View>

          {hasItems ? (
            <View style={styles.calorieBadge}>
              <Text style={styles.calorieNumber}>{fmtInt(totalMealCals)}</Text>
              <Text style={styles.calorieUnit}>kcal</Text>
            </View>
          ) : null}
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.addButtonCircle,
            pressed ? styles.pressedAddButton : null,
          ]}
          onPress={() => onAddPress(mealType)}
          hitSlop={HIT_SLOP_8}
          accessibilityRole="button"
          accessibilityLabel={`Add food to ${title}`}
        >
          <Ionicons name="add" size={20} color={Colors.primaryDark} />
        </Pressable>
      </View>

      {hasItems ? (
        <Animated.View
          style={[styles.itemsContainer, collapseContainerStyle]}
          pointerEvents={isExpanded ? 'auto' : 'none'}
          accessibilityElementsHidden={!isExpanded}
          importantForAccessibility={isExpanded ? 'auto' : 'no-hide-descendants'}
          aria-hidden={!isExpanded}
        >
          <Animated.View
            style={[styles.itemsInner, contentInnerStyle]}
            onLayout={e => {
              const h = e.nativeEvent.layout.height;
              if (h > 0 && Math.abs(h - contentHeight) > 1) {
                setContentHeight(h);
              }
            }}
          >
            {items.map((item, index) => {
              const isLast = index === items.length - 1;
              return (
                <View key={item.id} style={[styles.foodRow, !isLast ? styles.foodRowBorder : null]}>
                  <Pressable style={styles.foodTopLine} onPress={() => onOpenFood?.(item.id)} disabled={!onOpenFood} accessibilityRole="button" accessibilityLabel={`View ${item.name} details`}>
                    <Text style={styles.foodName} numberOfLines={2}>
                      {item.name}
                    </Text>
                    <Text style={styles.foodCalories}>
                      {fmtInt(item.calories)} <Text style={styles.foodCaloriesUnit}>kcal</Text>
                    </Text>
                  </Pressable>

                  <View style={styles.foodBottomLine}>
                    <Text style={styles.foodServing} numberOfLines={1}>
                      {formatLoggedServing(item.quantity, item.servingUnit)}
                    </Text>

                    <View style={styles.foodActions}>
                      <View style={styles.stepperCapsule}>
                        <View style={styles.stepperPill} pointerEvents="none" />
                        {/* 0.5 is the floor; removing an item is only done through the X */}
                        <Pressable
                          style={({ pressed }) => [
                            styles.stepperBtn,
                            item.quantity <= 0.5 ? styles.stepperBtnDisabled : null,
                            pressed ? styles.pressedSubtle : null,
                          ]}
                          disabled={item.quantity <= 0.5}
                          onPress={() => {
                            updateMealQuantity(
                              item.id,
                              item.quantity > 1 ? Math.round((item.quantity - 1) * 10) / 10 : 0.5
                            );
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={`Decrease ${item.name} quantity`}
                          accessibilityState={{ disabled: item.quantity <= 0.5 }}
                        >
                          <Ionicons name="remove" size={18} color={Colors.textSlate600} />
                        </Pressable>

                        <Text style={styles.stepperQty}>{item.quantity}</Text>

                        <Pressable
                          style={({ pressed }) => [
                            styles.stepperBtn,
                            pressed ? styles.pressedSubtle : null,
                          ]}
                          onPress={() => {
                            if (item.quantity === 0.5) {
                              updateMealQuantity(item.id, 1);
                            } else {
                              updateMealQuantity(
                                item.id,
                                Math.round((item.quantity + 1) * 10) / 10
                              );
                            }
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={`Increase ${item.name} quantity`}
                        >
                          <Ionicons name="add" size={18} color={Colors.textSlate600} />
                        </Pressable>
                      </View>

                      <Pressable
                        style={({ pressed }) => [
                          styles.deleteBtn,
                          pressed ? styles.pressedSubtle : null,
                        ]}
                        hitSlop={HIT_SLOP_4}
                        onPress={() => setPendingDelete(item)}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${item.name}`}
                      >
                        <Ionicons name="close" size={16} color={Colors.textMuted} />
                      </Pressable>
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
    </View>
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
  pressedSubtle: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  pressedAddButton: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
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
  itemsContainer: {
    position: 'relative',
  },
  // Measure at natural height, independently of the animated clipping container.
  itemsInner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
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
