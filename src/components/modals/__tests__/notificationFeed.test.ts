import { act, renderHook } from '@testing-library/react-native';
import { resetNotificationFeed, useNotificationFeed } from '../notificationFeed';

jest.mock('@expo/vector-icons', () => ({ Ionicons: { glyphMap: {} } }));

let mockUid = 'u1';
let mockToday = '2026-12-10';
jest.mock('@/context', () => ({
  useGoals: () => ({ userGoals: { name: 'Sam', streakDays: 5, waterGoalMl: 2000 } }),
  useAuth: () => ({ currentUser: { id: mockUid, name: 'Sam' } }),
  useDailyLog: () => ({
    currentLog: { meals: [], waterMl: 0, steps: 0 },
    remainingCalories: 1500,
    todayStr: mockToday,
  }),
}));

describe('useNotificationFeed read and cleared state', () => {
  beforeEach(() => {
    mockUid = 'u1';
    mockToday = '2026-12-10';
    resetNotificationFeed();
  });

  it('remembers cleared items for the same account and day', async () => {
    const { result, rerender } = await renderHook(() => useNotificationFeed());
    expect(result.current.notifications.length).toBeGreaterThan(0);
    await act(async () => result.current.clearAll());
    expect(result.current.notifications).toHaveLength(0);
    await rerender({});
    expect(result.current.notifications).toHaveLength(0);
  });

  it('starts fresh on a new day', async () => {
    const { result, rerender } = await renderHook(() => useNotificationFeed());
    await act(async () => result.current.clearAll());
    expect(result.current.notifications).toHaveLength(0);
    mockToday = '2026-12-11';
    await rerender({});
    expect(result.current.notifications.length).toBeGreaterThan(0);
  });

  it('starts fresh for another account', async () => {
    const { result, rerender } = await renderHook(() => useNotificationFeed());
    const unreadBefore = result.current.unreadCount;
    expect(unreadBefore).toBeGreaterThan(0);
    await act(async () => result.current.markAllAsRead());
    expect(result.current.unreadCount).toBe(0);
    mockUid = 'u2';
    await rerender({});
    expect(result.current.unreadCount).toBe(unreadBefore);
  });
});
