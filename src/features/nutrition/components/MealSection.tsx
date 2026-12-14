import React, { useCallback } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MealCard } from './MealCard';
import { MealType } from '@/types';
import { useNutrition } from '../hooks/useNutrition';
import { allowanceKcal } from '@/services/domain/nutritionMath';
import { MEALS, MEAL_BY_ID, mealTarget } from '@/services/domain/meals';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';

const MEAL_ICONS = {
  breakfast: require('../../../../assets/meals/breakfast.webp'),
  lunch: require('../../../../assets/meals/lunch.webp'),
  dinner: require('../../../../assets/meals/dinner.webp'),
  snacks: require('../../../../assets/meals/snacks.webp'),
};

/** Same order as the slot switcher in Log food: breakfast, lunch, snacks, dinner. */
const SECTION_ORDER: MealType[] = MEALS.map(m => m.id);

interface MealSectionProps {
  onAddFood: (mealType: MealType) => void;
  onOpenFood?: (itemId: string, date: string) => void;
  title?: string;
}

const MealSectionComponent: React.FC<MealSectionProps> = ({
  onAddFood,
  onOpenFood,
  title = 'Daily Meals',
}) => {
  const { mealsByType, calorieBudget, caloriesBurned, date } = useNutrition();
  // Split the same allowance the hero card uses: budget + burned
  const allowance = allowanceKcal(calorieBudget, caloriesBurned);
  // One stable callback for all four cards, so a memoized MealCard is not re-rendered by it
  const handleOpenFood = useCallback(
    (itemId: string) => onOpenFood?.(itemId, date),
    [onOpenFood, date]
  );

  return (
    <View style={styles.container}>
      <Text style={styles.sectionTitle}>{title}</Text>

      {SECTION_ORDER.map(id => {
        const meal = MEAL_BY_ID[id];
        return (
          <MealCard
            // Keyed by slot only: a date change updates the cards in place instead of remounting them
            key={id}
            mealType={id}
            title={meal.label}
            recommendedCals={mealTarget(allowance, id)}
            imageSource={MEAL_ICONS[id]}
            iconFallback={meal.emoji}
            items={mealsByType[id]}
            date={date}
            onAddPress={onAddFood}
            onOpenFood={onOpenFood ? handleOpenFood : undefined}
          />
        );
      })}
    </View>
  );
};

export const MealSection = React.memo(MealSectionComponent);

const styles = StyleSheet.create({
  container: {
    marginTop: 0,
    // The final meal card contributes 16, making the section gap 24 in total.
    marginBottom: 8,
  },
  sectionTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 22,
    color: Colors.textPrimary,
    letterSpacing: -0.4,
    paddingHorizontal: 16,
    marginBottom: 12,
    marginTop: 0,
  },
});
