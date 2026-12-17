import React from 'react';
import { Dimensions, StyleSheet } from 'react-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { MealCaptureSheet } from '../MealCaptureSheet';

const mockAddMealItem = jest.fn();
const mockRemoveMealItem = jest.fn();
const mockAnalyze = jest.fn();
const mockSaveLocal = jest.fn();
const mockViewProps: Record<string, any> = {};

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 24, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/utils/haptics', () => {
  const h = {
    selection: jest.fn(),
    success: jest.fn(),
    impactLight: jest.fn(),
    impactMedium: jest.fn(),
  };
  return { __esModule: true, default: h, haptics: h, ...h };
});
jest.mock('@/navigation/OverlayContext', () => ({ useBackHandler: jest.fn() }));
jest.mock('@/context', () => ({
  useAuth: () => ({ currentUser: { id: 'u1', isGuest: false } }),
  useDailyLog: () => ({ dailyLogs: {} }),
}));

jest.mock('expo-camera', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    CameraView: React.forwardRef(function MockCameraView(props: any, ref: any) {
      React.useImperativeHandle(ref, () => ({
        takePictureAsync: jest
          .fn()
          .mockResolvedValue({ uri: 'file://shot.jpg', width: 800, height: 600 }),
        pausePreview: jest.fn().mockResolvedValue(undefined),
        resumePreview: jest.fn().mockResolvedValue(undefined),
      }));
      return <View testID="camera-view" {...props} />;
    }),
    useCameraPermissions: () => [{ granted: true, canAskAgain: true }, jest.fn()],
  };
});

jest.mock('../../hooks/useBarcodeScanner', () => ({
  useBarcodeScanner: () => ({
    permission: { granted: true, canAskAgain: true },
    requestPermission: jest.fn(),
    isScanningLocked: false,
    isLoading: false,
    scannedProduct: null,
    scanError: null,
    scannedCode: null,
    isTorchOn: false,
    toggleTorch: jest.fn(),
    handleBarcodeScanned: jest.fn(),
    scanAgain: jest.fn(),
    reset: jest.fn(),
  }),
}));
jest.mock('../../hooks/useNutrition', () => ({
  useNutrition: () => ({
    calorieBudget: 2000,
    caloriesBurned: 0,
    caloriesConsumed: 500,
    targetProtein: 100,
    consumedProtein: 20,
    addMealItem: mockAddMealItem,
    removeMealItem: mockRemoveMealItem,
  }),
}));

jest.mock('@/services/ai', () => ({
  AIService: {
    isKeyConfigured: jest.fn().mockResolvedValue(true),
    analyzeMealPhoto: (...args: unknown[]) => mockAnalyze(...args),
  },
  AIErrorMapper: {
    fromRawError: (e: any) => e,
    createError: (type: string, message: string) => ({ type, message }),
  },
}));
jest.mock('@/services/storage/mealPhotoService', () => ({
  prepareMealPhoto: jest
    .fn()
    .mockResolvedValue({ uri: 'file://prepared.jpg', base64: 'b64', mimeType: 'image/jpeg' }),
  mealPhotoService: {
    saveMealPhotoLocally: (...args: unknown[]) => mockSaveLocal(...args),
    uploadMealPhoto: jest.fn().mockResolvedValue(null),
  },
}));

// Sibling views are stubs that expose the props the sheet gives them
jest.mock('../AnalysingView', () => ({
  AnalysingView: (p: any) => {
    mockViewProps.analysing = p;
    const { Text } = require('react-native');
    return <Text testID="view-analysing">analysing</Text>;
  },
}));
jest.mock('../MealResultView', () => ({
  MealResultView: (p: any) => {
    mockViewProps.result = p;
    const { Text } = require('react-native');
    return <Text testID="view-result">result</Text>;
  },
}));
jest.mock('../PortionPicker', () => ({ PortionPicker: () => null }));
jest.mock('../LoggedSheet', () => ({
  LoggedSheet: (p: any) => {
    mockViewProps.logged = p;
    const { Text } = require('react-native');
    return <Text testID="view-logged">logged</Text>;
  },
}));
jest.mock('../CaptureErrorView', () => ({
  CaptureErrorView: (p: any) => {
    mockViewProps.error = p;
    const { Text } = require('react-native');
    return <Text testID="view-error">error</Text>;
  },
}));

const reply = {
  name: 'Roti & dal',
  confidence: 'high',
  items: [
    {
      name: 'Roti',
      qty: 2,
      unit: 'piece',
      grams: 80,
      calories: 170,
      protein: 6,
      carbs: 34,
      fat: 2,
      fiber: 4,
      confidence: 'high',
    },
    {
      name: 'Dal',
      qty: 1,
      unit: 'katori',
      grams: 150,
      calories: 150,
      protein: 9,
      carbs: 20,
      fat: 5,
      fiber: 6,
      confidence: 'high',
    },
  ],
};

async function shoot() {
  await act(async () => {
    fireEvent.press(screen.getByLabelText('Take photo'));
  });
}

const sheetElement = () => (
  <MealCaptureSheet
    visible
    onClose={jest.fn()}
    initialMealType="lunch"
    onOpenBYOKSetup={jest.fn()}
    onOpenManualSearch={jest.fn()}
  />
);

function renderSheet() {
  return render(sheetElement());
}

describe('MealCaptureSheet', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSaveLocal.mockResolvedValue('file://saved.jpg');
    mockAnalyze.mockResolvedValue(reply);
  });

  it('goes from shutter to analysing to result', async () => {
    await renderSheet();
    await shoot();
    await waitFor(() => expect(screen.getByTestId('view-result')).toBeTruthy());
    expect(mockAnalyze).toHaveBeenCalledWith('b64', 'image/jpeg', {
      mealSlot: 'lunch',
      place: undefined,
      cooking: 'auto',
    });
    expect(mockViewProps.result.items).toHaveLength(2);
    expect(mockViewProps.result.photoUri).toBe('file://prepared.jpg');
  });

  it('shows the no-food error when the photo has no food', async () => {
    mockAnalyze.mockRejectedValue({ type: 'NO_FOOD_DETECTED', message: 'none' });
    await renderSheet();
    await shoot();
    await waitFor(() => expect(screen.getByTestId('view-error')).toBeTruthy());
    expect(mockViewProps.error.kind).toBe('no_food');
  });

  it('logs one item per food, with the photo only on the first, and undo removes them all', async () => {
    const onClose = jest.fn();
    await render(
      <MealCaptureSheet
        visible
        onClose={onClose}
        initialMealType="lunch"
        onOpenBYOKSetup={jest.fn()}
      />
    );
    await shoot();
    await waitFor(() => expect(screen.getByTestId('view-result')).toBeTruthy());
    await act(async () => {
      mockViewProps.result.onLog();
    });
    await waitFor(() => expect(screen.getByTestId('view-logged')).toBeTruthy());

    expect(mockAddMealItem).toHaveBeenCalledTimes(2);
    const [slot, food0, , id0] = mockAddMealItem.mock.calls[0];
    const [, food1, , id1] = mockAddMealItem.mock.calls[1];
    expect(slot).toBe('lunch');
    expect(id0).toMatch(/^meal_\d+$/);
    expect(id1).toBe(`${id0}_1`);
    expect(food0.imageUrl).toBe('file://saved.jpg');
    expect(food1.imageUrl).toBeUndefined();
    expect(mockSaveLocal).toHaveBeenCalledTimes(1);

    // Only the card is shown: no dark underlay behind it
    expect(screen.queryByTestId('capture-underlay')).toBeNull();

    await act(async () => {
      mockViewProps.logged.onUndo();
    });
    expect(mockRemoveMealItem).toHaveBeenCalledWith(id0);
    expect(mockRemoveMealItem).toHaveBeenCalledWith(id1);
    expect(onClose).toHaveBeenCalled();
  });

  it('shows the camera without Gallery or Search labels', async () => {
    await renderSheet();
    expect(screen.queryByText('Gallery')).toBeNull();
    expect(screen.queryByText('Search')).toBeNull();
    expect(screen.getByLabelText('Choose a photo from your gallery')).toBeTruthy();
    expect(screen.getByLabelText('Search foods instead')).toBeTruthy();
  });

  it('re-runs the analysis on the same photo when the place changes, but not the meal slot', async () => {
    await renderSheet();
    await shoot();
    await waitFor(() => expect(screen.getByTestId('view-result')).toBeTruthy());

    await act(async () => {
      mockViewProps.result.onChangeMealSlot('dinner');
    });
    expect(mockAnalyze).toHaveBeenCalledTimes(1);

    await act(async () => {
      mockViewProps.result.onChangePlace('restaurant');
    });
    await waitFor(() => expect(mockAnalyze).toHaveBeenCalledTimes(2));
    expect(mockAnalyze.mock.calls[1]).toEqual([
      'b64',
      'image/jpeg',
      { mealSlot: 'dinner', place: 'restaurant', cooking: 'auto' },
    ]);
  });

  it('shows 70 % of the window on the camera and slides to full height after a shot', async () => {
    const { height } = Dimensions.get('window');
    const compact = Math.round(height * 0.7);
    const full = height - (24 + 12);
    const view = await renderSheet();
    // The Reanimated mock reads shared values at render time, so render again after the open effect
    await view.rerender(sheetElement());
    const sheet = () => StyleSheet.flatten(screen.getByTestId('meal-capture-sheet').props.style);
    const offsetOf = () => sheet().transform[0].translateY;
    expect(sheet().top).toBe(24 + 12);
    expect(sheet().height).toBeUndefined();
    expect(StyleSheet.flatten(screen.getByTestId('capture-camera-box').props.style).height).toBe(
      compact
    );
    expect(offsetOf()).toBe(full - compact);
    await shoot();
    await waitFor(() => expect(screen.getByTestId('view-result')).toBeTruthy());
    await view.rerender(sheetElement());
    expect(offsetOf()).toBe(0);
    expect(StyleSheet.flatten(screen.getByTestId('capture-camera-box').props.style).height).toBe(
      compact
    );
  });

  it('closes when the dimmed area above the sheet is tapped', async () => {
    const onClose = jest.fn();
    await render(
      <MealCaptureSheet
        visible
        onClose={onClose}
        initialMealType="lunch"
        onOpenBYOKSetup={jest.fn()}
      />
    );
    fireEvent.press(screen.getByTestId('capture-scrim'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
