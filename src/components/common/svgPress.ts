import { Platform } from 'react-native';

export interface SvgPressOptions {
  /** What a screen reader announces for the shape. */
  label?: string;
  role?: 'button' | 'checkbox';
  /** For a checkbox: whether it is ticked. */
  checked?: boolean;
}

/**
 * Press and accessibility props for a react-native-svg shape (Rect, Circle, Path…).
 *
 * On web, react-native-svg turns `onPress` into a DOM click itself (and overwrites any onClick),
 * so the handler stays onPress. What differs is accessibility: the native props `accessible`,
 * `accessibilityRole` and `accessibilityState` are unknown DOM attributes there, and a role makes
 * react-native-web render the shape as an HTML <button>, which cannot sit inside an <svg>. So web
 * gets the label only.
 *
 * Spread the result onto the shape; with no handler it returns nothing.
 */
export function svgPressProps(
  onPress: (() => void) | undefined,
  { label, role = 'button', checked }: SvgPressOptions = {}
): object {
  if (!onPress) return {};
  if (Platform.OS === 'web') return { onPress, accessibilityLabel: label };
  return {
    onPress,
    accessible: true,
    accessibilityRole: role,
    accessibilityLabel: label,
    ...(role === 'checkbox' ? { accessibilityState: { checked: !!checked } } : null),
  };
}
