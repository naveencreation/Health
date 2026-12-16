import { Platform } from 'react-native';
import { svgPressProps } from '../svgPress';

describe('svgPressProps', () => {
  const original = Platform.OS;
  afterEach(() => {
    Platform.OS = original;
  });

  it('returns nothing without a handler', () => {
    expect(svgPressProps(undefined, { label: 'x' })).toEqual({});
  });

  it('keeps onPress and native accessibility props on native', () => {
    Platform.OS = 'android';
    const onPress = jest.fn();
    expect(svgPressProps(onPress, { label: 'Chest', role: 'checkbox', checked: true })).toEqual({
      onPress,
      accessible: true,
      accessibilityRole: 'checkbox',
      accessibilityLabel: 'Chest',
      accessibilityState: { checked: true },
    });
  });

  it('keeps onPress and only the label on web, where native props break the DOM', () => {
    Platform.OS = 'web';
    const onPress = jest.fn();
    const props = svgPressProps(onPress, { label: 'Chest', role: 'checkbox', checked: true });
    // react-native-svg makes onPress a DOM click; a role would render an HTML <button>
    expect(props).toEqual({ onPress, accessibilityLabel: 'Chest' });
  });
});
