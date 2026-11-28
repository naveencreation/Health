import React from 'react';
import { BackHandler } from 'react-native';
import { renderHook, act } from '@testing-library/react-native';
import { OverlayProvider, useOverlay, useBackHandler } from '../OverlayContext';
import { useSubScreenStack } from '../useSubScreenStack';

let pressBack: () => boolean;
beforeEach(() => {
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_e: any, handler: any) => {
    pressBack = handler;
    return { remove: jest.fn() } as any;
  });
});
afterEach(() => jest.restoreAllMocks());

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <OverlayProvider>{children}</OverlayProvider>
);

describe('back stack', () => {
  it('leaves back to the OS when nothing is registered', async () => {
    await renderHook(() => useOverlay(), { wrapper });
    expect(pressBack()).toBe(false);
  });

  it('calls the newest handler first and stops when it handles the press', async () => {
    const calls: string[] = [];
    await renderHook(
      () => {
        useBackHandler(true, () => {
          calls.push('outer');
        });
        useBackHandler(true, () => {
          calls.push('inner');
        });
      },
      { wrapper }
    );
    expect(pressBack()).toBe(true);
    expect(calls).toEqual(['inner']);
  });

  it('falls through when a handler returns false', async () => {
    const calls: string[] = [];
    await renderHook(
      () => {
        useBackHandler(true, () => {
          calls.push('outer');
          return true;
        });
        useBackHandler(true, () => {
          calls.push('inner');
          return false;
        });
      },
      { wrapper }
    );
    expect(pressBack()).toBe(true);
    expect(calls).toEqual(['inner', 'outer']);
  });

  it('skips inactive handlers and removes them when they deactivate', async () => {
    const handler = jest.fn(() => true);
    const { rerender } = await renderHook(
      ({ active }: { active: boolean }) => useBackHandler(active, handler),
      { wrapper, initialProps: { active: false } }
    );
    expect(pressBack()).toBe(false);
    await rerender({ active: true });
    expect(pressBack()).toBe(true);
    await rerender({ active: false });
    expect(pressBack()).toBe(false);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('a handler registered later runs before the overlay entry', async () => {
    const inner = jest.fn(() => true);
    const { result } = await renderHook(
      () => {
        const overlay = useOverlay();
        useBackHandler(overlay.activeModal !== null, inner);
        return overlay;
      },
      { wrapper }
    );
    await act(async () => result.current.openModal({ type: 'notifications' }));
    await act(async () => {
      pressBack();
    });
    expect(inner).toHaveBeenCalled();
    expect(result.current.activeModal).not.toBeNull();
  });

  it('back closes a plain overlay immediately', async () => {
    const { result } = await renderHook(() => useOverlay(), { wrapper });
    await act(async () => result.current.openModal({ type: 'notifications' }));
    await act(async () => {
      expect(pressBack()).toBe(true);
    });
    expect(result.current.activeModal).toBeNull();
    expect(pressBack()).toBe(false);
  });

  it('back animates a slide-in overlay closed before removing it', async () => {
    const { result } = await renderHook(() => useOverlay(), { wrapper });
    await act(async () => result.current.openModal({ type: 'waterTracker' }));
    await act(async () => {
      pressBack();
    });
    expect(result.current.closingModal).toBe('waterTracker');
    expect(result.current.activeModal).not.toBeNull();
    await act(async () => result.current.finishDismiss());
    expect(result.current.activeModal).toBeNull();
    expect(result.current.closingModal).toBeNull();
  });
});

describe('useSubScreenStack', () => {
  it('back closes the top sub-screen with an animation, then falls to the OS', async () => {
    const { result } = await renderHook(() => useSubScreenStack<'a' | 'b'>(), { wrapper });
    await act(async () => result.current.open('a'));
    await act(async () => result.current.open('b', { nested: true }));
    expect(result.current.stack).toEqual(['a', 'b']);

    await act(async () => {
      expect(pressBack()).toBe(true);
    });
    expect(result.current.closing).toBe('b');
    await act(async () => result.current.handleClosed('b'));
    expect(result.current.stack).toEqual(['a']);
    expect(result.current.closing).toBeNull();

    await act(async () => {
      pressBack();
    });
    await act(async () => result.current.handleClosed('a'));
    expect(result.current.stack).toEqual([]);
    expect(pressBack()).toBe(false);
  });

  it('ignores a second open while one is already showing, unless nested', async () => {
    const { result } = await renderHook(() => useSubScreenStack<'a' | 'b'>(), { wrapper });
    await act(async () => result.current.open('a'));
    await act(async () => result.current.open('b'));
    expect(result.current.stack).toEqual(['a']);
  });
});
