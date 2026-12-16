import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  PressableScale,
  useFrozenWhileClosing,
  usePresence,
  useReducedMotionPref,
} from '@/components/motion';
import { useBackHandler } from '@/navigation/OverlayContext';
import { Fonts } from '@/theme/typography';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { selection as hapticSelection } from '@/utils/haptics';
import { Immersive, immersiveLayout, immersiveText } from './immersiveStyles';
import {
  formatPortion,
  gramChoices,
  itemGrams,
  pluralUnit,
  scaleItem,
  unitChoices,
} from './mealPhotoMath';
import type { PortionMode, PortionPickerProps, ResultItem } from './types';

const CELL = 58;
const RISE = 320;
const formatChoice = (n: number) => (n === 0.5 ? '½' : n === 1.5 ? '1½' : String(n));

function nearestIndex(choices: number[], value: number): number {
  let best = 0;
  choices.forEach((c, i) => {
    if (Math.abs(c - value) < Math.abs(choices[best] - value)) best = i;
  });
  return best;
}

function Panel({
  item,
  mealCaloriesBefore,
  onChange,
  onDone,
}: Omit<PortionPickerProps, 'visible' | 'item'> & { item: ResultItem }) {
  const { base } = item;
  const [mode, setMode] = useState<PortionMode>('units');
  const [startQty] = useState(item.qty);
  const scrollRef = useRef<ScrollView>(null);
  const perUnitGrams = base.qty > 0 ? base.grams / base.qty : base.grams;

  const choices = useMemo(
    () => (mode === 'units' ? unitChoices(base) : gramChoices(base)),
    [mode, base]
  );
  const value = mode === 'units' ? item.qty : itemGrams(base, item.qty);
  const selected = nearestIndex(choices, value);
  const lastIndex = useRef(selected);

  const select = useCallback(
    (index: number, scroll: boolean) => {
      const choice = choices[index];
      if (choice === undefined || index === lastIndex.current) return;
      lastIndex.current = index;
      hapticSelection();
      onChange(item.key, mode === 'units' ? choice : choice / perUnitGrams);
      if (scroll) scrollRef.current?.scrollTo({ x: index * CELL, animated: true });
    },
    [choices, mode, onChange, item.key, perUnitGrams]
  );

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / CELL);
    select(Math.max(0, Math.min(choices.length - 1, i)), false);
  };

  // Re-centre when the mode (and so the choices) changes
  useEffect(() => {
    lastIndex.current = nearestIndex(
      choices,
      mode === 'units' ? item.qty : itemGrams(base, item.qty)
    );
    const t = setTimeout(
      () => scrollRef.current?.scrollTo({ x: lastIndex.current * CELL, animated: false }),
      0
    );
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const sidePad = (Dimensions.get('window').width - 20 - 36 - CELL) / 2;
  const after =
    mealCaloriesBefore - scaleItem(base, startQty).calories + scaleItem(base, item.qty).calories;
  const unitLabel = pluralUnit(base.unit, 2);
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

  return (
    <>
      <Text style={styles.h}>How many?</Text>
      <Text style={styles.name} numberOfLines={1}>
        {base.name}
      </Text>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={CELL}
        decelerationRate="fast"
        scrollEventThrottle={16}
        onScroll={onScroll}
        contentOffset={{ x: selected * CELL, y: 0 }}
        contentContainerStyle={{ paddingHorizontal: Math.max(0, sidePad), alignItems: 'center' }}
        style={styles.wheel}
        accessibilityLabel="Amount"
      >
        {choices.map((c, i) => {
          const on = i === selected;
          return (
            <Pressable
              key={`${mode}_${c}`}
              onPress={() => select(i, true)}
              style={styles.cell}
              accessibilityRole="button"
              accessibilityLabel={mode === 'units' ? formatPortion(c, base.unit) : `${c} grams`}
              accessibilityState={{ selected: on }}
            >
              <View style={on ? styles.circleOn : styles.circle}>
                <Text style={on ? styles.numOn : styles.num}>{formatChoice(c)}</Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={styles.units}>
        {(['units', 'grams'] as PortionMode[]).map(m => (
          <PressableScale
            key={m}
            onPress={() => setMode(m)}
            style={[styles.unit, mode === m && styles.unitOn]}
            accessibilityRole="radio"
            accessibilityLabel={m === 'units' ? `Count in ${unitLabel}` : 'Count in grams'}
            accessibilityState={{ selected: mode === m }}
            hitSlop={6}
          >
            <Text style={[styles.unitText, mode === m && styles.unitTextOn]}>
              {m === 'units' ? cap(unitLabel) : 'Grams'}
            </Text>
          </PressableScale>
        ))}
      </View>
      <Text style={styles.delta}>
        {'Meal total '}
        <Text style={styles.deltaStrong}>{`${mealCaloriesBefore} → ${after} kcal`}</Text>
      </Text>
      <PressableScale
        onPress={onDone}
        size="large"
        style={[immersiveLayout.primaryPill, styles.done]}
        accessibilityRole="button"
        accessibilityLabel="Done"
      >
        <Text style={immersiveText.pillText}>Done</Text>
      </PressableScale>
    </>
  );
}

/** State D: a floating glass panel over a scrim; every pick updates the meal immediately. */
export function PortionPicker({
  visible,
  item,
  mealCaloriesBefore,
  onChange,
  onDone,
}: PortionPickerProps) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotionPref();
  const frozen = useFrozenWhileClosing(visible ? item : null, MotionDurations.emphasized);
  const { mounted } = usePresence(visible, MotionDurations.emphasized);
  const p = useSharedValue(0);

  useBackHandler(visible, () => {
    onDone();
    return true;
  });

  useEffect(() => {
    p.value = withTiming(visible ? 1 : 0, {
      duration: visible ? MotionDurations.sheet : MotionDurations.emphasized,
      easing: visible ? MotionCurves.decelerate : MotionCurves.easeIn,
    });
  }, [visible, p]);

  const scrim = useAnimatedStyle(() => ({ opacity: p.value }));
  const panel = useAnimatedStyle(() => ({
    opacity: reduced ? p.value : 1,
    transform: [{ translateY: reduced ? 0 : (1 - p.value) * RISE }],
  }));

  if (!mounted || !frozen.value) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, scrim]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onDone}
          accessibilityRole="button"
          accessibilityLabel="Close portion picker"
        />
      </Animated.View>
      <Animated.View style={[styles.panel, { bottom: Math.max(insets.bottom, 10) }, panel]}>
        <Panel
          key={frozen.value.key}
          item={frozen.value}
          mealCaloriesBefore={mealCaloriesBefore}
          onChange={onChange}
          onDone={onDone}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: 'rgba(11,15,23,0.35)' },
  panel: {
    position: 'absolute',
    left: 10,
    right: 10,
    borderRadius: 28,
    borderCurve: 'continuous',
    backgroundColor: Immersive.panelDark,
    paddingTop: 18,
    paddingBottom: 20,
    paddingHorizontal: 18,
    elevation: 0,
  },
  h: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Immersive.white72,
    textAlign: 'center',
  },
  name: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 20,
    letterSpacing: -0.3,
    color: Immersive.white,
    textAlign: 'center',
    marginTop: 2,
  },
  wheel: { marginTop: 16, marginHorizontal: -18, height: 68, flexGrow: 0 },
  cell: { width: CELL, height: 68, alignItems: 'center', justifyContent: 'center' },
  circle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleOn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Immersive.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  num: { fontFamily: Fonts.urbanist.bold, fontSize: 18, color: Immersive.white50 },
  numOn: { fontFamily: Fonts.urbanist.bold, fontSize: 26, color: Immersive.ink },
  units: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 16 },
  unit: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 17,
    backgroundColor: Immersive.glass2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unitOn: {
    backgroundColor: Immersive.glass,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  unitText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: Immersive.white72 },
  unitTextOn: { color: Immersive.white },
  delta: {
    marginTop: 16,
    textAlign: 'center',
    fontFamily: Fonts.urbanist.regular,
    fontSize: 14,
    color: Immersive.white72,
  },
  deltaStrong: { fontFamily: Fonts.urbanist.bold, color: Immersive.white },
  done: { marginTop: 16, height: 50, borderRadius: 25 },
});
