import { renderHook, act } from '@testing-library/react-native';
import { useUndoToast, UNDO_TOAST_MS } from '../useUndoToast';

describe('useUndoToast', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('shows the payload and hides it after the timeout', async () => {
    const { result } = await renderHook(() => useUndoToast<string>());
    expect(result.current.toast).toBeNull();

    await act(async () => result.current.show('a'));
    expect(result.current.toast).toBe('a');

    await act(async () => {
      jest.advanceTimersByTime(UNDO_TOAST_MS - 1);
    });
    expect(result.current.toast).toBe('a');
    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(result.current.toast).toBeNull();
  });

  test('a second toast restarts the timer', async () => {
    const { result } = await renderHook(() => useUndoToast<string>());
    await act(async () => result.current.show('a'));
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    await act(async () => result.current.show('b'));
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(result.current.toast).toBe('b');
    await act(async () => {
      jest.advanceTimersByTime(UNDO_TOAST_MS);
    });
    expect(result.current.toast).toBeNull();
  });

  test('dismiss hides it at once', async () => {
    const { result } = await renderHook(() => useUndoToast<number>());
    await act(async () => result.current.show(1));
    await act(async () => result.current.dismiss());
    expect(result.current.toast).toBeNull();
  });
});
