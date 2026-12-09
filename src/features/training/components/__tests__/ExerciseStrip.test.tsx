import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { ExerciseStrip } from '../ExerciseStrip';
import { SessionExercise } from '../../types/training.types';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

const ex = (uid: string, done: boolean[]): SessionExercise =>
  ({
    uid,
    exerciseId: uid,
    name: `Exercise ${uid}`,
    sets: done.map((d, i) => ({ id: `${uid}${i}`, kind: 'N', done: d })),
  }) as unknown as SessionExercise;

describe('ExerciseStrip', () => {
  it('shows "Exercise n of N" with the live volume and one segment per exercise', async () => {
    const onSelect = jest.fn();
    const onOpenOverview = jest.fn();
    const view = await render(
      <ExerciseStrip
        exercises={[ex('a', [true, true]), ex('b', [true, false]), ex('c', [false])]}
        activeIndex={1}
        volumeKg={1280}
        weightUnit="kg"
        onSelect={onSelect}
        onOpenOverview={onOpenOverview}
      />
    );
    expect(view.getByText(/EXERCISE 2 OF 3/)).toBeTruthy();
    expect(view.getByTestId('strip-seg-0').props.accessibilityValue.now).toBe(100);
    expect(view.getByTestId('strip-seg-1').props.accessibilityValue.now).toBe(50);
    expect(view.getByTestId('strip-seg-2').props.accessibilityValue.now).toBe(0);

    await fireEvent.press(view.getByTestId('strip-pill-2'));
    expect(onSelect).toHaveBeenCalledWith(2);
    await fireEvent.press(view.getByTestId('open-exercise-order-btn'));
    expect(onOpenOverview).toHaveBeenCalled();
  });

  it('hides the volume at 0', async () => {
    const view = await render(
      <ExerciseStrip
        exercises={[ex('a', [false])]}
        activeIndex={0}
        volumeKg={0}
        weightUnit="kg"
        onSelect={jest.fn()}
        onOpenOverview={jest.fn()}
      />
    );
    expect(view.queryByTestId('strip-volume')).toBeNull();
  });
});
