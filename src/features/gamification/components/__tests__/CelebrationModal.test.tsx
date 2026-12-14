import React from 'react';
import { render } from '@testing-library/react-native';
import { CelebrationModal } from '../CelebrationModal';
import type { EvaluatedAchievement } from '../../engine/AchievementEvaluator';

jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('@/utils/haptics', () => ({
  haptics: { success: jest.fn(() => Promise.resolve()), selection: jest.fn() },
}));

const badge = {
  definition: {
    id: 'first_log',
    title: 'First bite',
    description: 'Logged your first meal',
    tier: 'bronze',
    iconName: 'restaurant',
    category: 'nutrition',
  },
  isUnlocked: true,
  currentProgress: 1,
  maxProgress: 1,
  progressPercent: 100,
} as unknown as EvaluatedAchievement;

describe('CelebrationModal', () => {
  it('keeps the badge on screen while it fades out after the parent clears it', async () => {
    const screen = await render(
      <CelebrationModal visible achievement={badge} onClose={jest.fn()} />
    );
    expect(screen.getByText('First bite')).toBeTruthy();

    // The badge goes null before the modal's own fade-out has finished
    await screen.rerender(
      <CelebrationModal visible achievement={null} onClose={jest.fn()} />
    );
    expect(screen.getByText('First bite')).toBeTruthy();
  });
});
