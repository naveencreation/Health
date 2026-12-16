import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ContextChips } from '../ContextChips';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/utils/haptics', () => {
  const h = { selection: jest.fn(), impactLight: jest.fn(), impactMedium: jest.fn() };
  return { __esModule: true, default: h, haptics: h, ...h };
});

describe('ContextChips', () => {
  it('calls the callbacks when options are picked', async () => {
    const onChangeMealSlot = jest.fn();
    const onChangePlace = jest.fn();
    const onChangeCooking = jest.fn();
    await render(
      <ContextChips
        mealSlot="lunch"
        cooking="auto"
        onChangeMealSlot={onChangeMealSlot}
        onChangePlace={onChangePlace}
        onChangeCooking={onChangeCooking}
      />
    );
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Where from?'));
    });
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Restaurant'));
    });
    expect(onChangePlace).toHaveBeenCalledWith('restaurant');
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Cooking'));
    });
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Fried'));
    });
    expect(onChangeCooking).toHaveBeenCalledWith('fried');
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Lunch'));
    });
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Dinner'));
    });
    expect(onChangeMealSlot).toHaveBeenCalledWith('dinner');
  });
});
