import React, { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_MEAL } from '@/services/domain/meals';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOverlayActions, useOverlayState } from './OverlayContext';
import { ActiveModal, ActiveModalType, SLIDE_IN_MODALS } from './types';
import { MotionDurations } from '@/theme/motion';
import { useGoals } from '@/context';
import { DEFAULT_AVATAR_URL } from '@/data/avatars';
import { MealType } from '@/types';

// Modals
import { FoodLogModal, FoodVisionModal, BarcodeScannerModal } from '@/features/nutrition';
import {
  BYOKSetupModal,
  NotificationModal,
  AvatarPickerModal,
  SlideInSubScreen,
} from '@/components';

// Subscreens
import { WaterTrackerScreen, WeightTrackerScreen, StepTrackerScreen } from '@/screens';
import { GoalsScreen } from '@/screens/profile';
import { TrainingHubScreen } from '@/features/training';
import { BmiScreen } from '@/features/weight';
import { FoodDetailScreen } from '@/features/nutrition/screens/FoodDetailScreen';

// Overlays that slide in over the tabs, all rendered with the same SlideInSubScreen wrapper
const SLIDE_IN_SCREENS: [ActiveModalType, React.ComponentType<{ onBack: () => void }>][] = [
  ['waterTracker', WaterTrackerScreen],
  ['weightTracker', WeightTrackerScreen],
  ['bmi', BmiScreen],
  ['stepTracker', StepTrackerScreen],
  ['goals', GoalsScreen],
  ['trainingHub', TrainingHubScreen],
];

export interface OverlayHostProps {
  screenWidth: number;
}

// The modals that hand over to each other (Log food, camera, scanner, key setup)
const FOOD_FAMILY: readonly ActiveModalType[] = [
  'foodLog',
  'foodVision',
  'barcodeScanner',
  'byokSetup',
];
// Native modals give no "finished presenting" callback, so the outgoing one stays up this long
const FOOD_HANDOFF_MS = MotionDurations.sheet + 120;
// iOS dismisses everything presented above a modal that is dismissed, so it keeps the old behaviour
const foodHandoffEnabled = () => Platform.OS !== 'ios';

/**
 * The overlay that was open just before the current one, kept rendered underneath until the
 * current one has finished arriving, so the previous screen never drops away mid-handover.
 */
interface Handoff {
  /** The active overlay this record was computed for */
  active: ActiveModal | null;
  /** A slide-in the incoming slide-in is covering (dropped when the incoming one has opened) */
  underlay: ActiveModal | null;
  /** The outgoing modal of the food family (dropped after FOOD_HANDOFF_MS) */
  foodUnderlay: ActiveModalType | null;
}

// Food detail slides in over the tab bar too, so FoodDetailLayer renders it, not this host
const isSlideIn = (type: ActiveModalType | undefined) =>
  type !== undefined && type !== 'foodDetail' && SLIDE_IN_MODALS.includes(type);
const isFoodFamily = (type: ActiveModalType | undefined) =>
  type !== undefined && FOOD_FAMILY.includes(type);

export const OverlayHost: React.FC<OverlayHostProps> = ({ screenWidth }) => {
  const { activeModal, closingModal, isOpen } = useOverlayState();
  const { openModal, dismissModal, finishDismiss, closeModal } = useOverlayActions();
  const { userGoals, updateGoals } = useGoals();

  // Computed while rendering (the previous-value-in-state pattern), so the first frame of the
  // incoming overlay already has the outgoing one underneath it
  const [handoff, setHandoff] = useState<Handoff>({
    active: activeModal,
    underlay: null,
    foodUnderlay: null,
  });
  if ((handoff.active?.type ?? null) !== (activeModal?.type ?? null)) {
    const prev = handoff.active;
    setHandoff({
      active: activeModal,
      underlay:
        prev && activeModal && isSlideIn(prev.type) && isSlideIn(activeModal.type) ? prev : null,
      foodUnderlay:
        foodHandoffEnabled() &&
        prev &&
        activeModal &&
        isFoodFamily(prev.type) &&
        isFoodFamily(activeModal.type)
          ? prev.type
          : null,
    });
  } else if (handoff.active !== activeModal) {
    // Same overlay with new details (another food item): keep the record in step
    setHandoff({ ...handoff, active: activeModal });
  }

  const foodUnderlay = handoff.foodUnderlay;
  useEffect(() => {
    if (!foodUnderlay) return;
    const timer = setTimeout(
      () => setHandoff(h => (h.foodUnderlay ? { ...h, foodUnderlay: null } : h)),
      FOOD_HANDOFF_MS
    );
    return () => clearTimeout(timer);
  }, [foodUnderlay]);

  const handleOpened = useCallback(
    () => setHandoff(h => (h.underlay ? { ...h, underlay: null } : h)),
    []
  );

  // Raw slot (undefined when unset) so FoodVisionModal can fall back to the time of day
  const rawMealType =
    activeModal && 'initialMeal' in activeModal ? activeModal.initialMeal : undefined;
  // The slot survives switching between the food modals
  const activeMealType: MealType = rawMealType ?? DEFAULT_MEAL;

  const prefillBarcode = activeModal?.type === 'foodLog' ? activeModal.prefillBarcode : undefined;

  // Log food keeps its query when it reopens from the scanner or camera, and starts clean otherwise
  const type = activeModal?.type ?? null;
  const prevTypeRef = useRef<ActiveModalType | null>(null);
  const resumeFoodLog =
    type === 'foodLog' &&
    (prevTypeRef.current === 'barcodeScanner' || prevTypeRef.current === 'foodVision');
  useEffect(() => {
    prevTypeRef.current = type;
  }, [type]);

  const boundedWidth = Math.min(screenWidth, 480);

  const renderSlideIn = (modal: ActiveModal, underneath: boolean) => {
    let body: React.ReactNode = null;
    if (modal.type === 'trainingHub') {
      body = (
        <TrainingHubScreen
          onBack={dismissModal}
          initialScreen={modal.initialScreen}
          initialSessionId={modal.sessionId}
        />
      );
    } else {
      const entry = SLIDE_IN_SCREENS.find(([t]) => t === modal.type);
      if (!entry) return null;
      const Screen = entry[1];
      body = <Screen onBack={dismissModal} />;
    }
    return (
      <SlideInSubScreen
        key={modal.type}
        screenWidth={boundedWidth}
        isClosing={!underneath && closingModal === modal.type}
        onClosed={finishDismiss}
        onOpened={underneath ? undefined : handleOpened}
        zIndex={underneath ? 199 : 200}
      >
        {body}
      </SlideInSubScreen>
    );
  };

  const underlay = activeModal ? handoff.underlay : null;

  return (
    <>
      <FoodLogModal
        visible={isOpen('foodLog') || foodUnderlay === 'foodLog'}
        mealType={activeMealType}
        onClose={closeModal}
        onOpenFoodVision={() => openModal({ type: 'foodVision', initialMeal: activeMealType })}
        onOpenBarcodeScanner={() =>
          openModal({ type: 'barcodeScanner', initialMeal: activeMealType })
        }
        prefillBarcode={prefillBarcode}
        resumeSession={resumeFoodLog}
      />

      <FoodVisionModal
        visible={isOpen('foodVision') || foodUnderlay === 'foodVision'}
        onClose={closeModal}
        initialMealType={rawMealType}
        onOpenBYOKSetup={() => openModal({ type: 'byokSetup' })}
        // meal is the slot picked in the camera
        onOpenManualSearch={meal =>
          openModal({ type: 'foodLog', initialMeal: meal ?? activeMealType })
        }
        onOpenBarcodeScanner={meal => openModal({ type: 'barcodeScanner', initialMeal: meal })}
      />

      <BarcodeScannerModal
        visible={isOpen('barcodeScanner') || foodUnderlay === 'barcodeScanner'}
        onClose={closeModal}
        onBack={() => openModal({ type: 'foodLog', initialMeal: activeMealType })}
        initialMealType={activeMealType}
        onEnterManually={barcode =>
          openModal({ type: 'foodLog', prefillBarcode: barcode, initialMeal: activeMealType })
        }
        onOpenManualSearch={() => openModal({ type: 'foodLog', initialMeal: activeMealType })}
      />

      <BYOKSetupModal
        visible={isOpen('byokSetup') || foodUnderlay === 'byokSetup'}
        initialView={activeModal?.type === 'byokSetup' ? activeModal.initialView : undefined}
        onClose={closeModal}
        onTakePhoto={() => openModal({ type: 'foodVision' })}
      />

      <NotificationModal visible={isOpen('notifications')} onClose={closeModal} />

      <AvatarPickerModal
        visible={isOpen('avatarPicker')}
        currentAvatarUrl={userGoals?.avatarUrl || DEFAULT_AVATAR_URL}
        onClose={closeModal}
        onSelectAvatar={newUrl => updateGoals({ avatarUrl: newUrl })}
      />

      {underlay && underlay.type !== activeModal?.type ? renderSlideIn(underlay, true) : null}
      {activeModal && isSlideIn(activeModal.type) ? renderSlideIn(activeModal, false) : null}
    </>
  );
};

/**
 * Food detail, over the whole phone frame below the status bar: it covers the tab bar, which
 * stays mounted underneath so it never remounts or relayouts while the screen slides.
 */
export const FoodDetailLayer: React.FC<OverlayHostProps> = ({ screenWidth }) => {
  const { activeModal, closingModal } = useOverlayState();
  const { dismissModal, finishDismiss } = useOverlayActions();
  const insets = useSafeAreaInsets();
  if (activeModal?.type !== 'foodDetail') return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <SlideInSubScreen
        key={`food-detail-${activeModal.date}-${activeModal.itemId}`}
        screenWidth={Math.min(screenWidth, 480)}
        isClosing={closingModal === 'foodDetail'}
        onClosed={finishDismiss}
        zIndex={200}
        // Same box the screen had inside the safe-area content area, plus the tab bar's strip
        style={{ top: insets.top, left: insets.left, right: insets.right }}
      >
        <FoodDetailScreen
          itemId={activeModal.itemId}
          date={activeModal.date}
          onBack={dismissModal}
        />
      </SlideInSubScreen>
    </View>
  );
};
