import { act, renderHook } from '@testing-library/react-native';
import { useProGate } from '../useProGate';

const mockUsePro = jest.fn();
jest.mock('../usePro', () => ({ usePro: () => mockUsePro() }));
jest.mock('@/utils/haptics', () => ({ haptics: { impactLight: jest.fn(async () => {}) } }));

describe('useProGate', () => {
  it('lets a free user open the weekly view only', async () => {
    mockUsePro.mockReturnValue({ isPro: false });
    const { result } = await renderHook(() => useProGate());
    expect(result.current.isTimeframeLocked('weekly')).toBe(false);
    expect(result.current.isTimeframeLocked('monthly')).toBe(true);
    expect(result.current.isTimeframeLocked('yearly')).toBe(true);

    let allowed = true;
    await act(async () => {
      allowed = await result.current.guardTimeframe('monthly');
    });
    expect(allowed).toBe(false);
    expect(result.current.paywallVisible).toBe(true);

    await act(async () => result.current.closePaywall());
    expect(result.current.paywallVisible).toBe(false);
  });

  it('opens every timeframe for Pro without the paywall', async () => {
    mockUsePro.mockReturnValue({ isPro: true });
    const { result } = await renderHook(() => useProGate());
    let allowed = false;
    await act(async () => {
      allowed = await result.current.guardTimeframe('yearly');
    });
    expect(allowed).toBe(true);
    expect(result.current.paywallVisible).toBe(false);
  });
});
