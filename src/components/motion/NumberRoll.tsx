import React, { useCallback, useMemo, useState } from 'react';
import {
  LayoutChangeEvent,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { DigitDiff, diffDigits } from './logic';
import { useReducedMotionPref } from './useReducedMotionPref';

export interface NumberRollProps {
  value: number | string;
  /** Formats a numeric `value` (ignored when `value` is a string). */
  format?: (n: number) => string;
  style?: StyleProp<TextStyle>;
  /** Reserve width for at least this many characters so the layout never jumps. */
  minChars?: number;
  /** Passed to the resting Text. */
  numberOfLines?: number;
  adjustsFontSizeToFit?: boolean;
  minimumFontScale?: number;
  /**
   * Roll digits when the value changes (default true). While false changes swap instantly; when it
   * turns true again the text rolls once from where it was when rolling was suspended.
   */
  animate?: boolean;
  testID?: string;
}

const DEFAULT_FONT_SIZE = 15;

/** Style keys that size or place the component; they belong on the wrapper, not on the Text. */
const LAYOUT_KEYS = new Set([
  'flex',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'alignSelf',
  'width',
  'height',
  'minWidth',
  'maxWidth',
  'minHeight',
  'maxHeight',
  'margin',
  'marginHorizontal',
  'marginVertical',
  'marginTop',
  'marginBottom',
  'marginLeft',
  'marginRight',
  'marginStart',
  'marginEnd',
  'position',
  'top',
  'left',
  'right',
  'bottom',
  'start',
  'end',
  'zIndex',
  'aspectRatio',
]);

function splitStyle(style: StyleProp<TextStyle>): {
  layout: ViewStyle;
  text: TextStyle;
  fontSize: number;
  lineHeight?: number;
  textAlign?: TextStyle['textAlign'];
} {
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>;
  const layout: Record<string, unknown> = {};
  const text: Record<string, unknown> = {};
  for (const key of Object.keys(flat)) {
    (LAYOUT_KEYS.has(key) ? layout : text)[key] = flat[key];
  }
  return {
    layout: layout as ViewStyle,
    text: text as TextStyle,
    fontSize: (flat.fontSize as number | undefined) ?? DEFAULT_FONT_SIZE,
    lineHeight: flat.lineHeight as number | undefined,
    textAlign: flat.textAlign as TextStyle['textAlign'],
  };
}

interface SlotProps {
  diff: DigitDiff;
  height: number;
  textStyle: StyleProp<TextStyle>;
  onEnd: () => void;
}

/** One digit column. It mounts already at the start of its roll, so no frame shows the end state. */
const DigitSlot = React.memo(function DigitSlot({ diff, height, textStyle, onEnd }: SlotProps) {
  const rolls = diff.changed && diff.prev !== null && /\d/.test(diff.char + diff.prev);
  const progress = useSharedValue(rolls ? 0 : 1);
  const up = diff.direction === 1;

  React.useEffect(() => {
    if (!rolls) return;
    progress.value = withTiming(
      1,
      { duration: MotionDurations.roll, easing: MotionCurves.decelerate },
      finished => {
        if (finished) runOnJS(onEnd)();
      }
    );
  }, [rolls, progress, onEnd]);

  const columnStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: up ? -height * progress.value : -height * (1 - progress.value) }],
  }));
  const cell = [textStyle, { height }];

  if (!rolls) {
    return <Text style={cell}>{diff.char}</Text>;
  }
  const first = up ? diff.prev : diff.char;
  const second = up ? diff.char : diff.prev;
  return (
    <View style={{ height, overflow: 'hidden' }}>
      <Animated.View style={columnStyle}>
        <Text style={cell}>{first}</Text>
        <Text style={cell}>{second}</Text>
      </Animated.View>
    </View>
  );
});

interface RollState {
  /** Text the resting Text shows. */
  text: string;
  /** Text at the moment rolling was suspended (`animate` false), or the settled text. */
  anchor: string;
  animate: boolean;
  /** Digit diffs of the roll in flight, or null when idle. */
  diffs: DigitDiff[] | null;
  /** Id of the roll in flight; stale completion callbacks are ignored. */
  id: number;
}

/**
 * M2: each changed digit rolls up (increase) or down (decrease) over 360 ms. Tabular numerals keep
 * the width stable. The resting Text always stays in the tree as the sizer (hidden while rolling)
 * and the digit columns overlay it, so layout, font fitting and letter spacing never change.
 *
 * The roll is derived during render, so the first painted frame is already the start of the roll.
 * A value arriving while a roll is in flight swaps without rolling (no restart flicker).
 */
export const NumberRoll = React.memo(function NumberRoll({
  value,
  format,
  style,
  minChars,
  numberOfLines,
  adjustsFontSizeToFit,
  minimumFontScale,
  animate = true,
  testID,
}: NumberRollProps) {
  const reduced = useReducedMotionPref();
  const text = typeof value === 'number' ? (format ? format(value) : String(value)) : value;
  const {
    layout,
    text: textOnly,
    fontSize,
    lineHeight,
    textAlign,
  } = useMemo(() => splitStyle(style), [style]);
  const nominalHeight = lineHeight ?? Math.round(fontSize * 1.3);

  const [state, setState] = useState<RollState>({
    text,
    anchor: text,
    animate,
    diffs: null,
    id: 0,
  });

  let current = state;
  if (state.text !== text || state.animate !== animate) {
    const rolling = state.diffs !== null;
    let next: RollState;
    if (!animate) {
      // Suspended: remember where we were so one roll can play when it resumes
      next = {
        text,
        anchor: state.animate ? state.text : state.anchor,
        animate,
        diffs: null,
        id: state.id,
      };
    } else {
      const from = state.animate ? state.text : state.anchor;
      const rolls = !reduced && !rolling && from !== text;
      next = {
        text,
        anchor: text,
        animate,
        diffs: rolls ? diffDigits(from, text) : null,
        id: rolls ? state.id + 1 : state.id,
      };
    }
    current = next;
    setState(next);
  }

  const rollId = current.id;
  const diffs = reduced ? null : current.diffs;

  const handleEnd = useCallback(() => {
    setState(s => (s.id === rollId && s.diffs !== null ? { ...s, diffs: null } : s));
  }, [rollId]);

  // The resting Text's laid out size: rolling columns copy it so they sit exactly over it
  const [restHeight, setRestHeight] = useState<number | null>(null);
  const [boxWidth, setBoxWidth] = useState(0);
  const [rowWidth, setRowWidth] = useState(0);
  const onTextLayout = useCallback((e: LayoutChangeEvent) => {
    const h = Math.round(e.nativeEvent.layout.height);
    setRestHeight(prev => (prev === h ? prev : h));
  }, []);
  const onBoxLayout = useCallback((e: LayoutChangeEvent) => {
    setBoxWidth(e.nativeEvent.layout.width);
  }, []);
  const onRowLayout = useCallback((e: LayoutChangeEvent) => {
    setRowWidth(e.nativeEvent.layout.width);
  }, []);

  const textStyle = useMemo<StyleProp<TextStyle>>(
    () => [styles.text, { fontSize }, textOnly, styles.tabular],
    [fontSize, textOnly]
  );
  const minWidth = minChars ? minChars * fontSize * 0.6 : undefined;
  const rolling = diffs !== null;
  const height = restHeight ?? nominalHeight;

  // Mirror adjustsFontSizeToFit: when the natural width overflows the box, scale the columns down
  let fit = 1;
  if (rolling && adjustsFontSizeToFit && boxWidth > 0 && rowWidth > boxWidth) {
    fit = Math.max(minimumFontScale ?? 0, boxWidth / rowWidth);
  }
  const justify =
    textAlign === 'left' ? 'flex-start' : textAlign === 'right' ? 'flex-end' : 'center';
  const origin =
    textAlign === 'left' ? 'left center' : textAlign === 'right' ? 'right center' : 'center';

  return (
    <View style={[layout, minWidth ? { minWidth } : null]}>
      <Text
        testID={testID}
        style={rolling ? [textStyle, styles.hidden] : textStyle}
        accessibilityLabel={text}
        numberOfLines={numberOfLines}
        adjustsFontSizeToFit={adjustsFontSizeToFit}
        minimumFontScale={minimumFontScale}
        onLayout={onTextLayout}
      >
        {text}
      </Text>
      {rolling ? (
        <View
          pointerEvents="none"
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          onLayout={adjustsFontSizeToFit ? onBoxLayout : undefined}
          style={[styles.overlay, { justifyContent: justify }]}
        >
          <View
            onLayout={adjustsFontSizeToFit ? onRowLayout : undefined}
            style={[
              styles.row,
              fit < 1 ? { transform: [{ scale: fit }], transformOrigin: origin } : null,
            ]}
          >
            {diffs.map((d, i) => (
              <DigitSlot
                key={`${diffs.length - i}`}
                diff={d}
                height={height}
                textStyle={textStyle}
                onEnd={handleEnd}
              />
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexShrink: 0 },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
  },
  hidden: { opacity: 0 },
  text: {
    fontFamily: Fonts.urbanist.bold,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  tabular: { fontVariant: ['tabular-nums'] },
});
