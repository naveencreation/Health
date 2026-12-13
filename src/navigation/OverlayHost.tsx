import React, { useEffect, useRef } from 'react';
import { DEFAULT_MEAL } from '@/services/domain/meals';
import { View, StyleSheet } from 'react-native';
import { useOverlay } from './OverlayContext';
import { ActiveModalType } from './types';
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

export const OverlayHost: React.FC<OverlayHostProps> = ({ screenWidth }) => {
  const { activeModal, closingModal, openModal, dismissModal, finishDismiss, closeModal, isOpen } =
    useOverlay();
  const { userGoals, updateGoals } = useGoals();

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

  return (
    <>
      <FoodLogModal
        visible={isOpen('foodLog')}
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
        visible={isOpen('foodVision')}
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
        visible={isOpen('barcodeScanner')}
        onClose={closeModal}
        onBack={() => openModal({ type: 'foodLog', initialMeal: activeMealType })}
        initialMealType={activeMealType}
        onEnterManually={barcode =>
          openModal({ type: 'foodLog', prefillBarcode: barcode, initialMeal: activeMealType })
        }
        onOpenManualSearch={() => openModal({ type: 'foodLog', initialMeal: activeMealType })}
      />

      <BYOKSetupModal
        visible={isOpen('byokSetup')}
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

      {activeModal?.type === 'foodDetail' && (
        <SlideInSubScreen
          key={`food-detail-${activeModal.date}-${activeModal.itemId}`}
          screenWidth={boundedWidth}
          isClosing={closingModal === 'foodDetail'}
          onClosed={finishDismiss}
          zIndex={200}
        >
          <FoodDetailScreen itemId={activeModal.itemId} date={activeModal.date} onBack={dismissModal} />
        </SlideInSubScreen>
      )}

      {SLIDE_IN_SCREENS.map(([type, Screen]) =>
        isOpen(type) ? (
          <SlideInSubScreen
            key={type}
            screenWidth={boundedWidth}
            isClosing={closingModal === type}
            onClosed={finishDismiss}
            zIndex={200}
          >
            {type === 'trainingHub' ? (
              <TrainingHubScreen
                onBack={dismissModal}
                initialScreen={
                  activeModal?.type === 'trainingHub' ? activeModal.initialScreen : undefined
                }
                initialSessionId={
                  activeModal?.type === 'trainingHub' ? activeModal.sessionId : undefined
                }
              />
            ) : (
              <Screen onBack={dismissModal} />
            )}
          </SlideInSubScreen>
        ) : null
      )}
    </>
  );
};
