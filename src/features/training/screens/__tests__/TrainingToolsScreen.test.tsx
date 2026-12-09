import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { TrainingToolsScreen } from '../TrainingToolsScreen';
import { ToolDetailScreen } from '../ToolDetailScreen';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/context', () => ({
  useGoals: () => ({ userGoals: { weightUnit: 'kg', age: 30, heightCm: 180, gender: 'male' } }),
  useAuth: () => ({ currentUser: null }),
}));
jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    activeGym: {
      id: 'g',
      name: 'Gym',
      barKg: 20,
      availableBarsKg: [20],
      platesPairs: { '25': 2, '20': 2, '10': 2, '5': 2, '2.5': 2, '1.25': 2 },
    },
    settings: { weightStepKg: 2.5, weightStepLb: 5 },
    sessions: [],
  }),
}));

describe('TrainingToolsScreen', () => {
  it('lists the tools and opens one', async () => {
    const onOpenTool = jest.fn();
    const onOpenRoute = jest.fn();
    const { getByTestId } = await render(
      <TrainingToolsScreen onBack={jest.fn()} onOpenTool={onOpenTool} onOpenRoute={onOpenRoute} />
    );
    await fireEvent.press(getByTestId('tool-card-rm'));
    expect(onOpenTool).toHaveBeenCalledWith('rm');
    await fireEvent.press(getByTestId('more-notes'));
    expect(onOpenRoute).toHaveBeenCalledWith('notes');
  });

  it('renders a tool detail screen with a back action', async () => {
    const onBack = jest.fn();
    const { getByLabelText, getByTestId } = await render(
      <ToolDetailScreen toolId="rm" onBack={onBack} />
    );
    expect(getByTestId('tool-detail-screen')).toBeTruthy();
    await fireEvent.press(getByLabelText(/Back/));
    expect(onBack).toHaveBeenCalled();
  });
});
