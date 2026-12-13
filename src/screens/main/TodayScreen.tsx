import React, { useState, useCallback } from 'react';
import { StyleSheet, ScrollView, View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedScrollHandler,
  runOnJS,
} from 'react-native-reanimated';
import { Header, TopDateStrip, TodayMetricGrid } from '@/components';
import { HeroCalorieCard, MealSection } from '@/features/nutrition';
import { TrainingTodayCard, useOptionalTrainingSession } from '@/features/training';
import { PILL_HEIGHT } from '@/features/training/components/ActiveWorkoutPill';
import { MealType } from '@/types';
import { DEFAULT_MEAL, mealForHour } from '@/services/domain/meals';
import { useOverlay } from '@/navigation/OverlayContext';
import { useScrollRestore } from '@/hooks/useScrollRestore';
import { Colors } from '@/theme/colors';

interface TodayScreenProps {
  onSignInPress?: () => void;
  /** Avatar tap: go to the Profile tab (the avatar is changed from there). */
  onOpenProfile?: () => void;
  scrollRef?: React.RefObject<ScrollView | null>;
  initialScrollOffset?: number;
  onScrollPositionChange?: (offset: number) => void;
}

const TodayScreenComponent: React.FC<TodayScreenProps> = ({
  onSignInPress,
  onOpenProfile,
  scrollRef,
  initialScrollOffset = 0,
  onScrollPositionChange,
}) => {
  const { openModal, activeModal } = useOverlay();
  // Behind an open overlay the page is out of reach for screen readers and keyboard focus
  const covered = Boolean(activeModal);
  // While a workout draft exists the floating pill covers the bottom of the list.
  const hasWorkoutDraft = Boolean(useOptionalTrainingSession()?.draft);
  const openFoodLog = useCallback(
    (mealType: MealType = DEFAULT_MEAL) => openModal({ type: 'foodLog', initialMeal: mealType }),
    [openModal]
  );
  const handleSearchPress = useCallback(
    () => openFoodLog(mealForHour(new Date().getHours())),
    [openFoodLog]
  );
  const handleNotificationsPress = useCallback(
    () => openModal({ type: 'notifications' }),
    [openModal]
  );
  const handleAvatarPress = useCallback(() => {
    if (onOpenProfile) onOpenProfile();
    else openModal({ type: 'avatarPicker' });
  }, [onOpenProfile, openModal]);
  const handleEditGoal = useCallback(() => openModal({ type: 'goals' }), [openModal]);
  const handleOpenWater = useCallback(() => openModal({ type: 'waterTracker' }), [openModal]);
  const handleOpenWeight = useCallback(() => openModal({ type: 'weightTracker' }), [openModal]);
  const handleOpenBmi = useCallback(() => openModal({ type: 'bmi' }), [openModal]);
  const handleOpenSteps = useCallback(() => openModal({ type: 'stepTracker' }), [openModal]);
  const handleOpenFood = useCallback(
    (itemId: string, date: string) => openModal({ type: 'foodDetail', itemId, date }),
    [openModal]
  );

  // Scroll tracking for in-place morphing header
  const scrollY = useSharedValue(0);
  const isScrolledSV = useSharedValue(false);
  const [isScrolled, setIsScrolled] = useState(false);

  const handleScrollEnd = useScrollRestore(scrollRef, initialScrollOffset, onScrollPositionChange);

  // 60fps UI-thread scroll handler; JS state only flips on threshold crossing
  const handleScroll = useAnimatedScrollHandler({
    onScroll: event => {
      scrollY.value = event.contentOffset.y;
      const y = event.contentOffset.y;
      if (y > 35 && !isScrolledSV.value) {
        isScrolledSV.value = true;
        runOnJS(setIsScrolled)(true);
      } else if (y <= 35 && isScrolledSV.value) {
        isScrolledSV.value = false;
        runOnJS(setIsScrolled)(false);
      }
    },
  });

  return (
    <View
      style={styles.container}
      accessibilityElementsHidden={covered}
      importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}
      aria-hidden={covered}
    >
      <Header
        scrollY={scrollY}
        isScrolled={isScrolled}
        onSearchPress={handleSearchPress}
        onNotificationsPress={handleNotificationsPress}
        onAvatarPress={handleAvatarPress}
        onSignInPress={onSignInPress}
      />

      <Animated.ScrollView
        ref={scrollRef as any}
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          hasWorkoutDraft && styles.scrollContentWithPill,
        ]}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={handleScroll}
        onMomentumScrollEnd={handleScrollEnd}
        onScrollEndDrag={handleScrollEnd}
      >
        <TopDateStrip />

        <HeroCalorieCard onEditGoal={handleEditGoal} />

        <MealSection onAddFood={openFoodLog} onOpenFood={handleOpenFood} />

        <TodayMetricGrid
          trainingCard={<TrainingTodayCard flush />}
          onOpenWater={handleOpenWater}
          onOpenWeight={handleOpenWeight}
          onOpenBmi={handleOpenBmi}
          onOpenSteps={handleOpenSteps}
          onEditGoal={handleEditGoal}
        />
      </Animated.ScrollView>
    </View>
  );
};

export const TodayScreen = React.memo(TodayScreenComponent);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContentWithPill: {
    paddingBottom: 32 + PILL_HEIGHT + 16,
  },
  scrollContent: {
    paddingBottom: 32,
  },
});
