import React, { useCallback, useEffect } from 'react';
import { StyleSheet, ScrollView } from 'react-native';
import Animated, { useSharedValue, useAnimatedScrollHandler } from 'react-native-reanimated';
import { Header, TopDateStrip, TodayMetricGrid } from '@/components';
import { HeroCalorieCard, MealSection } from '@/features/nutrition';
import { TrainingTodayCard, useOptionalTrainingSession } from '@/features/training';
import { PILL_HEIGHT } from '@/features/training/components/ActiveWorkoutPill';
import { MealType } from '@/types';
import { useDailyLog } from '@/context';
import { UndoToast } from '@/features/training/components/UndoToast';
import { useUndoToast } from '@/hooks/useUndoToast';
import { subscribeBarcodeAdded } from '@/features/nutrition/services/barcodeAddEvents';
import { DEFAULT_MEAL, mealForHour, mealLabel } from '@/services/domain/meals';
import { useOverlayActions } from '@/navigation/OverlayContext';
import { OverlayCoverView } from '@/navigation/OverlayCoverView';
import { useScrollRestoreProps } from '@/hooks/useScrollRestore';
import { Colors } from '@/theme/colors';
import { MotionDurations } from '@/theme/motion';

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
  // Actions only: opening an overlay must not re-render this screen. OverlayCoverView below
  // hides the page from screen readers behind an open overlay.
  const { openModal } = useOverlayActions();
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

  // A barcode add closes the scanner straight onto Today: offer an undo for it here
  const { removeMealItem } = useDailyLog();
  const addedToast = useUndoToast<{ id: string; message: string }>();
  const showAdded = addedToast.show;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = subscribeBarcodeAdded(item => {
      // The scanner is still sliding down when this fires: wait so the toast's entrance is seen
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = undefined;
        showAdded({
          id: item.id,
          message: `Added ${item.name} to ${mealLabel(item.mealType)}`,
        });
      }, MotionDurations.sheet);
    });
    return () => {
      unsubscribe();
      if (timer) clearTimeout(timer);
    };
  }, [showAdded]);
  const handleUndoAdded = useCallback(() => {
    if (!addedToast.toast) return;
    removeMealItem(addedToast.toast.id);
    addedToast.dismiss();
  }, [addedToast, removeMealItem]);

  // Scroll tracking for the in-place morphing header. Seeded from the restored offset so a tab
  // returned to mid-scroll paints with the header already collapsed. The header turns the offset
  // into its own collapsed state, so crossing the threshold does not re-render this screen.
  const scrollY = useSharedValue(initialScrollOffset);

  const scrollRestoreProps = useScrollRestoreProps(
    scrollRef,
    initialScrollOffset,
    onScrollPositionChange
  );

  // 60fps UI-thread scroll handler
  const handleScroll = useAnimatedScrollHandler({
    onScroll: event => {
      scrollY.value = event.contentOffset.y;
    },
  });

  return (
    <OverlayCoverView style={styles.container}>
      <Header
        scrollY={scrollY}
        initialScrollOffset={initialScrollOffset}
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
        {...scrollRestoreProps}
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
      {addedToast.visible && addedToast.toast ? (
        <UndoToast
          testID="today-added-toast"
          message={addedToast.toast.message}
          onUndo={handleUndoAdded}
        />
      ) : null}
    </OverlayCoverView>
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
