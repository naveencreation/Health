import { renderHook, act } from '@testing-library/react-native';
import { AppState } from 'react-native';
import { useRestTimer } from '../useRestTimer';

describe('useRestTimer', () => {
  it('computes wall-clock remaining seconds and fires expiration on foreground resume', async () => {
    let appStateCb: ((state: string) => void) | undefined;
    const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      appStateCb = listener as (state: string) => void;
      return { remove: jest.fn() } as any;
    });

    const onExpired = jest.fn();
    const now = Date.now();
    const { result, rerender } = await renderHook(
      (props: { endsAt: number | null }) =>
        useRestTimer({
          restEndsAtMs: props.endsAt,
          restDurationSec: 120,
          onExpiredWhileActive: onExpired,
        }),
      { initialProps: { endsAt: now + 60_000 } }
    );

    expect(result.current.isRunning).toBe(true);
    expect(result.current.remainingSec).toBeGreaterThanOrEqual(59);
    expect(onExpired).not.toHaveBeenCalled();

    // Simulate rest expiring while app was suspended
    await rerender({ endsAt: Date.now() - 2000 });
    await act(async () => {
      appStateCb?.('active');
    });
    expect(onExpired).toHaveBeenCalled();
    spy.mockRestore();
  });
});
