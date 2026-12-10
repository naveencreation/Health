import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
import { Chip, ChipTone } from '../Chip';
import { Colors } from '@/theme/colors';

const bg = (el: { props: { style?: unknown } }) => {
  const style = el.props.style;
  const flat = StyleSheet.flatten(
    typeof style === 'function'
      ? (style as (s: { pressed: boolean }) => unknown)({ pressed: false })
      : style
  ) as { backgroundColor?: string };
  return flat.backgroundColor;
};

describe('Chip selected state', () => {
  const tones: ChipTone[] = ['neutral', 'training', 'primary', 'protein', 'warn', 'error', 'muted'];

  it.each(tones)('selected differs from unselected for tone %s', async tone => {
    const a = await render(<Chip label="A" tone={tone} onPress={() => {}} testID="c" />);
    const off = bg(a.getByTestId('c'));
    const b = await render(<Chip label="A" tone={tone} selected onPress={() => {}} testID="c2" />);
    const on = bg(b.getByTestId('c2'));
    expect(on).not.toBe(off);
  });

  it('training tone selected is the solid training fill', async () => {
    const r = await render(
      <Chip label="A" tone="training" selected onPress={() => {}} testID="c" />
    );
    expect(bg(r.getByTestId('c'))).toBe(Colors.training);
  });
});
