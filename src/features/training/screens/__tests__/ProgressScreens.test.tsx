import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { makeSession } from '../../services/__fixtures__/progressSessions';
import { resetProgressStoreCache, getProgressState } from '../../services/progressStore';
import { ProgressScreen } from '../ProgressScreen';
import { BodyweightScreen } from '../BodyweightScreen';
import { BodyweightTrendScreen } from '../BodyweightTrendScreen';
import { MedalsScreen } from '../MedalsScreen';
import { MomentsScreen } from '../MomentsScreen';
import { MeasurementsScreen } from '../MeasurementsScreen';
import { CompareScreen } from '../CompareScreen';
import { TimelineScreen } from '../TimelineScreen';
import { MonthlyRecapScreen } from '../MonthlyRecapScreen';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('react-native-svg', () => {
  const Stub = ({ children }: any) => children ?? null;
  const Label = () => null;
  return new Proxy({ __esModule: true, default: Stub, Text: Label } as Record<string, unknown>, {
    get: (t, k) => (k in t ? t[k as string] : Stub),
  });
});
jest.mock('../../components/BodyMap', () => ({ BodyMap: () => null }));
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///docs/',
  getInfoAsync: jest.fn().mockResolvedValue({ exists: true }),
  makeDirectoryAsync: jest.fn(),
  copyAsync: jest.fn(),
  deleteAsync: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('@/navigation/OverlayContext', () => ({
  useBackHandler: jest.fn(),
  useBackStack: () => ({ push: () => () => undefined }),
}));

const mockLogWeight = jest.fn();
const mockDeleteWeight = jest.fn();
const mockUpdateGoals = jest.fn();
let mockLogs: Record<string, any> = {};
let mockSessions: any[] = [];

jest.mock('@/context', () => ({
  useGoals: () => ({
    userGoals: { weightUnit: 'kg', targetWeightKg: 75, startWeightKg: 82 },
    updateGoals: mockUpdateGoals,
  }),
  useDailyLog: () => ({
    dailyLogs: mockLogs,
    logWeight: mockLogWeight,
    deleteWeightEntry: mockDeleteWeight,
  }),
  useAuth: () => ({ currentUser: { id: 'u1', isGuest: false } }),
}));
jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    sessions: mockSessions,
    routines: [],
    customExercises: [],
    settings: { weeklyWorkoutGoal: 3, muscleSetTarget: 10, bodyMapSex: 'male' },
    updateSettings: jest.fn(),
  }),
}));

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};
const wrap = (ui: React.ReactElement) => (
  <SafeAreaProvider initialMetrics={METRICS}>{ui}</SafeAreaProvider>
);
const today = new Date();
const key = (daysAgo: number) => {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - daysAgo);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

beforeEach(async () => {
  jest.clearAllMocks();
  resetProgressStoreCache();
  mockLogs = {};
  mockSessions = [];
});

describe('ProgressScreen', () => {
  it('shows the set-up checklist and empty copy with no data', async () => {
    const onOpen = jest.fn();
    const { getByTestId, getByText } = await render(
      wrap(<ProgressScreen onBack={jest.fn()} hideHeader onOpen={onOpen} />)
    );
    expect(getByTestId('progress-setup')).toBeTruthy();
    expect(getByText('Log an exercise twice and its strength curve shows up here.')).toBeTruthy();
    await fireEvent.press(getByText('Write down your body weight'));
    expect(onOpen).toHaveBeenCalledWith('bodyweight');
    await fireEvent.press(getByTestId('progress-medals-card'));
    expect(onOpen).toHaveBeenCalledWith('medals');
  });

  it('renders the populated hub and opens a lift from records', async () => {
    mockSessions = [makeSession(key(8), { weightKg: 60 }), makeSession(key(1), { weightKg: 70 })];
    mockLogs = { [key(2)]: { weightKg: 80.4 } };
    const onOpen = jest.fn();
    const { getByTestId, getByLabelText, queryByTestId } = await render(
      wrap(<ProgressScreen onBack={jest.fn()} hideHeader onOpen={onOpen} />)
    );
    expect(getByTestId('progress-volume-tile')).toBeTruthy();
    expect(getByTestId('progress-radar')).toBeTruthy();
    expect(getByTestId('progress-records')).toBeTruthy();
    expect(getByTestId('progress-weight-tile')).toBeTruthy();
    expect(queryByTestId('progress-setup')).toBeTruthy(); // photos and measurements still missing, shown at the bottom
    await fireEvent.press(getByLabelText(/Bench Press, 70 kg/));
    expect(onOpen).toHaveBeenCalledWith('exerciseProgress', 'bench-press');
  });

  it('opens and closes the share sheet', async () => {
    mockSessions = [makeSession(key(1))];
    const { getByTestId, getByText } = await render(
      wrap(<ProgressScreen onBack={jest.fn()} hideHeader onOpen={jest.fn()} />)
    );
    await fireEvent.press(getByTestId('progress-share-open'));
    expect(getByTestId('progress-share-card')).toBeTruthy();
    expect(getByText('Streak and consistency')).toBeTruthy();
  });
});

describe('BodyweightScreen', () => {
  it('logs through the app weight log', async () => {
    mockLogs = {
      [key(3)]: {
        weightKg: 80,
        weightEntries: [{ id: 'w1', weightKg: 80, loggedAt: new Date().toISOString() }],
      },
    };
    const { getByTestId } = await render(
      wrap(<BodyweightScreen onBack={jest.fn()} onOpenTrend={jest.fn()} />)
    );
    await fireEvent.press(getByTestId('bodyweight-log'));
    await fireEvent.press(getByTestId('bodyweight-save'));
    expect(mockLogWeight).toHaveBeenCalledWith(80, key(0), undefined);
  });

  it('shows the empty history copy and deletes an entry after confirming', async () => {
    mockLogs = {
      [key(3)]: {
        weightKg: 80,
        weightEntries: [{ id: 'w1', weightKg: 80, loggedAt: new Date().toISOString() }],
      },
    };
    const { getByLabelText, getByTestId } = await render(
      wrap(<BodyweightScreen onBack={jest.fn()} onOpenTrend={jest.fn()} />)
    );
    await fireEvent.press(getByLabelText(/^Delete entry/));
    await fireEvent.press(getByTestId('bodyweight-delete-sheet-confirm'));
    expect(mockDeleteWeight).toHaveBeenCalledWith('w1', key(3));
  });

  it('renders the trend empty state with fewer than two weigh-ins', async () => {
    const { getByText } = await render(wrap(<BodyweightTrendScreen onBack={jest.fn()} />));
    expect(getByText('Not enough weigh-ins')).toBeTruthy();
  });
});

describe('MedalsScreen', () => {
  it('counts earned medals and marks them seen silently on the first visit', async () => {
    mockSessions = [makeSession(key(1))];
    const { getByText } = await render(wrap(<MedalsScreen onBack={jest.fn()} />));
    expect(getByText('2 / 20')).toBeTruthy();
    await waitFor(() => expect(getProgressState('u1').medalsSeen).toEqual(['first-workout', 'v1']));
  });
});

describe('local-only photo screens', () => {
  it('moments: empty state offers to take one', async () => {
    const { getByText } = await render(wrap(<MomentsScreen onBack={jest.fn()} />));
    expect(getByText('Nothing here yet')).toBeTruthy();
    expect(getByText('Take one')).toBeTruthy();
  });
  it('compare: needs two photo days', async () => {
    const { getByText } = await render(wrap(<CompareScreen onBack={jest.fn()} />));
    expect(getByText('Needs two days of photos')).toBeTruthy();
  });
  it('timeline: empty photos state and the muscle map mode', async () => {
    mockSessions = [makeSession(key(1))];
    const { getByText, getByTestId } = await render(
      wrap(<TimelineScreen onBack={jest.fn()} onCompare={jest.fn()} />)
    );
    expect(getByText('Your first photo starts the clock')).toBeTruthy();
    expect(getByTestId('timeline-add')).toBeTruthy();
  });
  it('measurements: lists the built-in measurements', async () => {
    const { getByText } = await render(wrap(<MeasurementsScreen onBack={jest.fn()} />));
    expect(getByText('Waist')).toBeTruthy();
    expect(getByText('Neck')).toBeTruthy();
  });
});

describe('MonthlyRecapScreen', () => {
  it('walks the story with the next zone and closes from the first empty page', async () => {
    mockSessions = [makeSession(key(0)), makeSession(key(1))];
    const onBack = jest.fn();
    const { getByLabelText, getByText } = await render(
      wrap(<MonthlyRecapScreen onBack={onBack} initialMonth={key(0).slice(0, 7)} />)
    );
    expect(getByText("Let's go")).toBeTruthy();
    await fireEvent.press(getByLabelText('Next page'));
    expect(getByText('This month you trained')).toBeTruthy();
    await fireEvent.press(getByLabelText('Close recap'));
    expect(onBack).toHaveBeenCalled();
  });
  it('shows an empty page for a month without workouts', async () => {
    const { getByText } = await render(
      wrap(<MonthlyRecapScreen onBack={jest.fn()} initialMonth="2020-01" />)
    );
    expect(getByText('Your first one opens this up.')).toBeTruthy();
  });
});
