import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Fonts } from '@/theme/typography';
import { Enter, MotionCurves, MotionDurations } from '@/theme/motion';
import { useReducedMotionPref } from '@/components/motion';
import { mealLabel } from '@/services/domain/meals';
import { ImmersiveBackdrop } from './ImmersiveBackdrop';
import { Immersive, immersiveText } from './immersiveStyles';
import type { AnalysisStep, AnalysisStepState, AnalysingViewProps } from './types';

const STEP_LABELS: Record<AnalysisStep, string> = {
  photo: 'Photo ready',
  foods: 'Finding the foods and portions',
  numbers: 'Checking the numbers',
};
const STEP_ORDER: AnalysisStep[] = ['photo', 'foods', 'numbers'];
const SKELETON_WIDTHS = ['60%', '80%', '45%'] as const;

/** Opacity that breathes between `low` and 1 while mounted (steady under reduced motion). */
function usePulse(low: number, reduced: boolean, delay = 0) {
  const v = useSharedValue(1);
  useEffect(() => {
    if (reduced) return;
    const leg = { duration: MotionDurations.pulse, easing: MotionCurves.easeInOut };
    const timer = setTimeout(() => {
      v.value = withRepeat(withSequence(withTiming(low, leg), withTiming(1, leg)), -1);
    }, delay);
    return () => {
      clearTimeout(timer);
      cancelAnimation(v);
    };
  }, [v, low, reduced, delay]);
  return useAnimatedStyle(() => ({ opacity: v.value }));
}

function Spinner({ reduced }: { reduced: boolean }) {
  const r = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    r.value = withRepeat(withTiming(360, { duration: 800, easing: Easing.linear }), -1);
    return () => cancelAnimation(r);
  }, [r, reduced]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value}deg` }] }));
  return <Animated.View style={[styles.spinner, style]} />;
}

function StepIcon({ state, reduced }: { state: AnalysisStepState; reduced: boolean }) {
  if (state === 'done') {
    return (
      <View style={styles.tick}>
        <Ionicons name="checkmark" size={14} color={Immersive.lime} />
      </View>
    );
  }
  if (state === 'active') return <Spinner reduced={reduced} />;
  return <View style={styles.ring} />;
}

function StepLabel({
  label,
  state,
  reduced,
}: {
  label: string;
  state: AnalysisStepState;
  reduced: boolean;
}) {
  const shimmer = usePulse(0.55, reduced);
  const color =
    state === 'done'
      ? Immersive.white72
      : state === 'waiting'
        ? Immersive.white50
        : Immersive.white;
  return (
    <Animated.Text style={[styles.stepText, { color }, state === 'active' ? shimmer : null]}>
      {label}
    </Animated.Text>
  );
}

function SkeletonBar({
  width,
  index,
  reduced,
}: {
  width: string;
  index: number;
  reduced: boolean;
}) {
  const pulse = usePulse(0.5, reduced, index * 160);
  return <Animated.View style={[styles.bar, { width: width as `${number}%` }, pulse]} />;
}

export function AnalysingView({ photoUri, title, steps, mealSlot }: AnalysingViewProps) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotionPref();
  return (
    <View
      style={styles.root}
      accessibilityLabel="Reading your photo"
      accessibilityLiveRegion="polite"
    >
      <ImmersiveBackdrop photoUri={photoUri} />
      <View style={[styles.content, { paddingTop: insets.top + 92 }]}>
        <View style={styles.titleSlot}>
          {title ? (
            <Animated.View entering={reduced ? undefined : Enter.rise(MotionDurations.reveal)}>
              <Text style={immersiveText.title} numberOfLines={2}>
                {title}
              </Text>
            </Animated.View>
          ) : null}
        </View>
        <Text style={styles.sub}>{`${mealLabel(mealSlot)} · reading your photo`}</Text>
        <View style={styles.steps}>
          {STEP_ORDER.map(step => (
            <View
              key={step}
              style={styles.step}
              accessibilityLabel={`${STEP_LABELS[step]}, ${steps[step]}`}
            >
              <View style={styles.iconSlot}>
                <StepIcon state={steps[step]} reduced={reduced} />
              </View>
              <StepLabel label={STEP_LABELS[step]} state={steps[step]} reduced={reduced} />
            </View>
          ))}
        </View>
        <View style={styles.bars}>
          {SKELETON_WIDTHS.map((w, i) => (
            <SkeletonBar key={w} width={w} index={i} reduced={reduced} />
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Immersive.base },
  content: { flex: 1, paddingHorizontal: 22 },
  titleSlot: { minHeight: 34 },
  sub: {
    marginTop: 6,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 14,
    color: Immersive.white72,
  },
  steps: { marginTop: 34, gap: 18 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  iconSlot: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 17 },
  spinner: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2.5,
    borderColor: 'rgba(255,255,255,0.2)',
    borderTopColor: Immersive.white,
  },
  tick: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Immersive.limeSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.35)',
  },
  bars: { marginTop: 44, gap: 12 },
  bar: { height: 26, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.12)' },
});
