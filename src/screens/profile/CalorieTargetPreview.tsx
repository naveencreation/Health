import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { calorieFloor, isTeen, KCAL_PER_KG } from '@/services/domain/plan';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { kgFactor } from '@/utils/units';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

interface Props {
  maintenance: number;
  savedTarget: number;
  gender?: string | null;
  age?: number | null;
  unit: 'kg' | 'lbs';
  onDraggingChange: (dragging: boolean) => void;
}

export const CalorieTargetPreview: React.FC<Props> = ({
  maintenance,
  savedTarget,
  gender,
  age,
  unit,
  onDraggingChange,
}) => {
  const floor = calorieFloor(gender, age);
  const min = Math.min(6000, Math.max(floor, isTeen(age) ? maintenance : floor));
  const max = Math.max(
    min + 1,
    Math.min(6000, Math.ceil((Math.max(maintenance, savedTarget, min) + 500) / 100) * 100)
  );
  const clamp = (n: number) => Math.max(min, Math.min(max, n));
  const [target, setTarget] = useState(() => clamp(savedTarget || maintenance));
  const [width, setWidth] = useState(0);
  // Thumb and range follow shared values (transform only), so a drag costs no layout pass
  const trackW = useSharedValue(0);
  const thumbFraction = useSharedValue(0);
  const maintenanceFraction = useSharedValue(0);
  const trackRef = useRef<View>(null);
  const geometry = useRef({ left: 0, width: 0, min, max });
  geometry.current.min = min;
  geometry.current.max = max;
  const targetRef = useRef(target);
  targetRef.current = target;
  useEffect(() => {
    setTarget(clamp(savedTarget || maintenance));
  }, [savedTarget, maintenance, min, max]);
  const setFromPageX = (x: number) => {
    const { left, width: trackWidth, min: lower, max: upper } = geometry.current;
    if (trackWidth <= 0) return;
    const fraction = Math.max(0, Math.min(1, (x - left) / trackWidth));
    const value = Math.round((lower + fraction * (upper - lower)) / 10) * 10;
    const snapped = Math.abs(value - maintenance) <= 10 ? maintenance : value;
    const next = Math.max(lower, Math.min(upper, snapped));
    thumbFraction.value = upper > lower ? (next - lower) / (upper - lower) : 0;
    // Same value bails out of the render, so state changes only when the 10 kcal step changes
    setTarget(next);
  };
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: event => {
          onDraggingChange(true);
          const pageX = event.nativeEvent.pageX;
          trackRef.current?.measureInWindow((x, _y, measuredWidth) => {
            geometry.current.left = x;
            geometry.current.width = measuredWidth;
            setFromPageX(pageX);
          });
        },
        onPanResponderMove: event => setFromPageX(event.nativeEvent.pageX),
        onPanResponderRelease: () => onDraggingChange(false),
        onPanResponderTerminate: () => onDraggingChange(false),
        onPanResponderTerminationRequest: () => false,
      }),
    [onDraggingChange, maintenance]
  );
  const percent = (n: number) => Math.max(0, Math.min(100, ((n - min) / (max - min)) * 100));
  const targetPosition = percent(target);
  const maintenancePosition = percent(maintenance);
  useLayoutEffect(() => {
    thumbFraction.value = targetPosition / 100;
    maintenanceFraction.value = maintenancePosition / 100;
  }, [targetPosition, maintenancePosition, thumbFraction, maintenanceFraction]);
  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: thumbFraction.value * trackW.value }],
  }));
  const rangeStyle = useAnimatedStyle(() => {
    const lo = Math.min(thumbFraction.value, maintenanceFraction.value);
    const span = Math.abs(thumbFraction.value - maintenanceFraction.value);
    return { transform: [{ translateX: lo * trackW.value }, { scaleX: span }] };
  });
  const savedVisible = savedTarget >= min && savedTarget <= max;
  const gap = Math.abs(maintenance - target);
  const weekly = ((gap * 7) / KCAL_PER_KG) * kgFactor(unit);
  const relation =
    gap === 0
      ? 'At estimated maintenance'
      : `${gap.toLocaleString()} kcal ${target < maintenance ? 'below' : 'above'} estimated maintenance`;
  const weeklyText =
    gap === 0
      ? 'No estimated weekly change'
      : `≈ ${weekly.toFixed(1)} ${unit} ${target < maintenance ? 'loss' : 'gain'} per week`;
  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Explore a daily target</Text>
      <Text style={styles.hint}>Move the slider to compare with your estimated maintenance.</Text>
      <View style={styles.valueRow}>
        <Text style={styles.value}>{target.toLocaleString()}</Text>
        <Text style={styles.unit}>kcal / day</Text>
      </View>
      <View style={styles.sliderPadding}>
        <View
          ref={trackRef}
          style={styles.touchTrack}
          onLayout={event => {
            const w = event.nativeEvent.layout.width;
            setWidth(w);
            trackW.value = w;
            geometry.current.width = w;
          }}
          accessibilityRole="adjustable"
          accessibilityLabel="Preview daily calorie target"
          accessibilityValue={{
            min,
            max,
            now: Math.round(target),
            text: `${Math.round(target)} kilocalories per day`,
          }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={event => {
            const change = event.nativeEvent.actionName === 'increment' ? 10 : -10;
            setTarget(clamp(targetRef.current + change));
          }}
          {...responder.panHandlers}
        >
          <View style={styles.track} />
          {width > 0 && (
            <>
              <Animated.View pointerEvents="none" style={[styles.range, { width }, rangeStyle]} />
              {maintenance >= min && maintenance <= max && (
                <View
                  pointerEvents="none"
                  style={[styles.maintenanceMarker, { left: `${maintenancePosition}%` }]}
                />
              )}
              {savedVisible && (
                <View
                  pointerEvents="none"
                  style={[styles.savedMarker, { left: `${percent(savedTarget)}%` }]}
                />
              )}
              <Animated.View pointerEvents="none" style={[styles.thumb, thumbStyle]} />
            </>
          )}
        </View>
      </View>
      <View style={styles.legendRow}>
        <Text style={styles.legend}>◆ Maintenance {maintenance.toLocaleString()}</Text>
        {savedVisible && <Text style={styles.legend}>│ Saved {savedTarget.toLocaleString()}</Text>}
      </View>
      <View style={styles.result}>
        <Text style={styles.resultTitle}>{relation}</Text>
        <Text style={styles.resultText}>{weeklyText}</Text>
      </View>
      <Text style={styles.hint}>Preview only. Estimates are approximate; actual results vary.</Text>
      {savedVisible && target !== savedTarget && (
        <Pressable
          onPress={() => setTarget(savedTarget)}
          accessibilityRole="button"
          accessibilityLabel="Reset preview to saved target"
        >
          <Text style={styles.reset}>Reset to saved target</Text>
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
  },
  heading: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
  hint: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.textSecondary,
  },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 5, marginTop: 4 },
  value: { fontFamily: Fonts.urbanist.extraBold, fontSize: 25, color: Colors.primaryDark },
  unit: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.textSecondary },
  sliderPadding: { paddingHorizontal: 12 },
  touchTrack: { height: 44, justifyContent: 'center' },
  track: { height: 6, borderRadius: 3, backgroundColor: Colors.surfaceContainer },
  range: {
    position: 'absolute',
    left: 0,
    top: 19,
    height: 6,
    backgroundColor: Colors.primaryMuted,
    transformOrigin: 'left center',
  },
  maintenanceMarker: {
    position: 'absolute',
    top: 16,
    width: 12,
    height: 12,
    marginLeft: -6,
    backgroundColor: Colors.textPrimary,
    transform: [{ rotate: '45deg' }],
  },
  savedMarker: {
    position: 'absolute',
    top: 11,
    width: 2,
    height: 22,
    marginLeft: -1,
    backgroundColor: Colors.textSecondary,
  },
  thumb: {
    position: 'absolute',
    left: 0,
    top: 11,
    width: 22,
    height: 22,
    marginLeft: -11,
    borderRadius: 11,
    backgroundColor: Colors.primary,
    borderWidth: 3,
    borderColor: Colors.card,
  },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6 },
  legend: { fontFamily: Fonts.urbanist.medium, fontSize: 12, color: Colors.textSecondary },
  result: {
    backgroundColor: Colors.surfaceContainer,
    borderRadius: 8,
    padding: 10,
    gap: 3,
    marginTop: 3,
  },
  resultTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 13, color: Colors.textPrimary },
  resultText: { fontFamily: Fonts.urbanist.medium, fontSize: 13, color: Colors.textSecondary },
  reset: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.primaryDark,
    paddingVertical: 4,
  },
});
