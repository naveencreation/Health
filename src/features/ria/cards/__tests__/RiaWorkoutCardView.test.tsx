import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { RiaWorkoutCardView } from '../RiaWorkoutCardView';

const mockStart = jest.fn();

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/features/training/hooks/useTraining', () => ({ useOptionalTraining: () => null }));
jest.mock('@/features/training/hooks/useStartWorkout', () => ({
  useOptionalStartWorkout: () => ({ start: mockStart }),
}));

const data: any = {
  id: 'card-conflict',
  title: 'Push Day',
  state: 'proposed',
  exercises: [],
};

describe('RiaWorkoutCardView', () => {
  it('shows readable sets and rest for rep-based and timed exercises', async () => {
    const view = await render(<RiaWorkoutCardView data={{ ...data, exercises: [
      { exerciseId: 'bench', name: 'Bench Press', sets: 3, reps: '8-10', restSec: 120 },
      { exerciseId: 'plank', name: 'Plank', sets: 1, reps: '30s', restSec: 60 },
    ] }} />);
    expect(view.getByText('3 sets × 8-10 reps · 120 sec rest')).toBeTruthy();
    expect(view.getByText('1 set × 30s · 60 sec rest')).toBeTruthy();
  });

  it('marks the card started when a conflict-sheet start resolves later', async () => {
    mockStart.mockReturnValue({ status: 'conflict' });
    const view = await render(<RiaWorkoutCardView data={data} />);
    await fireEvent.press(view.getByTestId('ria-workout-card-start'));
    expect(view.getByText('Start now')).toBeTruthy();
    // The user picks "finish & start" in the sheet; the host runs the parked request
    const opts = mockStart.mock.calls[0][0];
    await act(async () => {
      opts.onStarted();
    });
    expect(view.getByText('Opened')).toBeTruthy();
  });
});
