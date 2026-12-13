import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { WaterTimelineRow, timelinePosition } from '../WaterTimelineRow';

jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
  MaterialCommunityIcons: () => null,
}));

const entry = {
  id: 'w1',
  amountMl: 250,
  beverageType: 'water',
  loggedAt: '2026-11-10T08:00:00.000Z',
};

describe('WaterTimelineRow', () => {
  it('shows the amount without a visible beverage name', async () => {
    const screen = await render(
      <WaterTimelineRow
        entry={entry}
        position="single"
        onPressEdit={jest.fn()}
        onPressDelete={jest.fn()}
      />
    );
    expect(screen.getByText('250 mL')).toBeTruthy();
    expect(screen.queryByText('Water')).toBeNull();
    expect(screen.queryByText("Doesn't count toward water")).toBeNull();
  });

  it('notes drinks that do not count toward water', async () => {
    const screen = await render(
      <WaterTimelineRow
        entry={{ ...entry, beverageType: 'beer' }}
        position="single"
        onPressEdit={jest.fn()}
        onPressDelete={jest.fn()}
      />
    );
    expect(screen.getByText("Beer · Doesn't count toward water")).toBeTruthy();
  });

  it('names non-water drinks on the first line', async () => {
    const screen = await render(
      <WaterTimelineRow
        entry={{ ...entry, beverageType: 'coffee' }}
        position="single"
        onPressEdit={jest.fn()}
        onPressDelete={jest.fn()}
      />
    );
    expect(screen.getByText('Coffee')).toBeTruthy();
  });

  it('routes row and trash presses to their handlers', async () => {
    const onPressEdit = jest.fn();
    const onPressDelete = jest.fn();
    const screen = await render(
      <WaterTimelineRow
        entry={entry}
        position="single"
        onPressEdit={onPressEdit}
        onPressDelete={onPressDelete}
      />
    );
    await fireEvent.press(screen.getByLabelText('Edit 250 mL Water entry'));
    expect(onPressEdit).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByLabelText('Delete 250 mL Water entry'));
    expect(onPressDelete).toHaveBeenCalledTimes(1);
    expect(onPressEdit).toHaveBeenCalledTimes(1);
  });
});

describe('timelinePosition', () => {
  it('places rows so the rail runs between icons and stops at the ends', () => {
    expect(timelinePosition(0, 1)).toBe('single');
    expect(timelinePosition(0, 3)).toBe('first');
    expect(timelinePosition(1, 3)).toBe('middle');
    expect(timelinePosition(2, 3)).toBe('last');
  });

  it('keeps the rail going past the last shown row when more rows are hidden', () => {
    expect(timelinePosition(0, 1, true)).toBe('first');
    expect(timelinePosition(2, 3, true)).toBe('middle');
  });
});
