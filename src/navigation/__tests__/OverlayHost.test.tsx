import React from 'react';
import { Platform } from 'react-native';
import { render, act, fireEvent, waitFor } from '@testing-library/react-native';
import { OverlayProvider, useOverlay } from '../OverlayContext';
import { OverlayHost } from '../OverlayHost';

// The slide-in's own onOpened, which the host passes to the overlay that is arriving
const mockOpened: { current: (() => void) | undefined } = { current: undefined };

jest.mock('@/features/nutrition/screens/FoodDetailScreen', () => {
  const { Text } = require('react-native');
  return { FoodDetailScreen: ({ itemId, date }: any) => <Text testID="screen-food-detail">{itemId}:{date}</Text> };
});

// Mock HealthContext
jest.mock('@/context', () => ({
  useGoals: () => ({
    userGoals: { avatarUrl: '' },
    updateGoals: jest.fn(),
  }),
  useDailyLog: () => ({
    currentLog: { meals: [], waterMl: 0, steps: 0, activities: [] },
    selectedDate: '2026-10-09',
  }),
  useAuth: () => ({
    currentUser: { id: 'test_uid' },
    isAuthenticated: true,
  }),
}));

// Mock modals to verify visibility and mounting cleanly
jest.mock('@/features/nutrition', () => {
  const { Text } = require('react-native');
  return {
    FoodLogModal: ({ visible, mealType }: any) =>
      visible ? <Text testID="modal-food-log">FoodLogModal: {mealType}</Text> : null,
    FoodVisionModal: ({
      visible,
      initialMealType,
      onOpenManualSearch,
      onOpenBarcodeScanner,
    }: any) =>
      visible ? (
        <>
          <Text testID="modal-food-vision">FoodVisionModal: {initialMealType}</Text>
          <Text testID="vision-to-search" onPress={() => onOpenManualSearch('breakfast')} />
          <Text testID="vision-to-barcode" onPress={() => onOpenBarcodeScanner('breakfast')} />
        </>
      ) : null,
    BarcodeScannerModal: ({ visible, initialMealType }: any) =>
      visible ? <Text testID="modal-barcode">BarcodeScannerModal: {initialMealType}</Text> : null,
  };
});

jest.mock('@/components', () => {
  const { View, Text } = require('react-native');
  return {
    BYOKSetupModal: ({ visible, onTakePhoto }: any) =>
      visible ? (
        <Text testID="modal-byok" onPress={onTakePhoto}>
          BYOKSetupModal
        </Text>
      ) : null,
    NotificationModal: ({ visible }: any) =>
      visible ? <Text testID="modal-notifications">NotificationModal</Text> : null,
    AvatarPickerModal: ({ visible }: any) =>
      visible ? <Text testID="modal-avatar">AvatarPickerModal</Text> : null,
    ConfirmationModal: ({ visible, title }: any) =>
      visible ? <Text testID="modal-confirm">{title}</Text> : null,
    SlideInSubScreen: ({ children, onOpened, zIndex }: any) => {
      if (onOpened) mockOpened.current = onOpened;
      return (
        <View testID="slide-in-container" style={{ zIndex }}>
          {children}
        </View>
      );
    },
  };
});

// Mock subscreens
jest.mock('@/screens', () => {
  const { Text } = require('react-native');
  return {
    WaterTrackerScreen: () => <Text testID="screen-water-tracker">WaterTrackerScreen</Text>,
    WeightTrackerScreen: () => <Text testID="screen-weight-tracker">WeightTrackerScreen</Text>,
    StepTrackerScreen: () => <Text testID="screen-step-tracker">StepTrackerScreen</Text>,
  };
});

jest.mock('@/features/weight', () => {
  const { Text } = require('react-native');
  return { BmiScreen: () => <Text testID="screen-bmi">BmiScreen</Text> };
});

jest.mock('@/screens/profile', () => {
  const { Text } = require('react-native');
  return { GoalsScreen: () => <Text testID="screen-goals">GoalsScreen</Text> };
});

jest.mock('@/features/training', () => {
  const { Text } = require('react-native');
  return {
    TrainingHubScreen: ({ initialScreen }: any) => (
      <Text testID="screen-training-hub">TrainingHubScreen:{initialScreen ?? 'dashboard'}</Text>
    ),
  };
});

describe('OverlayHost', () => {
  const HostWrapper: React.FC<{ onTrigger?: (overlay: ReturnType<typeof useOverlay>) => void }> = ({
    onTrigger,
  }) => {
    const overlay = useOverlay();
    React.useEffect(() => {
      onTrigger?.(overlay);
    }, [overlay, onTrigger]);

    return <OverlayHost screenWidth={390} />;
  };

  it('renders nothing active by default', async () => {
    const { queryByTestId } = await render(
      <OverlayProvider>
        <HostWrapper />
      </OverlayProvider>
    );

    expect(queryByTestId('modal-food-log')).toBeNull();
    expect(queryByTestId('modal-byok')).toBeNull();
    expect(queryByTestId('screen-water-tracker')).toBeNull();
  });

  it('renders FoodLogModal when foodLog is opened', async () => {
    let overlayContext: any;
    const { getByTestId } = await render(
      <OverlayProvider>
        <HostWrapper onTrigger={ctx => (overlayContext = ctx)} />
      </OverlayProvider>
    );

    await act(async () => {
      overlayContext.openModal({ type: 'foodLog', initialMeal: 'breakfast' });
    });

    expect(getByTestId('modal-food-log').props.children).toEqual(['FoodLogModal: ', 'breakfast']);
  });

  it('renders FoodVisionModal with preserved initialMeal', async () => {
    let overlayContext: any;
    const { getByTestId } = await render(
      <OverlayProvider>
        <HostWrapper onTrigger={ctx => (overlayContext = ctx)} />
      </OverlayProvider>
    );

    await act(async () => {
      overlayContext.openModal({ type: 'foodVision', initialMeal: 'dinner' });
    });

    expect(getByTestId('modal-food-vision').props.children).toEqual([
      'FoodVisionModal: ',
      'dinner',
    ]);
  });

  it('leaves the camera slot unset so FoodVisionModal can use the time of day', async () => {
    let overlayContext: any;
    const { getByTestId } = await render(
      <OverlayProvider>
        <HostWrapper onTrigger={ctx => (overlayContext = ctx)} />
      </OverlayProvider>
    );

    await act(async () => {
      overlayContext.openModal({ type: 'foodVision' });
    });

    expect(getByTestId('modal-food-vision').props.children).toEqual([
      'FoodVisionModal: ',
      undefined,
    ]);
  });

  it('carries the camera meal slot into search and barcode', async () => {
    let overlayContext: any;
    const { getByTestId } = await render(
      <OverlayProvider>
        <HostWrapper onTrigger={ctx => (overlayContext = ctx)} />
      </OverlayProvider>
    );

    await act(async () => {
      overlayContext.openModal({ type: 'foodVision' });
    });
    await act(async () => {
      getByTestId('vision-to-search').props.onPress();
    });
    expect(getByTestId('modal-food-log').props.children).toEqual(['FoodLogModal: ', 'breakfast']);

    await act(async () => {
      overlayContext.openModal({ type: 'foodVision' });
    });
    await act(async () => {
      getByTestId('vision-to-barcode').props.onPress();
    });
    expect(getByTestId('modal-barcode').props.children).toEqual([
      'BarcodeScannerModal: ',
      'breakfast',
    ]);
  });

  it('returns to the camera from the key sheet via onTakePhoto', async () => {
    let overlayContext: any;
    const { getByTestId, queryByTestId } = await render(
      <OverlayProvider>
        <HostWrapper onTrigger={ctx => (overlayContext = ctx)} />
      </OverlayProvider>
    );

    await act(async () => {
      overlayContext.openModal({ type: 'byokSetup' });
    });
    await act(async () => {
      fireEvent.press(getByTestId('modal-byok'));
    });

    expect(queryByTestId('modal-byok')).toBeNull();
    expect(getByTestId('modal-food-vision')).toBeTruthy();
  });

  it('renders BYOKSetupModal when byokSetup is opened', async () => {
    let overlayContext: any;
    const { getByTestId, queryByTestId } = await render(
      <OverlayProvider>
        <HostWrapper onTrigger={ctx => (overlayContext = ctx)} />
      </OverlayProvider>
    );

    await act(async () => {
      overlayContext.openModal({ type: 'byokSetup' });
    });

    expect(getByTestId('modal-byok')).toBeTruthy();

    await act(async () => {
      overlayContext.closeModal();
    });

    expect(queryByTestId('modal-byok')).toBeNull();
  });

  it('renders WaterTrackerScreen when waterTracker is opened', async () => {
    let overlayContext: any;
    const { getByTestId } = await render(
      <OverlayProvider>
        <HostWrapper onTrigger={ctx => (overlayContext = ctx)} />
      </OverlayProvider>
    );

    await act(async () => {
      overlayContext.openModal({ type: 'waterTracker' });
    });

    expect(getByTestId('screen-water-tracker')).toBeTruthy();
  });

  it('renders the BMI screen when bmi is opened', async () => {
    let overlayContext: any;
    const { getByTestId } = await render(
      <OverlayProvider>
        <HostWrapper onTrigger={ctx => (overlayContext = ctx)} />
      </OverlayProvider>
    );

    await act(async () => {
      overlayContext.openModal({ type: 'bmi' });
    });

    expect(getByTestId('screen-bmi')).toBeTruthy();
  });

  it('forwards initialScreen when opening trainingHub modal', async () => {
    let overlayContext: any;
    const { getByTestId } = await render(
      <OverlayProvider>
        <HostWrapper onTrigger={ctx => (overlayContext = ctx)} />
      </OverlayProvider>
    );

    await act(async () => {
      overlayContext.openModal({ type: 'trainingHub', initialScreen: 'muscleHeatmap' });
    });

    expect(getByTestId('screen-training-hub').props.children.join('')).toBe(
      'TrainingHubScreen:muscleHeatmap'
    );
  });

  describe('hand-over between overlays', () => {
    const open = async () => {
      let overlayContext: any;
      const view = await render(
        <OverlayProvider>
          <HostWrapper onTrigger={ctx => (overlayContext = ctx)} />
        </OverlayProvider>
      );
      return { view, ctx: () => overlayContext };
    };

    it('keeps the outgoing slide-in under the incoming one until it has opened', async () => {
      const { view, ctx } = await open();
      await act(async () => {
        ctx().openModal({ type: 'stepTracker' });
      });
      expect(view.getByTestId('screen-step-tracker')).toBeTruthy();

      await act(async () => {
        ctx().openModal({ type: 'trainingHub' });
      });
      // Both are on screen in the first frame: Today never shows between them
      expect(view.getByTestId('screen-training-hub')).toBeTruthy();
      expect(view.getByTestId('screen-step-tracker')).toBeTruthy();

      await act(async () => {
        mockOpened.current?.();
      });
      expect(view.queryByTestId('screen-step-tracker')).toBeNull();
      expect(view.getByTestId('screen-training-hub')).toBeTruthy();
    });

    it('drops the outgoing slide-in when the incoming one closes first', async () => {
      const { view, ctx } = await open();
      await act(async () => {
        ctx().openModal({ type: 'stepTracker' });
      });
      await act(async () => {
        ctx().openModal({ type: 'trainingHub' });
      });
      await act(async () => {
        ctx().closeModal();
      });
      expect(view.queryByTestId('screen-step-tracker')).toBeNull();
      expect(view.queryByTestId('screen-training-hub')).toBeNull();
    });

    it('does not keep an underlay for a first overlay', async () => {
      const { view, ctx } = await open();
      await act(async () => {
        ctx().openModal({ type: 'waterTracker' });
      });
      expect(view.getAllByTestId('slide-in-container')).toHaveLength(1);
    });

    describe('food modals on Android', () => {
      const originalOS = Platform.OS;
      beforeEach(() => {
        jest.useFakeTimers();
        Platform.OS = 'android';
      });
      afterEach(() => {
        Platform.OS = originalOS;
        jest.useRealTimers();
      });

      it('keeps Log food up while the scanner slides over it, then drops it', async () => {
        const { view, ctx } = await open();
        await act(async () => {
          ctx().openModal({ type: 'foodLog', initialMeal: 'lunch' });
        });
        await act(async () => {
          ctx().openModal({ type: 'barcodeScanner', initialMeal: 'lunch' });
        });
        expect(view.getByTestId('modal-barcode')).toBeTruthy();
        expect(view.getByTestId('modal-food-log')).toBeTruthy();

        await act(async () => {
          jest.advanceTimersByTime(1000);
        });
        expect(view.queryByTestId('modal-food-log')).toBeNull();
        expect(view.getByTestId('modal-barcode')).toBeTruthy();
      });
    });
  });
});
