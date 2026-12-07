import { act, fireEvent, render, renderHook } from '@testing-library/react-native';
import { runStart, StartConflictHost, useStartWorkout } from '../useStartWorkout';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: any) => children,
}));
jest.mock('@/navigation/OverlayContext', () => ({ useBackHandler: jest.fn() }));

const mockSession: any = {
  startFromRoutine: jest.fn(),
  startEmptyWorkout: jest.fn(),
  startFromTodayPlan: jest.fn(),
  startFromProposal: jest.fn(),
  startBackdatedWorkout: jest.fn(),
  setPendingStart: jest.fn(),
};

jest.mock('../useTrainingSession', () => ({
  useTrainingSession: () => mockSession,
  useOptionalTrainingSession: () => mockSession,
}));

const routine: any = { id: 'r', name: 'R', archived: false, exercises: [], updatedAt: '' };

describe('useStartWorkout', () => {
  beforeEach(() => jest.clearAllMocks());

  it('starts straight away when there is no live draft', async () => {
    mockSession.startFromRoutine.mockReturnValue({ status: 'started' });
    const { result } = await renderHook(() => useStartWorkout());
    expect(result.current.start({ kind: 'routine', routine })).toEqual({ status: 'started' });
    expect(mockSession.setPendingStart).not.toHaveBeenCalled();
  });

  it('parks the request when a draft is live', async () => {
    const current = { id: 'ses_1' };
    mockSession.startFromRoutine.mockReturnValue({ status: 'conflict', current });
    const { result } = await renderHook(() => useStartWorkout());
    const opts = { kind: 'routine', routine } as const;
    expect(result.current.start(opts).status).toBe('conflict');
    expect(mockSession.setPendingStart).toHaveBeenCalledWith(opts);
  });

  it('runStart passes initial exercises and fires onStarted only when started', () => {
    const ex: any = { id: 'e1' };
    const onStarted = jest.fn();
    mockSession.startEmptyWorkout.mockReturnValueOnce({ status: 'conflict', current: {} });
    runStart(mockSession, { kind: 'empty', initialExercises: [ex], onStarted });
    expect(mockSession.startEmptyWorkout).toHaveBeenCalledWith(undefined, [ex]);
    expect(onStarted).not.toHaveBeenCalled();
    mockSession.startEmptyWorkout.mockReturnValueOnce({ status: 'started' });
    runStart(mockSession, { kind: 'empty', initialExercises: [ex], onStarted });
    expect(onStarted).toHaveBeenCalledTimes(1);
  });

  it('runStart routes each kind to its start function', () => {
    mockSession.startEmptyWorkout.mockReturnValue({ status: 'started' });
    runStart(mockSession, { kind: 'empty', name: 'x' });
    expect(mockSession.startEmptyWorkout).toHaveBeenCalledWith('x', undefined);
    runStart(mockSession, { kind: 'backdated', dateStr: '2026-12-01', timeStr: '18:00' });
    expect(mockSession.startBackdatedWorkout).toHaveBeenCalledWith(
      '2026-12-01',
      '18:00',
      undefined
    );
  });

  describe('StartConflictHost', () => {
    const parked = { kind: 'routine', routine } as const;
    beforeEach(() => {
      Object.assign(mockSession, {
        pendingStart: parked,
        draft: { id: 'ses_1', name: 'Live' },
        finish: jest.fn(),
        discardWorkout: jest.fn(async () => undefined),
        expand: jest.fn(),
      });
    });

    it('keeps the parked request when the finish is busy', async () => {
      mockSession.finish.mockResolvedValue({ status: 'busy' });
      const view = await render(<StartConflictHost />);
      await fireEvent.press(view.getByTestId('start-conflict-finish'));
      expect(mockSession.setPendingStart).toHaveBeenNthCalledWith(1, null);
      expect(mockSession.setPendingStart).toHaveBeenLastCalledWith(parked);
      expect(mockSession.startFromRoutine).not.toHaveBeenCalled();
    });

    it('does not throw an unhandled rejection when the start fails', async () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      mockSession.finish.mockResolvedValue({ status: 'saved' });
      mockSession.startFromRoutine.mockImplementation(() => {
        throw new Error('boom');
      });
      const view = await render(<StartConflictHost />);
      await act(async () => {
        await fireEvent.press(view.getByTestId('start-conflict-finish'));
      });
      expect(mockSession.startFromRoutine).toHaveBeenCalled();
      warn.mockRestore();
      mockSession.startFromRoutine.mockReset();
    });
  });
});
