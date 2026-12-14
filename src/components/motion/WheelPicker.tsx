import React, { useCallback, useMemo } from 'react';
import { ScrollView, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { indexFromValue, stepCount, valueFromIndex } from './logic';
import { useDetentScroll } from './useDetentScroll';
import { useReducedMotionPref } from './useReducedMotionPref';

export interface WheelPickerProps {
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  /** Odd number of rows shown. Default 5. */
  visibleItems?: number;
  itemHeight?: number;
  accentColor?: string;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
}

/** One wheel row. Memoized, so a detent change only re-renders the rows whose `active` flipped. */
const Row = React.memo(function Row({
  label,
  active,
  itemHeight,
}: {
  label: string;
  active: boolean;
  itemHeight: number;
}) {
  return (
    <View style={{ height: itemHeight, justifyContent: 'center' }}>
      <Text style={[styles.item, active ? styles.itemActive : null]}>{label}</Text>
    </View>
  );
});

/** M5: vertical wheel (age, height, time). Same engine as RulerPicker. */
export const WheelPicker = React.memo(function WheelPicker({
  min,
  max,
  step = 1,
  value,
  onChange,
  format,
  visibleItems = 5,
  itemHeight = 44,
  accentColor = Colors.training,
  style,
  accessibilityLabel,
  testID,
}: WheelPickerProps) {
  const reduced = useReducedMotionPref();
  const count = stepCount(min, max, step);
  const index = indexFromValue(value, min, max, step);
  const rows = visibleItems % 2 === 0 ? visibleItems + 1 : visibleItems;
  const pad = ((rows - 1) / 2) * itemHeight;
  const fmt = format ?? ((n: number) => String(n));

  const onIndexChange = useCallback(
    (i: number) => onChange(valueFromIndex(i, min, step)),
    [onChange, min, step]
  );
  const { ref, onScroll, initialOffset, scrollHandlers } = useDetentScroll({
    count,
    itemSize: itemHeight,
    index,
    horizontal: false,
    reduced,
    onIndexChange,
  });

  const items = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => (
        <Row
          key={i}
          label={fmt(valueFromIndex(i, min, step))}
          active={i === index}
          itemHeight={itemHeight}
        />
      )),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fmt is derived from `format`
    [count, itemHeight, index, min, step, format]
  );

  return (
    <View
      style={[{ height: rows * itemHeight }, style]}
      testID={testID}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min, max, now: value, text: fmt(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={e => {
        const delta = e.nativeEvent.actionName === 'increment' ? 1 : -1;
        const next = Math.min(count - 1, Math.max(0, index + delta));
        if (next !== index) onChange(valueFromIndex(next, min, step));
      }}
    >
      <View
        pointerEvents="none"
        style={[styles.band, { top: pad, height: itemHeight, borderColor: accentColor }]}
      />
      <ScrollView
        ref={ref}
        testID={testID ? `${testID}-scroll` : undefined}
        showsVerticalScrollIndicator={false}
        snapToInterval={itemHeight}
        snapToAlignment="start"
        decelerationRate={reduced ? 'normal' : 'fast'}
        disableIntervalMomentum={reduced}
        scrollEventThrottle={16}
        onScroll={onScroll}
        {...scrollHandlers}
        contentOffset={{ x: 0, y: initialOffset }}
        contentContainerStyle={{ paddingVertical: pad }}
      >
        {items}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  band: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderCurve: 'continuous',
    backgroundColor: Colors.trainingLight,
    opacity: 0.7,
  },
  item: {
    textAlign: 'center',
    fontFamily: Fonts.urbanist.medium,
    fontSize: 18,
    color: Colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  itemActive: { fontFamily: Fonts.urbanist.extraBold, color: Colors.textPrimary, fontSize: 22 },
});
