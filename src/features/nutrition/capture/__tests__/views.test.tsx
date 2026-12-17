import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import type { MealPhotoResult } from '@/services/ai/types/ai.types';
import { CaptureErrorView } from '../CaptureErrorView';
import { LoggedSheet } from '../LoggedSheet';
import { MealResultView } from '../MealResultView';
import { PortionPicker } from '../PortionPicker';
import { toResultItems } from '../mealPhotoMath';
import type { MealResultViewProps } from '../types';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('@/utils/haptics', () => {
  const h = {
    selection: jest.fn(),
    success: jest.fn(),
    impactLight: jest.fn(),
    impactMedium: jest.fn(),
  };
  return { __esModule: true, default: h, haptics: h, ...h };
});

const result: MealPhotoResult = {
  name: 'Roti & dal',
  confidence: 'medium',
  notes: 'Light on protein.',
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
      fiber: 5,
      confidence: 'low',
    },
  ],
};

function resultProps(over: Partial<MealResultViewProps> = {}): MealResultViewProps {
  return {
    photoUri: 'file://p.jpg',
    result,
    items: toResultItems(result),
    mealSlot: 'lunch',
    cooking: 'auto',
    dayImpact: { allowance: 2000, consumedBefore: 500, proteinTarget: 100, proteinBefore: 20 },
    isSaving: false,
    onChangeMealSlot: jest.fn(),
    onChangePlace: jest.fn(),
    onChangeCooking: jest.fn(),
    onOpenPortion: jest.fn(),
    onRemoveItem: jest.fn(),
    onAddMissing: jest.fn(),
    onRetake: jest.fn(),
    onLog: jest.fn(),
    onClose: jest.fn(),
    ...over,
  };
}

describe('MealResultView', () => {
  it('renders title, rows and totals and wires callbacks', async () => {
    const props = resultProps();
    const screen = await render(<MealResultView {...props} />);
    expect(screen.getByText('Roti & dal')).toBeTruthy();
    expect(screen.getByText('Fairly sure')).toBeTruthy();
    expect(screen.getByText('80 g · 170 kcal')).toBeTruthy();
    expect(screen.getByText('2 pieces')).toBeTruthy();
    expect(screen.getByText('Light on protein.')).toBeTruthy();
    expect(screen.getByLabelText('Log to Lunch, 320 kilocalories')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Roti, 2 pieces. Change portion'));
    expect(props.onOpenPortion).toHaveBeenCalledWith('item_0');
    await fireEvent.press(screen.getByLabelText('Remove Dal'));
    expect(props.onRemoveItem).toHaveBeenCalledWith('item_1');
    await fireEvent.press(screen.getByLabelText('Log to Lunch, 320 kilocalories'));
    expect(props.onLog).toHaveBeenCalled();
  });

  it('expands a chip and reports the pick', async () => {
    const props = resultProps();
    const screen = await render(<MealResultView {...props} />);
    await fireEvent.press(screen.getByLabelText('Lunch'));
    await fireEvent.press(screen.getByLabelText('Dinner'));
    expect(props.onChangeMealSlot).toHaveBeenCalledWith('dinner');
  });

  it('hides place and cooking chips for a barcode product and the remove when one item is left', async () => {
    const one = { ...result, items: [result.items[0]] };
    const screen = await render(
      <MealResultView
        {...resultProps({ result: one, items: toResultItems(one), fromBarcode: true })}
      />
    );
    expect(screen.queryByLabelText('Where from?')).toBeNull();
    expect(screen.queryByLabelText('Cooking')).toBeNull();
    expect(screen.queryByLabelText('Remove Roti')).toBeNull();
  });
});

describe('PortionPicker', () => {
  it('calls onChange when a number is picked and onDone', async () => {
    const onChange = jest.fn();
    const onDone = jest.fn();
    const item = toResultItems(result)[0];
    const screen = await render(
      <PortionPicker
        visible
        item={item}
        mealCaloriesBefore={320}
        onChange={onChange}
        onDone={onDone}
      />
    );
    await fireEvent.press(screen.getByLabelText('3 pieces'));
    expect(onChange).toHaveBeenCalledWith('item_0', 3);
    await fireEvent.press(screen.getByLabelText('Done'));
    expect(onDone).toHaveBeenCalled();
  });
});

describe('LoggedSheet', () => {
  it('calls onDone and onUndo', async () => {
    const onDone = jest.fn();
    const onUndo = jest.fn();
    const screen = await render(
      <LoggedSheet
        photoUri="file://p.jpg"
        title="Roti & dal"
        mealSlot="lunch"
        totals={{ calories: 320, protein: 15, carbs: 54, fat: 7, fiber: 9 }}
        itemCount={2}
        caloriesLeftAfter={1180}
        onDone={onDone}
        onUndo={onUndo}
      />
    );
    expect(screen.getByText('Logged to Lunch')).toBeTruthy();
    expect(screen.getByText(/2 foods/)).toBeTruthy();
    expect(screen.getByText('1,180 kcal')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Done'));
    await fireEvent.press(screen.getByLabelText('Undo logging this meal'));
    expect(onDone).toHaveBeenCalled();
    expect(onUndo).toHaveBeenCalled();
  });
});

describe('LoggedSheet copy', () => {
  const base = {
    photoUri: 'file://p.jpg',
    title: 'Feast',
    mealSlot: 'lunch' as const,
    totals: { calories: 3280, protein: 15, carbs: 54, fat: 7, fiber: 9 },
    itemCount: 1,
    onDone: jest.fn(),
    onUndo: jest.fn(),
  };
  it('says over today and formats calories when over budget', async () => {
    const screen = await render(<LoggedSheet {...base} caloriesLeftAfter={-1234} />);
    expect(screen.getByText('1,234 kcal')).toBeTruthy();
    expect(screen.getByText(/over today/)).toBeTruthy();
    expect(screen.getByText('3,280')).toBeTruthy();
  });
  it('says left today otherwise', async () => {
    const screen = await render(<LoggedSheet {...base} caloriesLeftAfter={900} />);
    expect(screen.getByText(/left today/)).toBeTruthy();
  });
});

describe('CaptureErrorView', () => {
  it('no_key shows the connect button', async () => {
    const onConnectKey = jest.fn();
    const screen = await render(
      <CaptureErrorView
        kind="no_key"
        onRetake={jest.fn()}
        onSearch={jest.fn()}
        onConnectKey={onConnectKey}
        onClose={jest.fn()}
      />
    );
    await fireEvent.press(screen.getByLabelText('Connect Gemini key'));
    expect(onConnectKey).toHaveBeenCalled();
    expect(screen.queryByLabelText('Retake')).toBeNull();
  });
});
