import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MealCard } from './MealCard';
import { MealType } from '@/types';
import { useNutrition } from '../hooks/useNutrition';
import { allowanceKcal } from '@/services/domain/nutritionMath';
import { MEAL_BY_ID, mealTarget } from '@/services/domain/meals';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';

const MEAL_ICONS = {
  breakfast: require('../../../../assets/meals/breakfast.webp'),
  lunch: require('../../../../assets/meals/lunch.webp'),
  dinner: require('../../../../assets/meals/dinner.webp'),
  snacks: require('../../../../assets/meals/snacks.webp'),
};

/** Order of the cards on Today (the slot switcher uses the MEALS order). */
const SECTION_ORDER: MealType[] = ['breakfast', 'lunch', 'dinner', 'snacks'];

interface MealSectionProps {
  onAddFood: (mealType: MealType) => void;
  title?: string;
}

const MealSectionComponent: React.FC<MealSectionProps> = ({ onAddFood, title = 'Daily Meals' }) => {
  const { mealsByType, calorieBudget, caloriesBurned, date } = useNutrition();
  // Split the same allowance the hero card uses: budget + burned
  const allowance = allowanceKcal(calorieBudget, caloriesBurned);

  return (
    <View style={styles.container}>
      <Text style={styles.sectionTitle}>{title}</Text>

      {SECTION_ORDER.map(id => {
        const meal = MEAL_BY_ID[id];
        return (
          <MealCard
            key={`${date}-${id}`}
            mealType={id}
            title={meal.label}
            recommendedCals={mealTarget(allowance, id)}
            imageSource={MEAL_ICONS[id]}
            iconFallback={meal.emoji}
            items={mealsByType[id]}
            onAddPress={onAddFood}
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
    marginBottom: 12,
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
