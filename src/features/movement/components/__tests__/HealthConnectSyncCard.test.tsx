import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { HealthConnectSyncCard } from '../HealthConnectSyncCard';

jest.mock('expo-image', () => ({
  Image: 'ExpoImage',
}));

jest.mock('@expo/vector-icons', () => ({
  Ionicons: 'Ionicons',
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn().mockResolvedValue(undefined),
  ImpactFeedbackStyle: { Light: 'light' },
}));

const mockFireHaptic = jest.fn();
jest.mock('@/components/motion/haptic', () => ({
  fireHaptic: (...args: unknown[]) => mockFireHaptic(...args),
}));

describe('HealthConnectSyncCard', () => {
  beforeEach(() => mockFireHaptic.mockClear());

  test('fires success when a sync finishes and warning when it fails', async () => {
    const screen = await render(
      <HealthConnectSyncCard isConnected loading onConnect={jest.fn()} />
    );
    expect(mockFireHaptic).not.toHaveBeenCalled();

    await screen.rerender(
      <HealthConnectSyncCard
        isConnected
        loading={false}
        syncedCount={500}
        feedbackMessage="✓ Synced 500 steps"
        onConnect={jest.fn()}
      />
    );
    expect(mockFireHaptic).toHaveBeenCalledWith('success');

    await screen.rerender(<HealthConnectSyncCard isConnected loading onConnect={jest.fn()} />);
    await screen.rerender(
      <HealthConnectSyncCard
        isConnected
        loading={false}
        feedbackMessage="Sync failed"
        onConnect={jest.fn()}
      />
    );
    expect(mockFireHaptic).toHaveBeenLastCalledWith('warning');
  });

  test('renders 1-tap setup card when disconnected', async () => {
    const mockConnect = jest.fn();
    const { getByText, getByLabelText } = await render(
      <HealthConnectSyncCard isConnected={false} onConnect={mockConnect} />
    );

    expect(getByText('Sync with Health Connect')).toBeTruthy();
    expect(getByText('Steps from Samsung Health, your watch and other apps')).toBeTruthy();
    expect(getByText('Set Up')).toBeTruthy();

    fireEvent.press(getByLabelText('Connect Health Connect'));
    expect(mockConnect).toHaveBeenCalledTimes(1);
  });

  test('shows sync errors even when a previous count exists', async () => {
    const { getByText } = await render(
      <HealthConnectSyncCard
        isConnected
        syncedCount={1269}
        feedbackMessage="Sync failed"
        onConnect={jest.fn()}
      />
    );
    expect(getByText('Sync failed')).toBeTruthy();
  });

  test('renders minimal status bar when connected with synced steps', async () => {
    const mockConnect = jest.fn();
    const mockOpenSettings = jest.fn();
    const { getByText, getByLabelText } = await render(
      <HealthConnectSyncCard
        isConnected={true}
        syncedCount={1269}
        onConnect={mockConnect}
        onOpenSettings={mockOpenSettings}
      />
    );

    expect(getByText('Health Connect Active')).toBeTruthy();
    expect(getByText('✓ 1,269 steps')).toBeTruthy();

    // Tap bar to open settings
    fireEvent.press(getByLabelText('Manage Health Connect settings'));
    expect(mockOpenSettings).toHaveBeenCalledTimes(1);

    // Tap sync refresh button
    fireEvent.press(getByLabelText('Sync steps data now'));
    expect(mockConnect).toHaveBeenCalledTimes(1);
  });
});
