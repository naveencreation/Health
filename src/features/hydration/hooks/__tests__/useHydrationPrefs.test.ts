import mockAsyncStorage from '@react-native-async-storage/async-storage/jest/async-storage-mock';
jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage);

import { renderHook, act, waitFor } from '@testing-library/react-native';
import { useHydrationPrefs } from '../useHydrationPrefs';
import {
  DEFAULT_BEVERAGE,
  DEFAULT_CUP_ML,
  loadCupPref,
  loadCustomPresets,
} from '../../services/hydrationPrefs';

let mockUserId: string | undefined = 'test_user_123';
jest.mock('@/context', () => ({
  useAuth: () => ({ currentUser: mockUserId ? { id: mockUserId } : null }),
}));

describe('useHydrationPrefs', () => {
  beforeEach(async () => {
    await mockAsyncStorage.clear();
    mockUserId = 'test_user_123';
  });

  it('starts from the defaults when nothing is stored', async () => {
    const { result } = await renderHook(() => useHydrationPrefs());
    await waitFor(() => expect(result.current.cupSizeMl).toBe(DEFAULT_CUP_ML));
    expect(result.current.beverage).toBe(DEFAULT_BEVERAGE);
    expect(result.current.customPresets).toEqual([]);
  });

  it('selectCup updates the values and persists them for the next mount', async () => {
    const { result } = await renderHook(() => useHydrationPrefs());
    await act(async () => result.current.selectCup(500, 'tea'));
    expect(result.current.cupSizeMl).toBe(500);
    expect(result.current.beverage).toBe('tea');

    const stored = await loadCupPref('test_user_123');
    expect(stored).toEqual({ sizeMl: 500, beverage: 'tea' });

    const second = await renderHook(() => useHydrationPrefs());
    await waitFor(() => expect(second.result.current.cupSizeMl).toBe(500));
  });

  it('addCustomPreset keeps new sizes sorted and persists them', async () => {
    const { result } = await renderHook(() => useHydrationPrefs());
    await act(async () => result.current.addCustomPreset(750));
    await act(async () => result.current.addCustomPreset(420));
    expect(result.current.customPresets).toEqual([420, 750]);
    await waitFor(async () => expect(await loadCustomPresets('test_user_123')).toEqual([420, 750]));
  });

  it('ignores out-of-range sizes, built-in sizes and duplicates', async () => {
    const { result } = await renderHook(() => useHydrationPrefs());
    await act(async () => result.current.addCustomPreset(10));
    await act(async () => result.current.addCustomPreset(99999));
    await act(async () => result.current.addCustomPreset(250));
    await act(async () => result.current.addCustomPreset(750));
    await act(async () => result.current.addCustomPreset(750));
    expect(result.current.customPresets).toEqual([750]);
  });

  it('keeps a local guest user on their own scope and reloads when the user changes', async () => {
    mockUserId = 'guest_abc';
    const guest = await renderHook(() => useHydrationPrefs());
    await act(async () => guest.result.current.selectCup(500, 'tea'));
    expect(await loadCupPref('guest_abc')).toEqual({ sizeMl: 500, beverage: 'tea' });
    expect(await loadCupPref('test_user_123')).not.toEqual({ sizeMl: 500, beverage: 'tea' });

    mockUserId = 'test_user_123';
    guest.rerender({});
    await waitFor(() => expect(guest.result.current.cupSizeMl).toBe(DEFAULT_CUP_ML));
    expect(guest.result.current.beverage).toBe(DEFAULT_BEVERAGE);
  });
});
