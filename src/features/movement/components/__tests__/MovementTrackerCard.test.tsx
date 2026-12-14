import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { MovementTrackerCard } from '../MovementTrackerCard';

const mockAddSteps = jest.fn();
const mockAddWorkout = jest.fn();
const mockUpdateWorkout = jest.fn();
const mockRemoveWorkout = jest.fn();

const mockCreateLog = (steps = 6420) => ({
  steps,
  stepEntries: steps ? [{ id: 'manual', steps, source: 'manual' }] : [],
  activities: [
    {
      id: 'act-1',
      name: 'Brisk Walk',
      durationMinutes: 30,
      caloriesBurned: 130,
      loggedAt: '2026-10-02T10:00:00Z',
    },
  ],
});

let mockCurrentLogState = mockCreateLog();
const mockOpenModal = jest.fn();
let mockOverlayEnabled = false;

jest.mock('@/navigation/OverlayContext', () => ({
  useOptionalOverlayActions: () => (mockOverlayEnabled ? { openModal: mockOpenModal } : null),
  useBackHandler: jest.fn(),
}));

jest.mock('@/context', () => ({
  useDailyLog: () => ({
    currentLog: mockCurrentLogState,
    addSteps: mockAddSteps,
    addWorkout: mockAddWorkout,
    updateWorkout: mockUpdateWorkout,
    removeWorkout: mockRemoveWorkout,
  }),
  useGoals: () => ({
    userGoals: {
      stepGoal: 10000,
    },
  }),
}));

jest.mock('@expo/vector-icons', () => ({
  Feather: 'Feather',
  Ionicons: 'Ionicons',
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: {
    Light: 'light',
    Medium: 'medium',
    Heavy: 'heavy',
  },
}));

// react-native-reanimated: the global mock in jest.setup.js

const mockFireHaptic = jest.fn();
jest.mock('@/components/motion/haptic', () => ({
  fireHaptic: (...args: unknown[]) => mockFireHaptic(...args),
}));

describe('MovementTrackerCard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCurrentLogState = mockCreateLog();
    mockOverlayEnabled = false;
  });

  test('renders title, step count, target goal, distance in km, burn estimate, and progress percentage', async () => {
    const { getByText, getByLabelText } = await render(<MovementTrackerCard />);

    expect(getByText('Movement')).toBeTruthy();
    expect(getByText('6,420')).toBeTruthy();
    expect(getByText('/ 10,000 steps')).toBeTruthy();
    expect(getByText('64%')).toBeTruthy();
    expect(getByText('4.9 km')).toBeTruthy();
    expect(getByText('257 kcal')).toBeTruthy();
    expect(getByLabelText('6,420 of 10,000 steps, 64% of daily goal')).toBeTruthy();
  });

  test('renders Goal Smashed celebration badge when steps >= stepGoal', async () => {
    mockCurrentLogState = mockCreateLog(11000);
    const { getByText } = await render(<MovementTrackerCard />);

    expect(getByText(/Goal Smashed! \(110%\)/)).toBeTruthy();
  });

  test('calls addSteps when plus stepper is tapped', async () => {
    const { getByLabelText } = await render(<MovementTrackerCard />);

    const addBtn = getByLabelText('Add 1,000 steps');
    fireEvent.press(addBtn);
    expect(mockAddSteps).toHaveBeenCalledWith(1000);
  });

  test('calls addSteps with negative amount when minus stepper is tapped', async () => {
    const { getByLabelText } = await render(<MovementTrackerCard />);

    const minusBtn = getByLabelText('Decrease steps by 1,000');
    fireEvent.press(minusBtn);
    expect(mockAddSteps).toHaveBeenCalledWith(-1000);
  });

  test('Undo restores every removal made while the toast was showing', async () => {
    const { getByLabelText, getByText } = await render(<MovementTrackerCard />);

    await fireEvent.press(getByLabelText('Decrease steps by 1,000'));
    await fireEvent.press(getByLabelText('Decrease steps by 1,000'));
    expect(getByText('Removed 2,000 steps')).toBeTruthy();

    mockAddSteps.mockClear();
    await fireEvent.press(getByLabelText('Undo removing 2,000 steps'));
    expect(mockAddSteps).toHaveBeenCalledTimes(1);
    expect(mockAddSteps).toHaveBeenCalledWith(2000);
  });

  test('disables subtraction when steps are synced rather than manual', async () => {
    mockCurrentLogState = { ...mockCreateLog(), stepEntries: [] };
    const { getByLabelText } = await render(<MovementTrackerCard />);
    expect(getByLabelText('Decrease steps by 1,000').props.accessibilityState?.disabled).toBe(true);
  });

  test('a preset in edit mode updates the draft without adding a second workout', async () => {
    const { getByLabelText } = await render(<MovementTrackerCard />);
    await fireEvent.press(getByLabelText('Edit workout Brisk Walk'));
    await fireEvent.press(getByLabelText('Select Gym / Weights workout'));
    expect(mockAddWorkout).not.toHaveBeenCalled();
    await fireEvent.press(getByLabelText('Save custom workout'));
    expect(mockUpdateWorkout).toHaveBeenCalledWith('act-1', {
      name: 'Gym / Weights',
      durationMinutes: 45,
      caloriesBurned: 220,
    });
  });

  test('disables minus button when steps are 0', async () => {
    mockCurrentLogState = mockCreateLog(0);
    const { getByLabelText } = await render(<MovementTrackerCard />);

    const minusBtn = getByLabelText('Decrease steps by 1,000');
    expect(minusBtn.props.accessibilityState?.disabled).toBe(true);
  });

  test('displays logged workouts and allows removing an activity', async () => {
    const { getByText, getByLabelText } = await render(<MovementTrackerCard />);

    expect(getByText('Workouts (1)')).toBeTruthy();
    expect(getByText('+130 kcal total')).toBeTruthy();
    expect(getByText('Brisk Walk')).toBeTruthy();

    const removeBtn = getByLabelText('Remove workout Brisk Walk');
    fireEvent.press(removeBtn);
    expect(mockRemoveWorkout).toHaveBeenCalledWith('act-1');
  });

  test('opens workout modal and logs quick workout', async () => {
    const { getByLabelText, getAllByText, getByText } = await render(<MovementTrackerCard />);

    // Tap + Workout button
    const workoutBtn = getByLabelText('Log workout');
    fireEvent.press(workoutBtn);

    await waitFor(() => {
      expect(getAllByText('Log workout').length).toBeGreaterThan(0);
    });

    expect(getByText('Tap one to log it instantly')).toBeTruthy();

    // Select Gym / Weights preset
    const gymBtn = getByLabelText('Log Gym / Weights workout');
    fireEvent.press(gymBtn);

    expect(mockAddWorkout).toHaveBeenCalledWith('Gym / Weights', 45, 220);
  });

  test('tapping workout chip opens edit mode and updates activity', async () => {
    const { getByLabelText, getByText } = await render(<MovementTrackerCard />);

    const editChip = getByLabelText('Edit workout Brisk Walk');
    fireEvent.press(editChip);

    await waitFor(() => {
      expect(getByText('Edit workout')).toBeTruthy();
    });

    const updateBtn = getByLabelText('Save custom workout');
    expect(getByText('Save changes')).toBeTruthy();
    fireEvent.press(updateBtn);

    expect(mockUpdateWorkout).toHaveBeenCalledWith('act-1', {
      name: 'Brisk Walk',
      durationMinutes: 30,
      caloriesBurned: 130,
    });
    expect(mockRemoveWorkout).not.toHaveBeenCalled();
    expect(mockAddWorkout).not.toHaveBeenCalled();
  });

  test('training-generated rows are read-only and open the Training session', async () => {
    mockOverlayEnabled = true;
    mockCurrentLogState = {
      ...mockCreateLog(),
      activities: [
        {
          id: 'training_s1',
          name: 'Push Day',
          durationMinutes: 45,
          caloriesBurned: 180,
          loggedAt: '2026-10-02T10:00:00Z',
        },
      ],
    };
    const { getByLabelText, queryByLabelText, getByText } = await render(<MovementTrackerCard />);
    expect(getByText(/From Training/)).toBeTruthy();
    expect(queryByLabelText('Edit workout Push Day')).toBeNull();
    expect(queryByLabelText('Remove workout Push Day')).toBeNull();
    fireEvent.press(getByLabelText('Open training session Push Day'));
    expect(mockOpenModal).toHaveBeenCalledWith({
      type: 'trainingHub',
      initialScreen: 'sessionDetail',
      sessionId: 's1',
    });
    expect(mockRemoveWorkout).not.toHaveBeenCalled();
  });

  test('removing a workout offers Undo, which logs it again', async () => {
    const { getByLabelText, getByText } = await render(<MovementTrackerCard />);

    await fireEvent.press(getByLabelText('Remove workout Brisk Walk'));
    expect(mockRemoveWorkout).toHaveBeenCalledWith('act-1');
    expect(getByText('Removed Brisk Walk')).toBeTruthy();

    await fireEvent.press(getByLabelText('Undo'));
    expect(mockAddWorkout).toHaveBeenCalledWith('Brisk Walk', 30, 130);
  });

  test('logging a quick workout offers Undo, which removes it', async () => {
    const { getByLabelText, getByText } = await render(<MovementTrackerCard />);

    await fireEvent.press(getByLabelText('Log workout'));
    await fireEvent.press(getByLabelText('Log Brisk Walk workout'));
    expect(mockAddWorkout).toHaveBeenCalledWith('Brisk Walk', 30, 130);
    expect(getByText('Logged Brisk Walk')).toBeTruthy();

    // The mocked log already holds a "Brisk Walk" (act-1): Undo removes the newest one with the name
    await fireEvent.press(getByLabelText('Undo'));
    expect(mockRemoveWorkout).toHaveBeenCalledWith('act-1');
  });

  test('saving a workout fires success and an invalid form fires warning', async () => {
    const { getByLabelText } = await render(<MovementTrackerCard />);

    await fireEvent.press(getByLabelText('Log workout'));
    await fireEvent.press(getByLabelText('Save custom workout'));
    expect(mockFireHaptic).toHaveBeenCalledWith('warning');
    expect(mockAddWorkout).not.toHaveBeenCalled();

    await fireEvent.changeText(getByLabelText('Workout name'), 'Rowing');
    await fireEvent.press(getByLabelText('Save custom workout'));
    expect(mockFireHaptic).toHaveBeenCalledWith('success');
    expect(mockAddWorkout).toHaveBeenCalledWith('Rowing', 30, 150);
  });
});
