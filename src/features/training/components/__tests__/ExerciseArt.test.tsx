import React from 'react';
import { act, render, waitFor } from '@testing-library/react-native';
import { EXERCISE_ART_FRAMES } from '../../data/exerciseArtFrames';
import { EXERCISE_ART_THUMBS, EXERCISE_ART_VIEWBOX } from '../../data/exerciseArtThumbs';
import {
  ART_HOLD_FRACTION,
  artStepCount,
  computeFrameOpacity,
  ExerciseArt,
  lineBoostDp,
} from '../ExerciseArt';

let mockReducedMotion = false;

jest.mock('@/hooks/useMotionPreference', () => ({
  useMotionPreference: () => mockReducedMotion,
}));

jest.mock('@expo/vector-icons', () => {
  const r = require('react');
  const { Text } = require('react-native');
  return {
    Ionicons: ({ name, size }: { name: string; size: number }) =>
      r.createElement(Text, { testID: `ionicon-${name}`, accessibilityHint: String(size) }, name),
  };
});

jest.mock('react-native-svg', () => {
  const r = require('react');
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: ({ children, viewBox }: { children: any; viewBox?: string }) =>
      r.createElement(View, { testID: 'svg-root', accessibilityLabel: viewBox }, children),
    Path: ({ d, fillRule, strokeWidth }: { d: string; fillRule?: string; strokeWidth?: number }) =>
      r.createElement(View, {
        testID: 'svg-path',
        accessibilityLabel: d,
        accessibilityHint: `${fillRule}|${strokeWidth}`,
      }),
  };
});

describe('computeFrameOpacity', () => {
  it('holds a pose for 72% of a step, then cross-fades linearly', () => {
    expect(computeFrameOpacity(0, 0, 3)).toBe(1);
    expect(computeFrameOpacity(ART_HOLD_FRACTION - 0.01, 0, 3)).toBe(1);
    expect(computeFrameOpacity(ART_HOLD_FRACTION + 0.14, 0, 3)).toBeCloseTo(0.5, 5);
    expect(computeFrameOpacity(ART_HOLD_FRACTION + 0.14, 1, 3)).toBeCloseTo(0.5, 5);
    expect(computeFrameOpacity(0.999999, 1, 3)).toBeCloseTo(1, 4);
  });

  it('ping-pongs 0-1-2-1 for three frames and 0-1 for two', () => {
    const active = (p: number, n: number) =>
      [0, 1, 2].findIndex(i => computeFrameOpacity(p, i, n) === 1);
    expect([0, 1, 2, 3].map(p => active(p, 3))).toEqual([0, 1, 2, 1]);
    expect([0, 1].map(p => active(p, 2))).toEqual([0, 1]);
    expect(artStepCount(3)).toBe(4);
    expect(artStepCount(2)).toBe(2);
  });

  it('wraps and always sums to 1 across the frames in use', () => {
    for (const n of [2, 3]) {
      for (let p = -1; p < 9; p += 0.0731) {
        let sum = 0;
        for (let i = 0; i < n; i++) sum += computeFrameOpacity(p, i, n);
        expect(sum).toBeCloseTo(1, 5);
      }
    }
    expect(computeFrameOpacity(4.2, 0, 3)).toBe(computeFrameOpacity(0.2, 0, 3));
  });
});

describe('lineBoostDp', () => {
  it('never boosts large art more than small art', () => {
    expect(lineBoostDp(52)).toBeGreaterThanOrEqual(lineBoostDp(128));
    expect(lineBoostDp(128)).toBeGreaterThan(lineBoostDp(148));
  });
});

describe('ExerciseArt', () => {
  beforeEach(() => {
    mockReducedMotion = false;
  });

  it('renders a single SVG with the thumbnail at thumbnail sizes and never animates', async () => {
    const view = await render(
      <ExerciseArt slug="bench-press" size={52} animated name="Bench Press" />
    );
    expect(view.getAllByTestId('svg-root')).toHaveLength(1);
    const paths = view.getAllByTestId('svg-path');
    expect(paths).toHaveLength(1);
    expect(paths[0].props.accessibilityLabel).toBe(EXERCISE_ART_THUMBS['bench-press']);
    expect(paths[0].props.accessibilityHint.startsWith('evenodd|')).toBe(true);
    expect(view.getByTestId('svg-root').props.accessibilityLabel).toBe(
      EXERCISE_ART_VIEWBOX['bench-press']
    );
    expect(view.getByLabelText('Bench Press illustration')).toBeTruthy();
  });

  it('shows the thumbnail while detail frames load, then the kept frames', async () => {
    const view = await render(<ExerciseArt slug="bicep-curl" size={128} animated={false} />);
    // First render: detail module not loaded yet, so the thumbnail (not a glyph) is shown.
    expect(view.queryByTestId('ionicon-barbell-outline')).toBeNull();
    const first = view.getAllByTestId('svg-path');
    expect(first).toHaveLength(1);
    await waitFor(() => {
      expect(view.getAllByTestId('svg-path')[0].props.accessibilityLabel).toBe(
        EXERCISE_ART_FRAMES['bicep-curl'][0]
      );
    });
    expect(view.getAllByTestId('svg-path')).toHaveLength(1);
  });

  it('renders every kept frame as its own static SVG when animated, and one when reduced motion', async () => {
    const view = await render(<ExerciseArt slug="bicep-curl" size={128} animated />);
    const expected = EXERCISE_ART_FRAMES['bicep-curl'].length;
    await waitFor(() => expect(view.getAllByTestId('svg-path')).toHaveLength(expected));
    expect(view.getAllByTestId('svg-root')).toHaveLength(expected);

    mockReducedMotion = true;
    const reduced = await render(<ExerciseArt slug="bicep-curl" size={128} animated />);
    await act(async () => {
      await new Promise(r => setTimeout(r, 10));
    });
    expect(reduced.getAllByTestId('svg-path')).toHaveLength(1);
  });

  it('renders the equipment glyph only for custom or missing art', async () => {
    const bwView = await render(
      <ExerciseArt slug="custom" equipment="Bodyweight" size={52} testID="art-custom-bw" />
    );
    expect(bwView.getByTestId('art-custom-bw')).toBeTruthy();
    expect(bwView.queryByTestId('svg-root')).toBeNull();
    expect(bwView.getByTestId('ionicon-body-outline').props.accessibilityHint).toBe('24');

    const cableView = await render(<ExerciseArt slug={null} equipment="Cable" size={128} />);
    expect(cableView.getByTestId('ionicon-git-pull-request-outline').props.accessibilityHint).toBe(
      '40'
    );

    const cardioView = await render(<ExerciseArt slug="nonexistent-slug" equipment="Cardio" />);
    expect(cardioView.getByTestId('ionicon-heart-outline')).toBeTruthy();
  });
});
