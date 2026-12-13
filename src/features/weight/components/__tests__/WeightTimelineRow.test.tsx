import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { WeightTimelineRow, weightTimelinePosition } from '../WeightTimelineRow';
import type { WeightHistoryRow } from '../../services/weightHistory';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

const base: WeightHistoryRow = {
  id: 'a',
  date: '2020-03-05',
  weightKg: 72.4,
  deltaKg: -0.6,
  daysSincePrevious: 3,
  isFirstEver: false,
  loggedAt: '2020-03-05T08:30:00',
  note: 'After run',
};

const renderRow = async (item: Partial<WeightHistoryRow> = {}) => {
  const onPressEdit = jest.fn();
  const onPressDelete = jest.fn();
  const screen = await render(
    <WeightTimelineRow
      item={{ ...base, ...item }}
      unit="kg"
      position="middle"
      onPressEdit={onPressEdit}
      onPressDelete={onPressDelete}
    />
  );
  return { screen, onPressEdit, onPressDelete };
};

describe('WeightTimelineRow', () => {
  it('tapping the row edits it', async () => {
    const { screen, onPressEdit } = await renderRow();
    await fireEvent.press(screen.getByLabelText('Edit 72.4 kg weigh-in from Mar 5'));
    expect(onPressEdit).toHaveBeenCalled();
  });

  it('the trash button starts a delete', async () => {
    const { screen, onPressDelete } = await renderRow();
    await fireEvent.press(screen.getByLabelText('Delete 72.4 kg weigh-in from Mar 5'));
    expect(onPressDelete).toHaveBeenCalled();
  });

  it('shows the date, time and the wait since the last weigh-in', async () => {
    const { screen } = await renderRow();
    expect(screen.getByText('Mar 5')).toBeTruthy();
    expect(screen.getByText('8:30 AM')).toBeTruthy();
    expect(screen.getByText('in 3 days')).toBeTruthy();
  });

  it('shows the note, weight and a signed loss', async () => {
    const { screen } = await renderRow();
    expect(screen.getByText('72.4 kg')).toBeTruthy();
    expect(screen.getByText('After run')).toBeTruthy();
    expect(screen.getByText('−0.6 kg')).toBeTruthy();
  });

  it('shows a signed gain', async () => {
    const { screen } = await renderRow({ deltaKg: 1.2 });
    expect(screen.getByText('+1.2 kg')).toBeTruthy();
  });

  it('shows a zero change as 0.0', async () => {
    const { screen } = await renderRow({ deltaKg: 0 });
    expect(screen.getByText('0.0 kg')).toBeTruthy();
  });

  it('labels the oldest weigh-in instead of a change', async () => {
    const { screen } = await renderRow({ isFirstEver: true });
    expect(screen.getByText('First weigh-in')).toBeTruthy();
    expect(screen.queryByText('−0.6 kg')).toBeNull();
    expect(screen.queryByText(/^in |same day/)).toBeNull();
  });
});

describe('weightTimelinePosition', () => {
  it('places rows on the rail', () => {
    expect(weightTimelinePosition(0, 1)).toBe('single');
    expect(weightTimelinePosition(0, 3)).toBe('first');
    expect(weightTimelinePosition(1, 3)).toBe('middle');
    expect(weightTimelinePosition(2, 3)).toBe('last');
    expect(weightTimelinePosition(2, 3, true)).toBe('middle');
    expect(weightTimelinePosition(0, 1, true)).toBe('first');
  });
});
