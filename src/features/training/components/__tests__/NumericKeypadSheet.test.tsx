import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NumericKeypadSheet } from '../../components/NumericKeypadSheet';

jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
}));

jest.mock('@/navigation/OverlayContext', () => ({
  useBackHandler: jest.fn(),
}));

const TEST_SAFE_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

describe('NumericKeypadSheet', () => {
  it('edits weight via keypad and confirms typed value plus RPE', async () => {
    const onConfirm = jest.fn();
    const { getByText } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <NumericKeypadSheet
          visible
          title="Bench Press · WEIGHT"
          field="weight"
          unitLabel="kg"
          initialValue=""
          stepIncrement={2.5}
          rpeMode="rpe"
          onConfirm={onConfirm}
          onClose={jest.fn()}
        />
      </SafeAreaProvider>
    );

    await fireEvent.press(getByText('6'));
    await fireEvent.press(getByText('0'));
    await fireEvent.press(getByText('.'));
    await fireEvent.press(getByText('5'));
    await fireEvent.press(getByText('8.5'));
    await fireEvent.press(getByText('Done'));

    expect(onConfirm).toHaveBeenCalledWith(60.5, 8.5, false);
  });

  it('shows up to 3 recent value chips for 1-tap fill', async () => {
    const onConfirm = jest.fn();
    const { getByTestId, getByText, queryByTestId } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <NumericKeypadSheet
          visible
          title="Bench Press · WEIGHT"
          field="weight"
          unitLabel="kg"
          initialValue=""
          recentValues={[60, 62.5, 60, 65, 70]}
          rpeMode="off"
          onConfirm={onConfirm}
          onClose={jest.fn()}
        />
      </SafeAreaProvider>
    );

    expect(getByTestId('keypad-recent-60')).toBeTruthy();
    expect(getByTestId('keypad-recent-62.5')).toBeTruthy();
    expect(getByTestId('keypad-recent-65')).toBeTruthy();
    expect(queryByTestId('keypad-recent-70')).toBeNull();

    await fireEvent.press(getByTestId('keypad-recent-62.5'));
    await fireEvent.press(getByText('Done'));
    expect(onConfirm).toHaveBeenCalledWith(62.5, undefined, false);
  });

  it('fills and confirms a recent value in one tap and supports assisted negative values', async () => {
    const onConfirm = jest.fn();
    const { getByText, getByTestId } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <NumericKeypadSheet
          visible
          title="Assisted Dip · WEIGHT"
          field="weight"
          unitLabel="kg"
          initialValue=""
          recentValues={[-20, -15]}
          allowNegative
          rpeMode="off"
          onConfirm={onConfirm}
          onClose={jest.fn()}
        />
      </SafeAreaProvider>
    );

    await fireEvent.press(getByTestId('keypad-recent--20'));
    await fireEvent.press(getByText('Done'));
    expect(onConfirm).toHaveBeenCalledWith(-20, undefined, false);
  });
});

describe('NumericKeypadSheet entry', () => {
  const renderKeypad = (props: Partial<React.ComponentProps<typeof NumericKeypadSheet>> = {}) =>
    render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <NumericKeypadSheet
          visible
          title="Set 2 · Weight"
          subtitle="Bench Press"
          field="weight"
          unitLabel="kg"
          initialValue="62.5"
          stepIncrement={2.5}
          rpeMode="off"
          onConfirm={jest.fn()}
          onClose={jest.fn()}
          {...props}
        />
      </SafeAreaProvider>
    );

  it('replaces the prefilled value on the first key press, then appends', async () => {
    const onConfirm = jest.fn();
    const { getByText, getByTestId } = await renderKeypad({ onConfirm });
    expect(getByTestId('keypad-display').props.children).toBe('62.5');

    await fireEvent.press(getByText('8'));
    expect(getByTestId('keypad-display').props.children).toBe('8');
    await fireEvent.press(getByText('0'));
    expect(getByTestId('keypad-display').props.children).toBe('80');

    await fireEvent.press(getByText('Done'));
    expect(onConfirm).toHaveBeenCalledWith(80, undefined, false);
  });

  it('backspace edits the current value without replacing it', async () => {
    const { getByLabelText, getByTestId } = await renderKeypad();
    await fireEvent.press(getByLabelText('Backspace'));
    expect(getByTestId('keypad-display').props.children).toBe('62.');
  });

  it('shows the set title, exercise subtitle and a labelled Next button', async () => {
    const onConfirm = jest.fn();
    const { getByText } = await renderKeypad({ nextLabel: 'Next → Reps', onConfirm });
    expect(getByText('Set 2 · Weight')).toBeTruthy();
    expect(getByText('Bench Press')).toBeTruthy();
    await fireEvent.press(getByText('Next → Reps'));
    expect(onConfirm).toHaveBeenCalledWith(62.5, undefined, true);
  });

  it('hides Next when there is nowhere to go and renders four full-width bump buttons', async () => {
    const { queryByTestId, getByTestId } = await renderKeypad();
    expect(queryByTestId('keypad-next-btn')).toBeNull();
    for (const d of [-5, -2.5, 2.5, 5]) expect(getByTestId(`keypad-bump-${d}`)).toBeTruthy();
  });

  it('gives RPE chips accessible labels', async () => {
    const { getByLabelText } = await renderKeypad({ rpeMode: 'rpe' });
    expect(getByLabelText('RPE 8.5').props.accessibilityRole).toBe('button');
  });

  it('offers a ruler for weight: toggling it dials the value and Done confirms it', async () => {
    const onConfirm = jest.fn();
    const { getByTestId, queryByTestId, getByText } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <NumericKeypadSheet
          visible
          title="Bench Press · WEIGHT"
          field="weight"
          unitLabel="kg"
          initialValue="50"
          stepIncrement={2.5}
          rpeMode="off"
          onConfirm={onConfirm}
          onClose={jest.fn()}
        />
      </SafeAreaProvider>
    );
    // Keypad stays the default
    expect(queryByTestId('keypad-ruler')).toBeNull();
    await fireEvent.press(getByTestId('keypad-ruler-toggle'));
    expect(getByTestId('keypad-ruler')).toBeTruthy();

    // detent width is 14 px; index 22 on a 2.5 kg ruler is 55 kg
    await fireEvent.scroll(getByTestId('keypad-ruler-scroll'), {
      nativeEvent: { contentOffset: { x: 22 * 14, y: 0 } },
    });
    await fireEvent.press(getByTestId('keypad-ruler-toggle'));
    expect(getByTestId('keypad-display').props.children).toBe('55');
    await fireEvent.press(getByText('Done'));
    expect(onConfirm).toHaveBeenCalledWith(55, undefined, false);
  });

  it('ruler range covers a heavy current value, shows it unclamped and Done saves it', async () => {
    const onConfirm = jest.fn();
    const { getByTestId, getByText } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <NumericKeypadSheet
          visible
          title="Leg Press · WEIGHT"
          field="weight"
          unitLabel="kg"
          initialValue="220"
          stepIncrement={0.5}
          rpeMode="off"
          onConfirm={onConfirm}
          onClose={jest.fn()}
        />
      </SafeAreaProvider>
    );
    await fireEvent.press(getByTestId('keypad-ruler-toggle'));
    const ruler = getByTestId('keypad-ruler');
    expect(ruler.props.accessibilityValue.now).toBe(220);
    expect(ruler.props.accessibilityValue.max).toBeGreaterThan(220);

    // index 442 on a 0.5 kg ruler (14 px detents) is 221 kg, above the old 200 kg ceiling
    await fireEvent.scroll(getByTestId('keypad-ruler-scroll'), {
      nativeEvent: { contentOffset: { x: 442 * 14, y: 0 } },
    });
    expect(getByTestId('keypad-ruler').props.accessibilityValue.now).toBe(221);
    await fireEvent.press(getByText('Done'));
    expect(onConfirm).toHaveBeenCalledWith(221, undefined, false);
  });

  it('a value beyond the default ceiling is shown as-is and saved unchanged', async () => {
    const onConfirm = jest.fn();
    const { getByTestId, getByText } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <NumericKeypadSheet
          visible
          title="Sled · WEIGHT"
          field="weight"
          unitLabel="kg"
          initialValue="700"
          stepIncrement={2.5}
          rpeMode="off"
          onConfirm={onConfirm}
          onClose={jest.fn()}
        />
      </SafeAreaProvider>
    );
    await fireEvent.press(getByTestId('keypad-ruler-toggle'));
    expect(getByTestId('keypad-ruler').props.accessibilityValue.now).toBe(700);
    await fireEvent.press(getByText('Done'));
    expect(onConfirm).toHaveBeenCalledWith(700, undefined, false);
  });

  it('does not offer the ruler for reps', async () => {
    const { queryByTestId } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <NumericKeypadSheet
          visible
          title="Bench Press · REPS"
          field="reps"
          unitLabel="reps"
          initialValue="8"
          rpeMode="off"
          onConfirm={jest.fn()}
          onClose={jest.fn()}
        />
      </SafeAreaProvider>
    );
    expect(queryByTestId('keypad-ruler-toggle')).toBeNull();
  });
});
