import React, { useCallback, useMemo, useState } from 'react';
import {
  LayoutChangeEvent,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { NumberRoll } from './NumberRoll';
import { indexFromValue, stepCount, valueFromIndex } from './logic';
import { useDetentScroll } from './useDetentScroll';
import { useReducedMotionPref } from './useReducedMotionPref';

export interface RulerPickerProps {
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
  unit?: string;
  format?: (value: number) => string;
  /** Every Nth tick is a long, labelled tick. Default 5. */
  majorEvery?: number;
  accentColor?: string;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
}

const TICK_W = 14;
const RULER_H = 64;

/** M4: horizontal ruler, fixed centre indicator, native momentum + snap, NumberRoll value above. */
export const RulerPicker = React.memo(function RulerPicker({
  min,
  max,
  step,
  value,
  onChange,
  unit,
  format,
  majorEvery = 5,
  accentColor = Colors.training,
  style,
  accessibilityLabel,
  testID,
}: RulerPickerProps) {
  const reduced = useReducedMotionPref();
  // Unknown until the first layout: the strip stays invisible until then, so it never visibly shifts
  const [width, setWidth] = useState<number | null>(null);
  const count = stepCount(min, max, step);
  const index = indexFromValue(value, min, max, step);

  const onIndexChange = useCallback(
    (i: number) => onChange(valueFromIndex(i, min, step)),
    [onChange, min, step]
  );
  const { ref, onScroll, initialOffset, scrolling, scrollHandlers } = useDetentScroll({
    count,
    itemSize: TICK_W,
    index,
    horizontal: true,
    reduced,
    onIndexChange,
  });

  const fmt = format ?? ((n: number) => String(n));
  const ticks = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const major = i % majorEvery === 0;
        return (
          <View key={i} style={styles.tickCell}>
            <View style={[styles.tick, major ? styles.tickMajor : null]} />
            {major ? (
              <Text style={styles.tickLabel} numberOfLines={1}>
                {fmt(valueFromIndex(i, min, step))}
              </Text>
            ) : null}
          </View>
        );
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fmt is derived from `format`
    [count, majorEvery, min, step, format]
  );

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const pad = Math.max(0, ((width ?? 0) - TICK_W) / 2);

  return (
    <View
      style={[styles.root, style]}
      testID={testID}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min, max, now: value, text: `${fmt(value)}${unit ? ` ${unit}` : ''}` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={e => {
        const delta = e.nativeEvent.actionName === 'increment' ? 1 : -1;
        const next = Math.min(count - 1, Math.max(0, index + delta));
        if (next !== index) onChange(valueFromIndex(next, min, step));
      }}
    >
      <View style={styles.valueRow}>
        <NumberRoll
          value={value}
          format={fmt}
          style={styles.value}
          minChars={4}
          animate={!scrolling}
        />
        {unit ? <Text style={styles.unit}>{unit}</Text> : null}
      </View>
      <View
        style={styles.rulerWrap}
        onLayout={onLayout}
        testID={testID ? `${testID}-ruler` : undefined}
      >
        <ScrollView
          ref={ref}
          testID={testID ? `${testID}-scroll` : undefined}
          horizontal
          style={width === null ? styles.unmeasured : undefined}
          showsHorizontalScrollIndicator={false}
          snapToInterval={TICK_W}
          snapToAlignment="start"
          decelerationRate={reduced ? 'normal' : 'fast'}
          disableIntervalMomentum={reduced}
          scrollEventThrottle={16}
          onScroll={onScroll}
          {...scrollHandlers}
          contentOffset={{ x: initialOffset, y: 0 }}
          contentContainerStyle={{ paddingHorizontal: pad }}
        >
          {ticks}
        </ScrollView>
        <View pointerEvents="none" style={[styles.indicator, { backgroundColor: accentColor }]} />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  unmeasured: { opacity: 0 },
  root: { alignItems: 'stretch' },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 4 },
  value: { fontSize: 32, fontFamily: Fonts.urbanist.extraBold, color: Colors.textPrimary },
  unit: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: Colors.textSecondary },
  rulerWrap: { height: RULER_H, marginTop: 8, justifyContent: 'center' },
  tickCell: { width: TICK_W, height: RULER_H, alignItems: 'center', justifyContent: 'flex-start' },
  tick: { width: 1.5, height: 14, marginTop: 8, backgroundColor: Colors.textMuted, opacity: 0.6 },
  tickMajor: { height: 26, marginTop: 4, opacity: 1 },
  tickLabel: {
    position: 'absolute',
    top: 34,
    width: 44,
    textAlign: 'center',
    fontFamily: Fonts.urbanist.medium,
    fontSize: 11,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  indicator: {
    position: 'absolute',
    alignSelf: 'center',
    top: 0,
    width: 3,
    height: 36,
    borderRadius: 1.5,
  },
});
