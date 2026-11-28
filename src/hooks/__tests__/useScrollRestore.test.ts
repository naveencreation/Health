import { renderHook } from '@testing-library/react-native';
import { useScrollRestore } from '../useScrollRestore';

describe('useScrollRestore', () => {
  beforeEach(() => {
    jest
      .spyOn(global, 'requestAnimationFrame')
      .mockImplementation(cb => (cb(0), 1) as unknown as number);
  });
  afterEach(() => jest.restoreAllMocks());

  it('scrolls to the saved offset without animating', async () => {
    const scrollTo = jest.fn();
    await renderHook(() => useScrollRestore({ current: { scrollTo } as any }, 120));
    expect(scrollTo).toHaveBeenCalledWith({ y: 120, animated: false });
  });

  it('does not scroll when nothing was saved', async () => {
    const scrollTo = jest.fn();
    await renderHook(() => useScrollRestore({ current: { scrollTo } as any }, 0));
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('reports the offset from scroll events', async () => {
    const onChange = jest.fn();
    const { result } = await renderHook(() => useScrollRestore(undefined, 0, onChange));
    result.current({ nativeEvent: { contentOffset: { y: 42 } } } as any);
    expect(onChange).toHaveBeenCalledWith(42);
  });
});
