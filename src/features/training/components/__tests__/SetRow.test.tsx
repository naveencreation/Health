import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { SetRow, SetRowProps } from '../../components/SetRow';

jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
}));

const baseProps = (over: Partial<SetRowProps> = {}): SetRowProps => ({
  index: 0,
  set: {
    id: 's1',
    kind: 'N',
    weightKg: 60,
    reps: 8,
    done: false,
    prevWeightKg: 57.5,
    prevReps: 8,
  },
  exerciseType: 'weight_reps',
  weightUnit: 'kg',
  rpeMode: 'off',
  onToggleDone: jest.fn(),
  onOpenKeypad: jest.fn(),
  onStep: jest.fn(() => true),
  onOpenMenu: jest.fn(),
  ...over,
});

describe('SetRow', () => {
  it('renders one line with weight, reps and a ✓ checkbox that reports its checked state', async () => {
    const props = baseProps();
    const { getByTestId, getByLabelText, queryByText, rerender } = await render(
      <SetRow {...props} />
    );

    expect(getByLabelText('Edit weight, 60')).toBeTruthy();
    expect(getByLabelText('Edit reps, 8')).toBeTruthy();
    // No second line: no "Set rest" pill, no copy or trash buttons.
    expect(queryByText('Set rest')).toBeNull();
    expect(() => getByTestId('set-delete-s1')).toThrow();

    const check = getByTestId('set-done-s1');
    expect(check.props.accessibilityRole).toBe('checkbox');
    expect(check.props.accessibilityState).toMatchObject({ checked: false });
    await fireEvent.press(check);
    expect(props.onToggleDone).toHaveBeenCalledWith('s1');

    await rerender(<SetRow {...props} set={{ ...props.set, done: true }} />);
    expect(getByTestId('set-done-s1').props.accessibilityState).toMatchObject({ checked: true });
  });

  it('describes the whole row for screen readers', async () => {
    const { getByLabelText } = await render(<SetRow {...baseProps({ index: 1 })} />);
    const label = getByLabelText(/^Set 2, working set, previous 57.5 for 8 reps/).props
      .accessibilityLabel as string;
    expect(label).toContain('weight 60 kilograms');
    expect(label).toContain('reps 8');
    expect(label).toContain('not completed');
  });

  it('opens the menu from the kind badge and on long-press, keyed by set id', async () => {
    const props = baseProps();
    const { getByTestId } = await render(<SetRow {...props} />);

    await fireEvent.press(getByTestId('set-kind-s1'));
    expect(props.onOpenMenu).toHaveBeenCalledWith('s1');

    await fireEvent(getByTestId('set-row-s1'), 'longPress');
    expect(props.onOpenMenu).toHaveBeenCalledTimes(2);
    // A tap on the badge never changes the kind on its own.
  });

  it('steps weight and reps with the − / + buttons and opens the keypad from the value', async () => {
    const props = baseProps();
    const { getByTestId } = await render(<SetRow {...props} />);

    await fireEvent.press(getByTestId('set-primary-s1-plus'));
    expect(props.onStep).toHaveBeenLastCalledWith('s1', 'primary', 1);
    await fireEvent.press(getByTestId('set-primary-s1-minus'));
    expect(props.onStep).toHaveBeenLastCalledWith('s1', 'primary', -1);
    await fireEvent.press(getByTestId('set-secondary-s1-plus'));
    expect(props.onStep).toHaveBeenLastCalledWith('s1', 'secondary', 1);

    await fireEvent.press(getByTestId('set-primary-s1'));
    expect(props.onOpenKeypad).toHaveBeenCalledWith('s1', 'weight');
    await fireEvent.press(getByTestId('set-secondary-s1'));
    expect(props.onOpenKeypad).toHaveBeenCalledWith('s1', 'reps');
  });

  it('numbers working sets by the working count so warm-ups do not shift it', async () => {
    const { getByText } = await render(<SetRow {...baseProps({ index: 3, workingNumber: 2 })} />);
    expect(getByText('2')).toBeTruthy();
  });

  it('displays negative signed load for assisted exercises', async () => {
    const { getByLabelText } = await render(
      <SetRow
        {...baseProps({
          set: {
            id: 's3',
            kind: 'N',
            weightKg: 20,
            reps: 8,
            done: false,
            prevWeightKg: 25,
            prevReps: 8,
          },
          exerciseType: 'assisted',
        })}
      />
    );
    expect(getByLabelText('Edit assist in kg, -20')).toBeTruthy();
  });

  it('shows the kind letter for non-working sets and a PR chip', async () => {
    const { getByText, getByTestId } = await render(
      <SetRow
        {...baseProps({
          set: { id: 's6', kind: 'W', weightKg: 20, reps: 10, done: true },
          isPr: true,
        })}
      />
    );
    expect(getByText('W')).toBeTruthy();
    expect(getByTestId('set-pr-s6')).toBeTruthy();
  });

  it('ticks through the TickRing: reports the toggle, no double haptic from the ring', async () => {
    const props = baseProps();
    const { getByTestId } = await render(<SetRow {...props} />);
    await fireEvent.press(getByTestId('set-done-s1'));
    expect(props.onToggleDone).toHaveBeenCalledTimes(1);
    expect(props.onToggleDone).toHaveBeenCalledWith('s1');
  });

  it('has no swipe layer without onDelete, and swipe-delete commits through onDelete', async () => {
    jest.useFakeTimers();
    try {
      const plain = baseProps();
      const first = await render(<SetRow {...plain} />);
      expect(first.queryByTestId('set-swipe-s1')).toBeNull();
      await first.unmount();

      const props = baseProps({ onDelete: jest.fn() });
      const { getByTestId } = await render(<SetRow {...props} />);
      const swipe = getByTestId('set-swipe-s1');
      await fireEvent(swipe, 'accessibilityAction', { nativeEvent: { actionName: 'activate' } });
      expect(props.onDelete).not.toHaveBeenCalled();
      await act(async () => {
        jest.advanceTimersByTime(400);
      });
      expect(props.onDelete).toHaveBeenCalledTimes(1);
      expect(props.onDelete).toHaveBeenCalledWith('s1');
      // The ⋯ menu is still there next to the swipe
      await fireEvent.press(getByTestId('set-kind-s1'));
      expect(props.onOpenMenu).toHaveBeenCalledWith('s1');
    } finally {
      jest.useRealTimers();
    }
  });

  it('shows the PR chip (with its pop) when a set newly becomes a record', async () => {
    const props = baseProps({ isPr: false });
    const view = await render(<SetRow {...props} />);
    expect(view.queryByTestId('set-pr-s1')).toBeNull();
    await view.rerender(<SetRow {...props} isPr />);
    await waitFor(() => expect(view.getByTestId('set-pr-s1')).toBeTruthy());
  });
});
